import type React from 'react';
import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { HOUSE_LIST, HOUSE_PALETTE, type HouseId } from '@/lib/houses';
import {
  AnnotatedText,
  Two26ActionPill,
  Two26StickerPill,
} from '@/components/opensourceui';
import {
  CodeIcon,
  Compass01Icon,
  FireIcon,
  ShieldCheckIcon,
} from '@/components/icons/huge';

function renderHouseIcon(houseId: HouseId, size = 18): ReactNode {
  switch (houseId) {
    case 'red':
      return <FireIcon size={size} />;
    case 'blue':
      return <ShieldCheckIcon size={size} />;
    case 'green':
      return <CodeIcon size={size} />;
    case 'purple':
      return <Compass01Icon size={size} />;
  }
}

const DEPARTMENT_PILLARS = [
  {
    index: '01',
    title: 'Skills for Life',
    desc: 'Developing technical fundamentals and applied engineering competence.',
  },
  {
    index: '02',
    title: 'Competitions for Growth',
    desc: 'Testing capabilities under pressure in CTFs, hackathons, and war games.',
  },
  {
    index: '03',
    title: 'Ideas for Impact',
    desc: 'Translating applied research and tools into tangible department impact.',
  },
  {
    index: '04',
    title: 'Collaboration for Change',
    desc: 'Bridging offensive, defensive, infrastructure, and intelligence teams.',
  },
  {
    index: '05',
    title: 'Leadership for Tomorrow',
    desc: 'Cultivating strategic minds capable of securing modern infrastructure.',
  },
] as const;

export interface HousesShowcaseProps {
  hideHeader?: boolean;
}

export const HousesShowcase: React.FC<HousesShowcaseProps> = ({
  hideHeader = false,
}) => {
  const [activeHouse, setActiveHouse] = useState<HouseId>('red');

  const { data: hallOfFameData } = useQuery({
    queryKey: ['hero-hall-of-fame'],
    queryFn: async () => {
      const res = await api.get('/leaderboard/hall-of-fame');
      return res.data;
    },
    staleTime: 60 * 1000,
  });

  const houseScores = useMemo<Partial<Record<HouseId, number>> | undefined>(() => {
    const raw = hallOfFameData?.houseStandings;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    const mapped: Partial<Record<HouseId, number>> = {};
    for (const item of raw) {
      const key = String(item?.name ?? '').toLowerCase() as HouseId;
      if (key === 'red' || key === 'blue' || key === 'green' || key === 'purple') {
        mapped[key] = Math.max(0, Number(item?.points ?? 0));
      }
    }
    return mapped;
  }, [hallOfFameData]);

  const maxScore = useMemo(() => {
    if (!houseScores) return 0;
    return Math.max(
      0,
      houseScores.red ?? 0,
      houseScores.blue ?? 0,
      houseScores.green ?? 0,
      houseScores.purple ?? 0,
    );
  }, [houseScores]);

  const selected = HOUSE_PALETTE[activeHouse];

  return (
    <section
      id="houses"
      className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24"
    >
      {!hideHeader && (
        <div className="mb-12 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <Two26StickerPill tone="surface" tilt="left" dotColor="#FF5400">
              4 Specialization Houses
            </Two26StickerPill>
            <h2 className="font-display-condensed text-4xl sm:text-5xl md:text-6xl font-bold text-foreground">
              Four domains.{' '}
              <AnnotatedText variant="wavy" color="#FF5400">
                One cyber campus.
              </AnnotatedText>
            </h2>
            <p className="max-w-[58ch] text-base sm:text-lg leading-relaxed text-muted-foreground [text-wrap:pretty]">
              Every student joins Red, Blue, Green, or Purple House—building specialized technical depth while competing on an even semester ledger for the House Cup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Two26ActionPill to="/leaderboard" variant="ink" size="md">
              House Cup standings
            </Two26ActionPill>
            <Two26ActionPill to="/opportunities" variant="surface" size="md">
              Explore opportunities
            </Two26ActionPill>
          </div>
        </div>
      )}

      {/* 4-House Archival Mineral Selector Cards */}
      <div
        role="tablist"
        aria-label="Cybersecurity Specialization Houses"
        className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {HOUSE_LIST.map((house) => {
          const isActive = house.id === activeHouse;
          return (
            <button
              key={house.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveHouse(house.id)}
              style={{
                borderColor: isActive ? house.border : undefined,
                backgroundColor: isActive ? house.surface : undefined,
              }}
              className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-[transform,border-color,background-color,box-shadow] duration-150 ease-[var(--ease-out)] active:scale-[0.985] ${
                isActive
                  ? 'shadow-[0_10px_28px_-14px_rgba(13,13,13,0.16)]'
                  : 'border-border bg-card hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/25'
              }`}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span
                  style={{
                    color: house.color,
                    borderColor: house.border,
                    backgroundColor: house.surface,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider"
                >
                  {renderHouseIcon(house.id, 14)}
                  <span>{house.mascot}</span>
                </span>

                <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                  {house.skillsets.length} tracks
                </span>
              </div>

              <div>
                <h3 className="font-display-condensed text-2xl sm:text-[1.7rem] font-bold text-foreground">
                  {house.name}
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {house.subtitle}
                </p>
              </div>

              <div
                style={{ color: isActive ? house.color : undefined }}
                className="mt-4 border-t border-border/70 pt-3 text-sm italic font-medium text-foreground/85"
              >
                &ldquo;{house.motto}&rdquo;
              </div>
            </button>
          );
        })}
      </div>

      {/* Authoritative Editorial 2-Column House Charter & Curriculum Dossier */}
      <div
        style={{ borderColor: selected.border }}
        className="grid grid-cols-1 overflow-hidden rounded-[28px] border bg-card lg:grid-cols-12 shadow-[0_8px_30px_-14px_rgba(13,13,13,0.10)]"
      >
        {/* Left Column: House Charter, Ethos & Live Seasonal Cup Ledger */}
        <div
          style={{ backgroundColor: selected.surface }}
          className="flex flex-col justify-between border-b border-border p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span
                style={{
                  color: selected.color,
                  borderColor: selected.border,
                  backgroundColor: 'var(--card)',
                }}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider"
              >
                {renderHouseIcon(selected.id, 15)}
                <span>
                  {selected.mascot} • {selected.pigmentName}
                </span>
              </span>

              {houseScores?.[selected.id] !== undefined && (
                <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                  {houseScores[selected.id]?.toLocaleString()} term pts
                </span>
              )}
            </div>

            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {selected.domain}
              </p>
              <h3 className="mt-1 font-display-condensed text-4xl sm:text-5xl font-bold text-foreground">
                {selected.name}
              </h3>
              <p
                style={{ color: selected.color }}
                className="mt-2 text-xl sm:text-2xl italic font-semibold"
              >
                &ldquo;{selected.motto}&rdquo;
              </p>
            </div>

            <p className="text-base leading-relaxed text-foreground/85">
              {selected.philosophy}{' '}
              <span className="font-semibold text-foreground">
                {selected.banner}
              </span>
            </p>

            {/* Live 4-House Term Standings Ledger */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Seasonal House Cup Ledger
                </span>
                <span className="font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                  {maxScore > 0 ? 'Live Term Points' : 'Fresh Term Slate'}
                </span>
              </div>

              <div className="space-y-2.5">
                {HOUSE_LIST.map((house) => {
                  const pts = houseScores?.[house.id];
                  const pct =
                    maxScore > 0 && pts !== undefined
                      ? Math.max(8, Math.round((pts / maxScore) * 100))
                      : 25;
                  const isCurrent = house.id === selected.id;
                  return (
                    <button
                      key={house.id}
                      type="button"
                      onClick={() => setActiveHouse(house.id)}
                      className={`group w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left transition-colors duration-150 ease-[var(--ease-out)] ${
                        isCurrent ? 'bg-secondary/80' : 'hover-fine:hover:bg-secondary/45'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-2 text-foreground">
                          <span
                            className="size-2 rounded-xs rotate-45 shrink-0"
                            style={{ backgroundColor: house.color }}
                            aria-hidden="true"
                          />
                          <span>{house.name}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {pts !== undefined ? `${pts.toLocaleString()} pts` : house.subtitle}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: house.color,
                            opacity: isCurrent ? 1 : 0.65,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border/70 pt-5">
            <Two26ActionPill to="/leaderboard" variant="ink" size="sm">
              {selected.name} leaderboard
            </Two26ActionPill>
            <Two26ActionPill to="/opportunities" variant="surface" size="sm">
              CTFs &amp; team openings
            </Two26ActionPill>
          </div>
        </div>

        {/* Right Column: Canonical 10–11 Specialization Curriculum Tracks */}
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3.5">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Core Specialization Curriculum
                </span>
                <h4 className="mt-0.5 font-display-condensed text-2xl sm:text-3xl font-bold text-foreground">
                  {selected.subtitle} — Learning Path
                </h4>
              </div>
              <span
                style={{ color: selected.color }}
                className="font-mono text-xs font-semibold tabular-nums"
              >
                {selected.skillsets.length} Canonical Tracks
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {selected.skillsets.map((skill, index) => (
                <div
                  key={skill}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/65 px-3.5 py-2.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/20 hover-fine:hover:bg-secondary/50"
                >
                  <span
                    style={{
                      color: selected.color,
                      borderColor: selected.border,
                      backgroundColor: selected.surface,
                    }}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-semibold tabular-nums"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {skill}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-6 border-t border-border pt-4 font-mono text-[11px] text-muted-foreground">
            Progression across {selected.name} tracks feeds directly into verified certificates, CTF team eligibility, and seasonal House Cup points.
          </p>
        </div>
      </div>

      {/* 5 Department Core Pillars */}
      <div className="mt-12 rounded-[28px] border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FF5400]">
              Department Core Pillars
            </span>
            <h4 className="mt-1 font-display-condensed text-2xl sm:text-3xl font-bold text-foreground">
              Different skills. One community. A stronger tomorrow.
            </h4>
          </div>
          <span className="w-fit rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs font-medium text-muted-foreground tabular-nums">
            5 Shared Foundations
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {DEPARTMENT_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-2xl border border-border bg-background/60 p-4"
            >
              <span className="font-mono text-[11px] font-semibold text-[#FF5400] tabular-nums">
                {pillar.index}
              </span>
              <h5 className="mt-1 font-sans text-base font-bold text-foreground">
                {pillar.title}
              </h5>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
