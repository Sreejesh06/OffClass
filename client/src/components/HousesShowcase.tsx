import type React from 'react';
import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { IsometricHousesTopology, type HouseId } from '@/components/isometric';
import { AnnotatedText, Two26ActionPill, Two26StickerPill } from '@/components/opensourceui';
import {
  CodeIcon,
  Compass01Icon,
  FireIcon,
  ShieldCheckIcon,
} from '@/components/icons/huge';

interface HouseSpec {
  id: HouseId;
  name: string;
  subtitle: string;
  mascot: string;
  motto: string;
  philosophy: string;
  banner: string;
  token: string;
  hex: string;
  surfaceTint: string;
  borderTint: string;
  renderIcon: (size?: number) => ReactNode;
  skillsets: readonly string[];
}

const HOUSES_DATA: readonly HouseSpec[] = [
  {
    id: 'red',
    name: 'Red House',
    subtitle: 'The Offensive Force',
    mascot: 'Lion',
    motto: 'Find. Break. Improve.',
    philosophy: 'We think like adversaries to make systems stronger.',
    banner: 'Offense today. A safer tomorrow.',
    token: 'var(--house-red)',
    hex: '#E11D48',
    surfaceTint: 'color-mix(in srgb, var(--house-red) 9%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-red) 28%, transparent)',
    renderIcon: (size = 18) => <FireIcon size={size} />,
    skillsets: [
      'Cyber Fundamentals',
      'Network Reconnaissance',
      'Web & API Security',
      'Vulnerability Assessment',
      'Penetration Testing',
      'Exploit Development',
      'Red Team Operations',
      'Active Directory Security',
      'CTF & Competitive Hacking',
      'Security Research',
    ],
  },
  {
    id: 'blue',
    name: 'Blue House',
    subtitle: 'The Defensive Shield',
    mascot: 'Wolf',
    motto: 'Detect. Defend. Stay Ahead.',
    philosophy: 'We build resilient systems and defend what matters.',
    banner: 'Strong systems. Safer tomorrows.',
    token: 'var(--house-blue)',
    hex: '#2563EB',
    surfaceTint: 'color-mix(in srgb, var(--house-blue) 9%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-blue) 28%, transparent)',
    renderIcon: (size = 18) => <ShieldCheckIcon size={size} />,
    skillsets: [
      'SOC Fundamentals',
      'SIEM & Log Analysis',
      'Threat Hunting',
      'Incident Response',
      'Digital Forensics (Intro)',
      'EDR / XDR',
      'Network Defence',
      'Malware Analysis (Basic)',
      'Cloud Security Monitoring',
      'Security Operations',
      'Risk & Resilience',
    ],
  },
  {
    id: 'green',
    name: 'Green House',
    subtitle: 'The Innovation Engine',
    mascot: 'Phoenix',
    motto: 'Build. Research. Create.',
    philosophy: 'We turn ideas into solutions for real-world impact.',
    banner: 'Ideas today. Impact tomorrow.',
    token: 'var(--house-green)',
    hex: '#059669',
    surfaceTint: 'color-mix(in srgb, var(--house-green) 9%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-green) 28%, transparent)',
    renderIcon: (size = 18) => <CodeIcon size={size} />,
    skillsets: [
      'Secure Coding & DevSecOps',
      'Application Security',
      'Cloud & Container Security',
      'AI Security',
      'IoT / Embedded Security',
      'Cryptography',
      'Research & Development',
      'Emerging Technologies',
      'Prototyping & Product Build',
      'Open Source Contribution',
      'Innovation & Entrepreneurship',
    ],
  },
  {
    id: 'purple',
    name: 'Purple House',
    subtitle: 'The Strategic Mind',
    mascot: 'Panther',
    motto: 'Analyse. Solve. Lead.',
    philosophy: 'We connect people, processes and possibilities.',
    banner: 'Think beyond. Secure for all.',
    token: 'var(--house-purple)',
    hex: '#7C3AED',
    surfaceTint: 'color-mix(in srgb, var(--house-purple) 9%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-purple) 28%, transparent)',
    renderIcon: (size = 18) => <Compass01Icon size={size} />,
    skillsets: [
      'Cyber Intelligence (OSINT)',
      'Threat Intelligence',
      'GRC & Policy',
      'Risk Analysis',
      'Privacy & Compliance',
      'Cyber Law & Ethics',
      'Business Continuity',
      'Leadership & Communication',
      'Project Management',
      'Industry Collaboration',
      'Strategy & Transformation',
    ],
  },
];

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

  // Shares query cache with HeroLeaderboardMockup when mounted on Home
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

  const selected =
    HOUSES_DATA.find((h) => h.id === activeHouse) ?? HOUSES_DATA[0];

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
            <h2 className="font-display-condensed text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground">
              FOUR DOMAINS.{' '}
              <AnnotatedText variant="wavy" color="#FF5400">
                ONE CYBER CAMPUS.
              </AnnotatedText>
            </h2>
            <p className="max-w-[58ch] text-base leading-relaxed text-muted-foreground [text-wrap:pretty]">
              Every student joins Red, Blue, Green, or Purple House—building specialized technical depth while competing for the seasonal House Cup.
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

      {/* 4-House Selector Cards */}
      <div
        role="tablist"
        aria-label="Cybersecurity Specialization Houses"
        className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {HOUSES_DATA.map((house) => {
          const isActive = house.id === activeHouse;
          return (
            <button
              key={house.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveHouse(house.id)}
              style={{
                borderColor: isActive ? house.borderTint : undefined,
                backgroundColor: isActive ? house.surfaceTint : undefined,
              }}
              className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-[transform,border-color,background-color,box-shadow] duration-150 ease-[var(--ease-out)] active:scale-[0.99] ${
                isActive
                  ? 'shadow-[0_10px_28px_-14px_rgba(13,13,13,0.16)]'
                  : 'border-border bg-card hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/25'
              }`}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span
                  style={{
                    color: house.token,
                    borderColor: house.borderTint,
                    backgroundColor: house.surfaceTint,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider"
                >
                  {house.renderIcon(14)}
                  <span>{house.mascot}</span>
                </span>

                <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                  {house.skillsets.length} tracks
                </span>
              </div>

              <div>
                <h3 className="font-display-condensed text-2xl font-extrabold text-foreground">
                  {house.name}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                  {house.subtitle}
                </p>
              </div>

              <div className="mt-4 border-t border-border/70 pt-3 font-mono text-xs font-semibold text-foreground/85">
                &ldquo;{house.motto}&rdquo;
              </div>
            </button>
          );
        })}
      </div>

      {/* Side-by-Side Isometric Campus Topology + Selected House Canonical Dossier */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Interactive 2.5D Isometric 4-House Topology */}
        <div className="lg:col-span-6">
          <IsometricHousesTopology
            activeHouse={activeHouse}
            onSelectHouse={setActiveHouse}
            houseScores={houseScores}
          />
        </div>

        {/* Right: Selected House Identity & Canonical 10–11 Skill Tracks */}
        <div
          style={{ borderColor: selected.borderTint }}
          className="flex flex-col justify-between rounded-[28px] border bg-card p-6 sm:p-8 lg:col-span-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                style={{
                  color: selected.token,
                  borderColor: selected.borderTint,
                  backgroundColor: selected.surfaceTint,
                }}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider"
              >
                {selected.renderIcon(15)}
                <span>
                  {selected.mascot} • {selected.subtitle}
                </span>
              </span>

              {houseScores?.[selected.id] !== undefined && (
                <span className="rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs font-bold text-foreground tabular-nums">
                  {houseScores[selected.id]?.toLocaleString()} term pts
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h3 className="font-display-condensed text-4xl sm:text-5xl font-extrabold text-foreground">
                {selected.name}
              </h3>
              <span
                style={{ color: selected.token }}
                className="font-mono text-sm font-bold"
              >
                &ldquo;{selected.motto}&rdquo;
              </span>
            </div>

            <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
              {selected.philosophy}{' '}
              <span className="font-semibold text-foreground">{selected.banner}</span>
            </p>

            {/* Skillset Curriculum Header */}
            <div className="mt-6 flex items-center justify-between border-b border-border pb-2.5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Core Specialization Curriculum
              </span>
              <span
                style={{ color: selected.token }}
                className="font-mono text-xs font-bold tabular-nums"
              >
                {selected.skillsets.length} Skill Tracks
              </span>
            </div>

            {/* All 10–11 Real Skill Tracks from README.md */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {selected.skillsets.map((skill, index) => (
                <div
                  key={skill}
                  className="flex items-center gap-2.5 rounded-xl border border-border bg-background/65 px-3 py-2.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/20 hover-fine:hover:bg-secondary/50"
                >
                  <span
                    style={{
                      color: selected.token,
                      borderColor: selected.borderTint,
                      backgroundColor: selected.surfaceTint,
                    }}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold tabular-nums"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {skill}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Direct Action Links */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <Two26ActionPill to="/leaderboard" variant="ink" size="sm">
              {selected.name} leaderboard
            </Two26ActionPill>
            <Two26ActionPill to="/opportunities" variant="surface" size="sm">
              CTFs &amp; team openings
            </Two26ActionPill>
          </div>
        </div>
      </div>

      {/* 5 Department Core Pillars */}
      <div className="mt-12 rounded-[28px] border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FF5400]">
              Department Core Pillars
            </span>
            <h4 className="mt-1 font-display-condensed text-2xl sm:text-3xl font-extrabold text-foreground">
              DIFFERENT SKILLS. ONE COMMUNITY. A STRONGER TOMORROW.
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
              <span className="font-mono text-[11px] font-bold text-[#FF5400] tabular-nums">
                {pillar.index}
              </span>
              <h5 className="mt-1 font-sans text-sm font-bold text-foreground">
                {pillar.title}
              </h5>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
