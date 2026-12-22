import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import pinoHttp from "pino-http";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import jwt from "jsonwebtoken";
import authRoutes from "./routes/auth.js";
import notificationRoutes from "./routes/notifications.js";
import leaderboardRoutes from "./routes/leaderboard.js";
import integrationsRoutes from "./routes/integrations.js";
import spotlightRoutes from "./routes/spotlights.js";
import complaintsRoutes from "./routes/complaints.js";
import adminRoutes from "./routes/admin.js";
import iamRoutes from "./routes/iam.js";
import perksRoutes from "./routes/perks.js";
import badgesRoutes from "./routes/badges.js";
import ledgerRoutes from "./routes/ledger.js";
import usersRoutes from "./routes/users.js";
import opportunitiesRoutes from "./routes/opportunities.js";
import contributorsRoutes from "./routes/contributors.js";
import { prisma } from "./lib/db.js";
import { redis } from "./lib/redis.js";

// Missing in production would silently fall back to the development signing key.
if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("FATAL: JWT_SECRET environment variable is missing in production.");
}

/**
 * The Express app with every middleware and route, and no side effects: importing it does not
 * listen or start workers. index.ts runs it as a long-lived server (dev, Docker); the Vercel
 * function (api/index.mjs) serves it per request.
 */
export const app = express();

// Trust reverse proxy (Caddy) so req.ip reflects real student IPs for rate limiting and req.secure works properly
const trustProxyHops = process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || 1 : 1;
app.set("trust proxy", trustProxyHops);

// Security Headers (explicitly deny framing)
app.use(helmet({ frameguard: { action: "deny" } }));

// Structured JSON Logging: redact auth cookies/tokens and skip logging anonymous complaint routes (zero-trace airgap) + healthchecks
const ANONYMOUS_AIRGAP_PATHS = [
  "/api/complaints/challenge",
  "/api/complaints/submit",
  "/api/complaints/status",
];

function isAnonymousAirgapRequest(req: express.Request): boolean {
  const url = req.originalUrl || req.url || "";
  return ANONYMOUS_AIRGAP_PATHS.some((prefix) => url.startsWith(prefix));
}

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
        const url = req.originalUrl || req.url || "";
        if (url === "/health" || url === "/api/health") return true;
        return isAnonymousAirgapRequest(req);
      },
    },
    transport:
      process.env.NODE_ENV === "development"
        ? { target: "pino-pretty" }
        : undefined,
  })
);

// Multi-origin CORS supporting explicit CLIENT_URL / FRONTEND_URL and Vercel runtime deployment hostnames
const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter(Boolean)
  .map((host) => (host!.startsWith("http") ? host! : `https://${host}`));

const rawOrigins = [
  process.env.CLIENT_URL,
  process.env.FRONTEND_URL,
  ...vercelOrigins,
]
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

// Cap JSON payloads at 3.5MB for canvas-compressed base64 images (Spotlights, Opportunities, Achievements, Complaints)
app.use(express.json({ limit: "3.5mb" }));
app.use(express.urlencoded({ extended: true, limit: "3.5mb" }));
app.use(cookieParser());

function getRateLimitUserId(req: express.Request): string | null {
  if (isAnonymousAirgapRequest(req)) {
    return null;
  }
  const token = req.cookies?.access_token;
  if (typeof token !== "string" || !token || !process.env.JWT_SECRET) {
    return null;
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as { userId?: string };
    return typeof decoded?.userId === "string" && decoded.userId ? decoded.userId : null;
  } catch {
    return null;
  }
}

// General browsing throttle stays in memory (per instance): a Redis count on every request
// would exhaust the free Redis tier. Authenticated students are keyed per userId so a shared
// campus Wi-Fi NAT IP never throttles the whole department; unauthenticated IP browsing gets
// a generous campus-NAT ceiling.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req) => (getRateLimitUserId(req) ? 300 : 1500),
  keyGenerator: (req) => {
    const userId = getRateLimitUserId(req);
    return userId ? `user:${userId}` : `ip:${ipKeyGenerator(req.ip || "unknown")}`;
  },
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
app.use("/api/iam", iamRoutes);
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
  if (isAnonymousAirgapRequest(req)) {
    console.error("Anonymous route error");
  } else if ((req as any).log?.error) {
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
    res.status(413).json({ error: "Payload too large (maximum 3.5MB allowed)" });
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
