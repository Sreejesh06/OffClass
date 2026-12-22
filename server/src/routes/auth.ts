import { Router, type Router as IRouter, type Request, type Response } from "express";
import bcrypt from "bcrypt";
import { generateSecret, generateURI, verify } from "otplib";
import qrcode from "qrcode";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../lib/db.js";
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
} from "../lib/auth.js";
import { SignupPayloadSchema, LoginPayloadSchema, PasswordSchema } from "shared";
import { requireAuth } from "../middlewares/requireAuth.js";
import { sendEmail } from "../lib/mailer.js";
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
} from "../lib/emailTemplates.js";
import { logAction } from "../lib/audit.js";
import { invalidateIamUserCache } from "../lib/iam.js";
import { getSystemConfig } from "../lib/systemConfig.js";
import {
  getEmailCooldownSeconds,
  getQuotaErrorMessage,
  reserveOutboundEmailSlot,
  validateSeceEmail,
} from "../lib/emailGuard.js";
import { z } from "zod";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RedisRateLimitStore } from "../lib/rateLimitStore.js";
import type { House } from "@prisma/client";

const router: IRouter = Router();

const ALL_HOUSES: readonly House[] = ["RED", "BLUE", "GREEN", "PURPLE"];

// Precomputed dummy hash to equalize bcrypt latency when login identifier does not exist.
const DUMMY_BCRYPT_HASH = bcrypt.hashSync("cryptid-timing-placeholder-key", 10);

async function recordFailedLoginAttempt(
  userId: string,
  reason: string
): Promise<{
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  isLocked: boolean;
}> {
  const rows = await prisma.$queryRaw<
    Array<{ failedLoginAttempts: number; lockedUntil: Date | null }>
  >`
    UPDATE "User" SET "failedLoginAttempts" = CASE WHEN "lockedUntil" IS NOT NULL AND "lockedUntil" <= NOW() THEN 1 ELSE "failedLoginAttempts" + 1 END, "lockedUntil" = CASE WHEN (CASE WHEN "lockedUntil" IS NOT NULL AND "lockedUntil" <= NOW() THEN 1 ELSE "failedLoginAttempts" + 1 END) >= 5 THEN NOW() + INTERVAL '15 minutes' ELSE "lockedUntil" END WHERE id = ${userId} RETURNING "failedLoginAttempts", "lockedUntil"
  `;
  const updated = rows[0] ?? { failedLoginAttempts: 1, lockedUntil: null };
  const isLocked = Boolean(
    updated.lockedUntil && updated.lockedUntil > new Date()
  );

  if (updated.failedLoginAttempts === 5 && isLocked) {
    await logAction(userId, "ACCOUNT_LOCKED", "USER", userId, {
      attempts: updated.failedLoginAttempts,
      lockoutDurationMinutes: 15,
    });
  }

  await logAction(userId, "LOGIN_FAILED", "USER", userId, {
    reason,
    failedAttempts: updated.failedLoginAttempts,
  });

  return {
    failedLoginAttempts: updated.failedLoginAttempts,
    lockedUntil: updated.lockedUntil,
    isLocked,
  };
}

function getFrontendBaseUrl(): string {
  const raw =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";
  return (raw.split(",")[0] || "http://localhost:5173").trim().replace(/\/+$/, "");
}

function extractAuthAccountKey(req: Request): string {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawIdentifier =
    typeof body.email === "string" && body.email.trim()
      ? body.email
      : typeof body.username === "string" && body.username.trim()
        ? body.username
        : null;
  if (rawIdentifier) {
    return rawIdentifier.trim().toLowerCase().slice(0, 160);
  }
  const rawToken =
    typeof body.tempToken === "string" && body.tempToken.trim()
      ? body.tempToken
      : typeof body.token === "string" && body.token.trim()
        ? body.token
        : null;
  if (rawToken) {
    return `tok:${hashToken(rawToken.trim()).slice(0, 16)}`;
  }
  return "anon";
}

// High-ceiling per-IP shield (in-memory to avoid extra Redis commands or doubled Redis
// timeouts) so 500 students sharing one college Wi-Fi NAT IP can sign up or log in
// simultaneously while flooding thousands of random emails from one IP is still blocked.
const authCampusIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  keyGenerator: (req) => ipKeyGenerator(req.ip || "unknown"),
  message: {
    error: "Too many authentication requests from this network, please try again shortly.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict brute-force limiter scoped by (IP + account) so one student's typos or a shared
// campus Wi-Fi NAT IP never lock out other students.
const authLimiter = rateLimit({
  store: new RedisRateLimitStore({ prefix: "auth" }),
  // A Redis outage should skip limiting, not lock everyone out of login.
  passOnStoreError: true,
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip || "unknown")}:${extractAuthAccountKey(req)}`,
  message: {
    error: "Too many attempts for this account from your network, please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const authGuards = [authCampusIpLimiter, authLimiter];

router.post("/signup", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawBody = req.body && typeof req.body === "object" ? req.body : {};
    const normalizedInput =
      typeof rawBody.email === "string"
        ? { ...rawBody, email: rawBody.email.trim().toLowerCase() }
        : rawBody;

    const payload = SignupPayloadSchema.parse(normalizedInput);
    const cleanName = payload.name.trim();

    const systemConfig = await getSystemConfig();
    if (systemConfig.maintenanceMode) {
      res.status(503).json({
        error:
          systemConfig.maintenanceMessage ||
          "Cryptid is temporarily in maintenance mode. New signups are paused.",
      });
      return;
    }
    if (!systemConfig.openSignupEnabled) {
      res.status(403).json({
        error:
          "Self-registration is currently closed by the department IAM administrator.",
      });
      return;
    }

    const emailCheck = validateSeceEmail(payload.email);
    if (!emailCheck.ok) {
      res.status(400).json({ error: emailCheck.error });
      return;
    }
    const normalizedEmail = emailCheck.email;

    const existingBeforeQuota = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: "insensitive" } },
      select: { id: true },
    });
    if (existingBeforeQuota) {
      res.status(400).json({ error: "Email already in use" });
      return;
    }

    const quota = await reserveOutboundEmailSlot({
      kind: "verify",
      email: normalizedEmail,
      ip: req.ip,
    });
    if (!quota.allowed) {
      res.setHeader("Retry-After", String(quota.retryAfterSeconds));
      res.status(429).json({
        error: getQuotaErrorMessage(quota.reason, "verify"),
        code: quota.reason,
        retryAfterSeconds: quota.retryAfterSeconds,
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: "insensitive" } },
      });

      if (existingUser) {
        throw new Error("Email already in use");
      }

      // Balanced house assignment: place new students into the least-populated house(s)
      const houseCounts = await tx.user.groupBy({
        by: ["house"],
        where: { role: "STUDENT" },
        _count: { _all: true },
      });
      const countMap: Record<House, number> = {
        RED: 0,
        BLUE: 0,
        GREEN: 0,
        PURPLE: 0,
      };
      for (const row of houseCounts) {
        countMap[row.house] = row._count._all;
      }
      const minCount = Math.min(...ALL_HOUSES.map((h) => countMap[h]));
      const candidateHouses = ALL_HOUSES.filter((h) => countMap[h] === minCount);
      const assignedHouse =
        candidateHouses[crypto.randomInt(0, candidateHouses.length)]!;

      const passwordHash = await bcrypt.hash(payload.password, 10);

      const newUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: cleanName,
          passwordHash,
          house: assignedHouse,
          role: "STUDENT",
        },
      });

      const token = crypto.randomBytes(32).toString("hex");
      const hashedToken = hashToken(token);
      await tx.verificationToken.create({
        data: {
          email: newUser.email,
          token: hashedToken,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        },
      });

      return { user: newUser, token };
    });

    const portalUrl = getFrontendBaseUrl();
    const verificationUrl = `${portalUrl}/verify-email?token=${result.token}`;
    const verificationMail = buildVerificationEmail({
      name: result.user.name,
      email: result.user.email,
      house: result.user.house,
      verificationUrl,
      portalUrl,
      expiresIn: "24 hours",
      isResend: false,
    });
    try {
      await sendEmail({
        to: result.user.email,
        subject: verificationMail.subject,
        html: verificationMail.html,
        text: verificationMail.text,
        guardContext: { preAuthorized: true },
      });
    } catch (mailErr) {
      console.warn(
        "Warning: Verification email delivery failed after account creation:",
        mailErr instanceof Error ? mailErr.message : "unknown error"
      );
    }

    res.status(201).json({
      message: "User created. Please check your email to verify your account.",
      userId: result.user.id,
    });
  } catch (error: any) {
    if (error.name === "ZodError" || error.issues) {
      const msg =
        error.issues?.[0]?.message ||
        error.errors?.[0]?.message ||
        "Invalid input";
      res.status(400).json({ error: msg });
      return;
    }
    if (error?.code === "P2002") {
      res.status(400).json({ error: "Email already in use" });
      return;
    }
    res.status(400).json({ error: error.message || "Registration failed" });
  }
});

router.post("/login", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const payload = LoginPayloadSchema.parse(req.body);
    const rawIdentifier = (payload.username || payload.email || "").trim();

    if (rawIdentifier.includes("@")) {
      const emailCheck = validateSeceEmail(rawIdentifier);
      if (!emailCheck.ok) {
        res.status(400).json({ error: emailCheck.error });
        return;
      }
    }

    // Look up user by roll number (case-insensitive) or email (case-insensitive)
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { rollNo: { equals: rawIdentifier, mode: "insensitive" } },
          { email: { equals: rawIdentifier.toLowerCase(), mode: "insensitive" } },
        ],
      },
    });

    if (!user) {
      await bcrypt.compare(payload.password, DUMMY_BCRYPT_HASH);
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    // Check if account is temporarily locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMinutes = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / (60 * 1000)
      );
      res.status(423).json({
        error: `Account temporarily locked due to consecutive failed attempts. Please try again in ${remainingMinutes} minute${remainingMinutes > 1 ? "s" : ""}.`,
      });
      return;
    }

    const systemConfig = await getSystemConfig();
    if (systemConfig.maintenanceMode && user.role !== "IAM") {
      res.status(503).json({
        error:
          systemConfig.maintenanceMessage ||
          "Cryptid is temporarily in maintenance mode. Please check back shortly.",
      });
      return;
    }

    if (systemConfig.requireEmailVerification && !user.emailVerified) {
      res
        .status(403)
        .json({ error: "Please verify your email address before logging in." });
      return;
    }

    const isValid = await bcrypt.compare(payload.password, user.passwordHash);
    if (!isValid) {
      // Exempt 2FA-protected IAM accounts from password-stage lockout DoS.
      if (user.role === "IAM" && user.isTotpEnabled) {
        await logAction(user.id, "LOGIN_FAILED", "USER", user.id, {
          reason: "INVALID_CREDENTIALS",
        });
        res.status(401).json({ error: "Invalid credentials" });
        return;
      }

      const failure = await recordFailedLoginAttempt(
        user.id,
        "INVALID_CREDENTIALS"
      );

      if (failure.isLocked) {
        res.status(423).json({
          error:
            "Account locked for 15 minutes due to 5 consecutive failed login attempts.",
        });
        return;
      }

      const attemptsLeft = Math.max(1, 5 - failure.failedLoginAttempts);
      res.status(401).json({
        error: `Invalid credentials. ${attemptsLeft} attempt${attemptsLeft > 1 ? "s" : ""} remaining before temporary lockout.`,
      });
      return;
    }

    // Require TOTP for elevated roles
    if (user.role !== "STUDENT" && user.isTotpEnabled) {
      const tempToken = jwt.sign(
        {
          userId: user.id,
          role: user.role,
          tokenVersion: user.tokenVersion,
          requireTotp: true,
        },
        process.env.JWT_SECRET!,
        { expiresIn: "5m" }
      );
      res.json({ requireTotp: true, tempToken });
      return;
    }

    const accessToken = generateAccessToken(
      user.id,
      user.role,
      user.tokenVersion
    );
    const refreshToken = generateRefreshToken();

    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          hashedToken: hashToken(refreshToken),
          familyId: crypto.randomUUID(),
          userId: user.id,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
    ]);

    await logAction(user.id, "LOGIN_SUCCESS", "USER", user.id);

    setAuthCookies(res, accessToken, refreshToken);
    res.json({ message: "Logged in successfully" });
  } catch (error: any) {
    if (error.name === "ZodError" || error.issues) {
      const msg =
        error.issues?.[0]?.message ||
        error.errors?.[0]?.message ||
        "Invalid input";
      res.status(400).json({ error: msg });
      return;
    }
    console.error("Login unexpected error:", error);
    res
      .status(500)
      .json({ error: "Internal server error. Please try again later." });
  }
});

router.post("/refresh", async (req, res): Promise<void> => {
  const token = req.cookies.refresh_token;

  if (!token || typeof token !== "string") {
    res.status(401).json({ error: "No refresh token provided" });
    return;
  }

  const hashedToken = hashToken(token);

  try {
    const storedToken = await prisma.refreshToken.findUnique({
      where: { hashedToken },
      include: { user: true },
    });

    if (!storedToken) {
      clearAuthCookies(res);
      res.status(401).json({ error: "Invalid token" });
      return;
    }

    // Reuse detection: if token was already revoked, burn the entire token family
    if (storedToken.isRevoked) {
      await prisma.refreshToken.updateMany({
        where: { familyId: storedToken.familyId },
        data: { isRevoked: true },
      });
      clearAuthCookies(res);
      res
        .status(401)
        .json({ error: "Token compromise detected. Please login again." });
      return;
    }

    if (new Date() > storedToken.expiresAt) {
      clearAuthCookies(res);
      res.status(401).json({ error: "Token expired" });
      return;
    }

    if (storedToken.user.lockedUntil && storedToken.user.lockedUntil > new Date()) {
      clearAuthCookies(res);
      res.status(403).json({ error: "Account is currently locked." });
      return;
    }

    const newAccessToken = generateAccessToken(
      storedToken.userId,
      storedToken.user.role,
      storedToken.user.tokenVersion
    );
    const newRefreshToken = generateRefreshToken();

    // Atomically revoke current token (guarding against concurrent replay) and mint rotated replacement
    const rotated = await prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: storedToken.id, isRevoked: false },
        data: { isRevoked: true },
      });
      if (revoked.count === 0) {
        await tx.refreshToken.updateMany({
          where: { familyId: storedToken.familyId },
          data: { isRevoked: true },
        });
        return false;
      }

      await tx.refreshToken.create({
        data: {
          hashedToken: hashToken(newRefreshToken),
          familyId: storedToken.familyId,
          userId: storedToken.userId,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      return true;
    });

    if (!rotated) {
      clearAuthCookies(res);
      res
        .status(401)
        .json({ error: "Token compromise detected. Please login again." });
      return;
    }

    setAuthCookies(res, newAccessToken, newRefreshToken);
    res.json({ message: "Tokens refreshed" });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/logout", requireAuth, async (req, res): Promise<void> => {
  const token = req.cookies.refresh_token;

  if (token && typeof token === "string") {
    const hashedToken = hashToken(token);
    await prisma.refreshToken.updateMany({
      where: { hashedToken },
      data: { isRevoked: true },
    });
  }

  clearAuthCookies(res);
  res.json({ message: "Logged out" });
});

router.get("/me", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        house: true,
        points: true,
        isTotpEnabled: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      ...user,
      permissions: req.user!.permissions,
    });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login/totp", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const { tempToken, code } = req.body ?? {};
    if (typeof tempToken !== "string" || typeof code !== "string") {
      res.status(400).json({ error: "tempToken and 6-digit code are required" });
      return;
    }

    const payload = jwt.verify(tempToken, process.env.JWT_SECRET!) as any;

    if (!payload?.requireTotp) {
      res.status(400).json({ error: "Invalid token type" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user || !user.totpSecret) {
      res.status(400).json({ error: "2FA not set up" });
      return;
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      res.status(423).json({
        error: "Account temporarily locked due to consecutive failed attempts.",
      });
      return;
    }

    if (
      payload.tokenVersion !== undefined &&
      payload.tokenVersion !== user.tokenVersion
    ) {
      res.status(401).json({ error: "Session revoked. Please sign in again." });
      return;
    }

    const isValid = await verify({ token: code.trim(), secret: user.totpSecret });
    if (!isValid) {
      const failure = await recordFailedLoginAttempt(user.id, "INVALID_TOTP");
      if (failure.isLocked) {
        res.status(423).json({
          error:
            "Account locked for 15 minutes due to 5 consecutive failed attempts.",
        });
        return;
      }
      res.status(401).json({ error: "Invalid 2FA code" });
      return;
    }

    const accessToken = generateAccessToken(
      user.id,
      user.role,
      user.tokenVersion
    );
    const refreshToken = generateRefreshToken();
    const hashedToken = hashToken(refreshToken);
    const familyId = crypto.randomUUID();

    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          hashedToken,
          userId: user.id,
          familyId,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
    ]);

    await logAction(user.id, "LOGIN_SUCCESS_2FA", "USER", user.id);

    setAuthCookies(res, accessToken, refreshToken);
    res.json({ message: "Login successful via 2FA" });
  } catch {
    res.status(401).json({ error: "Invalid or expired temporary token" });
  }
});

router.post("/2fa/setup", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user || user.role === "STUDENT") {
      res.status(403).json({ error: "Only admins/teachers can set up 2FA" });
      return;
    }

    if (user.isTotpEnabled) {
      res.status(400).json({ error: "2FA is already fully enabled" });
      return;
    }

    const secret = generateSecret();
    const otpauth = generateURI({ label: user.email, issuer: "Cryptid", secret });

    await prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: secret },
    });

    const qrCodeUrl = await qrcode.toDataURL(otpauth);
    res.json({ secret, qrCodeUrl });
  } catch {
    res.status(500).json({ error: "Failed to generate 2FA setup" });
  }
});

router.post("/2fa/verify-setup", ...authGuards, requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { code } = req.body ?? {};
    if (typeof code !== "string" || !code.trim()) {
      res.status(400).json({ error: "Verification code is required" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });

    if (!user || !user.totpSecret) {
      res.status(400).json({ error: "2FA setup not initiated" });
      return;
    }

    const isValid = await verify({ token: code.trim(), secret: user.totpSecret });
    if (!isValid) {
      res.status(400).json({ error: "Invalid code" });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isTotpEnabled: true },
    });

    await logAction(user.id, "TOTP_2FA_ENABLED", "USER", user.id);

    res.json({ message: "2FA successfully enabled!" });
  } catch {
    res.status(500).json({ error: "Failed to verify 2FA" });
  }
});

router.post("/resend-verification", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const emailCheck = validateSeceEmail(req.body?.email);
    if (!emailCheck.ok) {
      res.status(400).json({ error: emailCheck.error });
      return;
    }
    const email = emailCheck.email;

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (!user) {
      res.json({
        message: "If your email is registered and unverified, a new link was sent.",
      });
      return;
    }

    if (user.emailVerified) {
      res.status(400).json({ error: "Email is already verified" });
      return;
    }

    const quota = await reserveOutboundEmailSlot({
      kind: "verify",
      email: user.email,
      ip: req.ip,
    });
    if (!quota.allowed) {
      res.setHeader("Retry-After", String(quota.retryAfterSeconds));
      res.status(429).json({
        error: getQuotaErrorMessage(quota.reason, "verify"),
        code: quota.reason,
        retryAfterSeconds: quota.retryAfterSeconds,
      });
      return;
    }

    await prisma.verificationToken.deleteMany({ where: { email: user.email } });

    const token = crypto.randomBytes(32).toString("hex");
    const hashedToken = hashToken(token);
    await prisma.verificationToken.create({
      data: {
        email: user.email,
        token: hashedToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const portalUrl = getFrontendBaseUrl();
    const verificationUrl = `${portalUrl}/verify-email?token=${token}`;
    const verificationMail = buildVerificationEmail({
      name: user.name,
      email: user.email,
      house: user.house,
      verificationUrl,
      portalUrl,
      expiresIn: "24 hours",
      isResend: true,
    });
    await sendEmail({
      to: user.email,
      subject: verificationMail.subject,
      html: verificationMail.html,
      text: verificationMail.text,
      guardContext: { preAuthorized: true },
    });

    res.json({
      message: "If your email is registered and unverified, a new link was sent.",
      cooldownSeconds: getEmailCooldownSeconds(),
    });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/verify-email", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const { token } = req.body ?? {};
    if (typeof token !== "string" || !token.trim()) {
      res.status(400).json({ error: "Token is required" });
      return;
    }

    const verificationToken = await prisma.verificationToken.findUnique({
      where: { token: hashToken(token.trim()) },
    });

    if (!verificationToken) {
      res.status(400).json({ error: "Invalid token" });
      return;
    }

    if (new Date() > verificationToken.expiresAt) {
      res.status(400).json({ error: "Token expired" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.verificationToken.deleteMany({
        where: { id: verificationToken.id },
      });
      if (consumed.count === 0) {
        throw new Error("TOKEN_ALREADY_USED");
      }
      await tx.user.update({
        where: { email: verificationToken.email },
        data: { emailVerified: new Date() },
      });
    });

    res.json({ message: "Email verified successfully" });
  } catch (error: any) {
    if (error?.message === "TOKEN_ALREADY_USED") {
      res.status(400).json({ error: "Invalid or already used token" });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/forgot-password", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const emailCheck = validateSeceEmail(req.body?.email);
    if (!emailCheck.ok) {
      res.status(400).json({ error: emailCheck.error });
      return;
    }
    const email = emailCheck.email;

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (!user) {
      res.json({
        message: "If an account with that email exists, we sent a password reset link.",
      });
      return;
    }

    const quota = await reserveOutboundEmailSlot({
      kind: "reset",
      email: user.email,
      ip: req.ip,
    });
    if (!quota.allowed) {
      // Return generic 200 on per-email cooldown or per-email daily cap to prevent account enumeration
      // while avoiding any Brevo send or token rotation.
      if (quota.reason === "EMAIL_COOLDOWN" || quota.reason === "EMAIL_DAILY_LIMIT") {
        res.json({
          message: "If an account with that email exists, we sent a password reset link.",
        });
        return;
      }
      res.setHeader("Retry-After", String(quota.retryAfterSeconds));
      res.status(429).json({
        error: getQuotaErrorMessage(quota.reason, "reset"),
        code: quota.reason,
        retryAfterSeconds: quota.retryAfterSeconds,
      });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const hashedToken = hashToken(token);

    await prisma.passwordResetToken.deleteMany({ where: { email: user.email } });

    await prisma.passwordResetToken.create({
      data: {
        email: user.email,
        token: hashedToken,
        expiresAt: new Date(Date.now() + 1 * 60 * 60 * 1000), // 1 hour
      },
    });

    const portalUrl = getFrontendBaseUrl();
    const resetUrl = `${portalUrl}/reset-password?token=${token}`;
    const resetMail = buildPasswordResetEmail({
      name: user.name,
      email: user.email,
      house: user.house,
      resetUrl,
      portalUrl,
      expiresIn: "1 hour",
    });
    await sendEmail({
      to: user.email,
      subject: resetMail.subject,
      html: resetMail.html,
      text: resetMail.text,
      guardContext: { preAuthorized: true },
    });

    res.json({
      message: "If an account with that email exists, we sent a password reset link.",
    });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

const ResetPasswordPayloadSchema = z.object({
  token: z.string().min(1, "Token is required"),
  password: PasswordSchema,
});

router.post("/reset-password", ...authGuards, async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, password } = ResetPasswordPayloadSchema.parse(req.body);

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: hashToken(token.trim()) },
    });

    if (!resetToken) {
      res.status(400).json({ error: "Invalid token" });
      return;
    }

    if (new Date() > resetToken.expiresAt) {
      res.status(400).json({ error: "Token expired" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: resetToken.email },
    });
    if (!user) {
      res.status(400).json({ error: "User not found" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.deleteMany({
        where: { id: resetToken.id },
      });
      if (consumed.count === 0) {
        throw new Error("TOKEN_ALREADY_USED");
      }
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id },
        data: { isRevoked: true },
      });
    });

    invalidateIamUserCache(user.id);

    await logAction(user.id, "PASSWORD_RESET", "USER", user.id);

    res.json({ message: "Password reset successfully" });
  } catch (error: any) {
    if (error?.message === "TOKEN_ALREADY_USED") {
      res.status(400).json({ error: "Invalid or already used token" });
      return;
    }
    if (error.name === "ZodError" || error.issues) {
      const msg =
        error.issues?.[0]?.message ||
        error.errors?.[0]?.message ||
        "Invalid input";
      res.status(400).json({ error: msg });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
