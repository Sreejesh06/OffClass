# Participation data: architecture

How hackathon/CTF participation gets from the batch Google Sheets into Cryptid, and how
teachers see, mark and track it. Companion to
`2026-12-18-form-response-import-design.md` (rules) and
`2026-12-18-form-response-import-plan.md` (build steps).

---

## 1. The big picture

```mermaid
flowchart LR
    subgraph Google["Google Sheets (source)"]
        S2["II CYS sheet<br/>Participation Details"]
        S3["III CYS sheet<br/>Participation Details"]
    end

    subgraph Browser["Teacher's browser (React client)"]
        UP["Import tab<br/>upload CSV"]
        PARSE["shared/participationImport<br/>parse · map · fill-down · dates"]
        PREV["Preview table"]
        APPR["Approvals tab<br/>bulk approve"]
        TRACK["Participation tracker tab"]
        LB["Leaderboard page"]
    end

    subgraph Server["API server (Express)"]
        IMP["POST /admin/achievements/import<br/>dry run · commit"]
        APV["POST /admin/approve"]
        PART["GET /admin/participation"]
        LBAPI["GET /leaderboard"]
    end

    subgraph Data["Storage"]
        PG[("Postgres<br/>Achievement · User · PointsRubric · AuditLog")]
        RD[("Redis<br/>leaderboard sorted sets")]
    end

    S2 & S3 -- "File → Download → CSV" --> UP
    UP --> PARSE --> PREV
    PREV -- "rows (no phone/email)" --> IMP
    IMP --> PG
    APPR --> APV --> PG
    APV -- "awardPoints()" --> RD
    TRACK --> PART --> PG
    LB --> LBAPI --> RD
```

Three stages, each with one job:

| Stage | Where it runs | Job |
|---|---|---|
| **Fetch** | teacher's browser | turn a messy sheet into clean, validated rows |
| **Store** | API server → Postgres | match students, de-duplicate, save as *pending* |
| **Show** | React client | preview, approve in bulk, track participation, leaderboard |

Points only move at the **approve** step. Import never changes anyone's score, so a
bad upload can always be rejected without touching the leaderboard.

---

## 2. How we fetch

### Phase 1 (build now): CSV upload

```mermaid
sequenceDiagram
    actor T as Teacher
    participant GS as Google Sheets
    participant UI as Import tab (browser)
    participant SH as shared parser (browser)
    participant API as API server
    participant DB as Postgres

    T->>GS: Open batch sheet → Participation Details tab
    T->>GS: File → Download → CSV
    T->>UI: Choose the .csv file
    UI->>SH: parseCsv(text)
    SH-->>UI: table (rows × cells)
    UI->>SH: guessColumnMapping(headers)
    SH-->>UI: mapping (roll, event, type, date, …)
    Note over UI: Teacher can correct the mapping
    UI->>SH: buildImportRows(table, mapping, fillDown)
    SH-->>UI: clean rows + client-side problems
    UI->>API: POST /admin/achievements/import { dryRun: true, rows }
    API->>DB: find students by roll no, existing import keys
    API-->>UI: ready / duplicate / error per row
    T->>UI: Review preview, click "Import N rows"
    UI->>API: POST … { dryRun: false, rows }
    API->>DB: createMany(skipDuplicates) + audit log (one transaction)
    API-->>UI: imported count
```

**Why parse in the browser?**
- The sheet holds phone numbers and personal emails. Parsing locally means only the
  mapped columns are ever sent, so private columns never reach the server.
- The teacher sees the column mapping instantly and can fix it before anything is sent.
- The server still re-validates every row with the same zod schema, so a modified
  client can't send bad data.

**Why `shared/`?** The parser lives in the `shared` workspace package, which both the
client and the server import. Phase 2 reuses it on the server with no rewrite.

### Phase 2 (later, optional): automatic sync

Once the college can provide a Google service account, the manual download step
goes away:

```mermaid
flowchart LR
    CRON["BullMQ repeat job<br/>(e.g. nightly)"] --> W["syncWorker"]
    W --> F["platforms/googleSheet.ts<br/>fetchSheet() → CSV text"]
    F --> P["shared parser<br/>buildImportRows()"]
    P --> R["runImport(dryRun:false)"]
    R --> PG[("Postgres")]
```

This follows the pattern already used for GitHub, Codeforces, HackTheBox and so on:
`server/src/lib/platforms/*.ts` exposes `fetchX` / `parseX`, and
`server/src/workers/syncWorker.ts` runs them from a queue. The import key makes
repeated syncs safe: rows already imported are skipped. What Phase 2 needs from the
college: a service account, and each batch sheet shared (view-only) with that
account's email. Phase 1 is built so that adding this is one new platform file plus a
"Linked sheets" setting, with nothing else changing.

---

## 3. How we store

One sheet row becomes one `Achievement` row (an existing table):

```
Sheet row                                   Achievement
─────────────────────────────────────────   ─────────────────────────────────────────
Roll No. 24SY002  (or filled down)      →   userId        (matched via User.rollNo)
Name of the Hackathon/CTF  "HackVega"   →   title
Hackathon/CTF  "Hackathon"              →   category      HACKATHON
Prize Won / Participated                →   position      "Prize Won" | "Participant"
                                            rubricId      COMP_WIN | COMP_ATTEND  (suggested pts)
Participated Semester  5                →   semester      "Sem 5"
From Date  "20-06-2026"                 →   date          2026-06-20
Prize Amount                            →   prize
Organiser · Internal/External · Mode    →   description
  · days · team
(computed)                              →   importKey     sha256(roll | event | date)
                                            status        PENDING_VERIFICATION
                                            pointsAwarded null  ← set only on approval
Phone, email, student name              →   (never sent, never stored)
```

New in the schema: one nullable unique column, `Achievement.importKey`. The unique
constraint stops duplicates even if two teachers import at the same moment.

---

## 4. How we show

Everything teacher-facing lives in the existing **Teacher dashboard**
(`client/src/pages/AdminDashboard.tsx`), as tabs next to "Point approvals".

### 4a. Import tab (new)

```
┌─ Import sheet ─────────────────────────────────────────────────────────────┐
│ Open the batch's sheet → Participation Details tab →                       │
│ File → Download → Comma-separated values (.csv)                            │
│                                                                            │
│ [ Choose CSV… ]  cys3-participation.csv  (272 rows)                        │
│                                                                            │
│ Columns                                                                    │
│  Roll number   [Roll No.                 ▾]   Event name [Name of the H… ▾]│
│  Type          [Hackathon/CTF            ▾]   From date  [From Date      ▾]│
│  Semester      [Participated Semester    ▾]   Result     [Prize Won / P… ▾]│
│  …                                                                         │
│  [x] Blank roll number = same student as the row above                     │
│                                                                            │
│ [ Check rows ]                                                             │
│                                                                            │
│  ● 251 ready    ○ 9 duplicate    ✕ 12 errors    ⚠ 27 date missing          │
│ ┌──────┬─────────┬──────────────┬──────────────┬───────────┬──────────────┐│
│ │ Row  │ Roll    │ Student      │ Event        │ Result    │ Status       ││
│ ├──────┼─────────┼──────────────┼──────────────┼───────────┼──────────────┤│
│ │ 3    │ 24SY002 │ Student A    │ HackVega     │ Particip. │ ● ready      ││
│ │ 17   │ 24SY005 │ —            │ Bronco       │ Particip. │ ⚠ no date    ││
│ │ 41   │ 24SY099 │ —            │ Crest CTF    │ Prize Won │ ✕ Unknown    ││
│ │      │         │              │              │           │   roll number││
│ └──────┴─────────┴──────────────┴──────────────┴───────────┴──────────────┘│
│                                              [ Import 251 rows ]           │
└────────────────────────────────────────────────────────────────────────────┘
```

### 4b. Point approvals tab (existing, gains bulk select)

```
┌─ Point approvals ── 251 awaiting review ───────────────────────────────────┐
│ [x] Select all achievements           [ Approve selected (251) ] [ Reject ]│
│ [x] Student A · Blue    Achievement: HackVega (HACKATHON)        +5 pts    │
│ [x] Student A · Blue    Achievement: L3m0n CTF (CTF)             +5 pts    │
│ [ ] Student B · Red      Certificate uploaded: CEH               +100 pts   │
└────────────────────────────────────────────────────────────────────────────┘
```
The "+5 pts" now comes from the suggested rubric item instead of a flat +50.

### 4c. Participation tracker tab (new): the "track it down" view

Answers "who is participating, who isn't, and how is each batch doing this semester?"
without opening the sheet.

```
┌─ Participation tracker ────────────────────────────────────────────────────┐
│ Batch [24SY ▾]   Semester [All ▾]   Type [All ▾]   Status [Approved ▾]     │
│                                                                            │
│  55 students   ·  272 entries  ·  36 prizes  ·  ⚠ 7 students with none     │
│                                                                            │
│ ┌─────────┬──────────────┬───────┬────────────┬─────┬────────┬───────────┐ │
│ │ Roll    │ Student      │ House │ Hackathons │ CTF │ Prizes │ Points    │ │
│ ├─────────┼──────────────┼───────┼────────────┼─────┼────────┼───────────┤ │
│ │ 24SY005 │ …            │ Green │ 3          │ 9   │ 1      │ 60        │ │
│ │ 24SY002 │ …            │ Blue  │ 4          │ 1   │ 0      │ 25        │ │
│ │ 24SY031 │ …            │ Red   │ 0          │ 0   │ 0      │ ⚠ 0       │ │
│ └─────────┴──────────────┴───────┴────────────┴─────┴────────┴───────────┘ │
│  Click a row → that student's entries (event, date, result, status)        │
│                                                       [ Export CSV ]       │
└────────────────────────────────────────────────────────────────────────────┘
```

Backed by one read-only endpoint:

```
GET /api/admin/participation?batch=24SY&semester=3&type=CTF&status=APPROVED
→ { totals: { students, entries, prizes, noParticipation },
    students: [{ rollNo, name, house, hackathons, ctfs, prizes, points }] }
```
It's a `groupBy` over `Achievement` (category ∈ HACKATHON, CTF) joined to `User`,
filtered by `rollNo` prefix and `semester`. Students with zero entries come from a
left join so they show up as "none". The batch is the first four characters of the
roll number (`24SY`, `25SY`).

### 4d. Leaderboard (existing, no change)

Approving rows calls the existing `awardPoints()`, which updates Redis sorted sets
for the house board and the overall board. The public Leaderboard page picks it up
on its next fetch.

---

## 5. Who can do what

| Action | Student | Teacher | Admin | Public |
|---|---|---|---|---|
| Import sheet | ✕ | ✓ | ✓ | ✕ |
| Approve / reject | ✕ | ✓ | ✓ | ✕ |
| Participation tracker | ✕ | ✓ | ✓ | ✕ |
| See own approved entries on profile | ✓ | ✓ | ✓ | ✕ |
| Leaderboard | ✓ | ✓ | ✓ | ✓ |

All teacher routes use `requireAuth` + `requireRole(["ADMIN", "TEACHER"])` on the server.

---

## 6. Build order

| # | Task | Gives you |
|---|---|---|
| 1 | Shared parser (CSV, mapping, fill-down, dates) | sheet → clean rows, fully tested |
| 2 | Import endpoint + `importKey` | rows land in Postgres as pending |
| 3 | Rubric points on approval | +5 instead of flat +50 |
| 4 | Import tab + bulk approve UI | teachers can do it end to end |
| 5 | Participation tracker endpoint + tab | the "track it down" view |
| 6 | Serverless-safe server (rate-limit store, inline sync, sweep jobs) | works without long-running workers |
| 7 | Vercel packaging (`api/` entry, `vercel.json`, Prisma target) | one free deploy for site + API |
| 8 | GitHub Actions: nightly sync, anchoring, encrypted backups | scheduled work + data safety for free |
| 9 | Free-tier setup runbook + first deploy | accounts, env vars, restore drill |
| later | Google Sheets auto-sync (Phase 2) | no manual CSV download |

All tasks are detailed in the plan file.

---

## 7. Hosting: free tiers only, no card

**Rule for this branch:** everything runs on free plans that need no credit card and no
cloud credits. Chosen approach: **everything on Vercel** (site + API in one project),
with free managed data services around it. Free-tier limits change; re-check each
one at signup.

```mermaid
flowchart LR
    U["Students · Teachers · Public"] --> V

    subgraph V["Vercel Hobby (one project, one domain)"]
        SPA["React build<br/>client/dist (static)"]
        FN["/api/* → Express app<br/>as a serverless function"]
    end

    FN --> NEON[("Neon Postgres<br/>free: 1 GB, scales to zero")]
    FN --> UP[("Upstash Redis<br/>free: 500K cmds/mo<br/>leaderboard + rate limits")]
    U -- "presigned upload/download" --> ST[("Object storage<br/>Supabase Storage 1 GB<br/>or Cloudflare R2 10 GB")]
    FN -- "sign URLs" --> ST
    FN --> SMTP["Gmail SMTP / Brevo<br/>verification + reset mail"]

    subgraph GH["GitHub Actions (free minutes)"]
        SYNC["nightly: sync linked accounts<br/>+ anchor pending records"]
        BK["nightly: encrypted pg_dump"]
        KA["weekly: storage keep-alive<br/>(Supabase only)"]
    end

    SYNC --> NEON
    SYNC --> UP
    SYNC --> CHAIN["Polygon Amoy testnet"]
    BK --> NEON
    BK --> ART[("encrypted backup artifacts<br/>30-day retention")]
    KA --> ST
    MON["UptimeRobot"] -. "pings /api/health" .-> FN
```

### What runs where

| Piece | Service (free) | Notes |
|---|---|---|
| React site | Vercel static | `client/dist`; SPA fallback to `index.html` |
| Express API | Vercel Function | the existing `app` from `server/src/index.ts`, no `listen()`; ≤ 300 s per request |
| Postgres | Neon | pooled URL for the app, direct URL for migrations; region Singapore (closest to India) |
| Redis | Upstash | leaderboard sorted sets, rate-limit counters, proof-of-work; **no BullMQ** |
| Certificate files | Supabase Storage *or* Cloudflare R2 | S3-compatible; browser uploads directly via presigned URLs, so files never pass through the function |
| Scheduled work | GitHub Actions cron | replaces the always-on BullMQ workers |
| Backups | GitHub Actions + `age` encryption | key held offline by an admin |
| Email | Gmail SMTP (app password) or Brevo | existing `mailer.ts` already takes SMTP settings |
| Blockchain | Polygon Amoy testnet | test MATIC from a faucet |
| Monitoring | UptimeRobot | `/api/health` already checks DB + Redis |

The site and API share one domain (`*.vercel.app`, or `cryptid.sece.ac.in` if college IT
adds a CNAME). Login cookies stay first-party, and the client's existing `baseURL: '/api'`
works unchanged.

### What changes in the server, and why

| Today (Docker / VM) | Problem on free serverless | Change |
|---|---|---|
| 6 BullMQ worker loops start with the server | No long-running process; idle BullMQ polling alone would use up Upstash's 500K free commands | `DISABLE_INLINE_WORKER=true` on Vercel. A user's "Sync now" runs that one sync **inside the request** (`processSyncJob`). The nightly GitHub Action runs `syncAll` for everyone. BullMQ stays available for the Docker path. |
| `express-rate-limit` default memory store | Each function instance has its own memory, so the login brute-force limit barely works | A small Redis-backed store on the existing `ioredis` client (no new dependency). |
| Notarization via `setImmediate` after the response | The function can be frozen as soon as it responds, so the work may never run | Approval just marks the record. A sweep job `anchorPending` (nightly Action) anchors approved records with `isAnchored = false`. |
| `recalculateHouseScores()` via `setImmediate` | Same freeze problem | Awaited before responding (one call per approve request, including bulk). |
| MinIO container | Not available | Same S3 code with new env values (endpoint, region, keys, bucket). |
| Caddy, PgBouncer | Not needed | Vercel terminates HTTPS; Neon provides pooling. |

### Protecting the data

- **Nightly backup:** a GitHub Action runs `pg_dump` against Neon's direct URL, gzips it,
  encrypts it with `age` to an admin's public key, and uploads it as an artifact (30-day
  retention). Only the encrypted file ever leaves Neon. The private key is never stored in GitHub.
- **Monthly copy:** an admin downloads one artifact to the department's Google Drive.
- **Restore drill:** documented steps to restore a backup into a fresh Neon branch and
  point a Vercel preview at it. Run once before going live.
- **Regions:** Neon and Upstash in Singapore or Mumbai, so student data stays in the region.
- **Secrets:** only in Vercel environment variables and GitHub repository secrets, never in git.
- **Production never runs the demo seed.** Real students come from the real roster.

### Free-tier headroom (500 students)

| Limit | Expected use | Headroom |
|---|---|---|
| Neon 1 GB storage | well under 50 MB | large |
| Neon 100 CU-hours / month | daytime traffic + nightly jobs, scales to zero after 5 min idle | comfortable; watch in the Neon dashboard |
| Upstash 500K commands / month | ~5–10K / day without BullMQ | ~2–3× |
| GitHub Actions 2,000 min / month (private repo) | ~10 min sync + ~2 min backup nightly ≈ 360 min | ~5× |
| Vercel Hobby functions | ≤ a few seconds per request | fine; Hobby is meant for non-commercial use, which a department tool is |

### What only a person can do (accounts)

Free signups with the project's own email, not a personal one, so the next batch can
take over: Vercel, Neon, Upstash, Supabase or Cloudflare, Brevo (if not using Gmail),
UptimeRobot. Generate the `age` key pair offline. All of these are listed step by step
in `docs/deploy/free-tier.md` (plan Task 9).
