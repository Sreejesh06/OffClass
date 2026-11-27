# Cryptid — Production & Local Deployment Runbook

This document is the step-by-step operations manual for running **Cryptid** locally during development and deploying it cleanly on the college server node or virtual machine.

---

## 1. System Architecture

The production stack is containerized with Docker Compose and segmented across an isolated `internal` database network (`internal: true`) and an outbound/reverse-proxy `proxy` network:

```text
                Campus LAN / Internet (Students & Faculty)
                                  │
                           Ports 80 & 443
                                  ▼
                   ┌─────────────────────────────┐
                   │        Caddy 2 (TLS)        │  ◄── Automatic HTTPS, zstd/gzip, CSP
                   │    Serves Built Vite SPA    │      Immutable /assets/*, no-cache index.html
                   └──────┬───────────────┬──────┘
        /api/* & /health  │               │  /cryptid-certs/* (Presigned PUT/GET)
                          ▼               ▼
           ┌────────────────────┐   ┌────────────────────┐
           │    API Backend     │   │     MinIO (S3)     │
           │ (dist/index.js)    │   │ (Certificate Files)│
           └─────────┬──────────┘   └────────────────────┘
                     │                        ▲
                     ├────────────────────────┤
                     │                        │
           ┌─────────▼──────────┐   ┌─────────┴──────────┐
           │ PgBouncer (:6432)  │   │   BullMQ Worker    │  ◄── Dedicated Sync Worker
           │ (SCRAM-SHA-256)    │◄──┤ (syncWorker.js)    │      (GitHub/CF/LC/GFG/HTB/THM)
           └─────────┬──────────┘   └─────────┬──────────┘
                     ▼                        ▼
           ┌────────────────────┐   ┌────────────────────┐
           │   PostgreSQL 16    │   │      Redis 7       │
           │  (cryptid_app)     │   │ (Queues & Z-Scores)│
           └────────────────────┘   └────────────────────┘
```

---

## 2. Quickstart: Local Development

Prerequisites: **Node.js 22+**, **pnpm 10** (`corepack enable`), and **Docker**.

```bash
# 1. Start local PostgreSQL (5432), Redis (6379), and MinIO (9000/9001 + auto-created `cryptid-certs` bucket)
pnpm dev:infra
# (equivalent to: docker compose -f docker-compose.dev.yml up -d)

# 2. Install workspace dependencies
pnpm install

# 3. Apply Prisma schema migrations & seed initial development data
pnpm --filter server exec prisma migrate deploy
pnpm db:seed

# 4. Launch Express API (:3000 with inline BullMQ worker) and Vite SPA (:5173) concurrently
pnpm dev
```

Common workspace scripts from the repository root:
- `pnpm build` — Generates Prisma Client and compiles `shared`, `server`, and `client`.
- `pnpm typecheck` — Runs strict TypeScript checks across `server` and `client`.
- `pnpm test` — Runs workspace test suites.

---

## 3. Production Server Prerequisites

Before deploying on the college server node, verify these minimum specs:
- **OS**: Ubuntu 22.04 LTS or 24.04 LTS (recommended)
- **CPU**: 4 vCPUs or higher
- **RAM**: 8 GB minimum (16 GB recommended)
- **Disk**: 50 GB+ SSD space
- **Software**: Docker Engine + Docker Compose v2 (`sudo apt install -y docker.io docker-compose-plugin age`)

---

## 4. Production Deployment Steps

### Step 1: Connect & Clone the Repository
```bash
ssh <username>@<server-node-ip>
git clone https://github.com/Sreejesh06/Cryptid.git /opt/cryptid
cd /opt/cryptid
```

### Step 2: Generate Production Secrets & Configure `.env`
Create `.env` from the documented template:
```bash
cp .env.example .env
```

Generate high-entropy secrets:
```bash
# 64-character hex JWT secret
openssl rand -hex 32

# Unique passwords for PostgreSQL, cryptid_app, Redis, and MinIO
openssl rand -hex 24
```

Edit `.env` (`nano .env`) and set:
1. `JWT_SECRET` — Generated 64-character hex secret.
2. `POSTGRES_PASSWORD` & `APP_DB_PASSWORD` — Distinct strong passwords (`init-db.sh` provisions `cryptid_app` automatically and configures PgBouncer SCRAM-SHA-256 auth on `:6432`).
3. `REDIS_PASSWORD` & `MINIO_SECRET_KEY` — Strong passwords.
4. `DOMAIN` — Your department domain (e.g. `cryptid.sece.ac.in`) or campus IP with HTTP port (e.g. `172.16.5.40:80`).
5. `FRONTEND_URL`, `CLIENT_URL`, & `MINIO_PUBLIC_URL` — Set all three to `https://cryptid.sece.ac.in` (Caddy proxies `/cryptid-certs/*` directly to MinIO with preserved `Host` headers so presigned uploads/downloads work over HTTPS port 443 with no extra firewall ports).
6. `CRYPTID_REGISTRY_ADDRESS` & `BLOCKCHAIN_PRIVATE_KEY` — *(Optional)* Polygon Amoy testnet notary configuration (`docker-compose.yml` automatically forwards `CRYPTID_REGISTRY_ADDRESS` into the Vite client build args).
7. `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — *(Optional)* College SMTP credentials for verification and password-reset emails.

### Step 3: Run Pre-Flight Diagnostic Check
```bash
bash scripts/deploy-check.sh
```
Confirm all 6 checks (Docker daemon, Compose v2, RAM, disk, `.env` placeholders, and ports 80/443) pass.

### Step 4: Build & Launch the Stack
```bash
docker compose up -d --build
```
What happens automatically on startup:
1. `db` initializes `cryptid` + least-privilege `cryptid_app` role via `scripts/init-db.sh`, then `pgbouncer`, `redis`, and `minio` + `minio-setup` (`cryptid-certs` bucket) pass healthchecks.
2. `api` runs `prisma migrate deploy` automatically via `docker-entrypoint.sh` (using `DIRECT_URL`) before starting Express as non-root `node` user.
3. `worker` waits for `api` to become healthy, skips duplicate migrations (`SKIP_MIGRATIONS=true`), and starts the standalone BullMQ `syncWorker`.
4. `caddy` serves the compiled Vite SPA and provisions TLS certificates automatically.

### Step 5: (First Boot Only) Seed Initial Rubrics & Admin Account
`server/prisma/seed.ts` blocks accidental production execution unless explicitly authorized:
```bash
docker compose exec \
  -e ALLOW_PROD_SEED=true \
  -e SEED_ADMIN_PASSWORD="<strong-initial-admin-password>" \
  api prisma db seed
```

### Step 6: Verify Readiness
```bash
docker compose ps
curl -fsS http://localhost/health
```
Expected response: `{"status":"ok","db":"connected"}`.

---

## 5. Operational Maintenance

### Viewing Logs
```bash
# Stream all services
docker compose logs -f

# Stream API or background sync worker logs
docker compose logs -f api worker

# Stream Caddy TLS / reverse-proxy logs
docker compose logs -f caddy
```

### Applying Future Updates
```bash
cd /opt/cryptid
git pull origin main
docker compose up -d --build
```
(`api` automatically applies any new Prisma migrations on container startup before serving traffic.)

---

## 6. Automated Encrypted Backups & Disaster Recovery

### Nightly `age`-Encrypted Backups
1. Generate an `age` keypair once on the host and store the private key safely off-server as well:
   ```bash
   sudo age-keygen -o /root/.cryptid-backup-key.txt
   sudo chmod 600 /root/.cryptid-backup-key.txt
   ```
2. Copy the `age1...` public key into `BACKUP_AGE_PUBKEY` in `/opt/cryptid/.env`.
3. Schedule nightly 2:00 AM backups via `crontab -e`:
   ```cron
   0 2 * * * cd /opt/cryptid && bash scripts/backup.sh >> /var/log/cryptid-backup.log 2>&1
   ```

### Restoring from Encrypted Snapshot
1. List available snapshots in `/var/backups/cryptid/`:
   ```bash
   ls -lh /var/backups/cryptid/
   ```
2. Stream-decrypt and restore into PostgreSQL:
   ```bash
   bash scripts/restore.sh /var/backups/cryptid/cryptid_backup_YYYYMMDD_HHMMSS.sql.age --key /root/.cryptid-backup-key.txt
   ```
   *(Re-apply grants if needed with `docker compose exec -T db bash /docker-entrypoint-initdb.d/init-db.sh`.)*
3. Verify record count:
   ```bash
   docker compose exec -T api prisma db execute --stdin <<< 'SELECT count(*) FROM "User";'
   ```

---

## 7. Troubleshooting Common Issues

| Issue | Likely Cause | Fix |
| :--- | :--- | :--- |
| **Port 80/443 in use** | Host Apache or Nginx already bound to 80/443. | Stop host web server (`sudo systemctl disable --now apache2 nginx`) or adjust `caddy.ports` in `docker-compose.yml`. |
| **PgBouncer auth failure on existing volume** | `APP_DB_PASSWORD` changed in `.env` after `pg_data` volume was already initialized. | Sync the role password inside Postgres: `docker compose exec -e APP_DB_PASSWORD="<new>" db bash /docker-entrypoint-initdb.d/init-db.sh` and `docker compose restart pgbouncer api worker`. |
| **Certificate upload CORS / network error** | `MINIO_PUBLIC_URL` still points to `http://localhost:9000` in production `.env`. | Set `MINIO_PUBLIC_URL=https://<your-domain>` in `.env` and run `docker compose up -d api`. |
| **TLS certificate warning** | Campus firewall blocks inbound port 80/443 from Let's Encrypt HTTP-01/TLS-ALPN-01 challenges. | Open inbound 80/443 for public domain validation, or set `DOMAIN=http://<campus-ip>:80` for HTTP intranet mode. |
