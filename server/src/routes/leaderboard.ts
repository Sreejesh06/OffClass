import { Router, type Router as IRouter, type Request, type Response } from "express";
import { getTopUsers, getOverallKey, getHouseKey } from "../lib/leaderboard.js";
import { getFairHouseStandings } from "../lib/houseStandings.js";
import { pollLinkedSheetsIfDue } from "../lib/googleSheetsSync.js";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/db.js";
import { logAction } from "../lib/audit.js";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { z } from "zod";
import type { House } from "@prisma/client";
import { deriveStudentBatch, parseYearFilter, type YearOfStudyFilter } from "shared";

const router: IRouter = Router();

// Zod schema for house validation
const HouseParamSchema = z.enum(["RED", "BLUE", "GREEN", "PURPLE"]);

function resolveYearQuery(
  raw: unknown
): { ok: true; year: YearOfStudyFilter | undefined } | { ok: false } {
  if (raw === undefined || raw === null) {
    return { ok: true, year: undefined };
  }
  const text = String(raw).trim().toLowerCase();
  if (!text || text === "all") {
    return { ok: true, year: undefined };
  }
  const parsed = parseYearFilter(text);
  if (parsed === null) {
    return { ok: false };
  }
  return { ok: true, year: parsed };
}

router.get("/overall", async (req: Request, res: Response): Promise<void> => {
  try {
    const yearQuery = resolveYearQuery(req.query.year);
    if (!yearQuery.ok) {
      res.status(400).json({ error: "Invalid year filter. Use 1, 2, 3, or 4." });
      return;
    }
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 50));
    const offset = Math.max(0, parseInt(req.query.offset as string, 10) || 0);
    const top = await getTopUsers(undefined, limit, offset, yearQuery.year);
    res.json({ leaderboard: top, year: yearQuery.year ?? null });
  } catch {
    res.status(500).json({ error: "Failed to fetch overall leaderboard" });
  }
});

router.get("/house/:house", async (req: Request, res: Response): Promise<void> => {
  try {
    const rawHouse = req.params.house;
    if (typeof rawHouse !== "string") {
      res.status(400).json({ error: "Invalid house parameter" });
      return;
    }
    const yearQuery = resolveYearQuery(req.query.year);
    if (!yearQuery.ok) {
      res.status(400).json({ error: "Invalid year filter. Use 1, 2, 3, or 4." });
      return;
    }
    const house = HouseParamSchema.parse(rawHouse.toUpperCase());
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 50));
    const offset = Math.max(0, parseInt(req.query.offset as string, 10) || 0);
    const top = await getTopUsers(house as House, limit, offset, yearQuery.year);
    res.json({ house, leaderboard: top, year: yearQuery.year ?? null });
  } catch {
    res.status(400).json({ error: "Invalid house" });
  }
});

router.get("/houses", async (req: Request, res: Response): Promise<void> => {
  try {
    const yearQuery = resolveYearQuery(req.query.year);
    if (!yearQuery.ok) {
      res.status(400).json({ error: "Invalid year filter. Use 1, 2, 3, or 4." });
      return;
    }
    const fair = await getFairHouseStandings({ year: yearQuery.year });
    res.json({
      year: yearQuery.year ?? null,
      bestHouse: fair.bestHouse,
      houseStandings: fair.standings,
      houseNormalization: {
        totalStudents: fair.totalStudents,
        populatedHouses: fair.populatedHouses,
        avgHouseSize: fair.avgHouseSize,
        method: fair.method,
      },
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch house standings" });
  }
});

router.get("/hall-of-fame", async (_req: Request, res: Response): Promise<void> => {
  try {
    const [topStudents, fair] = await Promise.all([
      prisma.user.findMany({
        where: { role: "STUDENT" },
        orderBy: { points: "desc" },
        take: 3,
        select: {
          id: true,
          name: true,
          house: true,
          points: true,
          rollNo: true,
          email: true,
          role: true,
          badges: {
            include: { badge: true }
          }
        }
      }),
      getFairHouseStandings(),
    ]);

    res.json({
      topStudents: topStudents.map((s, idx) => {
        const batch = deriveStudentBatch({
          rollNo: s.rollNo,
          email: s.email,
          role: s.role,
        });
        return {
          id: s.id,
          name: s.name,
          house: s.house,
          points: s.points,
          rank: idx + 1,
          badges: s.badges.length,
          yearOfStudy: batch.yearOfStudy,
          yearLabel: batch.yearLabel,
          batchLabel: batch.batchLabel,
        };
      }),
      houseStandings: fair.standings,
      houseNormalization: {
        totalStudents: fair.totalStudents,
        populatedHouses: fair.populatedHouses,
        avgHouseSize: fair.avgHouseSize,
        method: fair.method,
        bestHouse: fair.bestHouse,
      },
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch hall of fame" });
  }
});

/**
 * GET /api/leaderboard/house-score
 * Returns the weighted category breakdown and roster-normalized net score for each house.
 */
router.get("/house-score", async (req: Request, res: Response): Promise<void> => {
  try {
    const termName = typeof req.query.term === 'string' ? req.query.term : "Current";

    const [points, records, fair] = await Promise.all([
      prisma.housePoints.findMany({ where: { termName } }),
      prisma.disciplineRecord.findMany({
        where: { termName: termName === "Current" ? null : termName },
        include: { user: { select: { house: true } } }
      }),
      getFairHouseStandings(),
    ]);

    const penalties: Record<House, number> = { RED: 0, BLUE: 0, GREEN: 0, PURPLE: 0 };
    for (const r of records) {
      penalties[r.user.house] += r.pointsDeducted;
    }

    const metaByHouse = new Map(fair.standings.map((s) => [s.house, s]));
    const round2 = (n: number) => Math.round(n * 100) / 100;

    type HouseScoreEntry = {
      categories: Record<string, { earned: number; weighted: number }>;
      memberCount: number;
      multiplier: number;
      rawGrossScore: number;
      rawPenalties: number;
      rawNetScore: number;
      grossScore: number;
      penalties: number;
      netScore: number;
    };

    const makeBase = (house: House): HouseScoreEntry => {
      const meta = metaByHouse.get(house);
      return {
        categories: {},
        memberCount: meta?.memberCount ?? 0,
        multiplier: meta?.multiplier ?? 1,
        rawGrossScore: 0,
        rawPenalties: penalties[house],
        rawNetScore: 0,
        grossScore: 0,
        penalties: 0,
        netScore: 0,
      };
    };

    const houseStandings: Record<House, HouseScoreEntry> = {
      RED: makeBase("RED"),
      BLUE: makeBase("BLUE"),
      GREEN: makeBase("GREEN"),
      PURPLE: makeBase("PURPLE"),
    };

    for (const p of points) {
      const weighted = round2(p.weightedScore);
      houseStandings[p.house].categories[p.category] = {
        earned: p.earnedPoints,
        weighted,
      };
      houseStandings[p.house].rawGrossScore = round2(
        houseStandings[p.house].rawGrossScore + weighted
      );
    }

    for (const house of ["RED", "BLUE", "GREEN", "PURPLE"] as House[]) {
      const entry = houseStandings[house];
      entry.rawNetScore = round2(entry.rawGrossScore - entry.rawPenalties);
      entry.grossScore = round2(entry.rawGrossScore * entry.multiplier);
      entry.penalties = round2(entry.rawPenalties * entry.multiplier);
      entry.netScore = round2(entry.grossScore - entry.penalties);
    }

    const orderedHouses = (["RED", "BLUE", "GREEN", "PURPLE"] as House[])
      .map((house) => ({ house, ...houseStandings[house] }))
      .sort((a, b) => b.netScore - a.netScore || b.rawNetScore - a.rawNetScore);

    const hasScoreActivity = orderedHouses.some(
      (h) => h.netScore !== 0 || h.rawGrossScore > 0
    );

    const rankedHouses = orderedHouses.map((entry, idx) => {
      if (!hasScoreActivity) {
        return { ...entry, rank: 1 };
      }
      if (idx === 0) {
        return { ...entry, rank: 1 };
      }
      const prev = orderedHouses[idx - 1]!;
      const isSame =
        entry.netScore === prev.netScore && entry.rawNetScore === prev.rawNetScore;
      return { ...entry, rank: isSame ? idx : idx + 1 };
    });

    // Propagate exact shared ranks across 3+ way ties.
    for (let i = 1; i < rankedHouses.length; i++) {
      if (!hasScoreActivity) {
        rankedHouses[i]!.rank = 1;
        continue;
      }
      const prev = rankedHouses[i - 1]!;
      const curr = rankedHouses[i]!;
      if (curr.netScore === prev.netScore && curr.rawNetScore === prev.rawNetScore) {
        curr.rank = prev.rank;
      }
    }

    const bestHouse =
      hasScoreActivity && (rankedHouses[0]?.netScore ?? 0) > 0
        ? rankedHouses[0]!
        : null;

    res.json({ termName, standings: houseStandings, rankedHouses, bestHouse });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch weighted house scores" });
  }
});

/**
 * GET /api/leaderboard/most-improved
 * Ranks students by the total points they earned in the last 30 days.
 */
router.get("/most-improved", async (_req: Request, res: Response): Promise<void> => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Sum all positive point transactions per user over the last 30 days
    const transactions = await prisma.pointsTransaction.groupBy({
      by: ['userId'],
      where: {
        createdAt: { gte: thirtyDaysAgo },
        delta: { gt: 0 }
      },
      _sum: { delta: true },
      orderBy: { _sum: { delta: 'desc' } },
      take: 10
    });

    // Fetch user details for these top improvers
    const userIds = transactions.map(t => t.userId);
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, house: true, avatar: true, rollNo: true, email: true, role: true }
    });

    const userMap = new Map(users.map(u => [u.id, u]));

    const mostImproved = transactions.map((t, idx) => {
      const user = userMap.get(t.userId);
      const batch = user
        ? deriveStudentBatch({ rollNo: user.rollNo, email: user.email, role: user.role })
        : null;
      return {
        rank: idx + 1,
        id: t.userId,
        name: user?.name || "Unknown",
        house: user?.house || "UNKNOWN",
        avatar: user?.avatar,
        pointsGained: t._sum.delta || 0,
        yearOfStudy: batch?.yearOfStudy ?? null,
        yearLabel: batch?.yearLabel ?? null,
        batchLabel: batch?.batchLabel ?? null,
      };
    });

    res.json({ leaderboard: mostImproved });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch most improved leaderboard" });
  }
});

// Admin ONLY: Panic button to completely rebuild Redis from Postgres
router.post(
  "/admin/rebuild",
  requireAuth,
  requirePermission("term:reset"),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await prisma.user.findMany({
        where: { points: { gt: 0 } },
        select: { id: true, points: true, house: true },
      });

      const pipeline = redis.pipeline();

      // Wipe active sorted sets
      pipeline.del(getOverallKey());
      pipeline.del(getHouseKey("RED"));
      pipeline.del(getHouseKey("BLUE"));
      pipeline.del(getHouseKey("GREEN"));
      pipeline.del(getHouseKey("PURPLE"));

      // Bulk insert everything from Postgres
      for (const user of users) {
        pipeline.zadd(getOverallKey(), user.points, user.id);
        pipeline.zadd(getHouseKey(user.house), user.points, user.id);
      }

      await pipeline.exec();

      res.json({ message: "Leaderboard successfully rebuilt from source of truth." });
    } catch {
      res.status(500).json({ error: "Failed to rebuild leaderboard" });
    }
  }
);

// Admin ONLY: End of Term Snapshot & Reset
router.post(
  "/admin/snapshot",
  requireAuth,
  requirePermission("term:reset"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { termName } = req.body;
      if (!termName || typeof termName !== "string") {
        res.status(400).json({ error: "termName is required" });
        return;
      }

      // Fetch all students so accounts redeemed down to 0 points are still snapshotted
      const users = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: { id: true, house: true, points: true },
      });

      if (users.length === 0) {
        await logAction(req.user!.userId, "TERM_RESET", "SYSTEM", termName, {
          affectedStudents: users.length,
        });
        res.json({ message: "No active users to snapshot." });
        return;
      }

      // Fetch precise ranks via Redis pipeline
      const pipeline = redis.pipeline();
      for (const user of users) {
        pipeline.zrevrank(getOverallKey(), user.id);
        pipeline.zrevrank(getHouseKey(user.house), user.id);
      }
      const rankResults = await pipeline.exec();
      
      const snapshots = [];
      let rankResultIndex = 0;
      
      for (const user of users) {
        const overallRankRaw = rankResults?.[rankResultIndex]?.[1];
        const houseRankRaw = rankResults?.[rankResultIndex + 1]?.[1];
        
        const rankOverall = typeof overallRankRaw === "number" ? overallRankRaw + 1 : 0;
        const rankInHouse = typeof houseRankRaw === "number" ? houseRankRaw + 1 : 0;

        snapshots.push({
          termName,
          userId: user.id,
          house: user.house,
          points: user.points,
          rankOverall,
          rankInHouse
        });
        
        rankResultIndex += 2;
      }

      // 1. Transaction: Bulk insert snapshots, then wipe points
      await prisma.$transaction([
        prisma.leaderboardSnapshot.createMany({ data: snapshots }),
        prisma.user.updateMany({ where: { role: "STUDENT" }, data: { points: 0 } })
      ]);

      // 2. Wipe active sorted sets in Redis
      const wipePipeline = redis.pipeline();
      wipePipeline.del(getOverallKey());
      wipePipeline.del(getHouseKey("RED"));
      wipePipeline.del(getHouseKey("BLUE"));
      wipePipeline.del(getHouseKey("GREEN"));
      wipePipeline.del(getHouseKey("PURPLE"));
      await wipePipeline.exec();

      await logAction(req.user!.userId, "TERM_RESET", "SYSTEM", termName, {
        affectedStudents: users.length,
      });

      res.json({ message: `Term '${termName}' snapshotted and active points zeroed.` });
    } catch {
      res.status(500).json({ error: "Failed to execute term snapshot" });
    }
  }
);

/**
 * POST /api/leaderboard/sync-sheets
 * Throttled live sync trigger called by the Leaderboard UI.
 * Uses a 45-second cooldown lock so multiple viewers never hammer Google Sheets.
 */
router.post("/sync-sheets", async (_req: Request, res: Response): Promise<void> => {
  try {
    const result = await pollLinkedSheetsIfDue(45);
    res.json(result);
  } catch {
    res.status(200).json({ synced: false, changed: false, throttled: false });
  }
});

export default router;
