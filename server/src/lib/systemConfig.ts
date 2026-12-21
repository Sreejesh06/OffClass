import { AchievementCategory } from "@prisma/client";
import { prisma } from "./db.js";
import {
  OFFICIAL_EMAIL_DOMAIN,
  isValidSeceEmail,
  validateAllowedEmailDomains,
} from "./emailGuard.js";

export const LOCKED_ALLOWED_EMAIL_DOMAINS: readonly string[] = [
  OFFICIAL_EMAIL_DOMAIN,
];

export { validateAllowedEmailDomains };

const CACHE_TTL_MS = process.env.NODE_ENV === "test" ? 0 : 10_000;

export const DEFAULT_CATEGORY_WEIGHTS: Record<AchievementCategory, number> = {
  // Tier 1: Top priority
  [AchievementCategory.BUG_BOUNTY]: 0.30,
  [AchievementCategory.STARTUP_PRODUCT]: 0.30,
  // Tier 2: Graded competition tracks
  [AchievementCategory.CTF]: 0.25,
  [AchievementCategory.HACKATHON]: 0.25,
  [AchievementCategory.COMPETITION]: 0.25,
  // Tier 3: Equal tier (Research, Certification, Project) + lab pillars
  [AchievementCategory.RESEARCH]: 0.15,
  [AchievementCategory.PUBLICATION]: 0.15,
  [AchievementCategory.CERTIFICATION]: 0.15,
  [AchievementCategory.PROJECT]: 0.15,
  [AchievementCategory.CYBER_RANGE]: 0.15,
  [AchievementCategory.SOC_CSIRT]: 0.15,
  [AchievementCategory.SKILL_BADGES]: 0.15,
  [AchievementCategory.INNOVATION]: 0.15,
  // Tier 4: Volunteering and community engagement
  [AchievementCategory.VOLUNTEERING]: 0.08,
  [AchievementCategory.INDUSTRY_ENGAGEMENT]: 0.08,
  [AchievementCategory.OPEN_SOURCE_COMMUNITY]: 0.08,
  [AchievementCategory.KNOWLEDGE_SHARING]: 0.08,
  [AchievementCategory.LEADERSHIP_MENTORING]: 0.08,
  [AchievementCategory.LEARNING_PARTICIPATION]: 0.08,
  [AchievementCategory.OTHER]: 0.05,
};

export interface LiveSystemConfig {
  allowedEmailDomains: string[];
  openSignupEnabled: boolean;
  requireEmailVerification: boolean;
  requireStaffTotp: boolean;
  activeTermName: string;
  complaintsEnabled: boolean;
  redemptionsEnabled: boolean;
  houseTransfersEnabled: boolean;
  blockchainAnchoring: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  categoryWeights: Record<AchievementCategory, number>;
  updatedById: string | null;
  updatedAt: Date | null;
}

interface CachedConfig {
  value: LiveSystemConfig;
  expiresAt: number;
}

let cachedConfig: CachedConfig | null = null;

export function invalidateSystemConfigCache(): void {
  cachedConfig = null;
}

function getLockedDomains(): string[] {
  return [OFFICIAL_EMAIL_DOMAIN];
}

export function normalizeCategoryWeights(
  raw: unknown,
): Record<AchievementCategory, number> {
  const merged: Record<AchievementCategory, number> = {
    ...DEFAULT_CATEGORY_WEIGHTS,
  };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    for (const cat of Object.values(AchievementCategory)) {
      const val = record[cat];
      if (typeof val === "number" && Number.isFinite(val) && val >= 0 && val <= 1) {
        merged[cat] = Math.round(val * 1000) / 1000;
      }
    }
  }
  return merged;
}

export function isEmailDomainAllowed(
  email: string,
  _allowedDomains?: readonly string[],
): boolean {
  return isValidSeceEmail(email);
}

export async function getSystemConfig(): Promise<LiveSystemConfig> {
  const now = Date.now();
  if (CACHE_TTL_MS > 0 && cachedConfig && cachedConfig.expiresAt > now) {
    return cachedConfig.value;
  }

  const row = await prisma.systemConfig.findUnique({
    where: { id: "singleton" },
  });

  const lockedDomains = getLockedDomains();
  const config: LiveSystemConfig = row
    ? {
        allowedEmailDomains: lockedDomains,
        openSignupEnabled: row.openSignupEnabled,
        requireEmailVerification: row.requireEmailVerification,
        requireStaffTotp: row.requireStaffTotp,
        activeTermName: row.activeTermName || "Current",
        complaintsEnabled: row.complaintsEnabled,
        redemptionsEnabled: row.redemptionsEnabled,
        houseTransfersEnabled: row.houseTransfersEnabled,
        blockchainAnchoring: row.blockchainAnchoring,
        maintenanceMode: row.maintenanceMode,
        maintenanceMessage: row.maintenanceMessage,
        categoryWeights: normalizeCategoryWeights(row.categoryWeights),
        updatedById: row.updatedById,
        updatedAt: row.updatedAt,
      }
    : {
        allowedEmailDomains: lockedDomains,
        openSignupEnabled: true,
        requireEmailVerification:
          process.env.REQUIRE_EMAIL_VERIFICATION === "true",
        requireStaffTotp: false,
        activeTermName: "Current",
        complaintsEnabled: true,
        redemptionsEnabled: true,
        houseTransfersEnabled: true,
        blockchainAnchoring: true,
        maintenanceMode: false,
        maintenanceMessage: null,
        categoryWeights: { ...DEFAULT_CATEGORY_WEIGHTS },
        updatedById: null,
        updatedAt: null,
      };

  if (CACHE_TTL_MS > 0) {
    cachedConfig = { value: config, expiresAt: now + CACHE_TTL_MS };
  }

  return config;
}
