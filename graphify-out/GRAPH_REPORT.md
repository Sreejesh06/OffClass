# Graph Report - Cryptid  (2026-12-19)

## Corpus Check
- 381 files · ~852,119 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: (none) 6, .css 6, .example 3)

## Summary
- 2348 nodes · 4185 edges · 151 communities (123 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 45 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `800aff77`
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
- useAuth
- Cryptid — Project Context
- IsometricNotaryPipeline.tsx
- cc9e7343dc0eae1a2cf810ba2962241392502074.md
- React + TypeScript + Vite
- rules/graphify.md
- workflows/graphify.md
- AdminIamTab.tsx
- backup.sh
- init-db.sh
- redis.ts
- ProfilePortfolio.tsx
- components.json
- dependencies
- integrations.ts
- AdminDashboard.tsx
- ManagePerkModal.tsx
- App.tsx
- seedRubric.ts
- googleSheetsSync.ts
- routes/iam.ts
- B. OWASP Top 10 Verification
- src/participationImport.ts
- test-heatmap.cjs
- react
- 2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math)
- FooterMiniGame.tsx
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
- complaints.ts
- TypedListener
- CryptidRegistry.ts
- devDependencies
- Verify.tsx
- Ownable.ts
- factories/@openzeppelin/contracts/index.ts
- Review Focus
- shared/src/index.ts
- Cryptid — Final Codebase Audit (V4)
- compilerOptions
- opensourceui/index.ts
- routes/auth.ts
- annotated-text.tsx
- SwapyFeatures.tsx
- seedDepartmentStudents.ts
- ExperienceDurationPicker.tsx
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
- users.ts
- compilerOptions
- houses.ts
- lucide-react
- HousesShowcase.tsx
- ScrollVelocity.tsx
- terminal-log-card.tsx
- segmented-toggle-button.tsx
- progress-ring-card.tsx
- stacked-cards-effect.tsx
- SpaceParticles.tsx
- Complaints.tsx
- googleSheetsSync.test.ts
- huge/index.ts
- award-0-1-icon.tsx
- SkillsToolsCombobox.tsx
- bell-ring-icon.tsx
- OpportunityCompose.tsx
- chart-line-icon.tsx
- cryptid-loader.tsx
- shield-check-icon.tsx
- fire-icon.tsx
- admin.ts
- vite.config.ts
- id-verified-icon.tsx
- qr-code-scan-icon.tsx
- docker-entrypoint.sh
- eye-off-icon.tsx
- settings-0-1-icon.tsx
- terminal-icon.tsx
- alert-0-2-icon.tsx
- user-group-icon.tsx
- HeroLeaderboardMockup.tsx
- user-icon.tsx
- CryptidLogo.tsx
- badge-check-icon.tsx
- HallOfFame.tsx
- houseStandings.ts
- file-check-icon.tsx
- layers-0-1-icon.tsx
- scripts
- github-icon.tsx
- home-0-1-icon.tsx
- lock-keyhole-icon.tsx
- sparkles-icon.tsx
- jobs.exit.test.ts
- spotlight-bar.tsx

## God Nodes (most connected - your core abstractions)
1. `react` - 120 edges
2. `TypedDeferredTopicFilter` - 53 edges
3. `TypedListener` - 53 edges
4. `lucide-react` - 52 edges
5. `prisma` - 45 edges
6. `api` - 37 edges
7. `@tanstack/react-query` - 33 edges
8. `useAuth()` - 33 edges
9. `TypedContractMethod` - 31 edges
10. `react-router-dom` - 29 edges

## Surprising Connections (you probably didn't know these)
- `AuthContextType` --references--> `Permission`  [EXTRACTED]
  client/src/contexts/AuthContext.tsx → shared/src/iam.ts
- `IamDirectoryUser` --references--> `Permission`  [EXTRACTED]
  client/src/components/AdminIamTab.tsx → shared/src/iam.ts
- `IamDirectoryUser` --references--> `Role`  [EXTRACTED]
  client/src/components/AdminIamTab.tsx → shared/src/schemas/user.ts
- `RolePolicyRecord` --references--> `Permission`  [EXTRACTED]
  client/src/components/AdminIamTab.tsx → shared/src/iam.ts
- `IamPoliciesResponse` --references--> `Permission`  [EXTRACTED]
  client/src/components/AdminIamTab.tsx → shared/src/iam.ts

## Import Cycles
- None detected.

## Communities (151 total, 17 thin omitted)

### Community 0 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations, jsx, lib (+14 more)

### Community 1 - "server/package.json"
Cohesion: 0.05
Nodes (35): bcrypt, ioredis, pino, pino-pretty, prisma, tsup, tsx, @types/bcrypt (+27 more)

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
Nodes (26): axios, ethers, @playwright/test, shared, @types/node, typescript, name, private (+18 more)

### Community 6 - "package.json"
Cohesion: 0.05
Nodes (36): puppeteer, author, dependencies, puppeteer, description, keywords, license, main (+28 more)

### Community 7 - "syncWorker.ts"
Cohesion: 0.08
Nodes (38): bullmq, CodeforcesRaw, fetchCodeforces(), parseCodeforces(), countDifficultyBucket(), fetchGfg(), GfgRaw, normalizeInstituteRank() (+30 more)

### Community 8 - "app.ts"
Cohesion: 0.07
Nodes (35): cookie-parser, cors, express, helmet, pino-http, allowedOrigins, ANONYMOUS_AIRGAP_PATHS, apiLimiter (+27 more)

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

### Community 15 - "useAuth"
Cohesion: 0.11
Nodes (21): OpportunityBoard, IamDirectoryUser, ComposeOpportunityCard(), HOUSES, OPPORTUNITY_TYPES, InterestedStudent, InterestedStudentsModal(), NotificationBell() (+13 more)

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

### Community 22 - "AdminIamTab.tsx"
Cohesion: 0.08
Nodes (27): AdminIamTab(), ALL_HOUSES, ALL_ROLES, AUDIT_ACTION_LABELS, AUDIT_TARGET_OPTIONS, AuditLogItem, extractApiError(), formatAuditAction() (+19 more)

### Community 27 - "redis.ts"
Cohesion: 0.16
Nodes (16): main(), prisma, awardPoints(), getHouseKey(), getOverallKey(), getTopUsers(), getUserRank(), LeaderboardUserRow (+8 more)

### Community 28 - "ProfilePortfolio.tsx"
Cohesion: 0.07
Nodes (44): AchievementCategory, AchievementModal(), AchievementModalProps, CATEGORY_OPTIONS, FieldErrors, STANDING_PRESETS, toLocalISODate(), ALLOWED_AVATAR_TYPES (+36 more)

### Community 29 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 30 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, axios, @base-ui/react, class-variance-authority, cn, ethers, @fontsource-variable/geist, framer-motion (+14 more)

### Community 31 - "integrations.ts"
Cohesion: 0.09
Nodes (37): @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, file-type, anchorPending(), SBT_IDS, ACHIEVEMENT_ANCHOR_ABI, anchorCertificateHash(), blockchainEnabled() (+29 more)

### Community 32 - "AdminDashboard.tsx"
Cohesion: 0.06
Nodes (38): AdminDashboard, AdminDisciplineTab(), DisciplineRecord, formatShortDate(), HOUSE_FILTERS, LogPenaltyModalProps, SearchStudentResult, SEVERITY_PRESETS (+30 more)

### Community 33 - "ManagePerkModal.tsx"
Cohesion: 0.05
Nodes (17): COST_PRESETS, EditablePerk, ManagePerkModalProps, Alert(), alertVariants, Badge(), badgeVariants, Button() (+9 more)

### Community 34 - "App.tsx"
Cohesion: 0.06
Nodes (25): App(), ForgotPassword, Houses, ProfilePortfolio, queryClient, Redeem, ResetPassword, Signup (+17 more)

### Community 36 - "googleSheetsSync.ts"
Cohesion: 0.16
Nodes (18): SUPPORTED, syncAll(), base64UrlEncode(), describeRow(), fetchGoogleSheetCsv(), getOptionalGoogleBearerToken(), pollLinkedSheetsIfDue(), resolveSheetRowPoints() (+10 more)

### Community 37 - "routes/iam.ts"
Cohesion: 0.09
Nodes (37): IamUserOverride, CachedEntry, getRolePolicies(), hasPermission(), invalidateIamPolicyCache(), invalidateIamUserCache(), ResolvedUserAccess, resolveUserAccess() (+29 more)

### Community 38 - "B. OWASP Top 10 Verification"
Cohesion: 0.10
Nodes (19): 10. Server-Side Request Forgery (SSRF), 1. Broken Access Control, 2. Cryptographic Failures, 3. Injection, 4. Insecure Design, 5. Security Misconfiguration, 6. Vulnerable and Outdated Components, 7. Identification and Authentication Failures (+11 more)

### Community 39 - "src/participationImport.ts"
Cohesion: 0.09
Nodes (34): AdminImportTab(), AdminImportTabProps, buildAppsScriptSnippet(), FIELDS, LinkedSheetRecord, OPTIONAL_FIELDS, PreviewRow, REQUIRED_FIELDS (+26 more)

### Community 40 - "test-heatmap.cjs"
Cohesion: 0.25
Nodes (7): map, monthLabels, months, result, startDate, today, weeks

### Community 41 - "react"
Cohesion: 0.18
Nodes (11): Home, AestheticBackground(), AestheticBackgroundProps, readReducedMotion(), Layout(), FAQ_ITEMS, ModernLanding(), isRouteActive() (+3 more)

### Community 42 - "2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math)"
Cohesion: 0.10
Nodes (20): 1. Final Architecture Decision: Which Vendors & Services We Rely On, 2.1 Compute & RAM Breakdown (Why `2 vCPU / 4 GB RAM` Is the Launch Sweet Spot), 2.2 Storage Requirements (Block SSD vs. Object Storage), 2.3 Network, Bandwidth & Security Requirements, 2.4 Six Repo-Verified "Gotchas" You Must Know Before Going Live, 2.5 Scaling Roadmap (500 → 10,000 Students Without Code Changes), 2. Exact Infrastructure Requirements (Compute, RAM, Storage & Network Math), 3.1 Why Pure Cloudflare Workers Fails for Cryptid's Backend (+12 more)

### Community 43 - "FooterMiniGame.tsx"
Cohesion: 0.08
Nodes (34): EXTERNAL_LINKS, Footer(), Ball, BonusCapsule, Brick, buildBrickWall(), CAPSULE_STYLES, COMBO_FREQS (+26 more)

### Community 50 - "LogoLoop.tsx"
Cohesion: 0.15
Nodes (11): StickyNotePolaroidFrame, StickyNotePolaroidFrameProps, toCssSize(), ANIMATION_CONFIG, LogoItem, LogoLoop, LogoLoopProps, toCssLength() (+3 more)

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
Nodes (21): Leaderboard, House, normalizeHouse(), ThemeContext, ThemeContextType, ThemeProvider(), useTheme(), AuthContext (+13 more)

### Community 66 - "complaints.ts"
Cohesion: 0.14
Nodes (12): express-rate-limit, generateChallenge(), getChallengeDifficulty(), IMPORTANT: Use POW_TEST_MODE=true to lower difficulty, NOT MOCK_MINIO., verifyChallenge(), RedisRateLimitStore, withTimeout(), AttachmentImageSchema (+4 more)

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

### Community 74 - "shared/src/index.ts"
Cohesion: 0.10
Nodes (21): HouseFilterSchema, OpportunityTypeFilterSchema, router, CreateOpportunityPayload, CreateOpportunitySchema, OpportunityTypeEnum, ToggleBookmarkPayload, ToggleBookmarkSchema (+13 more)

### Community 75 - "Cryptid — Final Codebase Audit (V4)"
Cohesion: 0.22
Nodes (8): 1. Backend Data & Stability, 2. Authentication & Auth UI, 3. Blockchain Anchoring, 🏗 Architecture Summary, 🛠 Bugs & Gaps Remediated in Final Sprint, Cryptid — Final Codebase Audit (V4), 🚫 Things Explicitly Omitted to Avoid Over-Engineering, 🛡 Things We Audited That Are Perfectly Fine

### Community 76 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, esModuleInterop, module, outDir, strict, target, files, include

### Community 77 - "opensourceui/index.ts"
Cohesion: 0.18
Nodes (18): CryptidStrobeSpinner(), HoldToConfirmButton, HoldToConfirmButtonProps, DEFAULT_RIBBON_ITEMS, DotGridPattern, DotMatrixBackground, GraphPaperBackground, GraphPaperPattern (+10 more)

### Community 78 - "routes/auth.ts"
Cohesion: 0.13
Nodes (17): nodemailer, otplib, qrcode, logAction(), clearAuthCookies(), generateRefreshToken(), hashToken(), setAuthCookies() (+9 more)

### Community 79 - "annotated-text.tsx"
Cohesion: 0.14
Nodes (6): AnnotatedText, AnnotatedTextProps, ANNOTATION_STYLES, AnnotationVariant, DecorationSvgProps, isCssColorValue()

### Community 80 - "SwapyFeatures.tsx"
Cohesion: 0.09
Nodes (17): BENTO_ITEMS, BentoItem, PLATFORM_SPECS, PlatformTelemetrySpec, SixPlatformsCard, SWAPY_CONFIG, SwapyBentoGrid, SyncPlatformId (+9 more)

### Community 81 - "seedDepartmentStudents.ts"
Cohesion: 0.22
Nodes (9): __dirname, __filename, generateStudentPassword(), main(), prisma, SPECIALS, StudentRoster, STUDENTS_ROSTER (+1 more)

### Community 82 - "ExperienceDurationPicker.tsx"
Cohesion: 0.24
Nodes (11): computeHumanSpan(), DurationState, ExperienceDurationPicker(), ExperienceDurationPickerProps, formatDuration(), MONTH_LOOKUP, MONTHS, parseDuration() (+3 more)

### Community 83 - "useLandingLenis.ts"
Cohesion: 0.11
Nodes (33): ClipPortalCallout(), NOTARY_GUARANTEES, CASCADE_CARDS, CascadeCardSpec, easeOutCubic(), LenisCascadeDeck(), renderCascadeIcon(), LineMaskReveal() (+25 more)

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
Cohesion: 0.08
Nodes (27): SpotlightCompose, AdminRubricTab(), CATEGORY_LABELS, formatCategoryTitle(), RubricEditDraft, RubricItem, BadgeWallet(), BadgeWalletProps (+19 more)

### Community 90 - "AccountLinker.tsx"
Cohesion: 0.21
Nodes (12): AccountLinker(), AccountLinkerProps, extractApiError(), fetchSyncStatus(), getPlatformIcon(), normalizePlatformHandle(), PLATFORM_META, PlatformLink (+4 more)

### Community 99 - "thermal-receipt.tsx"
Cohesion: 0.18
Nodes (9): CopyButton, CopyButtonProps, ROW_TONE_CLASSES, ThermalReceipt, ThermalReceiptCard, ThermalReceiptCardProps, ThermalReceiptItem, ThermalReceiptProps (+1 more)

### Community 100 - "Azure Production Deployment Plan for Cryptid"
Cohesion: 0.18
Nodes (10): 1. Executive Summary, 2. Resource Specifications & Line-Item Budget, 3. Azure Infrastructure Setup (Step-by-Step), 4. Host Preparation on the Azure VM, 5. Deploying the Application, 6. Zero-Cost Off-Site Backups to Azure Blob Storage, 7. Cost-Optimization Levers (How to Save an Extra 30–50%), Azure Production Deployment Plan for Cryptid (+2 more)

### Community 101 - "Importing hackathon/CTF participation sheets into the approval queue"
Cohesion: 0.22
Nodes (8): Anti-goals, Approaches considered, Design, Goals, Importing hackathon/CTF participation sheets into the approval queue, Non-goals, What the real sheets look like (checked 2026-12-18), Why

### Community 102 - "users.ts"
Cohesion: 0.14
Nodes (15): CachedConfig, DEFAULT_CATEGORY_WEIGHTS, getEnvDefaultDomains(), getSystemConfig(), invalidateSystemConfigCache(), isEmailDomainAllowed(), LiveSystemConfig, normalizeCategoryWeights() (+7 more)

### Community 103 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, isolatedModules, module, noEmit, noUncheckedIndexedAccess, skipLibCheck, strict, target (+2 more)

### Community 104 - "houses.ts"
Cohesion: 0.15
Nodes (14): BLUE_HOUSE, getHousePalette(), GREEN_HOUSE, HOUSE_IDS, HOUSE_LIST, HOUSE_PALETTE, HouseId, HouseKey (+6 more)

### Community 105 - "lucide-react"
Cohesion: 0.13
Nodes (11): Login, Transaction, TransactionHistory(), TransactionHistoryProps, NAV_ITEMS, ApiErrorShape, HOUSE_ITEMS, LocationStateShape (+3 more)

### Community 106 - "HousesShowcase.tsx"
Cohesion: 0.36
Nodes (7): DEPARTMENT_PILLARS, DepartmentPillars(), HallOfFamePayload, HouseStandingEntry, renderHouseIcon(), HousesShowcase(), HousesShowcaseProps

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

### Community 113 - "Complaints.tsx"
Cohesion: 0.28
Nodes (8): Complaints, ApiErrorShape, CATEGORY_OPTIONS, CategoryOption, Complaints(), computeAntiSpamProof(), getStatusBadgeStyle(), LookupComplaintResponse

### Community 114 - "googleSheetsSync.test.ts"
Cohesion: 0.33
Nodes (4): resetSheetPollCooldownForTests(), SAMPLE_SHEET_CSV, UPDATED_SHEET_CSV, parseGoogleSheetUrl()

### Community 115 - "huge/index.ts"
Cohesion: 0.09
Nodes (30): Add01Icon, Add01IconHandle, Add01IconProps, ArrowRight02Icon, ArrowRight02IconHandle, ArrowRight02IconProps, ArrowUpRight01Icon, ArrowUpRight01IconHandle (+22 more)

### Community 116 - "award-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Award01Icon, Award01IconHandle, Award01IconProps

### Community 117 - "SkillsToolsCombobox.tsx"
Cohesion: 0.24
Nodes (10): BASE_CATALOG, CANONICAL_MAP, canonicalizeSkill(), CatalogGroup, FlatOption, getHouseRecommendedTools(), HOUSE_CORE_EXPANSIONS, HOUSE_EXTRA_RECOMMENDED (+2 more)

### Community 118 - "bell-ring-icon.tsx"
Cohesion: 0.50
Nodes (3): BellRingIcon, BellRingIconHandle, BellRingIconProps

### Community 119 - "OpportunityCompose.tsx"
Cohesion: 0.33
Nodes (9): OpportunityCompose, addDaysYmd(), addMonthsYmd(), ALL_HOUSES, FieldErrors, formatDeadlinePreview(), OPPORTUNITY_TYPES, OpportunityCompose() (+1 more)

### Community 120 - "chart-line-icon.tsx"
Cohesion: 0.50
Nodes (3): ChartLineIcon, ChartLineIconHandle, ChartLineIconProps

### Community 121 - "cryptid-loader.tsx"
Cohesion: 0.25
Nodes (7): CIPHER_PRISM_BARS, CryptidCipherLoader(), CryptidCipherLoaderProps, CryptidStrobeSpinnerProps, DEFAULT_CIPHER_PHRASES, LOADER_SIZES, STROBE_MICRO_BARS

### Community 122 - "shield-check-icon.tsx"
Cohesion: 0.50
Nodes (3): ShieldCheckIcon, ShieldCheckIconHandle, ShieldCheckIconProps

### Community 123 - "fire-icon.tsx"
Cohesion: 0.50
Nodes (3): FireIcon, FireIconHandle, FireIconProps

### Community 124 - "admin.ts"
Cohesion: 0.22
Nodes (12): entryWhere(), getParticipation(), getStudentEntries(), ParticipationFilter, ParticipationReport, describe(), importKeyFor(), normEvent() (+4 more)

### Community 125 - "vite.config.ts"
Cohesion: 0.50
Nodes (3): @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 126 - "id-verified-icon.tsx"
Cohesion: 0.50
Nodes (3): IdVerifiedIcon, IdVerifiedIconHandle, IdVerifiedIconProps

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

### Community 137 - "user-group-icon.tsx"
Cohesion: 0.50
Nodes (3): UserGroupIcon, UserGroupIconHandle, UserGroupIconProps

### Community 138 - "HeroLeaderboardMockup.tsx"
Cohesion: 0.22
Nodes (9): DOSSIER_SPECIMEN_DECK, getAvatarUrl(), HeroLeaderboardMockup(), HOUSE_FILTER_OPTIONS, HouseTab, LeaderboardEntry, PREVIEW_MODE_OPTIONS, PreviewMode (+1 more)

### Community 139 - "user-icon.tsx"
Cohesion: 0.50
Nodes (3): UserIcon, UserIconHandle, UserIconProps

### Community 141 - "CryptidLogo.tsx"
Cohesion: 0.50
Nodes (3): CryptidLogo, CryptidLogoProps, SIZE_MAP

### Community 142 - "badge-check-icon.tsx"
Cohesion: 0.50
Nodes (3): BadgeCheckIcon, BadgeCheckIconHandle, BadgeCheckIconProps

### Community 143 - "HallOfFame.tsx"
Cohesion: 0.29
Nodes (7): HallOfFame, formatSpotlightDate(), HallOfFame(), SpotlightAuthor, SpotlightItem, SpotlightLink, TaggedStudent

### Community 144 - "houseStandings.ts"
Cohesion: 0.29
Nodes (7): ALL_HOUSES, calculateFairHouseStandings(), FairHouseStanding, FairHouseStandingsResult, getFairHouseStandings(), HOUSE_DISPLAY_NAME, RawHouseRosterStat

### Community 145 - "file-check-icon.tsx"
Cohesion: 0.50
Nodes (3): FileCheckIcon, FileCheckIconHandle, FileCheckIconProps

### Community 146 - "layers-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Layers01Icon, Layers01IconHandle, Layers01IconProps

### Community 148 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, dev, dev:worker, job:anchor, job:sync, start, start:worker (+3 more)

### Community 150 - "github-icon.tsx"
Cohesion: 0.50
Nodes (3): GithubIcon, GithubIconHandle, GithubIconProps

### Community 151 - "home-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Home01Icon, Home01IconHandle, Home01IconProps

### Community 152 - "lock-keyhole-icon.tsx"
Cohesion: 0.50
Nodes (3): LockKeyholeIcon, LockKeyholeIconHandle, LockKeyholeIconProps

### Community 153 - "sparkles-icon.tsx"
Cohesion: 0.50
Nodes (3): SparklesIcon, SparklesIconHandle, SparklesIconProps

### Community 156 - "spotlight-bar.tsx"
Cohesion: 0.50
Nodes (3): SpotlightBar, SpotlightBarProps, SpotlightSuggestion

## Knowledge Gaps
- **1006 isolated node(s):** `config`, `name`, `version`, `description`, `main` (+1001 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1243 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `qr-code-scan-icon.tsx`, `eye-off-icon.tsx`, `settings-0-1-icon.tsx`, `client/package.json`, `alert-0-2-icon.tsx`, `terminal-icon.tsx`, `user-group-icon.tsx`, `HeroLeaderboardMockup.tsx`, `user-icon.tsx`, `CryptidLogo.tsx`, `badge-check-icon.tsx`, `useAuth`, `HallOfFame.tsx`, `file-check-icon.tsx`, `layers-0-1-icon.tsx`, `IsometricNotaryPipeline.tsx`, `AdminIamTab.tsx`, `github-icon.tsx`, `home-0-1-icon.tsx`, `lock-keyhole-icon.tsx`, `sparkles-icon.tsx`, `ProfilePortfolio.tsx`, `spotlight-bar.tsx`, `AdminDashboard.tsx`, `ManagePerkModal.tsx`, `App.tsx`, `src/participationImport.ts`, `FooterMiniGame.tsx`, `LogoLoop.tsx`, `AuthContext.tsx`, `Verify.tsx`, `opensourceui/index.ts`, `annotated-text.tsx`, `SwapyFeatures.tsx`, `ExperienceDurationPicker.tsx`, `useLandingLenis.ts`, `api.ts`, `AccountLinker.tsx`, `thermal-receipt.tsx`, `lucide-react`, `HousesShowcase.tsx`, `ScrollVelocity.tsx`, `terminal-log-card.tsx`, `segmented-toggle-button.tsx`, `progress-ring-card.tsx`, `stacked-cards-effect.tsx`, `SpaceParticles.tsx`, `Complaints.tsx`, `huge/index.ts`, `award-0-1-icon.tsx`, `SkillsToolsCombobox.tsx`, `bell-ring-icon.tsx`, `OpportunityCompose.tsx`, `chart-line-icon.tsx`, `cryptid-loader.tsx`, `shield-check-icon.tsx`, `fire-icon.tsx`, `id-verified-icon.tsx`?**
  _High betweenness centrality (0.211) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `lucide-react` to `client/package.json`, `HeroLeaderboardMockup.tsx`, `useAuth`, `HallOfFame.tsx`, `AdminIamTab.tsx`, `spotlight-bar.tsx`, `ProfilePortfolio.tsx`, `AdminDashboard.tsx`, `ManagePerkModal.tsx`, `App.tsx`, `src/participationImport.ts`, `react`, `FooterMiniGame.tsx`, `AuthContext.tsx`, `Verify.tsx`, `opensourceui/index.ts`, `ExperienceDurationPicker.tsx`, `api.ts`, `AccountLinker.tsx`, `thermal-receipt.tsx`, `HousesShowcase.tsx`, `terminal-log-card.tsx`, `Complaints.tsx`, `SkillsToolsCombobox.tsx`, `OpportunityCompose.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `express` connect `app.ts` to `server/package.json`, `complaints.ts`, `routes/iam.ts`, `users.ts`, `shared/src/index.ts`, `routes/auth.ts`, `redis.ts`, `admin.ts`, `integrations.ts`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `config`, `name`, `version` to the rest of the system?**
  _1006 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `server/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `shared/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._