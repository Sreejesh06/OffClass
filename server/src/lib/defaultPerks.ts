import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./db.js";

export type PerkCategory = "ON_DUTY" | "LEAVE" | "LAB_ACCESS" | "CAREER" | "GENERAL";

export interface DefaultPerkSeed {
  name: string;
  description: string;
  category: PerkCategory;
  cost: number;
  quantityRemaining: number;
  claimLimit: number;
  requiresSchedule: boolean;
  imageUrl: string;
  isActive: boolean;
}

// Deprecated default perks removed from the active catalogue.
// Unredeemed rows are deleted; rows with historical redemptions are deactivated to preserve history.
export const RETIRED_DEFAULT_PERK_NAMES = [
  "Priority CTF & Workshop Seat",
  "Faculty Internship & Placement Referral",
] as const;

const LEGACY_LEAVE_PERK_RENAMES: ReadonlyArray<{
  from: string;
  to: string;
  description: string;
}> = [
  {
    from: "Half-Day Flex Leave Pass",
    to: "Half-Day Free Leave Pass",
    description:
      "Approved half-day free leave pass subject to department faculty review and scheduling.",
  },
  {
    from: "Full-Day Personal Academic Leave",
    to: "Full-Day Free Leave Pass",
    description:
      "One full-day department-approved free leave pass redeemable once per semester.",
  },
];

// Calibrated to Cryptid's semester economy (1 cert = 100 pts, CTF/hackathon entries = 5 to 20 pts,
// synced platforms = 50 to 400 pts per term, points reset each semester).
export const DEFAULT_DEPARTMENT_PERKS: readonly DefaultPerkSeed[] = [
  {
    name: "Half-Day On-Duty (OD) Pass",
    description:
      "Faculty-approved forenoon or afternoon OD attendance pass for competitions, lab sprints, or security events.",
    category: "ON_DUTY",
    cost: 150,
    quantityRemaining: 60,
    claimLimit: 3,
    requiresSchedule: true,
    imageUrl: "/assets/perks/od-half-day.jpg",
    isActive: true,
  },
  {
    name: "Half-Day Free Leave Pass",
    description:
      "Approved half-day free leave pass subject to department faculty review and scheduling.",
    category: "LEAVE",
    cost: 220,
    quantityRemaining: 35,
    claimLimit: 2,
    requiresSchedule: true,
    imageUrl: "/assets/perks/leave-flex.jpg",
    isActive: true,
  },
  {
    name: "Full-Day On-Duty (OD) Pass",
    description:
      "Full-day official OD attendance pass for external CTFs, hackathons, conferences, or research fieldwork.",
    category: "ON_DUTY",
    cost: 280,
    quantityRemaining: 40,
    claimLimit: 2,
    requiresSchedule: true,
    imageUrl: "/assets/perks/od-full-day.jpg",
    isActive: true,
  },
  {
    name: "Full-Day Free Leave Pass",
    description:
      "One full-day department-approved free leave pass redeemable once per semester.",
    category: "LEAVE",
    cost: 400,
    quantityRemaining: 25,
    claimLimit: 1,
    requiresSchedule: true,
    imageUrl: "/assets/perks/leave-full-day.jpg",
    isActive: true,
  },
];

type DbClient = Pick<PrismaClient, "$queryRaw"> | Pick<Prisma.TransactionClient, "$queryRaw">;

/**
 * Returns the timestamp of the most recent term reset boundary.
 * Mirrors the cutoff used by House Cup standings so claim limits reset cleanly each term.
 */
export async function getCurrentTermCutoffDate(db: DbClient = prisma): Promise<Date> {
  // Prisma stores DateTime columns as UTC TIMESTAMP(3) without time zone.
  // Using ::timestamp avoids session-timezone shifts when casting naive UTC values to timestamptz.
  const rows = await db.$queryRaw<Array<{ cutoff: Date }>>`
    SELECT GREATEST(
      COALESCE((SELECT MAX("snapshotDate") FROM "LeaderboardSnapshot"), '1970-01-01'::timestamp),
      COALESCE((SELECT MAX("createdAt") FROM "AuditLog" WHERE action = 'TERM_RESET'), '1970-01-01'::timestamp)
    ) AS cutoff
  `;
  const cutoff = rows[0]?.cutoff;
  return cutoff instanceof Date ? cutoff : new Date(0);
}

/**
 * Lazily seeds the 4 default OD and Free Leave passes when the catalog is empty,
 * and reconciles deprecated default perks / legacy leave titles on existing databases.
 * Uses a Postgres transaction-scoped advisory lock to prevent concurrent races.
 */
export async function ensureDefaultPerksSeeded(options?: { force?: boolean }): Promise<void> {
  if (!options?.force && process.env.NODE_ENV === "test") return;

  const [existingCount, pendingMigrationCount] = await Promise.all([
    prisma.perkItem.count(),
    prisma.perkItem.count({
      where: {
        OR: [
          { name: { in: [...RETIRED_DEFAULT_PERK_NAMES] }, isActive: true },
          { name: { in: [...RETIRED_DEFAULT_PERK_NAMES] }, redemptions: { none: {} } },
          { name: { in: LEGACY_LEAVE_PERK_RENAMES.map((r) => r.from) } },
        ],
      },
    }),
  ]);
  if (existingCount > 0 && pendingMigrationCount === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('seed:default_perks'))`;

    await tx.perkItem.deleteMany({
      where: {
        name: { in: [...RETIRED_DEFAULT_PERK_NAMES] },
        redemptions: { none: {} },
      },
    });

    await tx.perkItem.updateMany({
      where: {
        name: { in: [...RETIRED_DEFAULT_PERK_NAMES] },
        isActive: true,
      },
      data: { isActive: false },
    });

    for (const rename of LEGACY_LEAVE_PERK_RENAMES) {
      const targetCount = await tx.perkItem.count({ where: { name: rename.to } });
      if (targetCount === 0) {
        await tx.perkItem.updateMany({
          where: { name: rename.from },
          data: { name: rename.to, description: rename.description },
        });
      }
    }

    const countInsideLock = await tx.perkItem.count();
    if (countInsideLock === 0) {
      await tx.perkItem.createMany({
        data: DEFAULT_DEPARTMENT_PERKS.map((p) => ({ ...p })),
      });
    }
  });
}
