import { z } from "zod";

/**
 * Turns a batch's hackathon/CTF participation sheet (downloaded from Google Sheets as CSV)
 * into clean rows ready for the import endpoint. Runs in the teacher's browser, so only the
 * mapped columns are ever sent to the server: the sheet's phone and email columns never leave it.
 */

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** RFC 4180 CSV: quoted fields may contain commas, newlines and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const table: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const endRow = () => {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) table.push(row);
    row = [];
    field = "";
  };

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      endRow();
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) endRow();
  return table;
}

// ---------------------------------------------------------------------------
// Column mapping
// ---------------------------------------------------------------------------

export type ImportField =
  | "rollNo"
  | "eventName"
  | "type"
  | "fromDate"
  | "semester"
  | "result"
  | "prizeAmount"
  | "organiser"
  | "scope"
  | "mode"
  | "days"
  | "teamName"
  | "points";

export type ColumnMapping = Partial<Record<ImportField, number>>;

// Checked in this order; the first unused header containing a keyword wins.
const FIELD_KEYWORDS: Array<[ImportField, string[]]> = [
  ["rollNo", ["roll"]],
  ["eventName", ["name of the hackathon"]],
  ["type", ["hackathon/ctf", "hackathon/ ctf"]],
  ["fromDate", ["from date"]],
  ["semester", ["semester"]],
  ["result", ["prize won"]],
  ["prizeAmount", ["prize amount"]],
  ["organiser", ["organizing"]],
  ["scope", ["internal"]],
  ["mode", ["mode"]],
  ["days", ["no of days"]],
  ["teamName", ["name of the team"]],
  ["points", ["points", "marks", "score"]],
];

// Columns that hold personal contact details are never mapped to anything.
const PRIVATE_HEADER = /contact|phone|mail/;

const normaliseHeader = (h: string) => h.toLowerCase().replace(/\s+/g, " ").trim();

export function isPrivateHeader(header: string): boolean {
  return PRIVATE_HEADER.test(normaliseHeader(header));
}

/** Columns a teacher may map by hand: contact columns (phone, email) are never offered. */
export function mappableColumns(headers: string[]): Array<{ index: number; header: string }> {
  return headers
    .map((header, index) => ({ index, header }))
    .filter(({ header }) => !PRIVATE_HEADER.test(normaliseHeader(header)));
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const norm = headers.map(normaliseHeader);
  const used = new Set<number>();
  const mapping: ColumnMapping = {};
  for (const [field, keywords] of FIELD_KEYWORDS) {
    const idx = norm.findIndex(
      (h, i) => !used.has(i) && !PRIVATE_HEADER.test(h) && keywords.some((k) => h.includes(k))
    );
    if (idx >= 0) {
      mapping[field] = idx;
      used.add(idx);
    }
  }
  return mapping;
}

// ---------------------------------------------------------------------------
// Dates (the sheets are always day-first, in many spellings)
// ---------------------------------------------------------------------------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function monthNumber(token: string): number | null {
  if (/^\d{1,2}$/.test(token)) return Number(token);
  const idx = MONTHS.indexOf(token.slice(0, 3).toLowerCase());
  return idx >= 0 && /^[a-z]+$/i.test(token) ? idx + 1 : null;
}

/** Returns `YYYY-MM-DD`, or null when the value is blank or not a real calendar date. */
export function parseDayFirstDate(value: string): string | null {
  const m = value
    .trim()
    .match(/^(\d{1,2})\s*[-/ ]\s*([a-z]+|\d{1,2})\s*[-/ ]\s*(\d{2}|\d{4})(?:\s.*)?$/i);
  if (!m) return null;
  const day = Number(m[1]);
  const month = monthNumber(m[2] ?? "");
  let year = Number(m[3]);
  if (month === null) return null;
  if (year < 100) year += 2000;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export const ImportRowSchema = z.object({
  sourceRow: z.number().int().min(1),
  rollNo: z.string().trim().min(1).max(20),
  eventName: z.string().trim().min(1).max(200),
  category: z.enum(["HACKATHON", "CTF"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  semester: z.number().int().min(1).max(10).nullable(),
  result: z.enum(["PRIZE_WON", "PARTICIPATED"]),
  prizeAmount: z.string().max(100).optional(),
  details: z.string().max(1000).optional(),
  points: z.number().int().min(0).max(1000).optional(),
});
export type ImportRow = z.infer<typeof ImportRowSchema>;

export const ImportRequestSchema = z.object({
  dryRun: z.boolean(),
  rows: z.array(ImportRowSchema).max(2000),
});
export type ImportRequest = z.infer<typeof ImportRequestSchema>;

export type RowProblem = { sourceRow: number; reason: string };

export type ImportRowResult = {
  sourceRow: number;
  status: "ready" | "duplicate" | "error";
  reason?: string;
  studentName?: string;
  dateMissing?: boolean;
};

export type ImportResponse = {
  summary: { ready: number; duplicate: number; error: number; dateMissing: number; imported: number };
  rows: ImportRowResult[];
};

const cell = (r: string[], idx: number | undefined) =>
  idx === undefined ? "" : (r[idx] ?? "").replace(/\s+/g, " ").trim();

function categoryOf(value: string): ImportRow["category"] | null {
  const v = value.toLowerCase();
  if (v === "hackathon") return "HACKATHON";
  if (v === "ctf") return "CTF";
  return null;
}

function detailsOf(r: string[], m: ColumnMapping): string | undefined {
  const days = cell(r, m.days);
  const team = cell(r, m.teamName);
  const parts = [
    cell(r, m.organiser),
    cell(r, m.scope),
    cell(r, m.mode),
    /^\d+$/.test(days) ? `${days} ${days === "1" ? "day" : "days"}` : days,
    team ? `Team: ${team}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

/**
 * Maps a parsed sheet (header row first) to import rows. With `fillDown`, a blank roll number
 * means "same student as the row above"; it never reaches past a row that has its own roll number.
 */
export function buildImportRows(
  table: string[][],
  mapping: ColumnMapping,
  opts: { fillDown: boolean }
): { rows: ImportRow[]; problems: RowProblem[] } {
  const rows: ImportRow[] = [];
  const problems: RowProblem[] = [];
  let lastRoll = "";

  table.slice(1).forEach((r, i) => {
    const sourceRow = i + 2;
    const ownRoll = cell(r, mapping.rollNo).toUpperCase();
    if (ownRoll) lastRoll = ownRoll;
    const rollNo = ownRoll || (opts.fillDown ? lastRoll : "");
    const eventName = cell(r, mapping.eventName);
    const category = categoryOf(cell(r, mapping.type));

    if (!rollNo) return void problems.push({ sourceRow, reason: "No roll number" });
    if (!eventName) return void problems.push({ sourceRow, reason: "Missing event name" });
    if (!category) return void problems.push({ sourceRow, reason: "Missing type" });

    const semester = Number.parseInt(cell(r, mapping.semester), 10);
    const prizeAmount = cell(r, mapping.prizeAmount);
    const details = detailsOf(r, mapping);

    let explicitPoints: number | undefined;
    if (mapping.points !== undefined) {
      const rawPoints = cell(r, mapping.points);
      if (rawPoints !== "") {
        if (!/^\d+$/.test(rawPoints)) {
          return void problems.push({ sourceRow, reason: "Invalid points value" });
        }
        const parsedPoints = Number.parseInt(rawPoints, 10);
        if (parsedPoints < 0 || parsedPoints > 1000) {
          return void problems.push({ sourceRow, reason: "Invalid points value" });
        }
        explicitPoints = parsedPoints;
      }
    }

    rows.push({
      sourceRow,
      rollNo,
      eventName,
      category,
      date: parseDayFirstDate(cell(r, mapping.fromDate)),
      semester: Number.isInteger(semester) && semester >= 1 && semester <= 10 ? semester : null,
      result: /prize won/i.test(cell(r, mapping.result)) ? "PRIZE_WON" : "PARTICIPATED",
      ...(prizeAmount ? { prizeAmount } : {}),
      ...(details ? { details } : {}),
      ...(explicitPoints !== undefined ? { points: explicitPoints } : {}),
    });
  });

  return { rows, problems };
}

export type ParsedGoogleSheetUrl = {
  sheetId: string;
  gid: string;
  normalizedUrl: string;
};

/**
 * Extracts a Google Spreadsheet ID and optional tab GID from a standard Google Sheets URL or bare ID.
 * Rejects published-to-web `/spreadsheets/d/e/...` links and non-Google domains to prevent SSRF.
 */
export function parseGoogleSheetUrl(
  input: string,
  gidOverride?: string
): ParsedGoogleSheetUrl | null {
  const trimmed = input.trim();
  if (!trimmed || /\/spreadsheets\/d\/e\//i.test(trimmed)) return null;

  let sheetId: string | null = null;
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    sheetId = trimmed;
  } else {
    const match = trimmed.match(
      /^https?:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,120})(?:[/?#]|$)/i
    );
    if (match?.[1]) sheetId = match[1];
  }
  if (!sheetId) return null;

  let gid = "0";
  const override = gidOverride?.trim();
  if (override) {
    if (!/^\d{1,12}$/.test(override)) return null;
    gid = override;
  } else {
    const gidMatch = trimmed.match(/[?&#]gid=(\d{1,12})/);
    if (gidMatch?.[1]) gid = gidMatch[1];
  }

  return {
    sheetId,
    gid,
    normalizedUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit#gid=${gid}`,
  };
}
