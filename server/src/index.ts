import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import pinoHttp from "pino-http";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import notificationRoutes from "./routes/notifications.js";
import leaderboardRoutes from "./routes/leaderboard.js";
import integrationsRoutes from "./routes/integrations.js";
import spotlightRoutes from "./routes/spotlights.js";
import complaintsRoutes from "./routes/complaints.js";
import adminRoutes from "./routes/admin.js";
import perksRoutes from "./routes/perks.js";
import badgesRoutes from "./routes/badges.js";
import ledgerRoutes from "./routes/ledger.js";
import usersRoutes from "./routes/users.js";
import opportunitiesRoutes from "./routes/opportunities.js";
import contributorsRoutes from "./routes/contributors.js";
import { startSyncWorkers, stopSyncWorkers } from "./workers/syncWorker.js";
import { prisma } from "./lib/db.js";
import { redis } from "./lib/redis.js";

const app = express();
export { app };

// Trust reverse proxy (Caddy) so req.ip reflects real student IPs for rate limiting and req.secure works properly
const trustProxyHops = process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || 1 : 1;
app.set("trust proxy", trustProxyHops);

// Security Headers (explicitly deny framing)
app.use(helmet({ frameguard: { action: "deny" } }));

// Structured JSON Logging — redact auth cookies/tokens and skip logging anonymous complaint routes (zero-trace airgap) + healthchecks
const ANONYMOUS_AIRGAP_PATHS = [
  "/api/complaints/challenge",
  "/api/complaints/submit",
  "/api/complaints/status",
];

app.use(
  (pinoHttp as unknown as (opts: Record<string, unknown>) => express.RequestHandler)({
    redact: {
      paths: [
        "req.headers.cookie",
        "req.headers.authorization",
        'res.headers["set-cookie"]',
      ],
      censor: "[REDACTED]",
    },
    autoLogging: {
      ignore: (req: express.Request) => {
        const url = req.url || "";
        if (url === "/health" || url === "/api/health") return true;
        return ANONYMOUS_AIRGAP_PATHS.some((prefix) => url.startsWith(prefix));
      },
    },
    transport:
      process.env.NODE_ENV === "development"
        ? { target: "pino-pretty" }
        : undefined,
  })
);

// Multi-origin CORS supporting both CLIENT_URL and FRONTEND_URL (comma-separated)
const rawOrigins = [process.env.CLIENT_URL, process.env.FRONTEND_URL]
  .filter(Boolean)
  .join(",");

const allowedOrigins = new Set(
  (rawOrigins || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean)
);

app.use(
  cors({
    origin: (requestOrigin, callback) => {
      if (!requestOrigin) {
        callback(null, true);
        return;
      }
      const normalized = requestOrigin.trim().replace(/\/+$/, "");
      if (allowedOrigins.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);

// Allow up to 10MB JSON payloads for canvas-compressed base64 images (Spotlights, Opportunities, Achievements, Complaints)
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// General browsing throttle stays in memory (per instance): a Redis count on every request
// would exhaust the free Redis tier. Brute-force-sensitive limiters use RedisRateLimitStore.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // Generous limit for normal student browsing
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
});

// Readiness healthcheck handler mounted at both /health (Docker) and /api/health (Caddy reverse proxy)
const healthHandler: express.RequestHandler = async (_req, res) => {
  let dbOk = false;
  let redisOk = false;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  try {
    const pong = await Promise.race([
      redis.ping(),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error("Redis ping timeout")), 2500)
      ),
    ]);
    redisOk = pong === "PONG";
  } catch {
    redisOk = false;
  }

  const healthy = dbOk && redisOk;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    db: dbOk ? "connected" : "unreachable",
    redis: redisOk ? "connected" : "unreachable",
    timestamp: new Date().toISOString(),
  });
};

app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

app.use("/api", apiLimiter);

// Mount routes
app.use("/api/auth", authRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/complaints", complaintsRoutes);
app.use("/api/perks", perksRoutes);
app.use("/api/badges", badgesRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/integrations", integrationsRoutes);
app.use("/api/spotlights", spotlightRoutes);
app.use("/api/ledger", ledgerRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/opportunities", opportunitiesRoutes);
app.use("/api/contributors", contributorsRoutes);

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Centralized Global Error Handler (prevents stack trace disclosure)
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if ((req as any).log?.error) {
    (req as any).log.error(err);
  } else {
    console.error("Unhandled request error:", err);
  }

  if (res.headersSent) {
    return;
  }

  const statusCode =
    typeof err?.statusCode === "number"
      ? err.statusCode
      : typeof err?.status === "number"
        ? err.status
        : 500;

  if (statusCode === 413 || err?.type === "entity.too.large") {
    res.status(413).json({ error: "Payload too large (maximum 10MB allowed)" });
    return;
  }

  if (err instanceof SyntaxError && statusCode === 400 && "body" in err) {
    res.status(400).json({ error: "Malformed JSON request body" });
    return;
  }

  res.status(statusCode).json({
    error:
      statusCode >= 500
        ? "Internal server error"
        : err?.message || "An unexpected error occurred",
  });
});

const PORT = Number(process.env.PORT) || 3000;

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  console.error("FATAL: JWT_SECRET environment variable is missing in production.");
  process.exit(1);
}

if (process.env.NODE_ENV !== "test") {
  // Boot inline BullMQ sync workers unless explicitly offloaded to a dedicated worker container
  if (process.env.DISABLE_INLINE_WORKER !== "true") {
    startSyncWorkers();
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close();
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
