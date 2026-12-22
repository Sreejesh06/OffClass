import { Router, type Request, type Response } from "express";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { prisma } from "../lib/db.js";
import { getOverallKey, getHouseKey } from "../lib/leaderboard.js";
import { redis } from "../lib/redis.js";
import { getSystemConfig } from "../lib/systemConfig.js";
import { hasPermission } from "../lib/iam.js";
import {
  RETIRED_DEFAULT_PERK_NAMES,
  ensureDefaultPerksSeeded,
  getCurrentTermCutoffDate,
} from "../lib/defaultPerks.js";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { isSafeImageSource } from "shared";
import { notifyAdminsAndTeachers } from "../lib/notifications.js";
import { RedisRateLimitStore } from "../lib/rateLimitStore.js";

const router = Router();

const ticketVerifyLimiter = rateLimit({
  store: new RedisRateLimitStore({ prefix: "perk-ticket" }),
  passOnStoreError: true,
  windowMs: 15 * 60 * 1000,
  max: 45,
  message: { error: "Too many ticket verification attempts, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const SCHEDULE_ERROR_MESSAGE =
  "Select a valid date, session slot, and brief reason to claim this pass.";
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_SCHEDULE_DAYS_AHEAD = 180;

const SessionSlotSchema = z.enum(["FORENOON", "AFTERNOON", "FULL_DAY"]);

function isValidScheduleDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }
  const nowMs = Date.now();
  const dateMs = parsed.getTime();
  return dateMs >= nowMs - MS_PER_DAY && dateMs <= nowMs + MAX_SCHEDULE_DAYS_AHEAD * MS_PER_DAY;
}

// 1. List available perks and caller's recent claims
router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    await ensureDefaultPerksSeeded();

    const userId = req.user!.userId;
    const canManagePerks = hasPermission(req.user, "perks:manage");

    const [items, cutoff, myRedemptions] = await Promise.all([
      prisma.perkItem.findMany({
        where: canManagePerks
          ? {
              NOT: {
                name: { in: [...RETIRED_DEFAULT_PERK_NAMES] },
                isActive: false,
              },
            }
          : { isActive: true },
        orderBy: canManagePerks
          ? [{ isActive: "desc" }, { cost: "asc" }]
          : { cost: "asc" },
      }),
      getCurrentTermCutoffDate(),
      prisma.redemption.findMany({
        where: { userId },
        include: {
          perkItem: {
            select: {
              id: true,
              name: true,
              category: true,
              cost: true,
              imageUrl: true,
              requiresSchedule: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const currentTermCounts = await prisma.redemption.groupBy({
      by: ["perkItemId"],
      where: {
        userId,
        status: { in: ["PENDING", "FULFILLED"] },
        createdAt: { gt: cutoff },
      },
      _count: { _all: true },
    });

    const countByPerkId = new Map<string, number>();
    for (const row of currentTermCounts) {
      countByPerkId.set(row.perkItemId, row._count._all);
    }

    const itemsWithClaimCount = items.map((item) => ({
      ...item,
      claimedByMeCount: countByPerkId.get(item.id) ?? 0,
    }));

    const reviewerIds = [
      ...new Set(
        myRedemptions
          .map((r) => r.reviewedBy)
          .filter((id): id is string => Boolean(id))
      ),
    ];
    const reviewers = reviewerIds.length
      ? await prisma.user.findMany({
          where: { id: { in: reviewerIds } },
          select: { id: true, name: true },
        })
      : [];
    const reviewerMap = new Map(reviewers.map((u) => [u.id, u.name]));

    const enrichedMyRedemptions = myRedemptions.map((r) => ({
      ...r,
      reviewerName: r.reviewedBy ? reviewerMap.get(r.reviewedBy) ?? null : null,
    }));

    res.json({ items: itemsWithClaimCount, myRedemptions: enrichedMyRedemptions });
  } catch {
    res.status(500).json({ error: "Failed to fetch perks" });
  }
});

const RedeemSchema = z.object({
  idempotencyKey: z.string().uuid(),
  requestedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  sessionSlot: SessionSlotSchema.nullable().optional(),
  claimNote: z.string().trim().max(280).nullable().optional(),
});

// 2. Redeem a perk
router.post("/:id/redeem", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const config = await getSystemConfig();
    if (!config.redemptionsEnabled) {
      res.status(503).json({
        error: "Perk redemptions are temporarily paused by the department IAM administrator.",
      });
      return;
    }
    const itemId = req.params.id as string;
    const parsed = RedeemSchema.safeParse(req.body);
    if (!parsed.success) {
      const idempotencyIssue = parsed.error.issues.some((i) => i.path[0] === "idempotencyKey");
      res.status(400).json({
        error: idempotencyIssue
          ? "Valid UUID idempotencyKey is required"
          : SCHEDULE_ERROR_MESSAGE,
      });
      return;
    }

    const { idempotencyKey } = parsed.data;
    const requestedDate = parsed.data.requestedDate ?? null;
    const sessionSlot = parsed.data.sessionSlot ?? null;
    const claimNote = parsed.data.claimNote ? parsed.data.claimNote.trim() : null;
    const userId = req.user!.userId;

    // Check idempotency first (fast path)
    const existing = await prisma.redemption.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (existing) {
      if (existing.perkItemId !== itemId) {
        res.status(409).json({
          error: "Idempotency key already used for a different perk",
        });
        return;
      }
      res.json({
        message: "Already redeemed",
        redemption: existing,
        ticketCode: existing.ticketCode,
      });
      return;
    }

    const item = await prisma.perkItem.findUnique({ where: { id: itemId } });
    if (!item || !item.isActive) {
      res.status(404).json({ error: "Item not found or inactive" });
      return;
    }

    const hasValidSchedule =
      requestedDate !== null &&
      isValidScheduleDate(requestedDate) &&
      sessionSlot !== null &&
      claimNote !== null &&
      claimNote.length >= 3;

    if (item.requiresSchedule && !hasValidSchedule) {
      res.status(400).json({ error: SCHEDULE_ERROR_MESSAGE });
      return;
    }

    // Wrap the entire redemption in an interactive transaction with row-level locking
    const result = await prisma.$transaction(async (tx) => {
      // 1. Lock the user row (SELECT ... FOR UPDATE) to serialize balance and claim checks
      const user = await tx.$queryRaw<Array<{ id: string; points: number; house: string }>>`
        SELECT id, points, house FROM "User"
        WHERE id = ${userId}
        FOR UPDATE
      `;

      if (!user.length) throw new Error("User not found");
      const currentPoints = user[0]!.points;
      const house = user[0]!.house as "RED" | "BLUE" | "GREEN" | "PURPLE";

      // 2. Re-read perk inside the transaction to guard against concurrent deactivation or price changes
      const freshItem = await tx.perkItem.findUnique({ where: { id: itemId } });
      if (!freshItem || !freshItem.isActive) {
        throw new Error("Item not found or inactive");
      }

      if (freshItem.requiresSchedule && !hasValidSchedule) {
        throw new Error(SCHEDULE_ERROR_MESSAGE);
      }

      if (currentPoints < freshItem.cost) {
        throw new Error("Insufficient points");
      }

      // Check per-user current-term claim cap inside the serialized transaction
      if (freshItem.claimLimit !== null) {
        const cutoff = await getCurrentTermCutoffDate(tx);
        const existingCount = await tx.redemption.count({
          where: {
            userId,
            perkItemId: itemId,
            status: { in: ["PENDING", "FULFILLED"] },
            createdAt: { gt: cutoff },
          },
        });
        if (existingCount >= freshItem.claimLimit) {
          throw new Error(
            `You have reached the maximum claim limit (${freshItem.claimLimit}) for this item.`
          );
        }
      }

      // 3. Check and decrement stock using atomic update constraint
      if (freshItem.quantityRemaining !== null) {
        const updatedItem = await tx.perkItem.updateMany({
          where: {
            id: itemId,
            isActive: true,
            quantityRemaining: { gt: 0 },
          },
          data: {
            quantityRemaining: { decrement: 1 },
          },
        });

        if (updatedItem.count === 0) {
          throw new Error("Item out of stock");
        }
      }

      // 4. Insert the redemption (unique constraint guards concurrent idempotencyKey reuse)
      const redemption = await tx.redemption.create({
        data: {
          userId,
          perkItemId: itemId,
          idempotencyKey,
          requestedDate,
          sessionSlot,
          claimNote,
        },
      });

      // 5. Update the user balance and insert ledger row
      await tx.user.update({
        where: { id: userId },
        data: { points: { decrement: freshItem.cost } },
      });

      const scheduleSuffix =
        requestedDate || sessionSlot
          ? ` (${[requestedDate, sessionSlot].filter(Boolean).join(", ")})`
          : "";

      await tx.pointsTransaction.create({
        data: {
          userId,
          delta: -freshItem.cost,
          reason: `Redeemed item: ${freshItem.name}${scheduleSuffix}`,
          referenceType: "REDEMPTION",
          referenceId: redemption.id,
        },
      });

      return {
        redemption,
        currentPoints: currentPoints - freshItem.cost,
        house,
        itemName: freshItem.name,
      };
    });

    // 6. Best-effort write-through to Redis leaderboard after transaction commits
    try {
      const pipeline = redis.pipeline();
      pipeline.zadd(getOverallKey(), result.currentPoints, userId);
      pipeline.zadd(getHouseKey(result.house), result.currentPoints, userId);
      await pipeline.exec();
    } catch (redisErr) {
      console.warn(
        "[perks] Redis write-through skipped:",
        redisErr instanceof Error ? redisErr.message : redisErr
      );
    }

    // 7. Notify admins (fire-and-forget, must not fail the redemption response)
    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const scheduleNotice =
      requestedDate && sessionSlot ? ` for ${requestedDate} (${sessionSlot})` : "";
    notifyAdminsAndTeachers(
      "New Perk Redeemed",
      `${student?.name || "A student"} has redeemed the perk: "${result.itemName}"${scheduleNotice}`
    ).catch((e) => console.error("Notify failed:", e));

    res.json({
      message: "Success",
      redemption: result.redemption,
      ticketCode: result.redemption.ticketCode,
      remainingPoints: result.currentPoints,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed";
    if (message === "Item not found or inactive") {
      res.status(404).json({ error: message });
    } else if (
      message === "Insufficient points" ||
      message === "Item out of stock" ||
      message === SCHEDULE_ERROR_MESSAGE ||
      message.includes("maximum claim limit")
    ) {
      res.status(400).json({ error: message });
    } else if ((err as { code?: string }).code === "P2002") {
      res.status(409).json({ error: "Concurrent duplicate request" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
});

// 3. Student cancels their own PENDING claim before faculty review
router.post(
  "/claims/:id/cancel",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const claimId = req.params.id as string;
      const userId = req.user!.userId;

      const outcome = await prisma.$transaction(async (tx) => {
        const userRows = await tx.$queryRaw<Array<{ id: string; points: number; house: string }>>`
          SELECT id, points, house FROM "User"
          WHERE id = ${userId}
          FOR UPDATE
        `;
        if (!userRows.length) {
          return { kind: "not_found" as const };
        }
        const currentPoints = userRows[0]!.points;
        const house = userRows[0]!.house as "RED" | "BLUE" | "GREEN" | "PURPLE";

        const redemption = await tx.redemption.findUnique({
          where: { id: claimId },
          include: { perkItem: true },
        });
        if (!redemption || redemption.userId !== userId) {
          return { kind: "not_found" as const };
        }
        if (redemption.status !== "PENDING") {
          return { kind: "conflict" as const };
        }

        const updated = await tx.redemption.updateMany({
          where: { id: claimId, status: "PENDING" },
          data: {
            status: "REJECTED",
            reviewerNote: "Cancelled by student before review",
          },
        });
        if (updated.count === 0) {
          return { kind: "conflict" as const };
        }

        if (redemption.perkItem.quantityRemaining !== null) {
          await tx.perkItem.update({
            where: { id: redemption.perkItemId },
            data: { quantityRemaining: { increment: 1 } },
          });
        }

        const refundedPoints = redemption.perkItem.cost;
        await tx.user.update({
          where: { id: userId },
          data: { points: { increment: refundedPoints } },
        });

        await tx.pointsTransaction.create({
          data: {
            userId,
            delta: refundedPoints,
            reason: `Refund: Cancelled pending claim for ${redemption.perkItem.name}`,
            referenceType: "REDEMPTION",
            referenceId: claimId,
          },
        });

        return {
          kind: "ok" as const,
          refundedPoints,
          remainingPoints: currentPoints + refundedPoints,
          house,
        };
      });

      if (outcome.kind === "not_found") {
        res.status(404).json({ error: "Claim not found" });
        return;
      }
      if (outcome.kind === "conflict") {
        res.status(409).json({ error: "Only pending claims can be cancelled." });
        return;
      }

      try {
        const pipeline = redis.pipeline();
        pipeline.zadd(getOverallKey(), outcome.remainingPoints, userId);
        pipeline.zadd(getHouseKey(outcome.house), outcome.remainingPoints, userId);
        await pipeline.exec();
      } catch (redisErr) {
        console.warn(
          "[perks] Redis write-through skipped on cancel:",
          redisErr instanceof Error ? redisErr.message : redisErr
        );
      }

      res.json({
        success: true,
        refundedPoints: outcome.refundedPoints,
        remainingPoints: outcome.remainingPoints,
      });
    } catch {
      res.status(500).json({ error: "Failed to cancel claim" });
    }
  }
);

// GET /api/perks/ticket/:ticketCode - Verifiable proof of redemption
router.get(
  "/ticket/:ticketCode",
  requireAuth,
  ticketVerifyLimiter,
  async (req: Request, res: Response): Promise<void> => {
  try {
    const cleaned = ((req.params as { ticketCode: string }).ticketCode ?? "").trim();
    if (!cleaned) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const redemption = await prisma.redemption.findFirst({
      where: { ticketCode: { equals: cleaned, mode: "insensitive" } },
      include: {
        user: { select: { name: true, house: true, email: true, rollNo: true } },
        perkItem: { select: { name: true, description: true, cost: true, category: true } },
      },
    });

    if (!redemption) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const reviewer = redemption.reviewedBy
      ? await prisma.user.findUnique({
          where: { id: redemption.reviewedBy },
          select: { name: true },
        })
      : null;

    const canViewPrivateNotes =
      redemption.userId === req.user!.userId ||
      hasPermission(req.user, "redemptions:fulfill") ||
      hasPermission(req.user, "perks:manage");

    res.json({
      valid: redemption.status !== "REJECTED",
      ticket: {
        ticketCode: redemption.ticketCode,
        studentName: redemption.user.name,
        studentHouse: redemption.user.house,
        studentRollNo: redemption.user.rollNo ?? null,
        perk: redemption.perkItem.name,
        perkCategory: redemption.perkItem.category,
        cost: redemption.perkItem.cost,
        requestedDate: redemption.requestedDate,
        sessionSlot: redemption.sessionSlot,
        claimNote: canViewPrivateNotes ? redemption.claimNote : null,
        reviewedBy: redemption.reviewedBy ?? null,
        reviewerName: reviewer?.name ?? null,
        reviewerNote: canViewPrivateNotes ? redemption.reviewerNote : null,
        status: redemption.status,
        claimedAt: redemption.createdAt.toISOString(),
        fulfilledAt: redemption.fulfilledAt?.toISOString() ?? null,
      },
    });
  } catch {
    res.status(500).json({ error: "Failed to verify ticket" });
  }
});

const PerkSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  category: z
    .enum(["ON_DUTY", "LEAVE", "LAB_ACCESS", "CAREER", "GENERAL"])
    .optional()
    .default("GENERAL"),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => !val || isSafeImageSource(val),
      "Perk image must be a sanitized base64 image, local path, or HTTPS URL"
    )
    .nullable()
    .optional(),
  requiresSchedule: z.boolean().optional().default(false),
  cost: z.number().int().min(0),
  quantityRemaining: z.number().int().min(0).nullable().optional(),
  claimLimit: z.number().int().min(1).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

// Create perk
router.post(
  "/",
  requireAuth,
  requirePermission("perks:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = PerkSchema.parse(req.body);
      const perk = await prisma.perkItem.create({ data });
      res.json({ perk });
    } catch (e: any) {
      res.status(400).json({
        error: "Invalid data",
        details: e.issues || e.errors || e.message,
      });
    }
  }
);

// Update perk
router.put(
  "/:id",
  requireAuth,
  requirePermission("perks:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = PerkSchema.parse(req.body);
      const perk = await prisma.perkItem.update({
        where: { id: req.params.id as string },
        data,
      });
      res.json({ perk });
    } catch (e: any) {
      res.status(400).json({
        error: "Invalid data",
        details: e.issues || e.errors || e.message,
      });
    }
  }
);

// Delete perk (gracefully soft-archive if redemptions already reference this perk)
router.delete(
  "/:id",
  requireAuth,
  requirePermission("perks:manage"),
  async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;
    try {
      await prisma.perkItem.delete({
        where: { id },
      });
      res.json({ message: "Deleted successfully" });
    } catch (e: any) {
      if (e?.code === "P2003") {
        await prisma.perkItem.update({
          where: { id },
          data: { isActive: false },
        });
        res.json({
          message: "Perk archived (existing student redemptions preserved)",
          archived: true,
        });
        return;
      }
      res.status(500).json({ error: "Failed to delete perk" });
    }
  }
);

export default router;
