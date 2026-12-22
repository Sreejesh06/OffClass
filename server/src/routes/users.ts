import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth, optionalAuth, requirePermission } from "../middlewares/requireAuth.js";
import { z } from "zod";
import { generatePresignedPut } from "../lib/minio.js";
import crypto from "crypto";
import { notifyAdminsAndTeachers } from "../lib/notifications.js";
import { getSystemConfig } from "../lib/systemConfig.js";
import { AchievementCategory, type House } from "@prisma/client";
import {
  CVE_ID_REGEX,
  EVENT_LEVELS,
  SUPPORTED_PROVIDERS,
  deriveStudentBatch,
  parseYearFilter,
  resolveAchievementScoring,
} from "shared";
import {
  ensureDefaultRubricSeeded,
  getActiveRubricMap,
} from "../lib/defaultRubric.js";

const router = Router();

const DirectoryHouseSchema = z.enum(["RED", "BLUE", "GREEN", "PURPLE"]);

/**
 * GET /api/users/students
 * Staff directory endpoint returning students with derived academic year and batch metadata.
 * Supports optional ?year=1|2|3|4, ?house=RED|BLUE|GREEN|PURPLE, and ?q= search filters.
 */
router.get(
  "/students",
  requireAuth,
  requirePermission("participation:view"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const rawYear = req.query.year;
      let yearFilter: 1 | 2 | 3 | 4 | null = null;
      if (rawYear !== undefined && rawYear !== "" && String(rawYear).trim().toLowerCase() !== "all") {
        yearFilter = parseYearFilter(rawYear);
        if (yearFilter === null) {
          res.status(400).json({ error: "Invalid year filter. Use 1, 2, 3, or 4." });
          return;
        }
      }

      let houseFilter: House | undefined;
      if (typeof req.query.house === "string" && req.query.house.trim() && req.query.house.trim().toUpperCase() !== "ALL") {
        const parsedHouse = DirectoryHouseSchema.safeParse(req.query.house.trim().toUpperCase());
        if (!parsedHouse.success) {
          res.status(400).json({ error: "Invalid house filter" });
          return;
        }
        houseFilter = parsedHouse.data as House;
      }

      const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

      let limit = 500;
      const rawLimit = req.query.limit;
      if (rawLimit !== undefined && rawLimit !== "") {
        const parsedLimit = Number.parseInt(String(rawLimit), 10);
        if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
          limit = Math.min(1000, parsedLimit);
        }
      }

      const students = await prisma.user.findMany({
        where: {
          role: "STUDENT",
          ...(houseFilter ? { house: houseFilter } : {}),
        },
        orderBy: [{ points: "desc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          email: true,
          rollNo: true,
          house: true,
          role: true,
          points: true,
          avatar: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      const enriched = students
        .map((s) => {
          const batch = deriveStudentBatch({
            rollNo: s.rollNo,
            email: s.email,
            role: s.role,
          });
          return {
            id: s.id,
            name: s.name,
            email: s.email,
            rollNo: s.rollNo,
            house: s.house,
            points: s.points,
            avatar: s.avatar,
            lastActive: s.lastLoginAt?.toISOString() ?? null,
            createdAt: s.createdAt.toISOString(),
            admissionYear: batch.admissionYear,
            yearOfStudy: batch.yearOfStudy,
            yearLabel: batch.yearLabel,
            batchLabel: batch.batchLabel,
          };
        })
        .filter((s) => {
          if (yearFilter !== null && s.yearOfStudy !== yearFilter) {
            return false;
          }
          if (!q) return true;
          return (
            s.name.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q) ||
            (s.rollNo ?? "").toLowerCase().includes(q) ||
            (s.batchLabel ?? "").toLowerCase().includes(q)
          );
        })
        .slice(0, limit);

      res.json({ students: enriched });
    } catch (e) {
      console.error("Failed to fetch student directory:", e);
      res.status(500).json({ error: "Failed to fetch student directory" });
    }
  }
);

/**
 * GET /api/users/:id/profile
 * Public — no auth required. Used for shareable profile URLs.
 * When the signed-in owner views their own profile, pending and rejected
 * certificates/achievements are included with their status so they can track review progress.
 */
router.get("/:id/profile", optionalAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params["id"] as string;
    const isOwner = req.user?.userId === id;

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        profileLinks: {
          select: { provider: true, externalHandle: true, verified: true },
        },
        profileSyncs: {
          select: {
            provider: true,
            parsedStats: true,
            lastSyncedAt: true,
            status: true,
          },
        },
        certificates: {
          where: isOwner
            ? { status: { in: ["UPLOADED", "APPROVED", "REJECTED"] } }
            : { status: "APPROVED" },
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true,
            mimeType: true,
            fileKey: true,
            order: true,
            blockchainTxHash: true,
            isAnchored: true,
          },
          orderBy: [{ order: "asc" }, { createdAt: "desc" }],
        },
        pointsTransactions: {
          select: { delta: true, reason: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        badges: {
          include: {
            badge: {
              select: {
                id: true,
                name: true,
                description: true,
                imageUrl: true,
              },
            },
          },
          orderBy: { awardedAt: "desc" },
        },
        leaderboardSnapshots: {
          orderBy: { snapshotDate: "desc" },
          take: 1,
          select: { rankOverall: true, rankInHouse: true, termName: true },
        },
        achievements: {
          where: isOwner ? undefined : { status: "APPROVED" },
          orderBy: { date: "desc" },
        },
        workExperiences: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const supportedProviders = new Set<string>(SUPPORTED_PROVIDERS);
    const activeProfileLinks = user.profileLinks.filter((l) =>
      supportedProviders.has(l.provider)
    );
    const linkedProviders = new Set<string>(
      activeProfileLinks.map((l) => l.provider)
    );
    const activeProfileSyncs = user.profileSyncs.filter(
      (s) => supportedProviders.has(s.provider) && linkedProviders.has(s.provider)
    );
    const syncedProfiles = activeProfileSyncs.filter(
      (s) => s.status === "SYNCED" || s.status === "SUCCESS"
    );

    const heatmapMap: Record<
      string,
      { points: number; texts: string[]; details: Record<string, number> }
    > = {};
    const activePlatforms: string[] = [];

    for (const sync of syncedProfiles) {
      const stats = sync.parsedStats as Record<string, unknown> | null;
      const calendar = stats?.calendar;
      if (calendar && typeof calendar === "object" && !Array.isArray(calendar)) {
        const entries = Object.entries(calendar as Record<string, unknown>).filter(
          ([, count]) => Number(count) > 0
        );
        if (entries.length === 0) continue;

        activePlatforms.push(sync.provider);

        const providerName =
          sync.provider === "GITHUB"
            ? "GitHub Contributions"
            : sync.provider === "LEETCODE"
              ? "LeetCode Submissions"
              : sync.provider === "CODEFORCES"
                ? "Codeforces Submissions"
                : "Activities";

        for (const [dateStr, count] of entries) {
          const numericCount = Number(count);
          if (!heatmapMap[dateStr]) {
            heatmapMap[dateStr] = { points: 0, texts: [], details: {} };
          }
          heatmapMap[dateStr].points += numericCount;
          heatmapMap[dateStr].texts.push(`${numericCount} ${providerName}`);
          heatmapMap[dateStr].details[sync.provider] = numericCount;
        }
      }
    }

    const heatmap = Object.entries(heatmapMap).map(([date, data]) => ({
      date,
      points: data.points,
      summary: data.texts.join(" | "),
      details: data.details,
    }));

    const [higherOverallCount, higherInHouseCount] = await Promise.all([
      prisma.user.count({
        where: { points: { gt: user.points }, role: "STUDENT" },
      }),
      prisma.user.count({
        where: {
          house: user.house,
          points: { gt: user.points },
          role: "STUDENT",
        },
      }),
    ]);

    const latestSnapshot = user.leaderboardSnapshots[0];
    const batch = deriveStudentBatch({
      rollNo: user.rollNo,
      email: user.email,
      role: user.role,
    });

    res.json({
      id: user.id,
      name: user.name,
      role: user.role,
      house: user.house,
      points: user.points,
      admissionYear: batch.admissionYear,
      yearOfStudy: batch.yearOfStudy,
      yearLabel: batch.yearLabel,
      batchLabel: batch.batchLabel,
      bio: user.bio,
      memberSince: user.createdAt,
      rankOverall: higherOverallCount + 1,
      rankInHouse: higherInHouseCount + 1,
      termName: latestSnapshot?.termName ?? null,
      profileLinks: activeProfileLinks,
      syncs: activeProfileSyncs,
      certificates: user.certificates,
      recentTransactions: user.pointsTransactions,
      badges: user.badges.map((ub) => ub.badge),
      achievements: user.achievements,
      heatmap,
      activePlatforms,
      avatar: user.avatar,
      workDomain: user.workDomain,
      walletAddress: user.walletAddress,
      skills: user.skills,
      workExperiences: user.workExperiences,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load profile" });
  }
});

/**
 * PATCH /api/users/me/bio
 */
const BioSchema = z.object({
  bio: z.string().max(400, "Bio must be 400 characters or fewer"),
});

router.patch("/me/bio", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { bio } = BioSchema.parse(req.body);

    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { bio },
    });

    res.json({ message: "Bio updated" });
  } catch (e: any) {
    if (e.name === "ZodError" || e.issues) {
      res.status(400).json({
        error: e.issues?.[0]?.message || e.errors?.[0]?.message || "Invalid input",
      });
      return;
    }
    res.status(500).json({ error: "Failed to update bio" });
  }
});

/**
 * PATCH /api/users/me/profile
 */
const ProfileSchema = z.object({
  bio: z
    .string()
    .max(400, "Bio must be 400 characters or fewer")
    .nullable()
    .optional(),
  workDomain: z
    .string()
    .max(100, "Domain must be 100 characters or fewer")
    .nullable()
    .optional(),
  skills: z
    .array(z.string().trim().min(1).max(60))
    .max(20, "Cannot have more than 20 skills")
    .optional(),
  walletAddress: z
    .string()
    .max(100, "Wallet address must be 100 characters or fewer")
    .nullable()
    .optional(),
  workExperiences: z
    .array(
      z.object({
        id: z.string().optional(),
        company: z.string().trim().min(1, "Company is required").max(200),
        role: z.string().trim().min(1, "Role is required").max(200),
        duration: z.string().trim().min(1, "Duration is required").max(100),
        description: z.string().max(2000).nullable().optional(),
        isCurrent: z.boolean().default(false),
      })
    )
    .max(20, "Cannot have more than 20 experiences")
    .optional(),
});

router.patch("/me/profile", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = ProfileSchema.parse(req.body);
    const userId = req.user!.userId;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
          ...(data.workDomain !== undefined ? { workDomain: data.workDomain } : {}),
          ...(data.skills !== undefined ? { skills: data.skills } : {}),
          ...(data.walletAddress !== undefined
            ? { walletAddress: data.walletAddress?.trim() || null }
            : {}),
        },
      });

      if (data.workExperiences) {
        const incomingIds = data.workExperiences
          .map((e) => e.id)
          .filter(Boolean) as string[];
        await tx.workExperience.deleteMany({
          where: {
            userId,
            id: { notIn: incomingIds },
          },
        });

        for (const exp of data.workExperiences) {
          if (exp.id) {
            await tx.workExperience.updateMany({
              where: { id: exp.id, userId },
              data: {
                company: exp.company,
                role: exp.role,
                duration: exp.duration,
                description: exp.description,
                isCurrent: exp.isCurrent,
              },
            });
          } else {
            await tx.workExperience.create({
              data: {
                userId,
                company: exp.company,
                role: exp.role,
                duration: exp.duration,
                description: exp.description,
                isCurrent: exp.isCurrent,
              },
            });
          }
        }
      }
    });

    res.json({ message: "Profile updated successfully" });
  } catch (e: any) {
    if (e.name === "ZodError" || e.issues) {
      res.status(400).json({
        error: e.issues?.[0]?.message || e.errors?.[0]?.message || "Invalid input",
      });
      return;
    }
    console.error(e);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

/**
 * PATCH /api/users/me/avatar
 */
const AVATAR_PRESET_REGEX = /^[a-zA-Z0-9_-]{1,40}$/;
const AVATAR_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const AVATAR_LOCAL_PATH_REGEX = /^\/(?!\/)[A-Za-z0-9/_.-]+$/;

const AvatarSchema = z.object({
  avatar: z
    .string()
    .max(100_000, "Avatar is too large")
    .refine(
      (val) =>
        AVATAR_PRESET_REGEX.test(val) ||
        AVATAR_DATA_URL_REGEX.test(val) ||
        AVATAR_LOCAL_PATH_REGEX.test(val),
      "Avatar must be a valid preset seed, local path, or base64 image"
    ),
});

router.post("/me/avatar/presign", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { mimeType } = req.body ?? {};
    if (
      !mimeType ||
      !["image/jpeg", "image/png", "image/webp"].includes(mimeType)
    ) {
      res.status(400).json({ error: "Invalid mime type" });
      return;
    }
    const ext = mimeType.split("/")[1];
    const fileKey = `avatars/${req.user!.userId}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
    const uploadUrl = await generatePresignedPut(fileKey, mimeType);
    res.json({ uploadUrl, fileKey });
  } catch {
    res.status(500).json({ error: "Failed to generate presigned URL" });
  }
});

router.patch("/me/avatar", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { avatar } = AvatarSchema.parse(req.body);

    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { avatar },
    });

    res.json({ message: "Avatar updated" });
  } catch (e: any) {
    if (e.name === "ZodError" || e.issues) {
      res.status(400).json({
        error: e.issues?.[0]?.message || e.errors?.[0]?.message || "Invalid input",
      });
      return;
    }
    res.status(500).json({ error: "Failed to update avatar" });
  }
});

/**
 * GET /api/users/me/house-transfer
 */
router.get("/me/house-transfer", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, house: true },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const latestRequest = await prisma.houseTransferRequest.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      currentHouse: user.house,
      request: latestRequest,
      hasPending: latestRequest?.status === "PENDING",
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to fetch house transfer status" });
  }
});

/**
 * POST /api/users/me/house-transfer
 */
const HouseTransferSchema = z.object({
  targetHouse: z.enum(["RED", "BLUE", "GREEN", "PURPLE"]),
  reason: z
    .string()
    .trim()
    .min(10, "Please provide a reason of at least 10 characters")
    .max(500, "Reason must be 500 characters or fewer"),
});

router.post("/me/house-transfer", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const config = await getSystemConfig();
    if (!config.houseTransfersEnabled) {
      res.status(503).json({
        error: "House transfer requests are currently paused by IAM.",
      });
      return;
    }
    const userId = req.user!.userId;
    const { targetHouse, reason } = HouseTransferSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, house: true },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.house === targetHouse) {
      res.status(400).json({ error: "You are already a member of this house" });
      return;
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`house_transfer:${userId}`}))`;
      const existingPending = await tx.houseTransferRequest.findFirst({
        where: { userId, status: "PENDING" },
      });

      if (existingPending) {
        return { conflict: true as const, request: null };
      }

      const created = await tx.houseTransferRequest.create({
        data: {
          userId,
          currentHouse: user.house,
          targetHouse,
          reason,
        },
      });

      return { conflict: false as const, request: created };
    });

    if (txResult.conflict) {
      res.status(400).json({
        error:
          "You already have a pending house transfer request awaiting teacher review",
      });
      return;
    }

    res.status(201).json({
      message: "House transfer request submitted for teacher approval",
      request: txResult.request,
    });
  } catch (e: any) {
    if (e.name === "ZodError" || e.issues) {
      res.status(400).json({
        error: e.issues?.[0]?.message || e.errors?.[0]?.message || "Invalid input",
      });
      return;
    }
    console.error(e);
    res.status(500).json({ error: "Failed to submit house transfer request" });
  }
});

const EvidenceImageSchema = z
  .string()
  .max(450_000, "Evidence image exceeds 450KB limit")
  .refine(
    (val) => /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(val),
    "Evidence image must be a valid base64 image"
  );

router.get("/rubric", optionalAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    await ensureDefaultRubricSeeded();
    const rubric = await prisma.pointsRubric.findMany({
      where: { isActive: true },
      orderBy: [{ points: "desc" }, { activityKey: "asc" }],
      select: {
        id: true,
        category: true,
        activityKey: true,
        description: true,
        points: true,
        isBonus: true,
        capPerTerm: true,
        isActive: true,
      },
    });
    res.json({ rubric });
  } catch (error) {
    console.error("Failed to fetch public rubric:", error);
    res.status(500).json({ error: "Failed to fetch scoring rubric" });
  }
});

const emptyToNull = (val: unknown) => {
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return val === undefined ? null : val;
};

const AchievementSubmitSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.nativeEnum(AchievementCategory),
  position: z.string().trim().min(1).max(100),
  date: z.string().refine((d) => !Number.isNaN(Date.parse(d)), {
    message: "Invalid date",
  }),
  semester: z.string().max(50).optional().nullable(),
  prize: z.string().max(200).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  opportunityId: z.string().uuid().optional().nullable(),
  images: z.array(EvidenceImageSchema).max(5).optional().default([]),
  eventLevel: z.preprocess(
    (val) => {
      const normalized = emptyToNull(val);
      return typeof normalized === "string" ? normalized.toUpperCase() : normalized;
    },
    z.enum(EVENT_LEVELS).nullable().optional()
  ),
  proofUrl: z.preprocess(
    emptyToNull,
    z
      .string()
      .max(500, "Proof URL exceeds 500 characters")
      .refine(
        (val) => /^https?:\/\//i.test(val),
        "Proof URL must start with http:// or https://"
      )
      .nullable()
      .optional()
  ),
  cveId: z.preprocess(
    (val) => {
      const normalized = emptyToNull(val);
      return typeof normalized === "string" ? normalized.toUpperCase() : normalized;
    },
    z
      .string()
      .max(40)
      .refine(
        (val) => CVE_ID_REGEX.test(val),
        "CVE ID must match format CVE-YYYY-NNNN (for example, CVE-2026-1234)"
      )
      .nullable()
      .optional()
  ),
}).superRefine((data, ctx) => {
  const combinedLength = (data.images ?? []).reduce(
    (sum, img) => sum + img.length,
    0
  );
  if (combinedLength > 1_200_000) {
    ctx.addIssue({
      code: "custom",
      message: "Combined evidence images exceed 1.2MB limit",
      path: ["images"],
    });
  }
});

router.post("/me/achievements", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const parsed = AchievementSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues?.[0]?.message ?? "Invalid input" });
      return;
    }
    const {
      title,
      category,
      position,
      date,
      semester,
      prize,
      description,
      opportunityId,
      images,
      eventLevel,
      proofUrl,
      cveId,
    } = parsed.data;

    if (!proofUrl && (!images || images.length === 0)) {
      res.status(400).json({
        error:
          "Verification proof is required. Attach a proof URL or at least one evidence screenshot.",
      });
      return;
    }

    if (category === "BUG_BOUNTY" && /\bcve\b/i.test(position) && !cveId) {
      res.status(400).json({
        error:
          "Published CVE submissions require a valid CVE ID (for example, CVE-2026-1234).",
      });
      return;
    }

    if (category === "STARTUP_PRODUCT" && !proofUrl) {
      res.status(400).json({
        error:
          "Startup product submissions require a live product, repository, or incubation proof URL.",
      });
      return;
    }

    await ensureDefaultRubricSeeded();
    const rubricMap = await getActiveRubricMap();
    const resolved = resolveAchievementScoring(
      { category, eventLevel, position, title, cveId },
      rubricMap
    );

    const storedEventLevel =
      category === "CTF" || category === "HACKATHON"
        ? resolved.normalizedLevel
        : (eventLevel ?? null);

    const achievement = await prisma.achievement.create({
      data: {
        userId,
        title,
        category,
        position,
        date: new Date(date),
        semester: semester || null,
        prize: prize || null,
        description: description || null,
        opportunityId: opportunityId || null,
        images: images || [],
        eventLevel: storedEventLevel,
        proofUrl: proofUrl ?? null,
        cveId: cveId ?? null,
        rubricId: resolved.rubricId,
        suggestedPoints: resolved.points,
      },
    });

    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    notifyAdminsAndTeachers(
      "New Achievement Pending",
      `${student?.name || "A student"} submitted a new achievement: "${title}"`
    ).catch((err) => console.error("Failed to notify faculty:", err));

    res.status(201).json({
      message: "Achievement submitted for review",
      achievement,
      scoring: resolved,
    });
  } catch (error) {
    console.error("Failed to submit achievement:", error);
    res.status(500).json({ error: "Failed to submit achievement" });
  }
});

export default router;
