import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../app.js";
import { prisma } from "../lib/db.js";
import { awardPoints } from "../lib/leaderboard.js";
import {
  deriveStudentBatch,
  extractAdmissionYearFromEmail,
  extractAdmissionYearFromRollNo,
  formatBatchBadge,
  formatYearLabel,
  getAcademicStartYear,
  parseYearFilter,
  YEAR_OF_STUDY_OPTIONS,
} from "shared";

describe("Student Batch & Year of Study derivation", () => {
  describe("getAcademicStartYear (July cutoff)", () => {
    it("uses previous calendar year from January through June", () => {
      expect(getAcademicStartYear(new Date("2026-01-15T00:00:00Z"))).toBe(2025);
      expect(getAcademicStartYear(new Date("2026-06-30T12:00:00Z"))).toBe(2025);
    });

    it("rolls over to current calendar year starting July 1", () => {
      expect(getAcademicStartYear(new Date("2026-07-01T12:00:00Z"))).toBe(2026);
      expect(getAcademicStartYear(new Date("2026-12-19T12:00:00Z"))).toBe(2026);
    });
  });

  describe("extractAdmissionYearFromRollNo", () => {
    it("parses standard 2-digit SECE roll numbers across departments", () => {
      expect(extractAdmissionYearFromRollNo("25CY011")).toBe(2025);
      expect(extractAdmissionYearFromRollNo("24SY001")).toBe(2024);
      expect(extractAdmissionYearFromRollNo("24SY301")).toBe(2024);
      expect(extractAdmissionYearFromRollNo("23CS042")).toBe(2023);
      expect(extractAdmissionYearFromRollNo("22CS009")).toBe(2022);
      expect(extractAdmissionYearFromRollNo(" 24cys015 ")).toBe(2024);
    });

    it("parses 4-digit roll number prefixes", () => {
      expect(extractAdmissionYearFromRollNo("2024SY001")).toBe(2024);
      expect(extractAdmissionYearFromRollNo("2025CS108")).toBe(2025);
    });

    it("returns null for empty or non-roll strings", () => {
      expect(extractAdmissionYearFromRollNo(null)).toBeNull();
      expect(extractAdmissionYearFromRollNo("")).toBeNull();
      expect(extractAdmissionYearFromRollNo("123456")).toBeNull();
      expect(extractAdmissionYearFromRollNo("ADMIN")).toBeNull();
      expect(extractAdmissionYearFromRollNo("99SY001")).toBeNull();
    });
  });

  describe("extractAdmissionYearFromEmail", () => {
    it("parses SECE student email admission years", () => {
      expect(
        extractAdmissionYearFromEmail("aravind.j2024csecs@sece.ac.in"),
      ).toBe(2024);
      expect(
        extractAdmissionYearFromEmail("divyanand.rs2024lcs@sece.ac.in"),
      ).toBe(2024);
      expect(
        extractAdmissionYearFromEmail("pranithanandhakumar.2024csecs@sece.ac.in"),
      ).toBe(2024);
      expect(extractAdmissionYearFromEmail("maya.k2023cy@sece.ac.in")).toBe(
        2023,
      );
      expect(extractAdmissionYearFromEmail("arjun.2025@sece.ac.in")).toBe(2025);
      expect(extractAdmissionYearFromEmail("ARAVIND.J2026CSECS@SECE.AC.IN")).toBe(
        2026,
      );
    });

    it("returns null for faculty/generic SECE emails and non-SECE domains", () => {
      expect(extractAdmissionYearFromEmail("teacher@sece.ac.in")).toBeNull();
      expect(extractAdmissionYearFromEmail("student0@sece.ac.in")).toBeNull();
      expect(extractAdmissionYearFromEmail("bob2024@gmail.com")).toBeNull();
      expect(extractAdmissionYearFromEmail(null)).toBeNull();
    });
  });

  describe("deriveStudentBatch across 1st to 4th year and Alumni", () => {
    it("derives 1st through 4th year and Alumni accurately in Spring semester (before July)", () => {
      const spring2026 = new Date("2026-04-15T12:00:00Z");

      expect(
        deriveStudentBatch({ rollNo: "25CY011", role: "STUDENT" }, spring2026),
      ).toEqual({
        admissionYear: 2025,
        graduationYear: 2029,
        yearOfStudy: 1,
        yearLabel: "1st Year",
        batchLabel: "2025-2029",
        displayLabel: "1st Year · 2025-2029",
      });

      expect(
        deriveStudentBatch({ rollNo: "24SY001", role: "STUDENT" }, spring2026),
      ).toEqual({
        admissionYear: 2024,
        graduationYear: 2028,
        yearOfStudy: 2,
        yearLabel: "2nd Year",
        batchLabel: "2024-2028",
        displayLabel: "2nd Year · 2024-2028",
      });

      expect(
        deriveStudentBatch({ rollNo: "23CS042", role: "STUDENT" }, spring2026),
      ).toEqual({
        admissionYear: 2023,
        graduationYear: 2027,
        yearOfStudy: 3,
        yearLabel: "3rd Year",
        batchLabel: "2023-2027",
        displayLabel: "3rd Year · 2023-2027",
      });

      expect(
        deriveStudentBatch({ rollNo: "22CS009", role: "STUDENT" }, spring2026),
      ).toEqual({
        admissionYear: 2022,
        graduationYear: 2026,
        yearOfStudy: 4,
        yearLabel: "4th Year",
        batchLabel: "2022-2026",
        displayLabel: "4th Year · 2022-2026",
      });

      expect(
        deriveStudentBatch({ rollNo: "21CS005", role: "STUDENT" }, spring2026),
      ).toEqual({
        admissionYear: 2021,
        graduationYear: 2025,
        yearOfStudy: 5,
        yearLabel: "Alumni",
        batchLabel: "2021-2025",
        displayLabel: "Alumni · 2021-2025",
      });
    });

    it("advances cohorts by one year after the July academic rollover", () => {
      const fall2026 = new Date("2026-08-20T12:00:00Z");

      expect(
        deriveStudentBatch({ rollNo: "26CY004", role: "STUDENT" }, fall2026),
      ).toMatchObject({
        admissionYear: 2026,
        yearOfStudy: 1,
        yearLabel: "1st Year",
        batchLabel: "2026-2030",
      });

      expect(
        deriveStudentBatch({ rollNo: "25CY011", role: "STUDENT" }, fall2026),
      ).toMatchObject({
        admissionYear: 2025,
        yearOfStudy: 2,
        yearLabel: "2nd Year",
        batchLabel: "2025-2029",
      });

      expect(
        deriveStudentBatch({ rollNo: "24SY001", role: "STUDENT" }, fall2026),
      ).toMatchObject({
        admissionYear: 2024,
        yearOfStudy: 3,
        yearLabel: "3rd Year",
        batchLabel: "2024-2028",
      });

      expect(
        deriveStudentBatch({ rollNo: "23CS042", role: "STUDENT" }, fall2026),
      ).toMatchObject({
        admissionYear: 2023,
        yearOfStudy: 4,
        yearLabel: "4th Year",
        batchLabel: "2023-2027",
      });

      expect(
        deriveStudentBatch({ rollNo: "22CS009", role: "STUDENT" }, fall2026),
      ).toMatchObject({
        admissionYear: 2022,
        yearOfStudy: 5,
        yearLabel: "Alumni",
        batchLabel: "2022-2026",
      });
    });

    it("falls back to SECE email when rollNo is missing", () => {
      const fall2026 = new Date("2026-09-10T12:00:00Z");

      const derived = deriveStudentBatch(
        {
          rollNo: null,
          email: "aravind.j2024csecs@sece.ac.in",
          role: "STUDENT",
        },
        fall2026,
      );

      expect(derived).toEqual({
        admissionYear: 2024,
        graduationYear: 2028,
        yearOfStudy: 3,
        yearLabel: "3rd Year",
        batchLabel: "2024-2028",
        displayLabel: "3rd Year · 2024-2028",
      });
    });

    it("prefers rollNo over email when both are present", () => {
      const fall2026 = new Date("2026-09-10T12:00:00Z");

      const derived = deriveStudentBatch(
        {
          rollNo: "23CS042",
          email: "student.2024csecs@sece.ac.in",
          role: "STUDENT",
        },
        fall2026,
      );

      expect(derived.admissionYear).toBe(2023);
      expect(derived.yearOfStudy).toBe(4);
      expect(derived.batchLabel).toBe("2023-2027");
    });

    it("returns null batch metadata for non-student roles (TEACHER and IAM)", () => {
      const fall2026 = new Date("2026-09-10T12:00:00Z");

      const teacherBatch = deriveStudentBatch(
        {
          rollNo: "24SY001",
          email: "faculty.2024@sece.ac.in",
          role: "TEACHER",
        },
        fall2026,
      );
      expect(teacherBatch.yearOfStudy).toBeNull();
      expect(teacherBatch.yearLabel).toBeNull();
      expect(teacherBatch.batchLabel).toBeNull();
      expect(teacherBatch.displayLabel).toBeNull();

      const iamBatch = deriveStudentBatch(
        {
          rollNo: "23CS001",
          email: "admin.2023@sece.ac.in",
          role: "IAM",
        },
        fall2026,
      );
      expect(iamBatch.yearOfStudy).toBeNull();
      expect(iamBatch.batchLabel).toBeNull();
    });

    it("clamps upcoming intake cohort to 1st Year and rejects far-future years", () => {
      const may2026 = new Date("2026-05-20T12:00:00Z");

      const incoming = deriveStudentBatch(
        { rollNo: "26CY001", role: "STUDENT" },
        may2026,
      );
      expect(incoming.yearOfStudy).toBe(1);
      expect(incoming.yearLabel).toBe("1st Year");
      expect(incoming.batchLabel).toBe("2026-2030");

      const farFuture = deriveStudentBatch(
        { rollNo: "30CY001", role: "STUDENT" },
        may2026,
      );
      expect(farFuture.yearOfStudy).toBeNull();
      expect(farFuture.batchLabel).toBeNull();
    });
  });

  describe("parseYearFilter and formatting helpers", () => {
    it("parses valid year filter values and rejects invalid ones", () => {
      expect(parseYearFilter("1")).toBe(1);
      expect(parseYearFilter("2")).toBe(2);
      expect(parseYearFilter("3")).toBe(3);
      expect(parseYearFilter("4")).toBe(4);
      expect(parseYearFilter(2)).toBe(2);
      expect(parseYearFilter("all")).toBeNull();
      expect(parseYearFilter("")).toBeNull();
      expect(parseYearFilter("5")).toBeNull();
      expect(parseYearFilter("invalid")).toBeNull();
      expect(parseYearFilter(undefined)).toBeNull();
    });

    it("formats year labels and combined badges cleanly", () => {
      expect(formatYearLabel(1)).toBe("1st Year");
      expect(formatYearLabel(2)).toBe("2nd Year");
      expect(formatYearLabel(3)).toBe("3rd Year");
      expect(formatYearLabel(4)).toBe("4th Year");
      expect(formatYearLabel(6)).toBe("Alumni");

      expect(
        formatBatchBadge({ yearLabel: "2nd Year", batchLabel: "2024-2028" }),
      ).toBe("2nd Year · 2024-2028");
      expect(formatBatchBadge({ yearLabel: "3rd Year", batchLabel: null })).toBe(
        "3rd Year",
      );
      expect(formatBatchBadge({ yearLabel: null, batchLabel: null })).toBeNull();
      expect(YEAR_OF_STUDY_OPTIONS).toHaveLength(4);
    });
  });

  describe("API endpoints batch derivation and year filtering", () => {
    it("returns derived year/batch metadata on profile without leaking rollNo or email, and omits year for teachers", async () => {
      const student = await prisma.user.create({
        data: {
          email: "aravind.j2024csecs@sece.ac.in",
          rollNo: "24SY004",
          passwordHash: "hashed",
          name: "Aravind J",
          house: "RED",
          role: "STUDENT",
          points: 200,
        },
      });

      const teacher = await prisma.user.create({
        data: {
          email: "faculty.2024@sece.ac.in",
          passwordHash: "hashed",
          name: "Dr. Faculty",
          house: "BLUE",
          role: "TEACHER",
          points: 0,
        },
      });

      const expectedBatch = deriveStudentBatch({
        rollNo: "24SY004",
        email: "aravind.j2024csecs@sece.ac.in",
        role: "STUDENT",
      });

      const studentRes = await request(app).get(`/api/users/${student.id}/profile`);
      expect(studentRes.status).toBe(200);
      expect(studentRes.body.yearOfStudy).toBe(expectedBatch.yearOfStudy);
      expect(studentRes.body.yearLabel).toBe(expectedBatch.yearLabel);
      expect(studentRes.body.batchLabel).toBe("2024-2028");
      expect(studentRes.body.rollNo).toBeUndefined();
      expect(studentRes.body.email).toBeUndefined();

      const teacherRes = await request(app).get(`/api/users/${teacher.id}/profile`);
      expect(teacherRes.status).toBe(200);
      expect(teacherRes.body.role).toBe("TEACHER");
      expect(teacherRes.body.yearOfStudy).toBeNull();
      expect(teacherRes.body.yearLabel).toBeNull();
      expect(teacherRes.body.batchLabel).toBeNull();
    });

    it("filters overall and house leaderboards by ?year and rejects invalid year params", async () => {
      const academicStartYear = getAcademicStartYear();
      const firstYearRoll = `${String(academicStartYear).slice(-2)}CY001`;
      const secondYearRoll = `${String(academicStartYear - 1).slice(-2)}SY002`;

      const firstYearStudent = await prisma.user.create({
        data: {
          email: `fresh.${academicStartYear}csecs@sece.ac.in`,
          rollNo: firstYearRoll,
          passwordHash: "hashed",
          name: "First Year Student",
          house: "GREEN",
          role: "STUDENT",
          points: 0,
        },
      });
      const secondYearStudent = await prisma.user.create({
        data: {
          email: `soph.${academicStartYear - 1}csecs@sece.ac.in`,
          rollNo: secondYearRoll,
          passwordHash: "hashed",
          name: "Second Year Student",
          house: "GREEN",
          role: "STUDENT",
          points: 0,
        },
      });

      await awardPoints(firstYearStudent.id, "GREEN", 120, "CTF Solve");
      await awardPoints(secondYearStudent.id, "GREEN", 300, "Hackathon Win");

      const allRes = await request(app).get("/api/leaderboard/overall");
      expect(allRes.status).toBe(200);
      expect(allRes.body.leaderboard).toHaveLength(2);
      expect(allRes.body.leaderboard[0]).toMatchObject({
        id: secondYearStudent.id,
        yearOfStudy: 2,
        yearLabel: "2nd Year",
      });
      expect(allRes.body.leaderboard[0].rollNo).toBeUndefined();
      expect(allRes.body.leaderboard[0].email).toBeUndefined();

      const year1Res = await request(app).get("/api/leaderboard/overall?year=1");
      expect(year1Res.status).toBe(200);
      expect(year1Res.body.leaderboard).toHaveLength(1);
      expect(year1Res.body.leaderboard[0]).toMatchObject({
        id: firstYearStudent.id,
        rank: 1,
        yearOfStudy: 1,
        yearLabel: "1st Year",
      });

      const houseYear2Res = await request(app).get(
        "/api/leaderboard/house/GREEN?year=2",
      );
      expect(houseYear2Res.status).toBe(200);
      expect(houseYear2Res.body.leaderboard).toHaveLength(1);
      expect(houseYear2Res.body.leaderboard[0]).toMatchObject({
        id: secondYearStudent.id,
        rank: 1,
        yearOfStudy: 2,
      });

      const invalidYearRes = await request(app).get(
        "/api/leaderboard/overall?year=9",
      );
      expect(invalidYearRes.status).toBe(400);

      const hofRes = await request(app).get("/api/leaderboard/hall-of-fame");
      expect(hofRes.status).toBe(200);
      expect(hofRes.body.topStudents[0]).toMatchObject({
        id: secondYearStudent.id,
        yearOfStudy: 2,
        yearLabel: "2nd Year",
      });
      expect(hofRes.body.topStudents[0].rollNo).toBeUndefined();
      expect(hofRes.body.topStudents[0].email).toBeUndefined();
    });
  });
});
