import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { redis } from "./redis.js";

const INCREMENT_SCRIPT = `
local hits = redis.call("INCR", KEYS[1])
if hits == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return { hits, redis.call("PTTL", KEYS[1]) }
`;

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
    const [hits, ttlMs] = (await redis.eval(INCREMENT_SCRIPT, 1, k, this.windowMs)) as [number, number];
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
