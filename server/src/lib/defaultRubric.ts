import { prisma } from "./db.js";
import { rubricData } from "../../prisma/rubricData.js";
import type { LiveRubricEntry } from "shared";

const REQUIRED_RUBRIC_KEYS = rubricData.map((row) => row.activityKey);

/**
 * Ensures all default 4-tier rubric rows exist without overwriting admin-edited values.
 * Checks required activityKeys specifically so legacy rows in an existing database never
 * block new rubric keys from being inserted.
 * Uses a Postgres transaction-scoped advisory lock via $executeRaw (void return)
 * so concurrent first requests cannot collide.
 */
export async function ensureDefaultRubricSeeded(options?: {
  force?: boolean;
}): Promise<void> {
  if (!options?.force && process.env.NODE_ENV === "test") return;

  const existingRequiredCount = await prisma.pointsRubric.count({
    where: { activityKey: { in: REQUIRED_RUBRIC_KEYS } },
  });
  if (existingRequiredCount >= REQUIRED_RUBRIC_KEYS.length) return;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('seed:default_rubric'))`;
    await tx.pointsRubric.createMany({
      data: rubricData.map((row) => ({ ...row })),
      skipDuplicates: true,
    });
  });
}

/**
 * Fetches all PointsRubric rows indexed by activityKey for live scoring lookups.
 */
export async function getActiveRubricMap(): Promise<
  Map<string, LiveRubricEntry>
> {
  const rows = await prisma.pointsRubric.findMany({
    select: { id: true, activityKey: true, points: true, isActive: true },
  });
  const map = new Map<string, LiveRubricEntry>();
  for (const row of rows) {
    map.set(row.activityKey, {
      id: row.id,
      points: row.points,
      isActive: row.isActive,
    });
  }
  return map;
}
