export type YearOfStudyFilter = 1 | 2 | 3 | 4;

export interface StudentBatchInfo {
  admissionYear: number | null;
  graduationYear: number | null;
  yearOfStudy: number | null;
  yearLabel: string | null;
  batchLabel: string | null;
  displayLabel: string | null;
}

export interface BatchDerivationInput {
  rollNo?: string | null;
  email?: string | null;
  role?: string | null;
}

export const YEAR_OF_STUDY_OPTIONS: ReadonlyArray<{
  value: YearOfStudyFilter;
  label: string;
  shortLabel: string;
}> = [
  { value: 1, label: "1st Year", shortLabel: "1st Yr" },
  { value: 2, label: "2nd Year", shortLabel: "2nd Yr" },
  { value: 3, label: "3rd Year", shortLabel: "3rd Yr" },
  { value: 4, label: "4th Year", shortLabel: "4th Yr" },
] as const;

const MIN_ADMISSION_YEAR = 2015;
const MAX_ADMISSION_YEAR = 2045;
const DEGREE_DURATION_YEARS = 4;

const EMPTY_BATCH_INFO: StudentBatchInfo = {
  admissionYear: null,
  graduationYear: null,
  yearOfStudy: null,
  yearLabel: null,
  batchLabel: null,
  displayLabel: null,
};

/**
 * Returns the starting calendar year of the Indian academic session (July to June).
 * From July onward (month >= 7), the active academic year starts in the current calendar year.
 * From January to June, it started in the previous calendar year.
 */
export function getAcademicStartYear(now: Date = new Date()): number {
  const month = now.getMonth() + 1;
  return month >= 7 ? now.getFullYear() : now.getFullYear() - 1;
}

/**
 * Extracts a 4-digit admission year from SECE roll numbers such as:
 * 24SY001, 23CS042, 25CY011, 22CS009, 24SY301, 24CYS012, or 2024SY001.
 */
export function extractAdmissionYearFromRollNo(
  rollNo?: string | null,
): number | null {
  if (!rollNo || typeof rollNo !== "string") return null;
  const cleaned = rollNo.trim().toUpperCase();
  if (!cleaned) return null;

  const fourDigitMatch = /^(20\d{2})[A-Z]{2,5}\d{2,4}[A-Z]?$/.exec(cleaned);
  if (fourDigitMatch) {
    const year = Number(fourDigitMatch[1]);
    return year >= MIN_ADMISSION_YEAR && year <= MAX_ADMISSION_YEAR ? year : null;
  }

  const twoDigitMatch = /^(\d{2})[A-Z]{2,5}\d{2,4}[A-Z]?$/.exec(cleaned);
  if (twoDigitMatch) {
    const year = 2000 + Number(twoDigitMatch[1]);
    return year >= MIN_ADMISSION_YEAR && year <= MAX_ADMISSION_YEAR ? year : null;
  }

  return null;
}

/**
 * Extracts a 4-digit admission year from SECE student emails such as:
 * aravind.j2024csecs@sece.ac.in, divyanand.rs2024lcs@sece.ac.in, or name.2025cy@sece.ac.in.
 */
export function extractAdmissionYearFromEmail(
  email?: string | null,
): number | null {
  if (!email || typeof email !== "string") return null;
  const cleaned = email.trim().toLowerCase();
  const atIndex = cleaned.lastIndexOf("@");
  if (atIndex <= 0) return null;

  const localPart = cleaned.slice(0, atIndex);
  const domain = cleaned.slice(atIndex + 1);
  if (domain !== "sece.ac.in") return null;

  const match = /(?:^|[^0-9])(20[1-4]\d)(?=[a-z]|$)/i.exec(localPart);
  if (!match) return null;

  const year = Number(match[1]);
  return year >= MIN_ADMISSION_YEAR && year <= MAX_ADMISSION_YEAR ? year : null;
}

export function formatYearLabel(yearOfStudy: number): string {
  if (yearOfStudy <= 1) return "1st Year";
  if (yearOfStudy === 2) return "2nd Year";
  if (yearOfStudy === 3) return "3rd Year";
  if (yearOfStudy === 4) return "4th Year";
  return "Alumni";
}

/**
 * Deterministically derives a student's academic year of study and 4-year batch range
 * from rollNo with fallback to SECE email. Non-student roles return null fields.
 */
export function deriveStudentBatch(
  input: BatchDerivationInput,
  now: Date = new Date(),
): StudentBatchInfo {
  if (input.role && input.role.toUpperCase() !== "STUDENT") {
    return { ...EMPTY_BATCH_INFO };
  }

  const admissionYear =
    extractAdmissionYearFromRollNo(input.rollNo) ??
    extractAdmissionYearFromEmail(input.email);

  if (admissionYear === null) {
    return { ...EMPTY_BATCH_INFO };
  }

  const academicStartYear = getAcademicStartYear(now);
  if (admissionYear > academicStartYear + 1) {
    return { ...EMPTY_BATCH_INFO };
  }

  const rawYearOfStudy = academicStartYear - admissionYear + 1;
  const yearOfStudy = rawYearOfStudy < 1 ? 1 : rawYearOfStudy;
  const graduationYear = admissionYear + DEGREE_DURATION_YEARS;
  const yearLabel = formatYearLabel(yearOfStudy);
  const batchLabel = `${admissionYear}-${graduationYear}`;
  const displayLabel = `${yearLabel} · ${batchLabel}`;

  return {
    admissionYear,
    graduationYear,
    yearOfStudy,
    yearLabel,
    batchLabel,
    displayLabel,
  };
}

/**
 * Parses an optional year query/filter value ("1", "2", "3", "4") into a valid YearOfStudyFilter.
 * Returns null for empty/"all" or unrecognized values.
 */
export function parseYearFilter(raw: unknown): YearOfStudyFilter | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "number") {
    return raw === 1 || raw === 2 || raw === 3 || raw === 4 ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || trimmed === "all") return null;
    if (trimmed === "1") return 1;
    if (trimmed === "2") return 2;
    if (trimmed === "3") return 3;
    if (trimmed === "4") return 4;
  }
  return null;
}

/**
 * Formats derived year and batch labels into a single badge label such as "2nd Year · 2024-2028".
 */
export function formatBatchBadge(input: {
  yearLabel?: string | null;
  batchLabel?: string | null;
}): string | null {
  const parts = [input.yearLabel?.trim(), input.batchLabel?.trim()].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}
