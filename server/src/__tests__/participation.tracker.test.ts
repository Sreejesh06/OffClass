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
let studentToken: string;
let activeId: string;

const get = (path: string, tok = teacherToken) =>
  request(app).get(path).set("Cookie", `access_token=${tok}`);

const student = (rollNo: string, name: string, house: "RED" | "BLUE" | "GREEN" | "PURPLE") =>
  prisma.user.create({
    data: { email: `${rollNo.toLowerCase()}@sece.ac.in`, passwordHash: "hash", name, house, rollNo },
  });

const entry = (
  userId: string,
  over: {
    category?: "CTF" | "HACKATHON" | "CERTIFICATION";
    semester?: string;
    status?: "APPROVED" | "PENDING_VERIFICATION";
    position?: string;
    points?: number | null;
  } = {}
) =>
  prisma.achievement.create({
    data: {
      userId,
      title: "Event",
      category: over.category ?? "CTF",
      position: over.position ?? "Participant",
      date: new Date("2026-07-11T00:00:00Z"),
      semester: over.semester ?? "Sem 3",
      status: over.status ?? "APPROVED",
      pointsAwarded: over.points === undefined ? 5 : over.points,
    },
  });

beforeEach(async () => {
  const active = await student("24SY001", "Active Student", "RED");
  const idle = await student("24SY002", "Idle Student", "BLUE");
  const other = await student("25SY001", "Junior Student", "GREEN");
  const teacher = await prisma.user.create({
    data: { email: "t3@sece.ac.in", passwordHash: "hash", name: "Teacher", house: "BLUE", role: "TEACHER" },
  });
  activeId = active.id;
  teacherToken = token(teacher.id, "TEACHER");
  studentToken = token(active.id, "STUDENT");

  await entry(active.id, { category: "CTF", semester: "Sem 3" });
  await entry(active.id, { category: "CTF", semester: "Sem 4" });
  await entry(active.id, { category: "HACKATHON", semester: "Sem 3", position: "Prize Won" });
  await entry(active.id, { category: "CTF", semester: "Sem 3", status: "PENDING_VERIFICATION", points: null });
  await entry(active.id, { category: "CERTIFICATION", semester: "Sem 3" }); // not participation
  await entry(other.id, { category: "CTF" });
  void idle;
});

describe("GET /api/admin/participation", () => {
  it("reports one batch, including students with no entries", async () => {
    const res = await get("/api/admin/participation?batch=24sy");
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ students: 2, entries: 3, prizes: 1, noParticipation: 1 });
    expect(res.body.students).toEqual([
      expect.objectContaining({ rollNo: "24SY001", name: "Active Student", house: "RED", hackathons: 1, ctfs: 2, prizes: 1, points: 15 }),
      expect.objectContaining({ rollNo: "24SY002", hackathons: 0, ctfs: 0, prizes: 0, points: 0 }),
    ]);
  });

  it("filters by semester and type", async () => {
    const res = await get("/api/admin/participation?batch=24SY&semester=3&type=CTF");
    expect(res.body.students[0]).toMatchObject({ rollNo: "24SY001", ctfs: 1, hackathons: 0 });
    expect(res.body.totals.entries).toBe(1);
  });

  it("includes pending entries when status=ALL", async () => {
    const res = await get("/api/admin/participation?batch=24SY&status=ALL");
    expect(res.body.students[0]).toMatchObject({ ctfs: 3 });
  });

  it("lists one student's entries for the drill-down", async () => {
    const res = await get(`/api/admin/participation/${activeId}?semester=3`);
    expect(res.status).toBe(200);
    expect(res.body.entries).toHaveLength(2);
    expect(res.body.entries[0]).toEqual(
      expect.objectContaining({ title: "Event", semester: "Sem 3", status: "APPROVED" })
    );
  });

  it("is teacher-only and validates the batch", async () => {
    expect((await get("/api/admin/participation?batch=24SY", studentToken)).status).toBe(403);
    expect((await get("/api/admin/participation?batch=bad")).status).toBe(400);
    expect((await get("/api/admin/participation")).status).toBe(400);
  });
});
