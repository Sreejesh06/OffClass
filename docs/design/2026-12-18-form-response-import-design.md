# Importing hackathon/CTF participation sheets into the approval queue

## Why

Hackathon and CTF participation for each batch is collected in a Google Sheet
("II CYS / III CYS – Hackathon Participation Data"), then tallied by hand. Cryptid
already has the rest of the pipeline: a published points rubric, a teacher approval
queue, house and overall leaderboards, an audit trail, and CSV export. The missing
piece is getting the sheet's rows into Cryptid without retyping ~500 entries.

## What the real sheets look like (checked 2026-12-18)

Both workbooks have a master tab **"Participation Details"** (III CYS: 272 rows,
55 students; II CYS: 245 rows, 61 students). The other tabs ("Copy of …", "I Year",
"Sem2 PRINT", "Count", …) are subsets or print layouts of the same data.

Columns of the master tab:

| Column | Notes |
|---|---|
| S.NO | only on a student's first row |
| Roll No. | `24SY001` / `25SY001` format, matches Cryptid's seeded `rollNo`. **Only filled on a student's first row; following rows are blank and belong to the same student** (≈80% of rows are blank-roll continuation rows). |
| Student Name | first row only |
| Proof Link: Contact No | **actually holds phone numbers**, not links |
| E-mail Id | personal email |
| Name of the Team | often blank |
| Participated Year (I/II/III), Participated Semester (1–5) | |
| Hackathon/CTF | `Hackathon` or `CTF` (a few blank) |
| Name of the Hackathon/CTF | free text, inconsistent case (`JUNIOR CRYPT` / `Junior crypt`) |
| Name of Organizing Institute | free text |
| Internal / External | |
| Mode (Physical / Online) | |
| No of days | |
| From Date, To Date | header says DD-MON-YYYY but values are mixed: `08-04-2025`, `20/02/2026`, `04-07-26`, `11 July 2026`, `24-July-2026`, `14-July -2026`, `17-Apr-2026`, `5-6-2025`. Always day-first. Blank on ~10% (III) and ~50% (II) of rows. |
| Venue | |
| Prize Won / Participated | `Participated` or `Prize Won` (a few blank) |
| Prize Amount / Voucher | mostly blank |

There is no Timestamp column (the sheet is filled directly, not via a Form).

## Goals

- A teacher downloads the master tab as CSV (File → Download → CSV) and uploads it;
  every valid row becomes a pending achievement in the existing approval queue.
- Blank roll numbers are filled down from the row above (same student).
- Rows are matched to students by roll number; problems are shown in a preview before
  anything is saved.
- Re-uploading the same sheet (it keeps growing each semester) imports only new rows.
- Each imported row carries a suggested rubric item so teachers can approve many rows
  quickly.

## Non-goals

- No live Google connection. No automatic approval or points.
- Not importing the per-year / per-semester / print tabs: they duplicate the master tab.

## Anti-goals

- Phone numbers and personal emails from the sheet must never be sent to the server
  or stored. Only the mapped columns leave the browser.
- A wrong roll number must never attach a row to the wrong student: unmatched rows are
  reported, not guessed. Fill-down never crosses a row that has its own roll number.

## Approaches considered

1. **CSV upload into the approval queue (chosen).** No Google setup; reuses review,
   rubric, audit and leaderboard code.
2. **Live Google Sheets sync.** Needs a college-managed Google service account.
3. **Direct mark entry per student.** Loses "every point has a logged reason".

## Design

**Column mapping.** After upload the importer guesses columns from header names and
the teacher can correct them. Fields: roll number (required), event name (required),
type (Hackathon/CTF), from date, semester, result (Prize Won/Participated), prize
amount, organiser, internal/external, mode, team name. Headers containing
`contact`, `phone` or `mail` are never auto-mapped, and the importer has no field that
could hold them.

**Fill-down.** On by default ("Blank roll number = same student as the row above").
A row with no roll number and no earlier roll number is an error.

**How a row becomes an achievement.**
- `category`: `Hackathon` → `HACKATHON`, `CTF` → `CTF`; blank → error "Missing type".
- `title`: event name, trimmed.
- `position`: `Prize Won` → "Prize Won", `Participated` or blank → "Participant".
- `prize`: prize amount if given.
- `semester`: "Sem N" from the semester column.
- `date`: from date, day-first, accepting all formats listed above (two-digit years
  are 20xx). If blank or unreadable, the row still imports: date is set to the import
  day and the preview and description say "Date not given in sheet".
- `description`: organiser · Internal/External · mode · N days · team name (only parts
  present), plus the date note when applicable.
- `rubricId` (suggested points): `Participated` → `COMP_ATTEND`, `Prize Won` →
  `COMP_WIN`, taken from the existing rubric table.
- `status` stays `PENDING_VERIFICATION`; `pointsAwarded` stays empty.

**Duplicates.** Import key = SHA-256 of roll number + event name (lowercased, spaces
collapsed) + from date (or "Sem N" when the date is blank). Stored in a new nullable
unique column on achievements; duplicate rows within one upload and across re-uploads
are skipped and listed as duplicates.

**Preview then commit.** One endpoint, dry-run and commit modes. Preview shows counts
(ready / duplicate / error / date missing) and a row table with reasons.

**Approving in bulk.** The approval queue gets checkboxes and an "Approve selected"
button that approves each selected achievement with its suggested rubric points,
using the same per-item logic as single approval (one audit entry each). Without
this, ~500 imported rows would mean ~500 individual clicks.

**Permissions.** Teachers and admins only, enforced server-side. Each import writes an
audit entry with counts.

**Limits.** 2,000 rows per upload.
