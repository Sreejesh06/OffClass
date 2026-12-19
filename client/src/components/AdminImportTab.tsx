import { useMemo, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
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

interface LinkedSheetRecord {
  id: string;
  name: string;
  sheetId: string;
  gid: string;
  sheetUrl: string;
  fillDown: boolean;
  autoApprove: boolean;
  isActive: boolean;
  webhookSecret: string;
  lastSyncedAt: string | null;
  lastRowCount: number;
  lastSyncSummary: {
    imported?: number;
    updated?: number;
    skipped?: number;
    errors?: number;
    totalRows?: number;
    unchanged?: boolean;
  } | null;
  lastError: string | null;
}

const FIELDS: Array<{ field: ImportField; label: string; required?: boolean }> = [
  { field: "rollNo", label: "Roll number", required: true },
  { field: "eventName", label: "Event name", required: true },
  { field: "type", label: "Hackathon / CTF", required: true },
  { field: "result", label: "Prize won / participated" },
  { field: "points", label: "Points (optional)" },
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

function buildAppsScriptSnippet(sheet: LinkedSheetRecord): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-site.vercel.app";
  return `// Paste into Extensions → Apps Script in Google Sheets, then add an Installable "On edit" trigger for onSheetEdit.
function onSheetEdit() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Participation Details")
    || SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var values = sheet.getDataRange().getDisplayValues();
  UrlFetchApp.fetch("${origin}/api/integrations/sheets/webhook", {
    method: "post",
    contentType: "application/json",
    headers: { "X-Sheet-Webhook-Secret": "${sheet.webhookSecret}" },
    payload: JSON.stringify({
      sheetId: "${sheet.sheetId}",
      gid: "${sheet.gid}",
      table: values
    }),
    muteHttpExceptions: true
  });
}`;
}

const REQUIRED_FIELDS = FIELDS.filter((f) => f.required);
const OPTIONAL_FIELDS = FIELDS.filter((f) => !f.required);

export interface AdminImportTabProps {
  onNavigateTab?: (tab: "approvals") => void;
}

export function AdminImportTab({ onNavigateTab }: AdminImportTabProps) {
  const queryClient = useQueryClient();

  const [importMode, setImportMode] = useState<"sheets" | "csv">("sheets");

  // Live Google Sheets connection state
  const [sheetName, setSheetName] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [liveAutoApprove, setLiveAutoApprove] = useState(true);
  const [liveFillDown, setLiveFillDown] = useState(true);
  const [liveMessage, setLiveMessage] = useState("");
  const [liveError, setLiveError] = useState("");
  const [openWebhookId, setOpenWebhookId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmUnlinkId, setConfirmUnlinkId] = useState<string | null>(null);

  // Manual CSV state
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [showOptionalColumns, setShowOptionalColumns] = useState(false);
  const [fillDown, setFillDown] = useState(true);
  const [preview, setPreview] = useState<{
    response: ImportResponse;
    problems: RowProblem[];
    rows: ImportRow[];
  } | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [error, setError] = useState("");

  const { data: sheetsData, isLoading: loadingSheets } = useQuery<{ sheets: LinkedSheetRecord[] }>({
    queryKey: ["admin-sheets"],
    queryFn: async () => (await api.get("/admin/sheets")).data,
  });

  const invalidateRankingCaches = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-sheets"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
    void queryClient.invalidateQueries({ queryKey: ["hero-hall-of-fame"] });
  };

  const connectSheet = useMutation({
    mutationFn: async () =>
      (
        await api.post<{
          sheet: LinkedSheetRecord;
          summary?: LinkedSheetRecord["lastSyncSummary"];
          syncWarning?: string;
        }>("/admin/sheets", {
          name: sheetName.trim(),
          sheetUrl: sheetUrl.trim(),
          autoApprove: liveAutoApprove,
          fillDown: liveFillDown,
        })
      ).data,
    onSuccess: (res) => {
      setLiveError(res.syncWarning ?? "");
      if (res.summary) {
        const s = res.summary;
        setLiveMessage(
          `Connected "${res.sheet.name}": ${s.imported ?? 0} imported, ${s.updated ?? 0} updated, ${s.skipped ?? 0} unchanged.`
        );
      } else {
        setLiveMessage(`Connected "${res.sheet.name}".`);
      }
      setSheetName("");
      setSheetUrl("");
      invalidateRankingCaches();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setLiveMessage("");
      setLiveError(msg ?? "Could not connect Google Sheet. Check sharing settings and URL.");
    },
  });

  const syncSheet = useMutation({
    mutationFn: async (id: string) =>
      (
        await api.post<{
          sheet: LinkedSheetRecord;
          summary: NonNullable<LinkedSheetRecord["lastSyncSummary"]>;
        }>(`/admin/sheets/${id}/sync`)
      ).data,
    onSuccess: (res) => {
      setLiveError("");
      setLiveMessage(
        `Synced "${res.sheet.name}": ${res.summary.imported ?? 0} new, ${res.summary.updated ?? 0} updated, ${res.summary.errors ?? 0} errors.`
      );
      invalidateRankingCaches();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setLiveMessage("");
      setLiveError(msg ?? "Could not sync sheet. Check sharing settings and try again.");
      void queryClient.invalidateQueries({ queryKey: ["admin-sheets"] });
    },
  });

  const toggleAutoApprove = useMutation({
    mutationFn: async ({ id, autoApprove }: { id: string; autoApprove: boolean; name: string }) =>
      (await api.patch(`/admin/sheets/${id}`, { autoApprove })).data,
    onSuccess: (_res, vars) => {
      setLiveError("");
      setLiveMessage(
        vars.autoApprove
          ? `Enabled live auto-points for "${vars.name}".`
          : `Switched "${vars.name}" to manual approval queue.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-sheets"] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setLiveMessage("");
      setLiveError(msg ?? "Could not update sheet mode. Try again.");
    },
  });

  const deleteSheet = useMutation({
    mutationFn: async ({ id }: { id: string; name: string }) =>
      (await api.delete(`/admin/sheets/${id}`)).data,
    onSuccess: (_res, vars) => {
      setConfirmUnlinkId(null);
      setLiveError("");
      setLiveMessage(`Unlinked "${vars.name}".`);
      void queryClient.invalidateQueries({ queryKey: ["admin-sheets"] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setConfirmUnlinkId(null);
      setLiveMessage("");
      setLiveError(msg ?? "Could not unlink sheet. Try again.");
    },
  });

  const copySnippet = async (sheet: LinkedSheetRecord) => {
    try {
      await navigator.clipboard.writeText(buildAppsScriptSnippet(sheet));
      setCopiedId(sheet.id);
      setTimeout(() => setCopiedId((prev) => (prev === sheet.id ? null : prev)), 2000);
    } catch {
      setLiveError("Could not copy script. Select and copy it manually.");
    }
  };

  // Manual CSV helpers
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
      setError(msg ?? "Could not read CSV file. Check the columns and try again.");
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

  const linkedSheets = sheetsData?.sheets ?? [];
  const autoMappedOptionalCount = OPTIONAL_FIELDS.filter(
    (f) => mapping[f.field] !== undefined,
  ).length;

  const renderFieldSelect = ({ field, label, required }: { field: ImportField; label: string; required?: boolean }) => {
    const selectId = `csv-map-${field}`;
    return (
      <div key={field} className="flex flex-col gap-1 text-xs text-muted-foreground">
        <label htmlFor={selectId}>
          {label}
          {required ? <span className="text-[#FF5400]"> *</span> : null}
        </label>
        <select
          id={selectId}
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
          <option value="">Not in sheet</option>
          {mappableColumns(headers).map(({ index: i, header: h }) => (
            <option key={i} value={i}>
              {h.replace(/\s+/g, " ").trim() || `Column ${i + 1}`}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Mode switcher: Live Google Sheets vs Manual CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div
          role="tablist"
          aria-label="Import source mode"
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={importMode === "sheets"}
            onClick={() => setImportMode("sheets")}
            className={cn(
              "inline-flex min-h-[32px] cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-100",
              importMode === "sheets"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover-fine:hover:text-foreground",
            )}
          >
            <Link2 size={14} />
            <span>Live Google Sheets</span>
            {linkedSheets.length > 0 ? (
              <span className="rounded-full bg-secondary px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                {linkedSheets.length}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={importMode === "csv"}
            onClick={() => setImportMode("csv")}
            className={cn(
              "inline-flex min-h-[32px] cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-100",
              importMode === "csv"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover-fine:hover:text-foreground",
            )}
          >
            <FileSpreadsheet size={14} />
            <span>Manual CSV upload</span>
          </button>
        </div>

        <span className="text-xs text-muted-foreground">
          {importMode === "sheets"
            ? "Continuous sync from batch spreadsheets"
            : "One-off import queued for Point approvals"}
        </span>
      </div>

      {/* SECTION 1: LIVE GOOGLE SHEETS SYNC */}
      {importMode === "sheets" ? (
        <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-widest text-[#FF5400] uppercase">
              <Link2 size={13} />
              Live Google Sheets Sync
            </span>
            <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
              Connect Google Sheets to live rankings
            </h2>
            <p className="m-0 max-w-2xl text-sm text-muted-foreground">
              Paste a batch&apos;s Google Sheet URL (shared as <strong>Anyone with the link → Viewer</strong>,
              or connected via the Apps Script webhook for restricted sheets). Updates sync automatically into
              student points and roster-normalized house standings; phone and email columns are ignored.
            </p>
          </div>

          <form
            className="grid gap-3 sm:grid-cols-12"
            onSubmit={(e) => {
              e.preventDefault();
              if (sheetName.trim() && sheetUrl.trim()) {
                connectSheet.mutate();
              }
            }}
          >
            <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-4">
              <label htmlFor="import-sheet-name">Sheet label</label>
              <input
                id="import-sheet-name"
                type="text"
                value={sheetName}
                onChange={(e) => setSheetName(e.target.value)}
                placeholder="e.g. III CYS Participation"
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                required
              />
            </div>
            <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-8">
              <label htmlFor="import-sheet-url">
                Google Sheet URL (include #gid=... for a specific tab)
              </label>
              <input
                id="import-sheet-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-12">
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={liveAutoApprove}
                    onChange={(e) => setLiveAutoApprove(e.target.checked)}
                  />
                  Auto-award rubric points &amp; update leaderboard live
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={liveFillDown}
                    onChange={(e) => setLiveFillDown(e.target.checked)}
                  />
                  Fill down blank roll numbers
                </label>
              </div>
              <Button
                type="submit"
                disabled={!sheetName.trim() || !sheetUrl.trim() || connectSheet.isPending}
              >
                {connectSheet.isPending ? "Connecting…" : "Connect & sync sheet"}
              </Button>
            </div>
          </form>

          {liveMessage ? (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-foreground"
            >
              <span>{liveMessage}</span>
              <button
                type="button"
                onClick={() => setLiveMessage("")}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
                aria-label="Dismiss status message"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}
          {liveError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#FF5400]/35 bg-[#FF5400]/10 px-4 py-2.5 text-sm text-[#FF5400]"
            >
              <span>{liveError}</span>
              <button
                type="button"
                onClick={() => setLiveError("")}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
                aria-label="Dismiss error message"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {loadingSheets ? (
            <p className="m-0 text-xs text-muted-foreground">Loading connected sheets…</p>
          ) : linkedSheets.length > 0 ? (
            <div className="flex flex-col gap-3">
              {linkedSheets.map((s) => {
                const showHook = openWebhookId === s.id;
                const isSyncingThis = syncSheet.isPending && syncSheet.variables === s.id;
                const isUnlinkingThis =
                  deleteSheet.isPending && deleteSheet.variables?.id === s.id;
                const isConfirmingUnlink = confirmUnlinkId === s.id;
                return (
                  <div
                    key={s.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-background/70 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{s.name}</span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
                              s.autoApprove
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "border-border bg-secondary text-muted-foreground"
                            )}
                          >
                            {s.autoApprove ? "Live auto-points" : "Queue for approval"}
                          </span>
                          <a
                            href={s.sheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover-fine:hover:text-foreground"
                          >
                            <span>gid={s.gid}</span>
                            <ExternalLink size={11} />
                          </a>
                        </div>
                        <p className="m-0 font-mono text-xs text-muted-foreground tabular-nums">
                          {s.lastRowCount} rows ·{" "}
                          {s.lastSyncedAt
                            ? `Last synced ${new Date(s.lastSyncedAt).toLocaleString()}`
                            : "Not synced yet"}
                          {s.lastSyncSummary
                            ? ` (+${s.lastSyncSummary.imported ?? 0} new, ${s.lastSyncSummary.updated ?? 0} updated)`
                            : ""}
                        </p>
                        {s.lastError ? (
                          <p className="m-0 text-xs text-[#FF5400]">{s.lastError}</p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSyncingThis}
                          onClick={() => syncSheet.mutate(s.id)}
                        >
                          <RefreshCw
                            size={13}
                            className={cn("mr-1.5", isSyncingThis && "animate-spin")}
                          />
                          {isSyncingThis ? "Syncing…" : "Sync now"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setOpenWebhookId(showHook ? null : s.id)}
                        >
                          <Code2 size={13} className="mr-1.5" />
                          Instant webhook
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={
                            toggleAutoApprove.isPending &&
                            toggleAutoApprove.variables?.id === s.id
                          }
                          onClick={() =>
                            toggleAutoApprove.mutate({
                              id: s.id,
                              autoApprove: !s.autoApprove,
                              name: s.name,
                            })
                          }
                        >
                          {s.autoApprove ? "Switch to manual review" : "Enable auto-points"}
                        </Button>
                        {isConfirmingUnlink ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2 py-1">
                            <span className="text-xs font-medium text-house-red">
                              Unlink sheet?
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isUnlinkingThis}
                              onClick={() => setConfirmUnlinkId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="xs"
                              loading={isUnlinkingThis}
                              disabled={isUnlinkingThis}
                              onClick={() => deleteSheet.mutate({ id: s.id, name: s.name })}
                            >
                              {isUnlinkingThis ? "Unlinking…" : "Confirm"}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isUnlinkingThis}
                            onClick={() => setConfirmUnlinkId(s.id)}
                            aria-label={`Unlink ${s.name}`}
                          >
                            <Trash2 size={13} className="text-[#FF5400]" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {showHook ? (
                      <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground">
                            Google Apps Script real-time trigger (&lt;2s updates on any cell edit, even on private domain sheets)
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void copySnippet(s)}
                          >
                            {copiedId === s.id ? (
                              <>
                                <Check size={12} className="mr-1" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={12} className="mr-1" /> Copy script
                              </>
                            )}
                          </Button>
                        </div>
                        <pre className="m-0 overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
                          {buildAppsScriptSnippet(s)}
                        </pre>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-secondary/20 px-5 py-8 text-center text-xs text-muted-foreground">
              No Google Sheets connected yet. Paste a sheet link above to start live syncing.
            </div>
          )}
        </section>
      ) : (
        /* SECTION 2: MANUAL CSV UPLOAD */
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] font-semibold tracking-widest text-[#FF5400] uppercase">
              Manual CSV Upload
            </span>
            <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
              Import hackathon &amp; CTF participation from file
            </h2>
            <p className="m-0 max-w-2xl text-sm text-muted-foreground">
              Open the batch&apos;s sheet, select the <strong>Participation Details</strong> tab, then
              File → Download → Comma-separated values (.csv). Rows go to Point approvals as
              pending; students only earn points after approval. Phone and email columns stay on this computer.
            </p>
          </div>

          <label className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-secondary/35 px-4 py-3 text-sm text-foreground hover-fine:hover:bg-secondary/60">
            <FileSpreadsheet size={16} className="text-[#FF5400]" />
            <span>{fileName ? `${fileName} · ${Math.max(table.length - 1, 0)} rows` : "Choose CSV file…"}</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void onFile(e)} />
          </label>

          {headers.length > 0 ? (
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-secondary/15 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-sm font-semibold text-foreground">Required columns</h3>
                  <p className="m-0 text-xs text-muted-foreground">
                    Auto-detected from your CSV header row. Verify these 3 fields before checking rows.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {REQUIRED_FIELDS.map(renderFieldSelect)}
              </div>

              <div className="border-t border-border/70 pt-3">
                <button
                  type="button"
                  aria-expanded={showOptionalColumns}
                  onClick={() => setShowOptionalColumns((prev) => !prev)}
                  className="inline-flex min-h-[28px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground transition-colors hover:text-[#FF5400]"
                >
                  <ChevronDown
                    size={14}
                    className={cn(
                      "transition-transform duration-150",
                      showOptionalColumns && "rotate-180",
                    )}
                  />
                  <span>
                    Optional columns ({OPTIONAL_FIELDS.length} · {autoMappedOptionalCount} auto-mapped)
                  </span>
                </button>

                {showOptionalColumns ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {OPTIONAL_FIELDS.map(renderFieldSelect)}
                  </div>
                ) : null}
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
                  {send.isPending ? "Checking…" : "Check rows"}
                </Button>
                {missingRequired.length > 0 ? (
                  <span className="text-xs text-[#FF5400]">
                    Choose a column for: {missingRequired.map((f) => f.label).join(", ")}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#FF5400]/35 bg-[#FF5400]/10 px-4 py-2.5 text-sm text-[#FF5400]"
            >
              {error}
            </div>
          ) : null}

          {imported !== null ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-house-green/30 bg-house-green/10 px-4 py-3 text-sm text-foreground"
            >
              <span>
                Imported <strong>{imported}</strong> {imported === 1 ? "entry" : "entries"} into the review queue.
              </span>
              {onNavigateTab ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigateTab("approvals")}
                  className="bg-house-green text-white hover-fine:hover:opacity-92"
                >
                  <span>Open Point approvals</span>
                  <ArrowRight size={14} />
                </Button>
              ) : null}
            </div>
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
                        <td className="px-3 py-2 font-mono text-xs">{r.rollNo || "-"}</td>
                        <td className="px-3 py-2">{r.studentName ?? "-"}</td>
                        <td className="px-3 py-2">{r.eventName || "-"}</td>
                        <td className="px-3 py-2 text-xs">{r.result || "-"}</td>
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
                  {send.isPending
                    ? "Importing…"
                    : `Import ${summary.ready} ${summary.ready === 1 ? "row" : "rows"}`}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
