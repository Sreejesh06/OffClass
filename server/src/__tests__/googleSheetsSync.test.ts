import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import axios from "axios";
import { parseGoogleSheetUrl, buildImportRows, guessColumnMapping, parseCsv } from "shared";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import { resetSheetPollCooldownForTests } from "../lib/googleSheetsSync.js";

const token = (userId: string, role: string) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET || "super_secret_fallback_key", {
    expiresIn: "15m",
  });

const SAMPLE_SHEET_CSV = [
  "S.NO,Roll No.,Student Name,Proof Link: Contact No,E-mail Id,Hackathon/CTF,Name of the Hackathon/CTF,Internal / External,From Date,Participated Semester,Prize Won / Participated",
  "1,24SY001,Purple Star,9999999999,p@example.com,CTF,L3m0n CTF,National,11 July 2026,3,Participated",
  "2,,Purple Star,9999999999,p@example.com,Hackathon,Global Cyber Challenge,International,12-07-2026,3,Prize Won",
  "3,24SY002,Red Rival,8888888888,r@example.com,Hackathon,HackVega,External,15-07-2026,3,Participated",
].join("\n");

const UPDATED_SHEET_CSV = [
  "S.NO,Roll No.,Student Name,Proof Link: Contact No,E-mail Id,Hackathon/CTF,Name of the Hackathon/CTF,Internal / External,From Date,Participated Semester,Prize Won / Participated",
  "1,24SY001,Purple Star,9999999999,p@example.com,CTF,L3m0n CTF,National,11 July 2026,3,Prize Won",
  "2,,Purple Star,9999999999,p@example.com,Hackathon,Global Cyber Challenge,International,12-07-2026,3,Prize Won",
  "3,24SY002,Red Rival,8888888888,r@example.com,Hackathon,HackVega,External,15-07-2026,3,Participated",
].join("\n");

let teacherToken: string;
let purpleId: string;
let redId: string;

describe("Google Sheets URL and variable points parsing", () => {
  it("extracts sheetId and gid from standard Google Sheet links and rejects /d/e/ or non-Google URLs", () => {
    expect(
      parseGoogleSheetUrl(
        "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=987654321"
      )
    ).toEqual({
      sheetId: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms",
      gid: "987654321",
      normalizedUrl:
        "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=987654321",
    });

    expect(
      parseGoogleSheetUrl("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms", "42")
    ).toMatchObject({
      sheetId: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms",
      gid: "42",
    });

    expect(
      parseGoogleSheetUrl(
        "https://docs.google.com/spreadsheets/d/e/2PACX-1vTestPublishedKey12345/pubhtml"
      )
    ).toBeNull();
    expect(
      parseGoogleSheetUrl(
        "https://evil.example.com/proxy?next=https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
      )
    ).toBeNull();
  });

  it("parses an optional Points column when present in the sheet", () => {
    const csv = [
      "Roll No.,Hackathon/CTF,Name of the Hackathon/CTF,Points",
      "24SY001,CTF,National Finals,35",
      "24SY002,Hackathon,Campus Sprint,15",
    ].join("\n");
    const table = parseCsv(csv);
    const { rows, problems } = buildImportRows(table, guessColumnMapping(table[0]!), {
      fillDown: true,
    });
    expect(problems).toEqual([]);
    expect(rows.map((r) => r.points)).toEqual([35, 15]);
  });
});

describe("real-time Google Sheets sync to rankings", () => {
  beforeEach(async () => {
    resetSheetPollCooldownForTests();

    const teacher = await prisma.user.create({
      data: {
        email: "teacher.sheets@sece.ac.in",
        passwordHash: "h",
        name: "Sheet Coordinator",
        house: "BLUE",
        role: "TEACHER",
        rollNo: "FAC101",
      },
    });
    const purple = await prisma.user.create({
      data: {
        email: "p1@sece.ac.in",
        passwordHash: "h",
        name: "Purple Star",
        house: "PURPLE",
        rollNo: "24SY001",
        points: 0,
      },
    });
    const red = await prisma.user.create({
      data: {
        email: "r1@sece.ac.in",
        passwordHash: "h",
        name: "Red Rival",
        house: "RED",
        rollNo: "24SY002",
        points: 0,
      },
    });

    await prisma.pointsRubric.createMany({
      data: [
        { category: "COMPETITION", activityKey: "COMP_ATTEND", description: "Attend", points: 5 },
        { category: "COMPETITION", activityKey: "COMP_WIN", description: "Win", points: 5 },
        { category: "COMPETITION", activityKey: "COMP_NAT_ATTEND", description: "Nat Attend", points: 5 },
        { category: "COMPETITION", activityKey: "COMP_NAT_WIN", description: "Nat Win", points: 5 },
        { category: "COMPETITION", activityKey: "COMP_INT_ATTEND", description: "Int Attend", points: 10 },
        { category: "COMPETITION", activityKey: "COMP_INT_WIN", description: "Int Win", points: 10 },
      ],
    });

    teacherToken = token(teacher.id, "TEACHER");
    purpleId = purple.id;
    redId = red.id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("links a Google Sheet, awards variable points live, updates rankings, and short-circuits unchanged syncs", async () => {
    const axiosSpy = vi.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      data: SAMPLE_SHEET_CSV,
    } as never);

    const createRes = await request(app)
      .post("/api/admin/sheets")
      .set("Cookie", `access_token=${teacherToken}`)
      .send({
        name: "III CYS Live Sheet",
        sheetUrl:
          "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0",
        autoApprove: true,
        fillDown: true,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.summary).toMatchObject({
      totalRows: 3,
      imported: 3,
      updated: 0,
      autoApproved: true,
    });

    // Purple Star: 5 (National Participated) + 20 (International Prize Won) = 25 pts
    // Red Rival: 5 (External Participated) = 5 pts
    const purpleUser = await prisma.user.findUnique({ where: { id: purpleId } });
    const redUser = await prisma.user.findUnique({ where: { id: redId } });
    expect(purpleUser?.points).toBe(25);
    expect(redUser?.points).toBe(5);

    // Ensure PII phone/email never entered Achievement rows
    const achievements = await prisma.achievement.findMany();
    expect(JSON.stringify(achievements)).not.toContain("9999999999");
    expect(JSON.stringify(achievements)).not.toContain("p@example.com");

    // Live leaderboard immediately reflects updated scores
    const lbRes = await request(app).get("/api/leaderboard/overall");
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard[0]).toMatchObject({ id: purpleId, points: 25, rank: 1 });
    expect(lbRes.body.leaderboard[1]).toMatchObject({ id: redId, points: 5, rank: 2 });

    // First poll runs and primes the 45s cooldown lock (unchanged sheet short-circuits points)
    const pollUnchanged = await request(app).post("/api/leaderboard/sync-sheets");
    expect(pollUnchanged.status).toBe(200);
    expect(pollUnchanged.body).toMatchObject({ synced: true, changed: false, throttled: false });
    expect(axiosSpy).toHaveBeenCalledTimes(2);
    expect((await prisma.user.findUnique({ where: { id: purpleId } }))?.points).toBe(25);

    // Immediate repeat poll within cooldown window is throttled and does not hit Google
    const pollThrottled = await request(app).post("/api/leaderboard/sync-sheets");
    expect(pollThrottled.status).toBe(200);
    expect(pollThrottled.body).toMatchObject({ synced: false, changed: false, throttled: true });
    expect(axiosSpy).toHaveBeenCalledTimes(2);

    // Sheet row changes from Participated -> Prize Won -> delta (+5) awarded automatically!
    axiosSpy.mockResolvedValueOnce({ status: 200, data: UPDATED_SHEET_CSV } as never);
    resetSheetPollCooldownForTests();
    await redis.del("sheets:autosync:lock");

    const pollChanged = await request(app).post("/api/leaderboard/sync-sheets");
    expect(pollChanged.status).toBe(200);
    expect(pollChanged.body).toMatchObject({ synced: true, changed: true });
    expect((await prisma.user.findUnique({ where: { id: purpleId } }))?.points).toBe(30);
  });

  it("authenticates real-time Apps Script webhooks and updates points immediately", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({
      status: 200,
      data: SAMPLE_SHEET_CSV,
    } as never);

    const createRes = await request(app)
      .post("/api/admin/sheets")
      .set("Cookie", `access_token=${teacherToken}`)
      .send({
        name: "Private Webhook Sheet",
        sheetUrl:
          "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0",
        autoApprove: true,
      });

    const sheet = createRes.body.sheet as { sheetId: string; gid: string; webhookSecret: string };

    // Bad secret -> 401
    const badRes = await request(app)
      .post("/api/integrations/sheets/webhook")
      .set("X-Sheet-Webhook-Secret", "wrong-secret")
      .send({ sheetId: sheet.sheetId, gid: sheet.gid, csv: UPDATED_SHEET_CSV });
    expect(badRes.status).toBe(401);

    // Valid secret + live edited sheet -> +5 delta applied immediately
    const okRes = await request(app)
      .post("/api/integrations/sheets/webhook")
      .set("X-Sheet-Webhook-Secret", sheet.webhookSecret)
      .send({ sheetId: sheet.sheetId, gid: sheet.gid, csv: UPDATED_SHEET_CSV });
    expect(okRes.status).toBe(200);
    expect(okRes.body).toMatchObject({ ok: true, summary: { updated: 1 } });
    expect((await prisma.user.findUnique({ where: { id: purpleId } }))?.points).toBe(30);
  });

  it("falls back to Postgres for leaderboard reads when Redis rejects commands (free-tier quota exceeded)", async () => {
    await prisma.user.update({ where: { id: purpleId }, data: { points: 88 } });
    await prisma.user.update({ where: { id: redId }, data: { points: 44 } });

    const spy = vi
      .spyOn(redis, "zrevrange")
      .mockRejectedValue(new Error("ERR max requests limit exceeded"));

    const res = await request(app).get("/api/leaderboard/overall");
    spy.mockRestore();

    expect(res.status).toBe(200);
    expect(res.body.leaderboard).toHaveLength(2);
    expect(res.body.leaderboard[0]).toMatchObject({ id: purpleId, points: 88, rank: 1 });
    expect(res.body.leaderboard[1]).toMatchObject({ id: redId, points: 44, rank: 2 });
  });
});
