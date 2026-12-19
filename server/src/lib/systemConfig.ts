import { AchievementCategory } from "@prisma/client";
import { prisma } from "./db.js";

const CACHE_TTL_MS = process.env.NODE_ENV === "test" ? 0 : 10_000;

export const DEFAULT_CATEGORY_WEIGHTS: Record<AchievementCategory, number> = {
  [AchievementCategory.COMPETITION]: 0.25,
  [AchievementCategory.HACKATHON]: 0.25,
  [AchievementCategory.CTF]: 0.25,
  [AchievementCategory.CYBER_RANGE]: 0.15,
  [AchievementCategory.SOC_CSIRT]: 0.15,
  [AchievementCategory.SKILL_BADGES]: 0.15,
  [AchievementCategory.RESEARCH]: 0.10,
  [AchievementCategory.PUBLICATION]: 0.10,
  [AchievementCategory.INNOVATION]: 0.10,
  [AchievementCategory.INDUSTRY_ENGAGEMENT]: 0.10,
  [AchievementCategory.LEADERSHIP_MENTORING]: 0.05,
  [AchievementCategory.LEARNING_PARTICIPATION]: 0.05,
  [AchievementCategory.CERTIFICATION]: 0.05,
  [AchievementCategory.OPEN_SOURCE_COMMUNITY]: 0.05,
  [AchievementCategory.KNOWLEDGE_SHARING]: 0.05,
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

function getEnvDefaultDomains(): string[] {
  const raw = process.env.ALLOWED_EMAIL_DOMAIN || "@sece.ac.in";
  const parsed = raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
    .map((d) => (d.startsWith("@") ? d : `@${d}`));
  return parsed.length > 0 ? parsed : ["@sece.ac.in"];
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
  allowedDomains: readonly string[],
): boolean {
  const normalized = email.trim().toLowerCase();
  if (allowedDomains.length === 0) return true;
  return allowedDomains.some((domain) => {
    const clean = domain.trim().toLowerCase();
    if (!clean) return false;
    const suffix = clean.startsWith("@") ? clean : `@${clean}`;
    return normalized.endsWith(suffix);
  });
}

export async function getSystemConfig(): Promise<LiveSystemConfig> {
  const now = Date.now();
  if (CACHE_TTL_MS > 0 && cachedConfig && cachedConfig.expiresAt > now) {
    return cachedConfig.value;
  }

  const row = await prisma.systemConfig.findUnique({
    where: { id: "singleton" },
  });

  const envDomains = getEnvDefaultDomains();
  const config: LiveSystemConfig = row
    ? {
        allowedEmailDomains:
          row.allowedEmailDomains.length > 0
            ? row.allowedEmailDomains
            : envDomains,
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
        allowedEmailDomains: envDomains,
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
