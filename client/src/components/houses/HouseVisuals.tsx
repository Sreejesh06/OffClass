import type React from 'react';
import type { ReactNode } from 'react';
import type { HouseId, HouseUpperKey } from '@/lib/houses';
import {
  CodeIcon,
  Compass01Icon,
  FireIcon,
  ShieldCheckIcon,
} from '@/components/icons/huge';

export interface HouseStandingEntry {
  house?: HouseUpperKey;
  name?: string;
  rank?: number;
  isTied?: boolean;
  points?: number;
  rawPoints?: number;
  memberCount?: number;
  activeMemberCount?: number;
  participationRate?: number;
  avgPointsPerMember?: number;
  multiplier?: number;
}

export interface HallOfFamePayload {
  bestHouse?: HouseStandingEntry | null;
  houseStandings?: HouseStandingEntry[];
  houseNormalization?: {
    totalStudents?: number;
    populatedHouses?: number;
    avgHouseSize?: number;
    method?: string;
    bestHouse?: HouseStandingEntry | null;
  };
}

export function renderHouseIcon(houseId: HouseId, size = 16): ReactNode {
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

export const DEPARTMENT_PILLARS = [
  {
    index: '01',
    title: 'Skills for Life',
    desc: 'Hands-on labs in Linux, networking, web security, and secure code.',
  },
  {
    index: '02',
    title: 'Competitions for Growth',
    desc: 'Timed practice in college CTFs, hackathons, and attack-defense games.',
  },
  {
    index: '03',
    title: 'Ideas for Impact',
    desc: 'Open-source tools, research writeups, and campus security audits.',
  },
  {
    index: '04',
    title: 'Collaboration for Change',
    desc: 'Cross-house teams across offense, defense, systems, and strategy.',
  },
  {
    index: '05',
    title: 'Leadership for Tomorrow',
    desc: 'Student mentors who run workshops, review proofs, and lead clubs.',
  },
] as const;

export const DepartmentPillars: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div className={`border-t border-border pt-10 ${className}`}>
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
          Department Foundations
        </p>
        <h3 className="mt-1.5 font-display-condensed text-2xl font-bold text-foreground sm:text-3xl">
          Different disciplines. One department standard.
        </h3>
      </div>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        05 Shared Pillars
      </span>
    </div>

    <div className="mt-8 grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-5 lg:gap-x-0 lg:gap-y-0 lg:divide-x lg:divide-border">
      {DEPARTMENT_PILLARS.map((pillar) => (
        <div
          key={pillar.title}
          className="lg:px-5 first:lg:pl-0 last:lg:pr-0"
        >
          <span className="font-mono text-[11px] font-semibold text-primary tabular-nums">
            {pillar.index}
          </span>
          <h4 className="mt-1.5 font-sans text-[15px] font-semibold text-foreground">
            {pillar.title}
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {pillar.desc}
          </p>
        </div>
      ))}
    </div>
  </div>
);
