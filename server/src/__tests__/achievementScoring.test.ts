import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { resolveAchievementScoring } from "shared";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { generateAccessToken } from "../lib/auth.js";
import { ensureDefaultRubricSeeded } from "../lib/defaultRubric.js";

const SAMPLE_IMAGE =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

describe("4-tier achievement scoring rubric", () => {
  let studentId: string;
  let studentToken: string;
  let teacherToken: string;

  beforeEach(async () => {
    const student = await prisma.user.create({
      data: {
        email: "tier_student@sece.ac.in",
        name: "Tier Student",
        passwordHash: "hash",
        house: "PURPLE",
        role: "STUDENT",
        points: 0,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "tier_teacher@sece.ac.in",
        name: "Tier Faculty",
        passwordHash: "hash",
        house: "BLUE",
        role: "TEACHER",
      },
    });

    studentId = student.id;
    studentToken = generateAccessToken(student.id, "STUDENT");
    teacherToken = generateAccessToken(teacher.id, "TEACHER");
  });

  it("enforces strict priority ordering across all 4 tiers and separates CTF vs Hackathon", () => {
    const cve = resolveAchievementScoring({
      category: "BUG_BOUNTY",
      position: "Published CVE",
      cveId: "CVE-2026-1234",
    });
    const startupTraction = resolveAchievementScoring({
      category: "STARTUP_PRODUCT",
      position: "Incubated / Active Users",
    });
    const paidBounty = resolveAchievementScoring({
      category: "BUG_BOUNTY",
      position: "Paid Bounty / Hall of Fame",
    });
    const startupDeployed = resolveAchievementScoring({
      category: "STARTUP_PRODUCT",
      position: "Deployed Production Product",
    });
    const triagedVdp = resolveAchievementScoring({
      category: "BUG_BOUNTY",
      position: "Triaged Vulnerability (VDP)",
    });

    expect(cve.points).toBe(250);
    expect(startupTraction.points).toBe(220);
    expect(paidBounty.points).toBe(200);
    expect(startupDeployed.points).toBe(175);
    expect(triagedVdp.points).toBe(160);

    // Separate CTF and Hackathon across all 4 levels
    const levels = ["COLLEGE", "NATIONAL", "INDUSTRY", "INTERNATIONAL"] as const;
    const expectedWins = [70, 100, 125, 150];
    const expectedFinalists = [45, 70, 85, 105];
    const expectedParticipation = [20, 35, 50, 65];

    levels.forEach((level, idx) => {
      const ctfWin = resolveAchievementScoring({ category: "CTF", eventLevel: level, position: "1st Place" });
      const hackWin = resolveAchievementScoring({ category: "HACKATHON", eventLevel: level, position: "1st Place" });
      expect(ctfWin.activityKey).toMatch(/^CTF_/);
      expect(hackWin.activityKey).toMatch(/^HACK_/);
      expect(ctfWin.points).toBe(expectedWins[idx]);
      expect(hackWin.points).toBe(expectedWins[idx]);

      expect(resolveAchievementScoring({ category: "CTF", eventLevel: level, position: "Finalist" }).points).toBe(expectedFinalists[idx]);
      expect(resolveAchievementScoring({ category: "HACKATHON", eventLevel: level, position: "Top 10" }).points).toBe(expectedFinalists[idx]);

      expect(resolveAchievementScoring({ category: "CTF", eventLevel: level, position: "Verified Participation" }).points).toBe(expectedParticipation[idx]);
      expect(resolveAchievementScoring({ category: "HACKATHON", eventLevel: level, position: "Participant" }).points).toBe(expectedParticipation[idx]);
    });

    // Strict boundary: Tier 1 lowest (160) > Tier 2 highest (150)
    expect(triagedVdp.points).toBeGreaterThan(
      resolveAchievementScoring({ category: "CTF", eventLevel: "INTERNATIONAL", position: "1st Place" }).points
    );

    // Tier 3 equal points: Research === Certification === Project === 60
    const research = resolveAchievementScoring({ category: "RESEARCH", position: "Published Paper" });
    const cert = resolveAchievementScoring({ category: "CERTIFICATION", position: "Certified (Exam Passed)" });
    const project = resolveAchievementScoring({ category: "PROJECT", position: "Deployed Security / Engineering Project" });
    expect(research.points).toBe(60);
    expect(cert.points).toBe(60);
    expect(project.points).toBe(60);

    // Tier 4 volunteering per event
    const volunteer = resolveAchievementScoring({ category: "VOLUNTEERING", position: "Event Volunteer" });
    expect(volunteer.points).toBe(25);
  });

  it("enforces mandatory proofs, CVE ID format, and startup live URLs", async () => {
    const noProof = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "No Proof CTF",
        category: "CTF",
        eventLevel: "NATIONAL",
        position: "1st Place",
        date: "2026-11-10",
      });
    expect(noProof.status).toBe(400);
    expect(noProof.body.error).toMatch(/proof/i);

    const missingCve = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "Critical Auth Bypass",
        category: "BUG_BOUNTY",
        position: "Published CVE",
        date: "2026-11-10",
        proofUrl: "https://nvd.nist.gov/vuln/detail/CVE-2026-9999",
      });
    expect(missingCve.status).toBe(400);
    expect(missingCve.body.error).toMatch(/CVE ID/i);

    const badCveFormat = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "Critical Auth Bypass",
        category: "BUG_BOUNTY",
        position: "Published CVE",
        cveId: "NOT-A-CVE",
        date: "2026-11-10",
        proofUrl: "https://nvd.nist.gov/vuln/detail/CVE-2026-9999",
      });
    expect(badCveFormat.status).toBe(400);

    const startupWithoutUrl = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "CampusGuard SaaS",
        category: "STARTUP_PRODUCT",
        position: "Incubated / Active Users",
        date: "2026-11-10",
        images: [SAMPLE_IMAGE],
      });
    expect(startupWithoutUrl.status).toBe(400);
    expect(startupWithoutUrl.body.error).toMatch(/URL/i);
  });

  it("runs submit -> approval queue inspection -> batch approve & custom override end-to-end", async () => {
    await ensureDefaultRubricSeeded({ force: true });

    const cveSubmit = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "SSO Auth Bypass Advisory",
        category: "BUG_BOUNTY",
        position: "Published CVE",
        cveId: "cve-2026-4321",
        proofUrl: "https://nvd.nist.gov/vuln/detail/CVE-2026-4321",
        date: "2026-11-12",
        images: [SAMPLE_IMAGE],
      });
    expect(cveSubmit.status).toBe(201);
    expect(cveSubmit.body.achievement.cveId).toBe("CVE-2026-4321");
    expect(cveSubmit.body.achievement.suggestedPoints).toBe(250);
    expect(cveSubmit.body.scoring.activityKey).toBe("CVE_PUBLISHED");

    const hackSubmit = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "Enterprise Security Hackathon",
        category: "HACKATHON",
        eventLevel: "INDUSTRY",
        position: "Finalist",
        proofUrl: "https://devpost.com/software/campus-sec",
        date: "2026-11-14",
      });
    expect(hackSubmit.status).toBe(201);
    expect(hackSubmit.body.achievement.eventLevel).toBe("INDUSTRY");
    expect(hackSubmit.body.achievement.suggestedPoints).toBe(85);

    // Teacher sees full proof metadata and suggested points in /api/admin/approvals
    const queueRes = await request(app)
      .get("/api/admin/approvals")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(queueRes.status).toBe(200);
    const cveItem = queueRes.body.approvals.find((a: { id: string }) => a.id === cveSubmit.body.achievement.id);
    expect(cveItem).toMatchObject({
      category: "BUG_BOUNTY",
      cveId: "CVE-2026-4321",
      proofUrl: "https://nvd.nist.gov/vuln/detail/CVE-2026-4321",
      points: 250,
    });
    expect(cveItem.images).toHaveLength(1);

    // Batch approve CVE (250 pts)
    const approveRes = await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ items: [cveSubmit.body.achievement.id], action: "approve" });
    expect(approveRes.status).toBe(200);

    // Custom points override on Hackathon (e.g. 90 instead of 85)
    const overrideRes = await request(app)
      .post(`/api/admin/achievements/${hackSubmit.body.achievement.id}/review`)
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ action: "approve", pointsAwarded: 90 });
    expect(overrideRes.status).toBe(200);

    const updatedStudent = await prisma.user.findUnique({ where: { id: studentId } });
    expect(updatedStudent?.points).toBe(340);

    // HousePoints updated for PURPLE house
    const hp = await prisma.housePoints.findMany({ where: { house: "PURPLE" } });
    expect(hp.reduce((sum, row) => sum + row.earnedPoints, 0)).toBe(340);
  });

  it("aligns Certificate upload approvals with TIER3_CERTIFICATION (60 pts) when rubric is seeded", async () => {
    await ensureDefaultRubricSeeded({ force: true });

    const cert = await prisma.certificate.create({
      data: {
        userId: studentId,
        name: "eJPTv2",
        fileKey: "certs/ejpt.pdf",
        mimeType: "application/pdf",
        status: "UPLOADED",
      },
    });

    const approveRes = await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ items: [cert.id], action: "approve" });
    expect(approveRes.status).toBe(200);

    const updatedStudent = await prisma.user.findUnique({ where: { id: studentId } });
    expect(updatedStudent?.points).toBe(60);
  });

  it("seeds safely under concurrency without overwriting admin-edited rubric points", async () => {
    await Promise.all([
      ensureDefaultRubricSeeded({ force: true }),
      ensureDefaultRubricSeeded({ force: true }),
      ensureDefaultRubricSeeded({ force: true }),
    ]);

    const cveRow = await prisma.pointsRubric.findUnique({
      where: { activityKey: "CVE_PUBLISHED" },
    });
    expect(cveRow?.points).toBe(250);

    // Simulate admin editing CVE_PUBLISHED to 300 pts
    await prisma.pointsRubric.update({
      where: { activityKey: "CVE_PUBLISHED" },
      data: { points: 300 },
    });

    await ensureDefaultRubricSeeded({ force: true });
    const afterReseed = await prisma.pointsRubric.findUnique({
      where: { activityKey: "CVE_PUBLISHED" },
    });
    expect(afterReseed?.points).toBe(300);
  });

  it("seeds missing 4-tier keys even when legacy rubric rows exceed total default count", async () => {
    const legacyRows = Array.from({ length: 60 }, (_, idx) => ({
      category: "OTHER" as const,
      activityKey: `LEGACY_KEY_${idx}`,
      description: `Legacy row ${idx}`,
      points: 5,
    }));
    await prisma.pointsRubric.createMany({ data: legacyRows });

    await ensureDefaultRubricSeeded({ force: true });

    const [cve, ctfIndWin, cert] = await Promise.all([
      prisma.pointsRubric.findUnique({ where: { activityKey: "CVE_PUBLISHED" } }),
      prisma.pointsRubric.findUnique({ where: { activityKey: "CTF_IND_WIN" } }),
      prisma.pointsRubric.findUnique({ where: { activityKey: "TIER3_CERTIFICATION" } }),
    ]);

    expect(cve?.points).toBe(250);
    expect(ctfIndWin?.points).toBe(125);
    expect(cert?.points).toBe(60);
  });
});
