import crypto from "crypto";
import { redis } from "./redis.js";

export const OFFICIAL_EMAIL_DOMAIN = "@sece.ac.in";
export const OFFICIAL_EMAIL_HOSTNAME = "sece.ac.in";

export const STRICT_SECE_EMAIL_ERROR =
  "Only official @sece.ac.in email addresses are allowed. Personal email addresses are not permitted.";

export const PERSONAL_EMAIL_DOMAINS = new Set<string>([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "yahoo.co.uk",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.in",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "aol.com",
  "zoho.com",
  "zohomail.in",
  "mail.com",
  "gmx.com",
  "gmx.net",
  "yandex.com",
  "rediffmail.com",
  "fastmail.com",
  "tutanota.com",
  "tuta.io",
  "hey.com",
  "mailinator.com",
  "guerrillamail.com",
  "temp-mail.org",
  "10minutemail.com",
  "yopmail.com",
  "sharklasers.com",
  "trashmail.com",
]);

const LOCAL_PART_RE = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
const REDIS_TIMEOUT_MS = 1500;
const DAILY_KEY_TTL_SECONDS = 48 * 60 * 60; // 48 hours
const IP_HOURLY_TTL_SECONDS = 60 * 60; // 1 hour
const EMAIL_DAILY_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const MAX_MEMORY_ENTRIES = 10_000;

export type EmailGuardKind = "verify" | "reset";

export type EmailGuardDenyReason =
  | "DAILY_LIMIT"
  | "IP_LIMIT"
  | "EMAIL_COOLDOWN"
  | "EMAIL_DAILY_LIMIT";

export type EmailValidationResult =
  | { ok: true; email: string }
  | { ok: false; error: string };

export type EmailQuotaDecision =
  | {
      allowed: true;
      dailyCount: number;
      dailyLimit: number;
      backend: "redis" | "memory";
    }
  | {
      allowed: false;
      reason: EmailGuardDenyReason;
      retryAfterSeconds: number;
      backend: "redis" | "memory";
    };

export class EmailGuardError extends Error {
  readonly statusCode: number;
  readonly code: EmailGuardDenyReason | "INVALID_EMAIL_DOMAIN";
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    opts: {
      statusCode: number;
      code: EmailGuardDenyReason | "INVALID_EMAIL_DOMAIN";
      retryAfterSeconds?: number;
    },
  ) {
    super(message);
    this.name = "EmailGuardError";
    this.statusCode = opts.statusCode;
    this.code = opts.code;
    this.retryAfterSeconds = opts.retryAfterSeconds;
  }
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isPersonalEmailDomain(domainOrEmail: string): boolean {
  const cleaned = domainOrEmail.trim().toLowerCase();
  if (!cleaned) return false;
  const host = cleaned.includes("@")
    ? cleaned.slice(cleaned.lastIndexOf("@") + 1)
    : cleaned;
  return PERSONAL_EMAIL_DOMAINS.has(host);
}

export function validateSeceEmail(raw: unknown): EmailValidationResult {
  if (typeof raw !== "string") {
    return { ok: false, error: "Email address is required." };
  }

  // Block header injection or control characters before normalization
  if (/[\r\n\0]/.test(raw)) {
    return { ok: false, error: "Please enter a valid @sece.ac.in email address." };
  }

  const normalized = normalizeEmail(raw);
  if (!normalized) {
    return { ok: false, error: "Email address is required." };
  }

  if (normalized.length > 254 || /\s/.test(normalized)) {
    return { ok: false, error: "Please enter a valid @sece.ac.in email address." };
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) {
    return { ok: false, error: "Please enter a valid @sece.ac.in email address." };
  }

  const [localPart, domain] = parts as [string, string];
  if (!localPart || !domain) {
    return { ok: false, error: "Please enter a valid @sece.ac.in email address." };
  }

  if (domain !== OFFICIAL_EMAIL_HOSTNAME) {
    return { ok: false, error: STRICT_SECE_EMAIL_ERROR };
  }

  if (localPart.includes("+")) {
    return {
      ok: false,
      error: "Email aliases using '+' are not permitted. Use your primary @sece.ac.in address.",
    };
  }

  if (
    localPart.length > 64 ||
    localPart.includes("..") ||
    !LOCAL_PART_RE.test(localPart)
  ) {
    return { ok: false, error: "Please enter a valid @sece.ac.in email address." };
  }

  return { ok: true, email: normalized };
}

export function isValidSeceEmail(raw: string): boolean {
  return validateSeceEmail(raw).ok;
}

export function validateAllowedEmailDomains(
  domains: readonly string[],
): { ok: true; domains: [string] } | { ok: false; error: string } {
  const normalized = Array.from(
    new Set(
      domains
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
        .map((d) => (d.startsWith("@") ? d : `@${d}`)),
    ),
  );

  if (normalized.length === 0) {
    return {
      ok: false,
      error: "At least one official institutional email domain (@sece.ac.in) is required.",
    };
  }

  for (const entry of normalized) {
    if (entry !== OFFICIAL_EMAIL_DOMAIN) {
      return { ok: false, error: STRICT_SECE_EMAIL_ERROR };
    }
  }

  return { ok: true, domains: [OFFICIAL_EMAIL_DOMAIN] };
}

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function getBrevoDailyLimit(): number {
  // Default 270 preserves a 30-email safety buffer below Brevo's 300/day free tier.
  return parsePositiveIntEnv("BREVO_DAILY_LIMIT", 270);
}

export function getEmailCooldownSeconds(): number {
  return parsePositiveIntEnv("EMAIL_COOLDOWN_SECONDS", 120);
}

export function getPerEmailDailyLimit(): number {
  return parsePositiveIntEnv("EMAIL_PER_ADDRESS_DAILY_LIMIT", 3);
}

export function getIpHourlyLimit(): number {
  return parsePositiveIntEnv("EMAIL_IP_HOURLY_LIMIT", 5);
}

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getBrevoDailyRedisKey(now = new Date()): string {
  return `brevo:daily:${getUtcDateKey(now)}`;
}

function secondsUntilUtcMidnight(now = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(60, Math.ceil((nextMidnight - now.getTime()) / 1000));
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function normalizeIp(ip?: string): string {
  if (!ip) return "unknown";
  const cleaned = ip.trim().toLowerCase().replace(/^::ffff:/, "");
  return cleaned || "unknown";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Email guard Redis call timed out after ${ms}ms`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Atomic check-and-increment script in Redis so rejected requests never consume counters
// and concurrent requests cannot race past the daily Brevo cap or per-email cooldown.
const RESERVE_EMAIL_SLOT_SCRIPT = `
local dailyKey = KEYS[1]
local ipKey = KEYS[2]
local cooldownKey = KEYS[3]
local emailDailyKey = KEYS[4]

local dailyLimit = tonumber(ARGV[1])
local dailyTtl = tonumber(ARGV[2])
local ipLimit = tonumber(ARGV[3])
local ipTtl = tonumber(ARGV[4])
local cooldownSec = tonumber(ARGV[5])
local emailDailyLimit = tonumber(ARGV[6])
local emailDailyTtl = tonumber(ARGV[7])

local currentDaily = tonumber(redis.call("GET", dailyKey) or "0")
if currentDaily >= dailyLimit then
  return { "DENY", "DAILY_LIMIT", 0 }
end

if ipLimit > 0 then
  local currentIp = tonumber(redis.call("GET", ipKey) or "0")
  if currentIp >= ipLimit then
    local ttl = tonumber(redis.call("TTL", ipKey))
    if ttl < 1 then ttl = ipTtl end
    return { "DENY", "IP_LIMIT", ttl }
  end
end

if cooldownSec > 0 then
  local cdTtl = tonumber(redis.call("TTL", cooldownKey))
  if cdTtl > 0 then
    return { "DENY", "EMAIL_COOLDOWN", cdTtl }
  end
end

if emailDailyLimit > 0 then
  local currentEmailDaily = tonumber(redis.call("GET", emailDailyKey) or "0")
  if currentEmailDaily >= emailDailyLimit then
    local ttl = tonumber(redis.call("TTL", emailDailyKey))
    if ttl < 1 then ttl = emailDailyTtl end
    return { "DENY", "EMAIL_DAILY_LIMIT", ttl }
  end
end

local nextDaily = tonumber(redis.call("INCR", dailyKey))
if nextDaily == 1 then
  redis.call("EXPIRE", dailyKey, dailyTtl)
end

if ipLimit > 0 then
  local nextIp = tonumber(redis.call("INCR", ipKey))
  if nextIp == 1 then
    redis.call("EXPIRE", ipKey, ipTtl)
  end
end

if cooldownSec > 0 then
  redis.call("SET", cooldownKey, "1", "EX", cooldownSec)
end

if emailDailyLimit > 0 then
  local nextEmailDaily = tonumber(redis.call("INCR", emailDailyKey))
  if nextEmailDaily == 1 then
    redis.call("EXPIRE", emailDailyKey, emailDailyTtl)
  end
end

return { "ALLOW", tostring(nextDaily), 0 }
`;

interface MemoryCounter {
  value: number;
  expiresAtMs: number;
}

const memoryFallbackStore = new Map<string, MemoryCounter>();
let lastFallbackWarnMs = 0;

function pruneMemoryStore(nowMs: number): void {
  if (memoryFallbackStore.size < MAX_MEMORY_ENTRIES) return;
  for (const [key, entry] of memoryFallbackStore.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      memoryFallbackStore.delete(key);
    }
  }
  if (memoryFallbackStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryFallbackStore.keys().next().value;
    if (oldestKey) memoryFallbackStore.delete(oldestKey);
  }
}

function readMemoryEntry(key: string, nowMs: number): MemoryCounter | null {
  const existing = memoryFallbackStore.get(key);
  if (!existing) return null;
  if (existing.expiresAtMs <= nowMs) {
    memoryFallbackStore.delete(key);
    return null;
  }
  return existing;
}

function incrementMemoryCounter(key: string, ttlSeconds: number, nowMs: number): number {
  const existing = readMemoryEntry(key, nowMs);
  if (existing) {
    existing.value += 1;
    return existing.value;
  }
  pruneMemoryStore(nowMs);
  memoryFallbackStore.set(key, {
    value: 1,
    expiresAtMs: nowMs + ttlSeconds * 1000,
  });
  return 1;
}

function setMemoryFlag(key: string, ttlSeconds: number, nowMs: number): void {
  pruneMemoryStore(nowMs);
  memoryFallbackStore.set(key, {
    value: 1,
    expiresAtMs: nowMs + ttlSeconds * 1000,
  });
}

function reserveInMemory(params: {
  dailyKey: string;
  ipKey: string;
  cooldownKey: string;
  emailDailyKey: string;
  dailyLimit: number;
  ipLimit: number;
  cooldownSec: number;
  emailDailyLimit: number;
}): EmailQuotaDecision {
  const now = new Date();
  const nowMs = now.getTime();

  const dailyEntry = readMemoryEntry(params.dailyKey, nowMs);
  if ((dailyEntry?.value ?? 0) >= params.dailyLimit) {
    return {
      allowed: false,
      reason: "DAILY_LIMIT",
      retryAfterSeconds: secondsUntilUtcMidnight(now),
      backend: "memory",
    };
  }

  if (params.ipLimit > 0) {
    const ipEntry = readMemoryEntry(params.ipKey, nowMs);
    if ((ipEntry?.value ?? 0) >= params.ipLimit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(((ipEntry?.expiresAtMs ?? nowMs) - nowMs) / 1000),
      );
      return {
        allowed: false,
        reason: "IP_LIMIT",
        retryAfterSeconds,
        backend: "memory",
      };
    }
  }

  if (params.cooldownSec > 0) {
    const cdEntry = readMemoryEntry(params.cooldownKey, nowMs);
    if (cdEntry) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((cdEntry.expiresAtMs - nowMs) / 1000),
      );
      return {
        allowed: false,
        reason: "EMAIL_COOLDOWN",
        retryAfterSeconds,
        backend: "memory",
      };
    }
  }

  if (params.emailDailyLimit > 0) {
    const emailDailyEntry = readMemoryEntry(params.emailDailyKey, nowMs);
    if ((emailDailyEntry?.value ?? 0) >= params.emailDailyLimit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(((emailDailyEntry?.expiresAtMs ?? nowMs) - nowMs) / 1000),
      );
      return {
        allowed: false,
        reason: "EMAIL_DAILY_LIMIT",
        retryAfterSeconds,
        backend: "memory",
      };
    }
  }

  const nextDaily = incrementMemoryCounter(
    params.dailyKey,
    DAILY_KEY_TTL_SECONDS,
    nowMs,
  );
  if (params.ipLimit > 0) {
    incrementMemoryCounter(params.ipKey, IP_HOURLY_TTL_SECONDS, nowMs);
  }
  if (params.cooldownSec > 0) {
    setMemoryFlag(params.cooldownKey, params.cooldownSec, nowMs);
  }
  if (params.emailDailyLimit > 0) {
    incrementMemoryCounter(
      params.emailDailyKey,
      EMAIL_DAILY_TTL_SECONDS,
      nowMs,
    );
  }

  return {
    allowed: true,
    dailyCount: nextDaily,
    dailyLimit: params.dailyLimit,
    backend: "memory",
  };
}

export function resetEmailGuardMemoryState(): void {
  memoryFallbackStore.clear();
}

export async function reserveOutboundEmailSlot(opts: {
  kind?: EmailGuardKind;
  email?: string;
  ip?: string;
}): Promise<EmailQuotaDecision> {
  const dailyLimit = getBrevoDailyLimit();
  const hasIp = typeof opts.ip === "string" && opts.ip.trim().length > 0;
  const ipLimit = hasIp ? getIpHourlyLimit() : 0;

  const hasEmailScope = Boolean(opts.kind && opts.email);
  const cooldownSec = hasEmailScope ? getEmailCooldownSeconds() : 0;
  const emailDailyLimit = hasEmailScope ? getPerEmailDailyLimit() : 0;

  const now = new Date();
  const dailyKey = getBrevoDailyRedisKey(now);
  const ipKey = hasIp ? `email:ip:hourly:${sha256Hex(normalizeIp(opts.ip))}` : "email:ip:noop";
  const emailHash = hasEmailScope ? sha256Hex(normalizeEmail(opts.email!)) : "noop";
  const cooldownKey = hasEmailScope
    ? `email:cooldown:${opts.kind}:${emailHash}`
    : "email:cooldown:noop";
  const emailDailyKey = hasEmailScope
    ? `email:daily:${opts.kind}:${emailHash}`
    : "email:daily:noop";

  try {
    const raw = (await withTimeout(
      redis.eval(
        RESERVE_EMAIL_SLOT_SCRIPT,
        4,
        dailyKey,
        ipKey,
        cooldownKey,
        emailDailyKey,
        String(dailyLimit),
        String(DAILY_KEY_TTL_SECONDS),
        String(ipLimit),
        String(IP_HOURLY_TTL_SECONDS),
        String(cooldownSec),
        String(emailDailyLimit),
        String(EMAIL_DAILY_TTL_SECONDS),
      ),
      REDIS_TIMEOUT_MS,
    )) as [string, string, number];

    if (raw[0] === "ALLOW") {
      return {
        allowed: true,
        dailyCount: Number(raw[1]) || 1,
        dailyLimit,
        backend: "redis",
      };
    }

    const reason = raw[1] as EmailGuardDenyReason;
    const retryAfterSeconds =
      reason === "DAILY_LIMIT"
        ? secondsUntilUtcMidnight(now)
        : Math.max(1, Number(raw[2]) || 60);

    return {
      allowed: false,
      reason,
      retryAfterSeconds,
      backend: "redis",
    };
  } catch (err) {
    if (process.env.NODE_ENV !== "test") {
      const nowMs = Date.now();
      if (nowMs - lastFallbackWarnMs > 30_000) {
        lastFallbackWarnMs = nowMs;
        console.warn(
          "[emailGuard] Redis unavailable; using in-memory email quota fallback:",
          err instanceof Error ? err.message : "unknown error",
        );
      }
    }

    return reserveInMemory({
      dailyKey,
      ipKey,
      cooldownKey,
      emailDailyKey,
      dailyLimit,
      ipLimit,
      cooldownSec,
      emailDailyLimit,
    });
  }
}

export async function reserveGlobalBrevoQuota(): Promise<EmailQuotaDecision> {
  return reserveOutboundEmailSlot({});
}

export async function getBrevoDailyUsage(): Promise<{
  count: number;
  limit: number;
  remaining: number;
  date: string;
  backend: "redis" | "memory";
}> {
  const now = new Date();
  const date = getUtcDateKey(now);
  const key = getBrevoDailyRedisKey(now);
  const limit = getBrevoDailyLimit();

  try {
    const raw = await withTimeout(redis.get(key), REDIS_TIMEOUT_MS);
    const count = raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
    return {
      count,
      limit,
      remaining: Math.max(0, limit - count),
      date,
      backend: "redis",
    };
  } catch {
    const entry = readMemoryEntry(key, Date.now());
    const count = entry?.value ?? 0;
    return {
      count,
      limit,
      remaining: Math.max(0, limit - count),
      date,
      backend: "memory",
    };
  }
}

export function getQuotaErrorMessage(reason: EmailGuardDenyReason, kind?: EmailGuardKind): string {
  switch (reason) {
    case "DAILY_LIMIT":
      return kind === "reset"
        ? "Password reset email limit reached for today. Please try again later or contact your department admin."
        : "Verification email limit reached for today. Please try again later or contact your department admin.";
    case "IP_LIMIT":
      return "Too many email requests from your network. Please wait before trying again.";
    case "EMAIL_COOLDOWN":
      return "Please wait before requesting another email.";
    case "EMAIL_DAILY_LIMIT":
      return "Daily email limit reached for this address. Please try again tomorrow.";
  }
}
