import { pathToFileURL } from "node:url";
import type { Provider } from "@prisma/client";
import { SUPPORTED_PROVIDERS } from "shared";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import { processSyncJob } from "../workers/syncWorker.js";
import { syncAllActiveSheets } from "../lib/googleSheetsSync.js";

const SUPPORTED: Provider[] = [...SUPPORTED_PROVIDERS];

/**
 * Nightly sync of every linked platform account, one at a time with a pause between calls
 * so the public platform APIs are not hammered. One failure is recorded and skipped.
 * Run by the scheduled GitHub Action (`pnpm run job:sync`); replaces the always-on worker.
 */
export async function syncAll(opts: { delayMs?: number } = {}): Promise<{ ok: number; failed: number }> {
  const baseDelayMs = opts.delayMs ?? 1500;
  const links = await prisma.profileLink.findMany({
    where: { provider: { in: SUPPORTED } },
    select: { userId: true, provider: true, externalHandle: true },
    orderBy: { createdAt: "asc" },
  });

  let ok = 0;
  let failed = 0;
  for (const [i, link] of links.entries()) {
    if (i > 0 && baseDelayMs > 0) {
      const effectiveDelay =
        link.provider === "HTB"
          ? Math.max(baseDelayMs, 4500)
          : link.provider === "CODEFORCES"
            ? Math.max(baseDelayMs, 2500)
            : baseDelayMs;
      await new Promise((r) => setTimeout(r, effectiveDelay));
    }
    try {
      await processSyncJob({
        data: { userId: link.userId, provider: link.provider, handle: link.externalHandle },
      });
      ok++;
    } catch (err) {
      failed++;
      console.warn(`[syncAll] ${link.provider} sync failed:`, err instanceof Error ? err.message : err);
    }
  }

  try {
    await syncAllActiveSheets();
  } catch (err) {
    console.warn("[syncAll] Linked Google Sheets sync failed:", err instanceof Error ? err.message : err);
  }

  return { ok, failed };
}

// `pnpm run job:sync` runs this file directly.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncAll()
    .then((r) => {
      console.log("[syncAll]", r);
      if (r.failed > 0 && r.ok === 0) process.exitCode = 1;
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    // Close both connections, or the open Redis socket keeps the process (and the CI job) alive.
    .finally(async () => {
      await prisma.$disconnect();
      redis.disconnect();
    });
}
