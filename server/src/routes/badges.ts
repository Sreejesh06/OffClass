import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import {
  requireAuth,
  optionalAuth,
  requirePermission,
} from "../middlewares/requireAuth.js";
import { z } from "zod";
import { isSafeHttpUrl } from "shared";

const router = Router();

// GET /api/badges/user/:id (or 'me')
router.get("/user/:id", optionalAuth, async (req: Request, res: Response): Promise<void> => {
  const rawParam = req.params.id as string;
  const userId = rawParam === "me" ? req.user?.userId : rawParam;

  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const userBadges = await prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { awardedAt: "desc" },
    });
    res.json(userBadges);
  } catch {
    res.status(500).json({ error: "Failed to fetch badges" });
  }
});

// GET /api/badges - list all available badges
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  try {
    const badges = await prisma.badge.findMany({ orderBy: { name: "asc" } });
    res.json(badges);
  } catch {
    res.status(500).json({ error: "Failed to fetch badges" });
  }
});

// POST /api/badges - Create a new badge (Admin only)
const CreateBadgeSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (val) => isSafeHttpUrl(val) || /^\/(?!\/)/.test(val),
      "Badge image URL must use http://, https://, or a local path"
    )
    .optional(),
});

router.post(
  "/",
  requireAuth,
  requirePermission("badges:create"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = CreateBadgeSchema.parse(req.body);
      const badge = await prisma.badge.create({
        data: { ...data, imageUrl: data.imageUrl ?? null },
      });
      res.json({ success: true, badge });
    } catch {
      res.status(400).json({ error: "Invalid data or badge already exists" });
    }
  }
);

// POST /api/badges/award - Award a badge to a user (Admin/Teacher only)
const AwardBadgeSchema = z.object({
  userId: z.string().uuid(),
  badgeId: z.string().uuid(),
});

router.post(
  "/award",
  requireAuth,
  requirePermission("badges:award"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, badgeId } = AwardBadgeSchema.parse(req.body);

      const userBadge = await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId, badgeId } },
        update: {},
        create: {
          userId,
          badgeId,
          awardedBy: req.user!.userId,
        },
        include: { badge: true },
      });

      res.json({ success: true, userBadge });
    } catch {
      res.status(400).json({ error: "Failed to award badge" });
    }
  }
);

export default router;
