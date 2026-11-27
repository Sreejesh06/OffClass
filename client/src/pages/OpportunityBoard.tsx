import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { Plus, Telescope } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { OpportunityCard } from '../components/OpportunityCard';
import { AchievementModal } from '../components/AchievementModal';
import type { OpportunityType, House } from 'shared';
import { cn } from '../lib/utils';
import {
  GraphPaperBackground,
  SegmentedToggleButton,
  SpotlightBar,
  Two26ActionPill,
  type SegmentedOptionItem,
} from '@/components/opensourceui';
import { Compass01Icon, FireIcon, TrophyIcon } from '@/components/icons/huge';

type Tab = 'ALL' | House | 'MY_BOOKMARKS';

const HOUSE_META: Record<
  House,
  {
    label: string;
    shortLabel: string;
    cssVar: string;
    hex: string;
    tagline: string;
    pillClass: string;
  }
> = {
  RED: {
    label: 'Red House HQ',
    shortLabel: 'Red',
    cssVar: 'var(--house-red)',
    hex: '#E11D48',
    tagline: 'Offensive Security · Exploit CTFs, bug bounties & red-team labs.',
    pillClass: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  BLUE: {
    label: 'Blue House HQ',
    shortLabel: 'Blue',
    cssVar: 'var(--house-blue)',
    hex: '#2563EB',
    tagline: 'Defensive Security · SOC exercises, DFIR challenges & SIEM workshops.',
    pillClass: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  GREEN: {
    label: 'Green House HQ',
    shortLabel: 'Green',
    cssVar: 'var(--house-green)',
    hex: '#059669',
    tagline: 'DevSecOps · Cloud hardening, secure engineering & hackathons.',
    pillClass:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  PURPLE: {
    label: 'Purple House HQ',
    shortLabel: 'Purple',
    cssVar: 'var(--house-purple)',
    hex: '#7C3AED',
    tagline: 'Threat Intelligence · Cryptography, OSINT & security research.',
    pillClass:
      'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300',
  },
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
  name: string;
  points: number;
}

export function OpportunityBoard() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>(
    user?.role === 'STUDENT' && user?.house ? (user.house as House) : 'ALL',
  );
  const [typeFilter, setTypeFilter] = useState<OpportunityType | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [proofOpportunity, setProofOpportunity] = useState<{
    id: string;
    title: string;
  } | null>(null);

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

  const { data, isLoading } = useQuery({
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
          label: 'My HQ',
          accentColor: HOUSE_META[studentHouse].hex,
        },
        { value: 'ALL', label: 'All houses' },
        ...otherHouses.map((h) => ({
          value: h,
          label: HOUSE_META[h].shortLabel,
          accentColor: HOUSE_META[h].hex,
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
      { value: 'RED', label: 'Red', accentColor: HOUSE_META.RED.hex },
      { value: 'BLUE', label: 'Blue', accentColor: HOUSE_META.BLUE.hex },
      { value: 'GREEN', label: 'Green', accentColor: HOUSE_META.GREEN.hex },
      { value: 'PURPLE', label: 'Purple', accentColor: HOUSE_META.PURPLE.hex },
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

  const sortedStandings = useMemo(
    () =>
      [...(hallOfFame || [])].sort((a, b) => (b.points || 0) - (a.points || 0)),
    [hallOfFame],
  );

  const currentHouseIndex =
    dashboardHouse !== 'ALL'
      ? sortedStandings.findIndex(
          (h) => h.name.toUpperCase() === dashboardHouse,
        )
      : -1;
  const currentHouseStandings =
    currentHouseIndex >= 0 ? sortedStandings[currentHouseIndex] : undefined;
  const houseConfig =
    dashboardHouse !== 'ALL' ? HOUSE_META[dashboardHouse] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 font-sans">
      {/* ── Architectural Studio Header ───────────────────────────────────── */}
      <section
        className="overflow-hidden rounded-2xl border border-border bg-card"
        style={
          houseConfig
            ? {
                borderTopColor: `color-mix(in srgb, ${houseConfig.cssVar} 55%, var(--border))`,
              }
            : undefined
        }
      >
        <div
          aria-hidden="true"
          className="h-1 w-full"
          style={{ backgroundColor: houseConfig?.cssVar ?? '#FF5400' }}
        />

        <GraphPaperBackground cellSize={28} className="p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                {houseConfig ? (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider',
                      houseConfig.pillClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: houseConfig.cssVar }}
                    />
                    {dashboardHouse} Sector Command
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <Compass01Icon size={13} className="text-[#FF5400]" />
                    Department Dispatch
                  </span>
                )}
              </div>

              <h1 className="font-display-condensed text-4xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-none">
                {houseConfig ? houseConfig.label : 'Department Headquarters'}
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {houseConfig
                  ? houseConfig.tagline
                  : 'Curated CTFs, bug bounties, internships, and cert vouchers across all 4 cybersecurity houses. Form squads and log verified completions.'}
              </p>
            </div>

            <div className="shrink-0">
              <Two26ActionPill
                to="/opportunities/new"
                variant="ink"
                icon={<Plus size={15} strokeWidth={2.5} />}
              >
                Post opportunity
              </Two26ActionPill>
            </div>
          </div>
        </GraphPaperBackground>
      </section>

      {/* ── Main Layout: Sidebar + Opportunity Feed ───────────────────────── */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {dashboardHouse !== 'ALL' && houseConfig ? (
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
                {currentHouseIndex >= 0 ? (
                  <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground tabular-nums">
                    Rank #{currentHouseIndex + 1}
                  </span>
                ) : null}
              </div>

              <div>
                <span
                  className="font-display-condensed text-4xl font-extrabold tracking-tight tabular-nums"
                  style={{ color: houseConfig.cssVar }}
                >
                  {(currentHouseStandings?.points ?? 0).toLocaleString()}
                </span>
                <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                  term pts
                </span>
              </div>

              <RouterLink
                to="/leaderboard"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#FF5400] hover-fine:hover:underline"
              >
                View full House Cup ↗
              </RouterLink>
            </div>

            {/* Top House Operatives Card */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <FireIcon size={16} className="text-[#FF5400]" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Top {houseConfig.shortLabel} Operatives
                </h2>
              </div>

              {!houseLeaderboard ? (
                <div className="py-4 text-center font-mono text-xs text-muted-foreground">
                  Loading roster…
                </div>
              ) : houseLeaderboard.length === 0 ? (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  No term points recorded yet.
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
                              ? 'bg-[#FF5400]/15 text-[#FF5400]'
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
        <main className="min-w-0 flex-1 w-full flex flex-col gap-5">
          {/* Controls Panel: SegmentedToggleButton + SpotlightBar + Category Pills */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <SegmentedToggleButton
                size="sm"
                options={segmentedOptions}
                value={activeTab}
                onValueChange={(val) => setActiveTab(val as Tab)}
              />

              <div className="w-full xl:max-w-xs">
                <SpotlightBar
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  placeholder="Filter by title or keyword…"
                />
              </div>
            </div>

            {activeTab !== 'MY_BOOKMARKS' ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {types.map((type) => {
                  const isActive = typeFilter === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setTypeFilter(type.id)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]',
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
          </div>

          {/* Opportunities Grid */}
          {isLoading ? (
            <div className="py-16 text-center font-mono text-xs text-muted-foreground">
              Syncing department dispatches…
            </div>
          ) : opportunities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card py-16 px-6 text-center flex flex-col items-center">
              <Telescope size={40} className="mb-3 text-muted-foreground/45" />
              <h3 className="font-display-condensed text-2xl font-extrabold text-foreground">
                Quiet on the Comms
              </h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-md">
                {activeTab === 'MY_BOOKMARKS'
                  ? 'You have not bookmarked any opportunities yet.'
                  : 'No active dispatches match your current house and category filters.'}
              </p>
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
                    setProofOpportunity({ id: opp.id, title: opp.title })
                  }
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {proofOpportunity ? (
        <AchievementModal
          onClose={() => setProofOpportunity(null)}
          onSuccess={() => setProofOpportunity(null)}
          opportunityId={proofOpportunity.id}
          initialTitle={`[Opportunity] ${proofOpportunity.title}`}
        />
      ) : null}
    </div>
  );
}
