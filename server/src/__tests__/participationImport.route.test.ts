import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import type { ImportRow } from "shared";

const token = (userId: string, role: string) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET || "super_secret_fallback_key", {
    expiresIn: "15m",
  });

const URL = "/api/admin/achievements/import";

let teacherToken: string;
let studentId: string;
let studentToken: string;
let attendRubricId: string;

const baseRow = (over: Partial<ImportRow> = {}): ImportRow => ({
  sourceRow: 2,
  rollNo: "24SY001",
  eventName: "HackVega",
  category: "HACKATHON",
  date: "2026-06-20",
  semester: 3,
  result: "PARTICIPATED",
  ...over,
});

const post = (body: object, tok = teacherToken) =>
  request(app).post(URL).set("Cookie", `access_token=${tok}`).send(body);

beforeEach(async () => {
  const student = await prisma.user.create({
    data: {
      email: "s1@sece.ac.in",
      passwordHash: "hash",
      name: "Student One",
      house: "RED",
      rollNo: "24SY001",
      points: 0,
    },
  });
  const teacher = await prisma.user.create({
    data: {
      email: "t1@sece.ac.in",
      passwordHash: "hash",
      name: "Teacher One",
      house: "BLUE",
      role: "TEACHER",
      rollNo: "FAC009",
    },
  });
  const attend = await prisma.pointsRubric.create({
    data: { category: "COMPETITION", activityKey: "COMP_ATTEND", description: "Attends", points: 5 },
  });
  await prisma.pointsRubric.create({
    data: { category: "COMPETITION", activityKey: "COMP_WIN", description: "Wins", points: 5 },
  });
  studentId = student.id;
  studentToken = token(student.id, "STUDENT");
  teacherToken = token(teacher.id, "TEACHER");
  attendRubricId = attend.id;
});

describe("POST /api/admin/achievements/import", () => {
  it("rejects students", async () => {
    const res = await post({ dryRun: true, rows: [baseRow()] }, studentToken);
    expect(res.status).toBe(403);
  });

  it("dry run reports each row and writes nothing", async () => {
    const res = await post({
      dryRun: true,
      rows: [baseRow({ rollNo: "24sy001" }), baseRow({ sourceRow: 3, rollNo: "99SY999" })],
    });
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ ready: 1, duplicate: 0, error: 1, dateMissing: 0, imported: 0 });
    expect(res.body.rows[1]).toMatchObject({ sourceRow: 3, status: "error", reason: "Unknown roll number" });
    expect(await prisma.achievement.count()).toBe(0);
  });

  it("matches roll numbers ignoring case and spaces", async () => {
    const res = await post({ dryRun: true, rows: [baseRow({ rollNo: " 24sy001 " })] });
    expect(res.body.rows[0]).toMatchObject({ status: "ready", studentName: "Student One" });
  });

  it("rejects roll numbers that belong to non-student accounts", async () => {
    const res = await post({ dryRun: true, rows: [baseRow({ rollNo: "FAC009" })] });
    expect(res.body.rows[0]).toMatchObject({ status: "error", reason: "Not a student account" });
  });

  it("commit creates pending achievements without points", async () => {
    const res = await post({ dryRun: false, rows: [baseRow()] });
    expect(res.body.summary.imported).toBe(1);

    const [a] = await prisma.achievement.findMany();
    expect(a).toMatchObject({
      userId: studentId,
      title: "HackVega",
      category: "HACKATHON",
      status: "PENDING_VERIFICATION",
      pointsAwarded: null,
      position: "Participant",
      rubricId: attendRubricId,
      semester: "Sem 3",
    });
    expect((await prisma.user.findUnique({ where: { id: studentId } }))?.points).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: "ACHIEVEMENT_IMPORT" } })).toBe(1);
  });

  it("imports rows without a date and says so", async () => {
    const res = await post({ dryRun: false, rows: [baseRow({ date: null })] });
    expect(res.body.rows[0]).toMatchObject({ status: "ready", dateMissing: true });
    expect(res.body.summary.dateMissing).toBe(1);
    const [a] = await prisma.achievement.findMany();
    expect(a?.description).toContain("Date not given in sheet");
  });

  it("skips duplicates within one upload and on re-import", async () => {
    const rows = [
      baseRow({ eventName: "JUNIOR CRYPT", category: "CTF" }),
      baseRow({ sourceRow: 3, eventName: "Junior  crypt", category: "CTF" }),
    ];
    const first = await post({ dryRun: false, rows });
    expect(first.body.summary).toMatchObject({ ready: 1, duplicate: 1, imported: 1 });

    const again = await post({ dryRun: false, rows });
    expect(again.body.summary).toMatchObject({ ready: 0, duplicate: 2, imported: 0 });
    expect(await prisma.achievement.count()).toBe(1);
  });

  it("imports each row once when two commits race", async () => {
    const body = { dryRun: false, rows: [baseRow()] };
    await Promise.all([post(body), post(body)]);
    expect(await prisma.achievement.count()).toBe(1);
  });

  it("rejects more than 2000 rows", async () => {
    const res = await post({ dryRun: true, rows: Array(2001).fill(baseRow()) });
    expect(res.status).toBe(400);
  });
});
