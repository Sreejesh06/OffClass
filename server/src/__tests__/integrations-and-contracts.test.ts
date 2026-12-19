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
        role: "IAM",
      },
    });

    const adminToken = generateAccessToken(admin.id, "IAM");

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

  it("shows pending and rejected certificates/achievements to the profile owner while hiding them from public visitors", async () => {
    const [owner, other] = await Promise.all([
      prisma.user.create({
        data: {
          email: "owner_status@sece.ac.in",
          name: "Status Owner",
          passwordHash: "h",
          house: "RED",
          role: "STUDENT",
        },
      }),
      prisma.user.create({
        data: {
          email: "other_viewer@sece.ac.in",
          name: "Other Viewer",
          passwordHash: "h",
          house: "BLUE",
          role: "STUDENT",
        },
      }),
    ]);

    await prisma.certificate.createMany({
      data: [
        { userId: owner.id, name: "Approved Cert", fileKey: "certs/a1", mimeType: "application/pdf", status: "APPROVED" },
        { userId: owner.id, name: "Pending Cert", fileKey: "certs/p1", mimeType: "application/pdf", status: "UPLOADED" },
        { userId: owner.id, name: "Rejected Cert", fileKey: "certs/r1", mimeType: "application/pdf", status: "REJECTED" },
      ],
    });

    await prisma.achievement.createMany({
      data: [
        { userId: owner.id, title: "Approved CTF", category: "CTF", position: "1st Place", date: new Date("2026-08-01"), status: "APPROVED", pointsAwarded: 50 },
        { userId: owner.id, title: "Pending Hackathon", category: "HACKATHON", position: "Finalist", date: new Date("2026-08-02"), status: "PENDING_VERIFICATION" },
        { userId: owner.id, title: "Rejected Entry", category: "OTHER", position: "Participant", date: new Date("2026-08-03"), status: "REJECTED" },
      ],
    });

    const ownerToken = generateAccessToken(owner.id, "STUDENT");
    const otherToken = generateAccessToken(other.id, "STUDENT");

    // 1. Public unauthenticated view sees APPROVED only
    const publicRes = await request(app).get(`/api/users/${owner.id}/profile`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.certificates.map((c: { name: string }) => c.name)).toEqual(["Approved Cert"]);
    expect(publicRes.body.achievements.map((a: { title: string }) => a.title)).toEqual(["Approved CTF"]);

    // 2. Another signed-in student also sees APPROVED only
    const otherRes = await request(app)
      .get(`/api/users/${owner.id}/profile`)
      .set("Cookie", `access_token=${otherToken}`);
    expect(otherRes.status).toBe(200);
    expect(otherRes.body.certificates.map((c: { name: string }) => c.name)).toEqual(["Approved Cert"]);
    expect(otherRes.body.achievements.map((a: { title: string }) => a.title)).toEqual(["Approved CTF"]);

    // 3. The owner sees Approved, Pending (UPLOADED / PENDING_VERIFICATION), and Rejected with statuses
    const ownerRes = await request(app)
      .get(`/api/users/${owner.id}/profile`)
      .set("Cookie", `access_token=${ownerToken}`);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.certificates).toHaveLength(3);
    expect(ownerRes.body.certificates.map((c: { status: string }) => c.status).sort()).toEqual([
      "APPROVED",
      "REJECTED",
      "UPLOADED",
    ]);
    expect(ownerRes.body.achievements).toHaveLength(3);
    expect(ownerRes.body.achievements.map((a: { status: string }) => a.status).sort()).toEqual([
      "APPROVED",
      "PENDING_VERIFICATION",
      "REJECTED",
    ]);
  });
});

describe("Public Credential & Profile Verification (/api/integrations/verify/:id)", () => {
  const PII_FORBIDDEN_KEYS = [
    "fileKey",
    "userId",
    "email",
    "rollNo",
    "passwordHash",
    "walletAddress",
    "totpSecret",
  ];

  function assertNoForbiddenPiiKeys(payload: unknown) {
    const serialized = JSON.stringify(payload);
    for (const key of PII_FORBIDDEN_KEYS) {
      expect(serialized).not.toContain(`"${key}"`);
    }
  }

  it("verifies approved Achievement & Certificate with uppercase UUID normalization, verificationMethod, and zero PII", async () => {
    const student = await prisma.user.create({
      data: {
        email: "verify_norm@sece.ac.in",
        rollNo: "24CY001",
        name: "Ananya Krishnan",
        passwordHash: "super_secret_pw_hash",
        walletAddress: "0x1111111111111111111111111111111111111111",
        totpSecret: "TOTP_SECRET_DO_NOT_LEAK",
        house: "GREEN",
        role: "STUDENT",
        points: 120,
      },
    });

    const ach = await prisma.achievement.create({
      data: {
        userId: student.id,
        title: "BSides Chennai 2nd Place",
        category: "CTF",
        position: "2nd Place",
        date: new Date("2026-11-10T00:00:00.000Z"),
        status: "APPROVED",
        pointsAwarded: 75,
      },
    });

    const cert = await prisma.certificate.create({
      data: {
        userId: student.id,
        name: "eJPTv2 Junior Penetration Tester",
        fileKey: "certs/private-object-key-ananya.pdf",
        mimeType: "application/pdf",
        status: "APPROVED",
      },
    });

    const expectedAchHash = crypto
      .createHash("sha256")
      .update(`${ach.id}:${student.id}:${ach.title}:75`)
      .digest("hex");
    const expectedCertHash = crypto
      .createHash("sha256")
      .update("certs/private-object-key-ananya.pdf")
      .digest("hex");

    const achRes = await request(app).get(
      `/api/integrations/verify/${ach.id.toUpperCase()}`
    );
    expect(achRes.status).toBe(200);
    expect(achRes.body.recordType).toBe("ACHIEVEMENT");
    expect(achRes.body.achievement).toMatchObject({
      id: ach.id,
      title: "BSides Chennai 2nd Place",
      category: "CTF",
      student: "Ananya Krishnan",
      house: "GREEN",
    });
    expect(achRes.body.expectedHash).toBe(expectedAchHash);
    expect(["DATABASE_HASH", "DATABASE_AND_ONCHAIN"]).toContain(
      achRes.body.verificationMethod
    );
    assertNoForbiddenPiiKeys(achRes.body);
    expect(JSON.stringify(achRes.body)).not.toContain(student.id);
    expect(JSON.stringify(achRes.body)).not.toContain("verify_norm@sece.ac.in");
    expect(JSON.stringify(achRes.body)).not.toContain("24CY001");
    expect(JSON.stringify(achRes.body)).not.toContain("TOTP_SECRET_DO_NOT_LEAK");

    const certRes = await request(app).get(
      `/api/integrations/verify/${cert.id.toUpperCase()}`
    );
    expect(certRes.status).toBe(200);
    expect(certRes.body.recordType).toBe("CERTIFICATE");
    expect(certRes.body.achievement).toMatchObject({
      id: cert.id,
      title: "eJPTv2 Junior Penetration Tester",
      category: "CERTIFICATION",
      student: "Ananya Krishnan",
      house: "GREEN",
    });
    expect(certRes.body.expectedHash).toBe(expectedCertHash);
    expect(["DATABASE_HASH", "DATABASE_AND_ONCHAIN"]).toContain(
      certRes.body.verificationMethod
    );
    assertNoForbiddenPiiKeys(certRes.body);
    expect(JSON.stringify(certRes.body)).not.toContain(
      "certs/private-object-key-ananya.pdf"
    );
    expect(JSON.stringify(certRes.body)).not.toContain(student.id);
  });

  it("rejects non-UUID and oversized inputs with 400 Invalid credential UUID", async () => {
    const invalidInputs = [
      "not-a-uuid",
      "12345",
      `${"a".repeat(65)}`,
      "550e8400-e29b-41d4-a716-44665544000z",
    ];

    for (const badId of invalidInputs) {
      const res = await request(app).get(
        `/api/integrations/verify/${encodeURIComponent(badId)}`
      );
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Invalid credential UUID" });
    }
  });

  it("blocks unapproved and rejected achievements and certificates with clear messages", async () => {
    const student = await prisma.user.create({
      data: {
        email: "status_gate@sece.ac.in",
        name: "Gate Student",
        passwordHash: "hash",
        house: "BLUE",
        role: "STUDENT",
      },
    });

    const [pendingAch, rejectedAch, uploadedCert, pendingCert, rejectedCert] =
      await Promise.all([
        prisma.achievement.create({
          data: {
            userId: student.id,
            title: "Pending CTF",
            category: "CTF",
            position: "Participant",
            date: new Date("2026-10-01"),
            status: "PENDING_VERIFICATION",
          },
        }),
        prisma.achievement.create({
          data: {
            userId: student.id,
            title: "Rejected CTF",
            category: "CTF",
            position: "Participant",
            date: new Date("2026-10-02"),
            status: "REJECTED",
          },
        }),
        prisma.certificate.create({
          data: {
            userId: student.id,
            name: "Uploaded Cert",
            fileKey: "certs/uploaded-1.pdf",
            mimeType: "application/pdf",
            status: "UPLOADED",
          },
        }),
        prisma.certificate.create({
          data: {
            userId: student.id,
            name: "Pending Cert",
            fileKey: "certs/pending-1.pdf",
            mimeType: "application/pdf",
            status: "PENDING_VERIFICATION",
          },
        }),
        prisma.certificate.create({
          data: {
            userId: student.id,
            name: "Rejected Cert",
            fileKey: "certs/rejected-1.pdf",
            mimeType: "application/pdf",
            status: "REJECTED_INVALID",
          },
        }),
      ]);

    const resPendingAch = await request(app).get(
      `/api/integrations/verify/${pendingAch.id}`
    );
    expect(resPendingAch.status).toBe(400);
    expect(resPendingAch.body.error).toContain("is not yet approved");

    const resRejectedAch = await request(app).get(
      `/api/integrations/verify/${rejectedAch.id}`
    );
    expect(resRejectedAch.status).toBe(400);
    expect(resRejectedAch.body.error).toContain("was not approved");

    for (const certId of [uploadedCert.id, pendingCert.id]) {
      const resPendingCert = await request(app).get(
        `/api/integrations/verify/${certId}`
      );
      expect(resPendingCert.status).toBe(400);
      expect(resPendingCert.body.error).toContain("is not yet approved");
    }

    const resRejectedCert = await request(app).get(
      `/api/integrations/verify/${rejectedCert.id}`
    );
    expect(resRejectedCert.status).toBe(400);
    expect(resRejectedCert.body.error).toContain("was not approved");
  });

  it("resolves STUDENT User.id as PROFILE with sorted approved credentials, deterministic hash, and zero PII", async () => {
    const student = await prisma.user.create({
      data: {
        email: "profile_verify@sece.ac.in",
        rollNo: "24CY042",
        name: "Vikramaditya Rao",
        passwordHash: "secret_pw",
        walletAddress: "0x2222222222222222222222222222222222222222",
        totpSecret: "SECRET_TOTP",
        house: "RED",
        role: "STUDENT",
        points: 780,
      },
    });

    await prisma.profileLink.createMany({
      data: [
        { userId: student.id, provider: "GITHUB", externalHandle: "vikram-sec", verified: true },
        { userId: student.id, provider: "LEETCODE", externalHandle: "vikram_lc", verified: false },
      ],
    });

    const olderAch = await prisma.achievement.create({
      data: {
        userId: student.id,
        title: "Older Approved Achievement",
        category: "HACKATHON",
        position: "Winner",
        date: new Date("2026-08-01T00:00:00.000Z"),
        status: "APPROVED",
        pointsAwarded: 100,
      },
    });
    const newerAch = await prisma.achievement.create({
      data: {
        userId: student.id,
        title: "Newer Approved Achievement",
        category: "CTF",
        position: "1st Place",
        date: new Date("2026-10-15T00:00:00.000Z"),
        status: "APPROVED",
        pointsAwarded: 150,
      },
    });
    await prisma.achievement.create({
      data: {
        userId: student.id,
        title: "Hidden Pending Achievement",
        category: "CTF",
        position: "Finalist",
        date: new Date("2026-12-01T00:00:00.000Z"),
        status: "PENDING_VERIFICATION",
      },
    });

    const approvedCert = await prisma.certificate.create({
      data: {
        userId: student.id,
        name: "OSCP Certified",
        fileKey: "certs/vikram-oscp.pdf",
        mimeType: "application/pdf",
        status: "APPROVED",
        createdAt: new Date("2026-09-10T00:00:00.000Z"),
      },
    });
    await prisma.certificate.create({
      data: {
        userId: student.id,
        name: "Hidden Rejected Cert",
        fileKey: "certs/vikram-rejected.pdf",
        mimeType: "application/pdf",
        status: "REJECTED",
      },
    });

    const sortedApprovedIds = [olderAch.id, newerAch.id, approvedCert.id].sort();
    const expectedProfileHash = crypto
      .createHash("sha256")
      .update(`${student.id}:RED:780:${sortedApprovedIds.join(",")}`)
      .digest("hex");

    const res = await request(app).get(
      `/api/integrations/verify/${student.id.toUpperCase()}`
    );
    expect(res.status).toBe(200);
    expect(res.body.recordType).toBe("PROFILE");
    expect(res.body.expectedHash).toBe(expectedProfileHash);
    expect(res.body.verificationMethod).toBe("DATABASE_HASH");
    expect(res.body.txHash).toBeNull();
    expect(res.body.isAnchored).toBe(false);
    expect(res.body.onChainVerified).toBeNull();

    expect(res.body.profile).toMatchObject({
      id: student.id,
      name: "Vikramaditya Rao",
      house: "RED",
      points: 780,
      approvedAchievementsCount: 2,
      approvedCertificatesCount: 1,
      linkedPlatformsCount: 1,
    });

    expect(res.body.achievement).toMatchObject({
      id: student.id,
      title: "Vikramaditya Rao · Student Profile",
      category: "PROFILE",
      student: "Vikramaditya Rao",
      house: "RED",
    });

    // Sorted by date desc (newerAch -> approvedCert -> olderAch)
    expect(res.body.credentials.map((c: { id: string }) => c.id)).toEqual([
      newerAch.id,
      approvedCert.id,
      olderAch.id,
    ]);
    for (const cred of res.body.credentials) {
      expect(cred.expectedHash).toMatch(/^[0-9a-f]{64}$/);
    }

    assertNoForbiddenPiiKeys(res.body);
    const bodyJson = JSON.stringify(res.body);
    expect(bodyJson).not.toContain("profile_verify@sece.ac.in");
    expect(bodyJson).not.toContain("24CY042");
    expect(bodyJson).not.toContain("secret_pw");
    expect(bodyJson).not.toContain("SECRET_TOTP");
    expect(bodyJson).not.toContain("certs/vikram-oscp.pdf");
    expect(bodyJson).not.toContain("Hidden Pending Achievement");
    expect(bodyJson).not.toContain("Hidden Rejected Cert");
  });

  it("resolves STUDENT User.id with 0 approved credentials to PROFILE with empty credentials array and rejects TEACHER/IAM IDs with 404", async () => {
    const [emptyStudent, teacher, iamUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: "empty_profile@sece.ac.in",
          name: "Empty Profile Student",
          passwordHash: "hash",
          house: "PURPLE",
          role: "STUDENT",
          points: 50,
        },
      }),
      prisma.user.create({
        data: {
          email: "teacher_noverify@sece.ac.in",
          name: "Faculty Member",
          passwordHash: "hash",
          house: "BLUE",
          role: "TEACHER",
        },
      }),
      prisma.user.create({
        data: {
          email: "iam_noverify@sece.ac.in",
          name: "IAM Admin",
          passwordHash: "hash",
          house: "RED",
          role: "IAM",
        },
      }),
    ]);

    // Pending items must not count as approved credentials
    await prisma.achievement.create({
      data: {
        userId: emptyStudent.id,
        title: "Unapproved Item",
        category: "CTF",
        position: "Participant",
        date: new Date("2026-11-01"),
        status: "PENDING_VERIFICATION",
      },
    });

    const expectedEmptyHash = crypto
      .createHash("sha256")
      .update(`${emptyStudent.id}:PURPLE:50:`)
      .digest("hex");

    const studentRes = await request(app).get(
      `/api/integrations/verify/${emptyStudent.id}`
    );
    expect(studentRes.status).toBe(200);
    expect(studentRes.body.recordType).toBe("PROFILE");
    expect(studentRes.body.credentials).toEqual([]);
    expect(studentRes.body.expectedHash).toBe(expectedEmptyHash);
    expect(studentRes.body.profile).toMatchObject({
      id: emptyStudent.id,
      approvedAchievementsCount: 0,
      approvedCertificatesCount: 0,
    });

    for (const nonStudentId of [teacher.id, iamUser.id, crypto.randomUUID()]) {
      const nonStudentRes = await request(app).get(
        `/api/integrations/verify/${nonStudentId}`
      );
      expect(nonStudentRes.status).toBe(404);
      expect(nonStudentRes.body).toEqual({ error: "Achievement not found" });
    }
  });
});
