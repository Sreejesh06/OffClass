import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { type SlotItemMapArray, utils } from 'swapy';
import { SwapyItem, SwapyLayout, SwapySlot } from './ui/swapy-draggable-card';
import { IsometricSyncEngine, type SyncPlatformId } from '@/components/isometric';
import { AnnotatedText, Two26ActionPill, Two26StickerPill } from '@/components/opensourceui';
import {
  Award01Icon,
  BadgeCheckIcon,
  CodeIcon,
  Compass01Icon,
  FileCheckIcon,
  FireIcon,
  Layers01Icon,
  LockKeyholeIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
  TrophyIcon,
} from '@/components/icons/huge';

interface PlatformTelemetrySpec {
  id: SyncPlatformId;
  label: string;
  domain: string;
  ingestedFields: string;
  dossierEffect: string;
}

const PLATFORM_SPECS: readonly PlatformTelemetrySpec[] = [
  {
    id: 'GITHUB',
    label: 'GitHub',
    domain: 'Open Source & Tooling',
    ingestedFields: 'Public repositories, commit velocity, and 365-day contribution heatmap',
    dossierEffect: 'Populates your engineering matrix and consistent activity rubric entries.',
  },
  {
    id: 'HTB',
    label: 'HackTheBox',
    domain: 'Offensive Labs & Boxes',
    ingestedFields: 'User/System machine roots, seasonal rank tier, and challenge solves',
    dossierEffect: 'Feeds adversary simulation proof directly onto Red & Blue House dossiers.',
  },
  {
    id: 'CODEFORCES',
    label: 'Codeforces',
    domain: 'Algorithmic Problem Solving',
    ingestedFields: 'Contest rating, peak rank title, and verified problem count',
    dossierEffect: 'Tracks algorithmic sharpness under timed competitive pressure.',
  },
  {
    id: 'THM',
    label: 'TryHackMe',
    domain: 'Guided Cyber Rooms',
    ingestedFields: 'Completed defensive/offensive rooms, badges, and learning streaks',
    dossierEffect: 'Surfaces foundational SOC and pentesting room completions for underclassmen.',
  },
  {
    id: 'LEETCODE',
    label: 'LeetCode',
    domain: 'Data Structures & Systems',
    ingestedFields: 'Easy / Medium / Hard problem breakdowns and contest standing',
    dossierEffect: 'Supports placement readiness alongside core security specializations.',
  },
  {
    id: 'GFG',
    label: 'GeeksforGeeks',
    domain: 'CS Fundamentals',
    ingestedFields: 'Coding score, institutional rank, and solved problem archive',
    dossierEffect: 'Completes the 6-platform technical footprint on student profiles.',
  },
];

const ALL_SYNCED_IDS: string[] = ['GITHUB', 'HTB', 'CODEFORCES', 'THM', 'LEETCODE', 'GFG'];

const CARD_SHELL =
  'h-full rounded-3xl border border-border bg-card text-card-foreground p-5 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing shadow-[0_6px_20px_-10px_rgba(13,13,13,0.10)] transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/20';

/* -------------------------------------------------------------------------- */
/* 9 Authentic Cryptid Capability Bento Tiles                                 */
/* -------------------------------------------------------------------------- */

export function RubricTransparencyCard() {
  return (
    <div className={CARD_SHELL}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5400]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FF5400]">
          <TrophyIcon size={14} />
          <span>Points Rubric</span>
        </span>
        <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-semibold text-foreground tabular-nums">
          0 arbitrary pts
        </span>
      </div>

      <div className="my-1">
        <h3 className="font-display-condensed text-3xl font-extrabold text-foreground">
          FIXED, PUBLISHED VALUES.
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Every CTF placement, certificate, and workshop carries a public point weight and per-term cap.
        </p>
      </div>

      <div className="space-y-1.5 rounded-2xl border border-border bg-secondary/55 p-2.5 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Audit rationale required</span>
          <span className="font-bold text-foreground">100%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Faculty approval log</span>
          <span className="font-bold text-[#FF5400]">Immutable</span>
        </div>
      </div>
    </div>
  );
}

export function SeasonalHouseCupCard() {
  return (
    <div className="h-full rounded-3xl border border-[#0A0A0A] bg-[#0A0A0A] text-[#F4EFEA] dark:border-border dark:bg-[#181615] p-5 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing shadow-[0_10px_26px_-12px_rgba(10,10,10,0.35)] transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#FF5400]">
          <FireIcon size={14} />
          <span>Seasonal Reset</span>
        </span>
        <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
          1 Term Cycle
        </span>
      </div>

      <div className="my-1">
        <div className="flex items-baseline gap-2">
          <span className="font-display-condensed text-4xl font-extrabold text-white tabular-nums">
            4 HOUSES
          </span>
          <span className="font-mono text-xs text-white/70">fresh slate each semester</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-white/75">
          Term points reset every semester so first-year students compete fairly alongside graduating seniors.
        </p>
      </div>

      <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-1/4 bg-[#E11D48]" />
        <div className="h-full w-1/4 bg-[#2563EB]" />
        <div className="h-full w-1/4 bg-[#059669]" />
        <div className="h-full w-1/4 bg-[#7C3AED]" />
      </div>
    </div>
  );
}

export function SyncWorkerTerminalCard() {
  return (
    <div className="h-full rounded-3xl border border-[#2A2624] bg-[#121110] text-[#F4EFEA] p-4 flex flex-col justify-between font-mono text-xs select-none cursor-grab active:cursor-grabbing shadow-[0_10px_26px_-12px_rgba(10,10,10,0.4)] transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 tabular-nums">
      <div className="flex items-center justify-between border-b border-[#262220] pb-2">
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#FF5400]" />
          <span className="size-2 rounded-full bg-[#3A3431]" />
          <span className="size-2 rounded-full bg-[#3A3431]" />
          <span className="ml-1.5 text-[11px] text-[#A39B94]">bullmq-sync-worker</span>
        </div>
        <TerminalIcon size={14} className="text-[#FF5400]" />
      </div>

      <div className="space-y-1 py-1 text-[11px] leading-snug">
        <p className="text-[#F4EFEA]">
          <span className="text-[#FF5400]">$</span> cryptid sync --providers 6
        </p>
        <p className="text-[#A39B94]">[ok] GitHub, HTB, CF, THM, LC, GFG normalized</p>
        <p className="text-emerald-400">✓ Cached via Redis 7 • Stored in PostgreSQL 16</p>
      </div>

      <div className="flex items-center justify-between border-t border-[#262220] pt-1.5 text-[10px] text-[#8C837C]">
        <span>NON-BLOCKING QUEUE</span>
        <span className="text-[#F4EFEA]">PG 16 + REDIS 7</span>
      </div>
    </div>
  );
}

export function SixPlatformsCard() {
  return (
    <div className={CARD_SHELL}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground">
          <Layers01Icon size={14} className="text-[#FF5400]" />
          <span>External Footprint</span>
        </span>
        <span className="font-mono text-[11px] font-bold text-[#FF5400] tabular-nums">
          6 Connectors
        </span>
      </div>

      <div className="my-1">
        <h3 className="font-display-condensed text-2xl sm:text-3xl font-extrabold text-foreground">
          REAL HANDLES. AUTOMATIC STATS.
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Link your public profiles once—commits, machine roots, and contest ratings stay current.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] font-semibold">
        {['GitHub', 'HackTheBox', 'Codeforces', 'TryHackMe', 'LeetCode', 'GFG'].map((name) => (
          <div
            key={name}
            className="rounded-xl border border-border bg-secondary/60 px-2 py-1.5 text-center text-foreground"
          >
            {name}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PolygonNotaryCard() {
  return (
    <div className="h-full rounded-3xl border border-[#FF5400]/30 bg-[var(--canvas-blush)] text-foreground p-5 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-[#FF5400]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#FF5400]">
          <ShieldCheckIcon size={15} />
          <span>Immutable Notary</span>
        </span>
        <span className="rounded-full border border-[#FF5400]/30 bg-card px-2.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
          Polygon Amoy
        </span>
      </div>

      <div className="my-1 flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF5400] text-white">
          <BadgeCheckIcon size={22} />
        </div>
        <div className="min-w-0">
          <h3 className="font-display-condensed text-2xl font-extrabold text-foreground">
            SHA-256 CREDENTIAL HASH
          </h3>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            0 bytes of student PII on-chain
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-3 py-2 font-mono text-[10px] font-semibold">
        <span className="text-emerald-700 dark:text-emerald-400">✓ Recruiter Verifiable</span>
        <span className="text-muted-foreground">Async Anchor</span>
      </div>
    </div>
  );
}

export function CanonicalHousesCard() {
  const houses = [
    { name: 'Red', role: 'Offensive • Lion', color: 'var(--house-red)' },
    { name: 'Blue', role: 'Defensive • Wolf', color: 'var(--house-blue)' },
    { name: 'Green', role: 'Innovation • Phoenix', color: 'var(--house-green)' },
    { name: 'Purple', role: 'Strategic • Panther', color: 'var(--house-purple)' },
  ] as const;

  return (
    <div className={CARD_SHELL}>
      <div className="flex items-center justify-between">
        <h3 className="font-display-condensed text-2xl font-extrabold text-foreground">
          SPECIALIZATIONS
        </h3>
        <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
          43 Tracks
        </span>
      </div>

      <div className="my-1 grid grid-cols-2 gap-1.5">
        {houses.map((h) => (
          <div
            key={h.name}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary/45 px-2.5 py-2"
          >
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: h.color }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight text-foreground">{h.name}</p>
              <p className="truncate font-mono text-[9px] text-muted-foreground">{h.role}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="font-mono text-[10px] text-muted-foreground">
        Curated learning paths per house
      </p>
    </div>
  );
}

export function PerksCatalogueCard() {
  return (
    <div className="h-full rounded-3xl border border-[#FF5400] bg-[#FF5400] text-[#0A0A0A] p-5 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A0A0A]">
          <Award01Icon size={15} />
          <span>Perks &amp; Bounties</span>
        </span>
        <span className="rounded-full bg-[#0A0A0A] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
          ACID Ledger
        </span>
      </div>

      <div className="my-1 space-y-1.5">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/95 px-3 py-2 font-mono text-[11px] text-[#0A0A0A]">
          <span className="min-w-0 font-semibold leading-snug">Academic On-Duty (OD) Pass</span>
          <span className="shrink-0 rounded-md bg-[#0A0A0A]/[0.08] px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
            Faculty Sign-Off
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/95 px-3 py-2 font-mono text-[11px] text-[#0A0A0A]">
          <span className="min-w-0 font-semibold leading-snug">Priority CTF &amp; Lab Seats</span>
          <span className="shrink-0 rounded-md bg-[#0A0A0A]/[0.08] px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
            Recorded
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#0A0A0A]/20 pt-1.5 font-mono text-[10px] font-bold text-[#0A0A0A]/85">
        <span>Transactional double-spend guard</span>
        <span>Auditable</span>
      </div>
    </div>
  );
}

export function ZeroTraceSpeakUpCard() {
  return (
    <div className="h-full rounded-3xl border border-[#2A2624] bg-[#181615] text-[#F4EFEA] p-5 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 tabular-nums">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#F4EFEA]">
          <LockKeyholeIcon size={14} className="text-[#FF5400]" />
          <span>Zero-Trace Speak Up</span>
        </span>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
          0 Identity Stored
        </span>
      </div>

      <div className="my-1 space-y-1.5">
        <h3 className="font-display-condensed text-2xl font-extrabold text-white">
          BUILT NOT TO KNOW WHO SENT IT.
        </h3>
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/30 p-2 font-mono text-[10px] text-[#A39B94]">
          <span>✗ Auth Cookie / JWT</span>
          <span>✗ Client IP Address</span>
          <span>✗ Student Roll ID</span>
          <span>✗ Exact Timestamp</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-1.5 font-mono text-[10px] text-[#A39B94]">
        <span className="text-emerald-400">✓ Local Browser SHA-256 PoW</span>
        <span>Tracking Key Receipt</span>
      </div>
    </div>
  );
}

export function FacultyOperationsCard() {
  return (
    <div className={CARD_SHELL}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground">
          <SlidersHorizontalIcon size={14} className="text-[#FF5400]" />
          <span>Faculty Triage</span>
        </span>
        <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
          RBAC Enforced
        </span>
      </div>

      <div className="my-1">
        <h3 className="font-display-condensed text-3xl font-extrabold text-foreground">
          APPROVALS WITHOUT EMAIL CHAINS.
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Review certificate proofs, sign off academic perks, spot inactive students early, and export accreditation CSVs.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] font-semibold">
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/60 py-1.5 text-foreground">
          <FileCheckIcon size={13} className="text-[#FF5400]" />
          <span>Proof Queue</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/60 py-1.5 text-foreground">
          <Compass01Icon size={13} className="text-[#FF5400]" />
          <span>CSV Reports</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Swapy Layout Configuration                                                 */
/* -------------------------------------------------------------------------- */

interface BentoItem {
  id: string;
  title: string;
  widgets: ReactNode;
  className: string;
}

const initialItems: BentoItem[] = [
  { id: '1', title: '1', widgets: <RubricTransparencyCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '2', title: '2', widgets: <SeasonalHouseCupCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '3', title: '3', widgets: <SyncWorkerTerminalCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '4', title: '4', widgets: <SixPlatformsCard />, className: 'lg:col-span-5 sm:col-span-6 col-span-12' },
  { id: '5', title: '5', widgets: <PolygonNotaryCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '6', title: '6', widgets: <CanonicalHousesCard />, className: 'lg:col-span-3 sm:col-span-6 col-span-12' },
  { id: '7', title: '7', widgets: <PerksCatalogueCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '8', title: '8', widgets: <ZeroTraceSpeakUpCard />, className: 'lg:col-span-4 sm:col-span-6 col-span-12' },
  { id: '9', title: '9', widgets: <FacultyOperationsCard />, className: 'lg:col-span-4 sm:col-span-12 col-span-12' },
];

export function SwapyFeatures() {
  const [activePlatform, setActivePlatform] = useState<SyncPlatformId>('GITHUB');
  const [slotItemMap, setSlotItemMap] = useState<SlotItemMapArray>(
    utils.initSlotItemMap(initialItems, 'id')
  );

  const slottedItems = useMemo(
    () => utils.toSlottedItems(initialItems, 'id', slotItemMap),
    [slotItemMap]
  );

  const swapyConfig = useMemo(() => ({ swapMode: 'hover' as const }), []);

  const handleSwap = useCallback(
    (event: { newSlotItemMap: { asArray: SlotItemMapArray } }) => {
      setSlotItemMap(event.newSlotItemMap.asArray);
    },
    []
  );

  const selectedSpec =
    PLATFORM_SPECS.find((p) => p.id === activePlatform) ?? PLATFORM_SPECS[0];

  return (
    <section
      id="interactive-bento"
      className="relative overflow-hidden border-y border-border bg-card px-4 py-20 text-card-foreground sm:px-6 md:py-28"
    >
      <div className="mx-auto max-w-7xl">
        {/* Part A: 6-Platform Live Telemetry Hub + Isometric Sync Engine */}
        <div className="grid grid-cols-1 items-center gap-10 pb-20 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <Two26StickerPill tone="blush" tilt="left" dotColor="#FF5400">
              6-Platform Telemetry Hub
            </Two26StickerPill>

            <h2 className="font-display-condensed text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground">
              SYNC REAL WORK ACROSS{' '}
              <AnnotatedText variant="underline" color="#FF5400">
                SIX PLATFORMS.
              </AnnotatedText>
            </h2>

            <p className="max-w-[56ch] text-base leading-relaxed text-muted-foreground [text-wrap:pretty]">
              Connect your handles once. Background workers pull public commits, machine roots, room completions, and contest ratings directly into your department dossier.
            </p>

            {/* Interactive Platform Selector Pills */}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Select telemetry platform">
              {PLATFORM_SPECS.map((spec) => {
                const isSelected = spec.id === activePlatform;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setActivePlatform(spec.id)}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold transition-[background-color,color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
                      isSelected
                        ? 'border-[#FF5400] bg-[#FF5400] text-white'
                        : 'border-border bg-background text-foreground hover-fine:hover:border-[#FF5400]/50'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })}
            </div>

            {/* Active Platform Readout Card */}
            <div className="rounded-2xl border border-border bg-background p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-sans text-base font-bold text-foreground">
                  <CodeIcon size={17} className="text-[#FF5400]" />
                  {selectedSpec.label}
                </span>
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {selectedSpec.domain}
                </span>
              </div>
              <p className="mt-2 font-mono text-xs text-foreground">
                {selectedSpec.ingestedFields}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {selectedSpec.dossierEffect}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Two26ActionPill to="/profile" variant="ink" size="md">
                Link your handles
              </Two26ActionPill>
              <Link
                to="/verify"
                className="font-mono text-xs font-semibold text-muted-foreground underline-offset-4 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-foreground hover-fine:hover:underline"
              >
                Inspect credential notary →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <IsometricSyncEngine
              activePlatform={activePlatform}
              onSelectPlatform={(platform) => setActivePlatform(platform as SyncPlatformId)}
              syncedPlatforms={ALL_SYNCED_IDS}
            />
          </div>
        </div>

        {/* Part B: Draggable Swapy Department Architecture Bento */}
        <div className="border-t border-border pt-16">
          <div className="mx-auto mb-10 max-w-3xl text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
              Interactive Capability Grid • Drag Any Tile to Rearrange
            </span>
            <h3 className="mt-2 font-display-condensed text-4xl sm:text-5xl font-extrabold text-foreground">
              BUILT FOR CAMPUS SCALE. ZERO BLOAT.
            </h3>
            <p className="mx-auto mt-3 max-w-[58ch] text-sm sm:text-base text-muted-foreground [text-wrap:pretty]">
              Every subsystem serves a real student or faculty workflow—transparent points, seasonal fairness, untraceable grievances, and one-click teacher approvals.
            </p>
          </div>

          <SwapyLayout
            id="swapy"
            className="mx-auto w-full max-w-6xl"
            config={swapyConfig}
            onSwap={handleSwap}
          >
            <div className="grid w-full grid-cols-12 gap-4 md:gap-5">
              {slottedItems.map(({ slotId, itemId }) => {
                const item = initialItems.find((i) => i.id === itemId);

                return (
                  <SwapySlot
                    key={slotId}
                    className={`swapyItem h-[248px] rounded-3xl ${item?.className ?? 'col-span-12'}`}
                    id={slotId}
                  >
                    <SwapyItem
                      id={itemId}
                      className="relative h-full w-full"
                      key={itemId}
                    >
                      {item?.widgets}
                    </SwapyItem>
                  </SwapySlot>
                );
              })}
            </div>
          </SwapyLayout>
        </div>
      </div>
    </section>
  );
}
