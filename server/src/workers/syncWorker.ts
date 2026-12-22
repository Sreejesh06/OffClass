import { Worker, type Job } from "bullmq";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/db.js";
import { getOverallKey, getHouseKey } from "../lib/leaderboard.js";
import type { SyncJobData } from "../lib/queue.js";
import { QUEUE_CONFIGS } from "../lib/queue.js";
import { startAnchorSchedule } from "../jobs/anchorPending.js";
import { syncAllActiveSheets } from "../lib/googleSheetsSync.js";
import { getCurrentTermCutoffDate } from "../lib/defaultPerks.js";

import { fetchCodeforces, parseCodeforces } from "../lib/platforms/codeforces.js";
import { fetchLeetCode, parseLeetCode } from "../lib/platforms/leetcode.js";
import { fetchGfg, parseGfg } from "../lib/platforms/gfg.js";
import { fetchHtb, parseHtb } from "../lib/platforms/htb.js";
import { fetchGithub, parseGithub } from "../lib/platforms/github.js";

type FetchFn = (handle: string) => Promise<any>;
type ParseFn = (raw: any) => Record<string, any>;

const FETCHERS: Partial<Record<string, FetchFn>> = {
  codeforces: fetchCodeforces,
  leetcode: fetchLeetCode,
  gfg: fetchGfg,
  htb: fetchHtb,
  github: fetchGithub,
};

const PARSERS: Partial<Record<string, ParseFn>> = {
  codeforces: parseCodeforces,
  leetcode: parseLeetCode,
  gfg: parseGfg,
  htb: parseHtb,
  github: parseGithub,
};

const SCORE_KEYS: Record<string, string> = {
  codeforces: "solvedCount",
  leetcode: "totalSolved",
  gfg: "totalProblemsSolved",
  github: "score",
};

export const MAX_PROVIDER_SYNC_POINTS_PER_TERM = 500;

function computeProviderScore(
  providerKey: string,
  stats: Record<string, unknown>
): number {
  if (providerKey === "htb") {
    // HTB's raw `points` decays as active machines retire; owns + challenges are strictly monotonic.
    const userOwns = Number(stats.userOwns ?? 0) || 0;
    const systemOwns = Number(stats.systemOwns ?? 0) || 0;
    const challengeSolves = Number(stats.challengeSolves ?? 0) || 0;
    const total = userOwns * 2 + systemOwns * 3 + challengeSolves;
    return Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  }

  const scoreKey = SCORE_KEYS[providerKey] ?? "points";
  const raw = Number(stats[scoreKey] ?? 0);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

/** Only job.data is read, so callers without a queue (serverless, nightly job) pass { data }. */
export const processSyncJob = async (job: Pick<Job<SyncJobData>, "data">) => {
  const { userId, provider, handle } = job.data;
  const key = provider.toLowerCase();

  const fetchFn = FETCHERS[key];
  const parseFn = PARSERS[key];
  if (!fetchFn || !parseFn) {
    throw new Error(`No fetcher/parser registered for provider: ${provider}`);
  }

  try {
    const rawSnapshot = await fetchFn(handle);
    const parsedStats = parseFn(rawSnapshot);

    const newScore = Math.min(
      computeProviderScore(key, parsedStats),
      MAX_PROVIDER_SYNC_POINTS_PER_TERM
    );

    // Atomically compute idempotent delta against high-water mark, award points, and persist sync snapshot
    const txResult = await prisma.$transaction(async (tx) => {
      // One sync per (user, provider) at a time: without a queue (serverless, nightly job) two
      // syncs could both read the old high-water mark and award the same delta twice. The lock
      // is released when this transaction commits; the next sync then sees the new mark.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sync:${userId}:${provider}`}))`;
      const prevSync = await tx.profileSync.findUnique({
        where: { userId_provider: { userId, provider } },
      });

      const termCutoff = await getCurrentTermCutoffDate(tx);
      const ledgerAgg = await tx.pointsTransaction.aggregate({
        where: {
          userId,
          referenceType: "PLATFORM_SYNC",
          reason: { startsWith: `Platform sync: ${provider} (` },
          delta: { gt: 0 },
          createdAt: { gt: termCutoff },
        },
        _sum: { delta: true },
      });
      const ledgerHighWater = ledgerAgg._sum.delta ?? 0;

      const prevStats = (prevSync?.parsedStats as Record<string, unknown> | null) ?? {};
      const prevScore = computeProviderScore(key, prevStats);
      const prevHighWater = Number(prevStats._highWaterScore ?? 0) || 0;
      const highWaterBefore = Math.max(0, prevScore, prevHighWater, ledgerHighWater);
      const nextHighWater = Math.max(highWaterBefore, newScore);
      const delta = newScore > highWaterBefore ? newScore - highWaterBefore : 0;

      const statsWithHighWater = {
        ...parsedStats,
        _highWaterScore: nextHighWater,
      };

      let updatedUserPoints: number | null = null;
      let userHouse: "RED" | "BLUE" | "GREEN" | "PURPLE" | null = null;

      if (delta > 0) {
        const updatedUser = await tx.user.update({
          where: { id: userId },
          data: { points: { increment: delta } },
          select: { id: true, points: true, house: true },
        });

        await tx.pointsTransaction.create({
          data: {
            userId: updatedUser.id,
            delta,
            reason: `Platform sync: ${provider} (+${delta} points)`,
            referenceType: "PLATFORM_SYNC",
            referenceId: handle,
          },
        });

        updatedUserPoints = updatedUser.points;
        userHouse = updatedUser.house;
      }

      await tx.profileSync.upsert({
        where: { userId_provider: { userId, provider } },
        update: {
          rawSnapshot: rawSnapshot as any,
          parsedStats: statsWithHighWater as any,
          lastSyncedAt: new Date(),
          lastError: null,
          status: "SYNCED",
        },
        create: {
          userId,
          provider,
          rawSnapshot: rawSnapshot as any,
          parsedStats: statsWithHighWater as any,
          lastSyncedAt: new Date(),
          status: "SYNCED",
        },
      });

      await tx.profileLink.updateMany({
        where: { userId, provider, verified: false },
        data: { verified: true },
      });

      return { delta, updatedUserPoints, userHouse };
    });

    // Write-through updated points to Redis sorted sets if points increased
    if (
      txResult.delta > 0 &&
      txResult.updatedUserPoints !== null &&
      txResult.userHouse !== null
    ) {
      try {
        const pipeline = redis.pipeline();
        pipeline.zadd(getOverallKey(), txResult.updatedUserPoints, userId);
        pipeline.zadd(getHouseKey(txResult.userHouse), txResult.updatedUserPoints, userId);
        await pipeline.exec();
      } catch (redisErr) {
        console.warn(
          `[syncWorker] Redis leaderboard write-through failed for ${userId} (${provider}):`,
          redisErr instanceof Error ? redisErr.message : redisErr
        );
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    // Record error without overwriting previously synced parsedStats/highWaterScore
    await prisma.profileSync.upsert({
      where: { userId_provider: { userId, provider } },
      update: { lastError: message, status: "FAILED" },
      create: {
        userId,
        provider,
        rawSnapshot: {},
        parsedStats: {},
        lastError: message,
        status: "FAILED",
      },
    });
    throw err;
  }
};

const activeWorkers: Worker<SyncJobData>[] = [];

export function startSyncWorkers(): Worker<SyncJobData>[] {
  if (activeWorkers.length > 0) {
    return activeWorkers;
  }

  for (const [name, config] of Object.entries(QUEUE_CONFIGS)) {
    const worker = new Worker<SyncJobData>(name, processSyncJob, {
      connection: redis,
      concurrency: config.concurrency,
      limiter: { max: config.rateMax, duration: config.rateDuration },
      prefix: "sync",
    });

    worker.on("error", (err) => {
      console.error(`[syncWorker:${name}] Worker error:`, err.message);
    });

    worker.on("failed", (job, err) => {
      console.warn(
        `[syncWorker:${name}] Job ${job?.id ?? "unknown"} failed: ${err.message}`
      );
    });

    activeWorkers.push(worker);
  }

  return activeWorkers;
}

export async function stopSyncWorkers(): Promise<void> {
  if (activeWorkers.length === 0) return;
  const toClose = activeWorkers.splice(0, activeWorkers.length);
  await Promise.allSettled(toClose.map((w) => w.close()));
}

// Automatically start workers when invoked directly as a standalone process (`node dist/workers/syncWorker.js` or `tsx src/workers/syncWorker.ts`).
// Note: we match `process.argv[1]` rather than `import.meta.url` because tsup code-splitting places shared worker code into `dist/chunk-*.js`.
const isStandaloneEntry =
  process.env.NODE_ENV !== "test" &&
  /(?:^|[/\\])syncWorker\.(?:[cm]?js|ts)$/i.test(process.argv[1] ?? "");

if (isStandaloneEntry) {
  startSyncWorkers();
  const stopAnchoring = startAnchorSchedule();
  const sheetsInterval = setInterval(() => {
    void syncAllActiveSheets().catch((err) =>
      console.warn(
        "[syncWorker] Background Google Sheets sync failed:",
        err instanceof Error ? err.message : err
      )
    );
  }, 2 * 60_000);
  sheetsInterval.unref();

  console.log(
    `[syncWorker] Started ${activeWorkers.length} BullMQ platform sync workers.`
  );

  const shutdown = async (signal: string) => {
    console.log(`[syncWorker] Received ${signal}, closing workers...`);
    stopAnchoring();
    clearInterval(sheetsInterval);
    await stopSyncWorkers();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}
