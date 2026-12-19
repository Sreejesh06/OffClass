import { prisma } from "./db.js";
import { AchievementCategory, House } from "@prisma/client";
import { DEFAULT_CATEGORY_WEIGHTS, getSystemConfig } from "./systemConfig.js";

// Framework defined category weights across all active achievement pillars
export const CATEGORY_WEIGHTS: Record<AchievementCategory, number> = {
  ...DEFAULT_CATEGORY_WEIGHTS,
};

/**
 * Recalculate the house score breakdown based on approved achievements and category weights.
 * For the active "Current" term, all semesters are included so sheet imports tagged with
 * specific semesters (e.g. "Sem 3") count toward live house scores.
 */
export async function recalculateHouseScores(termName: string = "Current") {
  const houses: House[] = ["RED", "BLUE", "GREEN", "PURPLE"];
  const config = await getSystemConfig();
  const weights = config.categoryWeights ?? CATEGORY_WEIGHTS;

  for (const house of houses) {
    // 1. Get all approved achievements for the house in this term
    const achievements = await prisma.achievement.findMany({
      where: {
        status: "APPROVED",
        user: { house },
        ...(termName === "Current" ? {} : { semester: termName }),
      },
      select: { category: true, pointsAwarded: true }
    });

    // 2. Sum raw points by category
    const categoryTotals: Partial<Record<AchievementCategory, number>> = {};
    for (const a of achievements) {
      if (!a.pointsAwarded) continue;
      categoryTotals[a.category] = (categoryTotals[a.category] || 0) + a.pointsAwarded;
    }

    // Note: If we combined SOC into Cyber Range or Practice, we would map it here.
    // For now, we trust the strict mapping.

    // 3. Upsert HousePoints cache using a single batch transaction
    const upsertOps = Object.values(AchievementCategory).map(category => {
      const rawPoints = categoryTotals[category] || 0;
      const weight = weights[category] ?? 0;
      const weightedScore = rawPoints * weight;

      return prisma.housePoints.upsert({
        where: {
          house_termName_category: { house, termName, category }
        },
        update: {
          earnedPoints: rawPoints,
          weightedScore: weightedScore
        },
        create: {
          house,
          termName,
          category,
          earnedPoints: rawPoints,
          weightedScore: weightedScore
        }
      });
    });

    await prisma.$transaction(upsertOps);
  }
}
