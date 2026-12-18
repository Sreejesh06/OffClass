import { Redis } from "ioredis";

declare global {
  var redis: Redis | undefined;
}

const isStandaloneWorker = /(?:^|[/\\])syncWorker\.(?:[cm]?js|ts)$/i.test(
  process.argv[1] ?? ""
);
const isServerless =
  !isStandaloneWorker &&
  (Boolean(process.env.VERCEL) || process.env.DISABLE_INLINE_WORKER === "true");

function createRedisClient(): Redis {
  const client = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
    // BullMQ requires maxRetriesPerRequest: null, whereas serverless requests must fail fast
    // if Upstash is unreachable or hits its free-tier command quota.
    maxRetriesPerRequest: isServerless ? 2 : null,
    ...(isServerless ? { connectTimeout: 4000, enableReadyCheck: false } : {}),
  });

  client.on("error", (err) => {
    if (process.env.NODE_ENV !== "test") {
      console.warn("[redis] connection error:", err.message);
    }
  });

  return client;
}

export const redis = global.redis || createRedisClient();

if (process.env.NODE_ENV !== "production") {
  global.redis = redis;
}
