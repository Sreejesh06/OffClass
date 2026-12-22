import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Get all notifications for current user
router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ notifications });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

// Mark all as read
router.put("/read", requireAuth, async (req: Request, res: Response) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.userId, isRead: false },
      data: { isRead: true }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to mark as read" });
  }
});

// Delete one
router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    await prisma.notification.deleteMany({
      where: { 
        id: req.params.id as string,
        userId: req.user!.userId // ensure ownership
      }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete notification" });
  }
});

// Delete all
router.delete("/", requireAuth, async (req: Request, res: Response) => {
  try {
    await prisma.notification.deleteMany({
      where: { userId: req.user!.userId }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to clear notifications" });
  }
});

export default router;
