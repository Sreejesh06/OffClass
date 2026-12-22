import { Router, type Request, type Response } from "express";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { prisma } from "../lib/db.js";
import { logAction } from "../lib/audit.js";
import {
  CreateOpportunitySchema,
  UpdateOpportunitySchema,
  ToggleBookmarkSchema,
  OpportunityTypeEnum,
} from "shared";
import { z } from "zod";

const OpportunityTypeFilterSchema = OpportunityTypeEnum.optional();
const HouseFilterSchema = z
  .enum(["RED", "BLUE", "GREEN", "PURPLE", "ALL"])
  .optional();

const router = Router();

// GET /api/opportunities - List opportunities
router.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const typeResult = OpportunityTypeFilterSchema.safeParse(
      req.query.type || undefined
    );
    const houseResult = HouseFilterSchema.safeParse(
      req.query.house || undefined
    );

    if (!typeResult.success || !houseResult.success) {
      res.status(400).json({ error: "Invalid filter parameters" });
      return;
    }

    const whereClause: any = { isActive: true };

    if (houseResult.data && houseResult.data !== "ALL") {
      whereClause.targetHouses = { has: houseResult.data };
    }

    if (typeResult.data) {
      whereClause.type = typeResult.data;
    }

    const opportunities = await prisma.opportunity.findMany({
      where: whereClause,
      take: 100,
      include: {
        _count: {
          select: { bookmarks: { where: { lookingForTeammate: true } } },
        },
        postedBy: {
          select: { name: true, avatar: true, house: true, role: true },
        },
      },
      orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    });

    const MAX_OPPORTUNITY_RESPONSE_IMAGE_CHARS = 3_000_000;
    let cumulativeImageChars = 0;
    const boundedOpportunities = opportunities.map((opp) => {
      let image = opp.image;
      if (image) {
        if (cumulativeImageChars + image.length > MAX_OPPORTUNITY_RESPONSE_IMAGE_CHARS) {
          image = null;
        } else {
          cumulativeImageChars += image.length;
        }
      }
      return image === opp.image ? opp : { ...opp, image };
    });

    res.json({ opportunities: boundedOpportunities });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch opportunities" });
  }
});

// GET /api/opportunities/my-bookmarks - Get user's bookmarked opportunities
router.get("/my-bookmarks", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;

    const bookmarks = await prisma.opportunityBookmark.findMany({
      where: { userId },
      include: {
        opportunity: {
          include: {
            _count: {
              select: { bookmarks: { where: { lookingForTeammate: true } } },
            },
            postedBy: {
              select: { name: true, avatar: true, house: true, role: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ bookmarks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch bookmarks" });
  }
});

// POST /api/opportunities - Create opportunity (TEACHER/IAM or delegated)
router.post(
  "/",
  requireAuth,
  requirePermission("opportunities:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const payload = CreateOpportunitySchema.parse(req.body);
      const userId = req.user!.userId;

      const opportunity = await prisma.opportunity.create({
        data: {
          ...payload,
          postedById: userId,
        },
      });

      await logAction(
        userId,
        "CREATE_OPPORTUNITY",
        "OPPORTUNITY",
        opportunity.id
      );

      res.status(201).json({ opportunity });
    } catch (error: any) {
      if (error?.name === "ZodError" || error?.issues) {
        res.status(400).json({
          error: error.issues?.[0]?.message || "Invalid opportunity payload",
        });
        return;
      }
      console.error(error);
      res.status(400).json({ error: "Invalid payload or failed to create" });
    }
  }
);

// PATCH /api/opportunities/:id - Update opportunity
router.patch(
  "/:id",
  requireAuth,
  requirePermission("opportunities:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const payload = UpdateOpportunitySchema.parse(req.body);
      const userId = req.user!.userId;
      const userRole = req.user!.role;

      const existing = await prisma.opportunity.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: "Opportunity not found" });
        return;
      }

      if (existing.postedById !== userId && userRole !== "IAM") {
        res
          .status(403)
          .json({ error: "Forbidden: You do not own this opportunity" });
        return;
      }

      const opportunity = await prisma.opportunity.update({
        where: { id },
        data: payload,
      });

      await logAction(userId, "UPDATE_OPPORTUNITY", "OPPORTUNITY", id);

      res.json({ opportunity });
    } catch (error) {
      console.error(error);
      res.status(400).json({ error: "Failed to update opportunity" });
    }
  }
);

// DELETE /api/opportunities/:id - Soft delete
router.delete(
  "/:id",
  requireAuth,
  requirePermission("opportunities:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const userId = req.user!.userId;
      const userRole = req.user!.role;

      const existing = await prisma.opportunity.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: "Opportunity not found" });
        return;
      }

      if (existing.postedById !== userId && userRole !== "IAM") {
        res
          .status(403)
          .json({ error: "Forbidden: You do not own this opportunity" });
        return;
      }

      await prisma.opportunity.update({
        where: { id },
        data: { isActive: false },
      });

      await logAction(userId, "DELETE_OPPORTUNITY", "OPPORTUNITY", id);

      res.json({ message: "Opportunity deleted" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to delete opportunity" });
    }
  }
);

// POST /api/opportunities/:id/bookmark - Toggle bookmark
router.post("/:id/bookmark", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.userId;
    const payload = ToggleBookmarkSchema.parse(req.body ?? {});

    const opp = await prisma.opportunity.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });
    if (!opp || !opp.isActive) {
      res.status(404).json({ error: "Opportunity not found" });
      return;
    }

    const existing = await prisma.opportunityBookmark.findUnique({
      where: { userId_opportunityId: { userId, opportunityId: id } },
    });

    if (existing) {
      if (
        payload.lookingForTeammate !== undefined &&
        payload.lookingForTeammate !== existing.lookingForTeammate
      ) {
        const updated = await prisma.opportunityBookmark.update({
          where: { id: existing.id },
          data: { lookingForTeammate: payload.lookingForTeammate },
        });
        res.json({
          bookmarked: true,
          lookingForTeammate: updated.lookingForTeammate,
        });
      } else {
        await prisma.opportunityBookmark.delete({ where: { id: existing.id } });
        res.json({ bookmarked: false, lookingForTeammate: false });
      }
    } else {
      const created = await prisma.opportunityBookmark.create({
        data: {
          userId,
          opportunityId: id,
          lookingForTeammate: payload.lookingForTeammate ?? false,
        },
      });
      res.json({
        bookmarked: true,
        lookingForTeammate: created.lookingForTeammate,
      });
    }
  } catch (error: any) {
    if (error?.name === "ZodError" || error?.issues) {
      res.status(400).json({ error: "Invalid bookmark payload" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Failed to toggle bookmark" });
  }
});

// GET /api/opportunities/:id/interested - Get interested students
router.get("/:id/interested", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userRole = req.user!.role;

    const whereClause: any = { opportunityId: id };

    if (userRole === "STUDENT") {
      whereClause.lookingForTeammate = true;
    }

    const bookmarks = await prisma.opportunityBookmark.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            house: true,
            avatar: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ interested: bookmarks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch interested students" });
  }
});

export default router;
