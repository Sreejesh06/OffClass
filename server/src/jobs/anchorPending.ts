import { pathToFileURL } from "node:url";
import { prisma } from "../lib/db.js";
import {
  anchorCertificateHash,
  blockchainEnabled,
  computeAchievementHash,
  computeCertificateHash,
  mintAchievementSBT,
} from "../lib/blockchain.js";

const SBT_IDS: Record<string, number> = { HACKATHON: 1, CTF: 2, COMPETITION: 3, PUBLICATION: 4, OTHER: 5 };

/**
 * Anchors the SHA-256 hash of approved records that are not yet on-chain. Runs on a schedule
 * (GitHub Actions) instead of after each approval, because serverless functions stop as soon
 * as the response is sent. Only hashes go on-chain; a student without a wallet is anchored
 * against the zero address, and gets the soulbound badge only once they link a wallet.
 */
export async function anchorPending(limit = 50): Promise<{ anchored: number; skipped: number }> {
  if (!blockchainEnabled()) return { anchored: 0, skipped: 0 };
  let anchored = 0;
  let skipped = 0;

  const achievements = await prisma.achievement.findMany({
    where: { status: "APPROVED", isAnchored: false },
    select: {
      id: true,
      userId: true,
      title: true,
      category: true,
      pointsAwarded: true,
      user: { select: { walletAddress: true } },
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
  for (const a of achievements) {
    try {
      const wallet = a.user.walletAddress;
      const txHash = await anchorCertificateHash(computeAchievementHash(a), wallet, a.id);
      const sbtTx = wallet ? await mintAchievementSBT(wallet, SBT_IDS[a.category] ?? 5) : null;
      const hash = txHash ?? sbtTx;
      if (!hash) {
        skipped++;
        continue;
      }
      await prisma.achievement.update({
        where: { id: a.id },
        data: { blockchainTxHash: hash, isAnchored: true },
      });
      anchored++;
    } catch (err) {
      skipped++;
      console.warn(`[anchorPending] achievement ${a.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  const certs = await prisma.certificate.findMany({
    where: { status: "APPROVED", isAnchored: false },
    select: { id: true, fileKey: true, user: { select: { walletAddress: true } } },
    take: Math.max(0, limit - achievements.length),
  });
  for (const c of certs) {
    try {
      const txHash = await anchorCertificateHash(computeCertificateHash(c), c.user.walletAddress, c.id);
      if (!txHash) {
        skipped++;
        continue;
      }
      await prisma.certificate.update({
        where: { id: c.id },
        data: { blockchainTxHash: txHash, isAnchored: true },
      });
      anchored++;
    } catch (err) {
      skipped++;
      console.warn(`[anchorPending] certificate ${c.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return { anchored, skipped };
}

/**
 * For a long-running server (dev, Docker on the college server): sweep on a timer, since no
 * scheduled workflow runs there. Returns a function that stops the timer.
 */
export function startAnchorSchedule(
  intervalMs = 15 * 60 * 1000,
  sweep: () => Promise<{ anchored: number; skipped: number }> = anchorPending
): () => void {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    sweep()
      .then((r) => {
        if (r.anchored || r.skipped) console.log("[anchorPending]", r);
      })
      .catch((err) => console.warn("[anchorPending] sweep failed:", err))
      .finally(() => {
        running = false;
      });
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

// `pnpm run job:anchor` runs this file directly.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  anchorPending()
    .then((r) => console.log("[anchorPending]", r))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
