import type React from 'react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { api } from '../lib/api';
import { HOUSE_LIST, HOUSE_PALETTE, type HouseId } from '@/lib/houses';
import {
  DepartmentPillars,
  renderHouseIcon,
  type HallOfFamePayload,
  type HouseStandingEntry,
} from './houses/HouseVisuals';

export interface HousesShowcaseProps {
  hideHeader?: boolean;
}

export const HousesShowcase: React.FC<HousesShowcaseProps> = ({
  hideHeader = false,
}) => {
  const [activeHouse, setActiveHouse] = useState<HouseId>('red');

  const { data: hallOfFameData } = useQuery<HallOfFamePayload>({
    queryKey: ['hero-hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return res.data;
    },
    staleTime: 60 * 1000,
  });

  const standingsByHouse = useMemo<
    Partial<Record<HouseId, HouseStandingEntry>> | undefined
  >(() => {
    const raw = hallOfFameData?.houseStandings;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    const mapped: Partial<Record<HouseId, HouseStandingEntry>> = {};
    for (const item of raw) {
      const key = String(item?.name ?? item?.house ?? '').toLowerCase() as HouseId;
      if (key === 'red' || key === 'blue' || key === 'green' || key === 'purple') {
        mapped[key] = item;
      }
    }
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

  const selected = HOUSE_PALETTE[activeHouse];
  const selectedStanding = standingsByHouse?.[selected.id];

  return (
    <section
      id="houses"
      className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24"
    >
      {!hideHeader && (
        <div className="mb-10 flex flex-col items-start justify-between gap-6 lg:mb-12 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
              Department Architecture &middot; 4 Specialization Houses
            </p>
            <h2 className="font-display-condensed text-4xl font-bold tracking-[-0.025em] text-foreground sm:text-5xl md:text-6xl">
              Four domains.{' '}
              <span className="italic text-foreground/85">One cyber campus.</span>
            </h2>
            <p className="max-w-[58ch] font-sans text-base leading-relaxed text-muted-foreground sm:text-lg [text-wrap:pretty]">
              Every student joins Red, Blue, Green, or Purple House&mdash;building real depth in a cybersecurity craft while competing on an even, roster-normalized semester ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-sans text-sm font-semibold text-ink-foreground transition-[opacity,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
            >
              <span>House Cup standings</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link
              to="/houses"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 font-sans text-sm font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
            >
              <span>Explore all houses</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {/* Artwork-Anchored 4-House Selector Plates */}
      <div
        role="tablist"
        aria-label="Cybersecurity Specialization Houses"
        className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {HOUSE_LIST.map((house) => {
          const isActive = house.id === activeHouse;
          return (
            <button
              key={house.id}
              type="button"
              role="tab"
              id={`house-tab-${house.id}`}
              aria-selected={isActive}
              aria-controls="house-dossier-panel"
              onClick={() => setActiveHouse(house.id)}
              style={{
                borderColor: isActive ? house.darkHex : undefined,
                boxShadow: isActive
                  ? `0 12px 30px -14px ${house.darkHex}55`
                  : undefined,
              }}
              className={`group relative flex min-h-[224px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-[#0B0A09] p-5 text-left transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.99] motion-reduce:transition-none sm:min-h-[240px] ${
                isActive
                  ? 'border-2'
                  : 'border-white/15 hover-fine:hover:border-white/35'
              }`}
            >
              {/* Curated Fluted-Glass Color Gradient Plate */}
              <img
                src={house.artwork}
                alt={house.artworkAlt}
                style={{ objectPosition: house.artworkPosition }}
                loading="lazy"
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[var(--ease-out)] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none ${
                  isActive ? 'opacity-100' : 'opacity-92 group-hover:opacity-100'
                }`}
              />

              {/* Balanced Scrim: Lets Fluted-Glass Light Glow Richly While Anchoring AA+ Contrast */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/40 to-[#0B0A09]/10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#0B0A09]/55 to-transparent"
              />

              {/* Disciplined Top Mineral Indicator Bar */}
              <div
                aria-hidden="true"
                style={{
                  backgroundColor: isActive
                    ? house.darkHex
                    : 'rgba(244, 239, 234, 0.16)',
                }}
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] transition-colors duration-200"
              />

              <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
                <span
                  style={{ color: isActive ? house.darkHex : '#F4EFEA' }}
                  className="inline-flex items-center rounded-full border border-white/10 bg-[#0B0A09]/72 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] backdrop-blur-xs"
                >
                  {house.code}
                </span>
                <span className="rounded-full bg-[#0B0A09]/65 px-2 py-0.5 font-mono text-[11px] text-[#E8E2DA] tabular-nums backdrop-blur-xs">
                  {house.skillsets.length} tracks
                </span>
              </div>

              <div className="relative z-10 mt-auto space-y-1">
                <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#D6CFC7]">
                  <span style={{ color: house.darkHex }} aria-hidden="true">
                    {renderHouseIcon(house.id, 13)}
                  </span>
                  <span>{house.mascot}</span>
                </div>
                <h3 className="font-display-condensed text-2xl font-bold text-[#F4EFEA] sm:text-[1.65rem]">
                  {house.name}
                </h3>
                <p className="font-sans text-sm text-[#D6CFC7]">
                  {house.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Asymmetric 12-Column Editorial House Dossier */}
      <div
        id="house-dossier-panel"
        role="tabpanel"
        aria-labelledby={`house-tab-${selected.id}`}
        className="grid grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-12"
      >
        {/* Left 5 Columns: Full-Height Fluted-Glass Gradient + Live Cup Ledger */}
        <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden bg-[#0B0A09] p-6 text-[#F4EFEA] sm:p-8 lg:col-span-5 lg:min-h-[540px]">
          <img
            src={selected.artwork}
            alt={selected.artworkAlt}
            style={{ objectPosition: selected.artworkPosition }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/95 via-[#0B0A09]/56 to-[#0B0A09]/12"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/72 via-[#0B0A09]/34 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B0A09]/60 to-transparent"
          />

          {/* Top Identity Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0B0A09]/70 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F4EFEA] backdrop-blur-xs">
              <span style={{ color: selected.darkHex }} aria-hidden="true">
                {renderHouseIcon(selected.id, 15)}
              </span>
              <span>
                {selected.mascot} &middot; {selected.pigmentName}
              </span>
            </span>

            {selectedStanding?.points !== undefined && (
              <span className="rounded-full bg-[#0B0A09]/70 px-2.5 py-1 font-mono text-xs font-semibold text-[#F4EFEA] tabular-nums backdrop-blur-xs">
                {Number(selectedStanding.points).toLocaleString()} term pts
              </span>
            )}
          </div>

          {/* Core House Ethos */}
          <div className="relative z-10 my-8 space-y-3">
            <p
              style={{ color: selected.darkHex }}
              className="inline-block rounded-full border border-white/10 bg-[#0B0A09]/75 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-xs"
            >
              {selected.domain}
            </p>
            <h3 className="font-display-condensed text-4xl font-bold text-[#F4EFEA] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-5xl">
              {selected.name}
            </h3>
            <p className="font-display text-xl italic font-semibold text-[#F4EFEA]/92 sm:text-2xl">
              &ldquo;{selected.motto}&rdquo;
            </p>
            <p className="max-w-[44ch] font-sans text-sm leading-relaxed text-[#D6CFC7] sm:text-[15px]">
              {selected.philosophy}{' '}
              <span className="font-medium text-[#F4EFEA]">{selected.banner}</span>
            </p>
          </div>

          {/* Inline Seasonal House Cup Standings Strip */}
          <div className="relative z-10 border-t border-white/15 pt-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6CFC7]">
                Seasonal House Cup Ledger
              </span>
              <span className="font-mono text-[10px] text-[#D6CFC7] tabular-nums">
                {maxScore > 0 ? 'Roster-normalized' : 'Fresh Term Slate'}
              </span>
            </div>

            <div className="space-y-2.5">
              {HOUSE_LIST.map((house) => {
                const entry = standingsByHouse?.[house.id];
                const pts = entry?.points;
                const pct =
                  maxScore > 0 && pts !== undefined
                    ? Math.max(10, Math.round((Number(pts) / maxScore) * 100))
                    : 25;
                const isCurrent = house.id === selected.id;

                return (
                  <button
                    key={house.id}
                    type="button"
                    onClick={() => setActiveHouse(house.id)}
                    className={`group block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 motion-reduce:transition-none ${
                      isCurrent
                        ? 'bg-white/10'
                        : 'hover-fine:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-sans font-medium text-[#F4EFEA]">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: house.darkHex }}
                        />
                        <span>{house.name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#D6CFC7] tabular-nums">
                        {pts !== undefined
                          ? `${Number(pts).toLocaleString()} pts`
                          : house.subtitle}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: house.darkHex,
                          opacity: isCurrent ? 1 : 0.62,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 7 Columns: Structured Specialization Curriculum & Tooling */}
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Core Specialization Curriculum
                </p>
                <h4 className="mt-1 font-display-condensed text-2xl font-bold text-foreground sm:text-3xl">
                  {selected.subtitle} &mdash; Learning Path
                </h4>
              </div>
              <span
                style={{ color: selected.color }}
                className="font-mono text-xs font-semibold tabular-nums"
              >
                {selected.skillsets.length} Canonical Tracks
              </span>
            </div>

            <p className="mt-4 max-w-[62ch] font-sans text-sm leading-relaxed text-muted-foreground">
              {selected.focusSummary}
            </p>

            {/* Hairline-Structured 2-Column Track Index */}
            <ol className="mt-5 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {selected.skillsets.map((skill, index) => (
                <li
                  key={skill}
                  className="flex items-baseline gap-3 border-b border-border/70 py-2.5"
                >
                  <span
                    style={{ color: selected.color }}
                    className="font-mono text-[11px] font-semibold tabular-nums"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="font-sans text-sm font-medium text-foreground">
                    {skill}
                  </span>
                </li>
              ))}
            </ol>

            {/* Core Tooling Strip */}
            <div className="mt-6 pt-5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Core Tooling &amp; Lab Stack
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {selected.coreTools.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-md border border-border bg-secondary/55 px-2.5 py-1 font-mono text-xs font-medium text-foreground"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Direct Action Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 font-sans text-xs font-semibold text-ink-foreground transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
              >
                <span>{selected.name} leaderboard</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60 motion-reduce:transition-none"
              >
                <span>CTFs &amp; team openings</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {!hideHeader && (
              <Link
                to={`/houses#house-${selected.id}`}
                style={{ color: selected.color }}
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold underline-offset-4 hover-fine:hover:underline"
              >
                <span>Full {selected.shortName} dossier</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 5 Department Foundations — Hairline Typographic Strip */}
      <DepartmentPillars className="mt-14" />
    </section>
  );
};
