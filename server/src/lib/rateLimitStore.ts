import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { redis } from "./redis.js";

const INCREMENT_SCRIPT = `
local hits = redis.call("INCR", KEYS[1])
if hits == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return { hits, redis.call("PTTL", KEYS[1]) }
`;

const STORE_TIMEOUT_MS = 1500;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Rate-limit store timed out after ${ms}ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/**
 * express-rate-limit store backed by the shared Redis client. The default memory store is
 * per process, so on serverless (one process per request burst) login brute-force limits
 * would reset constantly; Redis keeps one count per key across every instance.
 */
export class RedisRateLimitStore implements Store {
  readonly prefix: string;
  readonly localKeys = false;
  private windowMs = 60_000;

  constructor(opts: { prefix: string }) {
    this.prefix = `rl:${opts.prefix}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const k = this.prefix + key;
    // One EVAL (billed as a single command on hosted Redis): count the hit, start the window on
    // the first hit, and report the time left.
    // Bounded wait: an unreachable Redis would otherwise hold the request until the function
    // times out. On error the limiter lets the request through (passOnStoreError).
    const [hits, ttlMs] = (await withTimeout(
      redis.eval(INCREMENT_SCRIPT, 1, k, this.windowMs),
      STORE_TIMEOUT_MS
    )) as [number, number];
    const totalHits = Number(hits);
    const ttl = Number(ttlMs);
    return { totalHits, resetTime: new Date(Date.now() + (ttl > 0 ? ttl : this.windowMs)) };
  }

  async decrement(key: string): Promise<void> {
    await redis.decr(this.prefix + key);
  }

  async resetKey(key: string): Promise<void> {
    await redis.del(this.prefix + key);
  }
}
