# Deploying Cryptid on free tiers

This guide puts the whole site online without a credit card or paid plan:

| Piece | Service (free plan) | What it does |
|---|---|---|
| Website + API | **Vercel** Hobby | Serves the React build and runs Express as one serverless function |
| Database | **Neon** Postgres | Source of truth for users, points, achievements |
| Leaderboard + rate limits | **Upstash** Redis | Ranked leaderboards, login rate limits |
| File storage | **Supabase** Storage (S3 API) | Certificate uploads |
| Scheduled jobs, backups | **GitHub Actions** | Nightly platform sync, on-chain anchoring, encrypted backups |
| Uptime alerts | **UptimeRobot** | Emails the department if the site goes down |
| Email (optional) | **Brevo** or Gmail SMTP | Verification and notification emails |

Free-plan limits change; check each service's pricing page when you sign up. The numbers below
were right when this guide was written.

> **Never commit a secret.** Every value below goes into a service's settings page or GitHub's
> secrets page, not into the repository or a chat.

---

## 1. Create the accounts

Use the **department's shared email**, not a personal one, so the accounts outlive any one
student. Turn on two-factor sign-in wherever it is offered. Choose the **Free** plan everywhere.

### Neon (database)
1. Create a project, Postgres version 17, region **AWS Asia Pacific (Singapore)**.
2. On the dashboard, open **Connect**. Copy two connection strings:
   - **Pooled** (host contains `-pooler`). Add `&pgbouncer=true&connection_limit=1` to the end.
     This is `DATABASE_URL`.
   - **Direct** (turn pooling off). This is `DIRECT_URL`, and also the backup's `NEON_DIRECT_URL`.

### Upstash (Redis)
1. Create a Redis database, region **Singapore** (same region as Neon), eviction off.
2. Copy the `rediss://default:...@...upstash.io:6379` URL. This is `REDIS_URL`.

### Supabase (file storage)
Cloudflare R2 also works with this code, but it asks for a payment method even on its free
plan, so this guide uses Supabase.
1. Create a project, region **Singapore**.
2. **Storage → New bucket**: name `cryptid-certs`, **private** (not public).
3. **Storage → Settings → S3 Connection**: enable it, then **New access key**. Note:
   - Endpoint `https://<project-ref>.supabase.co/storage/v1/s3` → `MINIO_ENDPOINT` **and** `MINIO_PUBLIC_URL`
   - Region shown on that page → `MINIO_REGION`
   - Access key ID / secret → `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY`
   - `MINIO_BUCKET=cryptid-certs`
4. Uploads go straight from the browser to storage through a short-lived signed link. The
   first deploy checklist (step 4) tests this. If the upload fails with a CORS or signature
   error, stop and fix it before inviting students.
5. A free Supabase project **pauses after about a week without activity**. Certificate uploads
   and views count as activity during term; over long holidays, open the Supabase dashboard
   once a week, or add a weekly keepalive workflow.

### Vercel (website + API)
Sign up with **GitHub** (the account that can see the repository). Don't import the project
yet; that is step 4. The Hobby plan is meant for non-commercial projects, which fits a
department tool with no payments or ads.

### Email (optional)
Only needed if you turn on email verification (`REQUIRE_EMAIL_VERIFICATION=true`) or want
notification emails.
- **Brevo**: free plan, about 300 emails a day. **SMTP & API → SMTP** gives `SMTP_HOST`,
  `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASS`. Verify the sender address you put in `SMTP_FROM`.
- **Gmail**: turn on 2-Step Verification for the department account, create an **App password**,
  then `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=<the address>`, `SMTP_PASS=<app password>`.

### UptimeRobot
Sign up now; the monitors are set up in step 6.

---

## 2. Create the backup key

Backups are encrypted so that a leaked backup file is useless without the private key.

On one admin's laptop (macOS: `brew install age`; Linux: `apt install age`):

```bash
age-keygen -o cryptid-backup-key.txt
```

- The line starting `# public key: age1...` is the **public key**. It goes into GitHub as the
  secret `AGE_RECIPIENT` (step 5). It can only encrypt.
- The file itself is the **private key**. It is the only way to read a backup.
  - Keep **two copies, held by two different people** (for example, a password manager entry and
    an encrypted USB drive).
  - Never put it in the repository, Vercel, GitHub, or a chat.
  - Record who holds it in the handover table (step 9).

---

## 3. Prepare the database

From your laptop, in the repository root, after `pnpm install`:

```bash
export DATABASE_URL='<Neon DIRECT connection string>'
export DIRECT_URL="$DATABASE_URL"
pnpm --filter server exec prisma migrate deploy
pnpm --filter server exec tsx prisma/seedRubric.ts
```

- `migrate deploy` creates every table.
- `seedRubric.ts` loads the points rubric (for example COMP_ATTEND and COMP_WIN, which the sheet
  import uses). **Run it once, on the empty database.** It clears and rewrites the rubric, so
  don't re-run it after points have been awarded.
- **Do not run `db:seed` or `seedDepartmentStudents.ts` in production.** The first
  fills the site with demo people. The second gives students generated passwords and writes them
  to a plain-text file.
- Students create their own accounts at `/signup` with their college email (only
  `ALLOWED_EMAIL_DOMAIN` addresses are accepted). Make the first admin by signing up and then, in
  the Neon SQL editor:
  `UPDATE "User" SET role = 'ADMIN' WHERE email = '<their college email>';`
- Then close the terminal, or run `unset DATABASE_URL DIRECT_URL`.

---

## 4. Deploy on Vercel

1. **Add New → Project**, import the repository. Framework preset **Other**. Leave the build
   settings alone; `vercel.json` sets them.
2. **Settings → Environment Variables**, scoped to **Production** only (previews get their own database in item 4):

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DISABLE_INLINE_WORKER` | `true` |
   | `JWT_SECRET` | a long random string: `openssl rand -base64 48` |
   | `DATABASE_URL` | Neon pooled string with `&pgbouncer=true&connection_limit=1` |
   | `DIRECT_URL` | Neon direct string |
   | `REDIS_URL` | Upstash `rediss://` URL |
   | `CLIENT_URL` | the site address, e.g. `https://<project>.vercel.app` |
   | `ALLOWED_EMAIL_DOMAIN` | `@sece.ac.in` (default if unset) |
   | `MINIO_ENDPOINT`, `MINIO_PUBLIC_URL`, `MINIO_REGION`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET` | from Supabase |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | only if using email |
   | `GITHUB_TOKEN` | optional: a fine-grained token with no extra permissions, for higher GitHub API limits |
   | `POLYGON_AMOY_RPC_URL`, `BLOCKCHAIN_PRIVATE_KEY`, `ANCHOR_CONTRACT_ADDRESS` or `CRYPTID_REGISTRY_ADDRESS` | only if on-chain anchoring is set up |

   Leave `TRUST_PROXY` unset: its default (one proxy hop) is right behind Vercel, so rate limits
   see each student's real IP.
3. **Settings → Functions → Function Region**: **Singapore (sin1)**, next to the database.
4. Check a **preview** before production, without touching production data:
   - In Neon, create a branch `preview` right after step 3, before anyone signs up (a branch copies
     the data it starts from, so it must start empty apart from the rubric). Copy its pooled and direct strings.
   - In Vercel, add the same variables again scoped to **Preview**, but with the `preview` branch's
     `DATABASE_URL`/`DIRECT_URL` and a **different** `JWT_SECRET`. Branch previews (including ones
     from pull requests) then never see real students or production logins.
   - Deploy, and on the **preview** address check:
     - [ ] `/` loads, and `/leaderboard` opened directly (not by clicking) loads too
     - [ ] `/api/health` shows `"status":"ok","db":"connected","redis":"connected"`
     - [ ] sign up with a college email, log in, refresh: still logged in
     - [ ] upload a certificate and open it again (storage works)
     - [ ] the teacher dashboard's **Import sheet** preview runs on a downloaded sheet CSV

   If `/api/health` fails with a Prisma "query engine not found" error, the engine file was not
   packaged into the function. Add its folder to `includeFiles` in `vercel.json`
   (`node_modules/.pnpm/@prisma+client*/node_modules/.prisma/client/**`) and redeploy.
5. When everything passes, **promote** the deployment to production.

---

## 5. Turn on the scheduled jobs

GitHub → repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Used by | Value |
|---|---|---|
| `DATABASE_URL` | nightly jobs | Neon **direct** string (jobs are long-running scripts, not serverless) |
| `DIRECT_URL` | nightly jobs | Neon direct string |
| `REDIS_URL` | nightly jobs | Upstash URL |
| `PLATFORM_GITHUB_TOKEN` | nightly jobs, optional | same token as Vercel's `GITHUB_TOKEN` (GitHub forbids secrets named `GITHUB_*`) |
| `HTB_APP_TOKEN` | nightly jobs, optional | HackTheBox app token |
| `POLYGON_AMOY_RPC_URL`, `BLOCKCHAIN_PRIVATE_KEY`, `ANCHOR_CONTRACT_ADDRESS` / `CRYPTID_REGISTRY_ADDRESS` | nightly jobs, optional | anchoring; without them the anchor step does nothing |
| `NEON_DIRECT_URL` | backup | Neon direct string |
| `AGE_RECIPIENT` | backup | the `age1...` public key from step 2 |
| `MINIO_ENDPOINT`, `MINIO_REGION`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET` | storage keepalive | same Supabase S3 values as Vercel (prevents 7-day idle pause) |

Then **Actions → Nightly jobs → Run workflow**, and **Actions → Database backup → Run workflow**.
Both should go green, and the backup run should list a `cryptid-YYYY-MM-DD.dump.age` artifact.
After that they run every night (02:00 and 02:30 IST).

---

## 5b. Live Google Sheets sync & fair house scoring

House Cup standings in `/api/leaderboard/hall-of-fame` and `/api/leaderboard/house-score` are
automatically **roster-normalized** (`avgHouseSize / houseMembers`) so smaller houses such as
Purple compete on per-member merit rather than raw headcount.

Teachers can connect Google Sheets in **Teacher Dashboard → Import sheet** using three free-tier modes:

1. **Link-shared Google Sheet (zero setup):** Share the sheet as **Anyone with the link → Viewer** and paste its `#gid=...` URL. The Leaderboard checks for changes at most once every 45 seconds (via a distributed Redis lock and SHA-256 hash short-circuiting), and the nightly job syncs every active sheet.
2. **Instant `<2s` webhook (works even on private college domain sheets):** Click **Instant webhook** on any connected sheet in the dashboard, copy the pre-filled Google Apps Script snippet into **Extensions → Apps Script**, and attach an **On edit** trigger. Every edit pushes directly to `/api/integrations/sheets/webhook` with `X-Sheet-Webhook-Secret`.
3. **Optional Service Account (`GOOGLE_SERVICE_ACCOUNT_JSON`):** To pull private domain sheets directly without an Apps Script trigger, add a Google Cloud service account JSON credential to Vercel and GitHub Actions secrets and share the sheets view-only with its `client_email`.

---

## 6. Uptime monitoring

In UptimeRobot, create two **HTTP(s)** monitors that alert the department email:

1. `https://<site>/`, every **5 minutes**. This page is static, so checking it is free.
2. `https://<site>/api/health`, **keyword** `"db":"connected"`, every **60 minutes**.

Don't check `/api/health` every 5 minutes. Each check queries the database, and Neon only
sleeps after 5 idle minutes, so a 5-minute check keeps it awake around the clock. That would
use up the monthly compute allowance in about two weeks.

---

## 7. Restore drill (do it once now, then once a term)

A backup you've never restored is a guess. With PostgreSQL 17 client tools installed locally
(`brew install libpq` and add its `bin` to `PATH`; `pg_restore` 16 refuses newer dumps):

1. Download the latest `cryptid-....dump.age` artifact from **Actions → Database backup**.
2. In Neon, create a **branch** named `restore-drill` and copy its direct string.
3. Restore:
   ```bash
   age -d -i cryptid-backup-key.txt cryptid-YYYY-MM-DD.dump.age \
     | pg_restore --no-owner --no-privileges --clean --if-exists --dbname '<restore-drill direct string>'
   ```
4. In the Neon SQL editor on that branch, compare with production:
   `SELECT (SELECT count(*) FROM "User"), (SELECT count(*) FROM "Achievement"), (SELECT count(*) FROM "PointsTransaction");`
5. Optional: point a Vercel **preview** at the branch (`DATABASE_URL`/`DIRECT_URL`) and log in.
6. Delete the branch.

To recover for real, restore the same way into a fresh branch, check it, then switch Vercel's
`DATABASE_URL`/`DIRECT_URL` to that branch and redeploy.

---

## 8. Free-tier watch list

Check these dashboards once a month, and before exam weeks or big imports:

| Service | Limit (free) | What happens at the limit | What uses it |
|---|---|---|---|
| Neon | ~100 compute-unit hours a month, 0.5 GB storage | compute pauses until next month; when storage is full, writes fail | site traffic, nightly jobs, `/api/health` checks |
| Upstash | 500K commands a month | Redis calls fail: the leaderboard shows an error; login keeps working but without brute-force limiting | logins, complaint status checks, leaderboard reads, point awards, nightly sync |
| Supabase | 1 GB files; pauses after ~1 week idle | uploads fail; paused project needs a manual restore from its dashboard | certificate uploads |
| Vercel Hobby | function hours and bandwidth (see usage page) | deployments may be paused | every page and API call |
| GitHub Actions | unlimited for public repos; 2,000 min/month for private | scheduled runs stop | nightly jobs (~20–30 min with ~600 linked accounts), backup (~2 min) |

If usage creeps toward a limit, look at what changed (a new monitor, a bot hammering login)
before reaching for a paid plan.

---

## 9. Handover

Keep this table in a private place (not the repository) and update it when people graduate:

| Account / secret | Held by | Backup holder |
|---|---|---|
| Department email (owns every account) | | |
| Vercel | | |
| Neon | | |
| Upstash | | |
| Supabase | | |
| UptimeRobot / Brevo | | |
| GitHub repository admin | | |
| `age` private backup key | | |
| `JWT_SECRET` (changing it logs everyone out) | | |

At handover: add the new maintainer to each service, check they can sign in, walk through the
restore drill together, then remove the leaving maintainer.
