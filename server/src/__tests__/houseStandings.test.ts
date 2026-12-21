import { describe, it, expect } from "vitest";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { deriveStudentBatch } from "shared";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { calculateFairHouseStandings } from "../lib/houseStandings.js";
import { recalculateHouseScores } from "../lib/scoring.js";

const makeToken = (userId: string, role: string = "STUDENT") =>
  jwt.sign(
    { userId, role },
    process.env.JWT_SECRET || "super_secret_fallback_key",
    { expiresIn: "15m" }
  );

describe("fair roster-normalized house standings", () => {
  it("equalizes per-student effort across unequal house sizes like 74/51/41/21", () => {
    const result = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 74, activeMemberCount: 74, rawPoints: 7400 },
      { house: "RED", memberCount: 51, activeMemberCount: 51, rawPoints: 5100 },
      { house: "GREEN", memberCount: 41, activeMemberCount: 41, rawPoints: 4100 },
      { house: "PURPLE", memberCount: 21, activeMemberCount: 21, rawPoints: 2100 },
    ]);

    expect(result.totalStudents).toBe(187);
    expect(result.populatedHouses).toBe(4);
    expect(result.avgHouseSize).toBe(46.75);

    const pointsByHouse = new Map(result.standings.map((s) => [s.house, s.points]));
    expect(pointsByHouse.get("PURPLE")).toBe(4675);
    expect(pointsByHouse.get("GREEN")).toBe(4675);
    expect(pointsByHouse.get("RED")).toBe(4675);
    expect(pointsByHouse.get("BLUE")).toBe(4675);
    expect(result.standings.every((s) => s.rank === 1 && s.isTied)).toBe(true);

    const purple = result.standings.find((s) => s.house === "PURPLE")!;
    const blue = result.standings.find((s) => s.house === "BLUE")!;
    expect(purple.multiplier).toBeGreaterThan(blue.multiplier);
  });

  it("gives exact fair scaling for the 64-student distribution (27/26/9/2) with no clamp on Purple", () => {
    const equalEffort = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 27, activeMemberCount: 27, rawPoints: 2700 },
      { house: "GREEN", memberCount: 26, activeMemberCount: 26, rawPoints: 2600 },
      { house: "RED", memberCount: 9, activeMemberCount: 9, rawPoints: 900 },
      { house: "PURPLE", memberCount: 2, activeMemberCount: 2, rawPoints: 200 },
    ]);

    expect(equalEffort.totalStudents).toBe(64);
    expect(equalEffort.avgHouseSize).toBe(16);
    const purpleEqual = equalEffort.standings.find((s) => s.house === "PURPLE")!;
    expect(purpleEqual.multiplier).toBe(8);
    expect(purpleEqual.points).toBe(1600);
    expect(equalEffort.standings.every((s) => s.points === 1600 && s.rank === 1 && s.isTied)).toBe(
      true
    );

    const purpleAhead = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 27, activeMemberCount: 27, rawPoints: 2700 },
      { house: "GREEN", memberCount: 26, activeMemberCount: 26, rawPoints: 2600 },
      { house: "RED", memberCount: 9, activeMemberCount: 9, rawPoints: 900 },
      { house: "PURPLE", memberCount: 2, activeMemberCount: 2, rawPoints: 250 },
    ]);

    expect(purpleAhead.bestHouse?.house).toBe("PURPLE");
    expect(purpleAhead.bestHouse?.isTied).toBe(false);
    expect(purpleAhead.bestHouse?.points).toBe(2000);
    expect(purpleAhead.bestHouse?.avgPointsPerMember).toBe(125);
  });

  it("ranks a smaller house higher when its per-member average beats a larger house", () => {
    const result = calculateFairHouseStandings([
      { house: "PURPLE", memberCount: 21, activeMemberCount: 21, rawPoints: 2520 },
      { house: "RED", memberCount: 51, activeMemberCount: 51, rawPoints: 5100 },
      { house: "GREEN", memberCount: 41, activeMemberCount: 41, rawPoints: 3690 },
      { house: "BLUE", memberCount: 74, activeMemberCount: 74, rawPoints: 5920 },
    ]);

    expect(result.standings[0]?.house).toBe("PURPLE");
    expect(result.standings[0]?.avgPointsPerMember).toBe(120);
    expect(result.standings[1]?.house).toBe("RED");
  });

  it("breaks equal per-student average ties by participation rate", () => {
    const result = calculateFairHouseStandings([
      { house: "RED", memberCount: 10, activeMemberCount: 2, rawPoints: 500 },
      { house: "GREEN", memberCount: 10, activeMemberCount: 10, rawPoints: 500 },
    ]);

    expect(result.standings[0]?.house).toBe("GREEN");
    expect(result.standings[0]?.rank).toBe(1);
    expect(result.standings[0]?.isTied).toBe(false);
    expect(result.standings[0]?.participationRate).toBe(100);

    expect(result.standings[1]?.house).toBe("RED");
    expect(result.standings[1]?.rank).toBe(2);
    expect(result.standings[1]?.participationRate).toBe(20);
  });

  it("treats a zero-point fresh term as an even slate with no best house", () => {
    const zeroTerm = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 27, activeMemberCount: 0, rawPoints: 0 },
      { house: "GREEN", memberCount: 26, activeMemberCount: 0, rawPoints: 0 },
      { house: "RED", memberCount: 9, activeMemberCount: 0, rawPoints: 0 },
      { house: "PURPLE", memberCount: 2, activeMemberCount: 0, rawPoints: 0 },
    ]);

    expect(zeroTerm.bestHouse).toBeNull();
    expect(
      zeroTerm.standings.every((s) => s.points === 0 && s.rank === 1 && s.isTied)
    ).toBe(true);
  });

  it("handles empty DB and single-populated house without NaN or division by zero", () => {
    const empty = calculateFairHouseStandings([]);
    expect(empty.totalStudents).toBe(0);
    expect(empty.populatedHouses).toBe(0);
    expect(empty.bestHouse).toBeNull();
    expect(empty.standings).toHaveLength(4);
    expect(empty.standings.every((s) => s.points === 0 && s.multiplier === 1)).toBe(true);

    const single = calculateFairHouseStandings([
      { house: "RED", memberCount: 5, activeMemberCount: 2, rawPoints: 250 },
    ]);
    const red = single.standings.find((s) => s.house === "RED")!;
    expect(red.points).toBe(250);
    expect(red.multiplier).toBe(1);
    expect(red.avgPointsPerMember).toBe(50);
    expect(red.participationRate).toBe(40);
    expect(single.bestHouse?.house).toBe("RED");
  });
});

describe("leaderboard house standings endpoints", () => {
  it("GET /api/leaderboard/houses keeps earned house credit after perk redemptions, refunds, and term resets", async () => {
    const teacher = await prisma.user.create({
      data: {
        email: "faculty_cup@sece.ac.in",
        passwordHash: "h",
        name: "Faculty Reviewer",
        house: "BLUE",
        role: "TEACHER",
      },
    });
    const admin = await prisma.user.create({
      data: {
        email: "iam_cup@sece.ac.in",
        passwordHash: "h",
        name: "IAM Admin",
        house: "BLUE",
        role: "IAM",
      },
    });
    await prisma.user.createMany({
      data: [
        { email: "rcup1@sece.ac.in", passwordHash: "h", name: "R1", house: "RED", points: 100 },
        { email: "rcup2@sece.ac.in", passwordHash: "h", name: "R2", house: "RED", points: 100 },
      ],
    });
    const purpleStudent = await prisma.user.create({
      data: {
        email: "pcup1@sece.ac.in",
        passwordHash: "h",
        name: "P1",
        house: "PURPLE",
        points: 150,
      },
    });
    const perk = await prisma.perkItem.create({
      data: { name: "CTF Priority Slot", cost: 120, quantityRemaining: 5 },
    });

    const redeemRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${makeToken(purpleStudent.id)}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(redeemRes.status).toBe(200);

    // Wallet drops to 30, but House Cup must still credit the full 150 earned points.
    const walletAfter = await prisma.user.findUnique({ where: { id: purpleStudent.id } });
    expect(walletAfter?.points).toBe(30);

    const duringRes = await request(app).get("/api/leaderboard/houses");
    expect(duringRes.status).toBe(200);
    const purpleDuring = duringRes.body.houseStandings.find(
      (h: { house: string }) => h.house === "PURPLE"
    );
    expect(purpleDuring.rawPoints).toBe(150);
    expect(purpleDuring.avgPointsPerMember).toBe(150);
    expect(purpleDuring.activeMemberCount).toBe(1);
    expect(duringRes.body.bestHouse?.house).toBe("PURPLE");

    // Rejecting the redemption refunds +120 back to User.points; rawPoints must stay 150 (no double count).
    const rejectRes = await request(app)
      .patch(`/api/admin/redemptions/${redeemRes.body.redemption.id}`)
      .set("Cookie", `access_token=${makeToken(teacher.id, "TEACHER")}`)
      .send({ action: "reject" });
    expect(rejectRes.status).toBe(200);

    const afterRefundRes = await request(app).get("/api/leaderboard/houses");
    const purpleRefunded = afterRefundRes.body.houseStandings.find(
      (h: { house: string }) => h.house === "PURPLE"
    );
    expect(purpleRefunded.rawPoints).toBe(150);

    // Fulfill a fresh redemption, then reset the term: prior-term redemptions must not leak into next term.
    const redeemRes2 = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${makeToken(purpleStudent.id)}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(redeemRes2.status).toBe(200);

    const resetRes = await request(app)
      .post("/api/admin/term/reset")
      .set("Cookie", `access_token=${makeToken(admin.id, "IAM")}`)
      .send({ termName: "Fall 2026" });
    expect(resetRes.status).toBe(200);

    const afterResetRes = await request(app).get("/api/leaderboard/houses");
    expect(afterResetRes.status).toBe(200);
    expect(afterResetRes.body.bestHouse).toBeNull();
    const purpleReset = afterResetRes.body.houseStandings.find(
      (h: { house: string }) => h.house === "PURPLE"
    );
    expect(purpleReset.rawPoints).toBe(0);
    expect(purpleReset.points).toBe(0);
  });

  it("GET /api/leaderboard/houses filters strictly by academic year and rejects invalid years", async () => {
    const yearA = deriveStudentBatch({ rollNo: "24SY001", role: "STUDENT" }).yearOfStudy!;
    const yearB = deriveStudentBatch({ rollNo: "25SY001", role: "STUDENT" }).yearOfStudy!;

    await prisma.user.createMany({
      data: [
        // Year A: Purple (1 student, 200 pts) beats Blue (2 students, 100 pts each)
        {
          email: "ya_p@sece.ac.in",
          rollNo: "24SY001",
          passwordHash: "h",
          name: "YA Purple",
          house: "PURPLE",
          points: 200,
        },
        {
          email: "ya_b1@sece.ac.in",
          rollNo: "24SY002",
          passwordHash: "h",
          name: "YA Blue 1",
          house: "BLUE",
          points: 100,
        },
        {
          email: "ya_b2@sece.ac.in",
          rollNo: "24SY003",
          passwordHash: "h",
          name: "YA Blue 2",
          house: "BLUE",
          points: 100,
        },
        // Year B: Blue (1 student, 300 pts) beats Purple (1 student, 50 pts)
        {
          email: "yb_p@sece.ac.in",
          rollNo: "25SY001",
          passwordHash: "h",
          name: "YB Purple",
          house: "PURPLE",
          points: 50,
        },
        {
          email: "yb_b@sece.ac.in",
          rollNo: "25SY002",
          passwordHash: "h",
          name: "YB Blue",
          house: "BLUE",
          points: 300,
        },
      ],
    });

    const resA = await request(app).get(`/api/leaderboard/houses?year=${yearA}`);
    expect(resA.status).toBe(200);
    expect(resA.body.year).toBe(yearA);
    expect(resA.body.houseNormalization.totalStudents).toBe(3);
    expect(resA.body.bestHouse?.house).toBe("PURPLE");

    const resB = await request(app).get(`/api/leaderboard/houses?year=${yearB}`);
    expect(resB.status).toBe(200);
    expect(resB.body.year).toBe(yearB);
    expect(resB.body.houseNormalization.totalStudents).toBe(2);
    expect(resB.body.bestHouse?.house).toBe("BLUE");

    const invalid = await request(app).get("/api/leaderboard/houses?year=9");
    expect(invalid.status).toBe(400);
  });

  it("GET /api/leaderboard/hall-of-fame returns roster-normalized house standings", async () => {
    await prisma.user.createMany({
      data: [
        { email: "r1@sece.ac.in", passwordHash: "h", name: "R1", house: "RED", points: 50 },
        { email: "r2@sece.ac.in", passwordHash: "h", name: "R2", house: "RED", points: 50 },
        { email: "r3@sece.ac.in", passwordHash: "h", name: "R3", house: "RED", points: 50 },
        { email: "r4@sece.ac.in", passwordHash: "h", name: "R4", house: "RED", points: 50 },
        { email: "p1@sece.ac.in", passwordHash: "h", name: "P1", house: "PURPLE", points: 100 },
      ],
    });

    const res = await request(app).get("/api/leaderboard/hall-of-fame");
    expect(res.status).toBe(200);
    expect(res.body.houseNormalization).toMatchObject({
      totalStudents: 5,
      populatedHouses: 2,
      avgHouseSize: 2.5,
      method: "roster_proportional",
    });
    expect(res.body.houseNormalization.bestHouse?.house).toBe("PURPLE");

    const purple = res.body.houseStandings.find((h: { house: string }) => h.house === "PURPLE");
    const red = res.body.houseStandings.find((h: { house: string }) => h.house === "RED");
    expect(purple.rawPoints).toBe(100);
    expect(red.rawPoints).toBe(200);
    expect(purple.points).toBeGreaterThan(red.points);
    expect(purple.multiplier).toBeGreaterThan(red.multiplier);
  });

  it("GET /api/leaderboard/house-score includes HACKATHON and CTF achievements with rankedHouses", async () => {
    const pStudent = await prisma.user.create({
      data: { email: "ps@sece.ac.in", passwordHash: "h", name: "PS", house: "PURPLE", points: 20 },
    });
    await prisma.user.createMany({
      data: [
        { email: "rs1@sece.ac.in", passwordHash: "h", name: "RS1", house: "RED", points: 0 },
        { email: "rs2@sece.ac.in", passwordHash: "h", name: "RS2", house: "RED", points: 0 },
      ],
    });

    await prisma.achievement.create({
      data: {
        userId: pStudent.id,
        title: "L3m0n CTF",
        category: "CTF",
        position: "Prize Won",
        semester: "Sem 3",
        date: new Date("2026-07-11T00:00:00Z"),
        status: "APPROVED",
        pointsAwarded: 20,
      },
    });

    await recalculateHouseScores("Current");
    const res = await request(app).get("/api/leaderboard/house-score");
    expect(res.status).toBe(200);
    const purple = res.body.standings.PURPLE;
    expect(purple.categories.CTF.earned).toBe(20);
    expect(purple.rawGrossScore).toBe(5);
    expect(purple.grossScore).toBe(purple.rawGrossScore * purple.multiplier);
    expect(res.body.rankedHouses[0]?.house).toBe("PURPLE");
    expect(res.body.rankedHouses[0]?.rank).toBe(1);
    expect(res.body.bestHouse?.house).toBe("PURPLE");
  });
});
