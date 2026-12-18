import { redis } from "./redis.js";
import { prisma } from "./db.js";
import type { House } from "@prisma/client";

export const getOverallKey = (): string => "leaderboard:overall";
export const getHouseKey = (house: House): string => `leaderboard:house:${house}`;

export type LeaderboardUserRow = {
  id: string;
  name: string;
  house: House;
  avatar: string | null;
  points: number;
  rank: number;
  previousRank: number;
};

/**
 * Safely awards points to a user via a write-through strategy.
 * Postgres is incremented securely as the absolute source of truth.
 * The resulting total is then pipeline-written to Redis (best-effort if quota is reached).
 */
export const awardPoints = async (
  userId: string,
  house: House,
  pointsToAdd: number,
  reason: string = "Manual adjustment",
  referenceType?: string,
  referenceId?: string,
  createdBy?: string
): Promise<number> => {
  const newTotal = await prisma.$transaction(async (tx) => {
    // One atomic UPDATE: concurrent awards to the same student must add up, not overwrite
    // each other (a read-then-write here lost points when two approvals ran at once).
    const [updated] = await tx.$queryRaw<Array<{ points: number }>>`
      UPDATE "User"
      SET points = GREATEST(0, points + ${pointsToAdd})
      WHERE id = ${userId}
      RETURNING points`;
    if (!updated) {
      throw new Error("User not found");
    }

    await tx.pointsTransaction.create({
      data: {
        userId,
        delta: pointsToAdd,
        reason,
        referenceType,
        referenceId,
        createdBy,
      },
    });

    return updated.points;
  });

  // Best-effort write-through: Postgres already committed, so a Redis quota/outage must not
  // fail the HTTP response.
  try {
    const pipeline = redis.pipeline();
    pipeline.zadd(getOverallKey(), newTotal, userId);
    pipeline.zadd(getHouseKey(house), newTotal, userId);
    await pipeline.exec();
  } catch (err) {
    console.warn(
      "[leaderboard] Redis write-through skipped:",
      err instanceof Error ? err.message : err
    );
  }

  return newTotal;
};

/**
 * Retrieves the top X users from either the overall or house-specific leaderboard.
 * Uses Redis sorted sets for O(log N) speed, and falls back to Postgres if Redis errors.
 */
export const getTopUsers = async (
  house?: House,
  limit: number = 50,
  offset: number = 0
): Promise<LeaderboardUserRow[]> => {
  const key = house ? getHouseKey(house) : getOverallKey();
  const start = Math.max(0, offset);
  const end = limit === -1 ? -1 : start + limit - 1;

  let rawUsers: Array<{ userId: string; points: number; rank: number }> = [];
  let userMap = new Map<string, { id: string; name: string; house: House; avatar: string | null }>();
  let usedPostgresFallback = false;

  try {
    const results = await redis.zrevrange(key, start, end, "WITHSCORES");
    if (results.length === 0) return [];

    const userIds: string[] = [];
    for (let i = 0; i < results.length; i += 2) {
      const userId = results[i]!;
      userIds.push(userId);
      rawUsers.push({
        userId,
        points: parseInt(results[i + 1]!, 10),
        rank: start + Math.floor(i / 2) + 1,
      });
    }

    const usersDb = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, house: true, avatar: true },
    });
    userMap = new Map(usersDb.map((u) => [u.id, u]));
  } catch (err) {
    usedPostgresFallback = true;
    console.warn(
      "[leaderboard] Redis read failed, falling back to Postgres:",
      err instanceof Error ? err.message : err
    );

    const fallbackUsers = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        ...(house ? { house } : {}),
        points: { gt: 0 },
      },
      orderBy: [{ points: "desc" }, { createdAt: "asc" }],
      skip: start,
      ...(limit === -1 ? {} : { take: limit }),
      select: { id: true, name: true, house: true, avatar: true, points: true },
    });

    if (fallbackUsers.length === 0) return [];

    rawUsers = fallbackUsers.map((u, idx) => ({
      userId: u.id,
      points: u.points,
      rank: start + idx + 1,
    }));
    userMap = new Map(
      fallbackUsers.map((u) => [u.id, { id: u.id, name: u.name, house: u.house, avatar: u.avatar }])
    );
  }

  const userIds = rawUsers.map((ru) => ru.userId);
  if (userIds.length === 0) return [];

  // Fetch previous ranks from the most recent snapshot for these users
  const snapshots = await prisma.leaderboardSnapshot.findMany({
    where: { userId: { in: userIds } },
    orderBy: { snapshotDate: "desc" },
    distinct: ["userId"],
    select: { userId: true, rankOverall: true, rankInHouse: true },
  });

  const snapshotMap = new Map(snapshots.map((s) => [s.userId, s]));

  return rawUsers
    .map((ru) => {
      const dbUser = userMap.get(ru.userId);
      if (!dbUser) return null;

      const prevSnapshot = snapshotMap.get(ru.userId);
      const prevRank = prevSnapshot
        ? house
          ? prevSnapshot.rankInHouse
          : prevSnapshot.rankOverall
        : ru.rank;

      return {
        id: dbUser.id,
        name: dbUser.name,
        house: dbUser.house,
        avatar: dbUser.avatar,
        points: ru.points,
        rank: ru.rank,
        previousRank: usedPostgresFallback && prevRank === 0 ? ru.rank : prevRank,
      };
    })
    .filter((u): u is LeaderboardUserRow => u !== null);
};

/**
 * Returns a single user's rank (1-indexed).
 * Returns null if the user is unranked (e.g., they have 0 points and aren't in the set).
 */
export const getUserRank = async (userId: string, house?: House): Promise<number | null> => {
  const key = house ? getHouseKey(house) : getOverallKey();
  try {
    const rank = await redis.zrevrank(key, userId);
    return rank !== null ? rank + 1 : null;
  } catch {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { points: true, house: true },
    });
    if (!user || user.points <= 0) return null;
    const higherCount = await prisma.user.count({
      where: {
        role: "STUDENT",
        ...(house ? { house } : {}),
        points: { gt: user.points },
      },
    });
    return higherCount + 1;
  }
};

/**
 * Atomically transfers a user's leaderboard score from one house to another.
 */
export const transferHouseLeaderboard = async (
  userId: string,
  oldHouse: House,
  newHouse: House,
  points: number
): Promise<void> => {
  try {
    const pipeline = redis.pipeline();
    pipeline.zrem(getHouseKey(oldHouse), userId);
    pipeline.zadd(getHouseKey(newHouse), points, userId);
    await pipeline.exec();
  } catch (err) {
    console.warn(
      "[leaderboard] Redis house transfer skipped:",
      err instanceof Error ? err.message : err
    );
  }
};
