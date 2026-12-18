import crypto from "crypto";
import { Prisma } from "@prisma/client";
import type { ImportResponse, ImportRow, ImportRowResult } from "shared";
import { prisma } from "./db.js";

const normRoll = (roll: string) => roll.trim().toUpperCase();
const normEvent = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Identifies one participation entry across uploads: same student, same event (ignoring case
 * and spacing), same date. The sheets have no timestamp column, so when the date is blank the
 * semester stands in for it.
 */
export function importKeyFor(row: ImportRow): string {
  const when = row.date ?? `sem${row.semester ?? ""}`;
  return crypto
    .createHash("sha256")
    .update(`${normRoll(row.rollNo)}|${normEvent(row.eventName)}|${when}`)
    .digest("hex");
}

function describe(row: ImportRow): string | null {
  const lines = [row.details, row.date ? null : "Date not given in sheet"].filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

/**
 * Validates rows against students and earlier imports. In commit mode, saves the ready rows as
 * pending achievements (never approved, never awarded points) in one transaction with an audit entry.
 */
export async function runImport(
  rows: ImportRow[],
  opts: { dryRun: boolean; actorId: string }
): Promise<ImportResponse> {
  const rolls = [...new Set(rows.map((r) => normRoll(r.rollNo)))];
  const users = rolls.length
    ? await prisma.$queryRaw<Array<{ id: string; name: string; role: string; rollNo: string }>>`
        SELECT id, name, role::text AS role, "rollNo"
        FROM "User"
        WHERE upper(trim("rollNo")) = ANY(${rolls})`
    : [];
  const userByRoll = new Map(users.map((u) => [normRoll(u.rollNo), u]));

  const keys = rows.map(importKeyFor);
  const existing = await prisma.achievement.findMany({
    where: { importKey: { in: keys } },
    select: { importKey: true },
  });
  const seen = new Set(existing.map((e) => e.importKey));

  const rubrics = await prisma.pointsRubric.findMany({
    where: { activityKey: { in: ["COMP_ATTEND", "COMP_WIN"] } },
    select: { id: true, activityKey: true },
  });
  const rubricId = (key: string) => rubrics.find((r) => r.activityKey === key)?.id ?? null;

  const results: ImportRowResult[] = [];
  const toCreate: Prisma.AchievementCreateManyInput[] = [];

  rows.forEach((row, i) => {
    const key = keys[i] as string;
    const user = userByRoll.get(normRoll(row.rollNo));
    if (!user) {
      results.push({ sourceRow: row.sourceRow, status: "error", reason: "Unknown roll number" });
      return;
    }
    if (user.role !== "STUDENT") {
      results.push({ sourceRow: row.sourceRow, status: "error", reason: "Not a student account" });
      return;
    }
    if (seen.has(key)) {
      results.push({ sourceRow: row.sourceRow, status: "duplicate", studentName: user.name });
      return;
    }
    seen.add(key);
    results.push({
      sourceRow: row.sourceRow,
      status: "ready",
      studentName: user.name,
      ...(row.date ? {} : { dateMissing: true }),
    });
    toCreate.push({
      userId: user.id,
      title: row.eventName.trim(),
      category: row.category,
      position: row.result === "PRIZE_WON" ? "Prize Won" : "Participant",
      prize: row.prizeAmount ?? null,
      semester: row.semester ? `Sem ${row.semester}` : null,
      date: row.date ? new Date(`${row.date}T00:00:00.000Z`) : new Date(),
      description: describe(row),
      rubricId: rubricId(row.result === "PRIZE_WON" ? "COMP_WIN" : "COMP_ATTEND"),
      importKey: key,
    });
  });

  const count = (s: ImportRowResult["status"]) => results.filter((r) => r.status === s).length;
  const summary = {
    ready: count("ready"),
    duplicate: count("duplicate"),
    error: count("error"),
    dateMissing: results.filter((r) => r.dateMissing).length,
    imported: 0,
  };

  if (!opts.dryRun && toCreate.length > 0) {
    summary.imported = await prisma.$transaction(async (tx) => {
      // skipDuplicates + the unique importKey make two simultaneous imports safe.
      const created = await tx.achievement.createMany({ data: toCreate, skipDuplicates: true });
      await tx.auditLog.create({
        data: {
          actorId: opts.actorId,
          action: "ACHIEVEMENT_IMPORT",
          targetType: "Achievement",
          targetId: "bulk",
          metadata: { ...summary, imported: created.count },
        },
      });
      return created.count;
    });
  }

  return { summary, rows: results };
}
