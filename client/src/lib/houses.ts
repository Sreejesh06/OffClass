/**
 * Canonical Archival Mineral 4-House Palette & Specialization Registry.
 * Uses CSS custom properties (`var(--house-*)`) and `color-mix()` washes so
 * components adapt automatically between light and dark themes without
 * hardcoding generic Tailwind hex values.
 */

export type HouseId = 'red' | 'blue' | 'green' | 'purple';
export type HouseUpperKey = 'RED' | 'BLUE' | 'GREEN' | 'PURPLE';
export type HouseKey = HouseId | HouseUpperKey;

export interface HousePaletteEntry {
  readonly id: HouseId;
  readonly upperKey: HouseUpperKey;
  readonly code: string;
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly domain: string;
  readonly mascot: string;
  readonly motto: string;
  readonly philosophy: string;
  readonly banner: string;
  readonly focusSummary: string;
  readonly pigmentName: string;
  /** Curated visual plate path under `public/assets/houses/` */
  readonly artwork: string;
  /** Accessible description of the house visual plate */
  readonly artworkAlt: string;
  /** CSS `object-position` framing anchor for responsive crops */
  readonly artworkPosition: string;
  /** Adaptive CSS variable expression, e.g. `var(--house-red)` */
  readonly color: string;
  /** Raw custom property name, e.g. `--house-red` */
  readonly cssVar: string;
  /** Light Studio mineral hex reference */
  readonly lightHex: string;
  /** Dark Obsidian luminous mineral hex reference (also used over dark imagery) */
  readonly darkHex: string;
  /** 10% translucent surface wash via `color-mix()` */
  readonly surface: string;
  /** 16% stronger translucent surface wash via `color-mix()` */
  readonly surfaceStrong: string;
  /** 26% translucent border tint via `color-mix()` */
  readonly border: string;
  /** 38% translucent focus/highlight ring tint via `color-mix()` */
  readonly ring: string;
  /** Representative operational tooling and lab stack for this discipline */
  readonly coreTools: readonly string[];
  /** Concrete proof-of-work deliverables students log for House Cup points */
  readonly deliverables: readonly string[];
  /** Canonical SECE Cybersecurity specialization tracks */
  readonly skillsets: readonly string[];
}

const RED_HOUSE: HousePaletteEntry = {
  id: 'red',
  upperKey: 'RED',
  code: '01 / OFFENSE',
  name: 'Red House',
  shortName: 'Red',
  subtitle: 'The Offensive Force',
  domain: 'Offensive Security & Adversary Simulation',
  mascot: 'Lion',
  motto: 'Find. Break. Improve.',
  philosophy: 'We think like adversaries to make systems stronger.',
  banner: 'Offense today. A safer tomorrow.',
  focusSummary:
    'Red House trains students in structured reconnaissance, web and binary exploitation, Active Directory attack paths, and disciplined red-team reporting so vulnerabilities are uncovered before real adversaries find them.',
  pigmentName: 'Venetian Carmine',
  artwork: '/assets/houses/red-house.jpg',
  artworkAlt:
    'Dark obsidian vertical fluted glass refracting glowing Venetian carmine light waves',
  artworkPosition: '50% 50%',
  color: 'var(--house-red)',
  cssVar: '--house-red',
  lightHex: '#A82E26',
  darkHex: '#E06B60',
  surface: 'color-mix(in srgb, var(--house-red) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-red) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-red) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-red) 38%, transparent)',
  coreTools: ['Burp Suite', 'Nmap', 'Pwntools', 'BloodHound', 'Metasploit'],
  deliverables: [
    'CTF solve writeups & team podiums',
    'HackTheBox machine completions',
    'Scoped vulnerability disclosure reports',
  ],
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
  code: '02 / DEFENSE',
  name: 'Blue House',
  shortName: 'Blue',
  subtitle: 'The Defensive Shield',
  domain: 'SOC, Detection Engineering & Digital Forensics',
  mascot: 'Wolf',
  motto: 'Detect. Defend. Stay Ahead.',
  philosophy: 'We build resilient systems and defend what matters.',
  banner: 'Strong systems. Safer tomorrows.',
  focusSummary:
    'Blue House focuses on telemetry engineering, SIEM triage, packet and memory forensics, and rapid incident containment—turning raw host and network logs into decisive defensive action.',
  pigmentName: 'Prussian Cobalt',
  artwork: '/assets/houses/blue-house.jpg',
  artworkAlt:
    'Dark obsidian vertical fluted glass refracting deep Prussian cobalt and silver light waves',
  artworkPosition: '50% 50%',
  color: 'var(--house-blue)',
  cssVar: '--house-blue',
  lightHex: '#224E72',
  darkHex: '#74A3C8',
  surface: 'color-mix(in srgb, var(--house-blue) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-blue) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-blue) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-blue) 38%, transparent)',
  coreTools: ['Wazuh / SIEM', 'Wireshark', 'Sigma / YARA', 'Volatility', 'Zeek'],
  deliverables: [
    'Custom Sigma & YARA detection rules',
    'PCAP and memory forensic investigations',
    'Incident response tabletop playbooks',
  ],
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
  code: '03 / SYSTEMS',
  name: 'Green House',
  shortName: 'Green',
  subtitle: 'The Innovation Engine',
  domain: 'AppSec, Cryptography & Systems R&D',
  mascot: 'Phoenix',
  motto: 'Build. Research. Create.',
  philosophy: 'We turn ideas into solutions for real-world impact.',
  banner: 'Ideas today. Impact tomorrow.',
  focusSummary:
    'Green House engineers security directly into software, containers, firmware, and cryptographic protocols—shipping hardened tools, automated CI guardrails, and open-source security prototypes.',
  pigmentName: 'Botanical Cypress',
  artwork: '/assets/houses/green-house.jpg',
  artworkAlt:
    'Dark obsidian vertical fluted glass refracting luminous botanical cypress and emerald light waves',
  artworkPosition: '60% 50%',
  color: 'var(--house-green)',
  cssVar: '--house-green',
  lightHex: '#265C47',
  darkHex: '#6DB898',
  surface: 'color-mix(in srgb, var(--house-green) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-green) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-green) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-green) 38%, transparent)',
  coreTools: ['Docker / K8s', 'Semgrep', 'Rust / Go', 'OpenSSL', 'GitHub Actions'],
  deliverables: [
    'Hardened open-source tools & pull requests',
    'DevSecOps & container hardening audits',
    'Applied cryptography & IoT lab builds',
  ],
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
  code: '04 / STRATEGY',
  name: 'Purple House',
  shortName: 'Purple',
  subtitle: 'The Strategic Mind',
  domain: 'Threat Intelligence, OSINT & Cyber Governance',
  mascot: 'Panther',
  motto: 'Analyse. Solve. Lead.',
  philosophy: 'We connect people, processes and possibilities.',
  banner: 'Think beyond. Secure for all.',
  focusSummary:
    'Purple House bridges technical signals with strategic decisions—mapping adversary campaigns through OSINT and MITRE ATT&CK while shaping privacy, compliance, and organizational resilience.',
  pigmentName: 'Imperial Aubergine',
  artwork: '/assets/houses/purple-house.jpg',
  artworkAlt:
    'Dark obsidian vertical fluted glass with fine grain refracting an imperial aubergine light beam',
  artworkPosition: '35% 50%',
  color: 'var(--house-purple)',
  cssVar: '--house-purple',
  lightHex: '#5D376E',
  darkHex: '#B58CCB',
  surface: 'color-mix(in srgb, var(--house-purple) 10%, transparent)',
  surfaceStrong: 'color-mix(in srgb, var(--house-purple) 16%, transparent)',
  border: 'color-mix(in srgb, var(--house-purple) 26%, transparent)',
  ring: 'color-mix(in srgb, var(--house-purple) 38%, transparent)',
  coreTools: ['MISP', 'Maltego / OSINT', 'MITRE ATT&CK', 'ISO 27001', 'NIST CSF'],
  deliverables: [
    'Threat intelligence briefs & ATT&CK maps',
    'OSINT investigation dossiers',
    'GRC, privacy & risk posture reviews',
  ],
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
