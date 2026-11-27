import { useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../../lib/api';
import {
  SegmentedToggleButton,
  StackedCardsEffect,
  TerminalLogCard,
  Two26ActionPill,
  type StackedCardItem,
  type TerminalLogLine,
} from '@/components/opensourceui';
import {
  Award01Icon,
  FileCheckIcon,
  IdVerifiedIcon,
  QrCodeScanIcon,
  ShieldCheckIcon,
  TrophyIcon,
} from '@/components/icons/huge';

type PreviewMode = 'standings' | 'dossier' | 'notary';
type HouseTab = 'overall' | 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';

interface LeaderboardEntry {
  id: string;
  rank: number;
  previousRank: number;
  name: string;
  house: 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';
  points: number;
  avatar: string | null;
}

interface RawHouseStanding {
  name: string;
  points: number;
}

const PREVIEW_MODE_OPTIONS = [
  { value: 'standings', label: 'House Cup & Top Students' },
  { value: 'dossier', label: 'Dossier Specimen' },
  { value: 'notary', label: 'Immutable Notary Check' },
] as const;

const HOUSE_FILTER_OPTIONS = [
  { value: 'overall', label: 'Overall', accentColor: '#FF5400' },
  { value: 'RED', label: 'Red', accentColor: '#E11D48' },
  { value: 'BLUE', label: 'Blue', accentColor: '#2563EB' },
  { value: 'GREEN', label: 'Green', accentColor: '#059669' },
  { value: 'PURPLE', label: 'Purple', accentColor: '#7C3AED' },
] as const;

const HOUSE_CONFIG = {
  RED: {
    label: 'Red House • Lion',
    shortName: 'Red',
    specialty: 'The Offensive Force • Penetration Testing & Red Team Ops',
    accent: 'var(--house-red)',
    hex: '#E11D48',
    badgeClass:
      'border-[color-mix(in_srgb,var(--house-red)_28%,transparent)] bg-[color-mix(in_srgb,var(--house-red)_10%,transparent)] text-[var(--house-red)]',
  },
  BLUE: {
    label: 'Blue House • Wolf',
    shortName: 'Blue',
    specialty: 'The Defensive Shield • SOC, SIEM & Incident Response',
    accent: 'var(--house-blue)',
    hex: '#2563EB',
    badgeClass:
      'border-[color-mix(in_srgb,var(--house-blue)_28%,transparent)] bg-[color-mix(in_srgb,var(--house-blue)_10%,transparent)] text-[var(--house-blue)]',
  },
  GREEN: {
    label: 'Green House • Phoenix',
    shortName: 'Green',
    specialty: 'The Innovation Engine • DevSecOps, AppSec & Cryptography',
    accent: 'var(--house-green)',
    hex: '#059669',
    badgeClass:
      'border-[color-mix(in_srgb,var(--house-green)_28%,transparent)] bg-[color-mix(in_srgb,var(--house-green)_10%,transparent)] text-[var(--house-green)]',
  },
  PURPLE: {
    label: 'Purple House • Panther',
    shortName: 'Purple',
    specialty: 'The Strategic Mind • OSINT, Threat Intel & GRC',
    accent: 'var(--house-purple)',
    hex: '#7C3AED',
    badgeClass:
      'border-[color-mix(in_srgb,var(--house-purple)_28%,transparent)] bg-[color-mix(in_srgb,var(--house-purple)_10%,transparent)] text-[var(--house-purple)]',
  },
} as const;

const CANONICAL_HOUSES = [
  { key: 'RED', name: 'Red', hex: '#E11D48', token: 'var(--house-red)' },
  { key: 'BLUE', name: 'Blue', hex: '#2563EB', token: 'var(--house-blue)' },
  { key: 'GREEN', name: 'Green', hex: '#059669', token: 'var(--house-green)' },
  { key: 'PURPLE', name: 'Purple', hex: '#7C3AED', token: 'var(--house-purple)' },
] as const;

const DOSSIER_SPECIMEN_DECK: readonly StackedCardItem[] = [
  {
    id: 'dossier-primary',
    badge: 'DOSSIER ARCHITECTURE',
    title: 'Proof-of-Work Student Profile',
    subtitle: 'Synced Telemetry + Faculty Ledger',
    description:
      'Every student builds an auditable technical record combining external platform syncs, seasonal house points, and verified credentials.',
    meta: '6 SOURCES',
    accentColor: '#FF5400',
    tags: ['GitHub', 'HackTheBox', 'Codeforces', 'Polygon Amoy'],
    avatarText: 'PW',
  },
  {
    id: 'dossier-layer-2',
    title: 'Seasonal Term Ledger',
    meta: 'TERM RESET',
  },
  {
    id: 'dossier-layer-3',
    title: 'SHA-256 Anchored Certs',
    meta: '0 PII',
  },
];

const NOTARY_TERMINAL_LINES: readonly TerminalLogLine[] = [
  {
    id: 'notary-1',
    type: 'cmd',
    text: 'cryptid notary inspect --network polygon-amoy',
    timestamp: '01',
  },
  {
    id: 'notary-2',
    type: 'out',
    text: 'Step 1/3  Querying PostgreSQL 16 credential record (faculty sign-off)...',
    meta: 'OFF-CHAIN',
  },
  {
    id: 'notary-3',
    type: 'info',
    text: 'Step 2/3  Computing deterministic SHA-256 digest (stripping Name, Email, Roll)...',
    meta: '0 PII',
  },
  {
    id: 'notary-4',
    type: 'ok',
    text: 'Step 3/3  Polygon Amoy contract state ready for independent recruiter check.',
    meta: 'VERIFIABLE',
  },
];

function getAvatarUrl(id: string, name: string, avatar: string | null): string {
  if (avatar && (avatar.startsWith('data:image') || avatar.startsWith('http'))) {
    return avatar;
  }
  const seed = avatar || name || id;
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}&backgroundColor=f7f4f0&textColor=0d0d0d`;
}

export function HeroLeaderboardMockup() {
  const navigate = useNavigate();
  const [previewMode, setPreviewMode] = useState<PreviewMode>('standings');
  const [activeTab, setActiveTab] = useState<HouseTab>('overall');
  const [credentialUuid, setCredentialUuid] = useState('');

  // 1. Real-time Leaderboard query (100% preserved)
  const { data: leaderboardData, isLoading: isLeaderboardLoading } = useQuery({
    queryKey: ['hero-leaderboard', activeTab],
    queryFn: async () => {
      const endpoint =
        activeTab === 'overall'
          ? '/leaderboard/overall'
          : `/leaderboard/house/${activeTab}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    staleTime: 30 * 1000,
  });

  // 2. Real-time House Cup Standings query (100% preserved, fake fallback numbers removed)
  const { data: hallOfFameData, isLoading: isHousesLoading } = useQuery({
    queryKey: ['hero-hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return res.data;
    },
    staleTime: 60 * 1000,
  });

  const houseStandings = useMemo(() => {
    const rawList: RawHouseStanding[] = Array.isArray(hallOfFameData?.houseStandings)
      ? hallOfFameData.houseStandings
      : [];

    const normalized = CANONICAL_HOUSES.map((house) => {
      const match = rawList.find(
        (item) => item.name?.toLowerCase() === house.name.toLowerCase()
      );
      return {
        ...house,
        points: Math.max(0, Number(match?.points ?? 0)),
      };
    });

    const total = normalized.reduce((sum, item) => sum + item.points, 0);
    const sorted = [...normalized].sort((a, b) => b.points - a.points);
    const hasPoints = total > 0;

    return {
      list: normalized,
      sorted,
      total,
      hasPoints,
      leader: hasPoints ? sorted[0] : null,
    };
  }, [hallOfFameData]);

  const entries: LeaderboardEntry[] = useMemo(() => {
    return Array.isArray(leaderboardData?.leaderboard)
      ? leaderboardData.leaderboard
      : [];
  }, [leaderboardData]);

  const top3 = entries.slice(0, 3);
  const runnersUp = entries.slice(3, 6);

  const handleVerifySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = credentialUuid.trim();
    if (cleaned) {
      navigate(`/verify/${encodeURIComponent(cleaned)}`);
    } else {
      navigate('/verify');
    }
  };

  const activeUrlPath =
    previewMode === 'standings'
      ? activeTab === 'overall'
        ? '/leaderboard'
        : `/leaderboard?house=${activeTab.toLowerCase()}`
      : previewMode === 'dossier'
        ? '/profile'
        : '/verify';

  return (
    <div className="w-full overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground shadow-[0_24px_60px_-18px_rgba(13,13,13,0.16)] dark:shadow-[0_28px_64px_-18px_rgba(0,0,0,0.65)] text-left font-sans">
      {/* Studio Chrome Header + 3-Mode Segmented Switcher */}
      <div className="flex flex-col gap-3 border-b border-border bg-secondary/55 px-4 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 xl:justify-start">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#FF5400]" aria-hidden="true" />
              <span className="size-2.5 rounded-full bg-foreground/15" aria-hidden="true" />
              <span className="size-2.5 rounded-full bg-foreground/15" aria-hidden="true" />
            </div>
            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 sm:px-3 py-1 font-mono text-[11px] font-medium text-muted-foreground">
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="truncate">cryptid.sece.ac.in{activeUrlPath}</span>
            </span>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap xl:hidden">
            Live API
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedToggleButton
            size="sm"
            options={PREVIEW_MODE_OPTIONS}
            value={previewMode}
            onValueChange={(val) => setPreviewMode(val as PreviewMode)}
            aria-label="Department preview mode"
          />
        </div>
      </div>

      {/* MODE 1: HOUSE CUP & TOP STUDENTS */}
      {previewMode === 'standings' && (
        <div>
          {/* Aggregated 4-House Cup Strip */}
          <div className="border-b border-border bg-card px-4 py-4 sm:px-6">
            <div className="mb-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <TrophyIcon size={15} />
                </span>
                <span className="font-display-condensed text-lg font-extrabold tracking-tight text-foreground">
                  Inter-House Cup Standings
                </span>
                {isHousesLoading ? (
                  <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    Syncing standings...
                  </span>
                ) : houseStandings.leader ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: houseStandings.leader.token }}
                      aria-hidden="true"
                    />
                    {houseStandings.leader.name} House leads ({houseStandings.leader.points.toLocaleString()} pts)
                  </span>
                ) : (
                  <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                    Term ledger open • 0 pts recorded
                  </span>
                )}
              </div>

              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {houseStandings.total.toLocaleString()} total verified pts
              </span>
            </div>

            {/* Proportional 4-House Bar */}
            <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-border bg-secondary">
              {houseStandings.list.map((house) => {
                const pct = houseStandings.hasPoints
                  ? Math.max(4, (house.points / houseStandings.total) * 100)
                  : 25;
                return (
                  <div
                    key={house.key}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: house.token,
                      opacity: houseStandings.hasPoints ? 1 : 0.35,
                    }}
                    className="h-full border-r border-card/40 last:border-r-0 transition-[width,opacity] duration-200 ease-[var(--ease-out)]"
                    title={`${house.name} House: ${house.points.toLocaleString()} pts`}
                  />
                );
              })}
            </div>

            {/* 4-House Legend */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {houseStandings.list.map((house) => (
                <button
                  key={house.key}
                  type="button"
                  onClick={() => setActiveTab(house.key)}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-secondary/45 px-3 py-1.5 text-left font-mono text-xs transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: house.token }}
                      aria-hidden="true"
                    />
                    {house.name}
                  </span>
                  <span className="font-semibold text-muted-foreground tabular-nums">
                    {house.points.toLocaleString()} pts
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Sub-Filter Bar */}
          <div className="flex flex-col gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-display-condensed text-2xl font-extrabold tracking-tight text-foreground">
                {activeTab === 'overall'
                  ? 'Department Overall Standings'
                  : HOUSE_CONFIG[activeTab].label}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeTab === 'overall'
                  ? 'Live seasonal ranking across all four specialization houses'
                  : HOUSE_CONFIG[activeTab].specialty}
              </p>
            </div>

            <SegmentedToggleButton
              size="sm"
              options={HOUSE_FILTER_OPTIONS}
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as HouseTab)}
              aria-label="Filter standings by house"
            />
          </div>

          {/* Leaderboard Body */}
          <div className="bg-background/55 p-4 sm:p-6">
            {isLeaderboardLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="flex h-52 flex-col items-center justify-center rounded-2xl border border-border bg-card p-5"
                  >
                    <div className="mb-3 size-14 animate-pulse rounded-full bg-secondary" />
                    <div className="mb-2 h-3.5 w-28 animate-pulse rounded-full bg-secondary" />
                    <div className="h-3 w-16 animate-pulse rounded-full bg-secondary/70" />
                  </div>
                ))}
              </div>
            ) : top3.length > 0 ? (
              <>
                <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
                  {top3.map((student, idx) => {
                    const houseMeta = HOUSE_CONFIG[student.house] ?? HOUSE_CONFIG.RED;
                    const isFirst = idx === 0;
                    const rankDelta = (student.previousRank || student.rank) - student.rank;

                    return (
                      <Link
                        key={student.id}
                        to={`/profile/${student.id}`}
                        className={`group flex flex-col justify-between rounded-2xl border p-5 transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 ${
                          isFirst
                            ? 'border-[#FF5400]/45 bg-card shadow-[0_12px_28px_-12px_rgba(255,84,0,0.22)] md:order-2'
                            : idx === 1
                              ? 'border-border bg-card md:order-1'
                              : 'border-border bg-card md:order-3'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                              isFirst
                                ? 'bg-[#FF5400] text-white'
                                : 'border border-border bg-secondary text-foreground'
                            }`}
                          >
                            #{student.rank}
                          </span>

                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${houseMeta.badgeClass}`}
                          >
                            {houseMeta.shortName} House
                          </span>
                        </div>

                        <div className="my-4 flex items-center gap-3.5">
                          <img
                            src={getAvatarUrl(student.id, student.name, student.avatar)}
                            alt={student.name}
                            className="size-13 shrink-0 rounded-full border border-border bg-secondary object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-sans text-base font-bold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:group-hover:text-[#FF5400]">
                              {student.name}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {rankDelta > 0 ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                  <TrendingUp className="size-3" /> +{rankDelta} this term
                                </span>
                              ) : rankDelta < 0 ? (
                                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                                  <TrendingDown className="size-3" /> {rankDelta} this term
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <Minus className="size-3" /> Steady rank
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between border-t border-border pt-3">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                            Term Points
                          </span>
                          <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                            {student.points.toLocaleString()}{' '}
                            <span className="text-xs font-medium text-muted-foreground">pts</span>
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {runnersUp.length > 0 && (
                  <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                    {runnersUp.map((entry) => {
                      const houseMeta = HOUSE_CONFIG[entry.house] ?? HOUSE_CONFIG.RED;
                      const delta = (entry.previousRank || entry.rank) - entry.rank;
                      return (
                        <Link
                          key={entry.id}
                          to={`/profile/${entry.id}`}
                          className="group flex items-center justify-between gap-4 px-4 py-3 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/50"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex w-8 shrink-0 justify-center font-mono text-xs font-bold text-muted-foreground tabular-nums">
                              #{entry.rank}
                            </span>
                            <img
                              src={getAvatarUrl(entry.id, entry.name, entry.avatar)}
                              alt={entry.name}
                              className="size-8 shrink-0 rounded-full border border-border bg-secondary object-cover"
                            />
                            <span className="truncate text-sm font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:group-hover:text-[#FF5400]">
                              {entry.name}
                            </span>
                            <span
                              className={`hidden sm:inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${houseMeta.badgeClass}`}
                            >
                              {houseMeta.shortName}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-nums">
                            <span className="font-bold text-foreground">
                              {entry.points.toLocaleString()} pts
                            </span>
                            <span className="w-6 text-right">
                              {delta > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400">+{delta}</span>
                              ) : delta < 0 ? (
                                <span className="text-rose-600 dark:text-rose-400">{delta}</span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
                <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-secondary text-[#FF5400]">
                  <Award01Icon size={22} />
                </span>
                <p className="font-sans text-base font-semibold text-foreground">
                  {activeTab === 'overall'
                    ? 'Term standings are ready for the first verified submissions'
                    : `No students ranked in ${HOUSE_CONFIG[activeTab].shortName} House yet`}
                </p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Points populate automatically from linked GitHub, HackTheBox, and Codeforces accounts or faculty-approved CTF and certification proofs.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Two26ActionPill to="/login" variant="ink" size="sm">
                    Claim student dossier
                  </Two26ActionPill>
                  <Two26ActionPill to="/leaderboard" variant="surface" size="sm">
                    Open full leaderboard
                  </Two26ActionPill>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <span className="font-mono text-muted-foreground">
                Seasonal ledger resets each academic term • Click any student to inspect their dossier
              </span>
              <Link
                to="/leaderboard"
                className="font-sans font-semibold text-[#FF5400] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline"
              >
                Explore full department leaderboard →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: DOSSIER SPECIMEN */}
      {previewMode === 'dossier' && (
        <div className="grid grid-cols-1 items-center gap-8 bg-background/55 p-6 sm:p-8 lg:grid-cols-12">
          <div className="flex justify-center lg:col-span-5">
            <StackedCardsEffect
              cards={DOSSIER_SPECIMEN_DECK}
              featuredCard={
                entries[0]
                  ? {
                      id: entries[0].id,
                      badge: `${entries[0].house} HOUSE • RANK #${entries[0].rank}`,
                      title: entries[0].name,
                      subtitle: 'Live Verified Student Dossier',
                      description:
                        'Public proof-of-work record compiling synced platform activity, seasonal house contributions, and anchored certificates.',
                      meta: `${entries[0].points.toLocaleString()} PTS`,
                      accentColor: HOUSE_CONFIG[entries[0].house]?.hex ?? '#FF5400',
                      tags: ['Synced Handles', 'Term Ledger', 'SHA-256 Proof'],
                      avatarText: entries[0].name.slice(0, 2).toUpperCase(),
                    }
                  : DOSSIER_SPECIMEN_DECK[0]
              }
              className="max-w-sm"
            />
          </div>

          <div className="space-y-5 lg:col-span-7">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#FF5400]">
                Proof-of-Work Dossier Structure
              </span>
              <h3 className="mt-1 font-display-condensed text-3xl sm:text-4xl font-extrabold text-foreground">
                One verifiable page per student. Zero resume guesswork.
              </h3>
              <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
                Instead of static PDFs, every student profile separates seasonal house points from permanent technical achievements so recruiters and faculty see real output.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <IdVerifiedIcon size={16} />
                </div>
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  6 Live Syncs
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  GitHub commits, HTB roots, Codeforces rating, TryHackMe, LeetCode, and GFG stats.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <FileCheckIcon size={16} />
                </div>
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  Audited Deltas
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Every +pts or -pts entry logs a rubric reason and teacher sign-off timestamp.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <ShieldCheckIcon size={16} />
                </div>
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  0 PII Anchors
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  High-tier certifications export a SHA-256 verification link backed by Polygon Amoy.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Two26ActionPill to="/hall-of-fame" variant="ink" size="md">
                Browse student spotlight
              </Two26ActionPill>
              <Two26ActionPill to="/leaderboard" variant="surface" size="md">
                Inspect live dossiers
              </Two26ActionPill>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: IMMUTABLE NOTARY CHECK */}
      {previewMode === 'notary' && (
        <div className="grid grid-cols-1 items-center gap-6 bg-background/55 p-6 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TerminalLogCard
              title="cryptid-notary — polygon-amoy"
              lines={NOTARY_TERMINAL_LINES}
              status="POLYGON AMOY RPC • ZERO PII ON-CHAIN"
              footerSlot={
                <span className="font-mono text-[10px] text-[#A39B94] tabular-nums">
                  SHA-256 Deterministic Digest
                </span>
              }
            />
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1 font-mono text-[11px] font-semibold text-foreground">
              <QrCodeScanIcon size={14} className="text-[#FF5400]" />
              <span>Recruiter Credential Check</span>
            </div>

            <h3 className="font-display-condensed text-2xl sm:text-3xl font-extrabold text-foreground">
              Verify an achievement UUID independently.
            </h3>

            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              External recruiters never need a Cryptid login. Paste any credential UUID from a student&apos;s dossier or resume to compare the campus digest against the Polygon Amoy notary contract.
            </p>

            <form onSubmit={handleVerifySubmit} className="space-y-3 pt-1">
              <div>
                <label
                  htmlFor="hero-notary-uuid"
                  className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Credential or Achievement UUID
                </label>
                <input
                  id="hero-notary-uuid"
                  type="text"
                  value={credentialUuid}
                  onChange={(e) => setCredentialUuid(e.target.value)}
                  placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-[#FF5400] focus-visible:ring-2 focus-visible:ring-[#FF5400]/25 tabular-nums"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Two26ActionPill type="submit" variant="vermilion" size="md">
                  {credentialUuid.trim() ? 'Verify UUID now' : 'Open Notary Verifier'}
                </Two26ActionPill>
                <Link
                  to="/verify"
                  className="px-2 font-mono text-xs font-semibold text-muted-foreground underline-offset-4 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-foreground hover-fine:hover:underline"
                >
                  How zero-PII hashing works →
                </Link>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
