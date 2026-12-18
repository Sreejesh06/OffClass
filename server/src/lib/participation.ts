import type { Prisma } from "@prisma/client";
import { prisma } from "./db.js";

export type ParticipationFilter = {
  semester?: number;
  type?: "HACKATHON" | "CTF";
  status?: "APPROVED" | "PENDING_VERIFICATION" | "ALL";
};

export type ParticipationReport = {
  totals: { students: number; entries: number; prizes: number; noParticipation: number };
  students: Array<{
    userId: string;
    rollNo: string;
    name: string;
    house: string;
    hackathons: number;
    ctfs: number;
    prizes: number;
    points: number;
  }>;
};

/** Hackathon/CTF entries only; approved by default. */
function entryWhere(f: ParticipationFilter): Prisma.AchievementWhereInput {
  return {
    category: f.type ? f.type : { in: ["HACKATHON", "CTF"] },
    ...(f.semester ? { semester: `Sem ${f.semester}` } : {}),
    ...(f.status === "ALL" ? {} : { status: f.status ?? "APPROVED" }),
  };
}

/**
 * Per-student participation for one batch (roll numbers starting with e.g. "24SY").
 * A batch is a few hundred students at most, so counting in TypeScript is fine.
 */
export async function getParticipation(
  batch: string,
  filter: ParticipationFilter
): Promise<ParticipationReport> {
  const users = await prisma.user.findMany({
    where: { role: "STUDENT", rollNo: { startsWith: batch } },
    select: {
      id: true,
      rollNo: true,
      name: true,
      house: true,
      achievements: {
        where: entryWhere(filter),
        select: { category: true, position: true, pointsAwarded: true },
      },
    },
  });

  const students = users
    .map((u) => ({
      userId: u.id,
      rollNo: u.rollNo ?? "",
      name: u.name,
      house: u.house,
      hackathons: u.achievements.filter((a) => a.category === "HACKATHON").length,
      ctfs: u.achievements.filter((a) => a.category === "CTF").length,
      prizes: u.achievements.filter((a) => a.position === "Prize Won").length,
      points: u.achievements.reduce((sum, a) => sum + (a.pointsAwarded ?? 0), 0),
    }))
    .sort((a, b) => b.hackathons + b.ctfs - (a.hackathons + a.ctfs) || a.rollNo.localeCompare(b.rollNo));

  return {
    totals: {
      students: students.length,
      entries: students.reduce((s, x) => s + x.hackathons + x.ctfs, 0),
      prizes: students.reduce((s, x) => s + x.prizes, 0),
      noParticipation: students.filter((x) => x.hackathons + x.ctfs === 0).length,
    },
    students,
  };
}

export async function getStudentEntries(userId: string, filter: ParticipationFilter) {
  return prisma.achievement.findMany({
    where: { userId, ...entryWhere(filter) },
    select: {
      id: true,
      title: true,
      category: true,
      date: true,
      semester: true,
      position: true,
      status: true,
      pointsAwarded: true,
    },
    orderBy: { date: "desc" },
  });
}
