# Graph Report - Cryptid  (2026-12-19)

## Corpus Check
- 369 files · ~807,894 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: (none) 6, .css 6, .example 3)

## Summary
- 2172 nodes · 3825 edges · 158 communities (125 shown, 20 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 43 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6db1b3ab`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- compilerOptions
- server/package.json
- shared/package.json
- compilerOptions
- compilerOptions
- client/package.json
- package.json
- syncWorker.ts
- app.ts
- .oxlintrc.json
- dependencies
- devDependencies
- e2e/package.json
- IERC1155Receiver
- client/tsconfig.json
- OpportunityBoard.tsx
- Cryptid — Project Context
- IsometricNotaryPipeline.tsx
- cc9e7343dc0eae1a2cf810ba2962241392502074.md
- React + TypeScript + Vite
- rules/graphify.md
- workflows/graphify.md
- ModernLanding.tsx
- backup.sh
- init-db.sh
- tabs.tsx
- lucide-react
- components.json
- dependencies
- integrations.ts
- AdminDashboard.tsx
- useAuth
- react
- seedRubric.ts
- sticky-note-polaroid-frame.tsx
- googleSheetsSync.ts
- B. OWASP Top 10 Verification
- src/participationImport.ts
- test-heatmap.cjs
- blockchain.ts
- 2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math)
- ProfilePortfolio.tsx
- query.cjs
- seed-opportunities.ts
- test-bookmark.ts
- update-admin-avatar.ts
- server/seed.ts
- test-heatmap.js
- LogoLoop.tsx
- Participation data: architecture
- ERC1155.ts
- IERC1155.ts
- Deploying Cryptid on free tiers
- restore.sh
- blockchain/package.json
- TypedContractEvent
- common.ts
- Cryptid — Cloud Deployment & Institutional Funding Proposal
- TypedDeferredTopicFilter
- db.ts
- emailTemplates.ts
- typechain-types/index.ts
- Cryptid — Production & Local Deployment Runbook
- AuthContext.tsx
- RedisRateLimitStore
- TypedListener
- CryptidRegistry.ts
- devDependencies
- Verify.tsx
- Ownable.ts
- factories/@openzeppelin/contracts/index.ts
- Review Focus
- routes/auth.ts
- Cryptid — Final Codebase Audit (V4)
- compilerOptions
- opensourceui/index.ts
- minio.ts
- annotated-text.tsx
- SwapyFeatures.tsx
- seedDepartmentStudents.ts
- Complaints.tsx
- useLandingLenis.ts
- HardhatEthersHelpers
- scripts
- Environment Variables
- Cryptid — Pending Tasks & Roadmap
- vercel.json
- api.ts
- AccountLinker.tsx
- deploy-check.sh
- thermal-receipt.tsx
- Azure Production Deployment Plan for Cryptid
- Importing hackathon/CTF participation sheets into the approval queue
- compilerOptions
- houses.ts
- HeroLeaderboardMockup.tsx
- ScrollVelocity.tsx
- terminal-log-card.tsx
- segmented-toggle-button.tsx
- progress-ring-card.tsx
- stacked-cards-effect.tsx
- SpaceParticles.tsx
- CryptidLogo.tsx
- arrow-right-0-2-icon.tsx
- huge/index.ts
- award-0-1-icon.tsx
- badge-check-icon.tsx
- bell-ring-icon.tsx
- file-check-icon.tsx
- compass-0-1-icon.tsx
- cryptid-loader.tsx
- opportunity.ts
- fire-icon.tsx
- redis.ts
- alert.tsx
- id-verified-icon.tsx
- github-icon.tsx
- arrow-up-right-0-1-icon.tsx
- qr-code-scan-icon.tsx
- docker-entrypoint.sh
- eye-off-icon.tsx
- settings-0-1-icon.tsx
- terminal-icon.tsx
- alert-0-2-icon.tsx
- trophy-icon.tsx
- check-icon.tsx
- user-group-icon.tsx
- spotlight-bar.tsx
- user-icon.tsx
- home-0-1-icon.tsx
- lock-keyhole-icon.tsx
- HousesShowcase.tsx
- houseStandings.ts
- user.ts
- layers-0-1-icon.tsx
- security-lock-icon.tsx
- scripts
- sliders-horizontal-icon.tsx
- sparkles-icon.tsx
- tsup
- prisma
- FoldText.tsx
- jobs.exit.test.ts
- LenisCascadeDeck.tsx
- mailer.ts

## God Nodes (most connected - your core abstractions)
1. `react` - 115 edges
2. `TypedDeferredTopicFilter` - 53 edges
3. `TypedListener` - 53 edges
4. `lucide-react` - 47 edges
5. `prisma` - 41 edges
6. `api` - 35 edges
7. `useAuth()` - 33 edges
8. `TypedContractMethod` - 31 edges
9. `@tanstack/react-query` - 31 edges
10. `react-router-dom` - 28 edges

## Surprising Connections (you probably didn't know these)
- `InterestedStudent` --references--> `House`  [EXTRACTED]
  client/src/components/InterestedStudentsModal.tsx → shared/src/schemas/user.ts
- `syncLinkedSheet()` --calls--> `buildImportRows()`  [EXTRACTED]
  server/src/lib/googleSheetsSync.ts → shared/src/participationImport.ts
- `syncLinkedSheet()` --calls--> `parseCsv()`  [EXTRACTED]
  server/src/lib/googleSheetsSync.ts → shared/src/participationImport.ts
- `AdminImportTab()` --calls--> `buildImportRows()`  [EXTRACTED]
  client/src/components/AdminImportTab.tsx → shared/src/participationImport.ts
- `AdminImportTab()` --calls--> `guessColumnMapping()`  [EXTRACTED]
  client/src/components/AdminImportTab.tsx → shared/src/participationImport.ts

## Import Cycles
- None detected.

## Communities (158 total, 20 thin omitted)

### Community 0 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations, jsx, lib (+14 more)

### Community 1 - "server/package.json"
Cohesion: 0.06
Nodes (30): ioredis, pino, pino-pretty, prisma, tsx, @types/bcrypt, @types/cookie-parser, @types/cors (+22 more)

### Community 2 - "shared/package.json"
Cohesion: 0.10
Nodes (20): author, dependencies, zod, description, devDependencies, typescript, typescript, zod (+12 more)

### Community 3 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, declaration, declarationMap, exactOptionalPropertyTypes, isolatedModules, jsx, module, moduleDetection (+9 more)

### Community 5 - "client/package.json"
Cohesion: 0.07
Nodes (30): axios, ethers, @playwright/test, shared, @types/node, typescript, name, private (+22 more)

### Community 6 - "package.json"
Cohesion: 0.05
Nodes (36): puppeteer, author, dependencies, puppeteer, description, keywords, license, main (+28 more)

### Community 7 - "syncWorker.ts"
Cohesion: 0.08
Nodes (38): bullmq, CodeforcesRaw, fetchCodeforces(), parseCodeforces(), countDifficultyBucket(), fetchGfg(), GfgRaw, normalizeInstituteRank() (+30 more)

### Community 8 - "app.ts"
Cohesion: 0.06
Nodes (44): cookie-parser, cors, express, helmet, pino-http, allowedOrigins, ANONYMOUS_AIRGAP_PATHS, apiLimiter (+36 more)

### Community 9 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 10 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, axios, bcrypt, bullmq, cookie-parser, cors (+15 more)

### Community 11 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, dotenv, pino-pretty, prisma, supertest, tsup, tsx, @types/bcrypt (+10 more)

### Community 12 - "e2e/package.json"
Cohesion: 0.07
Nodes (25): dependencies, server, devDependencies, bcryptjs, dotenv, @playwright/test, @prisma/client, @types/bcryptjs (+17 more)

### Community 13 - "IERC1155Receiver"
Cohesion: 0.12
Nodes (5): _abi, IERC1155Receiver__factory, extensions, IERC1155Receiver, IERC1155ReceiverInterface

### Community 15 - "OpportunityBoard.tsx"
Cohesion: 0.12
Nodes (18): OpportunityBoard, OpportunityCompose, AchievementModal(), InterestedStudent, InterestedStudentsModal(), OpportunityCard(), OpportunityCardProps, TYPE_STYLES (+10 more)

### Community 16 - "Cryptid — Project Context"
Cohesion: 0.15
Nodes (12): 1. What this is, 2. Who uses it, and what they actually do here, 3. Features, explained plainly, 4. Security — sensible for a college project, not enterprise paranoia, 5. What this project is *not* trying to be, 6. Key Architectural Decisions (ADR), 7. Rough build order, Admins (a couple of trusted students/faculty) (+4 more)

### Community 17 - "IsometricNotaryPipeline.tsx"
Cohesion: 0.12
Nodes (35): COS_30, cx(), formatShortDigest(), handleNodeKeyDown(), ISO_STUDIO_STYLES, isoBoxFaces(), IsoBoxGeometry, isoGridPaths() (+27 more)

### Community 18 - "cc9e7343dc0eae1a2cf810ba2962241392502074.md"
Cohesion: 0.33
Nodes (5): Error details, Instructions, Page snapshot, Test info, Test source

### Community 19 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the Oxlint configuration, React Compiler, React + TypeScript + Vite

### Community 22 - "ModernLanding.tsx"
Cohesion: 0.13
Nodes (15): Home, AestheticBackground(), AestheticBackgroundProps, readReducedMotion(), EXTERNAL_LINKS, Footer(), PLATFORM_LINKS, TRUST_LINKS (+7 more)

### Community 27 - "tabs.tsx"
Cohesion: 0.24
Nodes (5): Badge(), badgeVariants, TabsList(), tabsListVariants, class-variance-authority

### Community 28 - "lucide-react"
Cohesion: 0.09
Nodes (33): AchievementCategory, AchievementModalProps, AVATAR_SEEDS, AvatarModalProps, CertificateUploadModalProps, ALL_HOUSES, HouseTransferModalProps, HouseType (+25 more)

### Community 29 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 30 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, axios, @base-ui/react, class-variance-authority, cn, ethers, @fontsource-variable/geist, framer-motion (+14 more)

### Community 31 - "integrations.ts"
Cohesion: 0.08
Nodes (22): file-type, SUPPORTED, generatePresignedPut(), notifyAdminsAndTeachers(), ALLOWED_CERT_MIME_TYPES, LinkSchema, PresignSchema, ProviderRegex (+14 more)

### Community 32 - "AdminDashboard.tsx"
Cohesion: 0.10
Nodes (23): AdminDashboard, AdminDisciplineTab(), DisciplineRecord, formatShortDate(), LogPenaltyModalProps, SearchStudentResult, AdminRubricTab(), CATEGORY_LABELS (+15 more)

### Community 33 - "useAuth"
Cohesion: 0.11
Nodes (16): HallOfFame, Login, NotificationBell(), ProtectedRoute(), useAuth(), formatSpotlightDate(), HallOfFame(), SpotlightAuthor (+8 more)

### Community 34 - "react"
Cohesion: 0.07
Nodes (26): App(), ForgotPassword, Houses, queryClient, Redeem, ResetPassword, Signup, SpotlightCompose (+18 more)

### Community 36 - "sticky-note-polaroid-frame.tsx"
Cohesion: 0.29
Nodes (3): StickyNotePolaroidFrame, StickyNotePolaroidFrameProps, toCssSize()

### Community 37 - "googleSheetsSync.ts"
Cohesion: 0.10
Nodes (29): syncAll(), base64UrlEncode(), describeRow(), fetchGoogleSheetCsv(), getOptionalGoogleBearerToken(), pollLinkedSheetsIfDue(), resolveSheetRowPoints(), RUBRIC_KEYS (+21 more)

### Community 38 - "B. OWASP Top 10 Verification"
Cohesion: 0.10
Nodes (19): 10. Server-Side Request Forgery (SSRF), 1. Broken Access Control, 2. Cryptographic Failures, 3. Injection, 4. Insecure Design, 5. Security Misconfiguration, 6. Vulnerable and Outdated Components, 7. Identification and Authentication Failures (+11 more)

### Community 39 - "src/participationImport.ts"
Cohesion: 0.09
Nodes (35): AdminImportTab(), buildAppsScriptSnippet(), FIELDS, LinkedSheetRecord, PreviewRow, STATUS_STYLE, RFC-4180, resetSheetPollCooldownForTests() (+27 more)

### Community 40 - "test-heatmap.cjs"
Cohesion: 0.25
Nodes (7): map, monthLabels, months, result, startDate, today, weeks

### Community 41 - "blockchain.ts"
Cohesion: 0.27
Nodes (16): anchorPending(), SBT_IDS, ACHIEVEMENT_ANCHOR_ABI, anchorCertificateHash(), blockchainEnabled(), computeAchievementHash(), computeCertificateHash(), getConfiguredContractAddress() (+8 more)

### Community 42 - "2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math)"
Cohesion: 0.10
Nodes (20): 1. Final Architecture Decision: Which Vendors & Services We Rely On, 2.1 Compute & RAM Breakdown (Why `2 vCPU / 4 GB RAM` Is the Launch Sweet Spot), 2.2 Storage Requirements (Block SSD vs. Object Storage), 2.3 Network, Bandwidth & Security Requirements, 2.4 Six Repo-Verified "Gotchas" You Must Know Before Going Live, 2.5 Scaling Roadmap (500 → 10,000 Students Without Code Changes), 2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math), 3.1 Why Pure Cloudflare Workers Fails for Cryptid's Backend (+12 more)

### Community 43 - "ProfilePortfolio.tsx"
Cohesion: 0.12
Nodes (17): ProfilePortfolio, AvatarModal(), CertificateUploadModal(), HouseTransferModal(), IntegrationsModal(), Transaction, TransactionHistory(), TransactionHistoryProps (+9 more)

### Community 50 - "LogoLoop.tsx"
Cohesion: 0.33
Nodes (8): ANIMATION_CONFIG, LogoItem, LogoLoop, LogoLoopProps, toCssLength(), useAnimationLoop(), useImageLoader(), useResizeObserver()

### Community 51 - "Participation data: architecture"
Cohesion: 0.10
Nodes (19): 1. The big picture, 2. How we fetch, 3. How we store, 4. How we show, 4a. Import tab (new), 4b. Point approvals tab (existing, gains bulk select), 4c. Participation tracker tab (new): the "track it down" view, 4d. Leaderboard (existing, no change) (+11 more)

### Community 52 - "ERC1155.ts"
Cohesion: 0.07
Nodes (15): _abi, ERC1155__factory, ApprovalForAllEvent, ERC1155, ERC1155Interface, Event, Filter, InputTuple (+7 more)

### Community 53 - "IERC1155.ts"
Cohesion: 0.07
Nodes (15): _abi, IERC1155__factory, ApprovalForAllEvent, Event, Filter, IERC1155, IERC1155Interface, InputTuple (+7 more)

### Community 54 - "Deploying Cryptid on free tiers"
Cohesion: 0.11
Nodes (17): 1. Create the accounts, 2. Create the backup key, 3. Prepare the database, 4. Deploy on Vercel, 5. Turn on the scheduled jobs, 5b. Live Google Sheets sync & fair house scoring, 6. Uptime monitoring, 7. Restore drill (do it once now, then once a term) (+9 more)

### Community 56 - "blockchain/package.json"
Cohesion: 0.07
Nodes (24): config, author, description, devDependencies, chai, dotenv, hardhat, @nomicfoundation/hardhat-toolbox (+16 more)

### Community 57 - "TypedContractEvent"
Cohesion: 0.07
Nodes (16): TypedContractEvent, _abi, IERC1155MetadataURI__factory, ApprovalForAllEvent, Event, Filter, IERC1155MetadataURI, IERC1155MetadataURIInterface (+8 more)

### Community 58 - "common.ts"
Cohesion: 0.07
Nodes (26): BaseOverrides, ContractMethodArgs, DefaultReturnType, GetARGsTypeFromFactory, GetContractTypeFromFactory, MinEthersFactory, NonPayableOverrides, Overrides (+18 more)

### Community 59 - "Cryptid — Cloud Deployment & Institutional Funding Proposal"
Cohesion: 0.08
Nodes (23): 1. Executive Summary (Why This Cloud Plan Wins), 2. Future-Thinking Cloud Architecture (Built Today for 10,000 Students Tomorrow), 3. Head-to-Head Comparison of All Cloud Vendors (Phase 1: 500–2,000 Students), 4. Clear Recommendation: Which Vendor Should the College Pick?, 5. Exact Vendor-by-Vendor Deployment Guide (How We Actually Deploy It), 6. Auxiliary Services Cost Breakdown (All ₹0), 7. Your Cloud-Only Pitch Playbook (How to Present This to Management), Choice A — The "Tier-1 Enterprise Cloud" Track: **AWS Lightsail (Mumbai)** or **Microsoft Azure (Central India)** (+15 more)

### Community 60 - "TypedDeferredTopicFilter"
Cohesion: 0.09
Nodes (4): TypedDeferredTopicFilter, TypedEventLog, SafeCast, Strings

### Community 61 - "db.ts"
Cohesion: 0.13
Nodes (10): jsonwebtoken, supertest, vitest, app, startAnchorSchedule(), generateAccessToken(), prisma, startSyncWorkers (+2 more)

### Community 62 - "emailTemplates.ts"
Cohesion: 0.27
Nodes (13): buildPasswordResetEmail(), buildVerificationEmail(), derivePortalUrl(), EmailHouse, escapeHtml(), getFirstName(), HOUSE_THEMES, HouseEmailTheme (+5 more)

### Community 63 - "typechain-types/index.ts"
Cohesion: 0.06
Nodes (10): TypedContractMethod, _abi, ERC165__factory, _abi, IERC165__factory, factories, ERC165, ERC165Interface (+2 more)

### Community 64 - "Cryptid — Production & Local Deployment Runbook"
Cohesion: 0.05
Nodes (42): 1. System Architecture, 2. Quickstart: Local Development, 3. Production Server Prerequisites, 4. Production Deployment Steps, 5. Operational Maintenance, 6. Automated Encrypted Backups & Disaster Recovery, 7. Troubleshooting Common Issues, Applying Future Updates (+34 more)

### Community 65 - "AuthContext.tsx"
Cohesion: 0.13
Nodes (20): Leaderboard, House, normalizeHouse(), ThemeContext, ThemeContextType, ThemeProvider(), useTheme(), AuthContext (+12 more)

### Community 66 - "RedisRateLimitStore"
Cohesion: 0.25
Nodes (3): express-rate-limit, RedisRateLimitStore, withTimeout()

### Community 67 - "TypedListener"
Cohesion: 0.07
Nodes (13): TypedListener, _abi, IERC1155Errors__factory, _abi, IERC20Errors__factory, _abi, IERC721Errors__factory, IERC1155Errors (+5 more)

### Community 68 - "CryptidRegistry.ts"
Cohesion: 0.06
Nodes (21): ApprovalForAllEvent, CryptidRegistry, CryptidRegistryInterface, Event, Filter, HashAnchoredEvent, InputTuple, Log (+13 more)

### Community 69 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, autoprefixer, @axe-core/react, oxlint, @playwright/test, postcss, tailwindcss, @tailwindcss/vite (+6 more)

### Community 70 - "Verify.tsx"
Cohesion: 0.27
Nodes (8): Verify, CRYPTID_REGISTRY_ABI, LEGACY_ANCHOR_ABI, normalizeHexDigest(), resolveContractAddress(), VerificationData, Verify(), VerifyLookupError

### Community 71 - "Ownable.ts"
Cohesion: 0.07
Nodes (13): TypedLogDescription, _abi, Ownable__factory, Event, Filter, InputTuple, Log, LogDescription (+5 more)

### Community 72 - "factories/@openzeppelin/contracts/index.ts"
Cohesion: 0.18
Nodes (7): access, interfaces, token, utils, draftIerc6093Sol, erc1155, contracts

### Community 73 - "Review Focus"
Cohesion: 0.15
Nodes (12): Global Constraints, Participation Sheet Import Implementation Plan, Review Focus, Task 1: Shared parsing and row mapping, Task 2: Import endpoint, Task 3: Rubric points in the approval queue, Task 4: Import screen and bulk approval UI, Task 5: Participation tracker (+4 more)

### Community 74 - "routes/auth.ts"
Cohesion: 0.15
Nodes (13): otplib, qrcode, clearAuthCookies(), generateRefreshToken(), hashToken(), setAuthCookies(), ALL_HOUSES, authCampusIpLimiter (+5 more)

### Community 75 - "Cryptid — Final Codebase Audit (V4)"
Cohesion: 0.22
Nodes (8): 1. Backend Data & Stability, 2. Authentication & Auth UI, 3. Blockchain Anchoring, 🏗 Architecture Summary, 🛠 Bugs & Gaps Remediated in Final Sprint, Cryptid — Final Codebase Audit (V4), 🚫 Things Explicitly Omitted to Avoid Over-Engineering, 🛡 Things We Audited That Are Perfectly Fine

### Community 76 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, esModuleInterop, module, outDir, strict, target, files, include

### Community 77 - "opensourceui/index.ts"
Cohesion: 0.18
Nodes (18): CryptidStrobeSpinner(), HoldToConfirmButton, HoldToConfirmButtonProps, DEFAULT_RIBBON_ITEMS, DotGridPattern, DotMatrixBackground, GraphPaperBackground, GraphPaperPattern (+10 more)

### Community 78 - "minio.ts"
Cohesion: 0.27
Nodes (9): @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, deleteFile(), fetchFileHeaderBytes(), fetchObjectMetadata(), generatePresignedGet(), isMockStorage(), s3Client (+1 more)

### Community 79 - "annotated-text.tsx"
Cohesion: 0.14
Nodes (6): AnnotatedText, AnnotatedTextProps, ANNOTATION_STYLES, AnnotationVariant, DecorationSvgProps, isCssColorValue()

### Community 80 - "SwapyFeatures.tsx"
Cohesion: 0.09
Nodes (17): BENTO_ITEMS, BentoItem, PLATFORM_SPECS, PlatformTelemetrySpec, SixPlatformsCard, SWAPY_CONFIG, SwapyBentoGrid, SyncPlatformId (+9 more)

### Community 81 - "seedDepartmentStudents.ts"
Cohesion: 0.15
Nodes (11): bcrypt, prisma, __dirname, __filename, generateStudentPassword(), main(), prisma, SPECIALS (+3 more)

### Community 82 - "Complaints.tsx"
Cohesion: 0.20
Nodes (11): Complaints, ApiErrorShape, CATEGORY_OPTIONS, CategoryOption, Complaints(), computePoW(), getStatusBadgeStyle(), LookupComplaintResponse (+3 more)

### Community 83 - "useLandingLenis.ts"
Cohesion: 0.18
Nodes (20): ClipPortalCallout(), NOTARY_GUARANTEES, LineMaskReveal(), LineMaskRevealProps, LineMaskTag, MANIFESTO_PRINCIPLES, ManifestoPrinciple, renderPrincipleIcon() (+12 more)

### Community 85 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test:a11y

### Community 86 - "Environment Variables"
Cohesion: 0.40
Nodes (4): Backend (`server/.env` / `docker-compose.yml`), Cryptid Smart Contracts (Immutable Notary), Environment Variables, Frontend (`client/.env`)

### Community 87 - "Cryptid — Pending Tasks & Roadmap"
Cohesion: 0.33
Nodes (5): 🚀 1. Production Deployment (Immediate Next Steps), 🎨 2. UI/UX Polish, 🔮 3. Phase 2 Features (The "Extras"), 🧹 4. Tech Debt & Maintenance, Cryptid — Pending Tasks & Roadmap

### Community 88 - "vercel.json"
Cohesion: 0.18
Nodes (10): includeFiles, maxDuration, buildCommand, functions, api/index.mjs, installCommand, outputDirectory, regions (+2 more)

### Community 89 - "api.ts"
Cohesion: 0.09
Nodes (25): AdminParticipationTab(), BATCH_SUGGESTIONS, Entry, Report, SortKey, StudentRow, toCsv(), BadgeWallet() (+17 more)

### Community 90 - "AccountLinker.tsx"
Cohesion: 0.21
Nodes (11): AccountLinker(), AccountLinkerProps, extractApiError(), fetchSyncStatus(), getPlatformIcon(), PLATFORM_META, PlatformLink, PlatformMeta (+3 more)

### Community 99 - "thermal-receipt.tsx"
Cohesion: 0.18
Nodes (9): CopyButton, CopyButtonProps, ROW_TONE_CLASSES, ThermalReceipt, ThermalReceiptCard, ThermalReceiptCardProps, ThermalReceiptItem, ThermalReceiptProps (+1 more)

### Community 100 - "Azure Production Deployment Plan for Cryptid"
Cohesion: 0.18
Nodes (10): 1. Executive Summary, 2. Resource Specifications & Line-Item Budget, 3. Azure Infrastructure Setup (Step-by-Step), 4. Host Preparation on the Azure VM, 5. Deploying the Application, 6. Zero-Cost Off-Site Backups to Azure Blob Storage, 7. Cost-Optimization Levers (How to Save an Extra 30–50%), Azure Production Deployment Plan for Cryptid (+2 more)

### Community 101 - "Importing hackathon/CTF participation sheets into the approval queue"
Cohesion: 0.22
Nodes (8): Anti-goals, Approaches considered, Design, Goals, Importing hackathon/CTF participation sheets into the approval queue, Non-goals, What the real sheets look like (checked 2026-12-18), Why

### Community 103 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, isolatedModules, module, noEmit, noUncheckedIndexedAccess, skipLibCheck, strict, target (+2 more)

### Community 104 - "houses.ts"
Cohesion: 0.15
Nodes (14): BLUE_HOUSE, getHousePalette(), GREEN_HOUSE, HOUSE_IDS, HOUSE_LIST, HOUSE_PALETTE, HouseId, HouseKey (+6 more)

### Community 106 - "HeroLeaderboardMockup.tsx"
Cohesion: 0.22
Nodes (9): DOSSIER_SPECIMEN_DECK, getAvatarUrl(), HeroLeaderboardMockup(), HOUSE_FILTER_OPTIONS, HouseTab, LeaderboardEntry, PREVIEW_MODE_OPTIONS, PreviewMode (+1 more)

### Community 107 - "ScrollVelocity.tsx"
Cohesion: 0.29
Nodes (5): ScrollVelocity(), VelocityText(), ScrollVelocityProps, useElementWidth(), VelocityTextProps

### Community 108 - "terminal-log-card.tsx"
Cohesion: 0.29
Nodes (6): DEFAULT_LINES, LINE_COLORS, TerminalLogCard, TerminalLogCardProps, TerminalLogLine, TerminalLogLineType

### Community 109 - "segmented-toggle-button.tsx"
Cohesion: 0.33
Nodes (6): normalizeOption(), SEGMENT_EASE, SegmentedOption, SegmentedOptionItem, SegmentedToggleButton, SegmentedToggleButtonProps

### Community 110 - "progress-ring-card.tsx"
Cohesion: 0.50
Nodes (4): prefersReducedMotion(), ProgressRingCard, ProgressRingCardProps, ProgressStage

### Community 111 - "stacked-cards-effect.tsx"
Cohesion: 0.40
Nodes (4): DEFAULT_FEATURED, StackedCardItem, StackedCardsEffect, StackedCardsEffectProps

### Community 112 - "SpaceParticles.tsx"
Cohesion: 0.40
Nodes (3): DUST_COLORS, Particle, SpaceParticlesProps

### Community 113 - "CryptidLogo.tsx"
Cohesion: 0.50
Nodes (3): CryptidLogo, CryptidLogoProps, SIZE_MAP

### Community 114 - "arrow-right-0-2-icon.tsx"
Cohesion: 0.50
Nodes (3): ArrowRight02Icon, ArrowRight02IconHandle, ArrowRight02IconProps

### Community 115 - "huge/index.ts"
Cohesion: 0.17
Nodes (15): Add01Icon, Add01IconHandle, Add01IconProps, ChartLineIcon, ChartLineIconHandle, ChartLineIconProps, CodeIcon, CodeIconHandle (+7 more)

### Community 116 - "award-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Award01Icon, Award01IconHandle, Award01IconProps

### Community 117 - "badge-check-icon.tsx"
Cohesion: 0.50
Nodes (3): BadgeCheckIcon, BadgeCheckIconHandle, BadgeCheckIconProps

### Community 118 - "bell-ring-icon.tsx"
Cohesion: 0.50
Nodes (3): BellRingIcon, BellRingIconHandle, BellRingIconProps

### Community 119 - "file-check-icon.tsx"
Cohesion: 0.50
Nodes (3): FileCheckIcon, FileCheckIconHandle, FileCheckIconProps

### Community 120 - "compass-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Compass01Icon, Compass01IconHandle, Compass01IconProps

### Community 121 - "cryptid-loader.tsx"
Cohesion: 0.25
Nodes (7): CIPHER_PRISM_BARS, CryptidCipherLoader(), CryptidCipherLoaderProps, CryptidStrobeSpinnerProps, DEFAULT_CIPHER_PHRASES, LOADER_SIZES, STROBE_MICRO_BARS

### Community 122 - "opportunity.ts"
Cohesion: 0.22
Nodes (8): CreateOpportunityPayload, CreateOpportunitySchema, OpportunityTypeEnum, ToggleBookmarkPayload, ToggleBookmarkSchema, UpdateOpportunityPayload, UpdateOpportunitySchema, HouseEnum

### Community 123 - "fire-icon.tsx"
Cohesion: 0.50
Nodes (3): FireIcon, FireIconHandle, FireIconProps

### Community 124 - "redis.ts"
Cohesion: 0.17
Nodes (16): main(), prisma, awardPoints(), getHouseKey(), getOverallKey(), getTopUsers(), getUserRank(), LeaderboardUserRow (+8 more)

### Community 126 - "id-verified-icon.tsx"
Cohesion: 0.50
Nodes (3): IdVerifiedIcon, IdVerifiedIconHandle, IdVerifiedIconProps

### Community 127 - "github-icon.tsx"
Cohesion: 0.50
Nodes (3): GithubIcon, GithubIconHandle, GithubIconProps

### Community 128 - "arrow-up-right-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): ArrowUpRight01Icon, ArrowUpRight01IconHandle, ArrowUpRight01IconProps

### Community 129 - "qr-code-scan-icon.tsx"
Cohesion: 0.50
Nodes (3): QrCodeScanIcon, QrCodeScanIconHandle, QrCodeScanIconProps

### Community 131 - "eye-off-icon.tsx"
Cohesion: 0.50
Nodes (3): EyeOffIcon, EyeOffIconHandle, EyeOffIconProps

### Community 132 - "settings-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Settings01Icon, Settings01IconHandle, Settings01IconProps

### Community 133 - "terminal-icon.tsx"
Cohesion: 0.50
Nodes (3): TerminalIcon, TerminalIconHandle, TerminalIconProps

### Community 134 - "alert-0-2-icon.tsx"
Cohesion: 0.50
Nodes (3): Alert02Icon, Alert02IconHandle, Alert02IconProps

### Community 135 - "trophy-icon.tsx"
Cohesion: 0.50
Nodes (3): TrophyIcon, TrophyIconHandle, TrophyIconProps

### Community 136 - "check-icon.tsx"
Cohesion: 0.50
Nodes (3): CheckIcon, CheckIconHandle, CheckIconProps

### Community 137 - "user-group-icon.tsx"
Cohesion: 0.50
Nodes (3): UserGroupIcon, UserGroupIconHandle, UserGroupIconProps

### Community 138 - "spotlight-bar.tsx"
Cohesion: 0.50
Nodes (3): SpotlightBar, SpotlightBarProps, SpotlightSuggestion

### Community 139 - "user-icon.tsx"
Cohesion: 0.50
Nodes (3): UserIcon, UserIconHandle, UserIconProps

### Community 141 - "home-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Home01Icon, Home01IconHandle, Home01IconProps

### Community 142 - "lock-keyhole-icon.tsx"
Cohesion: 0.50
Nodes (3): LockKeyholeIcon, LockKeyholeIconHandle, LockKeyholeIconProps

### Community 143 - "HousesShowcase.tsx"
Cohesion: 0.36
Nodes (7): DEPARTMENT_PILLARS, DepartmentPillars(), HallOfFamePayload, HouseStandingEntry, renderHouseIcon(), HousesShowcase(), HousesShowcaseProps

### Community 144 - "houseStandings.ts"
Cohesion: 0.29
Nodes (7): ALL_HOUSES, calculateFairHouseStandings(), FairHouseStanding, FairHouseStandingsResult, getFairHouseStandings(), HOUSE_DISPLAY_NAME, RawHouseRosterStat

### Community 145 - "user.ts"
Cohesion: 0.17
Nodes (11): LoginPayload, LoginPayloadSchema, PasswordSchema, Role, RoleEnum, SignupPayload, SignupPayloadSchema, UpdateProfilePayload (+3 more)

### Community 146 - "layers-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Layers01Icon, Layers01IconHandle, Layers01IconProps

### Community 147 - "security-lock-icon.tsx"
Cohesion: 0.50
Nodes (3): SecurityLockIcon, SecurityLockIconHandle, SecurityLockIconProps

### Community 148 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, dev, dev:worker, job:anchor, job:sync, start, start:worker (+3 more)

### Community 149 - "sliders-horizontal-icon.tsx"
Cohesion: 0.50
Nodes (3): SlidersHorizontalIcon, SlidersHorizontalIconHandle, SlidersHorizontalIconProps

### Community 150 - "sparkles-icon.tsx"
Cohesion: 0.50
Nodes (3): SparklesIcon, SparklesIconHandle, SparklesIconProps

### Community 153 - "FoldText.tsx"
Cohesion: 0.38
Nodes (6): clamp(), FoldText(), FoldTextProps, HINGE_CONFIG, HingeType, renderWhitespace()

### Community 156 - "LenisCascadeDeck.tsx"
Cohesion: 0.47
Nodes (5): CASCADE_CARDS, CascadeCardSpec, easeOutCubic(), LenisCascadeDeck(), renderCascadeIcon()

### Community 157 - "mailer.ts"
Cohesion: 0.67
Nodes (3): nodemailer, getTransporter(), sendEmail()

## Knowledge Gaps
- **924 isolated node(s):** `config`, `name`, `version`, `description`, `main` (+919 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1156 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `arrow-up-right-0-1-icon.tsx`, `qr-code-scan-icon.tsx`, `eye-off-icon.tsx`, `settings-0-1-icon.tsx`, `client/package.json`, `alert-0-2-icon.tsx`, `terminal-icon.tsx`, `check-icon.tsx`, `trophy-icon.tsx`, `user-group-icon.tsx`, `user-icon.tsx`, `spotlight-bar.tsx`, `home-0-1-icon.tsx`, `lock-keyhole-icon.tsx`, `HousesShowcase.tsx`, `OpportunityBoard.tsx`, `IsometricNotaryPipeline.tsx`, `layers-0-1-icon.tsx`, `security-lock-icon.tsx`, `sliders-horizontal-icon.tsx`, `ModernLanding.tsx`, `sparkles-icon.tsx`, `FoldText.tsx`, `lucide-react`, `LenisCascadeDeck.tsx`, `AdminDashboard.tsx`, `useAuth`, `sticky-note-polaroid-frame.tsx`, `src/participationImport.ts`, `ProfilePortfolio.tsx`, `LogoLoop.tsx`, `AuthContext.tsx`, `Verify.tsx`, `opensourceui/index.ts`, `annotated-text.tsx`, `SwapyFeatures.tsx`, `Complaints.tsx`, `useLandingLenis.ts`, `api.ts`, `AccountLinker.tsx`, `thermal-receipt.tsx`, `select.tsx`, `card.tsx`, `HeroLeaderboardMockup.tsx`, `ScrollVelocity.tsx`, `terminal-log-card.tsx`, `segmented-toggle-button.tsx`, `progress-ring-card.tsx`, `stacked-cards-effect.tsx`, `SpaceParticles.tsx`, `CryptidLogo.tsx`, `arrow-right-0-2-icon.tsx`, `huge/index.ts`, `award-0-1-icon.tsx`, `badge-check-icon.tsx`, `bell-ring-icon.tsx`, `file-check-icon.tsx`, `compass-0-1-icon.tsx`, `cryptid-loader.tsx`, `fire-icon.tsx`, `alert.tsx`, `id-verified-icon.tsx`, `github-icon.tsx`?**
  _High betweenness centrality (0.187) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `lucide-react` to `client/package.json`, `spotlight-bar.tsx`, `HousesShowcase.tsx`, `OpportunityBoard.tsx`, `ModernLanding.tsx`, `AdminDashboard.tsx`, `useAuth`, `react`, `src/participationImport.ts`, `ProfilePortfolio.tsx`, `AuthContext.tsx`, `Verify.tsx`, `opensourceui/index.ts`, `Complaints.tsx`, `api.ts`, `AccountLinker.tsx`, `thermal-receipt.tsx`, `select.tsx`, `HeroLeaderboardMockup.tsx`, `terminal-log-card.tsx`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Why does `express` connect `app.ts` to `server/package.json`, `googleSheetsSync.ts`, `routes/auth.ts`, `redis.ts`, `db.ts`, `integrations.ts`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `config`, `name`, `version` to the rest of the system?**
  _924 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `server/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Should `shared/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._