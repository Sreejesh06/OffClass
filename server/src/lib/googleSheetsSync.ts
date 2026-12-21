import crypto from "crypto";
import axios from "axios";
import type { House, Prisma } from "@prisma/client";
import {
  buildImportRows,
  guessColumnMapping,
  isPrivateHeader,
  parseCsv,
  type ColumnMapping,
  type ImportRow,
} from "shared";
import { prisma } from "./db.js";
import { redis } from "./redis.js";
import { importKeyFor } from "./participationImport.js";
import { getHouseKey, getOverallKey } from "./leaderboard.js";
import { recalculateHouseScores } from "./scoring.js";

export class SheetSyncError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "SheetSyncError";
    this.statusCode = statusCode;
  }
}

export interface SheetSyncSummary {
  totalRows: number;
  imported: number;
  updated: number;
  skipped: number;
  errors: number;
  autoApproved: boolean;
  unchanged: boolean;
}

export interface SyncLinkedSheetResult {
  unchanged: boolean;
  summary: SheetSyncSummary;
  sheet: Prisma.LinkedSheetGetPayload<object>;
}

const SHEET_ID_RE = /^[a-zA-Z0-9-_]{15,120}$/;
const GID_RE = /^\d{1,12}$/;
const RUBRIC_KEYS = [
  "COMP_ATTEND",
  "COMP_WIN",
  "COMP_NAT_ATTEND",
  "COMP_NAT_WIN",
  "COMP_INT_ATTEND",
  "COMP_INT_WIN",
] as const;

let cachedServiceToken: { token: string; expiresAtMs: number } | null = null;
let lastPollTimestampMs = 0;

export function resetSheetPollCooldownForTests(): void {
  lastPollTimestampMs = 0;
  cachedServiceToken = null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/**
 * Exchanges an optional Google Service Account JSON (`GOOGLE_SERVICE_ACCOUNT_JSON`)
 * for a read-only Sheets OAuth bearer token using Node's native crypto module.
 */
async function getOptionalGoogleBearerToken(): Promise<string | null> {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawJson) return null;

  if (cachedServiceToken && cachedServiceToken.expiresAtMs - 60_000 > Date.now()) {
    return cachedServiceToken.token;
  }

  let creds: { client_email?: string; private_key?: string };
  try {
    creds = JSON.parse(rawJson) as { client_email?: string; private_key?: string };
  } catch {
    throw new SheetSyncError("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON", 500);
  }

  if (!creds.client_email || !creds.private_key) {
    throw new SheetSyncError(
      "GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key",
      500
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  const signature = base64UrlEncode(signer.sign(creds.private_key));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await axios.post<{ access_token?: string; expires_in?: number }>(
    "https://oauth2.googleapis.com/token",
    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
    {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 8000,
    }
  );

  const token = tokenRes.data?.access_token;
  if (!token) {
    throw new SheetSyncError("Failed to obtain Google Service Account access token", 502);
  }

  const expiresInSec = Number(tokenRes.data?.expires_in) || 3600;
  cachedServiceToken = {
    token,
    expiresAtMs: Date.now() + expiresInSec * 1000,
  };
  return token;
}

/**
 * Fetches CSV data directly from Google Sheets using strict ID/GID validation
 * so arbitrary external URLs cannot be queried (SSRF-safe).
 */
export async function fetchGoogleSheetCsv(sheetId: string, gid = "0"): Promise<string> {
  if (!SHEET_ID_RE.test(sheetId) || !GID_RE.test(gid)) {
    throw new SheetSyncError("Invalid Google Sheet ID or tab GID", 400);
  }

  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
  const bearer = await getOptionalGoogleBearerToken();

  let response;
  try {
    response = await axios.get<string>(url, {
      timeout: 8000,
      maxRedirects: 3,
      responseType: "text",
      headers: {
        Accept: "text/csv,text/plain,*/*",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      validateStatus: (status) => status >= 200 && status < 400,
    });
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response) {
      if (err.response.status === 401 || err.response.status === 403) {
        throw new SheetSyncError(
          "Google Sheet is restricted. Share it as 'Anyone with the link → Viewer', use the real-time Apps Script webhook, or configure GOOGLE_SERVICE_ACCOUNT_JSON.",
          422
        );
      }
      if (err.response.status === 404) {
        throw new SheetSyncError("Google Sheet or tab GID was not found.", 404);
      }
    }
    throw new SheetSyncError("Could not reach Google Sheets right now. Try again shortly.", 502);
  }

  const body = typeof response.data === "string" ? response.data : String(response.data ?? "");
  const trimmed = body.trimStart();
  if (
    trimmed.startsWith("<!DOCTYPE html") ||
    trimmed.startsWith("<html") ||
    trimmed.includes("accounts.google.com/ServiceLogin")
  ) {
    throw new SheetSyncError(
      "Google Sheet is restricted. Share it as 'Anyone with the link → Viewer', use the real-time Apps Script webhook, or configure GOOGLE_SERVICE_ACCOUNT_JSON.",
      422
    );
  }

  return body;
}

function sanitizeColumnMapping(headers: string[], stored?: ColumnMapping | null): ColumnMapping {
  const base = stored && typeof stored === "object" ? stored : guessColumnMapping(headers);
  const clean: ColumnMapping = {};

  for (const [field, idx] of Object.entries(base) as Array<[keyof ColumnMapping, number | undefined]>) {
    if (typeof idx !== "number" || idx < 0 || idx >= headers.length) continue;
    if (isPrivateHeader(headers[idx] ?? "")) continue;
    clean[field] = idx;
  }
  return clean;
}

/**
 * Computes variable achievement points from explicit sheet points, scope bonuses
 * (National/International), or competition outcome (Participated vs Prize Won).
 */
export function resolveSheetRowPoints(
  row: ImportRow,
  rubrics: Map<string, { id: string; points: number }>
): { points: number; rubricId: string | null } {
  const attend = rubrics.get("COMP_ATTEND")?.points ?? 5;
  const win = rubrics.get("COMP_WIN")?.points ?? 5;
  const natAttend = rubrics.get("COMP_NAT_ATTEND")?.points ?? attend;
  const natWin = rubrics.get("COMP_NAT_WIN")?.points ?? win;
  const indAttend = rubrics.get("COMP_IND_ATTEND")?.points ?? natAttend;
  const indWin = rubrics.get("COMP_IND_WIN")?.points ?? natWin;
  const intAttend = rubrics.get("COMP_INT_ATTEND")?.points ?? 10;
  const intWin = rubrics.get("COMP_INT_WIN")?.points ?? 10;

  const rubricId =
    row.result === "PRIZE_WON"
      ? (rubrics.get("COMP_WIN")?.id ?? null)
      : (rubrics.get("COMP_ATTEND")?.id ?? null);

  if (typeof row.points === "number") {
    return { points: row.points, rubricId };
  }

  const scopeText = `${row.details ?? ""} ${row.eventName}`;
  if (/\binternational\b/i.test(scopeText)) {
    return {
      points: row.result === "PRIZE_WON" ? intAttend + intWin : intAttend,
      rubricId,
    };
  }
  if (/\b(industry|corporate)\b/i.test(scopeText) && rubrics.has("COMP_IND_ATTEND")) {
    return {
      points: row.result === "PRIZE_WON" ? indAttend + indWin : indAttend,
      rubricId,
    };
  }
  if (/\bnational\b/i.test(scopeText)) {
    return {
      points: row.result === "PRIZE_WON" ? natAttend + natWin : natAttend,
      rubricId,
    };
  }

  return {
    points: row.result === "PRIZE_WON" ? (win > attend ? win : attend + win) : attend,
    rubricId,
  };
}

function describeRow(row: ImportRow): string | null {
  const lines = [row.details, row.date ? null : "Date not given in sheet"].filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

/**
 * Syncs one linked Google Sheet into Postgres + Redis + HousePoints.
 * Safe under concurrent poll/webhook calls via per-sheet Postgres advisory lock
 * and SHA-256 content-hash short-circuiting.
 */
export async function syncLinkedSheet(
  linkedSheetId: string,
  opts: {
    csvText?: string;
    table?: string[][];
    force?: boolean;
    actorId?: string;
  } = {}
): Promise<SyncLinkedSheetResult> {
  const sheet = await prisma.linkedSheet.findUnique({ where: { id: linkedSheetId } });
  if (!sheet) {
    throw new SheetSyncError("Linked sheet not found", 404);
  }

  try {
    const table =
      opts.table ??
      parseCsv(
        opts.csvText ?? (await fetchGoogleSheetCsv(sheet.sheetId, sheet.gid))
      );

    if (table.length === 0) {
      throw new SheetSyncError("Google Sheet appears empty (no header row found).", 422);
    }

    const headers = table[0] ?? [];
    const mapping = sanitizeColumnMapping(
      headers,
      sheet.columnMapping as ColumnMapping | null
    );

    if (
      mapping.rollNo === undefined ||
      mapping.eventName === undefined ||
      mapping.type === undefined
    ) {
      throw new SheetSyncError(
        "Could not detect required columns (Roll No., Event Name, Hackathon/CTF) in this sheet.",
        422
      );
    }

    const { rows, problems } = buildImportRows(table, mapping, {
      fillDown: sheet.fillDown,
    });

    const syncHash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ autoApprove: sheet.autoApprove, rows }))
      .digest("hex");

    if (!opts.force && sheet.lastSyncHash === syncHash) {
      const prevSummary = (sheet.lastSyncSummary as Partial<SheetSyncSummary> | null) ?? {};
      const summary: SheetSyncSummary = {
        totalRows: rows.length,
        imported: 0,
        updated: 0,
        skipped: rows.length,
        errors: problems.length,
        autoApproved: sheet.autoApprove,
        unchanged: true,
      };
      const updatedSheet = await prisma.linkedSheet.update({
        where: { id: sheet.id },
        data: {
          lastSyncedAt: new Date(),
          lastError: null,
          lastSyncSummary: { ...prevSummary, ...summary },
        },
      });
      return { unchanged: true, summary, sheet: updatedSheet };
    }

    const redisUpdates = new Map<string, { house: House; points: number }>();

    const txOutput = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`gsheet:${sheet.id}`}))`;

      const rolls = [...new Set(rows.map((r) => r.rollNo.trim().toUpperCase()))];
      const users = rolls.length
        ? await tx.$queryRaw<
            Array<{ id: string; name: string; role: string; rollNo: string; house: House }>
          >`
            SELECT id, name, role::text AS role, "rollNo", house
            FROM "User"
            WHERE upper(trim("rollNo")) = ANY(${rolls})`
        : [];
      const userByRoll = new Map(users.map((u) => [u.rollNo.trim().toUpperCase(), u]));

      const rubricRows = await tx.pointsRubric.findMany({
        where: { activityKey: { in: [...RUBRIC_KEYS] } },
        select: { id: true, activityKey: true, points: true },
      });
      const rubrics = new Map(
        rubricRows.map((r) => [r.activityKey, { id: r.id, points: r.points }])
      );

      // Deduplicate rows within the same sheet by importKey before querying existing DB rows
      const seenInSheet = new Set<string>();
      const validEntries: Array<{
        row: ImportRow;
        key: string;
        user: { id: string; name: string; role: string; rollNo: string; house: House };
      }> = [];
      let skipped = 0;
      let errors = problems.length;

      for (const row of rows) {
        const user = userByRoll.get(row.rollNo.trim().toUpperCase());
        if (!user || user.role !== "STUDENT") {
          errors++;
          continue;
        }
        const key = importKeyFor(row);
        if (seenInSheet.has(key)) {
          skipped++;
          continue;
        }
        seenInSheet.add(key);
        validEntries.push({ row, key, user });
      }

      const candidateKeys = validEntries.map((e) => e.key);
      const existingRows = candidateKeys.length
        ? await tx.achievement.findMany({
            where: { importKey: { in: candidateKeys } },
            select: {
              id: true,
              importKey: true,
              userId: true,
              status: true,
              position: true,
              pointsAwarded: true,
              title: true,
            },
          })
        : [];
      const existingByKey = new Map(
        existingRows.filter((e) => e.importKey).map((e) => [e.importKey!, e])
      );

      let imported = 0;
      let updated = 0;

      for (const { row, key, user } of validEntries) {
        const existing = existingByKey.get(key);
        const newPosition = row.result === "PRIZE_WON" ? "Prize Won" : "Participant";
        const { points: resolvedPoints, rubricId } = resolveSheetRowPoints(row, rubrics);
        const semesterLabel = row.semester ? `Sem ${row.semester}` : null;
        const eventDate = row.date ? new Date(`${row.date}T00:00:00.000Z`) : new Date();
        const desc = describeRow(row);

        if (!existing) {
          if (sheet.autoApprove) {
            const created = await tx.achievement.create({
              data: {
                userId: user.id,
                title: row.eventName.trim(),
                category: row.category,
                position: newPosition,
                prize: row.prizeAmount ?? null,
                semester: semesterLabel,
                date: eventDate,
                description: desc,
                status: "APPROVED",
                pointsAwarded: resolvedPoints,
                reviewedBy: opts.actorId ?? "GOOGLE_SHEET_SYNC",
                rubricId,
                importKey: key,
              },
            });

            const [updatedUser] = await tx.$queryRaw<Array<{ points: number }>>`
              UPDATE "User"
              SET points = GREATEST(0, points + ${resolvedPoints})
              WHERE id = ${user.id}
              RETURNING points`;

            if (updatedUser) {
              redisUpdates.set(user.id, { house: user.house, points: updatedUser.points });
            }

            if (resolvedPoints !== 0) {
              await tx.pointsTransaction.create({
                data: {
                  userId: user.id,
                  delta: resolvedPoints,
                  reason: `Live Sheet: ${row.eventName.trim()} (${newPosition})`,
                  referenceType: "ACHIEVEMENT",
                  referenceId: created.id,
                  createdBy: opts.actorId ?? "GOOGLE_SHEET_SYNC",
                },
              });
            }
          } else {
            await tx.achievement.create({
              data: {
                userId: user.id,
                title: row.eventName.trim(),
                category: row.category,
                position: newPosition,
                prize: row.prizeAmount ?? null,
                semester: semesterLabel,
                date: eventDate,
                description: desc,
                status: "PENDING_VERIFICATION",
                pointsAwarded: null,
                rubricId,
                importKey: key,
              },
            });
          }
          imported++;
          continue;
        }

        // Existing entry: if live auto-approve is active and not explicitly rejected, reconcile deltas
        if (sheet.autoApprove && existing.status !== "REJECTED") {
          const oldPoints = existing.status === "APPROVED" ? (existing.pointsAwarded ?? 0) : 0;
          const needsStatusOrPointsSync =
            existing.status !== "APPROVED" ||
            existing.position !== newPosition ||
            oldPoints !== resolvedPoints;

          if (needsStatusOrPointsSync) {
            const delta = resolvedPoints - oldPoints;
            await tx.achievement.update({
              where: { id: existing.id },
              data: {
                status: "APPROVED",
                position: newPosition,
                prize: row.prizeAmount ?? null,
                pointsAwarded: resolvedPoints,
                reviewedBy: opts.actorId ?? "GOOGLE_SHEET_SYNC",
                rubricId,
              },
            });

            if (delta !== 0) {
              const [updatedUser] = await tx.$queryRaw<Array<{ points: number }>>`
                UPDATE "User"
                SET points = GREATEST(0, points + ${delta})
                WHERE id = ${user.id}
                RETURNING points`;

              if (updatedUser) {
                redisUpdates.set(user.id, { house: user.house, points: updatedUser.points });
              }

              await tx.pointsTransaction.create({
                data: {
                  userId: user.id,
                  delta,
                  reason: `Live Sheet Update: ${row.eventName.trim()} (${newPosition})`,
                  referenceType: "ACHIEVEMENT",
                  referenceId: existing.id,
                  createdBy: opts.actorId ?? "GOOGLE_SHEET_SYNC",
                },
              });
            }
            updated++;
            continue;
          }
        }

        skipped++;
      }

      const summary: SheetSyncSummary = {
        totalRows: rows.length,
        imported,
        updated,
        skipped,
        errors,
        autoApproved: sheet.autoApprove,
        unchanged: false,
      };

      const savedSheet = await tx.linkedSheet.update({
        where: { id: sheet.id },
        data: {
          lastSyncedAt: new Date(),
          lastSyncHash: syncHash,
          lastRowCount: rows.length,
          lastSyncSummary: summary as unknown as Prisma.InputJsonValue,
          lastError: null,
        },
      });

      if (imported > 0 || updated > 0) {
        await tx.auditLog.create({
          data: {
            actorId: opts.actorId ?? sheet.createdById,
            action: "GOOGLE_SHEET_SYNC",
            targetType: "LinkedSheet",
            targetId: sheet.id,
            metadata: summary as unknown as Prisma.InputJsonValue,
          },
        });
      }

      return { summary, sheet: savedSheet };
    });

    if (redisUpdates.size > 0) {
      try {
        const pipeline = redis.pipeline();
        for (const [userId, data] of redisUpdates.entries()) {
          pipeline.zadd(getOverallKey(), data.points, userId);
          pipeline.zadd(getHouseKey(data.house), data.points, userId);
        }
        await pipeline.exec();
      } catch (err) {
        console.warn(
          "[googleSheetsSync] Redis write-through skipped:",
          err instanceof Error ? err.message : err
        );
      }

      await recalculateHouseScores().catch((err) => {
        console.warn("[googleSheetsSync] House score recalculation failed:", err);
      });
    }

    return {
      unchanged: false,
      summary: txOutput.summary,
      sheet: txOutput.sheet,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sheet sync failed";
    await prisma.linkedSheet
      .update({
        where: { id: sheet.id },
        data: { lastError: msg },
      })
      .catch(() => {});

    if (err instanceof SheetSyncError) throw err;
    throw new SheetSyncError(msg, 500);
  }
}

export async function syncAllActiveSheets(): Promise<{
  totalSheets: number;
  synced: number;
  changed: number;
  failed: number;
}> {
  const sheets = await prisma.linkedSheet.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });

  let synced = 0;
  let changed = 0;
  let failed = 0;

  for (const sheet of sheets) {
    try {
      const result = await syncLinkedSheet(sheet.id, { actorId: "AUTO_SYNC" });
      synced++;
      if (!result.unchanged && (result.summary.imported > 0 || result.summary.updated > 0)) {
        changed++;
      }
    } catch (err) {
      failed++;
      console.warn(
        `[googleSheetsSync] Sheet ${sheet.name} (${sheet.sheetId}) failed:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return { totalSheets: sheets.length, synced, changed, failed };
}

/**
 * Throttled background poll called by the live Leaderboard UI.
 * Uses a Redis SET NX EX lock (with an in-memory fallback) so all Vercel serverless
 * instances combined never hit Google Sheets more than once per cooldown window.
 */
export async function pollLinkedSheetsIfDue(cooldownSeconds = 45): Promise<{
  synced: boolean;
  changed: boolean;
  throttled: boolean;
}> {
  const now = Date.now();
  if (now - lastPollTimestampMs < cooldownSeconds * 1000) {
    return { synced: false, changed: false, throttled: true };
  }

  let acquiredLock = true;
  try {
    const setRes = await redis.set(
      "sheets:autosync:lock",
      "1",
      "EX",
      cooldownSeconds,
      "NX"
    );
    acquiredLock = setRes === "OK";
  } catch {
    // Redis unavailable / quota hit: fall back to in-memory cooldown timestamp
    acquiredLock = true;
  }

  lastPollTimestampMs = now;

  if (!acquiredLock) {
    return { synced: false, changed: false, throttled: true };
  }

  const activeCount = await prisma.linkedSheet.count({ where: { isActive: true } });
  if (activeCount === 0) {
    return { synced: false, changed: false, throttled: false };
  }

  const result = await syncAllActiveSheets();
  return {
    synced: result.synced > 0,
    changed: result.changed > 0,
    throttled: false,
  };
}
