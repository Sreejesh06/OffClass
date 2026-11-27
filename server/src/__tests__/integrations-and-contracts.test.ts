import { describe, it, expect } from "vitest";
import request from "supertest";
import crypto from "crypto";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { generateAccessToken } from "../lib/auth.js";

const SAMPLE_BASE64_JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

describe("Backend Production Readiness, Contracts & Anti-Replay Regressions", () => {
  it("exposes live DB + Redis readiness on both /health and /api/health", async () => {
    const [rootHealth, apiHealth] = await Promise.all([
      request(app).get("/health"),
      request(app).get("/api/health"),
    ]);

    expect(rootHealth.status).toBe(200);
    expect(rootHealth.body.status).toBe("ok");
    expect(rootHealth.body.db).toBe("connected");
    expect(rootHealth.body.redis).toBe("connected");

    expect(apiHealth.status).toBe(200);
    expect(apiHealth.body.status).toBe("ok");
    expect(apiHealth.body.redis).toBe("connected");
  });

  it("blocks concurrent PoW replay attacks while persisting complaint attachments without PII", async () => {
    const challengeRes = await request(app).get("/api/complaints/challenge");
    expect(challengeRes.status).toBe(200);
    const { seed, difficulty } = challengeRes.body;

    let nonce = 0;
    const prefix = "0".repeat(difficulty);
    while (true) {
      const digest = crypto
        .createHash("sha256")
        .update(seed + nonce.toString())
        .digest("hex");
      if (digest.startsWith(prefix)) break;
      nonce++;
    }

    // Fire 5 concurrent submissions reusing the exact same solved PoW challenge
    const payload = {
      seed,
      nonce: nonce.toString(),
      category: "PLATFORM_BUG",
      content: "Concurrent replay test with sanitized canvas screenshot.",
      attachments: [SAMPLE_BASE64_JPEG],
    };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post("/api/complaints/submit").send(payload)
      )
    );

    const successResponses = responses.filter((r) => r.status === 200);
    const rejectedResponses = responses.filter((r) => r.status === 400);

    expect(successResponses).toHaveLength(1);
    expect(rejectedResponses).toHaveLength(4);

    const saved = await prisma.complaint.findUnique({
      where: { trackingCode: successResponses[0]!.body.trackingCode },
    });
    expect(saved).not.toBeNull();
    expect(saved?.attachments).toEqual([SAMPLE_BASE64_JPEG]);
    expect(saved?.reportedDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("accepts null walletAddress on dossier edit, base64 images on achievements, null image on spotlights, and BUG_BOUNTY/CERT_DISCOUNT opportunity filters", async () => {
    const student = await prisma.user.create({
      data: {
        email: "dossier_student@sece.ac.in",
        name: "Dossier Operative",
        passwordHash: "hash",
        house: "BLUE",
        role: "STUDENT",
        points: 200,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "faculty_ops@sece.ac.in",
        name: "Prof. Cyber",
        passwordHash: "hash",
        house: "RED",
        role: "TEACHER",
      },
    });

    const studentToken = generateAccessToken(student.id, "STUDENT");
    const teacherToken = generateAccessToken(teacher.id, "TEACHER");

    // 1. ProfileEditorModal sends walletAddress: null
    const profilePatch = await request(app)
      .patch("/api/users/me/profile")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        bio: "Cloud & Kernel Security",
        workDomain: "Blue Team",
        walletAddress: null,
        skills: ["eBPF", "Rust"],
        workExperiences: [],
      });
    expect(profilePatch.status).toBe(200);

    // 2. Public profile returns live rankOverall and rankInHouse
    const profileGet = await request(app).get(`/api/users/${student.id}/profile`);
    expect(profileGet.status).toBe(200);
    expect(profileGet.body.rankOverall).toBe(1);
    expect(profileGet.body.rankInHouse).toBe(1);

    // 3. AchievementModal sends base64 JPEG evidence images
    const achRes = await request(app)
      .post("/api/users/me/achievements")
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        title: "1st Place National CTF",
        category: "CTF",
        position: "1st Place",
        date: "2026-10-15",
        images: [SAMPLE_BASE64_JPEG],
      });
    expect(achRes.status).toBe(201);
    expect(achRes.body.achievement.images).toHaveLength(1);

    // 4. SpotlightCompose sends image: null when no cover banner is uploaded
    const spotlightRes = await request(app)
      .post("/api/spotlights")
      .set("Cookie", `access_token=${teacherToken}`)
      .send({
        title: "SIH Hardware Track Victory",
        description: "Department team won national finals.",
        image: null,
        taggedStudentIds: [student.id],
      });
    expect(spotlightRes.status).toBe(201);

    // 5. OpportunityBoard filters BUG_BOUNTY and CERT_DISCOUNT
    const bugBountyRes = await request(app)
      .get("/api/opportunities?type=BUG_BOUNTY")
      .set("Cookie", `access_token=${studentToken}`);
    expect(bugBountyRes.status).toBe(200);

    const certDiscountRes = await request(app)
      .get("/api/opportunities?type=CERT_DISCOUNT")
      .set("Cookie", `access_token=${studentToken}`);
    expect(certDiscountRes.status).toBe(200);
  });

  it("verifies both approved achievements and certificates with zero PII leakage and blocks duplicate certificate approvals", async () => {
    const student = await prisma.user.create({
      data: {
        email: "private_student@sece.ac.in",
        rollNo: "24SY999",
        name: "Priya Raman",
        passwordHash: "secret_hash_value",
        house: "PURPLE",
        role: "STUDENT",
        points: 0,
      },
    });
    const admin = await prisma.user.create({
      data: {
        email: "admin_verify@sece.ac.in",
        name: "Admin",
        passwordHash: "hash",
        house: "RED",
        role: "ADMIN",
      },
    });

    const adminToken = generateAccessToken(admin.id, "ADMIN");

    const cert = await prisma.certificate.create({
      data: {
        userId: student.id,
        name: "CompTIA Security+",
        fileKey: "certs/secret-object-key-123",
        mimeType: "application/pdf",
        status: "UPLOADED",
      },
    });

    const ach = await prisma.achievement.create({
      data: {
        userId: student.id,
        title: "HTB University CTF Top 10",
        category: "CTF",
        position: "Top 10",
        date: new Date("2026-09-01"),
        status: "PENDING_VERIFICATION",
      },
    });

    // Approve both via batch /api/admin/approve, then replay the exact same request
    const approve1 = await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${adminToken}`)
      .send({ items: [cert.id, ach.id], action: "approve" });
    expect(approve1.status).toBe(200);

    const approveReplay = await request(app)
      .post("/api/admin/approve")
      .set("Cookie", `access_token=${adminToken}`)
      .send({ items: [cert.id, ach.id], action: "approve" });
    expect(approveReplay.status).toBe(200);

    // Points must be awarded ONCE (100 cert + 50 achievement = 150), NOT doubled on replay
    const updatedStudent = await prisma.user.findUnique({
      where: { id: student.id },
    });
    expect(updatedStudent?.points).toBe(150);

    // Verify public endpoint for BOTH achievement and certificate UUIDs
    const verifyAch = await request(app).get(
      `/api/integrations/verify/${ach.id}`
    );
    expect(verifyAch.status).toBe(200);
    expect(verifyAch.body.expectedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyAch.body.achievement.student).toBe("Priya Raman");
    expect(JSON.stringify(verifyAch.body)).not.toContain("private_student@sece.ac.in");
    expect(JSON.stringify(verifyAch.body)).not.toContain("24SY999");
    expect(JSON.stringify(verifyAch.body)).not.toContain(student.id);

    const verifyCert = await request(app).get(
      `/api/integrations/verify/${cert.id}`
    );
    expect(verifyCert.status).toBe(200);
    expect(verifyCert.body.recordType).toBe("CERTIFICATE");
    expect(verifyCert.body.expectedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(verifyCert.body)).not.toContain("certs/secret-object-key-123");
    expect(JSON.stringify(verifyCert.body)).not.toContain("private_student@sece.ac.in");
  });

  it("prevents linking another student's external handle and restores stock when a redemption is rejected", async () => {
    const [s1, s2, teacher] = await Promise.all([
      prisma.user.create({
        data: {
          email: "s1@sece.ac.in",
          name: "S1",
          passwordHash: "h",
          house: "RED",
          role: "STUDENT",
          points: 500,
        },
      }),
      prisma.user.create({
        data: {
          email: "s2@sece.ac.in",
          name: "S2",
          passwordHash: "h",
          house: "GREEN",
          role: "STUDENT",
          points: 500,
        },
      }),
      prisma.user.create({
        data: {
          email: "t1@sece.ac.in",
          name: "T1",
          passwordHash: "h",
          house: "BLUE",
          role: "TEACHER",
        },
      }),
    ]);

    const tS1 = generateAccessToken(s1.id, "STUDENT");
    const tS2 = generateAccessToken(s2.id, "STUDENT");
    const tTeacher = generateAccessToken(teacher.id, "TEACHER");

    const link1 = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${tS1}`)
      .send({ provider: "GITHUB", externalHandle: "OctoSec" });
    expect(link1.status).toBe(200);

    const link2Dup = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${tS2}`)
      .send({ provider: "GITHUB", externalHandle: "octosec" });
    expect(link2Dup.status).toBe(409);

    const perk = await prisma.perkItem.create({
      data: { name: "OD Pass", description: "1 day OD", cost: 200, quantityRemaining: 1 },
    });

    const redeemRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${tS1}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(redeemRes.status).toBe(200);

    const rejectRes = await request(app)
      .patch(`/api/admin/redemptions/${redeemRes.body.redemption.id}`)
      .set("Cookie", `access_token=${tTeacher}`)
      .send({ action: "reject" });
    expect(rejectRes.status).toBe(200);

    const [restoredPerk, refundedStudent] = await Promise.all([
      prisma.perkItem.findUnique({ where: { id: perk.id } }),
      prisma.user.findUnique({ where: { id: s1.id } }),
    ]);
    expect(restoredPerk?.quantityRemaining).toBe(1);
    expect(refundedStudent?.points).toBe(500);
  });
});
