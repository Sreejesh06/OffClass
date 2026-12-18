import { useMemo, useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet } from "lucide-react";
import {
  buildImportRows,
  guessColumnMapping,
  mappableColumns,
  parseCsv,
  type ColumnMapping,
  type ImportField,
  type ImportResponse,
  type ImportRow,
  type RowProblem,
} from "shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { api } from "../lib/api";

const FIELDS: Array<{ field: ImportField; label: string; required?: boolean }> = [
  { field: "rollNo", label: "Roll number", required: true },
  { field: "eventName", label: "Event name", required: true },
  { field: "type", label: "Hackathon / CTF", required: true },
  { field: "result", label: "Prize won / participated" },
  { field: "fromDate", label: "From date" },
  { field: "semester", label: "Semester" },
  { field: "prizeAmount", label: "Prize amount" },
  { field: "organiser", label: "Organiser" },
  { field: "scope", label: "Internal / external" },
  { field: "mode", label: "Mode" },
  { field: "days", label: "No. of days" },
  { field: "teamName", label: "Team name" },
];

type PreviewRow = {
  sourceRow: number;
  rollNo: string;
  eventName: string;
  result: string;
  studentName?: string;
  status: "ready" | "duplicate" | "error";
  reason?: string;
  dateMissing?: boolean;
};

const STATUS_STYLE: Record<PreviewRow["status"], string> = {
  ready: "text-emerald-600 dark:text-emerald-400",
  duplicate: "text-muted-foreground",
  error: "text-[#FF5400]",
};

export function AdminImportTab() {
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [fillDown, setFillDown] = useState(true);
  const [preview, setPreview] = useState<{ response: ImportResponse; problems: RowProblem[]; rows: ImportRow[] } | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [error, setError] = useState("");

  const headers = table[0] ?? [];
  const missingRequired = FIELDS.filter((f) => f.required && mapping[f.field] === undefined);

  const built = useMemo(
    () => (table.length > 1 ? buildImportRows(table, mapping, { fillDown }) : { rows: [], problems: [] }),
    [table, mapping, fillDown],
  );

  const resetResults = () => {
    setPreview(null);
    setImported(null);
    setError("");
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    resetResults();
    if (!file) return;
    const parsed = parseCsv(await file.text());
    setFileName(file.name);
    setTable(parsed);
    setMapping(guessColumnMapping(parsed[0] ?? []));
  };

  const send = useMutation({
    mutationFn: async (dryRun: boolean) =>
      (await api.post<ImportResponse>("/admin/achievements/import", { dryRun, rows: built.rows })).data,
    onSuccess: (response, dryRun) => {
      if (dryRun) {
        setPreview({ response, problems: built.problems, rows: built.rows });
      } else {
        setImported(response.summary.imported);
        setPreview(null);
        void queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
      }
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(msg ?? "Something went wrong. Check the file and try again.");
    },
  });

  // Rows that failed in the browser (no roll number, missing type…) never reach the server.
  const checkRows = () => {
    resetResults();
    if (built.rows.length > 0) {
      send.mutate(true);
      return;
    }
    setPreview({
      response: { summary: { ready: 0, duplicate: 0, error: 0, dateMissing: 0, imported: 0 }, rows: [] },
      problems: built.problems,
      rows: [],
    });
  };

  const previewRows: PreviewRow[] = useMemo(() => {
    if (!preview) return [];
    const byRow = new Map(preview.rows.map((r) => [r.sourceRow, r]));
    const server = preview.response.rows.map((r) => {
      const src = byRow.get(r.sourceRow);
      return {
        ...r,
        rollNo: src?.rollNo ?? "",
        eventName: src?.eventName ?? "",
        result: src?.result === "PRIZE_WON" ? "Prize won" : "Participated",
      };
    });
    const client = preview.problems.map((p) => ({
      sourceRow: p.sourceRow,
      rollNo: "",
      eventName: "",
      result: "",
      status: "error" as const,
      reason: p.reason,
    }));
    return [...server, ...client].sort((a, b) => a.sourceRow - b.sourceRow);
  }, [preview]);

  const summary = preview && {
    ...preview.response.summary,
    error: preview.response.summary.error + preview.problems.length,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-1.5">
        <span className="font-mono text-[11px] font-semibold tracking-widest text-[#FF5400] uppercase">
          Participation sheet import
        </span>
        <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
          Import hackathon &amp; CTF participation
        </h2>
        <p className="m-0 max-w-2xl text-sm text-muted-foreground">
          Open the batch&apos;s sheet, select the <strong>Participation Details</strong> tab, then
          File → Download → Comma-separated values (.csv). Rows are added to Point approvals as
          pending; nobody gets points until they are approved. Phone numbers and emails in the sheet
          stay on this computer.
        </p>
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-secondary/35 px-4 py-3 text-sm text-foreground hover-fine:hover:bg-secondary/60">
        <FileSpreadsheet size={16} className="text-[#FF5400]" />
        <span>{fileName ? `${fileName} · ${Math.max(table.length - 1, 0)} rows` : "Choose CSV file…"}</span>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void onFile(e)} />
      </label>

      {headers.length > 0 ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
          <h3 className="m-0 text-sm font-semibold text-foreground">Columns</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map(({ field, label, required }) => (
              <label key={field} className="flex flex-col gap-1 text-xs text-muted-foreground">
                <span>
                  {label}
                  {required ? <span className="text-[#FF5400]"> *</span> : null}
                </span>
                <select
                  className="h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground"
                  value={mapping[field] ?? ""}
                  onChange={(e) => {
                    resetResults();
                    const v = e.target.value;
                    setMapping((m) => {
                      const next = { ...m };
                      if (v === "") delete next[field];
                      else next[field] = Number(v);
                      return next;
                    });
                  }}
                >
                  <option value="">— not in sheet —</option>
                  {mappableColumns(headers).map(({ index: i, header: h }) => (
                    <option key={i} value={i}>
                      {h.replace(/\s+/g, " ").trim() || `Column ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={fillDown}
              onChange={(e) => {
                resetResults();
                setFillDown(e.target.checked);
              }}
            />
            Blank roll number = same student as the row above
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={missingRequired.length > 0 || send.isPending || table.length < 2}
              onClick={checkRows}
            >
              Check rows
            </Button>
            {missingRequired.length > 0 ? (
              <span className="text-xs text-[#FF5400]">
                Choose a column for: {missingRequired.map((f) => f.label).join(", ")}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {error ? <p className="m-0 text-sm text-[#FF5400]">{error}</p> : null}

      {imported !== null ? (
        <p className="m-0 rounded-xl border border-border bg-secondary/35 px-4 py-3 text-sm text-foreground">
          Imported {imported} {imported === 1 ? "entry" : "entries"}. Review them in{" "}
          <strong>Point approvals</strong>.
        </p>
      ) : null}

      {summary ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
            <span className={STATUS_STYLE.ready}>● {summary.ready} ready</span>
            <span className={STATUS_STYLE.duplicate}>○ {summary.duplicate} already imported</span>
            <span className={STATUS_STYLE.error}>✕ {summary.error} with problems</span>
            <span className="text-amber-600 dark:text-amber-400">⚠ {summary.dateMissing} without a date</span>
          </div>
          <div className="max-h-[28rem] overflow-auto rounded-2xl border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-secondary">
                <tr>
                  {["Sheet row", "Roll no.", "Student", "Event", "Result", "Status"].map((h) => (
                    <th key={h} className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((r) => (
                  <tr key={r.sourceRow} className="border-t border-border">
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.sourceRow}</td>
                    <td className="px-3 py-2 font-mono text-xs">{r.rollNo || "—"}</td>
                    <td className="px-3 py-2">{r.studentName ?? "—"}</td>
                    <td className="px-3 py-2">{r.eventName || "—"}</td>
                    <td className="px-3 py-2 text-xs">{r.result || "—"}</td>
                    <td className={cn("px-3 py-2 text-xs", STATUS_STYLE[r.status])}>
                      {r.status === "ready" ? "Ready" : r.status === "duplicate" ? "Already imported" : r.reason}
                      {r.dateMissing ? <span className="text-amber-600 dark:text-amber-400"> · no date</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <Button
              type="button"
              disabled={summary.ready === 0 || send.isPending}
              onClick={() => send.mutate(false)}
            >
              Import {summary.ready} {summary.ready === 1 ? "row" : "rows"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
