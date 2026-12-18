# Cryptid — Master Production Deployment Plan & Infrastructure Sizing Specification

**Target Domain:** `https://cryptid.sece.ac.in`  
**User Scale Trajectory:** `500` Students (Launch) → `2,500` Students (Department-Wide) → `10,000` Students (Campus-Wide)  
**Core Stack:** React 19 + Vite SPA (`client/`), Node.js 22 + Express 5 (`server/`), PostgreSQL 16 + Prisma 6 + PgBouncer, Redis 7 + BullMQ, S3 Object Storage, Polygon Amoy/PoS Notary, Caddy 2  
**Currency Reference:** `1 USD ≈ ₹85 INR` *(Indian cloud estimates include 18% GST where applicable)*

---

## 1. Final Architecture Decision: Which Vendors & Services We Rely On

To deploy Cryptid **without rewriting working code**, **without surprise usage bills**, and **with easy handover to future student batches**, we use a **Hybrid Edge + Single-Node Docker Core** architecture across **two core vendors** (plus free auxiliary services):

| Layer | Chosen Vendor & Service | Monthly Cost | Exact Role in Cryptid |
| :--- | :--- | :--- | :--- |
| **1. Primary Compute, DB & Queue Core** | **AWS Lightsail (Mumbai `ap-south-1`)** — *4 GB RAM Linux Bundle*<br>*(Budget Alternative: **Hostinger KVM 2 Mumbai** 8 GB RAM via Annual UPI)* | **$20 – $24 / mo**<br>*(~₹2,000–₹2,400/mo incl. GST; or ~₹850/mo on Hostinger KVM 2)* | Runs `docker-compose.yml`: **Caddy 2**, **Express 5 API**, **BullMQ Sync Workers**, **PgBouncer**, **PostgreSQL 16**, and **Redis 7** on an isolated private Docker network. |
| **2. CDN, WAF, DNS & SSL Edge** | **Cloudflare Free Plan** *(Chennai / Mumbai Edge PoPs)* | **$0 / mo** | Terminates edge HTTPS, mitigates DDoS/bot attacks, and caches static React/Vite assets (`<15 ms` latency across South India). |
| **3. Certificate & Backup Object Storage** | **Cloudflare R2 Object Storage** *(S3-Compatible API)* | **$0 / mo**<br>*(First 10 GB/mo free + **$0 egress forever**)* | Replaces self-hosted MinIO disk bloat via `server/src/lib/minio.ts`. Stores student PDF/image certificates (`cryptid-certs`) and off-site encrypted DB dumps (`cryptid-backups`). |
| **4. Transactional Email (OTP / Reset)** | **SECE Institutional SMTP** (`@sece.ac.in` Google Workspace / M365)<br>*(Fallback: **Brevo** or **Resend** Free Tier — 3,000 emails/mo)* | **$0 / mo** | Sends account verification links, password resets, and critical notifications via `server/src/lib/mailer.ts`. |
| **5. Blockchain Credential Notary** | **Polygon Amoy Testnet** *(or Polygon PoS Mainnet via Alchemy Free RPC)* | **$0 / mo** *(Testnet)*<br>*(< ₹180/yr on Mainnet)* | Anchors SHA-256 achievement/certificate hashes asynchronously via `server/src/lib/blockchain.ts` (zero PII on-chain). |
| **6. 24×7 Uptime Monitoring** | **BetterStack** or **UptimeRobot** *(Free Tier)* | **$0 / mo** | Pings `https://cryptid.sece.ac.in/api/health` (which verifies live PostgreSQL connectivity) every 3 minutes and alerts admins on Telegram/Email. |

> **Total Predictable Monthly Run Cost:** **$20 – $24 / month (~₹24,000 – ₹28,900 / year incl. GST)** on AWS Lightsail Mumbai — or **~₹10,500 / year** on Hostinger KVM 2 Mumbai. **Zero per-request, per-query, or bandwidth overage traps.**

---

### High-Level Production Data Flow

```text
                Students, Faculty & External Recruiters
                                   │
                                   ▼
    ┌──────────────────────────────────────────────────────────────┐
    │          CLOUDFLARE EDGE (Chennai / Mumbai — $0/mo)          │
    │  • DNS + Universal SSL + DDoS Mitigation + Edge Rate Limit   │
    │  • Caches Built Vite Assets (`/assets/*`) at Edge (<15 ms)   │
    └──────────────┬───────────────────────────────┬───────────────┘
                   │ HTTPS (/api/* & SPA HTML)     │ Direct Presigned PUT/GET
                   ▼                               ▼
    ┌──────────────────────────────────┐   ┌───────────────────────┐
    │   AWS LIGHTSAIL VM (Mumbai)      │   │   CLOUDFLARE R2 ($0)  │
    │   Ubuntu 24.04 + Docker Compose  │   │  • `cryptid-certs`    │
    │                                  │   │    (Student PDFs/PNGs)│
    │  ┌────────────────────────────┐  │   │  • `cryptid-backups`  │
    │  │ Caddy 2 (Reverse Proxy)    │  │   │    (Nightly `.age` DB)│
    │  └─────────────┬──────────────┘  │   └───────────▲───────────┘
    │                ▼                 │               │
    │  ┌────────────────────────────┐  │   S3 API + 02:30 AM Cron
    │  │ Node.js 22 (Express 5 API  │──┼───────────────┘
    │  │ + 6 BullMQ Sync Workers)   │  │
    │  └──────┬──────────────┬──────┘  │
    │         │ (Internal)   │         │
    │         ▼              ▼         │
    │  ┌─────────────┐ ┌────────────┐  │
    │  │ PgBouncer   │ │ Redis 7    │  │
    │  │     ▼       │ │ (Queues +  │  │
    │  │ Postgres 16 │ │  ZSET Rank)│  │
    │  └─────────────┘ └────────────┘  │
    └──────────────────────────────────┘
```

---

## 2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math)

Before buying or provisioning any server, here is **exact capacity planning** for everything Cryptid consumes in production.

### 2.1 Compute & RAM Breakdown (Why `2 vCPU / 4 GB RAM` Is the Launch Sweet Spot)

Cryptid runs 5 lightweight Linux processes inside Docker (6 if running local MinIO instead of Cloudflare R2). Here is the real memory budget under active load (500–1,500 students):

| Component / Container | Idle RAM | Peak Load RAM | CPU Profile & Why |
| :--- | :--- | :--- | :--- |
| **Ubuntu 24.04 LTS + Docker Engine** | ~320 MB | ~450 MB | Kernel, SSH, systemd, journald, containerd |
| **PostgreSQL 16 Alpine (`db`)** | ~250 MB | ~850 MB | `shared_buffers` (512 MB) + 20 pooled backend connections executing ledger transactions |
| **PgBouncer (`pgbouncer`)** | ~15 MB | ~35 MB | Multiplexes up to `1,000` client connections down to `20` real Postgres connections |
| **Redis 7 Alpine (`redis`)** | ~40 MB | ~200 MB | Holds `leaderboard:overall`, 4 house `ZSET`s (`leaderboard.ts`), and 6 `BullMQ` job queues |
| **Express 5 + BullMQ (`api`)** | ~160 MB | ~550 MB | Serves REST endpoints, verifies `bcrypt` passwords (CPU-bound ~100 ms), sniffs 4 KB file magic bytes, and runs platform syncs |
| **Caddy 2 (`caddy`)** | ~25 MB | ~60 MB | Go binary serving static SPA + TLS + zstd/gzip compression |
| **Total System Footprint** | **~810 MB** | **~2.15 GB** | Leaves **~1.85 GB free RAM** for Linux page cache + spikes |

- **Why NOT a 1 GB RAM VM?** Running `docker compose up -d --build` compiles TypeScript (`tsc` + `vite build` + `prisma generate`), which temporarily spikes RAM by `1.2 – 1.8 GB`. On a 1 GB VM, the Linux OOM-Killer will terminate PostgreSQL mid-build.
- **Mandatory Safeguard:** Always allocate a **2 GB SSD Swap file** (`/swapfile`) on the host VM so image builds and sudden festival/CTF traffic spikes never trigger an out-of-memory crash.
- **CPU Requirement:** **2 vCPUs minimum** (x86_64 or ARM64). `bcrypt` password hashing during simultaneous classroom logins (e.g., 60 students logging in during a lab session) is CPU-intensive; 2 vCPUs process ~15–20 logins/second cleanly without blocking the Express event loop.

---

### 2.2 Storage Requirements (Block SSD vs. Object Storage)

Cryptid has **two completely different types of data** that should **not** live in the same place:

#### A. Fast Block Storage (VM Local NVMe/SSD — **60 GB to 80 GB**)
Used strictly for low-latency random I/O (`<1 ms` disk reads/writes):
1. **OS, Docker Images & Build Cache:** `~12 – 15 GB` *(prune old images periodically with `docker image prune -f`)*.
2. **PostgreSQL 16 Database (`pg_data` volume):**
   - Stores users, points ledger (`PointsTransaction`), audit logs, complaints, opportunities, and `ProfileSync` JSON snapshots (`rawSnapshot` + `parsedStats` across 6 coding/cyber platforms).
   - **Per-student DB footprint:** `~400 KB – 800 KB / student / year`.
   - **500 Students:** `~0.4 GB / year`
   - **2,500 Students:** `~2.0 GB / year`
   - **10,000 Students:** `~8.0 GB / year`
   - *(Engineering Note: `Spotlight.image` and `Opportunity.image` in `schema.prisma` accept strings/Base64. Keep poster images compressed `<300 KB` or store URLs so Postgres tables stay fast).*
3. **Redis Persistence (`redis_data` volume):** `< 50 MB` (`appendonly` / `save 60 1` RDB snapshots).
4. **Local Rolling Encrypted Backups (`/var/backups/cryptid`):** `30` nightly `.sql.age` files × `~30–80 MB` compressed = `~1.0 – 2.5 GB`.
5. **Swap File (`/swapfile`):** `2.0 GB`.
- **Verdict:** An **80 GB SSD** (standard on AWS Lightsail 4 GB bundle) is more than enough for **4+ years** of department operation.

#### B. Unstructured Blob / File Storage (Cloudflare R2 — **10 GB Free Tier**)
Used for immutable binary uploads via `@aws-sdk/client-s3` presigned URLs (`server/src/lib/minio.ts`):
1. **Student Certificates (`cryptid-certs` bucket):**
   - Average certificate PDF/PNG size: `~350 KB – 500 KB` (enforced `<15 MB` max).
   - **500 students × 5 certificates = 2,500 files ≈ `~1.1 GB`**
   - **2,500 students × 6 certificates = 15,000 files ≈ `~6.5 GB`**
   - Fits **100% inside Cloudflare R2's 10 GB/month Free Tier**! Even if campus-wide usage hits `50 GB` later, R2 costs `$0.015/GB-month` (`~₹50/month` for 40 extra GB) with **$0 download bandwidth fees**.
2. **Off-Site Disaster Recovery Backups (`cryptid-backups` bucket):**
   - Stores recent nightly `age`-encrypted PostgreSQL dumps off-vendor (`~1–2 GB`). Even if the entire Mumbai VM is accidentally deleted, 100% of Cryptid recovers in 15 minutes.

---

### 2.3 Network, Bandwidth & Security Requirements

| Requirement | Specification | Why It Matters |
| :--- | :--- | :--- |
| **Data Center Region** | **Mumbai (`ap-south-1`)** or **Bengaluru (`BLR1`)** | Gives `<15–25 ms` RTT from Tamil Nadu (SECE campus) and fast RPC calls to external APIs. |
| **Dedicated Static IPv4** | `1` Static IP (Included free in Lightsail when attached) | Required so `cryptid.sece.ac.in` DNS `A` record never breaks across VM reboots. |
| **Monthly Bandwidth** | `~100 – 300 GB / mo` actual usage *(4,000 GB/mo included in Lightsail)* | Cloudflare caches static JS/CSS/fonts; R2 serves certificates directly; VM only sends compressed JSON API responses. |
| **Inbound Firewall Ports** | `80/tcp` (HTTP→HTTPS redirect), `443/tcp` (HTTPS), `443/udp` (HTTP/3 QUIC), `22/tcp` (Admin SSH only) | Ports `5432` (Postgres), `6432` (PgBouncer), and `6379` (Redis) **must never** be opened on the host or exposed in `docker-compose.yml`. |
| **Outbound Connectivity** | HTTPS (`443`) + SMTP (`587`/`465`) | Required so `syncWorker.ts` can scrape/query GitHub, Codeforces, LeetCode, GFG, HTB, TryHackMe, Polygon RPC, and SMTP. |

---

### 2.4 Six Repo-Verified "Gotchas" You Must Know Before Going Live

1. **Docker MinIO vs. Cloudflare R2 Toggle (`docker-compose.yml`):**
   - By default, `docker-compose.yml` uses `${MINIO_ENDPOINT:-http://minio:9000}` alongside the local `minio` container while Caddy proxies `/cryptid-certs/*` on the same domain (`Caddyfile` lines 29–36). **This works 100% out of the box on Day 1** (and stays well inside Cloudflare Free's `100 MB` upload cap since Caddy enforces `15 MB` max).
   - **Important:** When you switch `cryptid-certs` directly to **Cloudflare R2**, simply set `MINIO_ENDPOINT` (and R2 keys) in `.env` and add a CORS rule on the R2 bucket allowing `PUT`/`GET`/`HEAD` from `https://cryptid.sece.ac.in`.
2. **Use Hex-Only Passwords (`openssl rand -hex 24`) for DB & Redis Secrets:**
   - `docker-compose.yml` interpolates `APP_DB_PASSWORD`, `POSTGRES_PASSWORD`, and `REDIS_PASSWORD` directly inside connection URLs (`postgresql://cryptid_app:${APP_DB_PASSWORD}@pgbouncer:6432/...`). **Never use `@`, `/`, `:`, `#`, or `$` in those passwords** (which `openssl rand -base64` can generate), or URL parsing will fail! Always generate secrets with `openssl rand -hex 32`.
3. **Production Seed Guard (`ALLOW_PROD_SEED`):**
   - Your seed script intentionally refuses to run in production unless `ALLOW_PROD_SEED="true"` and `SEED_ADMIN_PASSWORD="<strong_password>"` are set. Pass them once during initial setup (`docker compose exec -e ALLOW_PROD_SEED=true -e SEED_ADMIN_PASSWORD=... api npx prisma db seed`), and keep `ALLOW_PROD_SEED="false"` in `.env` afterward. *(Note: `prisma migrate deploy` already runs automatically on every `api` container startup via `scripts/docker-entrypoint.sh`!).*
4. **Cloudflare SSL Mode Must Be `Full (Strict)`:**
   - In Cloudflare Dashboard → **SSL/TLS**, set encryption mode to **Full (Strict)** (never `Flexible`, which causes infinite `HTTP 301` redirect loops with Caddy!).
5. **Docker Log Rotation (Prevents Silent Disk Full Crashes):**
   - Configure `/etc/docker/daemon.json` with `{"log-driver": "json-file", "log-opts": {"max-size": "10m", "max-file": "3"}}` before starting containers so `pino` JSON logs never fill up the 80 GB SSD.
6. **Anonymous Complaints Zero-Trace Guarantee (`AGENTS.md` §4):**
   - Cloudflare automatically appends `CF-Connecting-IP` and `X-Forwarded-For` headers to proxied requests. Ensure `/api/complaints` never logs request headers in `pino-http` and never enable Cloudflare Logpush payload/IP retention on `/api/complaints*`.

---

### 2.5 Scaling Roadmap (500 → 10,000 Students Without Code Changes)

| Stage | Student Count | Infrastructure Action | Est. Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Stage 1 (Launch)** | `500 – 2,000` | `2 vCPU / 4 GB RAM` Lightsail VM + Cloudflare Edge + R2 | **$20 – $24 / mo** |
| **Stage 2 (Dept-Wide)** | `2,000 – 5,000` | Resize Lightsail VM to `2 vCPU / 8 GB RAM` ($40–$44/mo) & split `syncWorker.ts` into its own container in `docker-compose.yml` | **$40 – $44 / mo** |
| **Stage 3 (Campus-Wide)** | `5,000 – 10,000+` | Enable Lightsail VPC Peering (`ap-south-1`) → Move `DATABASE_URL` to **AWS RDS Postgres** (Multi-AZ + PITR) & `REDIS_URL` to **ElastiCache** | **~$85 – $110 / mo** *(~₹0.85/student/mo)* |

---

## 3. Why Pure Cloudflare Workers & Zoho Catalyst Do NOT Suit Cryptid

We evaluated deploying Cryptid's backend on **Serverless Cloudflare Workers** and **Zoho Catalyst** to see if they could beat a $20–$24/month Docker VM. **Both fail Cryptid on technical compatibility AND true cost-effectiveness.**

 *(Note: Keep **Cloudflare Free CDN/WAF + R2 Object Storage** — those are free edge layers. What fails below is running Cryptid's **backend server & databases** on Cloudflare Workers or Zoho Catalyst).*

---

### 3.1 Why Pure Cloudflare Workers Fails for Cryptid's Backend

Cloudflare Workers does **not** run a persistent Linux container — it runs **V8 Isolates** (`workerd`), which spin up per HTTP request, **freeze CPU execution immediately after returning a response**, forbid native C++ binaries, and lack stateful TCP daemons.

#### A. 6 Concrete Codebase Blockers in `server/`
1. **Persistent BullMQ Background Workers Die Immediately (`server/src/workers/syncWorker.ts`):**
   - On startup, `server/src/index.ts` boots **6 persistent BullMQ `Worker` loops** (`codeforces`, `leetcode`, `gfg`, `htb`, `thm`, `github`) with concurrency and per-second rate limiters over TCP Redis. V8 isolates freeze between HTTP requests — background loops cannot stay alive. You would have to rip out BullMQ (`queue.ts` + `syncWorker.ts`) and rewrite everything for **Cloudflare Queues** (Paid plan required).
2. **No Native PostgreSQL (`server/prisma/schema.prisma`):**
   - Cloudflare's native database (**D1**) is **SQLite**. It does **not** support PostgreSQL arrays (`String[]` in `User.skills`, `Complaint.attachments`, `Achievement.images`, or `House[]` in `Opportunity.targetHouses`) or native Postgres enums. You still have to rent external PostgreSQL (e.g., Neon/Supabase) plus configure **Cloudflare Hyperdrive** and rewrite `db.ts` to use `@prisma/adapter-pg`.
3. **No Native Redis Sorted Sets (`server/src/lib/leaderboard.ts`):**
   - Cryptid computes real-time overall and house rankings in $O(\log N)$ time using Redis Sorted Sets (`ZADD`, `ZREVRANGE`, `ZREVRANK`, `ZREM` via `ioredis` pipelines). Cloudflare KV has **no sorted sets**. You must either rent external **Upstash HTTP Redis** or rewrite `leaderboard.ts` into SQL window queries.
4. **Native C++ `bcrypt` Crashes + 10 ms Free-Tier CPU Trap (`server/package.json`):**
   - `bcrypt@^6.0.0` compiles native C++ `.node` bindings, which Workers isolates reject outright. Even after swapping to pure-JS `bcryptjs`, hashing a single password (cost factor 10–12) consumes **80–200 ms of pure CPU time** — instantly crashing on Workers Free Tier (`10 ms` CPU cap → `Error 1102: Worker exceeded CPU time limit`).
5. **Raw TCP SMTP Breaks (`server/src/lib/mailer.ts`):**
   - `nodemailer` opens raw SMTP sockets (`587`/`465`), forcing a rewrite to paid/external HTTP email APIs when connecting to standard campus SMTP relays.
6. **In-Memory Rate Limiter Resets (`server/src/index.ts`):**
   - `express-rate-limit` stores hit counts in Node RAM, which resets across short-lived edge isolates.

#### B. Why It Is NOT Cost-Effective Past Toy Traffic
- On paper, Workers Paid looks like **$5/month**. In reality, because Workers has no Postgres or Redis:
  - **Cloudflare Workers Paid (Compute + Queues + Hyperdrive):** `$5 / mo`
  - **External Serverless Postgres (Neon / Supabase once 24×7 student syncs exceed free compute-hour caps):** `$19 – $25 / mo`
  - **External HTTP Redis (Upstash once leaderboard + sync commands pass free daily limits):** `$10 / mo`
  - **Real Cost Under Active Semester Load:** **$34 – $40 / month (~₹3,400 – ₹4,000/mo incl. GST)** — **~65% MORE expensive** than a single $20–$24/mo Lightsail VM, **after** spending days rewriting 6 core backend modules and splitting ownership across **4 separate cloud billing accounts** (a nightmare when handing the project over to junior students).

---

### 3.2 Why Zoho Catalyst Fails Cryptid (Both Technically & Financially)

Zoho Catalyst splits into **AppSail** (container PaaS) and **CloudScale** (proprietary BaaS services: Data Store, Cache, File Store). **Neither path works cost-effectively for Cryptid.**

#### Path 1: Trying to Use Zoho Catalyst's Native Services (Data Store + Cache + Stratus)
1. **Zero Compatibility with Prisma, PostgreSQL, or Redis (~70% Backend Rewrite):**
   - **Catalyst Data Store is NOT PostgreSQL** — it uses Zoho's proprietary **ZCQL** (Zoho Catalyst Query Language) and SDK. Prisma 6 (`schema.prisma` — 456 lines of models, relations, arrays, and `$transaction` blocks) **cannot connect to it at all**.
   - **Catalyst Cache is NOT Redis** — it only supports basic `GET` / `PUT` / `UPDATE` key-value pairs. Neither **BullMQ** (`syncWorker.ts`) nor **Sorted-Set Leaderboards** (`ZADD`/`ZREVRANGE` in `leaderboard.ts`) can run on it.
   - **File Store / Stratus** requires rewriting `minio.ts` away from standard AWS S3 presigned URLs into Zoho-specific SDK calls — locking a college open-source project permanently into Zoho's ecosystem.
2. **Tiny Free-Tier Quotas That Burn Out in 48 Hours:**
   - Catalyst Data Store's monthly free tier is capped at **10,000 `SELECT` queries**, **5,000 `INSERT` rows**, and **1,000 `UPDATE` rows**; Catalyst Cache's free tier is capped at **1,000 `GET` requests/month** (shared across your entire org!).
   - Just **500 students** opening their dashboard, leaderboard, notifications, and profile 3 times a day generates **~45,000+ DB & cache reads per day** (`>1.3 Million/month`), blowing past Zoho's free tier on **Day 1** and triggering metered Pay-As-You-Go overages ($5/mo minimum + per-query charges on every single page click).

#### Path 2: Running Cryptid's Node.js Backend on **Catalyst AppSail**
What if we skip Data Store/Cache and just deploy `server/` onto **Zoho Catalyst AppSail**?
1. **Ephemeral Local Disk:** AppSail containers wipe local disk when scaling or restarting — so you **cannot** host PostgreSQL or Redis inside AppSail. You *still* have to pay for external PostgreSQL and external Redis elsewhere.
2. **24×7 BullMQ Polling Destroys AppSail's Per-Minute Pricing:**
   - AppSail bills by **GB-Minute** (with only `900 GB-minutes/month` free).
   - Because `syncWorker.ts` maintains persistent Redis connections to process background coding-profile syncs, the container stays awake **24×7 (`43,200 minutes/month`)**:
     - **512 MB RAM AppSail 24×7:** `$0.00065/min × 43,200 mins` ≈ **$27.30 / month** *(after free tier)*
     - **1 GB RAM AppSail 24×7:** `$0.0013/min × 43,200 mins` ≈ **$54.60 / month**
     - **Plus External Postgres + Redis:** `+$15 – $29 / month`
   - **Result:** You end up paying **$42 – $80+ / month** for **0.5–1 GB of RAM**, whereas **AWS Lightsail ($20–$24/mo)** or **Hostinger KVM 2 (~$8/mo)** gives you **4–8 GB of dedicated RAM + 80–100 GB SSD + PostgreSQL + Redis** all included!

---

## 4. Master Vendor Comparison Matrix (500 – 2,000 Students)

| Evaluation Criteria | **AWS Lightsail + Cloudflare Edge/R2** *(Recommended)* | **Hostinger KVM 2 + Cloudflare Edge/R2** *(Budget Winner)* | **Pure Cloudflare Workers + Neon + Upstash** | **Zoho Catalyst (AppSail / CloudScale)** | **Raw AWS EC2 + RDS + ElastiCache** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Data Center** | Mumbai (`ap-south-1`) | Mumbai, India | Edge + External Region | Chennai / Mumbai | Mumbai (`ap-south-1`) |
| **Dedicated RAM & Disk** | **4 GB RAM**, 80 GB SSD | **8 GB RAM**, 100 GB NVMe | 128 MB per isolate | 512 MB – 1 GB (Ephemeral) | 2 GB EC2 + 1 GB RDS + 0.5 GB Redis |
| **PostgreSQL 16 + Prisma** | **Included** (Docker) | **Included** (Docker) | External DB Required | **Incompatible** (ZCQL only) | Paid Managed RDS (`~$15+/mo`) |
| **Redis 7 (BullMQ + ZSET)** | **Included** (Docker) | **Included** (Docker) | Rewrite to Queues + Upstash | **Incompatible** (KV only) | Paid ElastiCache (`~$13+/mo`) |
| **S3 Certs & Off-Site Backups** | **Cloudflare R2 ($0)** | **Cloudflare R2 ($0)** | **Cloudflare R2 ($0)** | Proprietary Stratus SDK | Paid AWS S3 + Egress fees |
| **Backend Code Rewrite** | **0 lines** | **0 lines** | **High** (6 core modules) | **Extreme** (or external DBs) | **0 lines** |
| **Billing Predictability** | **100% Fixed Cap** | **100% Prepaid Annual** | Metered across 4 vendors | Metered per-minute / per-query | Metered egress (`$0.09/GB`) |
| **True Monthly Cost (Active)** | **$20 – $24 / mo**<br>*(~₹2,000–₹2,400)* | **~₹650 – ₹850 / mo**<br>*(Annual UPI w/ GST)* | **$5/mo** idle → **$34+/mo** active | **$27 – $55+/mo** *(plus external DB!)* | **$40 – $55+ / mo** |
| **Student Handover Ease** | **1 Account + Docker** | **1 Account + Docker** | Hard (4 cloud dashboards) | Hard (Vendor lock-in) | Medium-Hard (AWS IAM/VPC) |
| **Final Verdict** | **PRIMARY CHOICE** | **BEST LOW-BUDGET / UPI** | **REJECTED (Backend)** | **REJECTED** | **REJECTED (Overpriced)** |

---

## 5. Pre-Launch Production Checklist (Day-1 Action Plan)

1. **Accounts Ownership:** Register **Cloudflare** and **AWS Lightsail** (or **Hostinger India**) under an official department email (`cybersecurity@sece.ac.in`) so credentials stay with the department when seniors graduate.
2. **Cloudflare R2 Setup (`$0`):**
   - Create buckets `cryptid-certs` (apply CORS policy for `https://cryptid.sece.ac.in`) and `cryptid-backups` (private).
   - Put R2 S3 endpoint and keys into `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` in `.env` (and comment out or skip the local `minio` container to save ~300 MB RAM).
3. **Provision VM (`Mumbai`):**
   - Create Ubuntu 24.04 LTS instance (`2 vCPU / 4 GB RAM / 80 GB SSD`), attach Static IPv4, open only `22/tcp` (restricted), `80/tcp`, `443/tcp`, `443/udp`.
   - Configure **2 GB `/swapfile`** and `/etc/docker/daemon.json` log rotation.
4. **Cloudflare DNS & Edge Rules (`$0`):**
   - Point `A` record `cryptid.sece.ac.in` → VM Static IP (Proxy **ON** — Orange Cloud).
   - Set SSL/TLS mode to **Full (Strict)**.
5. **Deploy & Migrate:**
   - Run `bash scripts/deploy-check.sh` → `docker compose up -d --build` → `docker compose exec api npx prisma migrate deploy` → `docker compose exec api npx prisma db seed`.
6. **Enable Nightly Off-Site Encrypted Backups (`$0`):**
   - Generate `age` keypair (`age-keygen`), store the private key safely with the HOD + Lead Admin, set `BACKUP_AGE_PUBKEY` in `.env`, and add the `02:30 AM` cron job running `scripts/backup.sh` + `rclone copy` to `r2:cryptid-backups`.
7. **Enable External Health Monitoring (`$0`):**
   - Point BetterStack / UptimeRobot at `https://cryptid.sece.ac.in/api/health`.
