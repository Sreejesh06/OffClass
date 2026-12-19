import { Fragment, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { CryptidCipherLoader } from "@/components/opensourceui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { api } from "../lib/api";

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
    const list = [...(data?.students ?? [])];
    list.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sort.desc ? -cmp : cmp;
    });
    return list;
  }, [data, sort]);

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

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Batch
          <input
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
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Semester
          <select className={selectClass} value={semester} onChange={(e) => setSemester(e.target.value)}>
            <option value="">All</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                Sem {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Type
          <select className={selectClass} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All</option>
            <option value="HACKATHON">Hackathons</option>
            <option value="CTF">CTFs</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Status
          <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="APPROVED">Approved</option>
            <option value="PENDING_VERIFICATION">Pending</option>
            <option value="ALL">All</option>
          </select>
        </label>
        <Button type="button" variant="outline" size="sm" disabled={rows.length === 0} onClick={exportCsv}>
          <Download size={14} /> Export CSV
        </Button>
      </div>

      {!validBatch ? (
        <p className="m-0 text-sm text-[#FF5400]">Enter a batch like 24SY.</p>
      ) : isLoading ? (
        <div className="flex justify-center py-10">
          <CryptidCipherLoader size="sm" label="Participation" phrases={["Counting entries…"]} />
        </div>
      ) : isError || !data ? (
        <p className="m-0 text-sm text-[#FF5400]">Could not load participation data. Refresh the page and try again.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 font-mono text-xs text-muted-foreground tabular-nums">
            <span>{data.totals.students} students</span>
            <span>{data.totals.entries} entries</span>
            <span>{data.totals.prizes} prizes</span>
            <span className={data.totals.noParticipation ? "text-[#FF5400]" : undefined}>
              {data.totals.noParticipation} with 0 entries
            </span>
          </div>
          <div className="max-h-[32rem] overflow-auto rounded-2xl border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-secondary">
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
                        <td className="px-3 py-2 font-mono text-xs">{r.rollNo}</td>
                        <td className="px-3 py-2">{r.name}</td>
                        <td className="px-3 py-2 text-xs">{r.house}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.hackathons}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.ctfs}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.prizes}</td>
                        <td className={cn("px-3 py-2 text-right tabular-nums", none && "text-[#FF5400]")}>
                          {none ? "⚠ 0" : r.points}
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
                              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs">
                                {entries.map((e) => (
                                  <li key={e.id} className="flex flex-wrap gap-3">
                                    <span className="font-mono text-muted-foreground">{e.date.slice(0, 10)}</span>
                                    <span className="text-foreground">{e.title}</span>
                                    <span className="text-muted-foreground">
                                      {e.category === "CTF" ? "CTF" : "Hackathon"} · {e.position}
                                      {e.semester ? ` · ${e.semester}` : ""}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {e.status === "APPROVED" ? `+${e.pointsAwarded ?? 0} pts` : "pending"}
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
        </>
      )}
    </div>
  );
}
