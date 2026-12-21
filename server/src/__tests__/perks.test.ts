import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { getFairHouseStandings } from "../lib/houseStandings.js";
import {
  DEFAULT_DEPARTMENT_PERKS,
  RETIRED_DEFAULT_PERK_NAMES,
  ensureDefaultPerksSeeded,
} from "../lib/defaultPerks.js";
import crypto from "crypto";
import jwt from "jsonwebtoken";

const generateToken = (userId: string, role: string = "STUDENT") => {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET || "super_secret_fallback_key", {
    expiresIn: "15m",
  });
};

const formatDateUtcOffset = (daysOffset: number): string => {
  const date = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
};

describe("Redemptions Concurrency", () => {
  it("should prevent double-spending when 2 concurrent requests hit a limited stock item", async () => {
    // 1. Setup User with 500 points
    const user = await prisma.user.create({
      data: {
        email: "test_redeem@example.com",
        passwordHash: "hash",
        name: "Test User",
        house: "RED",
        points: 500,
      },
    });

    // 2. Setup Item with Cost 200, Stock 1
    const item = await prisma.perkItem.create({
      data: {
        name: "Limited Edition Badge",
        cost: 200,
        quantityRemaining: 1, // Only 1 in stock!
      },
    });

    const token = generateToken(user.id);
    const idempotencyKey1 = crypto.randomUUID();
    const idempotencyKey2 = crypto.randomUUID(); // different keys to simulate user clicking twice quickly or trying to bypass

    // 3. Fire concurrent requests
    const req1 = request(app)
      .post(`/api/perks/${item.id}/redeem`)
      .set("Cookie", `access_token=${token}`)
      .send({ idempotencyKey: idempotencyKey1 });

    const req2 = request(app)
      .post(`/api/perks/${item.id}/redeem`)
      .set("Cookie", `access_token=${token}`)
      .send({ idempotencyKey: idempotencyKey2 });

    const [res1, res2] = await Promise.all([req1, req2]);

    // 4. Assert only one succeeded
    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 400]); // One success, one fails due to 'Item out of stock'

    const errorRes = res1.status === 400 ? res1 : res2;
    expect(errorRes.body.error).toBe("Item out of stock");

    // 5. Verify DB state is exact
    const finalUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(finalUser?.points).toBe(300); // Only deducted once!

    const finalItem = await prisma.perkItem.findUnique({ where: { id: item.id } });
    expect(finalItem?.quantityRemaining).toBe(0); // Never goes below 0

    const redemptions = await prisma.redemption.findMany({ where: { userId: user.id } });
    expect(redemptions.length).toBe(1);

    const txs = await prisma.pointsTransaction.findMany({ where: { userId: user.id } });
    expect(txs.length).toBe(1);
    expect(txs[0]!.delta).toBe(-200);
  });
});

describe("Perks Catalog & Claim Details", () => {
  it("validates requiresSchedule claims and surfaces schedule details in student, admin, and ticket views", async () => {
    const student = await prisma.user.create({
      data: {
        email: "od_student@sece.ac.in",
        rollNo: "24CY001",
        passwordHash: "hash",
        name: "Maya Rao",
        house: "BLUE",
        points: 500,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "od_teacher@sece.ac.in",
        passwordHash: "hash",
        name: "Prof. Lin",
        role: "TEACHER",
        house: "BLUE",
        points: 0,
      },
    });

    const odPerk = await prisma.perkItem.create({
      data: {
        name: "Half-Day On-Duty (OD) Pass",
        category: "ON_DUTY",
        cost: 150,
        quantityRemaining: 10,
        claimLimit: 3,
        requiresSchedule: true,
        imageUrl: "/assets/perks/od-half-day.jpg",
      },
    });

    const studentToken = generateToken(student.id, "STUDENT");
    const teacherToken = generateToken(teacher.id, "TEACHER");

    // Missing schedule fields -> 400
    const missingRes = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.error).toBe(
      "Select a valid date, session slot, and brief reason to claim this pass."
    );

    // Past date -> 400
    const pastRes = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: formatDateUtcOffset(-3),
        sessionSlot: "FORENOON",
        claimNote: "Regional CTF finals",
      });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error).toBe(
      "Select a valid date, session slot, and brief reason to claim this pass."
    );

    // Missing/too-short claim note -> 400
    const shortNoteRes = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: formatDateUtcOffset(5),
        sessionSlot: "FORENOON",
        claimNote: "hi",
      });
    expect(shortNoteRes.status).toBe(400);

    // Valid claim -> 200
    const validDate = formatDateUtcOffset(5);
    const idempotencyKey = crypto.randomUUID();
    const okRes = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey,
        requestedDate: validDate,
        sessionSlot: "AFTERNOON",
        claimNote: "Department lab sprint",
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.remainingPoints).toBe(350);
    expect(okRes.body.redemption.requestedDate).toBe(validDate);
    expect(okRes.body.redemption.sessionSlot).toBe("AFTERNOON");
    expect(okRes.body.redemption.claimNote).toBe("Department lab sprint");

    // Reusing same idempotencyKey for a different perk -> 409
    const otherPerk = await prisma.perkItem.create({
      data: { name: "Priority Seat", cost: 100, category: "LAB_ACCESS" },
    });
    const conflictKeyRes = await request(app)
      .post(`/api/perks/${otherPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey });
    expect(conflictKeyRes.status).toBe(409);

    // GET /api/perks surfaces claimedByMeCount & myRedemptions
    const listRes = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(listRes.status).toBe(200);
    const odInList = listRes.body.items.find((i: any) => i.id === odPerk.id);
    expect(odInList.claimedByMeCount).toBe(1);
    expect(listRes.body.myRedemptions.length).toBe(1);
    expect(listRes.body.myRedemptions[0].requestedDate).toBe(validDate);
    expect(listRes.body.myRedemptions[0].perkItem.category).toBe("ON_DUTY");

    // GET /api/admin/redemptions surfaces schedule fields and enriched user/perk info
    const queueRes = await request(app)
      .get("/api/admin/redemptions")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.redemptions.length).toBe(1);
    const queued = queueRes.body.redemptions[0];
    expect(queued.user.rollNo).toBe("24CY001");
    expect(queued.perkItem.category).toBe("ON_DUTY");
    expect(queued.requestedDate).toBe(validDate);
    expect(queued.sessionSlot).toBe("AFTERNOON");
    expect(queued.claimNote).toBe("Department lab sprint");

    // Teacher fulfills with reviewerNote
    const fulfillRes = await request(app)
      .patch(`/api/admin/redemptions/${queued.id}`)
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ action: "fulfill", reviewerNote: "Approved for afternoon lab block." });
    expect(fulfillRes.status).toBe(200);

    // Ticket surfaces new fields including reviewerNote
    const ticketRes = await request(app)
      .get(`/api/perks/ticket/${okRes.body.ticketCode}`)
      .set("Cookie", `access_token=${studentToken}`);
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.body.valid).toBe(true);
    expect(ticketRes.body.ticket.perkCategory).toBe("ON_DUTY");
    expect(ticketRes.body.ticket.cost).toBe(150);
    expect(ticketRes.body.ticket.requestedDate).toBe(validDate);
    expect(ticketRes.body.ticket.sessionSlot).toBe("AFTERNOON");
    expect(ticketRes.body.ticket.claimNote).toBe("Department lab sprint");
    expect(ticketRes.body.ticket.reviewerNote).toBe("Approved for afternoon lab block.");

    // Student notification includes reviewerNote
    const notifications = await prisma.notification.findMany({
      where: { userId: student.id },
    });
    expect(notifications.some((n) => n.message.includes("Approved for afternoon lab block."))).toBe(
      true
    );
  });

  it("enforces claimLimit per current term and resets after a term reset", async () => {
    const student = await prisma.user.create({
      data: {
        email: "limit_student@sece.ac.in",
        passwordHash: "hash",
        name: "Arjun Dev",
        house: "GREEN",
        points: 1000,
      },
    });
    const admin = await prisma.user.create({
      data: {
        email: "limit_iam@sece.ac.in",
        passwordHash: "hash",
        name: "IAM Lead",
        role: "IAM",
        house: "PURPLE",
        points: 0,
      },
    });
    const perk = await prisma.perkItem.create({
      data: {
        name: "Full-Day Personal Academic Leave",
        category: "LEAVE",
        cost: 200,
        quantityRemaining: 10,
        claimLimit: 1,
        requiresSchedule: false,
      },
    });

    const studentToken = generateToken(student.id, "STUDENT");
    const adminToken = generateToken(admin.id, "IAM");

    // First claim succeeds
    const firstRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(firstRes.status).toBe(200);

    // Second claim in same term is blocked by claimLimit
    const secondRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(secondRes.status).toBe(400);
    expect(secondRes.body.error).toContain("maximum claim limit (1)");

    const listBeforeReset = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(listBeforeReset.body.items[0].claimedByMeCount).toBe(1);

    // Wait briefly so the term reset timestamp is strictly after the first redemption
    await new Promise((r) => setTimeout(r, 20));
    const resetRes = await request(app)
      .post("/api/admin/term/reset")
      .set("Cookie", `access_token=${adminToken}`)
      .send({ termName: "Spring 2027" });
    expect(resetRes.status).toBe(200);

    // Restore points in new term and confirm claimedByMeCount reset to 0 and claiming works again
    await prisma.user.update({ where: { id: student.id }, data: { points: 500 } });

    const listAfterReset = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(listAfterReset.body.items[0].claimedByMeCount).toBe(0);

    const newTermClaim = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(newTermClaim.status).toBe(200);
  });

  it("supports student self-cancellation with refund, stock restore, claimLimit slot freed, and unchanged House Cup rawPoints", async () => {
    const student = await prisma.user.create({
      data: {
        email: "cancel_student@sece.ac.in",
        passwordHash: "hash",
        name: "Nila Sen",
        house: "PURPLE",
        points: 500,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "cancel_teacher@sece.ac.in",
        passwordHash: "hash",
        name: "Prof. K",
        role: "TEACHER",
        house: "PURPLE",
        points: 0,
      },
    });
    const perk = await prisma.perkItem.create({
      data: {
        name: "Placement Referral",
        category: "CAREER",
        cost: 300,
        quantityRemaining: 2,
        claimLimit: 1,
        requiresSchedule: false,
      },
    });

    const studentToken = generateToken(student.id, "STUDENT");
    const teacherToken = generateToken(teacher.id, "TEACHER");

    const beforeStandings = await getFairHouseStandings();
    const purpleBefore = beforeStandings.standings.find((h) => h.house === "PURPLE")!.rawPoints;
    expect(purpleBefore).toBe(500);

    // Claim the perk
    const claimRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(claimRes.status).toBe(200);
    const claimId = claimRes.body.redemption.id;

    // House Cup rawPoints stays 500 while pending
    const duringStandings = await getFairHouseStandings();
    const purpleDuring = duringStandings.standings.find((h) => h.house === "PURPLE")!.rawPoints;
    expect(purpleDuring).toBe(500);

    // Cancel pending claim
    const cancelRes = await request(app)
      .post(`/api/perks/claims/${claimId}/cancel`)
      .set("Cookie", `access_token=${studentToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.refundedPoints).toBe(300);
    expect(cancelRes.body.remainingPoints).toBe(500);

    // Verify DB state: refunded points, restored stock, REJECTED with reviewerNote
    const userAfter = await prisma.user.findUnique({ where: { id: student.id } });
    expect(userAfter?.points).toBe(500);

    const perkAfter = await prisma.perkItem.findUnique({ where: { id: perk.id } });
    expect(perkAfter?.quantityRemaining).toBe(2);

    const cancelledRow = await prisma.redemption.findUnique({ where: { id: claimId } });
    expect(cancelledRow?.status).toBe("REJECTED");
    expect(cancelledRow?.reviewerNote).toBe("Cancelled by student before review");

    // House Cup rawPoints remains unchanged after refund
    const afterStandings = await getFairHouseStandings();
    const purpleAfter = afterStandings.standings.find((h) => h.house === "PURPLE")!.rawPoints;
    expect(purpleAfter).toBe(500);

    // Cancelling an already REJECTED claim returns 409
    const doubleCancel = await request(app)
      .post(`/api/perks/claims/${claimId}/cancel`)
      .set("Cookie", `access_token=${studentToken}`);
    expect(doubleCancel.status).toBe(409);

    // claimLimit slot is freed, so student can claim again
    const reclaimRes = await request(app)
      .post(`/api/perks/${perk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(reclaimRes.status).toBe(200);

    // Once FULFILLED, cancelling returns 409
    const fulfillRes = await request(app)
      .patch(`/api/admin/redemptions/${reclaimRes.body.redemption.id}`)
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ action: "fulfill" });
    expect(fulfillRes.status).toBe(200);

    const cancelFulfilled = await request(app)
      .post(`/api/perks/claims/${reclaimRes.body.redemption.id}/cancel`)
      .set("Cookie", `access_token=${studentToken}`);
    expect(cancelFulfilled.status).toBe(409);
  });

  it("shows paused perks only to perks:manage staff and rejects claiming inactive perks with 404", async () => {
    const student = await prisma.user.create({
      data: {
        email: "vis_student@sece.ac.in",
        passwordHash: "hash",
        name: "Sam Student",
        house: "RED",
        points: 500,
      },
    });
    const admin = await prisma.user.create({
      data: {
        email: "vis_iam@sece.ac.in",
        passwordHash: "hash",
        name: "Admin IAM",
        role: "IAM",
        house: "RED",
        points: 0,
      },
    });

    const activePerk = await prisma.perkItem.create({
      data: { name: "Active Perk", cost: 100, isActive: true },
    });
    const pausedPerk = await prisma.perkItem.create({
      data: { name: "Paused Perk", cost: 50, isActive: false },
    });

    const studentToken = generateToken(student.id, "STUDENT");
    const adminToken = generateToken(admin.id, "IAM");

    const studentList = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(studentList.status).toBe(200);
    expect(studentList.body.items.map((i: any) => i.id)).toEqual([activePerk.id]);

    const adminList = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.items.map((i: any) => i.id)).toEqual([activePerk.id, pausedPerk.id]);

    const claimInactive = await request(app)
      .post(`/api/perks/${pausedPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({ idempotencyKey: crypto.randomUUID() });
    expect(claimInactive.status).toBe(404);
  });

  it("seeds the 4 default OD and Free Leave passes idempotently via advisory lock", async () => {
    await ensureDefaultPerksSeeded({ force: true });
    await ensureDefaultPerksSeeded({ force: true });

    const perks = await prisma.perkItem.findMany({ orderBy: { cost: "asc" } });
    expect(perks.length).toBe(4);
    expect(perks.length).toBe(DEFAULT_DEPARTMENT_PERKS.length);
    expect(perks.map((p) => p.name)).toEqual(DEFAULT_DEPARTMENT_PERKS.map((p) => p.name));
  });

  it("retires deprecated default perks and renames legacy leave passes on already-seeded databases", async () => {
    const student = await prisma.user.create({
      data: {
        email: "legacy_perk_student@sece.ac.in",
        passwordHash: "hash",
        name: "Legacy Student",
        role: "STUDENT",
        house: "BLUE",
        points: 800,
      },
    });
    const admin = await prisma.user.create({
      data: {
        email: "legacy_perk_admin@sece.ac.in",
        passwordHash: "hash",
        name: "Legacy Admin",
        role: "IAM",
        house: "RED",
        points: 0,
      },
    });

    const [unredeemedRetiredName, redeemedRetiredName] = RETIRED_DEFAULT_PERK_NAMES;
    await prisma.perkItem.create({
      data: {
        name: unredeemedRetiredName,
        description: "Old workshop seat perk",
        category: "LAB_ACCESS",
        cost: 100,
        quantityRemaining: 50,
        claimLimit: 3,
        requiresSchedule: false,
        imageUrl: "/assets/perks/ctf-priority-slot.jpg",
        isActive: true,
      },
    });
    const redeemedRetired = await prisma.perkItem.create({
      data: {
        name: redeemedRetiredName,
        description: "Old career referral perk",
        category: "CAREER",
        cost: 600,
        quantityRemaining: 14,
        claimLimit: 1,
        requiresSchedule: false,
        imageUrl: "/assets/perks/placement-referral.jpg",
        isActive: true,
      },
    });
    await prisma.perkItem.create({
      data: {
        name: "Half-Day On-Duty (OD) Pass",
        description: "Half-day OD pass",
        category: "ON_DUTY",
        cost: 150,
        quantityRemaining: 60,
        claimLimit: 3,
        requiresSchedule: true,
        imageUrl: "/assets/perks/od-half-day.jpg",
        isActive: true,
      },
    });
    const halfLeave = await prisma.perkItem.create({
      data: {
        name: "Half-Day Flex Leave Pass",
        description: "Old flex leave label",
        category: "LEAVE",
        cost: 220,
        quantityRemaining: 35,
        claimLimit: 2,
        requiresSchedule: true,
        imageUrl: "/assets/perks/leave-flex.jpg",
        isActive: true,
      },
    });
    await prisma.perkItem.create({
      data: {
        name: "Full-Day On-Duty (OD) Pass",
        description: "Full-day OD pass",
        category: "ON_DUTY",
        cost: 280,
        quantityRemaining: 40,
        claimLimit: 2,
        requiresSchedule: true,
        imageUrl: "/assets/perks/od-full-day.jpg",
        isActive: true,
      },
    });
    const fullLeave = await prisma.perkItem.create({
      data: {
        name: "Full-Day Personal Academic Leave",
        description: "Old personal academic leave label",
        category: "LEAVE",
        cost: 400,
        quantityRemaining: 25,
        claimLimit: 1,
        requiresSchedule: true,
        imageUrl: "/assets/perks/leave-full-day.jpg",
        isActive: true,
      },
    });

    const historicalRedemption = await prisma.redemption.create({
      data: {
        userId: student.id,
        perkItemId: redeemedRetired.id,
        idempotencyKey: crypto.randomUUID(),
        status: "FULFILLED",
      },
    });

    await ensureDefaultPerksSeeded({ force: true });

    // Unredeemed retired perk is deleted.
    const deletedRow = await prisma.perkItem.findFirst({
      where: { name: unredeemedRetiredName },
    });
    expect(deletedRow).toBeNull();

    // Redeemed retired perk is deactivated in place so historical FK stays intact.
    const deactivatedRow = await prisma.perkItem.findUnique({
      where: { id: redeemedRetired.id },
    });
    expect(deactivatedRow).not.toBeNull();
    expect(deactivatedRow!.isActive).toBe(false);

    // Legacy leave rows are renamed in place preserving IDs.
    const renamedHalf = await prisma.perkItem.findUnique({ where: { id: halfLeave.id } });
    const renamedFull = await prisma.perkItem.findUnique({ where: { id: fullLeave.id } });
    expect(renamedHalf?.name).toBe("Half-Day Free Leave Pass");
    expect(renamedFull?.name).toBe("Full-Day Free Leave Pass");

    // Both student and IAM staff see only the 4 OD and Free Leave passes.
    const studentToken = generateToken(student.id, "STUDENT");
    const adminToken = generateToken(admin.id, "IAM");

    const studentRes = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(studentRes.status).toBe(200);
    expect(studentRes.body.items.map((p: any) => p.name)).toEqual(
      DEFAULT_DEPARTMENT_PERKS.map((p) => p.name),
    );
    expect(studentRes.body.myRedemptions.map((r: any) => r.id)).toContain(
      historicalRedemption.id,
    );

    const adminRes = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.items.map((p: any) => p.name)).toEqual(
      DEFAULT_DEPARTMENT_PERKS.map((p) => p.name),
    );
  });

  it("returns reviewerName, reviewerNote, refund ledger reason, case-insensitive ticket lookup, and admin status filters", async () => {
    const student = await prisma.user.create({
      data: {
        email: "review_student@sece.ac.in",
        rollNo: "24CY042",
        passwordHash: "hash",
        name: "Riya Nair",
        house: "GREEN",
        points: 600,
      },
    });
    const teacher = await prisma.user.create({
      data: {
        email: "review_teacher@sece.ac.in",
        passwordHash: "hash",
        name: "Dr. Kavitha Rao",
        role: "TEACHER",
        house: "GREEN",
        points: 0,
      },
    });
    const odPerk = await prisma.perkItem.create({
      data: {
        name: "Full-Day On-Duty (OD) Pass",
        category: "ON_DUTY",
        cost: 280,
        quantityRemaining: 5,
        claimLimit: 2,
        requiresSchedule: true,
      },
    });

    const studentToken = generateToken(student.id, "STUDENT");
    const teacherToken = generateToken(teacher.id, "TEACHER");

    // 1. Student submits first OD claim
    const firstDate = formatDateUtcOffset(6);
    const firstClaim = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: firstDate,
        sessionSlot: "FULL_DAY",
        claimNote: "Inter-college CTF qualifier",
      });
    expect(firstClaim.status).toBe(200);
    const firstId = firstClaim.body.redemption.id as string;
    const firstTicket = firstClaim.body.ticketCode as string;

    // 2. Faculty rejects first OD claim with a reviewerNote
    const rejectNote = "Conflicts with internal lab assessment, please pick next Friday.";
    const rejectRes = await request(app)
      .patch(`/api/admin/redemptions/${firstId}`)
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ action: "reject", reviewerNote: rejectNote });
    expect(rejectRes.status).toBe(200);

    // PointsTransaction refund reason starts with "Refund:" and embeds the faculty note
    const refundTx = await prisma.pointsTransaction.findFirst({
      where: { userId: student.id, referenceId: firstId, delta: 280 },
    });
    expect(refundTx).not.toBeNull();
    expect(refundTx!.reason).toBe(`Refund: ${odPerk.name} rejected (${rejectNote})`);
    expect(refundTx!.reason.startsWith("Refund:")).toBe(true);

    // GET /api/perks returns reviewerName and reviewerNote on myRedemptions
    const studentPerksRes = await request(app)
      .get("/api/perks")
      .set("Cookie", `access_token=${studentToken}`);
    expect(studentPerksRes.status).toBe(200);
    const rejectedInStudent = studentPerksRes.body.myRedemptions.find((r: any) => r.id === firstId);
    expect(rejectedInStudent.status).toBe("REJECTED");
    expect(rejectedInStudent.reviewedBy).toBe(teacher.id);
    expect(rejectedInStudent.reviewerName).toBe("Dr. Kavitha Rao");
    expect(rejectedInStudent.reviewerNote).toBe(rejectNote);

    // GET /api/admin/redemptions?status=REJECTED returns reviewerName and reviewerNote
    const rejectedQueueRes = await request(app)
      .get("/api/admin/redemptions?status=REJECTED")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(rejectedQueueRes.status).toBe(200);
    const rejectedInAdmin = rejectedQueueRes.body.redemptions.find((r: any) => r.id === firstId);
    expect(rejectedInAdmin).toBeDefined();
    expect(rejectedInAdmin.status).toBe("REJECTED");
    expect(rejectedInAdmin.reviewedBy).toBe(teacher.id);
    expect(rejectedInAdmin.reviewerName).toBe("Dr. Kavitha Rao");
    expect(rejectedInAdmin.reviewerNote).toBe(rejectNote);

    // GET /api/perks/ticket/:ticketCode works case-insensitively with uppercase and returns studentRollNo + reviewerName
    const ticketRes = await request(app)
      .get(`/api/perks/ticket/${firstTicket.toUpperCase()}`)
      .set("Cookie", `access_token=${studentToken}`);
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.body.valid).toBe(false);
    expect(ticketRes.body.ticket.ticketCode).toBe(firstTicket);
    expect(ticketRes.body.ticket.studentRollNo).toBe("24CY042");
    expect(ticketRes.body.ticket.reviewedBy).toBe(teacher.id);
    expect(ticketRes.body.ticket.reviewerName).toBe("Dr. Kavitha Rao");
    expect(ticketRes.body.ticket.reviewerNote).toBe(rejectNote);

    // 3. Student rebooks OD claim and faculty fulfills it with a reviewerNote
    const secondDate = formatDateUtcOffset(13);
    const secondClaim = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: secondDate,
        sessionSlot: "FULL_DAY",
        claimNote: "Rebooked inter-college CTF qualifier",
      });
    expect(secondClaim.status).toBe(200);
    const secondId = secondClaim.body.redemption.id as string;

    // Third claim stays PENDING to verify default filter returns only PENDING
    const pendingClaim = await request(app)
      .post(`/api/perks/${odPerk.id}/redeem`)
      .set("Cookie", `access_token=${studentToken}`)
      .send({
        idempotencyKey: crypto.randomUUID(),
        requestedDate: formatDateUtcOffset(20),
        sessionSlot: "AFTERNOON",
        claimNote: "Pending workshop OD request",
      });
    expect(pendingClaim.status).toBe(200);
    const pendingId = pendingClaim.body.redemption.id as string;

    const fulfillNote = "Verified CTF invite letter, OD pass signed.";
    const fulfillRes = await request(app)
      .patch(`/api/admin/redemptions/${secondId}`)
      .set("Cookie", `access_token=${teacherToken}`)
      .send({ action: "fulfill", reviewerNote: fulfillNote });
    expect(fulfillRes.status).toBe(200);

    // Default GET /api/admin/redemptions returns only PENDING
    const defaultQueueRes = await request(app)
      .get("/api/admin/redemptions")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(defaultQueueRes.status).toBe(200);
    expect(defaultQueueRes.body.redemptions.map((r: any) => r.id)).toEqual([pendingId]);
    expect(defaultQueueRes.body.redemptions[0].reviewerName).toBeNull();

    // ?status=FULFILLED returns fulfilled claim with reviewerName & reviewerNote
    const fulfilledQueueRes = await request(app)
      .get("/api/admin/redemptions?status=FULFILLED")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(fulfilledQueueRes.status).toBe(200);
    const fulfilledRow = fulfilledQueueRes.body.redemptions.find((r: any) => r.id === secondId);
    expect(fulfilledRow).toBeDefined();
    expect(fulfilledRow.status).toBe("FULFILLED");
    expect(fulfilledRow.reviewedBy).toBe(teacher.id);
    expect(fulfilledRow.reviewerName).toBe("Dr. Kavitha Rao");
    expect(fulfilledRow.reviewerNote).toBe(fulfillNote);

    // ?status=ALL returns PENDING, FULFILLED, and REJECTED
    const allQueueRes = await request(app)
      .get("/api/admin/redemptions?status=ALL")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(allQueueRes.status).toBe(200);
    const allIds = allQueueRes.body.redemptions.map((r: any) => r.id);
    expect(allIds).toContain(firstId);
    expect(allIds).toContain(secondId);
    expect(allIds).toContain(pendingId);

    // ?status=INVALID returns 400
    const invalidRes = await request(app)
      .get("/api/admin/redemptions?status=INVALID")
      .set("Cookie", `access_token=${teacherToken}`);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error).toBe(
      "Invalid status filter. Use PENDING, FULFILLED, REJECTED, or ALL."
    );
  });
});
