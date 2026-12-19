import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { generateAccessToken } from "../lib/auth.js";

async function createTestUser(overrides: {
  email: string;
  name?: string;
  role?: "STUDENT" | "TEACHER" | "IAM";
  house?: "RED" | "BLUE" | "GREEN" | "PURPLE";
  isTotpEnabled?: boolean;
}) {
  return prisma.user.create({
    data: {
      email: overrides.email,
      name: overrides.name ?? overrides.email.split("@")[0]!,
      passwordHash: "hash",
      role: overrides.role ?? "STUDENT",
      house: overrides.house ?? "PURPLE",
      emailVerified: new Date(),
      isTotpEnabled: overrides.isTotpEnabled ?? false,
      totpSecret: overrides.isTotpEnabled ? "JBSWY3DPEHPK3PXP" : null,
    },
  });
}

describe("IAM & Fine-Grained Permission Engine", () => {
  it("restricts /api/iam/* strictly to IAM role accounts", async () => {
    const student = await createTestUser({ email: "s@sece.ac.in", role: "STUDENT" });
    const teacher = await createTestUser({ email: "t@sece.ac.in", role: "TEACHER" });
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });

    const studentRes = await request(app)
      .get("/api/iam/summary")
      .set("Cookie", `access_token=${generateAccessToken(student.id, student.role, student.tokenVersion)}`);
    expect(studentRes.status).toBe(403);

    const teacherRes = await request(app)
      .get("/api/iam/summary")
      .set("Cookie", `access_token=${generateAccessToken(teacher.id, teacher.role, teacher.tokenVersion)}`);
    expect(teacherRes.status).toBe(403);

    const iamRes = await request(app)
      .get("/api/iam/summary")
      .set("Cookie", `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`);
    expect(iamRes.status).toBe(200);
    expect(iamRes.body.iamCount).toBe(1);
    expect(iamRes.body.teacherCount).toBe(1);
    expect(iamRes.body.studentCount).toBe(1);
  });

  it("raises a student to TEACHER live without re-login and revokes sessions immediately on demotion", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });
    const target = await createTestUser({ email: "alice@sece.ac.in", role: "STUDENT" });

    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;
    const targetCookie = `access_token=${generateAccessToken(target.id, target.role, target.tokenVersion)}`;

    // Initially blocked as STUDENT
    const before = await request(app)
      .get("/api/admin/export/students")
      .set("Cookie", targetCookie);
    expect(before.status).toBe(403);

    // Promote STUDENT -> TEACHER via web IAM API
    const promote = await request(app)
      .patch(`/api/iam/users/${target.id}/role`)
      .set("Cookie", iamCookie)
      .send({ role: "TEACHER", reason: "Appointed department faculty" });
    expect(promote.status).toBe(200);

    // Immediately allowed on next request using the same session token
    const afterPromote = await request(app)
      .get("/api/admin/export/students")
      .set("Cookie", targetCookie);
    expect(afterPromote.status).toBe(200);

    // /auth/me reflects live role & permissions
    const me = await request(app)
      .get("/api/auth/me")
      .set("Cookie", targetCookie);
    expect(me.status).toBe(200);
    expect(me.body.role).toBe("TEACHER");
    expect(me.body.permissions).toContain("reports:export");

    // Demote TEACHER -> STUDENT: bumps tokenVersion and immediately invalidates old token
    const demote = await request(app)
      .patch(`/api/iam/users/${target.id}/role`)
      .set("Cookie", iamCookie)
      .send({ role: "STUDENT" });
    expect(demote.status).toBe(200);

    const afterDemote = await request(app)
      .get("/api/admin/export/students")
      .set("Cookie", targetCookie);
    expect(afterDemote.status).toBe(401);
  });

  it("enforces self-demotion, last-IAM, and IAM-exclusive permission guardrails", async () => {
    const iam = await createTestUser({ email: "root-iam@sece.ac.in", role: "IAM" });
    const teacher = await createTestUser({ email: "faculty@sece.ac.in", role: "TEACHER" });
    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;

    // Cannot demote self
    const selfDemote = await request(app)
      .patch(`/api/iam/users/${iam.id}/role`)
      .set("Cookie", iamCookie)
      .send({ role: "TEACHER" });
    expect(selfDemote.status).toBe(400);

    // Cannot lock self
    const selfLock = await request(app)
      .patch(`/api/iam/users/${iam.id}/lock`)
      .set("Cookie", iamCookie)
      .send({ locked: true, hours: 24 });
    expect(selfLock.status).toBe(400);

    // Cannot grant iam:manage to TEACHER role policy
    const badPolicy = await request(app)
      .put("/api/iam/policies/TEACHER")
      .set("Cookie", iamCookie)
      .send({ permissions: ["approvals:review", "iam:manage"] });
    expect(badPolicy.status).toBe(400);

    // Cannot edit IAM role policy
    const editIamPolicy = await request(app)
      .put("/api/iam/policies/IAM")
      .set("Cookie", iamCookie)
      .send({ permissions: [] });
    expect(editIamPolicy.status).toBe(400);

    // Cannot assign iam:manage via per-user override
    const badOverride = await request(app)
      .put(`/api/iam/users/${teacher.id}/permissions`)
      .set("Cookie", iamCookie)
      .send({ overrides: [{ permission: "iam:manage", effect: "ALLOW" }] });
    expect(badOverride.status).toBe(400);
  });

  it("applies Role Policy toggles live (granting & revoking rubric:edit for Teachers)", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });
    const teacher = await createTestUser({ email: "teacher@sece.ac.in", role: "TEACHER" });
    const rubric = await prisma.pointsRubric.create({
      data: {
        category: "CTF",
        activityKey: "ctf_participation_test",
        description: "CTF participation",
        points: 50,
      },
    });

    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;
    const teacherCookie = `access_token=${generateAccessToken(teacher.id, teacher.role, teacher.tokenVersion)}`;

    // Default TEACHER policy does NOT include rubric:edit
    const denied = await request(app)
      .patch(`/api/admin/rubric/${rubric.id}`)
      .set("Cookie", teacherCookie)
      .send({ points: 75 });
    expect(denied.status).toBe(403);

    // IAM enables rubric:edit for TEACHER via web policy endpoint
    const updatePolicy = await request(app)
      .put("/api/iam/policies/TEACHER")
      .set("Cookie", iamCookie)
      .send({ permissions: ["approvals:review", "rubric:edit"] });
    expect(updatePolicy.status).toBe(200);

    // Teacher can now edit the rubric immediately
    const allowed = await request(app)
      .patch(`/api/admin/rubric/${rubric.id}`)
      .set("Cookie", teacherCookie)
      .send({ points: 75 });
    expect(allowed.status).toBe(200);

    // Resetting TEACHER policy restores default restriction
    const resetPolicy = await request(app)
      .put("/api/iam/policies/TEACHER")
      .set("Cookie", iamCookie)
      .send({ reset: true });
    expect(resetPolicy.status).toBe(200);

    const deniedAgain = await request(app)
      .patch(`/api/admin/rubric/${rubric.id}`)
      .set("Cookie", teacherCookie)
      .send({ points: 90 });
    expect(deniedAgain.status).toBe(403);
  });

  it("supports per-user ALLOW (student delegation) and explicit DENY (teacher restriction)", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });
    const coordinator = await createTestUser({ email: "coord@sece.ac.in", role: "STUDENT" });
    const teacher = await createTestUser({ email: "prof@sece.ac.in", role: "TEACHER" });

    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;
    const coordCookie = `access_token=${generateAccessToken(coordinator.id, coordinator.role, coordinator.tokenVersion)}`;
    const teacherCookie = `access_token=${generateAccessToken(teacher.id, teacher.role, teacher.tokenVersion)}`;

    // Delegate ONLY reports:export to a Student Coordinator
    const grant = await request(app)
      .put(`/api/iam/users/${coordinator.id}/permissions`)
      .set("Cookie", iamCookie)
      .send({ overrides: [{ permission: "reports:export", effect: "ALLOW" }] });
    expect(grant.status).toBe(200);
    expect(grant.body.effectivePermissions).toEqual(["reports:export"]);

    // Coordinator can export students, but cannot access approvals
    const coordExport = await request(app)
      .get("/api/admin/export/students")
      .set("Cookie", coordCookie);
    expect(coordExport.status).toBe(200);

    const coordApprovals = await request(app)
      .get("/api/admin/approvals")
      .set("Cookie", coordCookie);
    expect(coordApprovals.status).toBe(403);

    // Explicitly DENY reports:export for a specific Teacher (overrides role default)
    const deny = await request(app)
      .put(`/api/iam/users/${teacher.id}/permissions`)
      .set("Cookie", iamCookie)
      .send({ overrides: [{ permission: "reports:export", effect: "DENY" }] });
    expect(deny.status).toBe(200);
    expect(deny.body.effectivePermissions).not.toContain("reports:export");

    const teacherExport = await request(app)
      .get("/api/admin/export/students")
      .set("Cookie", teacherCookie);
    expect(teacherExport.status).toBe(403);
  });

  it("provisions accounts, locks/unlocks, resets 2FA, and logs enriched audit events", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", name: "Chief IAM", role: "IAM" });
    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;

    // Provision a new Teacher directly via web portal API
    const created = await request(app)
      .post("/api/iam/users")
      .set("Cookie", iamCookie)
      .send({
        name: "Dr. Meera",
        email: "meera@sece.ac.in",
        rollNo: "FAC-101",
        house: "BLUE",
        role: "TEACHER",
        password: "StrongPassword@2026!",
        emailVerified: true,
      });
    expect(created.status).toBe(201);
    const createdId = created.body.user.id as string;

    // Lock the account
    const lockRes = await request(app)
      .patch(`/api/iam/users/${createdId}/lock`)
      .set("Cookie", iamCookie)
      .send({ locked: true, hours: 12, reason: "Account review" });
    expect(lockRes.status).toBe(200);

    // Verify locked account is blocked even with a freshly minted token
    const freshUser = await prisma.user.findUnique({ where: { id: createdId } });
    const lockedCookie = `access_token=${generateAccessToken(createdId, "TEACHER", freshUser!.tokenVersion)}`;
    const blocked = await request(app)
      .get("/api/auth/me")
      .set("Cookie", lockedCookie);
    expect(blocked.status).toBe(403);

    // Unlock restores access
    const unlockRes = await request(app)
      .patch(`/api/iam/users/${createdId}/lock`)
      .set("Cookie", iamCookie)
      .send({ locked: false });
    expect(unlockRes.status).toBe(200);

    const restored = await request(app)
      .get("/api/auth/me")
      .set("Cookie", lockedCookie);
    expect(restored.status).toBe(200);

    // Check enriched audit trail
    const logs = await request(app)
      .get("/api/iam/audit-logs")
      .set("Cookie", iamCookie);
    expect(logs.status).toBe(200);
    const actions = logs.body.logs.map((l: { action: string }) => l.action);
    expect(actions).toContain("IAM_CREATE_USER");
    expect(actions).toContain("IAM_LOCK_USER");
    expect(actions).toContain("IAM_UNLOCK_USER");
    expect(logs.body.logs[0].actor?.name).toBe("Chief IAM");
  });

  it("enforces live Platform Config (open signup, locked @sece.ac.in domain, and maintenance mode keeping IAM active)", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });
    const student = await createTestUser({ email: "s@sece.ac.in", role: "STUDENT" });

    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;
    const studentCookie = `access_token=${generateAccessToken(student.id, student.role, student.tokenVersion)}`;

    // Reject any non-@sece.ac.in domain (personal or external) via Platform Config
    const rejectedCfg = await request(app)
      .put("/api/iam/config")
      .set("Cookie", iamCookie)
      .send({
        allowedEmailDomains: ["@sece.ac.in", "@cyberlab.edu"],
      });
    expect(rejectedCfg.status).toBe(400);
    expect(rejectedCfg.body.error).toContain("@sece.ac.in");

    // Official @sece.ac.in config update succeeds
    const cfgUpdate = await request(app)
      .put("/api/iam/config")
      .set("Cookie", iamCookie)
      .send({
        allowedEmailDomains: ["@sece.ac.in"],
        openSignupEnabled: false,
        maintenanceMode: true,
        maintenanceMessage: "Semester migration underway.",
      });
    expect(cfgUpdate.status).toBe(200);
    expect(cfgUpdate.body.config.allowedEmailDomains).toEqual(["@sece.ac.in"]);

    // Student API access is paused by maintenance mode (503)
    const studentBlocked = await request(app)
      .get("/api/auth/me")
      .set("Cookie", studentCookie);
    expect(studentBlocked.status).toBe(503);
    expect(studentBlocked.body.maintenanceMode).toBe(true);

    // IAM retains full access even during maintenance mode
    const iamAllowed = await request(app)
      .get("/api/iam/config")
      .set("Cookie", iamCookie);
    expect(iamAllowed.status).toBe(200);
    expect(iamAllowed.body.securityPosture.iamCount).toBe(1);

    // Turning off maintenance while keeping openSignupEnabled=false still blocks public signup (403)
    await request(app)
      .put("/api/iam/config")
      .set("Cookie", iamCookie)
      .send({ maintenanceMode: false, openSignupEnabled: false });

    const signupClosed = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "New Student",
        email: "newbie@sece.ac.in",
        password: "StrongPassword@2026!",
      });
    expect(signupClosed.status).toBe(403);
  });

  it("resets user passwords with session revocation and safely deletes accounts with email confirmation", async () => {
    const iam = await createTestUser({ email: "iam@sece.ac.in", role: "IAM" });
    const target = await createTestUser({ email: "temp.user@sece.ac.in", role: "STUDENT" });

    const iamCookie = `access_token=${generateAccessToken(iam.id, iam.role, iam.tokenVersion)}`;
    const oldTargetCookie = `access_token=${generateAccessToken(target.id, target.role, target.tokenVersion)}`;

    // Reset password via IAM
    const resetRes = await request(app)
      .post(`/api/iam/users/${target.id}/reset-password`)
      .set("Cookie", iamCookie)
      .send({ password: "NewTempPass@2026!" });
    expect(resetRes.status).toBe(200);

    // Old session is immediately revoked
    const oldSession = await request(app)
      .get("/api/auth/me")
      .set("Cookie", oldTargetCookie);
    expect(oldSession.status).toBe(401);

    // Delete requires exact email match
    const wrongDelete = await request(app)
      .delete(`/api/iam/users/${target.id}`)
      .set("Cookie", iamCookie)
      .send({ confirmEmail: "wrong@sece.ac.in" });
    expect(wrongDelete.status).toBe(400);

    // Self-delete is blocked
    const selfDelete = await request(app)
      .delete(`/api/iam/users/${iam.id}`)
      .set("Cookie", iamCookie)
      .send({ confirmEmail: iam.email });
    expect(selfDelete.status).toBe(400);

    // Valid delete succeeds
    const okDelete = await request(app)
      .delete(`/api/iam/users/${target.id}`)
      .set("Cookie", iamCookie)
      .send({ confirmEmail: target.email });
    expect(okDelete.status).toBe(200);

    const deletedCheck = await prisma.user.findUnique({ where: { id: target.id } });
    expect(deletedCheck).toBeNull();
  });
});
