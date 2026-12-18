import { app } from "./app.js";
import { startSyncWorkers, stopSyncWorkers } from "./workers/syncWorker.js";
import { startAnchorSchedule } from "./jobs/anchorPending.js";
import { prisma } from "./lib/db.js";
import { redis } from "./lib/redis.js";

export { app };

const PORT = Number(process.env.PORT) || 3000;

if (process.env.NODE_ENV !== "test") {
  // Boot inline BullMQ sync workers unless explicitly offloaded to a dedicated worker container
  // On serverless the scheduled workflow anchors; a long-running server does it itself.
  let stopAnchoring: (() => void) | undefined;
  if (process.env.DISABLE_INLINE_WORKER !== "true") {
    startSyncWorkers();
    stopAnchoring = startAnchorSchedule();
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close();
    stopAnchoring?.();
    try {
      await stopSyncWorkers();
      await prisma.$disconnect();
      redis.disconnect();
    } catch (err) {
      console.error("Error during graceful shutdown:", err);
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
});
