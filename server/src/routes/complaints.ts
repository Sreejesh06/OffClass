import { Router, type Router as IRouter, type Request, type Response } from "express";
import {
  generateChallenge,
  verifyChallenge,
  getChallengeDifficulty,
} from "../lib/pow.js";
import { prisma } from "../lib/db.js";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { z } from "zod";
import crypto from "crypto";
import { notifyAdminsAndTeachers } from "../lib/notifications.js";
import { getSystemConfig } from "../lib/systemConfig.js";
import rateLimit from "express-rate-limit";
import { RedisRateLimitStore } from "../lib/rateLimitStore.js";

const router: IRouter = Router();

const submitLimiter = rateLimit({
  store: new RedisRateLimitStore({ prefix: "complaint-submit" }),
  // A Redis outage should skip limiting rather than block anonymous submissions.
  passOnStoreError: true,
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: "Too many complaint submissions, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const statusLimiter = rateLimit({
  store: new RedisRateLimitStore({ prefix: "complaint-status" }),
  // A Redis outage should skip limiting, not lock everyone out of login.
  passOnStoreError: true,
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: "Too many tracking status checks, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

router.get("/challenge", async (_req: Request, res: Response): Promise<void> => {
  try {
    const seed = await generateChallenge();
    const difficulty = getChallengeDifficulty();
    res.json({ seed, difficulty });
  } catch {
    res.status(500).json({ error: "Failed to generate challenge" });
  }
});

const AttachmentImageSchema = z
  .string()
  .max(450_000, "Attachment exceeds 450KB limit")
  .refine(
    (val) => /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(val),
    "Attachments must be canvas-sanitized base64 images"
  );

const SubmitSchema = z
  .object({
    seed: z.string().min(1).max(64),
    nonce: z.string().min(1).max(64),
    category: z.enum(["GRADING", "HARASSMENT", "PLATFORM_BUG", "OTHER"]),
    content: z.string().trim().min(10).max(2000),
    attachments: z.array(AttachmentImageSchema).max(5).optional().default([]),
  })
  .superRefine((data, ctx) => {
    const totalLength = data.attachments.reduce(
      (sum, item) => sum + item.length,
      0
    );
    if (totalLength > 1_200_000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["attachments"],
        message: "Combined attachments exceed 1.2MB limit",
      });
    }
  });

router.post("/submit", submitLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const config = await getSystemConfig();
    if (!config.complaintsEnabled) {
      res.status(503).json({
        error: "Anonymous complaint submissions are temporarily paused by IAM.",
      });
      return;
    }
    const parsed = SubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues?.[0]?.message || "Invalid submission format",
      });
      return;
    }

    const { seed, nonce, category, content, attachments } = parsed.data;

    // 1. Identity-free atomic single-use Proof-of-Work verification
    const isValid = await verifyChallenge(seed, nonce);
    if (!isValid) {
      res.status(400).json({ error: "Invalid or expired proof of work" });
      return;
    }

    // 2. Generate clean, user-friendly 8-character tracking code
    const trackingCode = crypto.randomBytes(4).toString("hex").toUpperCase();

    // 3. Coarsen timestamp to UTC calendar day to prevent timing correlation attacks
    const reportedDay = new Date().toISOString().split("T")[0]!; // YYYY-MM-DD

    // 4. Zero-knowledge insert (No userId FK, No IP, No session, No millisecond timestamp)
    await prisma.complaint.create({
      data: {
        trackingCode,
        category,
        content,
        attachments: attachments ?? [],
        reportedDay,
        status: "SUBMITTED",
      },
    });

    notifyAdminsAndTeachers(
      "New Anonymous Complaint",
      `A new anonymous complaint has been submitted in category: ${category}.`
    ).catch(() => {});

    res.json({
      trackingCode,
      message: "Complaint securely submitted. Save this tracking code.",
    });
  } catch {
    res.status(500).json({ error: "Failed to submit complaint" });
  }
});

router.get("/status/:trackingCode", statusLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawCode = req.params.trackingCode;
    if (typeof rawCode !== "string" || !rawCode.trim()) {
      res.status(400).json({ error: "Invalid tracking code" });
      return;
    }

    const trackingCode = rawCode.trim().toUpperCase();

    const complaint = await prisma.complaint.findUnique({
      where: { trackingCode },
      select: {
        category: true,
        status: true,
        reportedDay: true,
        adminNotes: true,
      },
    });

    if (!complaint) {
      res.status(404).json({ error: "Complaint not found" });
      return;
    }

    res.json(complaint);
  } catch {
    res.status(500).json({ error: "Failed to check status" });
  }
});

router.get(
  "/admin",
  requireAuth,
  requirePermission("complaints:moderate"),
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const complaints = await prisma.complaint.findMany({
        take: 25,
        orderBy: { reportedDay: "desc" },
      });
      const MAX_BATCH_ATTACHMENT_CHARS = 3_000_000;
      let cumulativeAttachmentChars = 0;
      const boundedComplaints = complaints.map((row) => {
        const rowChars = Array.isArray(row.attachments)
          ? row.attachments.reduce(
              (sum, item) => sum + (typeof item === "string" ? item.length : 0),
              0
            )
          : 0;
        if (cumulativeAttachmentChars + rowChars > MAX_BATCH_ATTACHMENT_CHARS) {
          return { ...row, attachments: [] };
        }
        cumulativeAttachmentChars += rowChars;
        return row;
      });
      res.json({ complaints: boundedComplaints });
    } catch {
      res.status(500).json({ error: "Failed to fetch complaints" });
    }
  }
);

const UpdateStatusSchema = z.object({
  status: z
    .enum(["SUBMITTED", "UNDER_REVIEW", "PUBLISHED", "REJECTED"])
    .optional(),
  adminNotes: z.string().max(2000).optional(),
});

router.patch(
  "/admin/:id",
  requireAuth,
  requirePermission("complaints:moderate"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id;
      if (typeof id !== "string") {
        res.status(400).json({ error: "Invalid ID" });
        return;
      }

      const parsed = UpdateStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid update data" });
        return;
      }

      const updateData = {
        ...(parsed.data.status && { status: parsed.data.status }),
        ...(parsed.data.adminNotes !== undefined && {
          adminNotes: parsed.data.adminNotes,
        }),
      };

      if (Object.keys(updateData).length === 0) {
        res.status(400).json({ error: "No fields to update" });
        return;
      }

      try {
        await prisma.complaint.update({
          where: { id },
          data: updateData,
        });
        res.json({ message: "Complaint updated" });
      } catch (err: any) {
        if (err.code === "P2025") {
          res.status(404).json({ error: "Complaint not found" });
          return;
        }
        throw err;
      }
    } catch {
      res.status(500).json({ error: "Failed to update complaint" });
    }
  }
);

export default router;
