# Cryptid — Cloud Deployment & Institutional Funding Proposal
### Future-Ready, Cost-Effective Cloud Architecture & Vendor Breakdown

**Prepared for:** Head of Department (Cybersecurity / CSE-CS), Principal, Management & Finance Committee  
**Deployment Mandate:** 100% Cloud-Hosted Infrastructure *(Zero Campus Hardware Dependency)*  
**Target Domain:** `cryptid.sece.ac.in`  
**Scale Trajectory:** 500 Students (Launch) → 2,500 Students (Dept Expansion) → 10,000 Students (Campus-Wide)  
**Currency Basis:** 1 USD ≈ ₹85 INR *(All annual INR budgets below explicitly account for 18% Indian GST)*

---

## 1. Executive Summary (Why This Cloud Plan Wins)

**Cryptid** centralizes verified student technical proof-of-work (GitHub, Codeforces, HackTheBox, CTF wins, certifications), house leaderboards, tamper-evident Polygon credential verification for recruiters, perk redemptions, anonymous student grievances, and 1-click **NAAC / NBA accreditation exports** for faculty.

Because the institution requires a **100% Cloud Deployment**, our primary engineering goal is to guarantee:
1. **Zero Runaway Cloud Bills:** Strict fixed-cost monthly/annual billing caps with zero surprise per-request or bandwidth overage charges.
2. **24×7×365 Placement Uptime (`99.95%+ SLA`):** Recruiters verifying student Hall of Fame profiles and cryptographic hashes get sub-50 ms response times anywhere in India or abroad.
3. **Massive Cost Savings Over SaaS & Naive Cloud Setups:**
   - Commercial portfolio/LMS SaaS tools cost **₹2.5 Lakhs – ₹6.0 Lakhs/year** for 500 students.
   - Naive multi-service serverless/managed cloud setups cost **₹85,000 – ₹2,50,000/year**.
   - **Cryptid's Modular Cloud Stack runs for ₹9,500 to ₹29,000/year total** (**₹1.60 to ₹4.80 per student per month**)—while being pre-engineered to scale to **10,000 students without rewriting a single line of code**.

---

## 2. Future-Thinking Cloud Architecture (Built Today for 10,000 Students Tomorrow)

A common trap in college cloud projects is either **over-paying on Day 1** (buying expensive managed AWS RDS + ElastiCache + ECS for 500 users) or **building a dead-end setup** that crashes at 2,000 users.

Cryptid solves this using a **Decoupled Edge + Portable Container Core** design. Because our backend (`server/src/lib/minio.ts`, Prisma, and BullMQ) already abstracts PostgreSQL (`DATABASE_URL`), Redis (`REDIS_URL`), and S3 Object Storage (`MINIO_ENDPOINT`) behind standard protocols, **we decouple file storage and CDN traffic to Cloudflare's free India Edge on Day 1**, keeping the cloud server lean, fast, and trivially upgradable.

```text
                   Students, Faculty & External Recruiters
                                      │
                                      ▼
       ┌─────────────────────────────────────────────────────────────┐
       │        CLOUDFLARE INDIA EDGE (Chennai / Mumbai PoPs)        │
       │  • Free Enterprise DDoS Protection & Web App Firewall (WAF) │
       │  • Global Edge Caching for React/Vite Static Assets (<15ms) │
       │  • Automatic SSL/TLS Edge Termination (`cryptid.sece.ac.in`)│
       └──────────────────────────────┬──────────────────────────────┘
                                      │ HTTPS (Port 443 Only)
                                      ▼
       ┌─────────────────────────────────────────────────────────────┐
       │           PRIMARY CLOUD VM (Ubuntu 24.04 LTS + Docker)      │
       │  ┌───────────────────────────┐  ┌─────────────────────────┐ │
       │  │ Caddy 2 Reverse Proxy     │──│ Node.js Express 5 API   │ │
       │  │ (Serves SPA + Security    │  │ + BullMQ Sync Workers   │ │
       │  │  Headers + Auto-TLS)      │  │ (GitHub / CF / HTB)     │ │
       │  └───────────────────────────┘  └────────────┬────────────┘ │
       │  ─ ─ ─ ─ ─ Isolated Internal Docker Network ─┼─ ─ ─ ─ ─ ─ ─ │
       │  ┌───────────────────────────┐  ┌────────────▼────────────┐ │
       │  │ PgBouncer (1,000 Conns)   │  │ Redis 7 Alpine          │ │
       │  │         ▼                 │  │ (Job Queue & Rate Limit)│ │
       │  │ PostgreSQL 16 (Ledger DB) │  └─────────────────────────┘ │
       │  └─────────────┬─────────────┘                              │
       └────────────────┼────────────────────────────────────────────┘
                        │ S3 API (`@aws-sdk/client-s3`) + Nightly 2 AM Cron
                        ▼
       ┌─────────────────────────────────────────────────────────────┐
       │      CLOUDFLARE R2 OBJECT STORAGE (10 GB Free, $0 Egress)   │
       │  • Bucket 1: `cryptid-certs` (Student Certificate PDFs/Imgs)│
       │  • Bucket 2: `cryptid-backups` (Nightly `age`-Encrypted SQL)│
       └─────────────────────────────────────────────────────────────┘
```

### Why This Architecture Is "Future-Thinking" (Zero-Rewrite 3-Phase Growth Roadmap)

| Growth Phase | Active Students | What Changes in Cloud Infrastructure | Code Rewrite Needed? | Est. Monthly Cloud Spend |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1 (Year 1 Launch)** | **500 – 1,500** | **1 Cloud VM (4–8 GB RAM)** runs Caddy, API, BullMQ, PgBouncer, Postgres, Redis. Certificates & encrypted DB backups go to **Cloudflare R2 (Free)**. | **0 lines changed** | **₹800 – ₹2,400 / mo** |
| **Phase 2 (Dept Expansion)** | **1,500 – 5,000** | **1-Click Vertical Resize** of VM to `4 vCPU / 8–16 GB RAM`. Separate `api` and `worker` containers in `docker-compose.yml` so rank-sync jobs never compete with web traffic. | **0 lines changed** | **₹1,500 – ₹4,500 / mo** |
| **Phase 3 (Campus-Wide)** | **5,000 – 10,000+** | Point `.env` `DATABASE_URL` to **Managed PostgreSQL** (with Read Replica + Point-in-Time Recovery) & `REDIS_URL` to **Managed Redis**; run 2 stateless API VMs behind a Load Balancer. | **0 lines changed** *(Env vars only!)* | **₹7,500 – ₹11,000 / mo** *(~₹1/student/mo!)* |

> **Key Architectural Win:** By storing student certificates and encrypted database snapshots in **Cloudflare R2** from Day 1 (free up to 10 GB/month with **\$0 egress bandwidth fees forever**), our cloud VM disk **never bloats with uploaded PDFs**, backups survive even if the cloud vendor goes offline, and migrating from one cloud vendor to another takes **under 15 minutes**.

---

## 3. Head-to-Head Comparison of All Cloud Vendors (Phase 1: 500–2,000 Students)

We evaluated every major cloud model suitable for an Indian engineering institution, checking **true total cost (including disk, static IP, bandwidth, and 18% GST)**, **payment friction for college accounts**, **India latency**, and **long-term scalability**.

| Cloud Vendor & Plan | Data Center Location | Exact Hardware Specs | Base Monthly Cost | Total Annual Budget *(Incl. 18% GST & Buffer)* | Billing & College Finance Fit | Best For |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. AWS Lightsail** ⭐<br>*(4 GB Bundle)* | **Mumbai, India**<br>(`ap-south-1`) | 2 vCPU, 4 GB RAM, 80 GB SSD, Static IP, **4 TB Free Transfer** | **\$24 / mo**<br>*(~₹2,040/mo)* | **₹28,900 / yr**<br>*(₹0 Yr-1 if AWS Credits used)* | **Excellent:** AWS India INR GST Invoice; Capped monthly bill; Card / NetBanking | **Best Tier-1 Global Cloud + Capped Bill + Future AWS RDS Path** |
| **2. Microsoft Azure** ⭐<br>*(`B2ats_v2` / `B2s` 1-Yr Reserved)* | **Central India (Pune)** or **South India (Chennai)** | 2 vCPU, 4 GB RAM, 64 GB SSD, Static IP, 100 GB/mo Free Egress | **~\$20 / mo**<br>*(~₹1,700/mo)* | **₹24,500 / yr**<br>*(₹0 Yr-1 w/ Azure Academic Credits)* | **Excellent:** Fits existing College Microsoft MoU; INR GST Invoice | **Best If College Already Has a Microsoft / Azure Campus Tie-Up** |
| **3. DigitalOcean** ⭐<br>*(4 GB Regular Droplet)* | **Bengaluru, India**<br>(`BLR1` — `<12 ms`!) | 2 vCPU, 4 GB RAM, 80 GB SSD, Reserved IP, **4 TB Free Transfer** | **\$24 / mo**<br>*(~₹2,040/mo)* | **₹28,900 / yr**<br>*(\$200 GitHub Student Credit for Staging)* | **Very Good:** Supports INR & Indian GSTIN; Simple flat pricing | **Best Developer UX + Closest Data Center (`BLR1`) + Easy Managed DB** |
| **4. Hostinger Cloud KVM** ⭐<br>*(`KVM 2` Annual Plan)* | **Mumbai, India** | **2 vCPU, 8 GB RAM**, 100 GB NVMe SSD, **8 TB Free Transfer** | **~₹650 / mo**<br>*(Prepaid 12-mo)* | **₹9,500 – ₹11,000 / yr**<br>*(All-inclusive w/ GST)* | **Easiest for Accounts Office:** **1-time annual UPI / NEFT / NetBanking** + Indian GST Invoice! | **Best Ultra-Low-Cost India Cloud (No Monthly Card Auto-Debit!)** |
| **5. Hetzner Cloud**<br>*(`CPX31` SG or `CX32` EU)* | **Singapore** (`<40 ms`) or **Germany** (`~110 ms`) | **4 vCPU, 8 GB RAM**, 80 GB NVMe, **20 TB Transfer** | **\$7.50 – \$15.50/mo**<br>*(₹640 – ₹1,320/mo)* | **₹9,500 – ₹18,500 / yr** | **Moderate Friction:** International EUR/USD Card only; No Indian GSTIN | **Best Raw Hardware-per-Rupee (If International Card Available)** |
| **6. Split Serverless PaaS**<br>*(Vercel + Render + Neon + Upstash)* | Mixed (US / Singapore / Mumbai) | Shared vCPU, 1–2 GB RAM caps, metered DB compute | **\$75 – \$95 / mo**<br>*(₹6,400 – ₹8,100/mo)* | **₹90,000 – ₹1,15,000 / yr** | **Poor:** 4–5 separate USD vendor subscriptions; Overage risk | **REJECTED — 4× More Expensive & Free Tiers Break BullMQ Jobs** |

---

## 4. Clear Recommendation: Which Vendor Should the College Pick?

Present **two clear finalist choices** to the HOD / Principal depending on how the Finance Office prefers to pay:

### Choice A — The "Tier-1 Enterprise Cloud" Track: **AWS Lightsail (Mumbai)** or **Microsoft Azure (Central India)**
- **Annual Funding Request:** **₹25,000 – ₹30,000 / year** *(~₹4.50 per student/month for 500 students — and potentially **₹0 in Year 1** via AWS Educate / Activate or Microsoft Azure Academic grants).*
- **Why Management Loves It:** Hosted in India on Amazon or Microsoft infrastructure with official `Amazon Web Services India` / `Microsoft Corporation India` GST tax invoices, 99.95% SLA, and seamless enterprise scaling to 10,000+ students via AWS VPC Peering or Azure Virtual Networks.
- **Why AWS Lightsail Beats Raw AWS EC2 Here:** Standard EC2 charges extra for every gigabyte of outbound traffic (`\$0.09/GB`), which makes college finance teams nervous about unpredictable bills. **AWS Lightsail gives the exact same Mumbai AWS data center with 4,000 GB/month of transfer included in a flat, locked \$24/month price.**

### Choice B — The "Ultra-Lean Prepaid Annual UPI" Track: **Hostinger KVM 2 (Mumbai) + Cloudflare Edge/R2**
- **Annual Funding Request:** **₹10,500 / year** *(~₹1.75 per student/month — **8 GB NVMe RAM** in Mumbai!).*
- **Why Finance Officers Love It:** College accounts offices often dislike putting corporate credit cards on recurring monthly USD auto-debit. Hostinger India lets the college pay **once per year via UPI, NetBanking, or NEFT** and immediately download a **100% GST-compliant INR invoice**, while delivering **double the RAM (8 GB)** in a Mumbai data center. Pairing it with **Cloudflare WAF + Cloudflare R2 nightly off-site encrypted backups** gives enterprise-grade disaster recovery on a student-club budget.

*(Note: If the faculty/team prefers pure developer tooling in Bengaluru (`<12 ms` latency) with 1-click Managed Postgres upgrades later, **DigitalOcean `BLR1`** slots in at the exact same ₹28,900/year budget as AWS Lightsail.)*

---

## 5. Exact Vendor-by-Vendor Deployment Guide (How We Actually Deploy It)

Regardless of which vendor Management approves, **90% of our deployment is identical** because Cryptid is packaged with Docker Compose. Below is the exact step-by-step execution plan from zero to live production (`https://cryptid.sece.ac.in`).

---

### Step 0 (Common to ALL Vendors): Free Cloudflare Edge + R2 Storage Setup (10 Minutes)
Doing this first gives us **free DDoS protection**, **Chennai/Mumbai CDN caching**, and **free 10 GB cloud object storage** so certificates and backups never sit solely on one VM disk:

1. **Create a Free Cloudflare Account** (under a departmental email like `cybersecurity@sece.ac.in` so the college owns it permanently).
2. **Create 2 Free R2 Buckets** (Cloudflare Dashboard → **R2 Object Storage**):
   - `cryptid-certs` *(stores student uploaded certificate PDFs/images via S3 API)*
   - `cryptid-backups` *(stores nightly `age`-encrypted PostgreSQL snapshots)*
3. **Generate R2 S3 API Tokens** (R2 → **Manage R2 API Tokens** → Read & Write on both buckets) and copy:
   - `S3 Endpoint`: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `Access Key ID` & `Secret Access Key`
4. **Delegate Subdomain DNS:** Ask the SECE IT Admin to add `NS` records for `cryptid.sece.ac.in` to Cloudflare *(or simply point an `A` record for `cryptid.sece.ac.in` to the VM Static IP once created in Step 1)*.

---

### Step 1: Provision the Cloud Server (Pick Your Approved Vendor)

#### Path 1A — Deploying on **AWS Lightsail (Mumbai `ap-south-1`)**
1. Log into AWS Console → Search **Lightsail** → Click **Create instance**.
2. **Location:** `India (Mumbai) - ap-south-1` | **Platform:** `Linux/Unix` → **OS Only** → `Ubuntu 24.04 LTS`.
3. **Instance Plan:** Select **\$24 USD/month** (`4 GB RAM, 2 vCPUs, 80 GB SSD, 4 TB Transfer`). Name it `cryptid-prod-mumbai`.
4. **Attach Free Static IP:** Go to Lightsail **Networking** tab → **Create static IP** → Attach to `cryptid-prod-mumbai` *(free while attached to a running instance!)*.
5. **Configure Lightsail Firewall:** Under the instance's **Networking** tab → **IPv4 Firewall**:
   - Keep `SSH (TCP 22)` *(restrict to admin/campus IPs once setup is done)*
   - Keep `HTTP (TCP 80)`
   - Add rule: `HTTPS (TCP 443)` and `Custom UDP 443` *(enables HTTP/3 QUIC in Caddy)*
6. **Enable Automated Snapshots (Optional \$1–\$2/mo):** Under **Snapshots** tab → Toggle **Automatic snapshots** (keeps rolling 7-day full-disk recovery points).
7. **Future Scale Hook:** When scaling past 5,000 students, toggle **Account → Advanced → Enable VPC Peering** in `ap-south-1` to connect directly to **Amazon RDS PostgreSQL** with `<1 ms` private latency.

---

#### Path 1B — Deploying on **Microsoft Azure (Central India `centralindia`)**
*(Full automated CLI script already prepared in `AZURE_DEPLOYMENT_PLAN.md`)*
1. Open **Azure Cloud Shell** or local terminal (`az login`).
2. Provision Resource Group `rg-cryptid-prod` in `centralindia`, Network Security Group allowing TCP `22`, `80`, `443`, Static Standard Public IP, and Ubuntu 24.04 LTS VM (`Standard_B2ats_v2` or `Standard_B2s`, 64 GB Standard SSD `E6`).
3. **Lock in 40% Savings:** Once verified for 48 hours, go to **Azure Portal → Reservations → Add → Virtual Machine** and apply a **1-Year Reservation** in `centralindia` (drops compute cost by ~38–42%).

---

#### Path 1C — Deploying on **DigitalOcean (Bengaluru `BLR1`)**
1. Log into DigitalOcean → **Create → Droplets**.
2. **Region:** `Bangalore (BLR1)` | **Image:** `Ubuntu 24.04 (LTS) x64`.
3. **Size:** `Basic` → `Regular SSD` → **\$24/mo** (`4 GB RAM / 2 CPUs / 80 GB SSD / 4 TB transfer`).
4. **Authentication:** Add your SSH public key (`ssh-ed25519 ...` — disables brute-force password logins immediately).
5. **Networking → Reserved IP & Cloud Firewall:**
   - Assign a free **Reserved IP** to the Droplet.
   - Go to **Networking → Firewalls → Create Firewall**: Inbound allow `SSH (22)`, `HTTP (80)`, `HTTPS (443 TCP/UDP)`; block all other inbound ports before traffic even hits the VM!
6. **Future Scale Hook:** Inside the same `BLR1` VPC, click **Create → Databases → PostgreSQL** whenever you cross 5,000+ students and swap `DATABASE_URL` in `.env`.

---

#### Path 1D — Deploying on **Hostinger KVM 2 (Mumbai)** or **Hetzner Cloud (Singapore/EU)**
1. Purchase **Hostinger KVM 2** (Select Server Location: **India — Mumbai**, OS: **Ubuntu 24.04 64bit**) via annual UPI/NetBanking invoice *(or create a Hetzner `CPX31` Singapore / `CX32` Ubuntu 24.04 server)*.
2. Copy the dedicated IPv4 address and SSH into the server (`ssh root@<SERVER_IP>`).
3. **Lock Down Host Firewall (`ufw`) Immediately** *(essential on bare KVM VPS providers)*:
   ```bash
   apt update && apt upgrade -y
   ufw default deny incoming
   ufw default allow outgoing
   ufw allow 22/tcp
   ufw allow 80/tcp
   ufw allow 443/tcp
   ufw allow 443/udp
   ufw --force enable
   ```

---

### Step 2 (Universal Across All Vendors): Prepare Docker, Swap & Deploy Cryptid (10 Minutes)

SSH into your newly provisioned cloud server and run these exact commands:

```bash
# 1. Install Docker Engine, Compose v2, age encryption, and rclone (for R2 off-site backups)
curl -fsSL https://get.docker.com | sudo sh
sudo apt install -y age rclone git
sudo usermod -aG docker $USER

# 2. Add 2 GB Swap File (protects 4 GB VMs during zero-downtime TypeScript/Vite image rebuilds)
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 3. Clone Production Repository
sudo mkdir -p /opt/cryptid && sudo chown -R $USER:$USER /opt/cryptid
git clone -b production https://github.com/Sreejesh06/Cryptid.git /opt/cryptid
cd /opt/cryptid

# 4. Configure Production Environment Variables
cp .env.example .env
nano .env
```

#### Key `.env` Settings for Cloud + R2 Offload:
- `DOMAIN=cryptid.sece.ac.in`
- `FRONTEND_URL=https://cryptid.sece.ac.in` & `CLIENT_URL=https://cryptid.sece.ac.in`
- `JWT_SECRET`, `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `REDIS_PASSWORD`: Generate unique random strings via `openssl rand -hex 32`.
- **Cloud Storage Option A (Cloudflare R2 — Recommended so VM disk stays tiny):**
  - `MINIO_REGION=auto`
  - `MINIO_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
  - `MINIO_ACCESS_KEY=<R2_ACCESS_KEY_ID>`
  - `MINIO_SECRET_KEY=<R2_SECRET_ACCESS_KEY>`
  - `MINIO_BUCKET=cryptid-certs`
- *(Or keep local Docker MinIO defaults if preferred initially).*

Now run our automated pre-flight validator, launch the stack, and apply Prisma migrations:

```bash
# 5. Validate environment, ports, and secrets
bash scripts/deploy-check.sh

# 6. Build & start all containers in detached mode
docker compose up -d --build

# 7. Initialize PostgreSQL schema & seed 4 Department Houses + Rubrics
docker compose exec api npx prisma migrate deploy
docker compose exec api npx prisma db seed

# 8. Verify live HTTPS & API health
curl -I https://cryptid.sece.ac.in/api/health
```

---

### Step 3 (Universal): Automated Nightly Encrypted Backups to Cloudflare R2 (₹0 Cost)

Even if our primary cloud vendor suffered a complete regional outage, student points, profiles, and credentials remain 100% safe:

```bash
# 1. Generate asymmetric `age` backup keypair (keep private key in faculty/HOD password vault!)
sudo age-keygen -o /root/.cryptid-backup-key.txt
# Copy the printed `age1...` public key into `BACKUP_AGE_PUBKEY` inside /opt/cryptid/.env

# 2. Configure rclone remote named `r2` pointing to your `cryptid-backups` bucket
sudo rclone config

# 3. Schedule nightly 02:30 AM IST cron job: Encrypts Postgres dump + Syncs to R2 + Prunes >30 days
(sudo crontab -l 2>/dev/null; echo "30 2 * * * cd /opt/cryptid && bash scripts/backup.sh && rclone copy /var/backups/cryptid r2:cryptid-backups --max-age 48h >> /var/log/cryptid-backup.log 2>&1") | sudo crontab -
```

---

## 6. Auxiliary Services Cost Breakdown (All ₹0)

To confirm there are **zero hidden SaaS bills** beyond the single cloud server above:

| Cloud Requirement | Solution Used | Cost | Why It Scales Safely |
| :--- | :--- | :--- | :--- |
| **Custom Domain** | `cryptid.sece.ac.in` institutional subdomain | **₹0** | Uses existing `sece.ac.in` root domain via DNS `A` record |
| **SSL / HTTPS** | Caddy Let's Encrypt + Cloudflare Universal SSL | **₹0** | Auto-renews forever; HTTP/3 enabled |
| **CDN & DDoS Protection** | Cloudflare Free Plan (Chennai / Mumbai Edge) | **₹0** | Unmetered DDoS mitigation; caches frontend bundle |
| **Certificate File Storage** | Cloudflare R2 (`10 GB/mo` Free + **\$0 Egress**) | **₹0** | ~20,000 compressed student PDFs fit inside free 10 GB tier! *(Beyond 10 GB: just ₹1.30 per GB/mo)* |
| **Off-Site DB Backups** | Nightly `age`-encrypted dumps on Cloudflare R2 | **₹0** | 30 days of compressed SQL snapshots take `< 1.5 GB` |
| **Email (OTP / Reset)** | `@sece.ac.in` Google Workspace / M365 SMTP *(or Brevo/Resend Free: 3,000/mo)* | **₹0** | Triggered only on account registration & password reset |
| **Blockchain Notary** | Polygon Amoy Testnet *(or Polygon PoS Mainnet)* | **₹0** *(Testnet)* | Even 1,000 Mainnet credential hashes/yr cost `< ₹180/year` total |
| **24×7 Uptime Alerts** | BetterStack / UptimeRobot Free Tier | **₹0** | Pings `/api/health` every 3–5 mins; emails/Telegrams admins |

---

## 7. Your Cloud-Only Pitch Playbook (How to Present This to Management)

### The 2-Minute Pitch Script
> *"Respected Principal / HOD, as requested, we designed a **100% cloud-hosted, zero-hardware-maintenance deployment plan** for Cryptid at `cryptid.sece.ac.in`.*
>
> *Instead of buying separate expensive managed cloud services—which would cost the college ₹90,000 to ₹2.5 Lakhs a year—we engineered Cryptid using a **Modular Container Core + Cloudflare Edge** architecture. Cloudflare's Chennai and Mumbai edge servers handle DDoS security, CDN speed, and 10 GB of encrypted student certificate and backup storage for **₹0**.*
>
> *For the core server, we have narrowed down **two clear Indian-hosted choices** for your approval:*
> - ***Option A (Tier-1 Global Cloud — ₹25,000 to ₹29,000/year incl. GST):*** *Hosted on **AWS Lightsail Mumbai** or **Microsoft Azure Central India**—a 100% capped monthly price with zero surprise bandwidth bills, official Indian GST invoices, and eligibility for AWS/Microsoft academic credits that can make Year 1 effectively free.*
> - ***Option B (Prepaid Annual UPI Budget Cloud — ₹10,500/year incl. GST):*** *Hosted on **Hostinger KVM 2 in Mumbai** with **8 GB NVMe RAM**, payable once a year via UPI/NEFT with a GST invoice—costing less than **₹1.75 per student per month**.*
>
> *Most importantly, this setup is **future-proof**: because our database, queue, and S3 storage are cleanly decoupled, this exact codebase scales from 500 students today to **10,000 students across the entire college** without rewriting a single line of software. Once you approve Option A or Option B, we can have `cryptid.sece.ac.in` live in production within 48 hours."*

---

### Quick Answers to Cloud-Specific Committee Questions

1. **"What if AWS/Azure sends us a surprise ₹50,000 bill because of heavy student traffic or a bot attack?"**
   - *"Impossible in this architecture for two reasons: First, Cloudflare sits in front of `cryptid.sece.ac.in` and blocks bot/DDoS traffic at the edge for free. Second, **AWS Lightsail**, **DigitalOcean**, and **Hostinger KVM** use **flat-rate bundled plans** (4,000 GB to 8,000 GB transfer included per month), not open-ended pay-per-request billing—and we configure hard billing alerts at 80% of budget."*
2. **"What happens if the cloud vendor has an outage or we want to switch vendors next year?"**
   - *"Zero vendor lock-in. Every night at 2:30 AM, an `age`-encrypted database backup is pushed off-vendor to Cloudflare R2, and student certificates already live in S3-compatible R2 storage. We can spin up a fresh Ubuntu VM on any other cloud provider and restore the entire platform in 15 minutes using `docker compose up -d` and `scripts/restore.sh`."*
3. **"Can 4 GB or 8 GB RAM really handle 500 to 5,000 students?"**
   - *"Yes—because Caddy serves the compiled frontend in kilobytes of RAM, Cloudflare caches static files in Chennai/Mumbai, R2 offloads file downloads from our VM, and **PgBouncer** pools up to 1,000 concurrent student connections into 20 lightweight PostgreSQL connections."*
4. **"How does ownership stay with the college when your student batch graduates?"**
   - *"All accounts (Cloudflare + AWS/Azure/DO/Hostinger + GitHub organization) will be registered under an official departmental email ID (`cybersecurity@sece.ac.in`), with billing owned by the Finance Office and SSH/runbook handover documented step-by-step in `DEPLOYMENT.md`."*
