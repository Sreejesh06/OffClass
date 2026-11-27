# Graph Report - Cryptid  (2026-11-27)

## Corpus Check
- 326 files · ~732,066 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 19 file(s) not represented in the graph (top: .css 6, (none) 5, .example 3)

## Summary
- 1814 nodes · 3122 edges · 143 communities (114 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 37 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `56fcf0a6`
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
- server/src/index.ts
- .oxlintrc.json
- dependencies
- devDependencies
- e2e/package.json
- typechain-types/index.ts
- client/tsconfig.json
- useAuth
- Cryptid — Project Context
- iso-math.ts
- cc9e7343dc0eae1a2cf810ba2962241392502074.md
- React + TypeScript + Vite
- rules/graphify.md
- workflows/graphify.md
- factories/@openzeppelin/contracts/index.ts
- backup.sh
- init-db.sh
- alert.tsx
- ProfilePortfolio.tsx
- components.json
- dependencies
- integrations.ts
- AdminDashboard.tsx
- swapy-draggable-card.tsx
- react
- seedRubric.ts
- sticky-note-polaroid-frame.tsx
- user.ts
- B. OWASP Top 10 Verification
- Strings
- test-heatmap.cjs
- api.ts
- ActivityHeatmap.tsx
- routes/auth.ts
- query.cjs
- seed-opportunities.ts
- test-bookmark.ts
- update-admin-avatar.ts
- server/seed.ts
- test-heatmap.js
- LogoLoop.tsx
- factories/index.ts
- ERC1155.ts
- IERC1155.ts
- IERC165
- restore.sh
- blockchain/package.json
- IERC1155MetadataURI.ts
- common.ts
- Cryptid — Cloud Deployment & Institutional Funding Proposal
- TypedDeferredTopicFilter
- db.ts
- admin.ts
- ERC165
- 3. Deployment Steps
- Leaderboard.tsx
- complaints.ts
- TypedListener
- TypedContractEvent
- devDependencies
- CryptidRegistry__factory.ts
- Ownable__factory.ts
- huge/index.ts
- TypedContractMethod
- SafeCast__factory.ts
- Cryptid — Final Codebase Audit (V4)
- compilerOptions
- opensourceui/index.ts
- NonPayableOverrides
- annotated-text.tsx
- SwapyFeatures.tsx
- seedDepartmentStudents.ts
- Complaints.tsx
- Footer.tsx
- HardhatEthersHelpers
- scripts
- Cryptid Smart Contracts
- Cryptid — Pending Tasks & Roadmap
- HeroLeaderboardMockup.tsx
- vite.config.ts
- AccountLinker.tsx
- deploy-check.sh
- thermal-receipt.tsx
- Azure Production Deployment Plan for Cryptid
- ModernLanding.tsx
- HousesShowcase.tsx
- HallOfFame.tsx
- FoldText.tsx
- ScrollVelocity.tsx
- terminal-log-card.tsx
- segmented-toggle-button.tsx
- progress-ring-card.tsx
- stacked-cards-effect.tsx
- SpaceParticles.tsx
- alert-0-2-icon.tsx
- arrow-right-0-2-icon.tsx
- arrow-up-right-0-1-icon.tsx
- award-0-1-icon.tsx
- badge-check-icon.tsx
- bell-ring-icon.tsx
- check-icon.tsx
- compass-0-1-icon.tsx
- eye-off-icon.tsx
- file-check-icon.tsx
- fire-icon.tsx
- github-icon.tsx
- home-0-1-icon.tsx
- id-verified-icon.tsx
- layers-0-1-icon.tsx
- lock-keyhole-icon.tsx
- qr-code-scan-icon.tsx
- security-lock-icon.tsx
- settings-0-1-icon.tsx
- sliders-horizontal-icon.tsx
- sparkles-icon.tsx
- terminal-icon.tsx
- trophy-icon.tsx
- user-group-icon.tsx
- user-icon.tsx
- spotlight-bar.tsx
- TransactionHistory.tsx
- contributors.ts
- scripts

## God Nodes (most connected - your core abstractions)
1. `react` - 106 edges
2. `TypedDeferredTopicFilter` - 53 edges
3. `TypedListener` - 53 edges
4. `lucide-react` - 43 edges
5. `api` - 32 edges
6. `TypedContractMethod` - 31 edges
7. `useAuth()` - 31 edges
8. `@tanstack/react-query` - 28 edges
9. `TypedEventLog` - 27 edges
10. `react-router-dom` - 26 edges

## Surprising Connections (you probably didn't know these)
- `InterestedStudent` --references--> `House`  [EXTRACTED]
  client/src/components/InterestedStudentsModal.tsx → shared/src/schemas/user.ts
- `OpportunityCardProps` --references--> `OpportunityType`  [EXTRACTED]
  client/src/components/OpportunityCard.tsx → shared/src/schemas/opportunity.ts
- `OpportunityCardProps` --references--> `House`  [EXTRACTED]
  client/src/components/OpportunityCard.tsx → shared/src/schemas/user.ts
- `Login()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/pages/Login.tsx → client/src/contexts/AuthContext.tsx
- `SpotlightCompose()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/pages/SpotlightCompose.tsx → client/src/contexts/AuthContext.tsx

## Import Cycles
- None detected.

## Communities (143 total, 17 thin omitted)

### Community 0 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations, jsx, lib (+14 more)

### Community 1 - "server/package.json"
Cohesion: 0.06
Nodes (33): ioredis, pino, pino-pretty, prisma, tsup, tsx, @types/bcrypt, @types/cookie-parser (+25 more)

### Community 2 - "shared/package.json"
Cohesion: 0.11
Nodes (18): author, dependencies, zod, description, devDependencies, typescript, typescript, zod (+10 more)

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
Cohesion: 0.07
Nodes (27): puppeteer, author, dependencies, puppeteer, description, keywords, license, main (+19 more)

### Community 7 - "syncWorker.ts"
Cohesion: 0.07
Nodes (31): bullmq, CodeforcesRaw, fetchCodeforces(), parseCodeforces(), fetchGfg(), GfgRaw, parseGfg(), fetchGithub() (+23 more)

### Community 8 - "server/src/index.ts"
Cohesion: 0.12
Nodes (18): cookie-parser, cors, helmet, pino-http, apiLimiter, Express, Request, requireAuth() (+10 more)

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

### Community 13 - "typechain-types/index.ts"
Cohesion: 0.13
Nodes (5): _abi, IERC1155Receiver__factory, factories, IERC1155Receiver, IERC1155ReceiverInterface

### Community 15 - "useAuth"
Cohesion: 0.10
Nodes (29): OpportunityBoard, AchievementModal(), ComposeOpportunityCard(), HOUSES, OPPORTUNITY_TYPES, HOUSE_BADGES, InterestedStudent, InterestedStudentsModal() (+21 more)

### Community 16 - "Cryptid — Project Context"
Cohesion: 0.15
Nodes (12): 1. What this is, 2. Who uses it, and what they actually do here, 3. Features, explained plainly, 4. Security — sensible for a college project, not enterprise paranoia, 5. What this project is *not* trying to be, 6. Key Architectural Decisions (ADR), 7. Rough build order, Admins (a couple of trusted students/faculty) (+4 more)

### Community 17 - "iso-math.ts"
Cohesion: 0.13
Nodes (42): COS_30, cx(), formatShortDigest(), handleNodeKeyDown(), ISO_STUDIO_STYLES, isoBoxFaces(), IsoBoxGeometry, isoGridPaths() (+34 more)

### Community 18 - "cc9e7343dc0eae1a2cf810ba2962241392502074.md"
Cohesion: 0.33
Nodes (5): Error details, Instructions, Page snapshot, Test info, Test source

### Community 19 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the Oxlint configuration, React Compiler, React + TypeScript + Vite

### Community 22 - "factories/@openzeppelin/contracts/index.ts"
Cohesion: 0.22
Nodes (6): access, interfaces, token, utils, draftIerc6093Sol, erc1155

### Community 27 - "alert.tsx"
Cohesion: 0.15
Nodes (7): Alert(), alertVariants, Badge(), badgeVariants, TabsList(), tabsListVariants, class-variance-authority

### Community 28 - "ProfilePortfolio.tsx"
Cohesion: 0.06
Nodes (45): AchievementCategory, AchievementModalProps, AVATAR_SEEDS, AvatarModal(), AvatarModalProps, CertificateUploadModal(), CertificateUploadModalProps, ALL_HOUSES (+37 more)

### Community 29 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 30 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, axios, @base-ui/react, class-variance-authority, cn, ethers, @fontsource-variable/geist, framer-motion (+13 more)

### Community 31 - "integrations.ts"
Cohesion: 0.11
Nodes (22): @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, file-type, anchorCertificateHash(), blockchainEnabled(), computeAchievementHash(), cryptidRegistry, mintAchievementSBT() (+14 more)

### Community 32 - "AdminDashboard.tsx"
Cohesion: 0.10
Nodes (29): AdminDisciplineTab(), DisciplineRecord, formatHouseName(), formatShortDate(), getHouseDotClasses(), getHousePillClasses(), LogPenaltyModal(), LogPenaltyModalProps (+21 more)

### Community 33 - "swapy-draggable-card.tsx"
Cohesion: 0.21
Nodes (11): AnimationType, cn(), Config, DragHandle(), dragOpacityClassMap, SwapMode, SwapyItem(), SwapyLayout() (+3 more)

### Community 34 - "react"
Cohesion: 0.06
Nodes (30): AdminDashboard, App(), ForgotPassword, Login, ProfilePortfolio, queryClient, Redeem, ResetPassword (+22 more)

### Community 36 - "sticky-note-polaroid-frame.tsx"
Cohesion: 0.29
Nodes (3): StickyNotePolaroidFrame, StickyNotePolaroidFrameProps, toCssSize()

### Community 37 - "user.ts"
Cohesion: 0.10
Nodes (19): CreateOpportunityPayload, CreateOpportunitySchema, OpportunityTypeEnum, ToggleBookmarkPayload, ToggleBookmarkSchema, UpdateOpportunityPayload, UpdateOpportunitySchema, HouseEnum (+11 more)

### Community 38 - "B. OWASP Top 10 Verification"
Cohesion: 0.10
Nodes (19): 10. Server-Side Request Forgery (SSRF), 1. Broken Access Control, 2. Cryptographic Failures, 3. Injection, 4. Insecure Design, 5. Security Misconfiguration, 6. Vulnerable and Outdated Components, 7. Identification and Authentication Failures (+11 more)

### Community 39 - "Strings"
Cohesion: 0.12
Nodes (4): _abi, StringsConstructorParams, Strings, StringsInterface

### Community 40 - "test-heatmap.cjs"
Cohesion: 0.25
Nodes (7): map, monthLabels, months, result, startDate, today, weeks

### Community 41 - "api.ts"
Cohesion: 0.10
Nodes (17): OpportunityCompose, BadgeWallet(), BadgeWalletProps, DirectBadgeItem, UserBadgeRecord, CertificateUpload(), UploadStatus, ContributorPayload (+9 more)

### Community 43 - "routes/auth.ts"
Cohesion: 0.13
Nodes (18): express, nodemailer, otplib, qrcode, logAction(), clearAuthCookies(), generateAccessToken(), generateRefreshToken() (+10 more)

### Community 50 - "LogoLoop.tsx"
Cohesion: 0.33
Nodes (8): ANIMATION_CONFIG, LogoItem, LogoLoop, LogoLoopProps, toCssLength(), useAnimationLoop(), useImageLoader(), useResizeObserver()

### Community 51 - "factories/index.ts"
Cohesion: 0.33
Nodes (3): contracts, openzeppelin, contracts

### Community 52 - "ERC1155.ts"
Cohesion: 0.07
Nodes (15): _abi, ERC1155__factory, ApprovalForAllEvent, ERC1155, ERC1155Interface, Event, Filter, InputTuple (+7 more)

### Community 53 - "IERC1155.ts"
Cohesion: 0.07
Nodes (16): _abi, IERC1155__factory, extensions, ApprovalForAllEvent, Event, Filter, IERC1155, IERC1155Interface (+8 more)

### Community 54 - "IERC165"
Cohesion: 0.13
Nodes (4): _abi, IERC165__factory, IERC165, IERC165Interface

### Community 56 - "blockchain/package.json"
Cohesion: 0.07
Nodes (24): config, author, description, devDependencies, chai, dotenv, hardhat, @nomicfoundation/hardhat-toolbox (+16 more)

### Community 57 - "IERC1155MetadataURI.ts"
Cohesion: 0.07
Nodes (15): _abi, IERC1155MetadataURI__factory, ApprovalForAllEvent, Event, Filter, IERC1155MetadataURI, IERC1155MetadataURIInterface, InputTuple (+7 more)

### Community 58 - "common.ts"
Cohesion: 0.09
Nodes (22): BaseOverrides, ContractMethodArgs, DefaultReturnType, GetARGsTypeFromFactory, GetContractTypeFromFactory, MinEthersFactory, Overrides, PayableOverrides (+14 more)

### Community 59 - "Cryptid — Cloud Deployment & Institutional Funding Proposal"
Cohesion: 0.08
Nodes (23): 1. Executive Summary (Why This Cloud Plan Wins), 2. Future-Thinking Cloud Architecture (Built Today for 10,000 Students Tomorrow), 3. Head-to-Head Comparison of All Cloud Vendors (Phase 1: 500–2,000 Students), 4. Clear Recommendation: Which Vendor Should the College Pick?, 5. Exact Vendor-by-Vendor Deployment Guide (How We Actually Deploy It), 6. Auxiliary Services Cost Breakdown (All ₹0), 7. Your Cloud-Only Pitch Playbook (How to Present This to Management), Choice A — The "Tier-1 Enterprise Cloud" Track: **AWS Lightsail (Mumbai)** or **Microsoft Azure (Central India)** (+15 more)

### Community 60 - "TypedDeferredTopicFilter"
Cohesion: 0.10
Nodes (7): TypedDeferredTopicFilter, TypedEventLog, _abi, IERC20Errors__factory, IERC20Errors, IERC20ErrorsInterface, SafeCast

### Community 61 - "db.ts"
Cohesion: 0.28
Nodes (6): jsonwebtoken, supertest, vitest, app, prisma, CATEGORY_WEIGHTS

### Community 62 - "admin.ts"
Cohesion: 0.21
Nodes (15): main(), prisma, awardPoints(), getHouseKey(), getOverallKey(), getTopUsers(), getUserRank(), transferHouseLeaderboard() (+7 more)

### Community 63 - "ERC165"
Cohesion: 0.13
Nodes (4): _abi, ERC165__factory, ERC165, ERC165Interface

### Community 64 - "3. Deployment Steps"
Cohesion: 0.04
Nodes (43): 1. System Architecture, 2. Server Node Prerequisites, 3. Deployment Steps, 4. Operational Maintenance, 5. Automated Database Backups & Disaster Recovery, 6. Troubleshooting Common Issues, Applying Future Updates, Automated Nightly Backups (+35 more)

### Community 65 - "Leaderboard.tsx"
Cohesion: 0.13
Nodes (18): Leaderboard, House, normalizeHouse(), ThemeContext, ThemeContextType, ThemeProvider(), User, CANONICAL_HOUSES (+10 more)

### Community 66 - "complaints.ts"
Cohesion: 0.12
Nodes (15): express-rate-limit, notifyAdminsAndTeachers(), generateChallenge(), IMPORTANT: Use POW_TEST_MODE=true to lower difficulty, NOT MOCK_MINIO., verifyChallenge(), router, statusLimiter, SubmitSchema (+7 more)

### Community 67 - "TypedListener"
Cohesion: 0.09
Nodes (9): TypedListener, _abi, IERC1155Errors__factory, _abi, IERC721Errors__factory, IERC1155Errors, IERC1155ErrorsInterface, IERC721Errors (+1 more)

### Community 68 - "TypedContractEvent"
Cohesion: 0.08
Nodes (15): TypedContractEvent, ApprovalForAllEvent, CryptidRegistry, Event, Filter, HashAnchoredEvent, InputTuple, Log (+7 more)

### Community 69 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, autoprefixer, @axe-core/react, oxlint, @playwright/test, postcss, tailwindcss, @tailwindcss/vite (+6 more)

### Community 70 - "CryptidRegistry__factory.ts"
Cohesion: 0.19
Nodes (5): CryptidRegistryInterface, _abi, CryptidRegistry__factory, CryptidRegistryConstructorParams, isSuperArgs()

### Community 71 - "Ownable__factory.ts"
Cohesion: 0.22
Nodes (3): _abi, Ownable__factory, OwnableInterface

### Community 72 - "huge/index.ts"
Cohesion: 0.17
Nodes (15): Add01Icon, Add01IconHandle, Add01IconProps, ChartLineIcon, ChartLineIconHandle, ChartLineIconProps, CodeIcon, CodeIconHandle (+7 more)

### Community 74 - "SafeCast__factory.ts"
Cohesion: 0.20
Nodes (7): introspection, math, _abi, isSuperArgs(), SafeCast__factory, SafeCastConstructorParams, SafeCastInterface

### Community 75 - "Cryptid — Final Codebase Audit (V4)"
Cohesion: 0.22
Nodes (8): 1. Backend Data & Stability, 2. Authentication & Auth UI, 3. Blockchain Anchoring, 🏗 Architecture Summary, 🛠 Bugs & Gaps Remediated in Final Sprint, Cryptid — Final Codebase Audit (V4), 🚫 Things Explicitly Omitted to Avoid Over-Engineering, 🛡 Things We Audited That Are Perfectly Fine

### Community 76 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, esModuleInterop, module, outDir, strict, target, files, include

### Community 77 - "opensourceui/index.ts"
Cohesion: 0.18
Nodes (17): HoldToConfirmButton, HoldToConfirmButtonProps, DEFAULT_RIBBON_ITEMS, DotGridPattern, DotMatrixBackground, GraphPaperBackground, GraphPaperPattern, StudioPatternBackgroundProps (+9 more)

### Community 78 - "NonPayableOverrides"
Cohesion: 0.33
Nodes (3): NonPayableOverrides, isSuperArgs(), Strings__factory

### Community 79 - "annotated-text.tsx"
Cohesion: 0.14
Nodes (6): AnnotatedText, AnnotatedTextProps, ANNOTATION_STYLES, AnnotationVariant, DecorationSvgProps, isCssColorValue()

### Community 80 - "SwapyFeatures.tsx"
Cohesion: 0.13
Nodes (5): ALL_SYNCED_IDS, BentoItem, initialItems, PLATFORM_SPECS, PlatformTelemetrySpec

### Community 81 - "seedDepartmentStudents.ts"
Cohesion: 0.15
Nodes (11): bcrypt, prisma, __dirname, __filename, generateStudentPassword(), main(), prisma, SPECIALS (+3 more)

### Community 82 - "Complaints.tsx"
Cohesion: 0.18
Nodes (12): Complaints, ApiErrorShape, CATEGORY_OPTIONS, CategoryOption, Complaints(), computePoW(), getStatusBadgeClass(), LookupComplaintResponse (+4 more)

### Community 83 - "Footer.tsx"
Cohesion: 0.19
Nodes (8): EXTERNAL_LINKS, Footer(), PLATFORM_LINKS, TRUST_LINKS, Layout(), isRouteActive(), NavItem, NotchNavbar()

### Community 85 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test:a11y

### Community 86 - "Cryptid Smart Contracts"
Cohesion: 0.33
Nodes (5): Backend (`server/.env`), Cryptid Smart Contracts, Deployment Instructions, Environment Variables, Frontend (`client/.env`)

### Community 87 - "Cryptid — Pending Tasks & Roadmap"
Cohesion: 0.33
Nodes (5): 🚀 1. Production Deployment (Immediate Next Steps), 🎨 2. UI/UX Polish, 🔮 3. Phase 2 Features (The "Extras"), 🧹 4. Tech Debt & Maintenance, Cryptid — Pending Tasks & Roadmap

### Community 88 - "HeroLeaderboardMockup.tsx"
Cohesion: 0.17
Nodes (12): CANONICAL_HOUSES, DOSSIER_SPECIMEN_DECK, getAvatarUrl(), HeroLeaderboardMockup(), HOUSE_CONFIG, HOUSE_FILTER_OPTIONS, HouseTab, LeaderboardEntry (+4 more)

### Community 89 - "vite.config.ts"
Cohesion: 0.50
Nodes (3): @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 90 - "AccountLinker.tsx"
Cohesion: 0.21
Nodes (11): AccountLinker(), AccountLinkerProps, extractApiError(), fetchSyncStatus(), getPlatformIcon(), PLATFORM_META, PlatformLink, PlatformMeta (+3 more)

### Community 99 - "thermal-receipt.tsx"
Cohesion: 0.18
Nodes (9): CopyButton, CopyButtonProps, ROW_TONE_CLASSES, ThermalReceipt, ThermalReceiptCard, ThermalReceiptCardProps, ThermalReceiptItem, ThermalReceiptProps (+1 more)

### Community 100 - "Azure Production Deployment Plan for Cryptid"
Cohesion: 0.18
Nodes (10): 1. Executive Summary, 2. Resource Specifications & Line-Item Budget, 3. Azure Infrastructure Setup (Step-by-Step), 4. Host Preparation on the Azure VM, 5. Deploying the Application, 6. Zero-Cost Off-Site Backups to Azure Blob Storage, 7. Cost-Optimization Levers (How to Save an Extra 30–50%), Azure Production Deployment Plan for Cryptid (+2 more)

### Community 101 - "ModernLanding.tsx"
Cohesion: 0.20
Nodes (8): Home, ContributorsSection(), EASE_OUT_CURVE, FAQ_ITEMS, MANIFESTO_PILLARS, ModernLanding(), RIBBON_ITEMS, SwapyFeatures()

### Community 103 - "HousesShowcase.tsx"
Cohesion: 0.25
Nodes (6): Houses, DEPARTMENT_PILLARS, HOUSES_DATA, HouseSpec, HousesShowcase(), HousesShowcaseProps

### Community 104 - "HallOfFame.tsx"
Cohesion: 0.29
Nodes (7): HallOfFame, formatSpotlightDate(), HallOfFame(), SpotlightAuthor, SpotlightItem, SpotlightLink, TaggedStudent

### Community 106 - "FoldText.tsx"
Cohesion: 0.32
Nodes (7): clamp(), FoldText(), FoldTextProps, HINGE_CONFIG, HingeType, renderWhitespace(), gsap

### Community 107 - "ScrollVelocity.tsx"
Cohesion: 0.29
Nodes (5): ScrollVelocity(), VelocityText(), ScrollVelocityProps, useElementWidth(), VelocityTextProps

### Community 108 - "terminal-log-card.tsx"
Cohesion: 0.29
Nodes (6): DEFAULT_LINES, LINE_COLORS, TerminalLogCard, TerminalLogCardProps, TerminalLogLine, TerminalLogLineType

### Community 109 - "segmented-toggle-button.tsx"
Cohesion: 0.40
Nodes (5): normalizeOption(), SegmentedOption, SegmentedOptionItem, SegmentedToggleButton, SegmentedToggleButtonProps

### Community 110 - "progress-ring-card.tsx"
Cohesion: 0.50
Nodes (4): prefersReducedMotion(), ProgressRingCard, ProgressRingCardProps, ProgressStage

### Community 111 - "stacked-cards-effect.tsx"
Cohesion: 0.40
Nodes (4): DEFAULT_FEATURED, StackedCardItem, StackedCardsEffect, StackedCardsEffectProps

### Community 112 - "SpaceParticles.tsx"
Cohesion: 0.40
Nodes (3): Particle, SpaceParticlesProps, STAR_COLORS

### Community 113 - "alert-0-2-icon.tsx"
Cohesion: 0.50
Nodes (3): Alert02Icon, Alert02IconHandle, Alert02IconProps

### Community 114 - "arrow-right-0-2-icon.tsx"
Cohesion: 0.50
Nodes (3): ArrowRight02Icon, ArrowRight02IconHandle, ArrowRight02IconProps

### Community 115 - "arrow-up-right-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): ArrowUpRight01Icon, ArrowUpRight01IconHandle, ArrowUpRight01IconProps

### Community 116 - "award-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Award01Icon, Award01IconHandle, Award01IconProps

### Community 117 - "badge-check-icon.tsx"
Cohesion: 0.50
Nodes (3): BadgeCheckIcon, BadgeCheckIconHandle, BadgeCheckIconProps

### Community 118 - "bell-ring-icon.tsx"
Cohesion: 0.50
Nodes (3): BellRingIcon, BellRingIconHandle, BellRingIconProps

### Community 119 - "check-icon.tsx"
Cohesion: 0.50
Nodes (3): CheckIcon, CheckIconHandle, CheckIconProps

### Community 120 - "compass-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Compass01Icon, Compass01IconHandle, Compass01IconProps

### Community 121 - "eye-off-icon.tsx"
Cohesion: 0.50
Nodes (3): EyeOffIcon, EyeOffIconHandle, EyeOffIconProps

### Community 122 - "file-check-icon.tsx"
Cohesion: 0.50
Nodes (3): FileCheckIcon, FileCheckIconHandle, FileCheckIconProps

### Community 123 - "fire-icon.tsx"
Cohesion: 0.50
Nodes (3): FireIcon, FireIconHandle, FireIconProps

### Community 124 - "github-icon.tsx"
Cohesion: 0.50
Nodes (3): GithubIcon, GithubIconHandle, GithubIconProps

### Community 125 - "home-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Home01Icon, Home01IconHandle, Home01IconProps

### Community 126 - "id-verified-icon.tsx"
Cohesion: 0.50
Nodes (3): IdVerifiedIcon, IdVerifiedIconHandle, IdVerifiedIconProps

### Community 127 - "layers-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Layers01Icon, Layers01IconHandle, Layers01IconProps

### Community 128 - "lock-keyhole-icon.tsx"
Cohesion: 0.50
Nodes (3): LockKeyholeIcon, LockKeyholeIconHandle, LockKeyholeIconProps

### Community 129 - "qr-code-scan-icon.tsx"
Cohesion: 0.50
Nodes (3): QrCodeScanIcon, QrCodeScanIconHandle, QrCodeScanIconProps

### Community 130 - "security-lock-icon.tsx"
Cohesion: 0.50
Nodes (3): SecurityLockIcon, SecurityLockIconHandle, SecurityLockIconProps

### Community 131 - "settings-0-1-icon.tsx"
Cohesion: 0.50
Nodes (3): Settings01Icon, Settings01IconHandle, Settings01IconProps

### Community 132 - "sliders-horizontal-icon.tsx"
Cohesion: 0.50
Nodes (3): SlidersHorizontalIcon, SlidersHorizontalIconHandle, SlidersHorizontalIconProps

### Community 133 - "sparkles-icon.tsx"
Cohesion: 0.50
Nodes (3): SparklesIcon, SparklesIconHandle, SparklesIconProps

### Community 134 - "terminal-icon.tsx"
Cohesion: 0.50
Nodes (3): TerminalIcon, TerminalIconHandle, TerminalIconProps

### Community 135 - "trophy-icon.tsx"
Cohesion: 0.50
Nodes (3): TrophyIcon, TrophyIconHandle, TrophyIconProps

### Community 136 - "user-group-icon.tsx"
Cohesion: 0.50
Nodes (3): UserGroupIcon, UserGroupIconHandle, UserGroupIconProps

### Community 137 - "user-icon.tsx"
Cohesion: 0.50
Nodes (3): UserIcon, UserIconHandle, UserIconProps

### Community 138 - "spotlight-bar.tsx"
Cohesion: 0.50
Nodes (3): SpotlightBar, SpotlightBarProps, SpotlightSuggestion

### Community 139 - "TransactionHistory.tsx"
Cohesion: 0.50
Nodes (3): Transaction, TransactionHistory(), TransactionHistoryProps

### Community 141 - "contributors.ts"
Cohesion: 0.25
Nodes (6): ContributorPayload, ContributorsResponse, ContributorWeek, FALLBACK_AGGREGATE, FALLBACK_CONTRIBUTORS, router

### Community 142 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, start, test

## Knowledge Gaps
- **761 isolated node(s):** `config`, `name`, `version`, `description`, `main` (+756 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 959 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `lock-keyhole-icon.tsx`, `qr-code-scan-icon.tsx`, `security-lock-icon.tsx`, `settings-0-1-icon.tsx`, `sliders-horizontal-icon.tsx`, `client/package.json`, `sparkles-icon.tsx`, `terminal-icon.tsx`, `trophy-icon.tsx`, `user-group-icon.tsx`, `user-icon.tsx`, `spotlight-bar.tsx`, `useAuth`, `iso-math.ts`, `alert.tsx`, `ProfilePortfolio.tsx`, `AdminDashboard.tsx`, `swapy-draggable-card.tsx`, `sticky-note-polaroid-frame.tsx`, `api.ts`, `ActivityHeatmap.tsx`, `LogoLoop.tsx`, `Leaderboard.tsx`, `huge/index.ts`, `opensourceui/index.ts`, `annotated-text.tsx`, `SwapyFeatures.tsx`, `Complaints.tsx`, `Footer.tsx`, `HeroLeaderboardMockup.tsx`, `AccountLinker.tsx`, `thermal-receipt.tsx`, `ModernLanding.tsx`, `select.tsx`, `HousesShowcase.tsx`, `HallOfFame.tsx`, `card.tsx`, `FoldText.tsx`, `ScrollVelocity.tsx`, `terminal-log-card.tsx`, `segmented-toggle-button.tsx`, `progress-ring-card.tsx`, `stacked-cards-effect.tsx`, `SpaceParticles.tsx`, `alert-0-2-icon.tsx`, `arrow-right-0-2-icon.tsx`, `arrow-up-right-0-1-icon.tsx`, `award-0-1-icon.tsx`, `badge-check-icon.tsx`, `bell-ring-icon.tsx`, `check-icon.tsx`, `compass-0-1-icon.tsx`, `eye-off-icon.tsx`, `file-check-icon.tsx`, `fire-icon.tsx`, `github-icon.tsx`, `home-0-1-icon.tsx`, `id-verified-icon.tsx`, `layers-0-1-icon.tsx`?**
  _High betweenness centrality (0.171) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `react` to `AdminDashboard.tsx`, `Leaderboard.tsx`, `thermal-receipt.tsx`, `client/package.json`, `select.tsx`, `HallOfFame.tsx`, `api.ts`, `spotlight-bar.tsx`, `TransactionHistory.tsx`, `terminal-log-card.tsx`, `opensourceui/index.ts`, `useAuth`, `Complaints.tsx`, `Footer.tsx`, `HeroLeaderboardMockup.tsx`, `AccountLinker.tsx`, `ProfilePortfolio.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `express` connect `routes/auth.ts` to `server/package.json`, `complaints.ts`, `server/src/index.ts`, `contributors.ts`, `admin.ts`, `integrations.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `config`, `name`, `version` to the rest of the system?**
  _761 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `server/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `shared/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._