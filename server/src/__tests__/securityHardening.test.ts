import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import crypto from "crypto";

vi.mock("../lib/platforms/github.js", () => ({
  fetchGithub: vi.fn(async () => ({ stub: true })),
  parseGithub: vi.fn(() => ({ score: 42 })),
}));

vi.mock("../lib/minio.js", async (orig) => {
  const real = await orig<typeof import("../lib/minio.js")>();
  return {
    ...real,
    deleteFile: vi.fn(async () => undefined),
  };
});

import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import { generateAccessToken, hashToken } from "../lib/auth.js";

function solvePow(seed: string, difficulty: number): string {
  const prefix = "0".repeat(difficulty);
  for (let i = 0; i < 1_000_000; i++) {
    const nonce = String(i);
    const digest = crypto
      .createHash("sha256")
      .update(seed + nonce)
      .digest("hex");
    if (digest.startsWith(prefix)) {
      return nonce;
    }
  }
  throw new Error("Could not solve PoW challenge within limit");
}

function getFutureDateStr(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

describe("Security and concurrency hardening", () => {
  beforeEach(() => {
    process.env.DISABLE_INLINE_WORKER = "true";
  });

  afterEach(() => {
    delete process.env.DISABLE_INLINE_WORKER;
  });

  it("blocks platform unlink and re-link points farming and historical handle hijacking", async () => {
    const studentA = await prisma.user.create({
      data: {
        email: "farmer_a@sece.ac.in",
        name: "Farmer A",
        passwordHash: "hash",
        house: "RED",
        role: "STUDENT",
        points: 0,
      },
    });
    const studentB = await prisma.user.create({
      data: {
        email: "farmer_b@sece.ac.in",
        name: "Farmer B",
        passwordHash: "hash",
        house: "BLUE",
        role: "STUDENT",
        points: 0,
      },
    });

    const tokenA = generateAccessToken(studentA.id, studentA.role, studentA.tokenVersion);
    const tokenB = generateAccessToken(studentB.id, studentB.role, studentB.tokenVersion);

    const linkRes1 = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${tokenA}`)
      .send({ provider: "GITHUB", externalHandle: "octo-hardened" });
    expect(linkRes1.status).toBe(200);

    const syncRes1 = await request(app)
      .post("/api/integrations/sync/github")
      .set("Cookie", `access_token=${tokenA}`);
    expect(syncRes1.status).toBe(200);

    const afterFirst = await prisma.user.findUnique({ where: { id: studentA.id } });
    expect(afterFirst?.points).toBe(42);

    const unlinkRes = await request(app)
      .delete("/api/integrations/link/github")
      .set("Cookie", `access_token=${tokenA}`);
    expect(unlinkRes.status).toBe(200);

    const linkRes2 = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${tokenA}`)
      .send({ provider: "GITHUB", externalHandle: "octo-hardened" });
    expect(linkRes2.status).toBe(200);

    // Immediate re-sync is blocked by the Redis cooldown surviving unlink.
    const cooldownRes = await request(app)
      .post("/api/integrations/sync/github")
      .set("Cookie", `access_token=${tokenA}`);
    expect(cooldownRes.status).toBe(429);

    // Even after the cooldown expires, ledger high-water prevents double awards.
    await redis.del(`sync:cd:${studentA.id}:GITHUB`);
    const syncRes2 = await request(app)
      .post("/api/integrations/sync/github")
      .set("Cookie", `access_token=${tokenA}`);
    expect(syncRes2.status).toBe(200);

    const afterSecond = await prisma.user.findUnique({ where: { id: studentA.id } });
    expect(afterSecond?.points).toBe(42);

    // Another student cannot claim a handle already awarded to Student A in the ledger.
    await request(app)
      .delete("/api/integrations/link/github")
      .set("Cookie", `access_token=${tokenA}`);

    const hijackRes = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${tokenB}`)
      .send({ provider: "GITHUB", externalHandle: "OCTO-HARDENED" });
    expect(hijackRes.status).toBe(409);
  });

  it("issues stateless HMAC PoW challenges, rejects concurrent replays, and preserves anonymous rate-limit headers", async () => {
    const student = await prisma.user.create({
      data: {
        email: "anon_check@sece.ac.in",
        name: "Anon Check",
        passwordHash: "hash",
        house: "GREEN",
        role: "STUDENT",
      },
    });
    const studentToken = generateAccessToken(student.id, student.role, student.tokenVersion);

    const challengeRes = await request(app)
      .get("/api/complaints/challenge")
      .set("Cookie", `access_token=${studentToken}`);
    expect(challengeRes.status).toBe(200);
    expect(challengeRes.headers["ratelimit-limit"]).toBe("1500");

    const powKeysAfterChallenge = await redis.keys("pow:*");
    expect(powKeysAfterChallenge).toHaveLength(0);

    const { seed, difficulty } = challengeRes.body as { seed: string; difficulty: number };
    expect(seed).toMatch(/^[0-9a-f]{8}\.[0-9a-f]{16}\.[0-9a-f]{32}$/i);
    const nonce = solvePow(seed, difficulty);

    const submits = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post("/api/complaints/submit")
          .set("X-Forwarded-For", "198.51.100.12")
          .send({
            seed,
            nonce,
            category: "PLATFORM_BUG",
            content: "Reporting a reproducible issue with anonymous submission replay.",
            attachments: [],
          })
      )
    );

    const okCount = submits.filter((r) => r.status === 200).length;
    const badCount = submits.filter((r) => r.status === 400).length;
    expect(okCount).toBe(1);
    expect(badCount).toBe(9);
  });

  it("rejects javascript URLs and external avatar beacons while allowing preset seeds", async () => {
    const staff = await prisma.user.create({
      data: {
        email: "staff_xss@sece.ac.in",
        name: "Staff XSS",
        passwordHash: "hash",
        house: "PURPLE",
        role: "TEACHER",
      },
    });
    const student = await prisma.user.create({
      data: {
        email: "student_xss@sece.ac.in",
        name: "Student XSS",
        passwordHash: "hash",
        house: "RED",
        role: "STUDENT",
        points: 200,
      },
    });

    const staffToken = generateAccessToken(staff.id, staff.role, staff.tokenVersion);
    const studentToken = generateAccessToken(student.id, student.role, student.tokenVersion);

    const oppRes = await request(app)
      .post("/api/opportunities")
      .set("Cookie", `access_token=${staffToken}`)
      .send({
        title: "Security Hackathon",
        description: "Valid opportunity description long enough for validation.",
        externalUrl: "javascript:alert(1)",
        type: "HACKATHON",
        targetHouses: ["RED"],
      });
    expect(oppRes.status).toBe(400);

    const spotlightRes = await request(app)
      .post("/api/spotlights")
      .set("Cookie", `access_token=${staffToken}`)
      .send({
        title: "Winner Spotlight",
        description: "Valid spotlight description.",
        links: [{ label: "Proof", url: "javascript:alert(1)" }],
      });
    expect(spotlightRes.status).toBe(400);

    const disciplineRes = await request(app)
      .post("/api/admin/discipline")
      .set("Cookie", `access_token=${staffToken}`)
      .send({
        userId: student.id,
        violation: "Policy breach test",
        pointsDeducted: 10,
        evidence: "javascript:alert(1)",
      });
    expect(disciplineRes.status).toBe(400);

    const avatarJsRes = await request(app)
      .patch("/api/users/me/avatar")
      .set("Cookie", `access_token=${studentToken}`)
      .send({ avatar: "javascript:alert(1)" });
    expect(avatarJsRes.status).toBe(400);

    const avatarBeaconRes = await request(app)
      .patch("/api/users/me/avatar")
      .set("Cookie", `access_token=${studentToken}`)
      .send({ avatar: "https://evil.example/pixel.png" });
    expect(avatarBeaconRes.status).toBe(400);

    const avatarValidRes = await request(app)
      .patch("/api/users/me/avatar")
      .set("Cookie", `access_token=${studentToken}`)
      .send({ avatar: "Felix" });
    expect(avatarValidRes.status).toBe(200);
  });

  it("redacts private ticket notes from other students while keeping them visible to owner and staff", async () => {
    const studentA = await prisma.user.create({
      data: {
        email: "ticket_a@sece.ac.in",
        name: "Ticket Owner",
        passwordHash: "hash",
        house: "RED",
        role: "STUDENT",
        points: 300,
      },
    });
    const studentB = await prisma.user.create({
      data: {
        email: "ticket_b@sece.ac.in",
        name: "Other Student",
        passwordHash: "hash",
        house: "BLUE",
        role: "STUDENT",
        points: 0,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "ticket_teacher@sece.ac.in",
        name: "Ticket Teacher",
        passwordHash: "hash",
        house: "GREEN",
        role: "TEACHER",
      },
    });

    const perk = await prisma.perkItem.create({
      data: {
        name: "Half-Day On-Duty (OD) Pass",
        description: "Test OD pass",
        category: "ON_DUTY",
        cost: 150,
        quantityRemaining: 10,
        claimLimit: 3,
        requiresSchedule: true,
        isActive: true,
      },
    });

    const tokenA = generateAccessToken(studentA.id, studentA.role, studentA.tokenVersion);
    const tokenB = generateAccessToken(studentB.id, studentB.role, studentB.tokenVersion);
    const teacherToken = generateAccessToken(teacher.id, teacher.role, teacher.tokenVersion);

    const redeemRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${tokenA}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: getFutureDateStr(5),
        sessionSlot: "FORENOON",
        claimNote: "Private medical appointment note for faculty",
      });
    expect(redeemRes.status).toBe(200);

    const ticketCode = redeemRes.body.ticketCode as string;
    await prisma.redemption.update({
      where: { ticketCode },
      data: { reviewerNote: "Approved privately by HOD" },
    });

    const peerRes = await request(app)
      .get(`/api/perks/ticket/${ticketCode}`)
      .set("Cookie", `access_token=${tokenB}`);
    expect(peerRes.status).toBe(200);
    expect(peerRes.body.valid).toBe(true);
    expect(peerRes.body.ticket.perk).toBe("Half-Day On-Duty (OD) Pass");
    expect(peerRes.body.ticket.claimNote).toBeNull();
    expect(peerRes.body.ticket.reviewerNote).toBeNull();

    const ownerRes = await request(app)
      .get(`/api/perks/ticket/${ticketCode}`)
      .set("Cookie", `access_token=${tokenA}`);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.ticket.claimNote).toBe("Private medical appointment note for faculty");
    expect(ownerRes.body.ticket.reviewerNote).toBe("Approved privately by HOD");

    const staffRes = await request(app)
      .get(`/api/perks/ticket/${ticketCode}`)
      .set("Cookie", `access_token=${teacherToken}`);
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.ticket.claimNote).toBe("Private medical appointment note for faculty");
    expect(staffRes.body.ticket.reviewerNote).toBe("Approved privately by HOD");
  });

  it("immediately revokes issued access tokens after self-service password reset", async () => {
    const oldHash = await bcrypt.hash("OldPassword#123", 10);
    const user = await prisma.user.create({
      data: {
        email: "reset_revoke@sece.ac.in",
        name: "Reset User",
        passwordHash: oldHash,
        house: "BLUE",
        role: "STUDENT",
        tokenVersion: 0,
      },
    });

    const oldAccessToken = generateAccessToken(user.id, user.role, user.tokenVersion);
    const beforeReset = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${oldAccessToken}`);
    expect(beforeReset.status).toBe(200);

    const rawToken = crypto.randomBytes(24).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        email: user.email,
        token: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: rawToken, password: "NewStrongPassword#456" });
    expect(resetRes.status).toBe(200);

    const afterReset = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${oldAccessToken}`);
    expect(afterReset.status).toBe(401);
  });

  it("serializes concurrent house transfers, approved certificate deletions, and login lockouts", async () => {
    const student = await prisma.user.create({
      data: {
        email: "race_student@sece.ac.in",
        name: "Race Student",
        passwordHash: await bcrypt.hash("CorrectPass#123", 10),
        house: "RED",
        role: "STUDENT",
        points: 200,
      },
    });
    const studentToken = generateAccessToken(student.id, student.role, student.tokenVersion);

    // 8 concurrent house transfer submissions create strictly 1 PENDING row.
    const transferResponses = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .post("/api/users/me/house-transfer")
          .set("Cookie", `access_token=${studentToken}`)
          .send({
            targetHouse: "BLUE",
            reason: "Switching focus to defensive blue team coursework this term.",
          })
      )
    );
    expect(transferResponses.filter((r) => r.status === 201)).toHaveLength(1);
    const pendingCount = await prisma.houseTransferRequest.count({
      where: { userId: student.id, status: "PENDING" },
    });
    expect(pendingCount).toBe(1);

    // 6 concurrent deletes of an approved cert deduct its 150-point ledger award strictly once.
    const cert = await prisma.certificate.create({
      data: {
        userId: student.id,
        name: "PNPT",
        fileKey: "certs/race-pnpt.pdf",
        mimeType: "application/pdf",
        status: "APPROVED",
      },
    });
    await prisma.pointsTransaction.create({
      data: {
        userId: student.id,
        delta: 150,
        reason: "Certificate Approved: PNPT",
        referenceType: "CERTIFICATE",
        referenceId: cert.id,
      },
    });

    const certDeleteResponses = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app)
          .delete(`/api/integrations/certs/${cert.id}`)
          .set("Cookie", `access_token=${studentToken}`)
      )
    );
    expect(certDeleteResponses.filter((r) => r.status === 200)).toHaveLength(1);
    const studentAfterCert = await prisma.user.findUnique({ where: { id: student.id } });
    expect(studentAfterCert?.points).toBe(50);
    const clawbackCount = await prisma.pointsTransaction.count({
      where: { userId: student.id, referenceType: "CERTIFICATE", referenceId: cert.id, delta: { lt: 0 } },
    });
    expect(clawbackCount).toBe(1);

    // 10 concurrent bad-password logins atomically increment failedLoginAttempts and trigger 423 lockout.
    const loginFlood = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post("/api/auth/login")
          .set("X-Forwarded-For", "203.0.113.55")
          .send({ email: student.email, password: "WrongPassword#000" })
      )
    );
    expect(loginFlood.some((r) => r.status === 423)).toBe(true);
    const lockedStudent = await prisma.user.findUnique({ where: { id: student.id } });
    expect(lockedStudent?.failedLoginAttempts).toBeGreaterThanOrEqual(5);
    expect(lockedStudent?.failedLoginAttempts).toBeLessThanOrEqual(10);
    expect(lockedStudent?.lockedUntil && lockedStudent.lockedUntil > new Date()).toBe(true);

    // A 2FA-enabled IAM admin is exempt from password-stage lockout DoS.
    const iamAdmin = await prisma.user.create({
      data: {
        email: "iam_totp@sece.ac.in",
        name: "IAM Admin",
        passwordHash: await bcrypt.hash("AdminStrong#123", 10),
        house: "PURPLE",
        role: "IAM",
        isTotpEnabled: true,
        totpSecret: "JBSWY3DPEHPK3PXP",
      },
    });
    const iamFlood = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post("/api/auth/login")
          .set("X-Forwarded-For", "203.0.113.77")
          .send({ email: iamAdmin.email, password: "WrongPassword#999" })
      )
    );
    expect(iamFlood.every((r) => r.status === 401)).toBe(true);
    const checkedIam = await prisma.user.findUnique({ where: { id: iamAdmin.id } });
    expect(checkedIam?.lockedUntil).toBeNull();
  });
});
