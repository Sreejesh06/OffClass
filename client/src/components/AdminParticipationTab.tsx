import { Fragment, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Download, Search } from "lucide-react";
import { CryptidCipherLoader } from "@/components/opensourceui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { getHousePalette } from "@/lib/houses";
import { api } from "../lib/api";

const HOUSE_FILTERS = [
  { id: "ALL", label: "All houses" },
  { id: "RED", label: "Red" },
  { id: "BLUE", label: "Blue" },
  { id: "GREEN", label: "Green" },
  { id: "PURPLE", label: "Purple" },
] as const;

const TYPE_OPTIONS = [
  { id: "", label: "All" },
  { id: "HACKATHON", label: "Hackathons" },
  { id: "CTF", label: "CTFs" },
] as const;

const STATUS_OPTIONS = [
  { id: "APPROVED", label: "Approved" },
  { id: "PENDING_VERIFICATION", label: "Pending" },
  { id: "ALL", label: "All" },
] as const;

function HousePill({ house }: { house?: string | null }) {
  const palette = getHousePalette(house);
  if (!palette) {
    return (
      <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        Unassigned
      </span>
    );
  }
  return (
    <span
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.color,
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold"
    >
      <span
        aria-hidden
        style={{ backgroundColor: palette.color }}
        className="size-1.5 rounded-full"
      />
      <span>{palette.shortName}</span>
    </span>
  );
}

type StudentRow = {
  userId: string;
  rollNo: string;
  name: string;
  house: string;
  hackathons: number;
  ctfs: number;
  prizes: number;
  points: number;
};

type Report = {
  totals: { students: number; entries: number; prizes: number; noParticipation: number };
  students: StudentRow[];
};

type Entry = {
  id: string;
  title: string;
  category: string;
  date: string;
  semester: string | null;
  position: string;
  status: string;
  pointsAwarded: number | null;
};

type SortKey = "rollNo" | "name" | "house" | "hackathons" | "ctfs" | "prizes" | "points";

// Batches are the first four characters of the roll number (e.g. 24SY). Offer the last few intakes.
const thisYear = new Date().getFullYear() % 100;
const BATCH_SUGGESTIONS = [0, 1, 2, 3, 4].map((n) => `${String(thisYear - n).padStart(2, "0")}SY`);

const selectClass = "h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground";

function toCsv(rows: StudentRow[]): string {
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const header = ["Roll no", "Name", "House", "Hackathons", "CTFs", "Prizes", "Points"];
  return [header, ...rows.map((r) => [r.rollNo, r.name, r.house, r.hackathons, r.ctfs, r.prizes, r.points])]
    .map((line) => line.map(esc).join(","))
    .join("\n");
}

export function AdminParticipationTab() {
  const [batch, setBatch] = useState(BATCH_SUGGESTIONS[2] ?? "24SY");
  const [semester, setSemester] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("APPROVED");
  const [searchQ, setSearchQ] = useState("");
  const [houseFilter, setHouseFilter] = useState<string>("ALL");
  const [onlyZeroEntries, setOnlyZeroEntries] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "ctfs", desc: true });
  const [openStudent, setOpenStudent] = useState<string | null>(null);

  const params = useMemo(() => {
    const p = new URLSearchParams({ batch, status });
    if (semester) p.set("semester", semester);
    if (type) p.set("type", type);
    return p.toString();
  }, [batch, semester, type, status]);

  const validBatch = /^\d{2}[A-Za-z]{2}$/.test(batch);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-participation", params],
    queryFn: async () => (await api.get<Report>(`/admin/participation?${params}`)).data,
    enabled: validBatch,
  });

  const { data: entries } = useQuery({
    queryKey: ["admin-participation-entries", openStudent, params],
    queryFn: async () =>
      (await api.get<{ entries: Entry[] }>(`/admin/participation/${openStudent}?${params}`)).data.entries,
    enabled: openStudent !== null,
  });

  const rows = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = (data?.students ?? []).filter((r) => {
      if (houseFilter !== "ALL" && r.house.toUpperCase() !== houseFilter) return false;
      if (onlyZeroEntries && r.hackathons + r.ctfs > 0) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.rollNo.toLowerCase().includes(q);
    });
    list.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sort.desc ? -cmp : cmp;
    });
    return list;
  }, [data, sort, searchQ, houseFilter, onlyZeroEntries]);

  const hasClientFilters =
    searchQ.trim().length > 0 || houseFilter !== "ALL" || onlyZeroEntries;
  const hasAnyFilter = hasClientFilters || semester !== "" || type !== "" || status !== "APPROVED";

  const clearClientFilters = () => {
    setSearchQ("");
    setHouseFilter("ALL");
    setOnlyZeroEntries(false);
  };

  const clearAllFilters = () => {
    clearClientFilters();
    setSemester("");
    setType("");
    setStatus("APPROVED");
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(rows)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `participation-${batch.toUpperCase()}${semester ? `-sem${semester}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const header = (key: SortKey, label: string, numeric = false) => (
    <th className={cn("px-3 py-2 text-xs font-semibold text-muted-foreground", numeric && "text-right")}>
      <button
        type="button"
        className="cursor-pointer hover-fine:hover:text-foreground"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : numeric }))}
      >
        {label}
        {sort.key === key ? (sort.desc ? " ↓" : " ↑") : ""}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-1.5">
        <span className="font-mono text-[11px] font-semibold tracking-widest text-[#FF5400] uppercase">
          Participation tracker
        </span>
        <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
          Who is competing, and who isn&apos;t
        </h2>
        <p className="m-0 max-w-2xl text-sm text-muted-foreground">
          Hackathon and CTF entries per student for one batch. Click a student to see their entries.
        </p>
      </div>

      {/* Primary query controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/25 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="participation-batch" className="text-xs font-medium text-muted-foreground">
                Batch
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  id="participation-batch"
                  list="participation-batches"
                  value={batch}
                  onChange={(e) => {
                    setBatch(e.target.value.toUpperCase());
                    setOpenStudent(null);
                  }}
                  className={cn(selectClass, "w-24 font-mono uppercase")}
                  aria-invalid={!validBatch}
                />
                <datalist id="participation-batches">
                  {BATCH_SUGGESTIONS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
                <div className="inline-flex flex-wrap items-center gap-1" role="group" aria-label="Quick batch presets">
                  {BATCH_SUGGESTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={batch.toUpperCase() === b}
                      onClick={() => {
                        setBatch(b);
                        setOpenStudent(null);
                      }}
                      className={cn(
                        "min-h-[28px] cursor-pointer rounded-lg border px-2 py-1 font-mono text-xs font-medium transition-colors duration-100",
                        batch.toUpperCase() === b
                          ? "border-[#FF5400]/45 bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]"
                          : "border-border bg-card text-muted-foreground hover-fine:hover:text-foreground",
                      )}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="participation-semester" className="text-xs font-medium text-muted-foreground">
                Semester
              </label>
              <select
                id="participation-semester"
                className={selectClass}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              >
                <option value="">All semesters</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    Sem {n}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Type</span>
              <div
                role="group"
                aria-label="Filter by event type"
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1"
              >
                {TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id || "ALL"}
                    type="button"
                    aria-pressed={type === opt.id}
                    onClick={() => setType(opt.id)}
                    className={cn(
                      "min-h-[28px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-100",
                      type === opt.id
                        ? "bg-foreground text-background shadow-xs"
                        : "text-muted-foreground hover-fine:hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Status</span>
              <div
                role="group"
                aria-label="Filter by approval status"
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={status === opt.id}
                    onClick={() => setStatus(opt.id)}
                    className={cn(
                      "min-h-[28px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-100",
                      status === opt.id
                        ? "bg-foreground text-background shadow-xs"
                        : "text-muted-foreground hover-fine:hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" disabled={rows.length === 0} onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </Button>
        </div>

        {/* Client-side search, house chips & 0-entries toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/70 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-60">
              <Search
                size={14}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search student or roll no.…"
                aria-label="Search students by name or roll number"
                className="h-9 bg-card pl-8 text-sm"
              />
            </div>

            <div
              role="group"
              aria-label="Filter by house"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
            >
              {HOUSE_FILTERS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={houseFilter === h.id}
                  onClick={() => setHouseFilter(h.id)}
                  className={cn(
                    "min-h-[28px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-100",
                    houseFilter === h.id
                      ? "bg-secondary text-foreground shadow-xs"
                      : "text-muted-foreground hover-fine:hover:text-foreground",
                  )}
                >
                  {h.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={onlyZeroEntries}
              onClick={() => setOnlyZeroEntries((v) => !v)}
              className={cn(
                "inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors duration-100",
                onlyZeroEntries
                  ? "border-[#FF5400]/45 bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]"
                  : "border-border bg-card text-muted-foreground hover-fine:hover:text-foreground",
              )}
            >
              <span>0 entries only</span>
              {data ? (
                <span className="font-mono text-[11px] tabular-nums">
                  ({data.totals.noParticipation})
                </span>
              ) : null}
            </button>
          </div>

          {hasAnyFilter ? (
            <Button type="button" variant="outline" size="xs" onClick={clearAllFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {!validBatch ? (
        <p className="m-0 text-sm text-[#FF5400]">Enter a 4-character batch code like 24SY.</p>
      ) : isLoading ? (
        <div className="flex justify-center py-10">
          <CryptidCipherLoader size="sm" label="Participation" phrases={["Counting entries…"]} />
        </div>
      ) : isError || !data ? (
        <p className="m-0 text-sm text-[#FF5400]">Could not load participation data. Refresh the page and try again.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-muted-foreground tabular-nums">
            <span>
              {hasClientFilters
                ? `Showing ${rows.length} of ${data.totals.students} students`
                : `${data.totals.students} students`}
            </span>
            <span>{data.totals.entries} entries</span>
            <span>{data.totals.prizes} prizes</span>
            <button
              type="button"
              onClick={() => setOnlyZeroEntries((v) => !v)}
              className={cn(
                "cursor-pointer rounded-md px-1.5 py-0.5 underline-offset-2 transition-colors hover:underline",
                data.totals.noParticipation ? "text-[#FF5400]" : "text-muted-foreground",
                onlyZeroEntries && "bg-[#FF5400]/12 font-semibold",
              )}
            >
              {data.totals.noParticipation} with 0 entries
            </button>
          </div>

          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <p className="m-0 text-sm font-semibold text-foreground">
                {hasClientFilters
                  ? "No students match your active filters"
                  : `No students found for batch ${batch.toUpperCase()}`}
              </p>
              <p className="m-0 max-w-md text-xs text-muted-foreground">
                {hasClientFilters
                  ? "Try clearing the search query, house filter, or 0-entries toggle."
                  : "Pick another batch preset above or check that roll numbers start with this prefix."}
              </p>
              {hasAnyFilter ? (
                <Button type="button" variant="outline" size="sm" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="max-h-[32rem] overflow-auto rounded-2xl border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-secondary">
                  <tr>
                    {header("rollNo", "Roll no.")}
                    {header("name", "Student")}
                    {header("house", "House")}
                    {header("hackathons", "Hackathons", true)}
                    {header("ctfs", "CTFs", true)}
                    {header("prizes", "Prizes", true)}
                    {header("points", "Points", true)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const none = r.hackathons + r.ctfs === 0;
                    const open = openStudent === r.userId;
                    return (
                      <Fragment key={r.userId}>
                        <tr
                          className={cn(
                            "cursor-pointer border-t border-border hover-fine:hover:bg-secondary/40",
                            open && "bg-secondary/40",
                          )}
                          onClick={() => setOpenStudent(open ? null : r.userId)}
                        >
                          <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-label={`${open ? "Collapse" : "Expand"} entries for ${r.name} (${r.rollNo})`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenStudent(open ? null : r.userId);
                              }}
                              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1.5 rounded-md px-1 text-left font-mono text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/50"
                            >
                              {open ? (
                                <ChevronDown size={14} className="shrink-0 text-[#FF5400]" />
                              ) : (
                                <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
                              )}
                              <span>{r.rollNo}</span>
                            </button>
                          </td>
                          <td className="px-3 py-2 font-medium text-foreground">{r.name}</td>
                          <td className="px-3 py-2">
                            <HousePill house={r.house} />
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.hackathons}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.ctfs}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.prizes}</td>
                          <td className={cn("px-3 py-2 text-right font-mono text-xs font-semibold tabular-nums", none && "text-[#FF5400]")}>
                            {none ? "0 (none)" : r.points}
                          </td>
                        </tr>
                        {open ? (
                          <tr className="bg-secondary/20">
                            <td colSpan={7} className="px-5 py-3">
                              {!entries ? (
                                <span className="text-xs text-muted-foreground">Loading entries…</span>
                              ) : entries.length === 0 ? (
                                <span className="text-xs text-muted-foreground">No entries for this filter.</span>
                              ) : (
                                <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs">
                                  {entries.map((e) => (
                                    <li key={e.id} className="flex flex-wrap items-center gap-3">
                                      <span className="font-mono text-muted-foreground">{e.date.slice(0, 10)}</span>
                                      <span className="font-medium text-foreground">{e.title}</span>
                                      <span className="text-muted-foreground">
                                        {e.category === "CTF" ? "CTF" : "Hackathon"} · {e.position}
                                        {e.semester ? ` · ${e.semester}` : ""}
                                      </span>
                                      <span className="font-mono text-muted-foreground tabular-nums">
                                        {e.status === "APPROVED" ? `+${e.pointsAwarded ?? 0} pts` : "Pending review"}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
