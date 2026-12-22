import { Router, type Router as IRouter, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/requireAuth.js";
import {
  generatePresignedPut,
  generatePresignedGet,
  deleteFile,
  fetchFileHeaderBytes,
  fetchObjectMetadata,
} from "../lib/minio.js";
import { getQueue } from "../lib/queue.js";
import { redis } from "../lib/redis.js";
import { processSyncJob } from "../workers/syncWorker.js";
import { prisma } from "../lib/db.js";
import { hasPermission } from "../lib/iam.js";
import { fileTypeFromBuffer } from "file-type";
import type { Provider } from "@prisma/client";
import { ProviderSchema, SUPPORTED_PROVIDERS, type SupportedProvider } from "shared";
import { z } from "zod";
import crypto from "crypto";
import {
  computeAchievementHash,
  computeCertificateHash,
  computeProfileSummaryHash,
  getConfiguredContractAddress,
  getConfiguredRpcUrl,
  verifyHashOnChain,
} from "../lib/blockchain.js";
import { awardPoints } from "../lib/leaderboard.js";
import { syncLinkedSheet, SheetSyncError } from "../lib/googleSheetsSync.js";

const router: IRouter = Router();

const UnlinkProviderSchema = z.enum([...SUPPORTED_PROVIDERS, "THM"]);

const ProviderRegex: Record<SupportedProvider, { regex: RegExp; description: string }> = {
  GITHUB: {
    regex: /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/,
    description: "Valid GitHub username required",
  },
  CODEFORCES: {
    regex: /^[a-zA-Z0-9_.-]{3,24}$/,
    description: "Valid Codeforces handle (3-24 characters) required",
  },
  LEETCODE: {
    regex: /^[a-zA-Z0-9_.-]{2,35}$/,
    description: "Valid LeetCode username required",
  },
  GFG: {
    regex: /^[a-zA-Z0-9_.-]{2,50}$/,
    description: "Valid GeeksforGeeks username required",
  },
  HTB: {
    regex: /^\d{1,10}$/,
    description: "HackTheBox numeric User ID required (digits only)",
  },
};

const LinkSchema = z
  .object({
    provider: ProviderSchema,
    externalHandle: z.string().trim().min(1).max(100),
  })
  .superRefine((data, ctx) => {
    const validator = ProviderRegex[data.provider];
    if (validator && !validator.regex.test(data.externalHandle)) {
      ctx.addIssue({
        code: "custom",
        message: validator.description || "Invalid handle format",
        path: ["externalHandle"],
      });
    }
  });

router.post("/link", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = LinkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues?.[0]?.message || "Invalid link data",
      });
      return;
    }

    const { provider, externalHandle } = parsed.data;
    const userId = req.user!.userId;

    // Prevent two students from linking the exact same external platform handle
    const claimedByOther = await prisma.profileLink.findFirst({
      where: {
        provider: provider as Provider,
        externalHandle: { equals: externalHandle, mode: "insensitive" },
        userId: { not: userId },
      },
      select: { id: true },
    });

    if (claimedByOther) {
      res.status(409).json({
        error: `This ${provider} handle is already linked to another student account.`,
      });
      return;
    }

    const historicallyClaimedByOther = await prisma.pointsTransaction.findFirst({
      where: {
        referenceType: "PLATFORM_SYNC",
        referenceId: { equals: externalHandle, mode: "insensitive" },
        reason: { startsWith: `Platform sync: ${provider} (` },
        userId: { not: userId },
      },
      select: { id: true },
    });

    if (historicallyClaimedByOther) {
      res.status(409).json({
        error: `This ${provider} handle has already been claimed by another student account.`,
      });
      return;
    }

    const existingOwn = await prisma.profileLink.findUnique({
      where: { userId_provider: { userId, provider: provider as Provider } },
    });

    const handleChanged =
      existingOwn &&
      existingOwn.externalHandle.toLowerCase() !== externalHandle.toLowerCase();

    const link = await prisma.profileLink.upsert({
      where: { userId_provider: { userId, provider: provider as Provider } },
      update: {
        externalHandle,
        ...(handleChanged ? { verified: false } : {}),
      },
      create: { userId, provider: provider as Provider, externalHandle },
    });

    // When a student updates their linked handle, clear SYNCED cooldown status so the
    // immediate follow-up sync runs cleanly while keeping parsedStats._highWaterScore intact.
    if (handleChanged) {
      await prisma.profileSync.updateMany({
        where: { userId, provider: provider as Provider },
        data: { status: "PENDING", lastError: null },
      });
    }

    res.json({ link });
  } catch {
    res.status(500).json({ error: "Failed to link profile" });
  }
});

router.get("/links", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const links = await prisma.profileLink.findMany({
      where: {
        userId: req.user!.userId,
        provider: { in: [...SUPPORTED_PROVIDERS] },
      },
    });
    res.json({ links });
  } catch {
    res.status(500).json({ error: "Failed to fetch links" });
  }
});

router.delete("/link/:provider", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const provider = UnlinkProviderSchema.parse(
      (req.params.provider as string).toUpperCase()
    ) as Provider;
    const userId = req.user!.userId;

    await prisma.$transaction(async (tx) => {
      await tx.profileLink.delete({
        where: { userId_provider: { userId, provider } },
      });
      await tx.profileSync.deleteMany({
        where: { userId, provider },
      });
    });

    res.json({ message: "Link removed" });
  } catch {
    res.status(400).json({ error: "Failed to remove link" });
  }
});

router.post("/sync/:provider", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawProvider = req.params.provider;
    if (typeof rawProvider !== "string") {
      res.status(400).json({ error: "Invalid provider" });
      return;
    }

    const provider = ProviderSchema.parse(rawProvider.toUpperCase()) as Provider;
    const userId = req.user!.userId;

    // Confirm the user has linked this platform
    const link = await prisma.profileLink.findUnique({
      where: { userId_provider: { userId, provider } },
    });

    if (!link) {
      res.status(400).json({ error: "Link this platform first via POST /link" });
      return;
    }

    // Rate-limit check: 60-second cooldown after a successful sync (do not penalize immediate retry after fixing a typo)
    const COOLDOWN_SECONDS = 60;
    const cooldownKey = `sync:cd:${userId}:${provider}`;
    try {
      const ttlMs = await redis.pttl(cooldownKey);
      if (ttlMs > 0) {
        const remainingSecs = Math.ceil(ttlMs / 1000);
        res.status(429).json({
          error: `Please wait ${remainingSecs}s before syncing ${provider} again.`,
        });
        return;
      }
    } catch {
      // Redis cooldown lookup is best effort; fall back to DB lastSyncedAt check
    }

    const existingSync = await prisma.profileSync.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { lastSyncedAt: true, status: true },
    });

    if (existingSync?.lastSyncedAt && existingSync.status === "SYNCED") {
      const COOLDOWN_MS = COOLDOWN_SECONDS * 1000;
      const timeSinceSync = Date.now() - existingSync.lastSyncedAt.getTime();
      if (timeSinceSync < COOLDOWN_MS) {
        const remainingSecs = Math.ceil((COOLDOWN_MS - timeSinceSync) / 1000);
        res.status(429).json({
          error: `Please wait ${remainingSecs}s before syncing ${provider} again.`,
        });
        return;
      }
    }

    const jobData = { userId, provider, handle: link.externalHandle };

    // Serverless deployments run no queue worker: do the sync inside this request.
    // Docker Compose sets both DISABLE_INLINE_WORKER=true and USE_EXTERNAL_WORKER=true so
    // the API enqueues jobs onto Redis for the dedicated `worker` container.
    if (
      process.env.DISABLE_INLINE_WORKER === "true" &&
      process.env.USE_EXTERNAL_WORKER !== "true"
    ) {
      try {
        await processSyncJob({ data: jobData });
        try {
          await redis.set(cooldownKey, "1", "EX", COOLDOWN_SECONDS);
        } catch {
          // Ignore Redis write error so successful sync still completes
        }
        res.json({ message: `${provider} synced` });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Sync failed";
        res.status(502).json({ error: `Could not sync ${provider}: ${message}` });
      }
      return;
    }

    const queue = getQueue(provider);
    await prisma.profileSync.upsert({
      where: { userId_provider: { userId, provider } },
      update: { status: "PENDING", lastError: null },
      create: {
        userId,
        provider,
        rawSnapshot: {},
        parsedStats: {},
        status: "PENDING",
      },
    });
    await queue.add(
      `sync-${provider}-${userId}`,
      {
        userId,
        provider,
        handle: link.externalHandle,
      },
      {
        jobId: `sync-${provider}-${userId}`,
        removeOnComplete: true,
        removeOnFail: true,
      }
    );
    try {
      await redis.set(cooldownKey, "1", "EX", COOLDOWN_SECONDS);
    } catch {
      // Ignore Redis write error so enqueue still succeeds
    }

    res.json({ message: `Sync job enqueued for ${provider}` });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "Invalid sync request" });
  }
});

router.get("/sync/status", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const syncs = await prisma.profileSync.findMany({
      where: {
        userId: req.user!.userId,
        provider: { in: [...SUPPORTED_PROVIDERS] },
      },
      select: {
        provider: true,
        parsedStats: true,
        lastSyncedAt: true,
        lastError: true,
        status: true,
      },
    });
    res.json({ syncs });
  } catch {
    res.status(500).json({ error: "Failed to fetch sync status" });
  }
});

const ALLOWED_CERT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

const PresignSchema = z.object({
  name: z.string().trim().min(1).max(200),
  mimeType: z.enum(ALLOWED_CERT_MIME_TYPES, {
    message: "Only PDF, JPEG, and PNG certificates are supported",
  }),
});

router.post("/certs/presign", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = PresignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues?.[0]?.message || "Invalid certificate details",
      });
      return;
    }
    const { name, mimeType } = parsed.data;
    const userId = req.user!.userId;

    const fileKey = `certs/${userId}/${crypto.randomBytes(16).toString("hex")}`;
    const uploadUrl = await generatePresignedPut(fileKey, mimeType);

    await prisma.certificate.create({
      data: {
        userId,
        name,
        fileKey,
        mimeType: "UNKNOWN",
        status: "PENDING_VERIFICATION",
      },
    });

    res.json({ uploadUrl, fileKey });
  } catch {
    res.status(400).json({ error: "Failed to generate presigned URL" });
  }
});

router.post("/certs/verify", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { fileKey } = req.body;
    if (!fileKey || typeof fileKey !== "string") {
      res.status(400).json({ error: "fileKey is required" });
      return;
    }

    const cert = await prisma.certificate.findUnique({ where: { fileKey } });
    if (!cert || cert.userId !== req.user!.userId) {
      res.status(403).json({ error: "Forbidden or not found" });
      return;
    }

    // Enforce 10MB file size limit
    const MAX_CERT_SIZE = 10 * 1024 * 1024; // 10MB
    const metadata = await fetchObjectMetadata(fileKey);
    if (metadata.size <= 0) {
      res.status(400).json({ error: "Uploaded file is empty" });
      return;
    }
    if (metadata.size > MAX_CERT_SIZE) {
      await deleteFile(fileKey);
      await prisma.certificate.update({
        where: { fileKey },
        data: { status: "REJECTED_EXCEEDED_SIZE" },
      });
      res
        .status(400)
        .json({ error: "File size exceeds the 10MB maximum limit. File deleted." });
      return;
    }

    const headerBytes = await fetchFileHeaderBytes(fileKey);
    const typeInfo = await fileTypeFromBuffer(headerBytes);
    const allowedTypes: readonly string[] = ALLOWED_CERT_MIME_TYPES;

    if (!typeInfo || !allowedTypes.includes(typeInfo.mime)) {
      await deleteFile(fileKey);
      await prisma.certificate.update({
        where: { fileKey },
        data: { status: "REJECTED_INVALID_TYPE" },
      });
      res.status(400).json({ error: "Invalid file type. File deleted." });
      return;
    }

    await prisma.certificate.update({
      where: { fileKey },
      data: { status: "UPLOADED", mimeType: typeInfo.mime },
    });

    res.json({
      message: "File verified and awaiting review",
      mimeType: typeInfo.mime,
    });
  } catch {
    res.status(500).json({ error: "Failed to verify file" });
  }
});

router.get("/certs/:id/view", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const certId = req.params["id"] as string;
    const cert = await prisma.certificate.findUnique({ where: { id: certId } });
    if (!cert) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    // Enforce ownership: only the cert owner or a reviewer with approvals:review can view it
    if (
      cert.userId !== req.user!.userId &&
      !hasPermission(req.user, "approvals:review")
    ) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const url = await generatePresignedGet(cert.fileKey);
    res.json({ url });
  } catch {
    res.status(500).json({ error: "Failed to generate view URL" });
  }
});

router.delete("/certs/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const certId = req.params["id"] as string;
    const cert = await prisma.certificate.findUnique({ where: { id: certId } });
    if (!cert || cert.userId !== req.user!.userId) {
      res.status(403).json({ error: "Forbidden or not found" });
      return;
    }

    // Atomically delete first so concurrent requests cannot trigger duplicate point clawbacks
    const deleted = await prisma.certificate.deleteMany({
      where: { id: certId, userId: req.user!.userId },
    });
    if (deleted.count === 0) {
      res.status(404).json({ error: "Certificate already deleted" });
      return;
    }

    // If deleting an approved certificate, deduct the actual awarded points from the ledger
    if (cert.status === "APPROVED") {
      const certUser = await prisma.user.findUnique({
        where: { id: cert.userId },
        select: { house: true },
      });
      if (certUser) {
        const awardedTx = await prisma.pointsTransaction.findFirst({
          where: {
            userId: cert.userId,
            referenceType: "CERTIFICATE",
            referenceId: cert.id,
            delta: { gt: 0 },
          },
          orderBy: { createdAt: "desc" },
          select: { delta: true },
        });
        const clawback = awardedTx?.delta ?? 100;
        await awardPoints(
          cert.userId,
          certUser.house,
          -clawback,
          `Certificate Removed: ${cert.name}`,
          "CERTIFICATE",
          cert.id
        );
      }
    }

    await deleteFile(cert.fileKey);
    res.json({
      success: true,
      message:
        cert.status === "APPROVED"
          ? "Certificate deleted and points adjusted."
          : "Certificate deleted.",
    });
  } catch {
    res.status(500).json({ error: "Failed to delete certificate" });
  }
});

const ReorderSchema = z.object({
  certIds: z.array(z.string()),
});

router.patch("/certs/reorder", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { certIds } = ReorderSchema.parse(req.body);

    const certs = await prisma.certificate.findMany({
      where: { id: { in: certIds } },
    });
    if (certs.some((c) => c.userId !== req.user!.userId)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    await prisma.$transaction(
      certIds.map((id, index) =>
        prisma.certificate.update({
          where: { id },
          data: { order: index },
        })
      )
    );

    res.json({ success: true });
  } catch (e: any) {
    if (e.name === "ZodError" || e.issues) {
      res.status(400).json({
        error: e.issues?.[0]?.message || e.errors?.[0]?.message || "Invalid input",
      });
      return;
    }
    res.status(500).json({ error: "Failed to reorder certificates" });
  }
});

const CREDENTIAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/integrations/verify/:achievementId
 * Public zero-PII credential verification endpoint for external recruiters.
 * Supports approved Achievement UUIDs, approved Certificate UUIDs, and Student Profile UUIDs.
 */
router.get("/verify/:achievementId", async (req: Request, res: Response): Promise<void> => {
  try {
    const rawId =
      typeof req.params.achievementId === "string"
        ? req.params.achievementId.trim()
        : "";
    if (!rawId || rawId.length > 64 || !CREDENTIAL_UUID_REGEX.test(rawId)) {
      res.status(400).json({ error: "Invalid credential UUID" });
      return;
    }

    const normalizedId = rawId.toLowerCase();
    const contractAddress = getConfiguredContractAddress();
    const rpcUrl = getConfiguredRpcUrl();

    // 1. Check Achievement table
    const achievement = await prisma.achievement.findUnique({
      where: { id: normalizedId },
      select: {
        id: true,
        userId: true,
        title: true,
        category: true,
        date: true,
        status: true,
        pointsAwarded: true,
        isAnchored: true,
        blockchainTxHash: true,
        user: { select: { name: true, house: true } },
      },
    });

    if (achievement) {
      if (achievement.status === "PENDING_VERIFICATION") {
        res.status(400).json({ error: "Achievement is not yet approved" });
        return;
      }
      if (achievement.status === "REJECTED") {
        res.status(400).json({ error: "Achievement was not approved" });
        return;
      }
      if (achievement.status !== "APPROVED") {
        res.status(400).json({ error: "Achievement is not yet approved" });
        return;
      }

      const expectedHash = computeAchievementHash(achievement);
      const onChainVerified = contractAddress
        ? await verifyHashOnChain(expectedHash, achievement.id)
        : null;
      const txHash = achievement.blockchainTxHash ?? null;
      const isAnchored = Boolean(achievement.isAnchored);
      const verificationMethod = contractAddress
        ? isAnchored || txHash
          ? "DATABASE_AND_ONCHAIN"
          : "DATABASE_HASH"
        : "DATABASE_HASH";

      res.json({
        recordType: "ACHIEVEMENT",
        achievement: {
          id: achievement.id,
          title: achievement.title,
          category: achievement.category,
          student: achievement.user.name,
          house: achievement.user.house,
          date: achievement.date,
        },
        expectedHash,
        txHash,
        isAnchored,
        contractAddress,
        rpcUrl,
        network: "polygon-amoy",
        onChainVerified,
        verificationMethod,
      });
      return;
    }

    // 2. Check Certificate table (ProfilePortfolio also links `/verify/:cert.id`)
    const cert = await prisma.certificate.findUnique({
      where: { id: normalizedId },
      select: {
        id: true,
        name: true,
        fileKey: true,
        status: true,
        createdAt: true,
        isAnchored: true,
        blockchainTxHash: true,
        user: { select: { name: true, house: true } },
      },
    });

    if (cert) {
      if (cert.status === "PENDING_VERIFICATION" || cert.status === "UPLOADED") {
        res.status(400).json({ error: "Certificate is not yet approved" });
        return;
      }
      if (cert.status.startsWith("REJECTED")) {
        res.status(400).json({ error: "Certificate was not approved" });
        return;
      }
      if (cert.status !== "APPROVED") {
        res.status(400).json({ error: "Certificate is not yet approved" });
        return;
      }

      const expectedHash = computeCertificateHash(cert);
      const onChainVerified = contractAddress
        ? await verifyHashOnChain(expectedHash, cert.id)
        : null;
      const txHash = cert.blockchainTxHash ?? null;
      const isAnchored = Boolean(cert.isAnchored);
      const verificationMethod = contractAddress
        ? isAnchored || txHash
          ? "DATABASE_AND_ONCHAIN"
          : "DATABASE_HASH"
        : "DATABASE_HASH";

      res.json({
        recordType: "CERTIFICATE",
        achievement: {
          id: cert.id,
          title: cert.name || "Verified Certification",
          category: "CERTIFICATION",
          student: cert.user.name,
          house: cert.user.house,
          date: cert.createdAt,
        },
        expectedHash,
        txHash,
        isAnchored,
        contractAddress,
        rpcUrl,
        network: "polygon-amoy",
        onChainVerified,
        verificationMethod,
      });
      return;
    }

    // 3. Fallback: Check Student Profile (`User` with `role: "STUDENT"`)
    const student = await prisma.user.findFirst({
      where: { id: normalizedId, role: "STUDENT" },
      select: {
        id: true,
        name: true,
        house: true,
        points: true,
        createdAt: true,
        achievements: {
          where: { status: "APPROVED" },
          select: {
            id: true,
            userId: true,
            title: true,
            category: true,
            date: true,
            pointsAwarded: true,
            isAnchored: true,
            blockchainTxHash: true,
          },
        },
        certificates: {
          where: { status: "APPROVED" },
          select: {
            id: true,
            name: true,
            fileKey: true,
            createdAt: true,
            isAnchored: true,
            blockchainTxHash: true,
          },
        },
        profileLinks: {
          where: { verified: true },
          select: { provider: true },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: "Achievement not found" });
      return;
    }

    // Compute per-credential SHA-256 hashes in memory and strip userId/pointsAwarded/fileKey
    const credentials = [
      ...student.achievements.map((ach) => ({
        id: ach.id,
        recordType: "ACHIEVEMENT" as const,
        title: ach.title,
        category: ach.category,
        date: ach.date,
        expectedHash: computeAchievementHash(ach),
        txHash: ach.blockchainTxHash ?? null,
        isAnchored: Boolean(ach.isAnchored),
      })),
      ...student.certificates.map((c) => ({
        id: c.id,
        recordType: "CERTIFICATE" as const,
        title: c.name || "Verified Certification",
        category: "CERTIFICATION",
        date: c.createdAt,
        expectedHash: computeCertificateHash(c),
        txHash: c.blockchainTxHash ?? null,
        isAnchored: Boolean(c.isAnchored),
      })),
    ].sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return a.id.localeCompare(b.id);
    });

    const expectedHash = computeProfileSummaryHash({
      id: student.id,
      house: student.house,
      points: student.points,
      approvedIds: credentials.map((c) => c.id),
    });

    res.json({
      recordType: "PROFILE",
      achievement: {
        id: student.id,
        title: `${student.name} · Student Profile`,
        category: "PROFILE",
        student: student.name,
        house: student.house,
        date: student.createdAt,
      },
      profile: {
        id: student.id,
        name: student.name,
        house: student.house,
        points: student.points,
        memberSince: student.createdAt,
        approvedAchievementsCount: student.achievements.length,
        approvedCertificatesCount: student.certificates.length,
        linkedPlatformsCount: student.profileLinks.length,
      },
      credentials,
      expectedHash,
      txHash: null,
      isAnchored: false,
      contractAddress,
      rpcUrl,
      network: "polygon-amoy",
      onChainVerified: null,
      verificationMethod: "DATABASE_HASH",
    });
  } catch {
    res.status(500).json({ error: "Verification lookup failed" });
  }
});

const SheetWebhookSchema = z.object({
  sheetId: z.string().trim().min(1).max(160).optional(),
  gid: z.string().trim().regex(/^\d{1,12}$/).optional(),
  csv: z.string().max(5_000_000).optional(),
  table: z.array(z.array(z.string().max(2000)).max(60)).max(2500).optional(),
});

function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(expected);
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * POST /api/integrations/sheets/webhook
 * Real-time push webhook for Google Apps Script (`onEdit` / `onChange`) triggers.
 * Authenticated via `X-Sheet-Webhook-Secret` using constant-time comparison.
 */
router.post("/sheets/webhook", async (req: Request, res: Response): Promise<void> => {
  const providedSecret = (req.get("x-sheet-webhook-secret") ?? "").trim();
  if (!providedSecret) {
    res.status(401).json({ error: "Missing webhook secret" });
    return;
  }

  const parsed = SheetWebhookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid sheet webhook payload" });
    return;
  }

  try {
    const { sheetId, gid, csv, table } = parsed.data;
    const candidates = await prisma.linkedSheet.findMany({
      where: {
        isActive: true,
        ...(sheetId
          ? {
              OR: [
                { sheetId, gid: gid ?? "0" },
                { id: sheetId },
              ],
            }
          : {}),
      },
    });

    const envSecret = process.env.SHEET_WEBHOOK_SECRET?.trim() || "";
    const matched = candidates.find(
      (s) =>
        timingSafeSecretMatch(providedSecret, s.webhookSecret) ||
        (Boolean(sheetId) && Boolean(envSecret) && timingSafeSecretMatch(providedSecret, envSecret))
    );

    if (!matched) {
      res.status(401).json({ error: "Invalid webhook secret or inactive sheet" });
      return;
    }

    const result = await syncLinkedSheet(matched.id, {
      csvText: csv,
      table,
      force: true,
      actorId: "WEBHOOK",
    });

    res.json({ ok: true, summary: result.summary });
  } catch (err) {
    if (err instanceof SheetSyncError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: "Failed to process sheet webhook" });
  }
});

export default router;
