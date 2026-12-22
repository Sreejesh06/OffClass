import { Router, type Router as IRouter, type Request, type Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { prisma } from "../lib/db.js";
import { logAction } from "../lib/audit.js";
import {
  ImportRequestSchema,
  isSafeHttpUrl,
  parseGoogleSheetUrl,
  SUPPORTED_PROVIDERS,
} from "shared";
import { runImport } from "../lib/participationImport.js";
import { getParticipation, getStudentEntries, type ParticipationFilter } from "../lib/participation.js";
import {
  syncLinkedSheet,
  SheetSyncError,
} from "../lib/googleSheetsSync.js";
import {
  awardPoints,
  transferHouseLeaderboard,
  getOverallKey,
  getHouseKey,
} from "../lib/leaderboard.js";
import { redis } from "../lib/redis.js";
import { recalculateHouseScores } from "../lib/scoring.js";
import { ensureDefaultRubricSeeded } from "../lib/defaultRubric.js";

const router: IRouter = Router();



// Scoped export endpoint for students
router.get(
  "/export/students",
  requireAuth,
  requirePermission("reports:export"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const actorId = req.user!.userId;
      const actorRole = req.user!.role;

      const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: {
          id: true,
          email: true,
          rollNo: true,
          name: true,
          house: true,
          points: true,
          profileLinks: {
            where: { provider: { in: [...SUPPORTED_PROVIDERS] } },
            select: { provider: true, externalHandle: true, verified: true },
          },
        },
      });

      await logAction(actorId, "EXPORT_USERS", "SYSTEM", "ALL_STUDENTS", {
        resultCount: students.length,
        role: actorRole,
      });

      res.json({ students });
    } catch {
      res.status(500).json({ error: "Failed to export students" });
    }
  }
);

router.get(
  "/approvals",
  requireAuth,
  requirePermission("approvals:review"),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      await ensureDefaultRubricSeeded();
      const [certs, houseTransfers, achievements, certRubric] = await Promise.all([
        prisma.certificate.findMany({
          where: { status: "UPLOADED" },
          take: 50,
          include: { user: { select: { name: true, house: true } } },
        }),
        prisma.houseTransferRequest.findMany({
          where: { status: "PENDING" },
          take: 50,
          include: { user: { select: { name: true, house: true } } },
        }),
        prisma.achievement.findMany({
          where: { status: "PENDING_VERIFICATION" },
          take: 50,
          include: {
            user: { select: { name: true, house: true } },
            rubric: { select: { points: true, isActive: true, activityKey: true } },
          },
        }),
        prisma.pointsRubric.findUnique({
          where: { activityKey: "TIER3_CERTIFICATION" },
          select: { points: true, isActive: true },
        }),
      ]);

      const certPoints = certRubric?.isActive ? certRubric.points : 100;
      const MAX_APPROVAL_IMAGE_CHARS = 3_000_000;
      let cumulativeAchievementImageChars = 0;
      const boundedAchievements = achievements.map((a) => {
        const rowChars = Array.isArray(a.images)
          ? a.images.reduce((sum, img) => sum + (typeof img === "string" ? img.length : 0), 0)
          : 0;
        if (rowChars > 0) {
          if (cumulativeAchievementImageChars + rowChars > MAX_APPROVAL_IMAGE_CHARS) {
            return { ...a, images: [] };
          }
          cumulativeAchievementImageChars += rowChars;
        }
        return a;
      });

      const approvals = [
        ...certs.map((c) => ({
          id: c.id,
          userId: c.userId,
          type: "CERTIFICATE",
          studentName: c.user.name,
          studentHouse: c.user.house,
          targetHouse: undefined,
          description: `Certificate uploaded: ${c.name}`,
          date: c.createdAt.toISOString(),
          points: certPoints,
        })),
        ...houseTransfers.map((ht) => ({
          id: ht.id,
          userId: ht.userId,
          type: "HOUSE_TRANSFER",
          studentName: ht.user.name,
          studentHouse: ht.currentHouse,
          targetHouse: ht.targetHouse,
          description: `Transfer Request to ${ht.targetHouse} House: "${ht.reason}"`,
          date: ht.createdAt.toISOString(),
          reason: ht.reason,
        })),
        ...boundedAchievements.map((a) => ({
          id: a.id,
          userId: a.userId,
          type: "ACHIEVEMENT",
          studentName: a.user.name,
          studentHouse: a.user.house,
          title: a.title,
          category: a.category,
          position: a.position,
          eventLevel: a.eventLevel,
          proofUrl: a.proofUrl,
          cveId: a.cveId,
          images: a.images,
          notes: a.description,
          prize: a.prize,
          description: `Achievement: ${a.title} (${a.category}) ${a.opportunityId ? "[From Board]" : ""}`,
          date: a.createdAt.toISOString(),
          points:
            a.pointsAwarded ??
            (a.rubric?.isActive !== false ? a.rubric?.points : undefined) ??
            a.suggestedPoints ??
            undefined,
        })),
      ];

      res.json({ approvals });
    } catch {
      res.status(500).json({ error: "Failed to fetch approvals" });
    }
  }
);

router.post(
  "/approve",
  requireAuth,
  requirePermission("approvals:review"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { items, action } = req.body;
      if (!Array.isArray(items) || !["approve", "reject"].includes(action)) {
        res.status(400).json({ error: "Invalid request payload" });
        return;
      }

      const reviewerId = req.user!.userId;
      const notificationsToCreate: Prisma.NotificationCreateManyInput[] = [];

      await ensureDefaultRubricSeeded();
      const certRubric = await prisma.pointsRubric.findUnique({
        where: { activityKey: "TIER3_CERTIFICATION" },
        select: { points: true, isActive: true },
      });
      const certPoints = certRubric?.isActive ? certRubric.points : 100;

      // 1. Process only unreviewed Certificate items (prevents duplicate point awards on replay)
      const certs = await prisma.certificate.findMany({
        where: {
          id: { in: items },
          status: { in: ["UPLOADED", "PENDING_VERIFICATION"] },
        },
      });

      // 2. Process HouseTransferRequest items
      const transferRequests = await prisma.houseTransferRequest.findMany({
        where: { id: { in: items }, status: "PENDING" },
        include: { user: { select: { id: true, points: true } } },
      });

      // 3. Fetch Achievement items
      const achievements = await prisma.achievement.findMany({
        where: { id: { in: items }, status: "PENDING_VERIFICATION" },
        include: { rubric: { select: { points: true } } },
      });

      // Pre-fetch student metadata for all certs & achievements in one query (avoids N+1 lookups on bulk approve)
      const ownerIds = [...new Set([...certs.map((c) => c.userId), ...achievements.map((a) => a.userId)])];
      const owners = ownerIds.length
        ? await prisma.user.findMany({
            where: { id: { in: ownerIds } },
            select: { id: true, house: true, walletAddress: true },
          })
        : [];
      const ownerMap = new Map(owners.map((u) => [u.id, u]));

      for (const cert of certs) {
        const updated = await prisma.certificate.updateMany({
          where: {
            id: cert.id,
            status: { in: ["UPLOADED", "PENDING_VERIFICATION"] },
          },
          data: {
            status: action === "approve" ? "APPROVED" : "REJECTED",
            reviewedBy: reviewerId,
          },
        });
        if (updated.count === 0) continue;

        if (action === "approve") {
          const certUser = ownerMap.get(cert.userId);
          if (!certUser) continue;

          await awardPoints(
            cert.userId,
            certUser.house,
            certPoints,
            `Certificate Approved: ${cert.name}`,
            "CERTIFICATE",
            cert.id,
            reviewerId
          );

          await logAction(reviewerId, "CERTIFICATE_APPROVED", "CERTIFICATE", cert.id, {
            points: certPoints,
          });

          notificationsToCreate.push({
            userId: cert.userId,
            title: "Certificate Approved",
            message: `Your certificate "${cert.name}" was approved! You earned ${certPoints} points.`,
          });
        } else {
          await logAction(reviewerId, "CERTIFICATE_REJECTED", "CERTIFICATE", cert.id);
          notificationsToCreate.push({
            userId: cert.userId,
            title: "Certificate Rejected",
            message: `Your certificate "${cert.name}" was not approved.`,
          });
        }
      }

      for (const tr of transferRequests) {
        if (action === "approve") {
          const outcome = await prisma.$transaction(async (tx) => {
            const claimed = await tx.houseTransferRequest.updateMany({
              where: { id: tr.id, status: "PENDING" },
              data: { status: "APPROVED", reviewedBy: reviewerId },
            });
            if (claimed.count === 0) return null;

            const currentUser = await tx.user.findUnique({
              where: { id: tr.userId },
              select: { house: true, points: true },
            });
            if (!currentUser) {
              throw new Error("Transfer user not found");
            }

            await tx.user.update({
              where: { id: tr.userId },
              data: { house: tr.targetHouse },
            });

            return { fromHouse: currentUser.house, points: currentUser.points };
          });
          if (!outcome) continue;

          try {
            await transferHouseLeaderboard(
              tr.userId,
              outcome.fromHouse,
              tr.targetHouse,
              outcome.points
            );
          } catch (err) {
            console.error("Redis leaderboard transfer error:", err);
          }

          await logAction(
            reviewerId,
            "HOUSE_TRANSFER_APPROVED",
            "USER",
            tr.userId,
            {
              from: outcome.fromHouse,
              to: tr.targetHouse,
            }
          );
        } else {
          const claimed = await prisma.$transaction(async (tx) => {
            return tx.houseTransferRequest.updateMany({
              where: { id: tr.id, status: "PENDING" },
              data: { status: "REJECTED", reviewedBy: reviewerId },
            });
          });
          if (claimed.count === 0) continue;

          await logAction(
            reviewerId,
            "HOUSE_TRANSFER_REJECTED",
            "USER",
            tr.userId,
            {
              from: tr.currentHouse,
              to: tr.targetHouse,
            }
          );
        }
      }

      for (const a of achievements) {
        // Explicit points win; then linked rubric item; then computed tier suggestion; finally legacy 50.
        const pointsToAward =
          a.pointsAwarded ?? a.rubric?.points ?? a.suggestedPoints ?? 50;
        const claimed = await prisma.achievement.updateMany({
          where: { id: a.id, status: "PENDING_VERIFICATION" },
          data: {
            status: action === "approve" ? "APPROVED" : "REJECTED",
            reviewedBy: reviewerId,
            ...(action === "approve"
              ? { pointsAwarded: pointsToAward }
              : {}),
          },
        });
        if (claimed.count === 0) continue;

        if (action === "approve") {
          const aUser = ownerMap.get(a.userId);
          if (!aUser) continue;

          await awardPoints(
            a.userId,
            aUser.house,
            pointsToAward,
            `Achievement Approved: ${a.title}`,
            "ACHIEVEMENT",
            a.id,
            reviewerId
          );

          await logAction(
            reviewerId,
            "ACHIEVEMENT_APPROVED",
            "ACHIEVEMENT",
            a.id,
            { points: pointsToAward }
          );

          notificationsToCreate.push({
            userId: a.userId,
            title: "Achievement Approved",
            message: `Your achievement "${a.title}" was approved! You earned ${pointsToAward} points.`,
          });
        } else {
          await logAction(
            reviewerId,
            "ACHIEVEMENT_REJECTED",
            "ACHIEVEMENT",
            a.id
          );
          notificationsToCreate.push({
            userId: a.userId,
            title: "Achievement Rejected",
            message: `Your achievement "${a.title}" was rejected.`,
          });
        }
      }

      if (notificationsToCreate.length > 0) {
        await prisma.notification
          .createMany({ data: notificationsToCreate })
          .catch((e) => console.error("Batch notification failed:", e));
      }

      if (action === "approve") {
        await recalculateHouseScores().catch((err) =>
          console.error("Recalculate house scores error:", err)
        );
      }

      res.json({ message: "Processed approvals successfully" });
    } catch {
      res.status(500).json({ error: "Failed to process approvals" });
    }
  }
);

/**
 * POST /api/admin/house-transfers/:id/review
 */
router.post(
  "/house-transfers/:id/review",
  requireAuth,
  requirePermission("approvals:review"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params["id"] as string;
      const { action, notes } = req.body;
      if (!["approve", "reject"].includes(action)) {
        res.status(400).json({ error: "Action must be 'approve' or 'reject'" });
        return;
      }

      const transferReq = await prisma.houseTransferRequest.findUnique({
        where: { id },
        include: { user: { select: { id: true, points: true, house: true } } },
      });

      if (!transferReq) {
        res.status(404).json({ error: "House transfer request not found" });
        return;
      }

      if (transferReq.status !== "PENDING") {
        res.status(400).json({ error: "This request has already been processed" });
        return;
      }

      const reviewerId = req.user!.userId;

      if (action === "approve") {
        const outcome = await prisma.$transaction(async (tx) => {
          const claimed = await tx.houseTransferRequest.updateMany({
            where: { id, status: "PENDING" },
            data: {
              status: "APPROVED",
              reviewedBy: reviewerId,
              reviewNotes: notes || null,
            },
          });
          if (claimed.count === 0) return null;

          const currentUser = await tx.user.findUnique({
            where: { id: transferReq.userId },
            select: { house: true, points: true },
          });
          if (!currentUser) {
            throw new Error("Transfer user not found");
          }

          await tx.user.update({
            where: { id: transferReq.userId },
            data: { house: transferReq.targetHouse },
          });

          return { fromHouse: currentUser.house, points: currentUser.points };
        });

        if (!outcome) {
          res.status(400).json({ error: "This request has already been processed" });
          return;
        }

        try {
          await transferHouseLeaderboard(
            transferReq.userId,
            outcome.fromHouse,
            transferReq.targetHouse,
            outcome.points
          );
        } catch (redisErr) {
          console.error(
            "Leaderboard redis update failed on house transfer:",
            redisErr
          );
        }

        await logAction(
          reviewerId,
          "HOUSE_TRANSFER_APPROVED",
          "USER",
          transferReq.userId,
          {
            from: outcome.fromHouse,
            to: transferReq.targetHouse,
            notes,
          }
        );
      } else {
        const claimed = await prisma.$transaction(async (tx) => {
          return tx.houseTransferRequest.updateMany({
            where: { id, status: "PENDING" },
            data: {
              status: "REJECTED",
              reviewedBy: reviewerId,
              reviewNotes: notes || null,
            },
          });
        });

        if (claimed.count === 0) {
          res.status(400).json({ error: "This request has already been processed" });
          return;
        }

        await logAction(
          reviewerId,
          "HOUSE_TRANSFER_REJECTED",
          "USER",
          transferReq.userId,
          {
            from: transferReq.currentHouse,
            to: transferReq.targetHouse,
            notes,
          }
        );
      }

      if (action === "approve") {
        await recalculateHouseScores().catch((err) =>
            console.error("Recalculate error:", err)
          );
      }

      res.json({ message: `House transfer request ${action}d successfully` });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to process house transfer review" });
    }
  }
);

router.get(
  "/students/at-risk",
  requireAuth,
  requirePermission("participation:view"),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const cutoffDate = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);

      const students = await prisma.user.findMany({
        where: {
          role: "STUDENT",
          OR: [{ lastLoginAt: { lt: cutoffDate } }, { lastLoginAt: null }],
        },
        orderBy: { lastLoginAt: "asc" },
        take: 50,
        select: {
          id: true,
          name: true,
          house: true,
          points: true,
          lastLoginAt: true,
        },
      });

      const formatted = students.map((s) => ({
        id: s.id,
        name: s.name,
        house: s.house,
        points: s.points,
        reason: s.lastLoginAt
          ? `No activity for ${Math.floor((Date.now() - s.lastLoginAt.getTime()) / (1000 * 60 * 60 * 24))} days`
          : "Never logged in",
        lastActive: s.lastLoginAt?.toISOString() ?? null,
      }));

      res.json({ students: formatted });
    } catch {
      res.status(500).json({ error: "Failed to fetch at-risk students" });
    }
  }
);

/**
 * POST /api/admin/achievements/:id/review
 */
router.post(
  "/achievements/:id/review",
  requireAuth,
  requirePermission("approvals:review"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { action, pointsAwarded } = req.body;
      const reviewerId = req.user!.userId;

      if (action !== "approve" && action !== "reject") {
        res.status(400).json({ error: "Invalid action" });
        return;
      }

      const achievement = await prisma.achievement.findUnique({
        where: { id },
        include: { rubric: { select: { points: true } } },
      });
      if (!achievement) {
        res.status(404).json({ error: "Achievement not found" });
        return;
      }

      if (achievement.status !== "PENDING_VERIFICATION") {
        res.status(400).json({ error: "Achievement is already reviewed" });
        return;
      }

      const newStatus = action === "approve" ? "APPROVED" : "REJECTED";
      const hasCustomPoints =
        pointsAwarded !== undefined &&
        pointsAwarded !== null &&
        pointsAwarded !== "";
      const points =
        action === "approve"
          ? hasCustomPoints
            ? Math.max(0, Math.floor(Number(pointsAwarded) || 0))
            : (achievement.pointsAwarded ??
              achievement.rubric?.points ??
              achievement.suggestedPoints ??
              50)
          : null;

      const claimed = await prisma.achievement.updateMany({
        where: { id, status: "PENDING_VERIFICATION" },
        data: {
          status: newStatus,
          reviewedBy: reviewerId,
          pointsAwarded: points,
        },
      });

      if (claimed.count === 0) {
        res.status(400).json({ error: "Achievement is already reviewed" });
        return;
      }

      if (action === "approve") {
        const aUser = await prisma.user.findUnique({
          where: { id: achievement.userId },
          select: { house: true, walletAddress: true },
        });

        if (aUser && points && points > 0) {
          await awardPoints(
            achievement.userId,
            aUser.house,
            points,
            `Achievement: ${achievement.title}`,
            "ACHIEVEMENT",
            achievement.id,
            reviewerId
          );
        }


        await recalculateHouseScores().catch((err) =>
            console.error("Recalculate house scores error:", err)
          );
      }

      await logAction(
        reviewerId,
        `REVIEW_ACHIEVEMENT_${newStatus}`,
        "ACHIEVEMENT",
        id,
        { points }
      );
      await prisma.notification.create({
        data: {
          userId: achievement.userId,
          title:
            newStatus === "APPROVED"
              ? "Achievement Approved"
              : "Achievement Rejected",
          message:
            newStatus === "APPROVED"
              ? `Your achievement "${achievement.title}" was approved! You earned ${points ?? 0} points.`
              : `Your achievement "${achievement.title}" was rejected.`,
        },
      });

      res.json({ message: `Achievement ${newStatus.toLowerCase()}` });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to review achievement" });
    }
  }
);

/**
 * GET /api/admin/redemptions
 */
router.get(
  "/redemptions",
  requireAuth,
  requirePermission("redemptions:fulfill"),
  async (req, res) => {
    try {
      if (req.query.status !== undefined && typeof req.query.status !== "string") {
        res.status(400).json({
          error: "Invalid status filter. Use PENDING, FULFILLED, REJECTED, or ALL.",
        });
        return;
      }

      const rawStatus =
        typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "PENDING";
      const statusFilter = rawStatus || "PENDING";

      let where: Prisma.RedemptionWhereInput | undefined;
      let orderBy: Prisma.RedemptionOrderByWithRelationInput;
      let take: number | undefined;

      if (statusFilter === "PENDING") {
        where = { status: "PENDING" };
        orderBy = { createdAt: "asc" };
        take = 100;
      } else if (statusFilter === "FULFILLED") {
        where = { status: "FULFILLED" };
        orderBy = { fulfilledAt: "desc" };
        take = 100;
      } else if (statusFilter === "REJECTED") {
        where = { status: "REJECTED" };
        orderBy = { createdAt: "desc" };
        take = 100;
      } else if (statusFilter === "ALL") {
        where = undefined;
        orderBy = { createdAt: "desc" };
        take = 100;
      } else {
        res.status(400).json({
          error: "Invalid status filter. Use PENDING, FULFILLED, REJECTED, or ALL.",
        });
        return;
      }

      const redemptions = await prisma.redemption.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              house: true,
              email: true,
              rollNo: true,
              avatar: true,
            },
          },
          perkItem: {
            select: {
              id: true,
              name: true,
              cost: true,
              category: true,
              imageUrl: true,
            },
          },
        },
        orderBy,
        ...(take !== undefined ? { take } : {}),
      });

      const reviewerIds = [
        ...new Set(
          redemptions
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

      const enrichedRedemptions = redemptions.map((r) => ({
        ...r,
        reviewerName: r.reviewedBy ? reviewerMap.get(r.reviewedBy) ?? null : null,
      }));

      res.json({ redemptions: enrichedRedemptions });
    } catch {
      res.status(500).json({ error: "Failed to fetch redemptions" });
    }
  }
);

const RedemptionReviewSchema = z.object({
  action: z.enum(["fulfill", "reject"]),
  reviewerNote: z.string().trim().max(280).nullable().optional(),
});

/**
 * PATCH /api/admin/redemptions/:id
 * Fulfill or reject a redemption (atomically restoring stock and points on rejection)
 */
router.patch(
  "/redemptions/:id",
  requireAuth,
  requirePermission("redemptions:fulfill"),
  async (req, res) => {
    try {
      const parsed = RedemptionReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid action or reviewerNote" });
        return;
      }
      const { action } = parsed.data;
      const reviewerNote = parsed.data.reviewerNote ? parsed.data.reviewerNote.trim() : null;
      const reviewerId = req.user!.userId;

      const redemption = await prisma.redemption.findUnique({
        where: { id: req.params.id as string },
        include: { perkItem: true, user: { select: { house: true } } },
      });

      if (!redemption || redemption.status !== "PENDING") {
        res
          .status(404)
          .json({ error: "Redemption not found or already processed" });
        return;
      }

      const noteSuffix = reviewerNote ? ` Note: ${reviewerNote}` : "";

      if (action === "fulfill") {
        const updated = await prisma.redemption.updateMany({
          where: { id: redemption.id, status: "PENDING" },
          data: {
            status: "FULFILLED",
            fulfilledAt: new Date(),
            reviewedBy: reviewerId,
            reviewerNote,
          },
        });
        if (updated.count === 0) {
          res.status(409).json({ error: "Redemption already processed" });
          return;
        }
        await logAction(
          reviewerId,
          "REDEMPTION_FULFILLED",
          "REDEMPTION",
          redemption.id,
          reviewerNote ? { reviewerNote } : undefined
        );
        prisma.notification
          .create({
            data: {
              userId: redemption.userId,
              title: "Redemption Fulfilled",
              message: `Your redemption for "${redemption.perkItem.name}" has been fulfilled!${noteSuffix}`,
            },
          })
          .catch(() => {});
      } else {
        // Atomically mark REJECTED and restore PerkItem stock if finite
        const rejected = await prisma.$transaction(async (tx) => {
          const updated = await tx.redemption.updateMany({
            where: { id: redemption.id, status: "PENDING" },
            data: {
              status: "REJECTED",
              reviewedBy: reviewerId,
              reviewerNote,
            },
          });
          if (updated.count === 0) return false;

          if (redemption.perkItem.quantityRemaining !== null) {
            await tx.perkItem.update({
              where: { id: redemption.perkItemId },
              data: { quantityRemaining: { increment: 1 } },
            });
          }
          return true;
        });

        if (!rejected) {
          res.status(409).json({ error: "Redemption already processed" });
          return;
        }

        const refundReason = reviewerNote
          ? `Refund: ${redemption.perkItem.name} rejected (${reviewerNote})`
          : `Refund: ${redemption.perkItem.name} rejected`;

        await awardPoints(
          redemption.userId,
          redemption.user.house,
          redemption.perkItem.cost,
          refundReason,
          "REDEMPTION",
          redemption.id,
          reviewerId
        );
        await logAction(
          reviewerId,
          "REDEMPTION_REJECTED",
          "REDEMPTION",
          redemption.id,
          reviewerNote ? { reviewerNote } : undefined
        );
        prisma.notification
          .create({
            data: {
              userId: redemption.userId,
              title: "Redemption Rejected",
              message: `Your redemption for "${redemption.perkItem.name}" was rejected. Your points have been refunded.${noteSuffix}`,
            },
          })
          .catch(() => {});
      }
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: "Failed to process redemption" });
    }
  }
);

router.get(
  "/users/search",
  requireAuth,
  requirePermission(["discipline:manage", "approvals:review", "badges:award", "iam:manage"]),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2) {
        res.json({ users: [] });
        return;
      }

      const users = await prisma.user.findMany({
        where: {
          role: "STUDENT",
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { rollNo: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: {
          id: true,
          name: true,
          email: true,
          rollNo: true,
          house: true,
          points: true,
        },
      });

      res.json({ users });
    } catch {
      res.status(500).json({ error: "Failed to search students" });
    }
  }
);

router.get(
  "/discipline",
  requireAuth,
  requirePermission("discipline:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId =
        typeof req.query.userId === "string" ? req.query.userId : undefined;
      const records = await prisma.disciplineRecord.findMany({
        where: userId ? { userId } : undefined,
        include: {
          user: { select: { name: true, house: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      res.json({ records });
    } catch {
      res.status(500).json({ error: "Failed to fetch discipline records" });
    }
  }
);

router.post(
  "/discipline",
  requireAuth,
  requirePermission("discipline:manage"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, violation, pointsDeducted, evidence, termName } = req.body;
      if (
        !userId ||
        !violation ||
        typeof violation !== "string" ||
        !violation.trim() ||
        typeof pointsDeducted !== "number" ||
        !Number.isFinite(pointsDeducted) ||
        pointsDeducted <= 0 ||
        pointsDeducted > 10000
      ) {
        res.status(400).json({
          error:
            "Invalid discipline payload: userId, violation, and positive finite pointsDeducted (max 10000) required.",
        });
        return;
      }

      const normalizedEvidence =
        typeof evidence === "string" && evidence.trim() ? evidence.trim() : null;
      if (
        normalizedEvidence !== null &&
        (normalizedEvidence.length > 500 || !isSafeHttpUrl(normalizedEvidence))
      ) {
        res.status(400).json({
          error: "Evidence must be a valid http:// or https:// URL",
        });
        return;
      }

      const student = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, house: true },
      });

      if (!student) {
        res.status(404).json({ error: "Student not found" });
        return;
      }

      const reviewerId = req.user!.userId;
      const penaltyPoints = Math.floor(Math.abs(pointsDeducted));

      const record = await prisma.disciplineRecord.create({
        data: {
          userId,
          violation: violation.trim(),
          pointsDeducted: penaltyPoints,
          evidence: normalizedEvidence,
          reportedBy: reviewerId,
          termName: termName || null,
        },
      });

      await awardPoints(
        student.id,
        student.house,
        -penaltyPoints,
        `Discipline: ${violation.trim()}`,
        "DISCIPLINE",
        record.id,
        reviewerId
      );

      await logAction(reviewerId, "DISCIPLINE_RECORDED", "USER", student.id, {
        recordId: record.id,
        pointsDeducted: penaltyPoints,
        violation: violation.trim(),
      });

      prisma.notification
        .create({
          data: {
            userId: student.id,
            title: "Disciplinary Penalty",
            message: `${penaltyPoints} points deducted: ${violation.trim()}`,
          },
        })
        .catch((e) => console.error("Discipline notification error:", e));

      await recalculateHouseScores(termName || "Current").catch(console.error);

      res.json({ success: true, record });
    } catch {
      res.status(500).json({ error: "Failed to record discipline" });
    }
  }
);

router.post(
  "/term/reset",
  requireAuth,
  requirePermission("term:reset"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const termName =
        typeof req.body.termName === "string" && req.body.termName.trim()
          ? req.body.termName.trim()
          : `Term ${new Date().toISOString().slice(0, 10)}`;

      const adminId = req.user!.userId;

      const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: { id: true, house: true, points: true },
        orderBy: { points: "desc" },
      });

      const houseRankCounters: Record<string, number> = {
        RED: 1,
        BLUE: 1,
        GREEN: 1,
        PURPLE: 1,
      };
      const snapshots = students.map((s, idx) => {
        const currentRank = houseRankCounters[s.house] ?? 1;
        houseRankCounters[s.house] = currentRank + 1;
        return {
          termName,
          userId: s.id,
          house: s.house,
          points: s.points,
          rankOverall: idx + 1,
          rankInHouse: currentRank,
          snapshotDate: new Date(),
        };
      });

      await prisma.$transaction([
        ...(snapshots.length > 0
          ? [prisma.leaderboardSnapshot.createMany({ data: snapshots })]
          : []),
        prisma.user.updateMany({
          where: { role: "STUDENT" },
          data: { points: 0 },
        }),
      ]);

      const pipeline = redis.pipeline();
      pipeline.del(getOverallKey());
      pipeline.del(getHouseKey("RED"));
      pipeline.del(getHouseKey("BLUE"));
      pipeline.del(getHouseKey("GREEN"));
      pipeline.del(getHouseKey("PURPLE"));
      await pipeline.exec();

      await logAction(adminId, "TERM_RESET", "SYSTEM", termName, {
        affectedStudents: students.length,
      });

      await recalculateHouseScores(termName).catch(console.error);

      res.json({
        success: true,
        termName,
        affectedStudents: students.length,
      });
    } catch (e) {
      console.error("Term reset error:", e);
      res.status(500).json({ error: "Failed to reset term" });
    }
  }
);

router.get(
  "/rubric",
  requireAuth,
  requirePermission(["rubric:edit", "approvals:review", "import:sheets", "participation:view"]),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      await ensureDefaultRubricSeeded();
      const rubric = await prisma.pointsRubric.findMany({
        orderBy: [{ category: "asc" }, { activityKey: "asc" }],
      });
      res.json({ rubric });
    } catch {
      res.status(500).json({ error: "Failed to fetch points rubric" });
    }
  }
);

router.patch(
  "/rubric/:id",
  requireAuth,
  requirePermission("rubric:edit"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { points, capPerTerm, isActive } = req.body;

      if (points !== undefined && (!Number.isInteger(points) || points < 0)) {
        res.status(400).json({ error: "points must be a non-negative integer" });
        return;
      }

      const updated = await prisma.pointsRubric.update({
        where: { id },
        data: {
          points: typeof points === "number" ? points : undefined,
          capPerTerm:
            capPerTerm === null || typeof capPerTerm === "number"
              ? capPerTerm
              : undefined,
          isActive: typeof isActive === "boolean" ? isActive : undefined,
        },
      });

      await logAction(req.user!.userId, "RUBRIC_UPDATED", "RUBRIC", id, {
        points,
        capPerTerm,
        isActive,
      });
      res.json({ rubric: updated });
    } catch {
      res.status(500).json({ error: "Failed to update points rubric" });
    }
  }
);

// Import a batch's participation sheet (already parsed in the browser) as pending achievements.
router.post(
  "/achievements/import",
  requireAuth,
  requirePermission("import:sheets"),
  async (req: Request, res: Response): Promise<void> => {
    const parsed = ImportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const tooMany = parsed.error.issues.some((i) => i.path[0] === "rows" && i.code === "too_big");
      res.status(400).json({ error: tooMany ? "Too many rows (max 2000)" : "Invalid import rows" });
      return;
    }
    try {
      const result = await runImport(parsed.data.rows, {
        dryRun: parsed.data.dryRun,
        actorId: req.user!.userId,
      });
      res.json(result);
    } catch (err) {
      console.error("[admin] Participation import failed:", err);
      res.status(500).json({ error: "Import failed" });
    }
  }
);

// Participation tracker: hackathon/CTF counts per student for one batch.
function parseParticipationFilter(q: Request["query"]): ParticipationFilter | null {
  const semester = q.semester === undefined ? undefined : Number(q.semester);
  if (semester !== undefined && !(Number.isInteger(semester) && semester >= 1 && semester <= 10)) return null;
  const type = q.type === undefined ? undefined : String(q.type).toUpperCase();
  if (type !== undefined && type !== "HACKATHON" && type !== "CTF") return null;
  const status = q.status === undefined ? undefined : String(q.status).toUpperCase();
  if (status !== undefined && !["APPROVED", "PENDING_VERIFICATION", "ALL"].includes(status)) return null;
  return {
    ...(semester ? { semester } : {}),
    ...(type ? { type: type as "HACKATHON" | "CTF" } : {}),
    ...(status ? { status: status as ParticipationFilter["status"] } : {}),
  };
}

router.get(
  "/participation",
  requireAuth,
  requirePermission("participation:view"),
  async (req: Request, res: Response): Promise<void> => {
    const batch = String(req.query.batch ?? "").trim().toUpperCase();
    const filter = parseParticipationFilter(req.query);
    if (!/^\d{2}[A-Z]{2}$/.test(batch) || !filter) {
      res.status(400).json({ error: "Invalid filter (batch looks like 24SY)" });
      return;
    }
    try {
      res.json(await getParticipation(batch, filter));
    } catch (err) {
      console.error("[admin] Participation report failed:", err);
      res.status(500).json({ error: "Could not load participation" });
    }
  }
);

router.get(
  "/participation/:userId",
  requireAuth,
  requirePermission("participation:view"),
  async (req: Request, res: Response): Promise<void> => {
    const filter = parseParticipationFilter(req.query);
    if (!filter) {
      res.status(400).json({ error: "Invalid filter" });
      return;
    }
    try {
      res.json({ entries: await getStudentEntries(String(req.params.userId), filter) });
    } catch (err) {
      console.error("[admin] Participation entries failed:", err);
      res.status(500).json({ error: "Could not load entries" });
    }
  }
);

const CreateSheetSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sheetUrl: z.string().trim().min(1).max(1000),
  gid: z.string().trim().max(12).optional(),
  autoApprove: z.boolean().optional().default(true),
  fillDown: z.boolean().optional().default(true),
});

const UpdateSheetSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  gid: z.string().trim().regex(/^\d{1,12}$/).optional(),
  autoApprove: z.boolean().optional(),
  fillDown: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

router.get(
  "/sheets",
  requireAuth,
  requirePermission("import:sheets"),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const sheets = await prisma.linkedSheet.findMany({
        orderBy: { createdAt: "desc" },
      });
      res.json({ sheets });
    } catch {
      res.status(500).json({ error: "Failed to load linked Google Sheets" });
    }
  }
);

router.post(
  "/sheets",
  requireAuth,
  requirePermission("import:sheets"),
  async (req: Request, res: Response): Promise<void> => {
    const parsed = CreateSheetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please provide a sheet label and valid Google Sheet URL." });
      return;
    }

    const parsedUrl = parseGoogleSheetUrl(parsed.data.sheetUrl, parsed.data.gid);
    if (!parsedUrl) {
      res.status(400).json({
        error:
          "Invalid Google Sheet link. Paste the standard sheet URL (https://docs.google.com/spreadsheets/d/<ID>/edit#gid=0), not a published /d/e/ link.",
      });
      return;
    }

    const actorId = req.user!.userId;
    try {
      const sheet = await prisma.linkedSheet.upsert({
        where: {
          sheetId_gid: {
            sheetId: parsedUrl.sheetId,
            gid: parsedUrl.gid,
          },
        },
        update: {
          name: parsed.data.name,
          sheetUrl: parsedUrl.normalizedUrl,
          autoApprove: parsed.data.autoApprove,
          fillDown: parsed.data.fillDown,
          isActive: true,
          lastSyncHash: null,
          lastError: null,
        },
        create: {
          name: parsed.data.name,
          sheetId: parsedUrl.sheetId,
          gid: parsedUrl.gid,
          sheetUrl: parsedUrl.normalizedUrl,
          autoApprove: parsed.data.autoApprove,
          fillDown: parsed.data.fillDown,
          webhookSecret: crypto.randomBytes(24).toString("hex"),
          createdById: actorId,
        },
      });

      await logAction(actorId, "GOOGLE_SHEET_LINKED", "LinkedSheet", sheet.id, {
        name: sheet.name,
        sheetId: sheet.sheetId,
        gid: sheet.gid,
        autoApprove: sheet.autoApprove,
      });

      try {
        const result = await syncLinkedSheet(sheet.id, { force: true, actorId });
        res.status(201).json({ sheet: result.sheet, summary: result.summary });
      } catch (err) {
        const latest = await prisma.linkedSheet.findUnique({ where: { id: sheet.id } });
        const syncWarning =
          err instanceof SheetSyncError
            ? err.message
            : "Saved sheet, but initial fetch failed. Check sharing permissions or use the Apps Script webhook.";
        res.status(201).json({ sheet: latest ?? sheet, syncWarning });
      }
    } catch (err) {
      console.error("[admin] Failed to link Google Sheet:", err);
      res.status(500).json({ error: "Failed to link Google Sheet" });
    }
  }
);

router.post(
  "/sheets/:id/sync",
  requireAuth,
  requirePermission("import:sheets"),
  async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "");
    try {
      const result = await syncLinkedSheet(id, {
        force: true,
        actorId: req.user!.userId,
      });
      res.json({ summary: result.summary, sheet: result.sheet });
    } catch (err) {
      if (err instanceof SheetSyncError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: "Failed to sync Google Sheet" });
    }
  }
);

router.patch(
  "/sheets/:id",
  requireAuth,
  requirePermission("import:sheets"),
  async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "");
    const parsed = UpdateSheetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid sheet settings" });
      return;
    }

    try {
      const existing = await prisma.linkedSheet.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: "Linked sheet not found" });
        return;
      }

      const turningAutoApproveOn =
        parsed.data.autoApprove === true && !existing.autoApprove;
      const changingGid = parsed.data.gid && parsed.data.gid !== existing.gid;

      const sheet = await prisma.linkedSheet.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.gid !== undefined
            ? {
                gid: parsed.data.gid,
                sheetUrl: `https://docs.google.com/spreadsheets/d/${existing.sheetId}/edit#gid=${parsed.data.gid}`,
              }
            : {}),
          ...(parsed.data.autoApprove !== undefined
            ? { autoApprove: parsed.data.autoApprove }
            : {}),
          ...(parsed.data.fillDown !== undefined
            ? { fillDown: parsed.data.fillDown }
            : {}),
          ...(parsed.data.isActive !== undefined
            ? { isActive: parsed.data.isActive }
            : {}),
          ...(turningAutoApproveOn || changingGid ? { lastSyncHash: null } : {}),
        },
      });

      res.json({ sheet });
    } catch {
      res.status(500).json({ error: "Failed to update linked Google Sheet" });
    }
  }
);

router.delete(
  "/sheets/:id",
  requireAuth,
  requirePermission("import:sheets"),
  async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "");
    try {
      const deleted = await prisma.linkedSheet.delete({ where: { id } });
      await logAction(req.user!.userId, "GOOGLE_SHEET_UNLINKED", "LinkedSheet", id, {
        name: deleted.name,
        sheetId: deleted.sheetId,
      });
      res.json({ success: true });
    } catch {
      res.status(404).json({ error: "Linked sheet not found" });
    }
  }
);

export default router;
