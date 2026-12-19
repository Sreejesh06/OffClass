import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import { generateAccessToken } from "../lib/auth.js";
import {
  EmailGuardError,
  STRICT_SECE_EMAIL_ERROR,
  getBrevoDailyRedisKey,
  getBrevoDailyUsage,
  resetEmailGuardMemoryState,
  validateSeceEmail,
} from "../lib/emailGuard.js";
import { sendEmail } from "../lib/mailer.js";
import {
  getSystemConfig,
  invalidateSystemConfigCache,
  isEmailDomainAllowed,
} from "../lib/systemConfig.js";

const VALID_PASSWORD = "StrongPassword@2026!";

const ENV_KEYS = [
  "BREVO_DAILY_LIMIT",
  "EMAIL_COOLDOWN_SECONDS",
  "EMAIL_PER_ADDRESS_DAILY_LIMIT",
  "EMAIL_IP_HOURLY_LIMIT",
  "ALLOWED_EMAIL_DOMAIN",
] as const;

const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  resetEmailGuardMemoryState();
  invalidateSystemConfigCache();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
  resetEmailGuardMemoryState();
  invalidateSystemConfigCache();
  vi.restoreAllMocks();
});

async function createUserDirect(opts: {
  email: string;
  role?: "STUDENT" | "TEACHER" | "IAM";
  rollNo?: string | null;
  emailVerified?: Date | null;
  password?: string;
}) {
  const passwordHash = await bcrypt.hash(opts.password ?? VALID_PASSWORD, 4);
  return prisma.user.create({
    data: {
      email: opts.email,
      name: opts.email.split("@")[0] || "User",
      passwordHash,
      house: "BLUE",
      role: opts.role ?? "STUDENT",
      rollNo: opts.rollNo ?? null,
      emailVerified: opts.emailVerified === undefined ? null : opts.emailVerified,
    },
  });
}

describe("Strict @sece.ac.in Email Validation & Normalization", () => {
  it("accepts valid @sece.ac.in emails and normalizes case and whitespace", () => {
    const res = validateSeceEmail("  Sreejesh.S2024CSECS@SECE.AC.IN  ");
    expect(res).toEqual({
      ok: true,
      email: "sreejesh.s2024csecs@sece.ac.in",
    });

    expect(validateSeceEmail("faculty_01-dept@sece.ac.in").ok).toBe(true);
  });

  it("rejects personal email domains, spoofed lookalikes, subdomains, plus aliases, and CRLF", () => {
    const blockedPersonal = [
      "student@gmail.com",
      "teacher@yahoo.com",
      "prof@outlook.com",
      "user@hotmail.com",
      "admin@live.com",
      "person@icloud.com",
      "sec@proton.me",
      "sec@protonmail.com",
      "x@evilsece.ac.in",
      "x@sub.sece.ac.in",
      "x@sece.ac.in.evil.com",
      "x@sece.ac.in.",
    ];

    for (const email of blockedPersonal) {
      const check = validateSeceEmail(email);
      expect(check.ok, `Expected ${email} to be rejected`).toBe(false);
      if (!check.ok) {
        expect(check.error).toBe(STRICT_SECE_EMAIL_ERROR);
      }
    }

    const plusAlias = validateSeceEmail("student+spam1@sece.ac.in");
    expect(plusAlias.ok).toBe(false);

    const headerInjection = validateSeceEmail("student@sece.ac.in\r\nBcc:evil@gmail.com");
    expect(headerInjection.ok).toBe(false);

    const multiAt = validateSeceEmail("a@b@sece.ac.in");
    expect(multiAt.ok).toBe(false);
  });
});

describe("Auth Endpoints: Strict @sece.ac.in Enforcement & Zero Quota Waste", () => {
  it("blocks personal emails on signup, resend-verification, forgot-password, and email login without consuming Brevo quota", async () => {
    const personalAddresses = [
      "student@gmail.com",
      "teacher@yahoo.com",
      "hod@outlook.com",
      "spoof@evilsece.ac.in",
      "spoof@sece.ac.in.evil.com",
    ];

    for (const email of personalAddresses) {
      const signupRes = await request(app)
        .post("/api/auth/signup")
        .set("X-Forwarded-For", "198.51.100.10")
        .send({ name: "Test User", email, password: VALID_PASSWORD });
      expect(signupRes.status).toBe(400);
      expect(signupRes.body.error).toBe(STRICT_SECE_EMAIL_ERROR);

      const resendRes = await request(app)
        .post("/api/auth/resend-verification")
        .set("X-Forwarded-For", "198.51.100.10")
        .send({ email });
      expect(resendRes.status).toBe(400);
      expect(resendRes.body.error).toBe(STRICT_SECE_EMAIL_ERROR);

      const forgotRes = await request(app)
        .post("/api/auth/forgot-password")
        .set("X-Forwarded-For", "198.51.100.10")
        .send({ email });
      expect(forgotRes.status).toBe(400);
      expect(forgotRes.body.error).toBe(STRICT_SECE_EMAIL_ERROR);

      const loginRes = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.10")
        .send({ email, password: VALID_PASSWORD });
      expect(loginRes.status).toBe(400);
      expect(loginRes.body.error).toBe(STRICT_SECE_EMAIL_ERROR);
    }

    expect(await prisma.user.count()).toBe(0);
    const usage = await getBrevoDailyUsage();
    expect(usage.count).toBe(0);
  });

  it("allows legitimate @sece.ac.in signup and Roll Number login cleanly", async () => {
    const signupRes = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.11")
      .send({
        name: "Ananya R",
        email: "Ananya.R2024@SECE.AC.IN",
        password: VALID_PASSWORD,
      });
    expect(signupRes.status).toBe(201);

    // Exactly 1 Brevo slot consumed (no double counting)
    expect((await getBrevoDailyUsage()).count).toBe(1);

    // Duplicate signup does not burn an extra Brevo slot
    const dupRes = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.11")
      .send({
        name: "Ananya Dup",
        email: "ananya.r2024@sece.ac.in",
        password: VALID_PASSWORD,
      });
    expect(dupRes.status).toBe(400);
    expect((await getBrevoDailyUsage()).count).toBe(1);

    // Roll number login works without an '@' sign
    await prisma.user.update({
      where: { email: "ananya.r2024@sece.ac.in" },
      data: { rollNo: "24SY042" },
    });
    const rollLogin = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.11")
      .send({ username: "24SY042", password: VALID_PASSWORD });
    expect(rollLogin.status).toBe(200);
  });
});

describe("IAM & SystemConfig: Enforce @sece.ac.in for Students, Teachers, and Config", () => {
  it("blocks IAM provisioning of students or teachers with personal emails while allowing @sece.ac.in", async () => {
    const iam = await createUserDirect({ email: "iam.root@sece.ac.in", role: "IAM" });
    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;

    const badTeacher = await request(app)
      .post("/api/iam/users")
      .set("Cookie", iamCookie)
      .send({
        name: "Prof Personal",
        email: "prof.personal@gmail.com",
        house: "BLUE",
        role: "TEACHER",
        password: VALID_PASSWORD,
      });
    expect(badTeacher.status).toBe(400);
    expect(badTeacher.body.error).toBe(STRICT_SECE_EMAIL_ERROR);

    const badStudent = await request(app)
      .post("/api/iam/users")
      .set("Cookie", iamCookie)
      .send({
        name: "Student Personal",
        email: "student.personal@outlook.com",
        house: "RED",
        role: "STUDENT",
        password: VALID_PASSWORD,
      });
    expect(badStudent.status).toBe(400);
    expect(badStudent.body.error).toBe(STRICT_SECE_EMAIL_ERROR);

    const goodTeacher = await request(app)
      .post("/api/iam/users")
      .set("Cookie", iamCookie)
      .send({
        name: "Dr. Kavitha",
        email: "kavitha.hod@sece.ac.in",
        house: "PURPLE",
        role: "TEACHER",
        password: VALID_PASSWORD,
      });
    expect(goodTeacher.status).toBe(201);
    expect(goodTeacher.body.user.email).toBe("kavitha.hod@sece.ac.in");
  });

  it("locks systemConfig.allowedEmailDomains to @sece.ac.in even against admin config updates or legacy DB rows", async () => {
    const iam = await createUserDirect({ email: "iam.cfg@sece.ac.in", role: "IAM" });
    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;

    for (const badDomain of ["@gmail.com", "@yahoo.com", "@outlook.com", "@hotmail.com", "@icloud.com", "@proton.me", "@othercollege.edu"]) {
      const res = await request(app)
        .put("/api/iam/config")
        .set("Cookie", iamCookie)
        .send({ allowedEmailDomains: ["@sece.ac.in", badDomain] });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(STRICT_SECE_EMAIL_ERROR);
    }

    // Even if an old DB row or env var contains personal domains, getSystemConfig locks to @sece.ac.in
    process.env.ALLOWED_EMAIL_DOMAIN = "@gmail.com,@sece.ac.in";
    await prisma.systemConfig.upsert({
      where: { id: "singleton" },
      create: {
        id: "singleton",
        allowedEmailDomains: ["@gmail.com", "@sece.ac.in"],
      },
      update: {
        allowedEmailDomains: ["@gmail.com", "@sece.ac.in"],
      },
    });
    invalidateSystemConfigCache();

    const live = await getSystemConfig();
    expect(live.allowedEmailDomains).toEqual(["@sece.ac.in"]);
    expect(isEmailDomainAllowed("someone@gmail.com", [])).toBe(false);
    expect(isEmailDomainAllowed("someone@sece.ac.in", [])).toBe(true);
  });
});

describe("Brevo Anti-Abuse: Cooldowns, Verified Guard, Anti-Enumeration, IP Cap, and Daily Circuit Breaker", () => {
  it("enforces resend-verification cooldown (429 + retryAfterSeconds), 24h cap, and skips already-verified or unknown accounts", async () => {
    const verified = await createUserDirect({
      email: "verified.student@sece.ac.in",
      emailVerified: new Date(),
    });
    const unverified = await createUserDirect({
      email: "unverified.student@sece.ac.in",
      emailVerified: null,
    });

    // Unknown @sece.ac.in address: generic 200, zero Brevo usage
    const ghostRes = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email: "ghost@sece.ac.in" });
    expect(ghostRes.status).toBe(200);
    expect((await getBrevoDailyUsage()).count).toBe(0);

    // Already verified user: 400, zero Brevo usage
    const verifiedRes = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email: verified.email });
    expect(verifiedRes.status).toBe(400);
    expect((await getBrevoDailyUsage()).count).toBe(0);

    // 1st resend for unverified user succeeds
    const first = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email: unverified.email });
    expect(first.status).toBe(200);
    expect((await getBrevoDailyUsage()).count).toBe(1);

    // Immediate 2nd resend is blocked by 120s cooldown with 429 + retryAfterSeconds
    const second = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email: unverified.email });
    expect(second.status).toBe(429);
    expect(second.body.code).toBe("EMAIL_COOLDOWN");
    expect(second.body.retryAfterSeconds).toBeGreaterThan(0);
    expect(Number(second.headers["retry-after"])).toBeGreaterThan(0);
    expect((await getBrevoDailyUsage()).count).toBe(1);

    // Simulate cooldown expiry twice more to reach 3/24h per-address cap
    for (let attempt = 2; attempt <= 3; attempt++) {
      const cdKeys = await redis.keys("email:cooldown:verify:*");
      if (cdKeys.length) await redis.del(...cdKeys);
      const res = await request(app)
        .post("/api/auth/resend-verification")
        .set("X-Forwarded-For", "198.51.100.20")
        .send({ email: unverified.email });
      expect(res.status).toBe(200);
    }
    expect((await getBrevoDailyUsage()).count).toBe(3);

    // Clear cooldown again: 4th attempt in 24h must be blocked by EMAIL_DAILY_LIMIT
    const cdKeysAfter3 = await redis.keys("email:cooldown:verify:*");
    if (cdKeysAfter3.length) await redis.del(...cdKeysAfter3);
    const fourth = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ email: unverified.email });
    expect(fourth.status).toBe(429);
    expect(fourth.body.code).toBe("EMAIL_DAILY_LIMIT");
    expect((await getBrevoDailyUsage()).count).toBe(3);
  });

  it("prevents forgot-password Brevo spam bursts silently (generic 200 on cooldown, zero extra sends or token churn)", async () => {
    const teacher = await createUserDirect({
      email: "teacher.reset@sece.ac.in",
      role: "TEACHER",
      emailVerified: new Date(),
    });

    // Nonexistent @sece.ac.in: generic 200, zero Brevo usage
    const missingRes = await request(app)
      .post("/api/auth/forgot-password")
      .set("X-Forwarded-For", "198.51.100.30")
      .send({ email: "doesnotexist@sece.ac.in" });
    expect(missingRes.status).toBe(200);
    expect((await getBrevoDailyUsage()).count).toBe(0);

    // 1st valid forgot-password sends 1 email and stores reset token
    const first = await request(app)
      .post("/api/auth/forgot-password")
      .set("X-Forwarded-For", "198.51.100.30")
      .send({ email: teacher.email });
    expect(first.status).toBe(200);
    expect((await getBrevoDailyUsage()).count).toBe(1);

    const tokenAfterFirst = await prisma.passwordResetToken.findFirst({
      where: { email: teacher.email },
    });
    expect(tokenAfterFirst).not.toBeNull();

    // Repeated spam clicks return generic 200 (no enumeration) without burning Brevo quota or rotating token
    for (let i = 0; i < 4; i++) {
      const burst = await request(app)
        .post("/api/auth/forgot-password")
        .set("X-Forwarded-For", "198.51.100.30")
        .send({ email: teacher.email });
      expect(burst.status).toBe(200);
    }

    expect((await getBrevoDailyUsage()).count).toBe(1);
    const tokenAfterBurst = await prisma.passwordResetToken.findFirst({
      where: { email: teacher.email },
    });
    expect(tokenAfterBurst?.token).toBe(tokenAfterFirst?.token);
  });

  it("enforces per-IP hourly cap (max 5 emails/hour) and stops unverified signup flooding", async () => {
    const floodIp = "198.51.100.40";

    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post("/api/auth/signup")
        .set("X-Forwarded-For", floodIp)
        .send({
          name: `Student ${i}`,
          email: `flood${i}@sece.ac.in`,
          password: VALID_PASSWORD,
        });
      expect(res.status).toBe(201);
    }

    expect((await getBrevoDailyUsage()).count).toBe(5);
    expect(await prisma.user.count()).toBe(5);

    // 6th signup from same IP is rejected with 429 before DB insert or Brevo send
    const sixth = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", floodIp)
      .send({
        name: "Student 6",
        email: "flood6@sece.ac.in",
        password: VALID_PASSWORD,
      });
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe("IP_LIMIT");
    expect((await getBrevoDailyUsage()).count).toBe(5);
    expect(await prisma.user.count()).toBe(5);
  });

  it("trips the global daily Brevo circuit breaker cleanly before exhausting the free tier", async () => {
    process.env.BREVO_DAILY_LIMIT = "2";

    const s1 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.51")
      .send({ name: "Cap One", email: "cap1@sece.ac.in", password: VALID_PASSWORD });
    expect(s1.status).toBe(201);

    const s2 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.52")
      .send({ name: "Cap Two", email: "cap2@sece.ac.in", password: VALID_PASSWORD });
    expect(s2.status).toBe(201);

    const dailyKey = getBrevoDailyRedisKey();
    expect(await redis.get(dailyKey)).toBe("2");
    const ttl = await redis.ttl(dailyKey);
    expect(ttl).toBeGreaterThan(24 * 60 * 60); // 48h TTL

    // 3rd email from a brand new IP is halted cleanly by global daily circuit breaker
    const s3 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.53")
      .send({ name: "Cap Three", email: "cap3@sece.ac.in", password: VALID_PASSWORD });
    expect(s3.status).toBe(429);
    expect(s3.body.code).toBe("DAILY_LIMIT");
    expect(await prisma.user.findUnique({ where: { email: "cap3@sece.ac.in" } })).toBeNull();

    // Direct sendEmail() call is also stopped by the daily circuit breaker
    await expect(
      sendEmail({
        to: "cap1@sece.ac.in",
        subject: "Direct test",
        html: "<p>Test</p>",
      }),
    ).rejects.toThrow(EmailGuardError);
  });

  it("falls back to in-memory quota enforcement when Redis is unavailable", async () => {
    process.env.BREVO_DAILY_LIMIT = "2";
    vi.spyOn(redis, "eval").mockRejectedValue(new Error("ECONNREFUSED redis down"));
    vi.spyOn(redis, "get").mockRejectedValue(new Error("ECONNREFUSED redis down"));

    const r1 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.61")
      .send({ name: "Mem One", email: "mem1@sece.ac.in", password: VALID_PASSWORD });
    expect(r1.status).toBe(201);

    // Cooldown enforced in-memory immediately after signup
    const resendMem = await request(app)
      .post("/api/auth/resend-verification")
      .set("X-Forwarded-For", "198.51.100.61")
      .send({ email: "mem1@sece.ac.in" });
    expect(resendMem.status).toBe(429);
    expect(resendMem.body.code).toBe("EMAIL_COOLDOWN");

    const r2 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.62")
      .send({ name: "Mem Two", email: "mem2@sece.ac.in", password: VALID_PASSWORD });
    expect(r2.status).toBe(201);

    // 3rd email blocked by in-memory daily circuit breaker even while Redis is down
    const r3 = await request(app)
      .post("/api/auth/signup")
      .set("X-Forwarded-For", "198.51.100.63")
      .send({ name: "Mem Three", email: "mem3@sece.ac.in", password: VALID_PASSWORD });
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe("DAILY_LIMIT");
  });

  it("enforces defense-in-depth in sendEmail() and rate-limits /verify-email token brute-force", async () => {
    // Direct sendEmail() refuses personal email addresses
    await expect(
      sendEmail({
        to: "external@gmail.com",
        subject: "Bypass Attempt",
        html: "<p>Nope</p>",
      }),
    ).rejects.toThrow(STRICT_SECE_EMAIL_ERROR);
    expect((await getBrevoDailyUsage()).count).toBe(0);

    // /verify-email is protected against token brute-force
    let lastStatus = 0;
    for (let i = 0; i < 16; i++) {
      const res = await request(app)
        .post("/api/auth/verify-email")
        .set("X-Forwarded-For", "198.51.100.77")
        .send({ token: "fixed-probe-token" });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});
