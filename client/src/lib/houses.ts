/**
 * Canonical Archival Mineral 4-House Palette & Specialization Registry.
 * Uses CSS custom properties (`var(--house-*)`) and `color-mix()` washes so
 * components adapt automatically between Light Studio and Dark Obsidian themes
 * without hardcoding generic Tailwind hex values.
 */

export type HouseId = 'red' | 'blue' | 'green' | 'purple';
export type HouseUpperKey = 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';
export type HouseKey = HouseId | HouseUpperKey;

export interface HousePaletteEntry {
  readonly id: HouseId;
  readonly upperKey: HouseUpperKey;
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly domain: string;
  readonly mascot: string;
  readonly motto: string;
  readonly philosophy: string;
  readonly banner: string;
  readonly pigmentName: string;
  /** Adaptive CSS variable expression, e.g. `var(--house-red)` */
  readonly color: string;
  /** Raw custom property name, e.g. `--house-red` */
  readonly cssVar: string;
  /** Light Studio mineral hex reference */
  readonly lightHex: string;
  /** Dark Obsidian luminous mineral hex reference */
  readonly darkHex: string;
  /** 10% translucent surface wash via `color-mix()` */
  readonly surface: string;
  /** 16% stronger translucent surface wash via `color-mix()` */
  readonly surfaceStrong: string;
  /** 26% translucent border tint via `color-mix()` */
  readonly border: string;
  /** 38% translucent focus/highlight ring tint via `color-mix()` */
  readonly ring: string;
  /** Canonical SECE Cybersecurity specialization tracks */
  readonly skillsets: readonly string[];
}

const RED_HOUSE: HousePaletteEntry = {
  id: 'red',
  upperKey: 'RED',
  name: 'Red House',
  shortName: 'Red',
  subtitle: 'The Offensive Force',
  domain: 'Offensive Security & Adversary Simulation',
  mascot: 'Lion',
  motto: 'Find. Break. Improve.',
  philosophy: 'We think like adversaries to make systems stronger.',
  banner: 'Offense today. A safer tomorrow.',
  pigmentName: 'Venetian Carmine',
  color: 'var(--house-red)',
  cssVar: '--house-red',
  lightHex: '#A82E26',
  darkHex: '#E06B60',
  surface: 'color-mix(in srgb, var(--house-red) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-red) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-red) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-red) 38%, transparent)',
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
};

const BLUE_HOUSE: HousePaletteEntry = {
  id: 'blue',
  upperKey: 'BLUE',
  name: 'Blue House',
  shortName: 'Blue',
  subtitle: 'The Defensive Shield',
  domain: 'SOC, Detection Engineering & Digital Forensics',
  mascot: 'Wolf',
  motto: 'Detect. Defend. Stay Ahead.',
  philosophy: 'We build resilient systems and defend what matters.',
  banner: 'Strong systems. Safer tomorrows.',
  pigmentName: 'Prussian Cobalt',
  color: 'var(--house-blue)',
  cssVar: '--house-blue',
  lightHex: '#224E72',
  darkHex: '#74A3C8',
  surface: 'color-mix(in srgb, var(--house-blue) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-blue) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-blue) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-blue) 38%, transparent)',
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
};

const GREEN_HOUSE: HousePaletteEntry = {
  id: 'green',
  upperKey: 'GREEN',
  name: 'Green House',
  shortName: 'Green',
  subtitle: 'The Innovation Engine',
  domain: 'AppSec, Cryptography & Systems R&D',
  mascot: 'Phoenix',
  motto: 'Build. Research. Create.',
  philosophy: 'We turn ideas into solutions for real-world impact.',
  banner: 'Ideas today. Impact tomorrow.',
  pigmentName: 'Botanical Cypress',
  color: 'var(--house-green)',
  cssVar: '--house-green',
  lightHex: '#265C47',
  darkHex: '#6DB898',
  surface: 'color-mix(in srgb, var(--house-green) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-green) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-green) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-green) 38%, transparent)',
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
};

const PURPLE_HOUSE: HousePaletteEntry = {
  id: 'purple',
  upperKey: 'PURPLE',
  name: 'Purple House',
  shortName: 'Purple',
  subtitle: 'The Strategic Mind',
  domain: 'Threat Intelligence, OSINT & Cyber Governance',
  mascot: 'Panther',
  motto: 'Analyse. Solve. Lead.',
  philosophy: 'We connect people, processes and possibilities.',
  banner: 'Think beyond. Secure for all.',
  pigmentName: 'Imperial Aubergine',
  color: 'var(--house-purple)',
  cssVar: '--house-purple',
  lightHex: '#5D376E',
  darkHex: '#B58CCB',
  surface: 'color-mix(in srgb, var(--house-purple) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-purple) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-purple) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-purple) 38%, transparent)',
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
};

export const HOUSE_IDS: readonly HouseId[] = [
  'red',
  'blue',
  'green',
  'purple',
] as const;

export const HOUSE_LIST: readonly HousePaletteEntry[] = [
  RED_HOUSE,
  BLUE_HOUSE,
  GREEN_HOUSE,
  PURPLE_HOUSE,
] as const;

export const HOUSE_PALETTE: Readonly<Record<HouseKey, HousePaletteEntry>> = {
  red: RED_HOUSE,
  blue: BLUE_HOUSE,
  green: GREEN_HOUSE,
  purple: PURPLE_HOUSE,
  RED: RED_HOUSE,
  BLUE: BLUE_HOUSE,
  GREEN: GREEN_HOUSE,
  PURPLE: PURPLE_HOUSE,
};

export function normalizeHouseId(raw?: string | null): HouseId | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === 'red' ||
    cleaned === 'blue' ||
    cleaned === 'green' ||
    cleaned === 'purple'
  ) {
    return cleaned;
  }
  return null;
}

export function getHousePalette(raw?: string | null): HousePaletteEntry | null {
  const id = normalizeHouseId(raw);
  return id ? HOUSE_PALETTE[id] : null;
}

export function resolveHousePalette(
  raw?: string | null,
  fallback: HouseId = 'red',
): HousePaletteEntry {
  return getHousePalette(raw) ?? HOUSE_PALETTE[fallback];
}
