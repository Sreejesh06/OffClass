import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { formatBatchBadge } from 'shared';
import { api } from '@/lib/api';
import {
  HOUSE_LIST,
  normalizeHouseId,
  type HouseId,
  type HousePaletteEntry,
} from '@/lib/houses';
import {
  DepartmentPillars,
  renderHouseIcon,
  type HallOfFamePayload,
  type HouseStandingEntry,
} from '@/components/houses/HouseVisuals';

interface HouseLeaderRow {
  id: string;
  name: string;
  points: number;
  rank: number;
  yearOfStudy?: number | null;
  yearLabel?: string | null;
  batchLabel?: string | null;
}

interface HouseLeaderboardResponse {
  house: string;
  leaderboard?: HouseLeaderRow[];
}

type HouseFilter = 'all' | HouseId;

const TOTAL_TRACKS = HOUSE_LIST.reduce(
  (sum, house) => sum + house.skillsets.length,
  0,
);

export const Houses: React.FC = () => {
  const location = useLocation();
  const [filter, setFilter] = useState<HouseFilter>('all');
  const [pendingScrollHouse, setPendingScrollHouse] = useState<HouseId | null>(null);

  useEffect(() => {
    const rawHash = location.hash.replace(/^#house-?/i, '').trim();
    const matched = normalizeHouseId(rawHash);
    if (!matched) return;
    setFilter('all');
    setPendingScrollHouse(matched);
  }, [location.hash]);

  useEffect(() => {
    if (!pendingScrollHouse || filter !== 'all') return;
    const rafId = requestAnimationFrame(() => {
      const target = document.getElementById(`house-${pendingScrollHouse}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setPendingScrollHouse(null);
    });
    return () => cancelAnimationFrame(rafId);
  }, [filter, pendingScrollHouse]);

  const { data: hallOfFameData } = useQuery<HallOfFamePayload>({
    queryKey: ['hero-hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return res.data;
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  const hasLiveStandings = Boolean(hallOfFameData?.houseStandings?.length);

  const houseLeaderQueries = useQueries({
    queries: HOUSE_LIST.map((house) => ({
      queryKey: ['house-top-members', house.upperKey],
      queryFn: async (): Promise<HouseLeaderboardResponse> => {
        const res = await api.get(`/leaderboard/house/${house.upperKey}?limit=3`);
        return res.data;
      },
      enabled: hasLiveStandings,
      staleTime: 60 * 1000,
      retry: false,
    })),
  });

  const leadersByHouse = useMemo(() => {
    const mapped: Partial<Record<HouseId, HouseLeaderRow[]>> = {};
    HOUSE_LIST.forEach((house, idx) => {
      const rows = houseLeaderQueries[idx]?.data?.leaderboard;
      if (Array.isArray(rows) && rows.length > 0) {
        mapped[house.id] = rows.slice(0, 3);
      }
    });
    return mapped;
  }, [houseLeaderQueries]);

  const standingsByHouse = useMemo(() => {
    const raw = hallOfFameData?.houseStandings;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    const mapped: Partial<Record<HouseId, HouseStandingEntry & { rank: number }>> = {};
    raw.forEach((item, index) => {
      const key = normalizeHouseId(item?.name ?? item?.house);
      if (key) {
        mapped[key] = { ...item, rank: item.rank ?? index + 1 };
      }
    });
    return mapped;
  }, [hallOfFameData]);

  const maxScore = useMemo(() => {
    if (!standingsByHouse) return 0;
    return Math.max(
      0,
      Number(standingsByHouse.red?.points ?? 0),
      Number(standingsByHouse.blue?.points ?? 0),
      Number(standingsByHouse.green?.points ?? 0),
      Number(standingsByHouse.purple?.points ?? 0),
    );
  }, [standingsByHouse]);

  const totalStudents = hallOfFameData?.houseNormalization?.totalStudents;

  const visibleHouses: readonly HousePaletteEntry[] =
    filter === 'all'
      ? HOUSE_LIST
      : HOUSE_LIST.filter((house) => house.id === filter);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-3 font-sans sm:px-6 md:pb-28">
      {/* Dark Architectural Editorial Page Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B0A09] px-6 py-10 text-[#F4EFEA] sm:px-10 md:py-14">
        {/* 4-House Fluted-Glass Color Gradient Ribbon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-4 opacity-65"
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
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/94 via-[#0B0A09]/68 to-[#0B0A09]/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/88 via-[#0B0A09]/22 to-[#0B0A09]/38"
        />

        <div className="relative z-10">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Sri Eshwar College of Engineering &middot; Dept. of Cybersecurity
              </p>

              <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
                Four houses.{' '}
                <span className="italic text-[#F4EFEA]/85">
                  Distinct security craft.
                </span>
              </h1>

              <p className="max-w-[58ch] font-sans text-base leading-relaxed text-[#D6CFC7] sm:text-lg [text-wrap:pretty]">
                Every cybersecurity student joins Red, Blue, Green, or Purple House to follow structured skill tracks, practice with real lab tools, and log verified work each semester.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-full bg-[#F4EFEA] px-5 py-2.5 font-sans text-sm font-semibold text-[#100F0E] transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
              >
                <span>View House standings</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-5 py-2.5 font-sans text-sm font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:border-white/35 hover-fine:hover:bg-white/10 motion-reduce:transition-none"
              >
                <span>CTF &amp; lab teams</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Filter Tabs & Live Department Metadata */}
          <div className="mt-9 flex flex-col gap-4 border-t border-white/12 pt-5 md:flex-row md:items-center md:justify-between">
            <div
              role="tablist"
              aria-label="Filter specialization houses"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                onClick={() => setFilter('all')}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  filter === 'all'
                    ? 'bg-[#F4EFEA] text-[#100F0E]'
                    : 'border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]'
                }`}
              >
                All 4 Houses
              </button>

              {HOUSE_LIST.map((house) => {
                const active = filter === house.id;
                return (
                  <button
                    key={house.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(house.id)}
                    style={{
                      borderColor: active ? house.darkHex : undefined,
                    }}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                      active
                        ? 'bg-white/12 text-[#F4EFEA]'
                        : 'border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-[2px]"
                      style={{ backgroundColor: house.darkHex }}
                    />
                    <span>{house.shortName}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-[#D6CFC7] tabular-nums">
              <span>04 Houses</span>
              <span>{TOTAL_TRACKS} Tracks</span>
              <span>
                {typeof totalStudents === 'number' && totalStudents > 0
                  ? `${totalStudents.toLocaleString()} Active Students`
                  : 'Roster-Normalized Cup'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Compact 4-House Live Overview Bar */}
      <section
        aria-label="Seasonal House Cup Overview"
        className="mt-6 grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        {HOUSE_LIST.map((house) => {
          const standing = standingsByHouse?.[house.id];
          const pts = standing?.points;
          const pct =
            maxScore > 0 && pts !== undefined
              ? Math.max(10, Math.round((Number(pts) / maxScore) * 100))
              : 25;

          return (
            <button
              key={house.id}
              type="button"
              onClick={() => {
                setFilter('all');
                setPendingScrollHouse(house.id);
              }}
              className="group flex cursor-pointer flex-col justify-between p-5 text-left transition-colors duration-150 hover-fine:hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary motion-reduce:transition-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-foreground">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-[2px]"
                    style={{ backgroundColor: house.color }}
                  />
                  <span>{house.name}</span>
                </span>
                <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                  {standing && maxScore > 0 ? `#${standing.rank}` : house.code.split(' ')[0]}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="font-mono text-lg font-semibold text-foreground tabular-nums">
                  {pts !== undefined && maxScore > 0
                    ? `${Number(pts).toLocaleString()} pts`
                    : house.subtitle}
                </span>
                {standing?.memberCount !== undefined && standing.memberCount > 0 && (
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {standing.memberCount} members
                  </span>
                )}
              </div>

              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: house.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Full Architectural 4-House Dossiers */}
      <section aria-label="House Profiles" className="mt-10 space-y-8">
        {visibleHouses.map((house, idx) => {
          const standing = standingsByHouse?.[house.id];
          const topMembers = leadersByHouse[house.id] ?? [];

          return (
            <article
              key={house.id}
              id={`house-${house.id}`}
              className="grid scroll-mt-24 grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-12"
            >
              {/* Left 5 Columns: Full-Height Fluted-Glass House Visual & Identity */}
              <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden bg-[#0B0A09] p-6 text-[#F4EFEA] sm:p-8 lg:col-span-5 lg:min-h-[480px]">
                <img
                  src={house.artwork}
                  alt={house.artworkAlt}
                  style={{ objectPosition: house.artworkPosition }}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />

                {/* Calibrated Directional Scrim: Preserves Luminous Gradient Depth While Guaranteeing AA+ Contrast */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/95 via-[#0B0A09]/54 to-[#0B0A09]/10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/70 via-[#0B0A09]/32 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B0A09]/58 to-transparent"
                />
                <div
                  aria-hidden="true"
                  style={{ backgroundColor: house.darkHex }}
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
                />

                {/* Top Metadata Bar */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                  <span
                    style={{ color: house.darkHex }}
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0B0A09]/72 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-xs"
                  >
                    <span aria-hidden="true">{renderHouseIcon(house.id, 14)}</span>
                    <span>{house.code}</span>
                  </span>
                  <span className="rounded-full bg-[#0B0A09]/68 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#E8E2DA] backdrop-blur-xs">
                    {house.mascot} &middot; {house.pigmentName}
                  </span>
                </div>

                {/* Primary House Identity & Ethos */}
                <div className="relative z-10 mt-10 space-y-3">
                  <p
                    style={{ color: house.darkHex }}
                    className="inline-block rounded-full border border-white/10 bg-[#0B0A09]/75 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-xs"
                  >
                    {house.domain}
                  </p>
                  <h2 className="font-display-condensed text-3xl font-bold text-[#F4EFEA] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-4xl md:text-[2.65rem]">
                    {house.name}
                  </h2>
                  <p className="font-display text-xl italic font-semibold text-[#F4EFEA]/92">
                    &ldquo;{house.motto}&rdquo;
                  </p>
                  <p className="max-w-[42ch] font-sans text-sm leading-relaxed text-[#D6CFC7]">
                    {house.philosophy}{' '}
                    <span className="font-medium text-[#F4EFEA]">{house.banner}</span>
                  </p>
                </div>

                {/* Bottom Live Stats Hairline */}
                <div className="relative z-10 mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6CFC7]">
                      Skill Tracks
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#F4EFEA] tabular-nums">
                      {house.skillsets.length}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6CFC7]">
                      House Cup
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#F4EFEA] tabular-nums">
                      {standing && maxScore > 0
                        ? `${Number(standing.points).toLocaleString()} pts`
                        : '0 pts'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6CFC7]">
                      Students
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#F4EFEA] tabular-nums">
                      {standing?.memberCount
                        ? `${standing.memberCount}`
                        : '0'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 7 Columns: Operational Brief, Curriculum, Tooling, Proof-of-Work & Leaders */}
              <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-9">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
                    <div>
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        {house.subtitle}
                      </p>
                      <h3 className="mt-0.5 font-display-condensed text-2xl font-bold text-foreground sm:text-3xl">
                        Skill Tracks &amp; Lab Scope
                      </h3>
                    </div>
                    {standing && maxScore > 0 && (
                      <span
                        style={{ color: house.color }}
                        className="font-mono text-xs font-semibold tabular-nums"
                      >
                        Rank #{standing.rank} &middot; {standing.avgPointsPerMember ?? 0} avg/member
                      </span>
                    )}
                  </div>

                  <p className="mt-4 max-w-[64ch] font-sans text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                    {house.focusSummary}
                  </p>

                  {/* 2-Column Numbered Curriculum Index */}
                  <ol className="mt-5 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                    {house.skillsets.map((skill, trackIndex) => (
                      <li
                        key={skill}
                        className="flex items-baseline gap-3 border-b border-border/70 py-2.5"
                      >
                        <span
                          style={{ color: house.color }}
                          className="font-mono text-[11px] font-semibold tabular-nums"
                        >
                          {String(trackIndex + 1).padStart(2, '0')}
                        </span>
                        <span className="font-sans text-sm font-medium text-foreground">
                          {skill}
                        </span>
                      </li>
                    ))}
                  </ol>

                  {/* Tooling Stack + Proof-of-Work Deliverables */}
                  <div className="mt-6 grid grid-cols-1 gap-6 pt-2 md:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Core tools
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {house.coreTools.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-md border border-border bg-secondary/55 px-2.5 py-1 font-mono text-xs font-medium text-foreground"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Verified Proof of Work
                      </p>
                      <ul className="mt-2.5 space-y-1.5">
                        {house.deliverables.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2 font-sans text-sm text-foreground/90"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-2 size-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: house.color }}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Live Top House Contributors (Shown When API Data Exists) */}
                  {topMembers.length > 0 && (
                    <div className="mt-6 border-t border-border pt-5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Current Term Leaders &middot; {house.name}
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {topMembers.map((member) => {
                          const batchBadge = formatBatchBadge({
                            yearLabel: member.yearLabel,
                            batchLabel: member.batchLabel,
                          });
                          return (
                            <Link
                              key={member.id}
                              to={`/profile/${member.id}`}
                              className="flex flex-col gap-1 rounded-xl border border-border bg-background/70 px-3 py-2.5 transition-colors duration-150 hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/50 motion-reduce:transition-none"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-sans text-xs font-semibold text-foreground">
                                  <span
                                    style={{ color: house.color }}
                                    className="mr-1.5 font-mono tabular-nums"
                                  >
                                    #{member.rank}
                                  </span>
                                  {member.name}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                                  {member.points.toLocaleString()} pts
                                </span>
                              </div>
                              {batchBadge ? (
                                <span className="w-fit rounded-full border border-border bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                  {batchBadge}
                                </span>
                              ) : null}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Direct Actions */}
                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={`/leaderboard?house=${house.id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-4 py-2 font-sans text-xs font-semibold text-ink-foreground transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
                    >
                      <span>{house.shortName} House rankings</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                    <Link
                      to={`/opportunities?house=${house.upperKey}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
                    >
                      <span>{house.shortName} CTFs &amp; openings</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </div>

                  <span className="font-mono text-[11px] text-muted-foreground">
                    Verified on Polygon Amoy &middot; Roster-normalized House Cup
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Department Foundations */}
      <DepartmentPillars className="mt-16" />
    </div>
  );
};
