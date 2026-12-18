import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

// Platform fetchers hit the network; replace GitHub's with a fixed snapshot.
vi.mock("../lib/platforms/github.js", () => ({
  fetchGithub: vi.fn(async () => ({ stub: true })),
  parseGithub: vi.fn(() => ({ score: 42 })),
}));

// Blockchain calls are mocked so anchoring can be tested without an RPC node.
vi.mock("../lib/blockchain.js", async (orig) => {
  const real = await orig<typeof import("../lib/blockchain.js")>();
  return {
    ...real,
    blockchainEnabled: vi.fn(() => true),
    anchorCertificateHash: vi.fn(async () => "0xanchored"),
    mintAchievementSBT: vi.fn(async () => null),
  };
});

import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import * as blockchain from "../lib/blockchain.js";
import { anchorPending, startAnchorSchedule } from "../jobs/anchorPending.js";
import { syncAll } from "../jobs/syncAll.js";

const token = (userId: string, role: string) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET || "super_secret_fallback_key", {
    expiresIn: "15m",
  });

const makeUser = (email: string, extra: Record<string, unknown> = {}) =>
  prisma.user.create({
    data: { email, passwordHash: "hash", name: email.split("@")[0]!, house: "PURPLE", points: 0, ...extra },
  });

describe("rate limits survive across instances", () => {
  it("stores login attempt counts in Redis", async () => {
    let last = 0;
    for (let i = 0; i < 16; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "203.0.113.7")
        .send({ email: "nobody@sece.ac.in", password: "wrong-password" });
      last = res.status;
    }
    expect(last).toBe(429);
    const keys = await redis.keys("rl:auth:*");
    expect(keys.length).toBeGreaterThan(0);
  });

  it("allows distinct student accounts from the same campus Wi-Fi NAT IP without 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 20; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "203.0.113.42")
        .send({ email: `campus-student-${i}@sece.ac.in`, password: "wrong-password" });
      statuses.push(res.status);
    }
    expect(statuses.every((s) => s === 401)).toBe(true);
  });
});

describe("rate limits fail open when Redis is unavailable", () => {
  const login = () =>
    request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "203.0.113.9")
      .send({ email: "nobody@sece.ac.in", password: "wrong-password" });

  it("still answers login when Redis rejects commands (e.g. quota reached)", async () => {
    const spy = vi.spyOn(redis, "eval").mockRejectedValue(new Error("ERR max requests limit exceeded"));
    const res = await login();
    spy.mockRestore();
    expect(res.status).toBe(401);
  });

  it("still answers login quickly when Redis never replies", async () => {
    const spy = vi.spyOn(redis, "eval").mockReturnValue(new Promise(() => {}) as never);
    const started = Date.now();
    const res = await login();
    spy.mockRestore();
    expect(res.status).toBe(401);
    expect(Date.now() - started).toBeLessThan(3000);
  }, 10_000);
});

describe("serverless mode (DISABLE_INLINE_WORKER=true)", () => {
  beforeEach(() => {
    process.env.DISABLE_INLINE_WORKER = "true";
  });
  afterEach(() => {
    delete process.env.DISABLE_INLINE_WORKER;
  });

  it("runs a user's sync inside the request", async () => {
    const user = await makeUser("sync1@sece.ac.in");
    await prisma.profileLink.create({
      data: { userId: user.id, provider: "GITHUB", externalHandle: "octo" },
    });
    const res = await request(app)
      .post("/api/integrations/sync/github")
      .set("Cookie", `access_token=${token(user.id, "STUDENT")}`);
    expect(res.status).toBe(200);
    const sync = await prisma.profileSync.findUnique({
      where: { userId_provider: { userId: user.id, provider: "GITHUB" } },
    });
    expect(sync?.status).toBe("SYNCED");
    expect((await prisma.user.findUnique({ where: { id: user.id } }))?.points).toBe(42);
  });

  it("does not notarize at approval time", async () => {
    const student = await makeUser("s4@sece.ac.in", { walletAddress: "0x0000000000000000000000000000000000000001" });
    const teacher = await makeUser("t4@sece.ac.in", { role: "TEACHER" });
    const a = await prisma.achievement.create({
      data: { userId: student.id, title: "CTF", category: "CTF", position: "Participant", date: new Date() },
    });
    vi.mocked(blockchain.anchorCertificateHash).mockClear();
    await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${token(teacher.id, "TEACHER")}`)
      .send({ items: [a.id], action: "approve" });
    await new Promise((r) => setTimeout(r, 50));
    expect(blockchain.anchorCertificateHash).not.toHaveBeenCalled();
  });
});

describe("concurrent syncs", () => {
  it("two syncs of the same account at once award the score once", async () => {
    const { processSyncJob } = await import("../workers/syncWorker.js");
    const user = await makeUser("race@sece.ac.in");
    const data = { userId: user.id, provider: "GITHUB" as const, handle: "octo" };
    await Promise.all([processSyncJob({ data }), processSyncJob({ data }), processSyncJob({ data })]);
    expect((await prisma.user.findUnique({ where: { id: user.id } }))?.points).toBe(42);
    expect(await prisma.pointsTransaction.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe("approval finishes its work before responding", () => {
  it("updates house points before the response arrives", async () => {
    const student = await makeUser("s5@sece.ac.in");
    const teacher = await makeUser("t5@sece.ac.in", { role: "TEACHER" });
    const a = await prisma.achievement.create({
      data: { userId: student.id, title: "Hack", category: "HACKATHON", position: "Participant", date: new Date() },
    });
    await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${token(teacher.id, "TEACHER")}`)
      .send({ items: [a.id], action: "approve" });
    const hp = await prisma.housePoints.findMany({ where: { house: "PURPLE" } });
    expect(hp.reduce((s, h) => s + h.earnedPoints, 0)).toBeGreaterThan(0);
  });
});

describe("scheduled jobs", () => {
  it("anchorPending anchors approved, unanchored records and mints badges only for wallets", async () => {
    const withWallet = await makeUser("w1@sece.ac.in", { walletAddress: "0x0000000000000000000000000000000000000002" });
    const noWallet = await makeUser("w2@sece.ac.in");
    const a = await prisma.achievement.create({
      data: { userId: withWallet.id, title: "A", category: "CTF", position: "Participant", date: new Date(), status: "APPROVED", pointsAwarded: 5 },
    });
    await prisma.achievement.create({
      data: { userId: noWallet.id, title: "B", category: "CTF", position: "Participant", date: new Date(), status: "APPROVED", pointsAwarded: 5 },
    });
    await prisma.achievement.create({
      data: { userId: withWallet.id, title: "C", category: "CTF", position: "Participant", date: new Date() },
    });

    vi.mocked(blockchain.mintAchievementSBT).mockClear();
    expect(await anchorPending()).toEqual({ anchored: 2, skipped: 0 });
    expect(blockchain.mintAchievementSBT).toHaveBeenCalledTimes(1);
    expect(await prisma.achievement.findUnique({ where: { id: a.id } })).toMatchObject({
      isAnchored: true,
      blockchainTxHash: "0xanchored",
    });
  });

  it("anchorPending does nothing when the blockchain is not configured", async () => {
    vi.mocked(blockchain.blockchainEnabled).mockReturnValueOnce(false);
    const u = await makeUser("w3@sece.ac.in", { walletAddress: "0x0000000000000000000000000000000000000003" });
    await prisma.achievement.create({
      data: { userId: u.id, title: "A", category: "CTF", position: "Participant", date: new Date(), status: "APPROVED" },
    });
    expect(await anchorPending()).toEqual({ anchored: 0, skipped: 0 });
    expect(await prisma.achievement.count({ where: { isAnchored: true } })).toBe(0);
  });

  it("syncAll syncs every linked account and keeps going after a failure", async () => {
    const u1 = await makeUser("a1@sece.ac.in");
    const u2 = await makeUser("a2@sece.ac.in");
    await prisma.profileLink.create({ data: { userId: u1.id, provider: "GITHUB", externalHandle: "one" } });
    await prisma.profileLink.create({ data: { userId: u2.id, provider: "GITHUB", externalHandle: "two" } });
    const { fetchGithub } = await import("../lib/platforms/github.js");
    vi.mocked(fetchGithub).mockRejectedValueOnce(new Error("rate limited"));

    expect(await syncAll({ delayMs: 0 })).toEqual({ ok: 1, failed: 1 });
  });
});

describe("long-running server anchors on a timer", () => {
  it("startAnchorSchedule runs the sweep every interval until stopped", async () => {
    vi.useFakeTimers();
    try {
      const sweep = vi.fn(async () => ({ anchored: 0, skipped: 0 }));
      const stop = startAnchorSchedule(1000, sweep);
      await vi.advanceTimersByTimeAsync(3500);
      expect(sweep).toHaveBeenCalledTimes(3);
      stop();
      await vi.advanceTimersByTimeAsync(5000);
      expect(sweep).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
