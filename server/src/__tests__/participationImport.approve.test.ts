import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";

const token = (userId: string, role: string) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET || "super_secret_fallback_key", {
    expiresIn: "15m",
  });

let teacherToken: string;
let studentId: string;
let winRubricId: string;

const pending = (over: { rubricId?: string | null } = {}) =>
  prisma.achievement.create({
    data: {
      userId: studentId,
      title: "Bronco CTF",
      category: "CTF",
      position: "Prize Won",
      date: new Date("2026-07-11T00:00:00Z"),
      rubricId: over.rubricId === undefined ? winRubricId : over.rubricId,
    },
  });

const approve = (ids: string[]) =>
  request(app)
    .post("/api/admin/approve")
    .set("Cookie", `access_token=${teacherToken}`)
    .send({ items: ids, action: "approve" });

const studentPoints = async () =>
  (await prisma.user.findUnique({ where: { id: studentId } }))?.points;

beforeEach(async () => {
  const student = await prisma.user.create({
    data: { email: "s2@sece.ac.in", passwordHash: "hash", name: "Student Two", house: "GREEN", points: 0 },
  });
  const teacher = await prisma.user.create({
    data: { email: "t2@sece.ac.in", passwordHash: "hash", name: "Teacher Two", house: "BLUE", role: "TEACHER" },
  });
  const win = await prisma.pointsRubric.create({
    data: { category: "COMPETITION", activityKey: "COMP_WIN", description: "Wins", points: 5 },
  });
  studentId = student.id;
  teacherToken = token(teacher.id, "TEACHER");
  winRubricId = win.id;
});

describe("approving achievements with suggested rubric points", () => {
  it("awards the rubric item's points", async () => {
    const a = await pending();
    const res = await approve([a.id]);
    expect(res.status).toBe(200);
    expect(await studentPoints()).toBe(5);
    expect((await prisma.achievement.findUnique({ where: { id: a.id } }))?.pointsAwarded).toBe(5);
  });

  it("keeps the 50-point default when no rubric item is linked", async () => {
    const a = await pending({ rubricId: null });
    await approve([a.id]);
    expect(await studentPoints()).toBe(50);
  });

  it("shows the suggested points in the approval queue", async () => {
    const a = await pending();
    const res = await request(app)
      .get("/api/admin/approvals")
      .set("Cookie", `access_token=${teacherToken}`);
    const item = res.body.approvals.find((x: { id: string }) => x.id === a.id);
    expect(item).toMatchObject({ type: "ACHIEVEMENT", points: 5 });
  });

  it("awards points once when the same batch is approved twice at once", async () => {
    const a = await pending();
    const b = await pending();
    await Promise.all([approve([a.id, b.id]), approve([a.id, b.id])]);
    expect(await studentPoints()).toBe(10);
  });
});
