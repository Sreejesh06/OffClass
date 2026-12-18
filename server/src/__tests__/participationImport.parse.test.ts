import { describe, it, expect } from "vitest";
import {
  mappableColumns,
  parseCsv,
  guessColumnMapping,
  parseDayFirstDate,
  buildImportRows,
  ImportRequestSchema,
} from "shared";

// Headers exactly as the batch participation sheets export them (multi-line cells included).
const HEADERS = [
  "S.NO",
  "Roll No.",
  "Student Name",
  "Proof Link: Contact No",
  "E-mail Id",
  "Name of the Team",
  "Participated Year I/II",
  "Participated Semester\n1/2/3",
  "Hackathon/CTF",
  "Name of the Hackathon\n/CTF",
  "Name of Organizing Institute/\nCollege / External agency",
  "Internal / External",
  "Mode\nPhysical / Online",
  "No of days",
  "From Date\n(DD-MON-YYYY)",
  "To Date\n(DD-MON-YYYY)",
  "Venue",
  "Prize Won / Participated",
  "Prize Amount / Voucher \nIf any",
];

function row(v: {
  roll: string;
  event: string;
  type: string;
  result?: string;
  date?: string;
  semester?: string;
  organiser?: string;
  team?: string;
}): string[] {
  const r = new Array(HEADERS.length).fill("");
  r[1] = v.roll;
  r[5] = v.team ?? "";
  r[7] = v.semester ?? "3";
  r[8] = v.type;
  r[9] = v.event;
  r[10] = v.organiser ?? "";
  r[14] = v.date ?? "";
  r[17] = v.result ?? "Participated";
  return r;
}

describe("participation sheet parsing", () => {
  it("parses quoted fields, BOM and CRLF, dropping blank rows", () => {
    expect(parseCsv('\uFEFFa,"b, ""c""\nd"\r\n1,2\r\n,\r\n')).toEqual([
      ["a", 'b, "c"\nd'],
      ["1", "2"],
    ]);
  });

  it("guesses the mapping and never maps contact or email columns", () => {
    const m = guessColumnMapping(HEADERS);
    expect(m).toMatchObject({
      rollNo: 1,
      teamName: 5,
      semester: 7,
      type: 8,
      eventName: 9,
      organiser: 10,
      scope: 11,
      mode: 12,
      days: 13,
      fromDate: 14,
      result: 17,
      prizeAmount: 18,
    });
    expect(Object.values(m)).not.toContain(3);
    expect(Object.values(m)).not.toContain(4);
  });

  it("parses the date formats found in the sheets, day-first", () => {
    expect(
      [
        "08-04-2025",
        "20/02/2026",
        "04-07-26",
        "11 July 2026",
        "24-July-2026",
        "14-July -2026",
        "17-Apr-2026",
        "5-6-2025",
      ].map(parseDayFirstDate)
    ).toEqual([
      "2025-04-08",
      "2026-02-20",
      "2026-07-04",
      "2026-07-11",
      "2026-07-24",
      "2026-07-14",
      "2026-04-17",
      "2025-06-05",
    ]);
    expect(parseDayFirstDate("31-02-2026")).toBeNull();
    expect(parseDayFirstDate("")).toBeNull();
  });

  it("fills roll numbers down until the next student", () => {
    const t = [
      HEADERS,
      row({ roll: "24SY002", event: "HackVega", type: "Hackathon" }),
      row({ roll: "", event: "L3m0n CTF", type: "CTF", result: "Prize Won" }),
      row({ roll: "24SY003", event: "Fiestaa", type: "Hackathon" }),
      row({ roll: "", event: "Crest CTF", type: "CTF" }),
    ];
    const { rows, problems } = buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true });
    expect(rows.map((r) => [r.sourceRow, r.rollNo, r.result])).toEqual([
      [2, "24SY002", "PARTICIPATED"],
      [3, "24SY002", "PRIZE_WON"],
      [4, "24SY003", "PARTICIPATED"],
      [5, "24SY003", "PARTICIPATED"],
    ]);
    expect(problems).toEqual([]);
  });

  it("reports a leading blank roll and a missing type", () => {
    const t = [
      HEADERS,
      row({ roll: "", event: "X", type: "CTF" }),
      row({ roll: "24SY001", event: "Y", type: "" }),
    ];
    expect(buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true }).problems).toEqual([
      { sourceRow: 2, reason: "No roll number" },
      { sourceRow: 3, reason: "Missing type" },
    ]);
  });

  it("maps type, semester, date and details onto each row", () => {
    const data = row({
      roll: "24SY002",
      event: "  HackVega ",
      type: "hackathon",
      date: "20-06-2026",
      semester: "5",
      organiser: "hirepro",
      team: "Nulls",
    });
    data[11] = "External";
    data[12] = "Online";
    data[13] = "1";
    const t = [HEADERS, data];
    const [r] = buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true }).rows;
    expect(r).toMatchObject({
      eventName: "HackVega",
      category: "HACKATHON",
      date: "2026-06-20",
      semester: 5,
      details: "hirepro · External · Online · 1 day · Team: Nulls",
    });
  });

  it("keeps a row with an unreadable date, with date null", () => {
    const t = [HEADERS, row({ roll: "24SY005", event: "Bronco", type: "CTF", date: "" })];
    const { rows, problems } = buildImportRows(t, guessColumnMapping(HEADERS), { fillDown: true });
    expect(problems).toEqual([]);
    expect(rows[0]?.date).toBeNull();
  });

  it("rejects more than 2000 rows", () => {
    const r = {
      sourceRow: 2,
      rollNo: "24SY001",
      eventName: "T",
      category: "CTF",
      date: "2026-01-01",
      semester: 3,
      result: "PARTICIPATED",
    };
    expect(ImportRequestSchema.safeParse({ dryRun: true, rows: [r] }).success).toBe(true);
    expect(
      ImportRequestSchema.safeParse({ dryRun: true, rows: Array(2001).fill(r) }).success
    ).toBe(false);
  });

  it("never offers phone or email columns for manual mapping", () => {
    const headers = ["Roll No.", "Proof Link: Contact No", "E-mail Id", "Phone", "Name of the Team"];
    expect(mappableColumns(headers)).toEqual([
      { index: 0, header: "Roll No." },
      { index: 4, header: "Name of the Team" },
    ]);
  });
});
