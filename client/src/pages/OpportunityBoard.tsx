import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { AlertCircle, Plus, RefreshCw, Telescope, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { OpportunityCard } from '../components/OpportunityCard';
import { AchievementModal } from '../components/AchievementModal';
import type { OpportunityType, House } from 'shared';
import { cn } from '../lib/utils';
import { getHousePalette, HOUSE_LIST, HOUSE_PALETTE } from '@/lib/houses';
import {
  CryptidCipherLoader,
  SegmentedToggleButton,
  SpotlightBar,
  type SegmentedOptionItem,
} from '@/components/opensourceui';
import { Compass01Icon, FireIcon, TrophyIcon } from '@/components/icons/huge';

type Tab = 'ALL' | House | 'MY_BOOKMARKS';

const HOUSE_TAGLINES: Record<House, string> = {
  RED: 'Offensive security · CTFs, bug bounties, and red-team labs.',
  BLUE: 'Defensive security · SOC drills, DFIR challenges, and SIEM labs.',
  GREEN: 'DevSecOps · Cloud hardening, secure coding, and hackathons.',
  PURPLE: 'Threat intel · Cryptography, OSINT, and security research.',
};

interface BookmarkRecord {
  opportunityId: string;
  lookingForTeammate: boolean;
  opportunity?: Record<string, unknown>;
}

interface HouseLeaderboardMember {
  id: string;
  name: string;
  points: number;
}

interface HouseStandingRecord {
  house?: string;
  name: string;
  rank?: number;
  points: number;
}

export function OpportunityBoard() {
  const { user, hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const paramHouse = searchParams.get('house')?.trim().toUpperCase();
    if (
      paramHouse === 'RED' ||
      paramHouse === 'BLUE' ||
      paramHouse === 'GREEN' ||
      paramHouse === 'PURPLE'
    ) {
      return paramHouse;
    }
    if (paramHouse === 'ALL') return 'ALL';
    return user?.role === 'STUDENT' && user?.house ? (user.house as House) : 'ALL';
  });
  const [typeFilter, setTypeFilter] = useState<OpportunityType | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [proofOpportunity, setProofOpportunity] = useState<{
    id: string;
    title: string;
    type?: string;
  } | null>(null);

  const handleTabChange = (nextTab: Tab) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (
      nextTab === 'RED' ||
      nextTab === 'BLUE' ||
      nextTab === 'GREEN' ||
      nextTab === 'PURPLE'
    ) {
      nextParams.set('house', nextTab);
    } else {
      nextParams.delete('house');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const isStudent = user?.role === 'STUDENT';

  const dashboardHouse: House | 'ALL' = ['RED', 'BLUE', 'GREEN', 'PURPLE'].includes(
    activeTab,
  )
    ? (activeTab as House)
    : 'ALL';

  const getQueryParams = () => {
    const params: Record<string, string> = {};
    if (typeFilter !== 'ALL') params.type = typeFilter;
    if (activeTab !== 'ALL' && activeTab !== 'MY_BOOKMARKS') {
      params.house = activeTab;
    }
    return params;
  };

  const endpoint =
    activeTab === 'MY_BOOKMARKS' ? '/opportunities/my-bookmarks' : '/opportunities';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['opportunities', activeTab, typeFilter],
    queryFn: async () => {
      const res = await api.get(endpoint, { params: getQueryParams() });
      return res.data;
    },
  });

  const { data: bookmarksData } = useQuery({
    queryKey: ['opportunities', 'bookmarks'],
    queryFn: async () => {
      const res = await api.get('/opportunities/my-bookmarks');
      return (res.data.bookmarks || []) as BookmarkRecord[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: houseLeaderboard } = useQuery({
    queryKey: ['leaderboard', 'house', dashboardHouse],
    queryFn: async () => {
      const res = await api.get(`/leaderboard/house/${dashboardHouse}`);
      return (res.data.leaderboard || []) as HouseLeaderboardMember[];
    },
    enabled: dashboardHouse !== 'ALL',
  });

  const { data: hallOfFame } = useQuery({
    queryKey: ['leaderboard', 'hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return (res.data.houseStandings || []) as HouseStandingRecord[];
    },
  });

  const opportunities = useMemo(() => {
    const raw: Array<
      Record<string, unknown> & { id: string; title: string; description?: string }
    > =
      activeTab === 'MY_BOOKMARKS'
        ? (data?.bookmarks || []).map((b: BookmarkRecord) => ({
            ...(b.opportunity || {}),
            _bookmark: b,
          }))
        : data?.opportunities || [];

    if (!searchQuery.trim()) return raw;
    const q = searchQuery.toLowerCase();
    return raw.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q)),
    );
  }, [activeTab, data, searchQuery]);

  const bookmarkedState = useMemo(
    () =>
      new Map<string, boolean>(
        (bookmarksData || []).map((b) => [b.opportunityId, b.lookingForTeammate]),
      ),
    [bookmarksData],
  );

  const savedCount = bookmarksData?.length ?? 0;

  const segmentedOptions: readonly SegmentedOptionItem[] = useMemo(() => {
    if (isStudent && user?.house) {
      const studentHouse = user.house as House;
      const otherHouses = (['RED', 'BLUE', 'GREEN', 'PURPLE'] as House[]).filter(
        (h) => h !== studentHouse,
      );
      return [
        {
          value: studentHouse,
          label: 'My House',
          accentColor: HOUSE_PALETTE[studentHouse].color,
        },
        { value: 'ALL', label: 'All houses' },
        ...otherHouses.map((h) => ({
          value: h,
          label: HOUSE_PALETTE[h].shortName,
          accentColor: HOUSE_PALETTE[h].color,
        })),
        {
          value: 'MY_BOOKMARKS',
          label: 'Saved',
          count: savedCount > 0 ? savedCount : undefined,
        },
      ];
    }

    return [
      { value: 'ALL', label: 'All houses' },
      { value: 'RED', label: 'Red', accentColor: HOUSE_PALETTE.RED.color },
      { value: 'BLUE', label: 'Blue', accentColor: HOUSE_PALETTE.BLUE.color },
      { value: 'GREEN', label: 'Green', accentColor: HOUSE_PALETTE.GREEN.color },
      { value: 'PURPLE', label: 'Purple', accentColor: HOUSE_PALETTE.PURPLE.color },
      {
        value: 'MY_BOOKMARKS',
        label: 'Saved',
        count: savedCount > 0 ? savedCount : undefined,
      },
    ];
  }, [isStudent, user?.house, savedCount]);

  const types: { id: OpportunityType | 'ALL'; label: string }[] = [
    { id: 'ALL', label: 'All categories' },
    { id: 'BUG_BOUNTY', label: 'Bug bounty' },
    { id: 'CTF', label: 'CTF' },
    { id: 'HACKATHON', label: 'Hackathon' },
    { id: 'INTERNSHIP', label: 'Internship' },
    { id: 'WORKSHOP', label: 'Workshop' },
    { id: 'CERT_DISCOUNT', label: 'Cert discount' },
    { id: 'OTHER', label: 'Other' },
  ];

  const sortedStandings = useMemo(() => {
    const raw = [...(hallOfFame || [])];
    if (raw.every((h) => typeof h.rank === 'number')) {
      return raw;
    }
    return raw.sort((a, b) => (b.points || 0) - (a.points || 0));
  }, [hallOfFame]);

  const currentHouseIndex =
    dashboardHouse !== 'ALL'
      ? sortedStandings.findIndex(
          (h) => (h.house ?? h.name).toUpperCase() === dashboardHouse,
        )
      : -1;
  const currentHouseStandings =
    currentHouseIndex >= 0 ? sortedStandings[currentHouseIndex] : undefined;
  const currentHouseRank =
    currentHouseStandings?.rank ?? (currentHouseIndex >= 0 ? currentHouseIndex + 1 : null);
  const housePalette =
    dashboardHouse !== 'ALL' ? getHousePalette(dashboardHouse) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 font-sans">
      {/* ── Architectural Obsidian Header ─────────────────────────────────── */}
      <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0A09] px-6 py-8 text-[#F4EFEA] sm:px-10 sm:py-10">
        {housePalette ? (
          <>
            <img
              src={housePalette.artwork}
              alt=""
              aria-hidden="true"
              style={{ objectPosition: housePalette.artworkPosition }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-88"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/90 via-[#0B0A09]/56 to-[#0B0A09]/18"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/40 to-[#0B0A09]/14"
            />
            <div
              aria-hidden="true"
              style={{ backgroundColor: housePalette.darkHex }}
              className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
            />
          </>
        ) : (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid grid-cols-4 divide-x divide-white/10 opacity-68"
            >
              {HOUSE_LIST.map((house) => (
                <div key={house.id} className="relative h-full w-full overflow-hidden">
                  <img
                    src={house.artwork}
                    alt=""
                    style={{ objectPosition: house.artworkPosition }}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/90 via-[#0B0A09]/62 to-[#0B0A09]/26"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/90 via-[#0B0A09]/42 to-[#0B0A09]/20"
            />
          </>
        )}

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {housePalette ? (
                <span
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: housePalette.darkHex }}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-[2px]"
                    style={{ backgroundColor: housePalette.darkHex }}
                  />
                  <span>
                    {housePalette.code} &middot; {housePalette.shortName} House
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                  <Compass01Icon size={14} className="text-[#FF7A38]" />
                  SECE Cybersecurity &middot; Opportunities
                </span>
              )}
            </div>

            <h1 className="font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA] sm:text-5xl">
              {housePalette ? (
                <>
                  {housePalette.name}{' '}
                  <span className="italic" style={{ color: housePalette.darkHex }}>
                    opportunities.
                  </span>
                </>
              ) : (
                <>
                  <span className="italic text-[#F4EFEA]/85">Opportunities</span>.
                </>
              )}
            </h1>

            <p className="max-w-[58ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
              {dashboardHouse !== 'ALL'
                ? HOUSE_TAGLINES[dashboardHouse]
                : 'CTFs, bug bounties, internships, and cert discounts across all four houses. Find teammates and log completions.'}
            </p>
          </div>

          {hasPermission('opportunities:manage') ? (
            <div className="shrink-0">
              <RouterLink
                to="/opportunities/new"
                className="inline-flex items-center gap-2 rounded-full bg-[#F4EFEA] px-5 py-2.5 font-sans text-sm font-semibold text-[#100F0E] transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98]"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span>Post opportunity</span>
              </RouterLink>
            </div>
          ) : null}
        </div>
      </header>

      {/* ── Main Layout: Sidebar + Opportunity Feed ───────────────────────── */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {dashboardHouse !== 'ALL' && housePalette ? (
          <aside className="w-full lg:w-[300px] shrink-0 flex flex-col gap-5">
            {/* Live House Standing Card */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrophyIcon size={16} className="text-[#FF5400]" />
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    House Cup Standing
                  </h2>
                </div>
                {currentHouseRank !== null ? (
                  <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground tabular-nums">
                    Rank #{currentHouseRank}
                  </span>
                ) : null}
              </div>

              <div>
                <span
                  className="font-display-condensed text-4xl font-bold tracking-tight tabular-nums"
                  style={{ color: housePalette.color }}
                >
                  {(currentHouseStandings?.points ?? 0).toLocaleString()}
                </span>
                <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                  term pts
                </span>
              </div>

              <RouterLink
                to={`/leaderboard?house=${dashboardHouse.toLowerCase()}`}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 -mx-3 font-mono text-xs font-semibold text-[#C2410C] dark:text-[#FF7A38] transition-colors duration-150 hover-fine:hover:bg-[#FF5400]/10 hover-fine:hover:underline"
              >
                View full House Cup ↗
              </RouterLink>
            </div>

            {/* Top House Students Card */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <FireIcon size={16} className="text-[#FF5400]" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Top {housePalette.shortName} Students
                </h2>
              </div>

              {!houseLeaderboard ? (
                <div className="flex justify-center py-5">
                  <CryptidCipherLoader
                    size="sm"
                    phrases={['Loading students…']}
                  />
                </div>
              ) : houseLeaderboard.length === 0 ? (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  No points recorded this term yet.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {houseLeaderboard.slice(0, 5).map((member, idx) => (
                    <RouterLink
                      key={member.id}
                      to={`/profile/${member.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums',
                            idx === 0
                              ? 'bg-[#FF5400]/15 text-[#C2410C] dark:text-[#FF7A38]'
                              : 'bg-secondary text-muted-foreground',
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {member.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                        {member.points.toLocaleString()} pts
                      </span>
                    </RouterLink>
                  ))}
                </div>
              )}
            </div>
          </aside>
        ) : null}

        {/* Main Opportunity Feed */}
        <section aria-label="Opportunity feed" className="min-w-0 flex-1 w-full flex flex-col gap-5">
          {/* Controls Panel: SegmentedToggleButton + SpotlightBar + Category Pills */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <SegmentedToggleButton
                size="md"
                className="[&_button]:min-h-9"
                options={segmentedOptions}
                value={activeTab}
                onValueChange={(val) => handleTabChange(val as Tab)}
              />

              <div className="w-full xl:max-w-xs">
                <SpotlightBar
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  placeholder="Search opportunities…"
                />
              </div>
            </div>

            {activeTab !== 'MY_BOOKMARKS' ? (
              <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Filter by category">
                {types.map((type) => {
                  const isActive = typeFilter === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setTypeFilter(type.id)}
                      className={cn(
                        'inline-flex min-h-9 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
                        isActive
                          ? 'border-transparent bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E]'
                          : 'border-border bg-secondary/45 text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground',
                      )}
                    >
                      {type.label}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Live Results Count & Active Filter Chips */}
            {!isLoading && !isError ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3 text-xs">
                <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                  Showing {opportunities.length}{' '}
                  {opportunities.length === 1 ? 'opportunity' : 'opportunities'}
                </span>

                {activeTab !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => handleTabChange('ALL')}
                    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border border-border bg-secondary/65 px-2.5 text-[11px] font-semibold text-foreground hover-fine:hover:bg-secondary"
                  >
                    <span>
                      {activeTab === 'MY_BOOKMARKS'
                        ? 'Saved'
                        : `${HOUSE_PALETTE[activeTab].shortName} House`}
                    </span>
                    <X size={12} aria-hidden="true" />
                  </button>
                ) : null}

                {typeFilter !== 'ALL' && activeTab !== 'MY_BOOKMARKS' ? (
                  <button
                    type="button"
                    onClick={() => setTypeFilter('ALL')}
                    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border border-border bg-secondary/65 px-2.5 text-[11px] font-semibold text-foreground hover-fine:hover:bg-secondary"
                  >
                    <span>
                      {types.find((t) => t.id === typeFilter)?.label ?? typeFilter}
                    </span>
                    <X size={12} aria-hidden="true" />
                  </button>
                ) : null}

                {searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border border-border bg-secondary/65 px-2.5 text-[11px] font-semibold text-foreground hover-fine:hover:bg-secondary"
                  >
                    <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                    <X size={12} aria-hidden="true" />
                  </button>
                ) : null}

                {(activeTab !== 'ALL' || typeFilter !== 'ALL' || searchQuery.trim() !== '') ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleTabChange('ALL');
                      setTypeFilter('ALL');
                      setSearchQuery('');
                    }}
                    className="ml-auto inline-flex min-h-7 cursor-pointer items-center rounded-full px-2.5 font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FF7A38] hover-fine:hover:bg-[#FF5400]/10"
                  >
                    Clear all
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Opportunities Grid */}
          {isLoading ? (
            <div className="flex justify-center py-16">
              <CryptidCipherLoader
                label="Opportunities"
                phrases={[
                  'Loading opportunities…',
                ]}
              />
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center rounded-2xl border border-house-red/30 bg-card py-14 px-6 text-center"
            >
              <span className="mb-3 inline-flex size-11 items-center justify-center rounded-xl border border-house-red/30 bg-house-red/10 text-house-red">
                <AlertCircle size={20} />
              </span>
              <h3 className="font-display-condensed text-2xl font-bold text-foreground">
                Could not load opportunities.
              </h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                The opportunities feed did not respond. Check your connection and try again.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white transition-opacity duration-150 hover-fine:hover:opacity-90 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : opportunities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card py-16 px-6 text-center flex flex-col items-center">
              <Telescope size={40} className="mb-3 text-muted-foreground/45" />
              <h3 className="font-display-condensed text-2xl font-bold text-foreground">
                No matching <span className="italic text-muted-foreground">opportunities</span>.
              </h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-md">
                {activeTab === 'MY_BOOKMARKS'
                  ? 'No saved opportunities yet. Bookmark any opportunity to keep it here.'
                  : 'No opportunities match your filters. Reset filters or post a new one.'}
              </p>
              {activeTab === 'MY_BOOKMARKS' ? (
                <button
                  type="button"
                  onClick={() => {
                    handleTabChange('ALL');
                    setTypeFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white transition-opacity duration-150 hover-fine:hover:opacity-90 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  Browse all opportunities
                </button>
              ) : typeFilter !== 'ALL' || searchQuery.trim() !== '' || activeTab !== 'ALL' ? (
                <button
                  type="button"
                  onClick={() => {
                    handleTabChange('ALL');
                    setTypeFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border bg-secondary px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary/80"
                >
                  Reset filters
                </button>
              ) : null}
            </div>
          ) : (
            <div
              className={cn(
                'grid gap-5 items-stretch',
                dashboardHouse === 'ALL'
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2',
              )}
            >
              {opportunities.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp as never}
                  isBookmarked={bookmarkedState.has(opp.id)}
                  isLookingForTeammate={Boolean(bookmarkedState.get(opp.id))}
                  userRole={user!.role}
                  onSubmitProof={() =>
                    setProofOpportunity({
                      id: opp.id,
                      title: opp.title,
                      type: typeof opp.type === 'string' ? opp.type : undefined,
                    })
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {proofOpportunity ? (
        <AchievementModal
          onClose={() => setProofOpportunity(null)}
          onSuccess={() => setProofOpportunity(null)}
          opportunityId={proofOpportunity.id}
          initialTitle={`[Opportunity] ${proofOpportunity.title}`}
          initialCategory={proofOpportunity.type}
        />
      ) : null}
    </div>
  );
}
