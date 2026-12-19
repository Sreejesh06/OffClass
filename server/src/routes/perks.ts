import { Router, type Request, type Response } from "express";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { prisma } from "../lib/db.js";
import { getOverallKey, getHouseKey } from "../lib/leaderboard.js";
import { redis } from "../lib/redis.js";
import { getSystemConfig } from "../lib/systemConfig.js";
import { z } from "zod";
import { notifyAdminsAndTeachers } from "../lib/notifications.js";

const router = Router();

// 1. List available perks
router.get("/", requireAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const items = await prisma.perkItem.findMany({
      where: { isActive: true },
      orderBy: { cost: "asc" },
    });
    res.json({ items });
  } catch {
    res.status(500).json({ error: "Failed to fetch perks" });
  }
});

const RedeemSchema = z.object({
  idempotencyKey: z.string().uuid(),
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
      res.status(400).json({ error: "Valid UUID idempotencyKey is required" });
      return;
    }
    const { idempotencyKey } = parsed.data;
    const userId = req.user!.userId;

    // Check idempotency first (fast path)
    const existing = await prisma.redemption.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (existing) {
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

    // Wrap the entire redemption in an interactive transaction with row-level locking
    const result = await prisma.$transaction(async (tx) => {
      // 1. Lock the user row (SELECT ... FOR UPDATE) to serialize balance and claim checks
      const user = await tx.$queryRaw<any[]>`
        SELECT id, points, house FROM "User" 
        WHERE id = ${userId} 
        FOR UPDATE
      `;

      if (!user.length) throw new Error("User not found");
      const currentPoints = user[0].points;
      const house = user[0].house;

      if (currentPoints < item.cost) {
        throw new Error("Insufficient points");
      }

      // Check per-user claim cap inside the serialized transaction
      if (item.claimLimit !== null) {
        const existingCount = await tx.redemption.count({
          where: {
            userId,
            perkItemId: itemId,
            status: { in: ["PENDING", "FULFILLED"] },
          },
        });
        if (existingCount >= item.claimLimit) {
          throw new Error(
            `You have reached the maximum claim limit (${item.claimLimit}) for this item.`
          );
        }
      }

      // 2. Check and decrement stock using atomic update constraint
      if (item.quantityRemaining !== null) {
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

      // 3. Insert the redemption (unique constraint guards concurrent idempotencyKey reuse)
      const redemption = await tx.redemption.create({
        data: {
          userId,
          perkItemId: itemId,
          idempotencyKey,
        },
      });

      // 4. Update the user balance and insert ledger row
      await tx.user.update({
        where: { id: userId },
        data: { points: { decrement: item.cost } },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          delta: -item.cost,
          reason: `Redeemed item: ${item.name}`,
          referenceType: "REDEMPTION",
          referenceId: redemption.id,
        },
      });

      return { redemption, currentPoints: currentPoints - item.cost, house };
    });

    // 5. Write-through to Redis leaderboard synchronously after transaction commits
    const pipeline = redis.pipeline();
    pipeline.zadd(getOverallKey(), result.currentPoints, userId);
    pipeline.zadd(getHouseKey(result.house), result.currentPoints, userId);
    await pipeline.exec();

    // 6. Notify admins (fire-and-forget — must not fail the redemption response)
    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    notifyAdminsAndTeachers(
      "New Perk Redeemed",
      `${student?.name || "A student"} has redeemed the perk: "${item.name}"`
    ).catch((e) => console.error("Notify failed:", e));

    res.json({
      message: "Success",
      redemption: result.redemption,
      ticketCode: result.redemption.ticketCode,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed";
    if (
      message === "Insufficient points" ||
      message === "Item out of stock" ||
      message.includes("maximum claim limit")
    ) {
      res.status(400).json({ error: message });
    } else if ((err as any).code === "P2002") {
      res.status(409).json({ error: "Concurrent duplicate request" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
});

// GET /api/perks/ticket/:ticketCode — Verifiable proof of redemption
router.get("/ticket/:ticketCode", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { ticketCode } = req.params as { ticketCode: string };
    const redemption = await prisma.redemption.findUnique({
      where: { ticketCode },
      include: {
        user: { select: { name: true, house: true, email: true } },
        perkItem: { select: { name: true, description: true, cost: true } },
      },
    });

    if (!redemption) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.json({
      valid: redemption.status !== "REJECTED",
      ticket: {
        ticketCode: redemption.ticketCode,
        studentName: redemption.user.name,
        studentHouse: redemption.user.house,
        perk: redemption.perkItem.name,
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
