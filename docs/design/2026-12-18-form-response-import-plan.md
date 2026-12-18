# Participation Sheet Import Implementation Plan


**Goal:** Teachers upload the "Participation Details" tab of a batch's hackathon/CTF sheet as CSV; rows become pending achievements with suggested rubric points, which teachers approve in bulk.

**Architecture:** Pure parsing and row-mapping logic in the `shared` workspace package (used by the client, tested from the server's vitest). Server: one import endpoint (dry-run / commit) and an `importKey` column for de-duplication; the existing `/admin/approve` batch endpoint starts honouring rubric points. Client: an "Import" tab in `AdminDashboard` and checkboxes on the approval queue.

**Tech Stack:** TypeScript, Express, Prisma 6 / Postgres, zod (in `shared`), React + TanStack Query, vitest + supertest.

**Spec:** `docs/design/2026-12-18-form-response-import-design.md`

## Global Constraints

- **Free tiers only, no card:** Vercel Hobby (site + API), Neon (Postgres), Upstash (Redis), Supabase Storage or Cloudflare R2 (files), GitHub Actions (scheduled work, backups). Nothing may depend on a long-running process. See architecture doc §7.
- No new dependencies; CSV parsing is hand-written in `shared`.
- Import never sets `pointsAwarded`, never approves, never touches leaderboard/house points.
- Phone and email columns never leave the browser: the request schema has no field for them.
- Teacher/admin only, server-side: `requireAuth, requireRole(["ADMIN", "TEACHER"])`.
- Max 2,000 rows per request → otherwise `400`.
- **Server tests truncate every table in `DATABASE_URL` before each test**, which wipes the local demo seed. Restore afterwards with `command pnpm run db:seed` from the repo root.
- Call pnpm as `command pnpm` in this shell (a broken zsh wrapper shadows `pnpm`).
- Work on branch `feat/participation-sheet-import`. Commit messages describe the software change only.

## Review Focus

1. Fill-down must stop at the next row that has its own roll number, and a leading blank-roll row (no student above) is an error. → Task 1 test.
2. Mixed day-first dates from the real sheets: `08-04-2025`, `20/02/2026`, `04-07-26`, `11 July 2026`, `24-July-2026`, `14-July -2026`, `17-Apr-2026`, `5-6-2025` → all parsed day-first. → Task 1 test.
3. Same event typed with different case/spacing for one student (`JUNIOR CRYPT` / `Junior  crypt`, same date) is one duplicate, not two imports. → Task 2 test.
4. The `Proof Link: Contact No` header must not be auto-mapped to anything (it holds phone numbers). → Task 1 test.
5. Bulk approving the same items twice (double click / two teachers) awards points once. → Task 3 test.

---

### Task 1: Shared parsing and row mapping

**Files:**
- Create: `shared/src/participationImport.ts`
- Modify: `shared/src/index.ts` (re-export)
- Test: `server/src/__tests__/participationImport.parse.test.ts` (imports from `"shared"`)

**Interfaces — Produces:**
- `parseCsv(text: string): string[][]` — RFC 4180: BOM stripped, `""` escapes, quoted commas/newlines, CRLF; drops rows whose cells are all blank.
- `type ImportField = "rollNo" | "eventName" | "type" | "fromDate" | "semester" | "result" | "prizeAmount" | "organiser" | "scope" | "mode" | "days" | "teamName"`
- `type ColumnMapping = Partial<Record<ImportField, number>>`
- `guessColumnMapping(headers: string[]): ColumnMapping` — normalise header (lowercase, collapse whitespace). Skip any header containing `contact`, `phone`, `mail`. Rules, first match wins, each column used once, checked in this order: rollNo `roll`; eventName `name of the hackathon`; type `hackathon/ctf` or `hackathon/ ctf`; fromDate `from date`; semester `semester`; result `prize won`; prizeAmount `prize amount`; organiser `organizing`; scope `internal`; mode `mode`; days `no of days`; teamName `name of the team`.
- `parseDayFirstDate(value: string): string | null` → `YYYY-MM-DD`. Accepts `d[-/ ]m[-/ ]yy|yyyy` where `m` is a number, a 3-letter month or a full month name, tolerating extra spaces around separators; 2-digit year → 20yy; invalid calendar dates → `null`.
- `type ImportRow = { sourceRow: number; rollNo: string; eventName: string; category: "HACKATHON" | "CTF"; date: string | null; semester: number | null; result: "PRIZE_WON" | "PARTICIPATED"; prizeAmount?: string; details?: string }` — `details` = present parts of organiser · scope · mode · "N days" · "Team: X", joined with ` · `.
- `type RowProblem = { sourceRow: number; reason: string }`
- `buildImportRows(table: string[][], mapping: ColumnMapping, opts: { fillDown: boolean }): { rows: ImportRow[]; problems: RowProblem[] }` — skips header row; `sourceRow` is the 1-based sheet row (header = 1). Problems: `"No roll number"`, `"Missing event name"`, `"Missing type"` (type not hackathon/ctf, case-insensitive). Blank result → `PARTICIPATED`. Unreadable date → `date: null` (not a problem).
- `ImportRequestSchema` (zod): `{ dryRun: boolean, rows: ImportRow[] (max 2000) }` with string length caps (rollNo 20, eventName 200, prizeAmount 100, details 1000); `type ImportRequest`.
- `type ImportRowResult = { sourceRow: number; status: "ready" | "duplicate" | "error"; reason?: string; studentName?: string; dateMissing?: boolean }`
- `type ImportResponse = { summary: { ready: number; duplicate: number; error: number; dateMissing: number; imported: number }; rows: ImportRowResult[] }`

- [ ] **Step 1: Write the failing tests**

```ts
const HEADERS = ["S.NO","Roll No.","Student Name","Proof Link: Contact No","E-mail Id","Name of the Team",
  "Participated Year I/II","Participated Semester\n1/2/3","Hackathon/CTF","Name of the Hackathon\n/CTF",
  "Name of Organizing Institute/\nCollege / External agency","Internal / External","Mode\nPhysical / Online",
  "No of days","From Date\n(DD-MON-YYYY)","To Date\n(DD-MON-YYYY)","Venue","Prize Won / Participated","Prize Amount / Voucher \nIf any"];

it("guesses mapping and never maps contact/email columns", () => {
  const m = guessColumnMapping(HEADERS);
  expect(m).toMatchObject({ rollNo: 1, teamName: 5, semester: 7, type: 8, eventName: 9, organiser: 10,
    scope: 11, mode: 12, days: 13, fromDate: 14, result: 17, prizeAmount: 18 });
  expect(Object.values(m)).not.toContain(3);
  expect(Object.values(m)).not.toContain(4);
});
it("parses the date formats found in the sheets, day-first", () => {
  expect(["08-04-2025","20/02/2026","04-07-26","11 July 2026","24-July-2026","14-July -2026","17-Apr-2026","5-6-2025"]
    .map(parseDayFirstDate)).toEqual(["2025-04-08","2026-02-20","2026-07-04","2026-07-11","2026-07-24","2026-07-14","2026-04-17","2025-06-05"]);
  expect(parseDayFirstDate("31-02-2026")).toBeNull();
  expect(parseDayFirstDate("")).toBeNull();
});
it("fills roll numbers down until the next student", () => {
  const t = [HEADERS,
    row({ roll: "24SY002", event: "HackVega", type: "Hackathon" }),
    row({ roll: "", event: "L3m0n CTF", type: "CTF", result: "Prize Won" }),
    row({ roll: "24SY003", event: "Fiestaa", type: "Hackathon" }),
    row({ roll: "", event: "Crest CTF", type: "CTF" })];
  const { rows, problems } = buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true });
  expect(rows.map(r => [r.sourceRow, r.rollNo, r.result])).toEqual([
    [2,"24SY002","PARTICIPATED"],[3,"24SY002","PRIZE_WON"],[4,"24SY003","PARTICIPATED"],[5,"24SY003","PARTICIPATED"]]);
  expect(problems).toEqual([]);
});
it("reports a leading blank roll and missing type", () => {
  const t = [HEADERS, row({ roll: "", event: "X", type: "CTF" }), row({ roll: "24SY001", event: "Y", type: "" })];
  expect(buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true }).problems)
    .toEqual([{ sourceRow: 2, reason: "No roll number" }, { sourceRow: 3, reason: "Missing type" }]);
});
it("parses quoted CSV with BOM and CRLF", () => {
  expect(parseCsv('\uFEFFa,"b, ""c""\nd"\r\n1,2\r\n,\r\n')).toEqual([["a",'b, "c"\nd'],["1","2"]]);
});
```
(`row({...})` is a local helper that returns a 19-cell array placing values at the HEADERS indices.)

- [ ] **Step 2: Run, expect FAIL** — `cd server && command pnpm exec vitest run src/__tests__/participationImport.parse.test.ts`
- [ ] **Step 3: Implement** `shared/src/participationImport.ts` per the interfaces.
- [ ] **Step 4: Run, expect PASS**; `command pnpm --filter shared typecheck` clean.
- [ ] **Step 5: Commit** — `git add shared/src/participationImport.ts shared/src/index.ts server/src/__tests__/participationImport.parse.test.ts && git commit -m "Add CSV parsing and row mapping for participation sheet import"`

---

### Task 2: Import endpoint

**Files:**
- Modify: `server/prisma/schema.prisma` — `Achievement`: add `importKey String? @unique`
- Create: migration `cd server && command pnpm exec prisma migrate dev --name add_achievement_import_key`
- Create: `server/src/lib/participationImport.ts`
- Modify: `server/src/routes/admin.ts` — `POST /achievements/import`
- Test: `server/src/__tests__/participationImport.route.test.ts`

**Interfaces:**
- Consumes: Task 1's `ImportRequestSchema`, `ImportRow`, `ImportResponse`; `logAction` (`server/src/lib/audit.ts`).
- Produces:
  - `importKeyFor(row: ImportRow): string` — hex SHA-256 of `ROLL|event|when`, where ROLL = trimmed uppercase roll, event = lowercase with whitespace collapsed, when = `row.date ?? ("sem" + row.semester)`.
  - `runImport(rows: ImportRow[], opts: { dryRun: boolean; actorId: string }): Promise<ImportResponse>`
  - Route returns `200 ImportResponse`, `400 { error }` on schema failure.

`runImport` rules:
- One query for students: `SELECT id, name, role, "rollNo" FROM "User" WHERE upper(trim("rollNo")) = ANY(${rolls})`.
- Per row: unknown → error `"Unknown roll number"`; role ≠ STUDENT → error `"Not a student account"`; key seen earlier in the upload or in the DB → `duplicate`; else `ready` (`dateMissing: true` when `date` is null).
- Rubric lookup once: `pointsRubric.findUnique({ where: { activityKey } })` for `COMP_ATTEND` and `COMP_WIN`; result `PARTICIPATED` → COMP_ATTEND id, `PRIZE_WON` → COMP_WIN id (null if missing).
- Achievement data: `title` eventName trimmed; `category`; `position` "Prize Won" | "Participant"; `prize` prizeAmount; `semester` `"Sem N"` or null; `date` = `row.date` or today; `description` = details plus `"Date not given in sheet"` line when date null; `rubricId`; `importKey`.
- Commit: inside `prisma.$transaction`, `achievement.createMany({ data, skipDuplicates: true })` then `logAction(actorId, "ACHIEVEMENT_IMPORT", "Achievement", "bulk", summary)`; `imported` = createMany count. Dry run writes nothing, `imported: 0`.

- [ ] **Step 1: Failing tests** (seed STUDENT `24SY001`, TEACHER with rollNo `FAC009`, rubric rows `COMP_ATTEND` 5 / `COMP_WIN` 5; token helper as in `perks.test.ts`):
  - student token → 403
  - dry run: `[24sy001 ready, 99SY999 "Unknown roll number"]`, `achievement.count() === 0`
  - `" 24sy001 "` matches; `FAC009` → `"Not a student account"`
  - commit: created row has `status PENDING_VERIFICATION`, `pointsAwarded null`, `position "Participant"`, `rubricId` = COMP_ATTEND id, `semester "Sem 3"`; student `points` unchanged; one `auditLog` with action `ACHIEVEMENT_IMPORT`
  - date null → `dateMissing: true`, description contains `"Date not given in sheet"`
  - `"JUNIOR CRYPT"` and `"Junior  crypt"` same roll and date in one upload → `{ ready: 1, duplicate: 1, imported: 1 }`; re-post → `{ ready: 0, duplicate: 2, imported: 0 }`
  - two concurrent commits of the same row → `achievement.count() === 1`
  - 2,001 rows → 400
- [ ] **Step 2: Run, expect FAIL** — `cd server && command pnpm exec vitest run src/__tests__/participationImport.route.test.ts`
- [ ] **Step 3: Schema + migration**, `command pnpm exec prisma generate`.
- [ ] **Step 4: Implement** lib + route.
- [ ] **Step 5: Run, expect PASS**; `command pnpm --filter server typecheck` clean.
- [ ] **Step 6: Commit** — `git add server/prisma server/src/lib/participationImport.ts server/src/routes/admin.ts server/src/__tests__/participationImport.route.test.ts && git commit -m "Add endpoint to import participation sheet rows as pending achievements"`

---

### Task 3: Rubric points in the approval queue

**Files:**
- Modify: `server/src/routes/admin.ts` — `GET /approvals` (achievement items include `points: a.rubric?.points`, `include: { rubric: { select: { points: true } } }`); `POST /approve` achievement branch: points = `a.pointsAwarded ?? a.rubric?.points ?? 50` (include `rubric` in its `findMany`).
- Test: `server/src/__tests__/participationImport.approve.test.ts`

- [ ] **Step 1: Failing tests:**
  - achievement with COMP_WIN rubric (5 pts) approved via `POST /api/admin/approve { items:[id], action:"approve" }` → student `points` +5, `pointsAwarded === 5`
  - achievement without rubric → +50 (unchanged behaviour)
  - `GET /api/admin/approvals` → that achievement item has `points: 5`
  - two concurrent `POST /approve` with the same ids → points added once
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS**; full suite `cd server && command pnpm exec vitest run` all PASS; typecheck clean.
- [ ] **Step 5: Restore demo data** — `command pnpm run db:seed`.
- [ ] **Step 6: Commit** — `git commit -m "Use suggested rubric points when approving achievements" -- server/src/routes/admin.ts server/src/__tests__/participationImport.approve.test.ts`

---

### Task 4: Import screen and bulk approval UI

**Files:**
- Create: `client/src/components/AdminImportTab.tsx`
- Modify: `client/src/pages/AdminDashboard.tsx` — tab union (~line 59) gets `"import"`; tab button "Import sheet"; render like `<AdminRubricTab />` (~line 1698). Approval list: a checkbox per item, "Select all achievements", and "Approve selected (N)" calling the existing `/admin/approve` with `items: selectedIds`, then invalidating `["admin-approvals"]`.

**Interfaces — Consumes:** `parseCsv`, `guessColumnMapping`, `buildImportRows`, `ImportRow`, `ImportResponse`, `ColumnMapping` from `"shared"`.

Screen (styles follow `AdminRubricTab`):
1. Help text: "Open the batch's sheet, select the Participation Details tab, then File → Download → Comma-separated values (.csv)." File input `accept=".csv"`.
2. Mapping: one select per `ImportField` listing headers (prefilled from `guessColumnMapping`, roll number / event name / type required). Checkbox "Blank roll number = same student as the row above" (checked).
3. "Check rows": `buildImportRows` → POST `{ dryRun: true, rows }`. Show counts: ready, duplicate, error (server errors + client `problems`), date missing; table: sheet row, roll no, student, event, type, result, status, reason.
4. "Import N rows" (disabled when ready is 0) → POST `{ dryRun: false, rows }` → "Imported N — review them in Approvals"; invalidate `["admin-approvals"]`.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Typecheck** — `command pnpm --filter client exec tsc -b --noEmit` → clean.
- [ ] **Step 3: Verify with the real sheets** — start infra and `command pnpm dev`; log in as the seeded teacher; download each batch's Participation Details tab as CSV and import it. Expect: III CYS ≈272 data rows and II CYS ≈245 rows all mapped automatically; every roll number found among seeded `24SY`/`25SY` students or listed as unknown; no phone/email values in the network request payload (check in devtools); re-import shows everything as duplicate. Then select all in Approvals, "Approve selected", and confirm leaderboard house totals rise by 5 per approved row.
- [ ] **Step 4: Commit** — `git commit -m "Add participation sheet import screen and bulk approval" -- client/src/components/AdminImportTab.tsx client/src/pages/AdminDashboard.tsx`

---

### Task 5: Participation tracker

**Files:**
- Create: `server/src/lib/participation.ts`
- Modify: `server/src/routes/admin.ts` — `GET /participation`
- Create: `client/src/components/AdminParticipationTab.tsx`
- Modify: `client/src/pages/AdminDashboard.tsx` — tab `"participation"`, label "Participation tracker"
- Test: `server/src/__tests__/participation.tracker.test.ts`

**Interfaces — Produces:**
- `getParticipation(filter: { batch: string; semester?: number; type?: "HACKATHON" | "CTF"; status?: "APPROVED" | "PENDING_VERIFICATION" | "ALL" }): Promise<ParticipationReport>`
- `type ParticipationReport = { totals: { students: number; entries: number; prizes: number; noParticipation: number }; students: Array<{ userId: string; rollNo: string; name: string; house: string; hackathons: number; ctfs: number; prizes: number; points: number }> }` — students sorted by `hackathons + ctfs` desc, then rollNo; `points` = sum of `pointsAwarded` for the filtered entries.
- `GET /api/admin/participation?batch=24SY&semester=3&type=CTF&status=APPROVED` → `200 ParticipationReport`; `batch` required, `/^\d{2}[A-Z]{2}$/` after uppercasing, else `400`. Default `status` = `APPROVED`.
- Student drill-down reuses existing data: `GET /api/admin/participation/:userId` → `{ entries: Array<{ id, title, category, date, semester, position, status, pointsAwarded }> }` filtered the same way.

- [ ] **Step 1: Failing tests** (two `24SY` students, one `25SY` student; achievements across CTF/HACKATHON, semesters 3/4, approved/pending, one "Prize Won"):
  - batch `24SY` returns only the two 24SY students; the one with no entries counts in `noParticipation`
  - `semester=3&type=CTF` counts only matching approved rows
  - `status=ALL` includes pending
  - `prizes` counts `position === "Prize Won"`
  - student token → 403; `batch=bad` → 400
- [ ] **Step 2: Run, expect FAIL** — `cd server && command pnpm exec vitest run src/__tests__/participation.tracker.test.ts`
- [ ] **Step 3: Implement** with one `user.findMany({ where: { role: "STUDENT", rollNo: { startsWith: batch } }, select: …, include: { achievements: { where: filters } } })` and count in TypeScript (≤ ~200 students per batch, so no SQL aggregation needed).
- [ ] **Step 4: Run, expect PASS**; typecheck clean; `command pnpm run db:seed` to restore demo data.
- [ ] **Step 5: Client tab** — filters (batch select from distinct roll prefixes in the report, semester 1–8, type, status), totals strip, sortable table, row click → entries list, "Export CSV" of the visible table generated client-side. `command pnpm --filter client exec tsc -b --noEmit` clean.
- [ ] **Step 6: Verify in the app** — after importing and approving the real sheets, batch `24SY` shows ≈55 students with entries and totals match the sheet's own "Count" tab.
- [ ] **Step 7: Commit** — `git commit -m "Add participation tracker for teachers" -- server/src/lib/participation.ts server/src/routes/admin.ts server/src/__tests__/participation.tracker.test.ts client/src/components/AdminParticipationTab.tsx client/src/pages/AdminDashboard.tsx`

---

### Task 6: Serverless-safe server

**Files:**
- Create: `server/src/lib/rateLimitStore.ts`
- Modify: `server/src/index.ts`, `server/src/routes/auth.ts`, `server/src/routes/complaints.ts` (pass `store` to the three `rateLimit({...})` calls; each with its own `prefix`)
- Create: `server/src/jobs/syncAll.ts`, `server/src/jobs/anchorPending.ts`
- Modify: `server/src/routes/integrations.ts` (inline sync when `DISABLE_INLINE_WORKER === "true"`), `server/src/routes/admin.ts` (remove the four `setImmediate` calls)
- Modify: `server/package.json` scripts: `"job:sync": "tsx src/jobs/syncAll.ts"`, `"job:anchor": "tsx src/jobs/anchorPending.ts"`
- Test: `server/src/__tests__/serverless.test.ts`

**Interfaces — Produces:**
- `class RedisRateLimitStore implements Store` (express-rate-limit's `Store` type) — `constructor(opts: { prefix: string })`; `init({ windowMs })`; `increment(key)` → `{ totalHits, resetTime }` via one `MULTI`: `INCR k`, `PEXPIRE k windowMs NX`, `PTTL k`; `decrement`, `resetKey`. Uses the exported `redis` from `server/src/lib/redis.ts`.
- `syncAll(opts?: { providers?: Provider[] }): Promise<{ ok: number; failed: number }>` — loads every linked account, calls `processSyncJob({ data: { userId, provider, handle } } as Job<SyncJobData>)` sequentially, waits between calls per provider using the rate in `QUEUE_CONFIGS`, logs and counts failures without stopping. Entry block runs it when executed directly, then `prisma.$disconnect()` and `redis.quit()`.
- `anchorPending(limit = 50): Promise<{ anchored: number; skipped: number }>` — approved achievements and verified certificates with `isAnchored: false` whose owner has a `walletAddress`; reuses `computeAchievementHash` / `mintAchievementSBT` and `computeCertificateHash` / `anchorCertificateHash`; returns early with `{0,0}` when `blockchainEnabled()` is false.
- Admin approve paths: `await recalculateHouseScores()` before responding; no notarization at approval time.

- [ ] **Step 1: Failing tests**
  - rate limit: with `authLimiter`'s limit, the (limit+1)th login attempt from the same IP → 429, **and** a Redis key with the auth prefix exists (proves it isn't the memory store)
  - inline sync: with `DISABLE_INLINE_WORKER=true` and the platform fetcher mocked (`vi.mock("../lib/platforms/github.js")`), `POST` sync for a linked GitHub account → 200 and the user's synced stats updated; `getQueue` is not called
  - approve: after `POST /api/admin/approve`, `HousePoints` already reflects the approval when the response arrives (no wait)
  - `anchorPending` with `blockchainEnabled` mocked false → `{ anchored: 0, skipped: 0 }`, no DB writes; with mocked anchor functions → sets `isAnchored: true` and `blockchainTxHash`
- [ ] **Step 2: Run, expect FAIL** — `cd server && command pnpm exec vitest run src/__tests__/serverless.test.ts`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS**; full suite `command pnpm exec vitest run` passes; typecheck clean; `command pnpm run db:seed` to restore demo data.
- [ ] **Step 5: Commit** — `git commit -m "Make the API safe to run without long-running workers" -- server/src server/package.json`

---

### Task 7: Vercel packaging

**Files:**
- Create: `api/index.ts` — `import { app } from "../server/src/app.js"; export default app;`
- Create: `server/src/app.ts` — move app construction out of `server/src/index.ts` so importing it has no side effects (no `listen`, no workers); `index.ts` imports `app` and keeps `listen` + workers for Docker/dev. Tests keep importing `app` from `../index.js`, which re-exports it.
- Create: `vercel.json`
- Modify: `server/prisma/schema.prisma` generator: `binaryTargets = ["native", "rhel-openssl-3.0.x"]`
- Modify: root `package.json`: `"vercel-build": "pnpm --filter server exec prisma generate && pnpm --filter shared --if-present build && pnpm --filter client build"`

`vercel.json` decisions:
```json
{
  "installCommand": "pnpm install --frozen-lockfile",
  "buildCommand": "pnpm run vercel-build",
  "outputDirectory": "client/dist",
  "functions": { "api/index.ts": { "maxDuration": 60, "includeFiles": "server/prisma/schema.prisma" } },
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api" },
    { "source": "/((?!assets/).*)", "destination": "/index.html" }
  ]
}
```
Production env on Vercel: `DISABLE_INLINE_WORKER=true`, `TRUST_PROXY` set so `req.ip` is the client IP behind Vercel (match the existing `trustProxyHops` variable name in `index.ts`), plus `DATABASE_URL` (Neon pooled, `?pgbouncer=true&connection_limit=1`), `DIRECT_URL`, `REDIS_URL` (`rediss://` Upstash), `JWT_SECRET`, storage `MINIO_*`, `SMTP_*`, blockchain vars.

- [ ] **Step 1: Refactor** `app.ts` / `index.ts`; full server suite still passes (no behaviour change).
- [ ] **Step 2: Add** `api/index.ts`, `vercel.json`, binary target, build script.
- [ ] **Step 3: Verify the build locally** — `command pnpm run vercel-build` succeeds and `client/dist/index.html` exists; `command pnpm run typecheck` clean.
- [ ] **Step 4: Verify on a Vercel preview** (after Task 9's accounts exist): `/` loads, `/leaderboard` deep link loads (SPA fallback), `GET /api/health` → `{"status":"ok","db":"connected","redis":"connected"}`, login works and sets the cookie, a certificate upload reaches storage.
- [ ] **Step 5: Commit** — `git commit -m "Package site and API for a single Vercel deployment" -- api vercel.json package.json server/src/app.ts server/src/index.ts server/prisma/schema.prisma`

---

### Task 8: Scheduled jobs and encrypted backups (GitHub Actions)

**Files:**
- Create: `.github/workflows/nightly-jobs.yml` — `schedule: cron "30 20 * * *"` (02:00 IST) + `workflow_dispatch`; Node 22 + pnpm; `pnpm install --frozen-lockfile`; `pnpm --filter server exec prisma generate`; `pnpm --filter server run job:sync`; `pnpm --filter server run job:anchor`. Env from secrets: `DATABASE_URL`, `REDIS_URL`, platform tokens, blockchain vars. `timeout-minutes: 30`.
- Create: `.github/workflows/backup.yml` — `schedule: cron "0 21 * * *"` + `workflow_dispatch`; install `postgresql-client-16` and `age`; `pg_dump "$NEON_DIRECT_URL" --format=custom --no-owner | age -r "$AGE_RECIPIENT" > cryptid-$(date -u +%F).dump.age`; fail if the file is under 1 KB; `actions/upload-artifact` with `retention-days: 30`.
- Create (only if Supabase Storage is chosen): `.github/workflows/storage-keepalive.yml` — weekly `curl` to an authenticated lightweight storage/list call so the project isn't paused.
- Do not modify `ci.yml` or `deploy.yml`.

- [ ] **Step 1: Write the workflows.**
- [ ] **Step 2: Lint** — `actionlint` if installed, otherwise `python3 -c "import yaml,sys; [yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/*.yml` → no errors.
- [ ] **Step 3: Dry-run the jobs locally** against the dev DB: `command pnpm --filter server run job:sync` and `job:anchor` exit 0; run the backup pipeline locally with a throwaway `age` key against the dev DB and restore it with `age -d … | pg_restore --dbname=<scratch db>`; row counts of `User` and `Achievement` match.
- [ ] **Step 4: After secrets are set (Task 9)**, run both workflows once with `workflow_dispatch` and check they pass and the artifact appears.
- [ ] **Step 5: Commit** — `git commit -m "Add nightly sync, anchoring and encrypted backup workflows" -- .github/workflows/nightly-jobs.yml .github/workflows/backup.yml`

---

### Task 9: Free-tier setup runbook and first deploy

**Files:**
- Create: `docs/deploy/free-tier.md`

Contents (step lists, no secrets):
1. Accounts on the department's shared email: Vercel, Neon, Upstash, Supabase or Cloudflare (R2), Brevo (optional), UptimeRobot. For each: plan = Free, region (Neon/Upstash: Singapore or Mumbai), what to copy into which env var.
2. `age-keygen` on an admin's machine; public key → GitHub secret `AGE_RECIPIENT`; private key kept offline (two copies, two people).
3. Database: `DIRECT_URL=<neon direct> command pnpm --filter server exec prisma migrate deploy`. **Do not seed demo data.** Load real roster (existing admin flows / import).
4. Vercel: import repo, framework "Other", env vars from the Task 7 list, deploy preview, run the Task 7 Step 4 checks, then promote.
5. GitHub repository secrets for Task 8; run each workflow once manually.
6. UptimeRobot monitor on `/api/health`, alert to the department email.
7. Restore drill: download a backup artifact, decrypt, `pg_restore` into a new Neon branch, point a Vercel preview at it, log in, check counts.
8. Free-tier watch list: Neon CU-hours, Upstash commands, Actions minutes; what each limit does when hit (Neon blocks writes when storage is full; Upstash returns errors past its command limit).
9. Handover: who holds which account and the `age` private key.

- [ ] **Step 1: Write the runbook.**
- [ ] **Step 2: Walk it once** with the user creating the accounts (accounts, logins and keys are created by the user, not by an agent); fill any step that turned out wrong.
- [ ] **Step 3: Commit** — `git commit -m "Add free-tier deployment runbook" -- docs/deploy/free-tier.md`
