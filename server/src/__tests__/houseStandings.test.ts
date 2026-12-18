import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { calculateFairHouseStandings } from "../lib/houseStandings.js";
import { recalculateHouseScores } from "../lib/scoring.js";

describe("fair roster-normalized house standings", () => {
  it("equalizes per-student effort across unequal house sizes like SECE (74/51/41/21)", () => {
    const result = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 74, activeMemberCount: 74, rawPoints: 7400 },
      { house: "RED", memberCount: 51, activeMemberCount: 51, rawPoints: 5100 },
      { house: "GREEN", memberCount: 41, activeMemberCount: 41, rawPoints: 4100 },
      { house: "PURPLE", memberCount: 21, activeMemberCount: 21, rawPoints: 2100 },
    ]);

    expect(result.totalStudents).toBe(187);
    expect(result.avgHouseSize).toBe(46.75);

    const pointsByHouse = new Map(result.standings.map((s) => [s.house, s.points]));
    expect(pointsByHouse.get("PURPLE")).toBe(4675);
    expect(pointsByHouse.get("GREEN")).toBe(4675);
    expect(pointsByHouse.get("RED")).toBe(4675);
    expect(pointsByHouse.get("BLUE")).toBe(4675);

    const purple = result.standings.find((s) => s.house === "PURPLE")!;
    const blue = result.standings.find((s) => s.house === "BLUE")!;
    expect(purple.multiplier).toBeGreaterThan(blue.multiplier);
  });

  it("ranks a smaller house higher when its per-member average beats a larger house", () => {
    // Purple (21 members) averages 120 pts/student (2,520 raw)
    // Red (51 members) averages 100 pts/student (5,100 raw)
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

  it("handles empty DB and single-populated house without NaN or division by zero", () => {
    const empty = calculateFairHouseStandings([]);
    expect(empty.totalStudents).toBe(0);
    expect(empty.standings).toHaveLength(4);
    expect(empty.standings.every((s) => s.points === 0 && s.multiplier === 1)).toBe(true);

    const single = calculateFairHouseStandings([
      { house: "RED", memberCount: 5, activeMemberCount: 2, rawPoints: 250 },
    ]);
    const red = single.standings.find((s) => s.house === "RED")!;
    expect(red.points).toBe(250);
    expect(red.multiplier).toBe(1);
    expect(red.avgPointsPerMember).toBe(50);
  });

  it("applies the 25% anti-outlier floor when one house has only a single signup", () => {
    const result = calculateFairHouseStandings([
      { house: "BLUE", memberCount: 60, activeMemberCount: 60, rawPoints: 600 },
      { house: "RED", memberCount: 60, activeMemberCount: 60, rawPoints: 600 },
      { house: "GREEN", memberCount: 60, activeMemberCount: 60, rawPoints: 600 },
      { house: "PURPLE", memberCount: 1, activeMemberCount: 1, rawPoints: 20 },
    ]);

    // avg = 45.25 -> floor = max(1, floor(11.31)) = 11 -> max multiplier ~ 4.11 (not 45.25x!)
    const purple = result.standings.find((s) => s.house === "PURPLE")!;
    expect(purple.multiplier).toBeLessThan(5);
    expect(purple.points).toBeLessThan(100);
  });
});

describe("leaderboard house standings endpoints", () => {
  it("GET /api/leaderboard/hall-of-fame returns roster-normalized house standings", async () => {
    // 4 students in RED (avg 50 => 200 raw), 1 student in PURPLE (avg 100 => 100 raw)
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
      avgHouseSize: 2.5,
      method: "roster_proportional",
    });

    const purple = res.body.houseStandings.find((h: { house: string }) => h.house === "PURPLE");
    const red = res.body.houseStandings.find((h: { house: string }) => h.house === "RED");
    expect(purple.rawPoints).toBe(100);
    expect(red.rawPoints).toBe(200);
    expect(purple.points).toBeGreaterThan(red.points);
    expect(purple.multiplier).toBeGreaterThan(red.multiplier);
  });

  it("GET /api/leaderboard/house-score includes HACKATHON and CTF achievements with semester tags", async () => {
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
  });
});
