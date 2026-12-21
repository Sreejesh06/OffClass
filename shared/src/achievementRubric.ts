export const EVENT_LEVELS = [
  "COLLEGE",
  "NATIONAL",
  "INDUSTRY",
  "INTERNATIONAL",
] as const;

export type EventLevel = (typeof EVENT_LEVELS)[number];

export const EVENT_LEVEL_LABELS: Record<EventLevel, string> = {
  COLLEGE: "College / University",
  NATIONAL: "National",
  INDUSTRY: "Industry / Corporate",
  INTERNATIONAL: "International",
};

export const EVENT_LEVEL_SHORT_LABELS: Record<EventLevel, string> = {
  COLLEGE: "College",
  NATIONAL: "National",
  INDUSTRY: "Industry",
  INTERNATIONAL: "International",
};

export const CATEGORY_DISPLAY_LABELS: Record<string, string> = {
  BUG_BOUNTY: "CVE & Bug Bounty",
  STARTUP_PRODUCT: "Startup Product",
  CTF: "CTF",
  HACKATHON: "Hackathon",
  COMPETITION: "Technical Competition",
  RESEARCH: "Research Paper",
  PUBLICATION: "Research & Publication",
  CERTIFICATION: "Certification",
  PROJECT: "Technical Project",
  VOLUNTEERING: "Event Volunteering",
  SKILL_BADGES: "Skill Badges",
  CYBER_RANGE: "Cyber Range Labs",
  SOC_CSIRT: "SOC & CSIRT Ops",
  INNOVATION: "Tooling & Innovation",
  INDUSTRY_ENGAGEMENT: "Industry Engagement",
  OPEN_SOURCE_COMMUNITY: "Open Source & Community",
  KNOWLEDGE_SHARING: "Workshops & Knowledge Sharing",
  LEADERSHIP_MENTORING: "Leadership & Mentoring",
  LEARNING_PARTICIPATION: "Learning Participation",
  OTHER: "General Activities",
};

export type RubricTier = 1 | 2 | 3 | 4;

export interface StudentSubmissionCategoryOption {
  value:
    | "BUG_BOUNTY"
    | "STARTUP_PRODUCT"
    | "CTF"
    | "HACKATHON"
    | "RESEARCH"
    | "CERTIFICATION"
    | "PROJECT"
    | "VOLUNTEERING";
  label: string;
  tier: RubricTier;
  tierBadge: string;
  summary: string;
  proofHint: string;
  proofPlaceholder: string;
  requiresLevel: boolean;
  requiresProofUrl: boolean;
}

export const STUDENT_SUBMISSION_CATEGORIES: readonly StudentSubmissionCategoryOption[] = [
  {
    value: "BUG_BOUNTY",
    label: "CVE & Bug Bounty",
    tier: 1,
    tierBadge: "Tier 1 · Priority",
    summary: "Highest priority marks for published CVEs, paid bounties, and triaged reports.",
    proofHint: "Published CVEs require a CVE ID plus an advisory link or screenshot. Bounties and VDPs require report proof.",
    proofPlaceholder: "https://nvd.nist.gov/vuln/detail/CVE-2026-...",
    requiresLevel: false,
    requiresProofUrl: false,
  },
  {
    value: "STARTUP_PRODUCT",
    label: "Startup Product",
    tier: 1,
    tierBadge: "Tier 1 · Priority",
    summary: "Real-world deployed or incubated products with live verification links.",
    proofHint: "Requires a live product URL, public repository, or incubation acceptance proof link.",
    proofPlaceholder: "https://your-product.com or incubation proof URL",
    requiresLevel: false,
    requiresProofUrl: true,
  },
  {
    value: "CTF",
    label: "CTF",
    tier: 2,
    tierBadge: "Tier 2 · By level",
    summary: "Scored separately from hackathons by competition level and verified standing.",
    proofHint: "Attach a CTFtime scoreboard URL, official result link, or certificate screenshot.",
    proofPlaceholder: "https://ctftime.org/event/...",
    requiresLevel: true,
    requiresProofUrl: false,
  },
  {
    value: "HACKATHON",
    label: "Hackathon",
    tier: 2,
    tierBadge: "Tier 2 · By level",
    summary: "Scored separately from CTFs by competition level and verified standing.",
    proofHint: "Attach a Devpost/Unstop link, organizer result page, or certificate screenshot.",
    proofPlaceholder: "https://devpost.com/software/...",
    requiresLevel: true,
    requiresProofUrl: false,
  },
  {
    value: "RESEARCH",
    label: "Research Paper",
    tier: 3,
    tierBadge: "Tier 3 · Equal (60 pts)",
    summary: "Equal points with Certifications and Technical Projects.",
    proofHint: "Attach a DOI, conference acceptance link, arXiv preprint, or PDF screenshot.",
    proofPlaceholder: "https://doi.org/10.... or arXiv URL",
    requiresLevel: false,
    requiresProofUrl: false,
  },
  {
    value: "CERTIFICATION",
    label: "Certification",
    tier: 3,
    tierBadge: "Tier 3 · Equal (60 pts)",
    summary: "Equal points with Research Papers and Technical Projects.",
    proofHint: "Attach a Credly/issuer verification URL or screenshot of the issued credential.",
    proofPlaceholder: "https://www.credly.com/badges/...",
    requiresLevel: false,
    requiresProofUrl: false,
  },
  {
    value: "PROJECT",
    label: "Technical Project",
    tier: 3,
    tierBadge: "Tier 3 · Equal (60 pts)",
    summary: "Equal points with Research Papers and Certifications.",
    proofHint: "Attach a GitHub repository, live demo URL, or architecture screenshot.",
    proofPlaceholder: "https://github.com/username/project",
    requiresLevel: false,
    requiresProofUrl: false,
  },
  {
    value: "VOLUNTEERING",
    label: "Event Volunteering",
    tier: 4,
    tierBadge: "Tier 4 · 25 pts / event",
    summary: "Awarded per verified department event, CTF crew shift, or workshop organized.",
    proofHint: "Attach an event crew sheet link, organizer confirmation email screenshot, or photo proof.",
    proofPlaceholder: "https://event-page-or-confirmation-link",
    requiresLevel: false,
    requiresProofUrl: false,
  },
];

export type StudentSubmissionCategory =
  (typeof STUDENT_SUBMISSION_CATEGORIES)[number]["value"];

export const STANDING_PRESETS_BY_CATEGORY: Record<
  StudentSubmissionCategory,
  readonly string[]
> = {
  BUG_BOUNTY: [
    "Published CVE",
    "Paid Bounty / Hall of Fame",
    "Triaged Vulnerability (VDP)",
  ],
  STARTUP_PRODUCT: [
    "Incubated / Active Users",
    "Deployed Production Product",
  ],
  CTF: [
    "1st Place",
    "2nd Place",
    "3rd Place",
    "Finalist",
    "Top 10",
    "Verified Participation",
  ],
  HACKATHON: [
    "1st Place",
    "2nd Place",
    "3rd Place",
    "Finalist",
    "Top 10",
    "Verified Participation",
  ],
  RESEARCH: [
    "Published Paper",
    "Accepted Conference / Journal Paper",
    "Security Whitepaper",
  ],
  CERTIFICATION: [
    "Certified (Exam Passed)",
    "Credential Issued",
  ],
  PROJECT: [
    "Deployed Security / Engineering Project",
    "Completed Open-Source Project",
  ],
  VOLUNTEERING: [
    "Event Volunteer",
    "CTF / Lab Crew",
    "Workshop Organizer",
  ],
};

export interface RubricDefinition {
  category: string;
  activityKey: string;
  description: string;
  points: number;
  tier: RubricTier;
  isBonus?: boolean;
  capPerTerm?: number | null;
}

export const CORE_RUBRIC_DEFINITIONS: readonly RubricDefinition[] = [
  // Tier 1: CVE / Bug Bounty & Startup Product (highest priority)
  {
    category: "BUG_BOUNTY",
    activityKey: "CVE_PUBLISHED",
    description: "Tier 1: Published CVE advisory (CVE ID and advisory proof required)",
    points: 250,
    tier: 1,
  },
  {
    category: "BUG_BOUNTY",
    activityKey: "BUG_BOUNTY_PAID_HOF",
    description: "Tier 1: Validated paid bug bounty or official vendor Hall of Fame",
    points: 200,
    tier: 1,
  },
  {
    category: "BUG_BOUNTY",
    activityKey: "BUG_BOUNTY_TRIAGED",
    description: "Tier 1: Triaged vulnerability disclosure (VDP acceptance proof)",
    points: 160,
    tier: 1,
  },
  {
    category: "STARTUP_PRODUCT",
    activityKey: "STARTUP_INCUBATED_TRACTION",
    description: "Tier 1: Startup product with incubation, revenue, or active user traction",
    points: 220,
    tier: 1,
  },
  {
    category: "STARTUP_PRODUCT",
    activityKey: "STARTUP_DEPLOYED_PRODUCT",
    description: "Tier 1: Deployed production product or SaaS with live verification URL",
    points: 175,
    tier: 1,
  },

  // Tier 2: CTF track (College < National < Industry / Corporate < International)
  {
    category: "CTF",
    activityKey: "CTF_CLG_WIN",
    description: "Tier 2: College / University CTF winner or podium (1st to 3rd)",
    points: 70,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_CLG_FINALIST",
    description: "Tier 2: College / University CTF finalist or top 10",
    points: 45,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_CLG_PARTICIPATION",
    description: "Tier 2: College / University CTF verified participation",
    points: 20,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_NAT_WIN",
    description: "Tier 2: National CTF winner or podium (1st to 3rd)",
    points: 100,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_NAT_FINALIST",
    description: "Tier 2: National CTF finalist or top 10",
    points: 70,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_NAT_PARTICIPATION",
    description: "Tier 2: National CTF verified participation",
    points: 35,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_IND_WIN",
    description: "Tier 2: Industry / Corporate CTF winner or podium (1st to 3rd)",
    points: 125,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_IND_FINALIST",
    description: "Tier 2: Industry / Corporate CTF finalist or top 10",
    points: 85,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_IND_PARTICIPATION",
    description: "Tier 2: Industry / Corporate CTF verified participation",
    points: 50,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_INTL_WIN",
    description: "Tier 2: International CTF winner or podium (1st to 3rd)",
    points: 150,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_INTL_FINALIST",
    description: "Tier 2: International CTF finalist or top 10",
    points: 105,
    tier: 2,
  },
  {
    category: "CTF",
    activityKey: "CTF_INTL_PARTICIPATION",
    description: "Tier 2: International CTF verified participation",
    points: 65,
    tier: 2,
  },

  // Tier 2: Hackathon track (College < National < Industry / Corporate < International)
  {
    category: "HACKATHON",
    activityKey: "HACK_CLG_WIN",
    description: "Tier 2: College / University Hackathon winner or podium (1st to 3rd)",
    points: 70,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_CLG_FINALIST",
    description: "Tier 2: College / University Hackathon finalist or top 10",
    points: 45,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_CLG_PARTICIPATION",
    description: "Tier 2: College / University Hackathon verified participation",
    points: 20,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_NAT_WIN",
    description: "Tier 2: National Hackathon winner or podium (1st to 3rd)",
    points: 100,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_NAT_FINALIST",
    description: "Tier 2: National Hackathon finalist or top 10",
    points: 70,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_NAT_PARTICIPATION",
    description: "Tier 2: National Hackathon verified participation",
    points: 35,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_IND_WIN",
    description: "Tier 2: Industry / Corporate Hackathon winner or podium (1st to 3rd)",
    points: 125,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_IND_FINALIST",
    description: "Tier 2: Industry / Corporate Hackathon finalist or top 10",
    points: 85,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_IND_PARTICIPATION",
    description: "Tier 2: Industry / Corporate Hackathon verified participation",
    points: 50,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_INTL_WIN",
    description: "Tier 2: International Hackathon winner or podium (1st to 3rd)",
    points: 150,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_INTL_FINALIST",
    description: "Tier 2: International Hackathon finalist or top 10",
    points: 105,
    tier: 2,
  },
  {
    category: "HACKATHON",
    activityKey: "HACK_INTL_PARTICIPATION",
    description: "Tier 2: International Hackathon verified participation",
    points: 65,
    tier: 2,
  },

  // Tier 3: Equal points tier (Research, Certification, Project)
  {
    category: "RESEARCH",
    activityKey: "TIER3_RESEARCH",
    description: "Tier 3: Published or accepted research paper / whitepaper",
    points: 60,
    tier: 3,
  },
  {
    category: "CERTIFICATION",
    activityKey: "TIER3_CERTIFICATION",
    description: "Tier 3: Verified technical or security certification",
    points: 60,
    tier: 3,
  },
  {
    category: "PROJECT",
    activityKey: "TIER3_PROJECT",
    description: "Tier 3: Verified engineering or security project",
    points: 60,
    tier: 3,
  },

  // Tier 4: Event volunteering per event
  {
    category: "VOLUNTEERING",
    activityKey: "TIER4_VOLUNTEER_EVENT",
    description: "Tier 4: Event volunteering, CTF crew, or workshop organizing (per event)",
    points: 25,
    tier: 4,
    capPerTerm: 6,
  },
];

const CORE_BY_KEY = new Map<string, RubricDefinition>(
  CORE_RUBRIC_DEFINITIONS.map((item) => [item.activityKey, item])
);

export const CVE_ID_REGEX = /^CVE-\d{4}-\d{4,}$/i;

export const CATEGORY_TIER_META: Record<
  string,
  { tier: RubricTier; label: string; sortOrder: number }
> = {
  BUG_BOUNTY: { tier: 1, label: "Tier 1 · Priority", sortOrder: 1 },
  STARTUP_PRODUCT: { tier: 1, label: "Tier 1 · Priority", sortOrder: 2 },
  CTF: { tier: 2, label: "Tier 2 · Graded by level", sortOrder: 3 },
  HACKATHON: { tier: 2, label: "Tier 2 · Graded by level", sortOrder: 4 },
  COMPETITION: { tier: 2, label: "Tier 2 · Sheet import", sortOrder: 5 },
  RESEARCH: { tier: 3, label: "Tier 3 · Equal (60 pts)", sortOrder: 6 },
  PUBLICATION: { tier: 3, label: "Tier 3 · Equal (60 pts)", sortOrder: 7 },
  CERTIFICATION: { tier: 3, label: "Tier 3 · Equal (60 pts)", sortOrder: 8 },
  PROJECT: { tier: 3, label: "Tier 3 · Equal (60 pts)", sortOrder: 9 },
  VOLUNTEERING: { tier: 4, label: "Tier 4 · Per event", sortOrder: 10 },
};

export interface LiveRubricEntry {
  id?: string;
  points: number;
  isActive?: boolean;
}

export interface AchievementScoringInput {
  category: string;
  eventLevel?: string | null;
  position?: string | null;
  title?: string | null;
  cveId?: string | null;
}

export interface ResolvedAchievementScoring {
  activityKey: string;
  tier: RubricTier;
  tierLabel: string;
  points: number;
  description: string;
  normalizedLevel: EventLevel | null;
  rubricId: string | null;
}

export function isEventLevel(value: unknown): value is EventLevel {
  return (
    typeof value === "string" &&
    (EVENT_LEVELS as readonly string[]).includes(value.toUpperCase())
  );
}

function inferEventLevel(input: AchievementScoringInput): EventLevel {
  if (input.eventLevel && isEventLevel(input.eventLevel)) {
    return input.eventLevel.toUpperCase() as EventLevel;
  }
  const combined = `${input.title ?? ""} ${input.position ?? ""}`;
  if (/\binternational\b/i.test(combined)) return "INTERNATIONAL";
  if (/\b(industry|corporate|enterprise)\b/i.test(combined)) return "INDUSTRY";
  if (/\bnational\b/i.test(combined)) return "NATIONAL";
  return "COLLEGE";
}

function levelToKeySegment(level: EventLevel): "CLG" | "NAT" | "IND" | "INTL" {
  switch (level) {
    case "INTERNATIONAL":
      return "INTL";
    case "INDUSTRY":
      return "IND";
    case "NATIONAL":
      return "NAT";
    case "COLLEGE":
    default:
      return "CLG";
  }
}

function inferCompetitionStanding(position?: string | null): "WIN" | "FINALIST" | "PARTICIPATION" {
  const pos = (position ?? "").trim();
  if (
    /\b(1st|2nd|3rd|first|second|third|winner|champion|gold|silver|bronze|runner[\s-]?up|podium|prize won)\b/i.test(
      pos
    )
  ) {
    return "WIN";
  }
  if (
    /\b(finalist|top\s*(5|10|15|20|25|50)|special prize|track winner|honorable|shortlist)\b/i.test(
      pos
    )
  ) {
    return "FINALIST";
  }
  return "PARTICIPATION";
}

function tierDisplayLabel(tier: RubricTier): string {
  switch (tier) {
    case 1:
      return "Tier 1 · Top Priority";
    case 2:
      return "Tier 2 · Competition Level";
    case 3:
      return "Tier 3 · Equal Tier";
    case 4:
      return "Tier 4 · Event Volunteering";
  }
}

/**
 * Pure scoring resolver shared by the student submission form preview and backend API.
 * Uses live rubric values from Postgres when supplied so admin edits reflect immediately.
 */
export function resolveAchievementScoring(
  input: AchievementScoringInput,
  liveRubricByKey?: ReadonlyMap<string, LiveRubricEntry>
): ResolvedAchievementScoring {
  const cat = (input.category ?? "").toUpperCase();
  const pos = (input.position ?? "").trim();
  const cve = (input.cveId ?? "").trim();

  let activityKey: string;
  let tier: RubricTier;
  let normalizedLevel: EventLevel | null = null;

  if (cat === "BUG_BOUNTY") {
    tier = 1;
    if (CVE_ID_REGEX.test(cve) || /\bcve\b/i.test(pos)) {
      activityKey = "CVE_PUBLISHED";
    } else if (/\b(bounty|paid|reward|hall of fame|hof)\b/i.test(pos)) {
      activityKey = "BUG_BOUNTY_PAID_HOF";
    } else {
      activityKey = "BUG_BOUNTY_TRIAGED";
    }
  } else if (cat === "STARTUP_PRODUCT") {
    tier = 1;
    if (/\b(incubat|funded|seed|revenue|paying|customer|active users|traction)\b/i.test(pos)) {
      activityKey = "STARTUP_INCUBATED_TRACTION";
    } else {
      activityKey = "STARTUP_DEPLOYED_PRODUCT";
    }
  } else if (cat === "CTF" || cat === "HACKATHON" || cat === "COMPETITION") {
    tier = 2;
    normalizedLevel = inferEventLevel(input);
    const standing = inferCompetitionStanding(pos);
    const prefix = cat === "HACKATHON" ? "HACK" : "CTF";
    activityKey = `${prefix}_${levelToKeySegment(normalizedLevel)}_${standing}`;
  } else if (cat === "RESEARCH" || cat === "PUBLICATION") {
    tier = 3;
    activityKey = "TIER3_RESEARCH";
  } else if (cat === "CERTIFICATION") {
    tier = 3;
    activityKey = "TIER3_CERTIFICATION";
  } else if (cat === "PROJECT" || cat === "INNOVATION") {
    tier = 3;
    activityKey = "TIER3_PROJECT";
  } else {
    tier = 4;
    activityKey = "TIER4_VOLUNTEER_EVENT";
  }

  const def = CORE_BY_KEY.get(activityKey);
  const live = liveRubricByKey?.get(activityKey);
  const useLive = Boolean(live && live.isActive !== false);

  return {
    activityKey,
    tier,
    tierLabel: tierDisplayLabel(tier),
    points: useLive ? live!.points : (def?.points ?? 25),
    description: def?.description ?? "Verified achievement",
    normalizedLevel,
    rubricId: useLive ? (live!.id ?? null) : null,
  };
}
