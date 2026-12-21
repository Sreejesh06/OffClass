import { useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../../lib/api';
import { extractCredentialId } from '@/lib/credentialId';
import {
  HOUSE_LIST,
  HOUSE_PALETTE,
  resolveHousePalette,
  type HouseUpperKey,
} from '@/lib/houses';
import { IsometricNotaryPipeline } from '@/components/isometric';
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
  SegmentedToggleButton,
  StackedCardsEffect,
  Two26ActionPill,
  type StackedCardItem,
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
type HouseTab = 'overall' | HouseUpperKey;

interface LeaderboardEntry {
  id: string;
  rank: number;
  previousRank: number;
  name: string;
  house: HouseUpperKey;
  points: number;
  avatar: string | null;
}

interface RawHouseStanding {
  house?: string;
  name: string;
  rank?: number;
  isTied?: boolean;
  points: number;
  avgPointsPerMember?: number;
  memberCount?: number;
}

const PREVIEW_MODE_OPTIONS = [
  { value: 'standings', label: 'House Cup & Top Students' },
  { value: 'dossier', label: 'Student Profile' },
  { value: 'notary', label: 'Verify Credential' },
] as const;

const HOUSE_FILTER_OPTIONS = [
  { value: 'overall', label: 'Overall', accentColor: '#FF5400' },
  { value: 'RED', label: 'Red', accentColor: HOUSE_PALETTE.RED.color },
  { value: 'BLUE', label: 'Blue', accentColor: HOUSE_PALETTE.BLUE.color },
  { value: 'GREEN', label: 'Green', accentColor: HOUSE_PALETTE.GREEN.color },
  { value: 'PURPLE', label: 'Purple', accentColor: HOUSE_PALETTE.PURPLE.color },
] as const;

const DOSSIER_SPECIMEN_DECK: readonly StackedCardItem[] = [
  {
    id: 'dossier-primary',
    badge: 'STUDENT PROFILE',
    title: 'Public Student Profile',
    subtitle: 'Linked Accounts + Faculty Review',
    description:
      'Every student builds a public profile combining linked platform stats, semester house points, and verified certificates.',
    meta: '5 PLATFORMS',
    accentColor: '#FF5400',
    tags: ['GitHub', 'HackTheBox', 'Codeforces', 'Certificates'],
    avatarText: 'SP',
  },
  {
    id: 'dossier-layer-2',
    title: 'Semester House Cup',
    meta: 'TERM RESET',
  },
  {
    id: 'dossier-layer-3',
    title: 'Verified Certificates',
    meta: 'SHAREABLE',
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

  // 1. Real-time Leaderboard query
  const {
    data: leaderboardData,
    isLoading: isLeaderboardLoading,
    isError: isLeaderboardError,
  } = useQuery({
    queryKey: ['hero-leaderboard', activeTab],
    queryFn: async () => {
      const endpoint =
        activeTab === 'overall'
          ? '/leaderboard/overall'
          : `/leaderboard/house/${activeTab}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    retry: 1,
    staleTime: 30 * 1000,
  });

  // 2. Real-time House Cup Standings query
  const {
    data: hallOfFameData,
    isLoading: isHousesLoading,
    isError: isHousesError,
  } = useQuery({
    queryKey: ['hero-hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return res.data;
    },
    retry: 1,
    staleTime: 60 * 1000,
  });

  const houseStandings = useMemo(() => {
    const rawList: RawHouseStanding[] = Array.isArray(hallOfFameData?.houseStandings)
      ? hallOfFameData.houseStandings
      : [];

    const byKey = new Map(
      HOUSE_LIST.map((house) => {
        const match = rawList.find(
          (item) =>
            item.house?.toUpperCase() === house.upperKey ||
            item.name?.toLowerCase() === house.shortName.toLowerCase() ||
            item.name?.toLowerCase() === house.name.toLowerCase(),
        );
        return [
          house.upperKey,
          {
            key: house.upperKey,
            name: house.shortName,
            token: house.color,
            rank: typeof match?.rank === 'number' ? match.rank : 1,
            isTied: Boolean(match?.isTied),
            points: Math.max(0, Number(match?.points ?? 0)),
            avgPointsPerMember:
              match?.avgPointsPerMember !== undefined
                ? Number(match.avgPointsPerMember)
                : undefined,
            memberCount:
              match?.memberCount !== undefined
                ? Number(match.memberCount)
                : undefined,
          },
        ] as const;
      }),
    );

    const orderedKeys: HouseUpperKey[] = [];
    for (const item of rawList) {
      const matched = HOUSE_LIST.find(
        (h) =>
          item.house?.toUpperCase() === h.upperKey ||
          item.name?.toLowerCase() === h.shortName.toLowerCase() ||
          item.name?.toLowerCase() === h.name.toLowerCase(),
      );
      if (matched && !orderedKeys.includes(matched.upperKey)) {
        orderedKeys.push(matched.upperKey);
      }
    }
    for (const h of HOUSE_LIST) {
      if (!orderedKeys.includes(h.upperKey)) {
        orderedKeys.push(h.upperKey);
      }
    }

    const normalized = HOUSE_LIST.map((h) => byKey.get(h.upperKey)!);
    const sorted = orderedKeys.map((key) => byKey.get(key)!);
    const total = sorted.reduce((sum, item) => sum + item.points, 0);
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
    const cleaned = extractCredentialId(credentialUuid);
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

  const activeHouseEntry =
    activeTab === 'overall' ? null : HOUSE_PALETTE[activeTab];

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
              <span
                className="size-1.5 shrink-0 rounded-full bg-[var(--house-green)]"
                aria-hidden="true"
              />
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
                <span className="font-display-condensed text-lg font-bold tracking-tight text-foreground">
                  Inter-house cup <span className="italic text-[#FF5400]">standings</span>
                </span>
                {isHousesLoading && !isHousesError ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    <CryptidStrobeSpinner size={12} className="text-[#FF5400]" aria-hidden />
                    <span>Syncing standings…</span>
                  </span>
                ) : houseStandings.leader ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tabular-nums">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: houseStandings.leader.token }}
                      aria-hidden="true"
                    />
                    {houseStandings.leader.isTied
                      ? `Tied at #1 (${houseStandings.leader.points.toLocaleString()} pts)`
                      : `${houseStandings.leader.name} House leads (${houseStandings.leader.points.toLocaleString()} pts)`}
                  </span>
                ) : (
                  <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                    Term ledger open • 0 pts recorded
                  </span>
                )}
              </div>

              <span className="shrink-0 whitespace-nowrap font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {houseStandings.total.toLocaleString()} roster-balanced cup pts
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

            {/* Ranked 4-House Legend */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {houseStandings.sorted.map((house) => (
                <button
                  key={house.key}
                  type="button"
                  onClick={() => setActiveTab(house.key)}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-secondary/45 px-3 py-1.5 text-left font-mono text-xs transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    {houseStandings.hasPoints ? (
                      <span className="text-[10px] font-bold text-muted-foreground tabular-nums">
                        #{house.rank}
                      </span>
                    ) : null}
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
              <h3 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground">
                {activeHouseEntry
                  ? `${activeHouseEntry.name} • ${activeHouseEntry.mascot}`
                  : 'Department overall standings'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeHouseEntry
                  ? `${activeHouseEntry.subtitle} • ${activeHouseEntry.domain}`
                  : 'Live seasonal ranking across all four specialization houses'}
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
            {isLeaderboardLoading && !isLeaderboardError ? (
              <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-border bg-card p-8">
                <CryptidCipherLoader
                  size="sm"
                  label="Seasonal Ledger"
                  phrases={[
                    'Syncing live house standings…',
                    'Verifying student rankings…',
                  ]}
                />
              </div>
            ) : top3.length > 0 ? (
              <>
                <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
                  {top3.map((student, idx) => {
                    const houseMeta = resolveHousePalette(student.house);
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
                            style={{
                              borderColor: houseMeta.border,
                              backgroundColor: houseMeta.surface,
                              color: houseMeta.color,
                            }}
                            className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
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
                                <span className="inline-flex items-center gap-1 text-[var(--house-green)]">
                                  <TrendingUp className="size-3" /> +{rankDelta} this term
                                </span>
                              ) : rankDelta < 0 ? (
                                <span className="inline-flex items-center gap-1 text-[var(--house-red)]">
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
                      const houseMeta = resolveHousePalette(entry.house);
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
                              style={{
                                borderColor: houseMeta.border,
                                backgroundColor: houseMeta.surface,
                                color: houseMeta.color,
                              }}
                              className="hidden sm:inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase"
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
                                <span className="text-[var(--house-green)]">+{delta}</span>
                              ) : delta < 0 ? (
                                <span className="text-[var(--house-red)]">{delta}</span>
                              ) : (
                                <span className="text-muted-foreground">-</span>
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
                  {activeHouseEntry
                    ? `No students ranked in ${activeHouseEntry.name} yet`
                    : 'Term standings are ready for the first verified submissions'}
                </p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Points populate automatically from linked GitHub, HackTheBox, and Codeforces accounts or faculty-approved CTF and certification proofs.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Two26ActionPill to="/login" variant="ink" size="sm">
                    Open your profile
                  </Two26ActionPill>
                  <Two26ActionPill to="/leaderboard" variant="surface" size="sm">
                    Open full leaderboard
                  </Two26ActionPill>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <span className="font-mono text-muted-foreground">
                Standings reset each semester · Click any student to view their profile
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
                      subtitle: 'Verified Student Profile',
                      description:
                        'Public student profile combining linked platform activity, semester house points, and teacher-approved certificates.',
                      meta: `${entries[0].points.toLocaleString()} PTS`,
                      accentColor: resolveHousePalette(entries[0].house).color,
                      tags: ['Linked Accounts', 'House Cup', 'Verified Certs'],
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
                Student Profile Structure
              </span>
              <h3 className="mt-1 font-display-condensed text-3xl sm:text-4xl font-bold text-foreground">
                One verifiable page per student.{' '}
                <span className="italic text-[#FF5400]">Zero</span> resume guesswork.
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
                  Auto Account Sync
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  GitHub commits, HackTheBox progress, Codeforces rating, LeetCode, and GFG stats.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <FileCheckIcon size={16} />
                </div>
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  Clear Point History
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Every point added or spent shows the exact reason and faculty approval date.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
                  <ShieldCheckIcon size={16} />
                </div>
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  Shareable Certificates
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Approved certificates include a public verification link recruiters can check anytime.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Two26ActionPill to="/hall-of-fame" variant="ink" size="md">
                Browse Hall of Fame
              </Two26ActionPill>
              <Two26ActionPill to="/leaderboard" variant="surface" size="md">
                View student profiles
              </Two26ActionPill>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: IMMUTABLE NOTARY CHECK */}
      {previewMode === 'notary' && (
        <div className="grid grid-cols-1 items-start gap-6 bg-background/55 p-6 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <IsometricNotaryPipeline compact defaultSimulatorOpen={false} />
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1 font-mono text-[11px] font-semibold text-foreground">
              <QrCodeScanIcon size={14} className="text-[#FF5400]" />
              <span>Certificate Check</span>
            </div>

            <h3 className="font-display-condensed text-2xl sm:text-3xl font-bold text-foreground">
              Verify any certificate ID{' '}
              <span className="italic text-[#FF5400]">in seconds</span>.
            </h3>

            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              Recruiters do not need a login. Paste any certificate ID from a student&apos;s profile or resume to confirm it was officially approved by the department.
            </p>

            <form onSubmit={handleVerifySubmit} className="space-y-3 pt-1">
              <div>
                <label
                  htmlFor="hero-notary-uuid"
                  className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Certificate or Achievement ID
                </label>
                <input
                  id="hero-notary-uuid"
                  type="text"
                  value={credentialUuid}
                  onChange={(e) => setCredentialUuid(e.target.value)}
                  placeholder="Paste certificate ID here"
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-[#FF5400] focus-visible:ring-2 focus-visible:ring-[#FF5400]/25 tabular-nums"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Two26ActionPill type="submit" variant="vermilion" size="md">
                  {credentialUuid.trim() ? 'Check ID now' : 'Open Verifier'}
                </Two26ActionPill>
                <Link
                  to="/verify"
                  className="px-2 font-mono text-xs font-semibold text-muted-foreground underline-offset-4 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-foreground hover-fine:hover:underline"
                >
                  Go to verification page →
                </Link>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
