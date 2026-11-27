import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Search } from "lucide-react";
import { Link } from "react-router-dom";

import { Add01Icon, Alert02Icon, ShieldCheckIcon } from "@/components/icons/huge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { api } from "../lib/api";

export interface DisciplineRecord {
  id: string;
  userId?: string;
  user: {
    id?: string;
    name: string;
    house: string;
    email?: string;
  };
  violation: string;
  pointsDeducted: number;
  evidence: string | null;
  termName: string | null;
  createdAt: string;
}

interface SearchStudentResult {
  id: string;
  name: string;
  email: string;
  house: string;
  points?: number;
}

function getHousePillClasses(house?: string | null): string {
  switch ((house ?? "").toUpperCase()) {
    case "RED":
      return "border-house-red/25 bg-house-red/10 text-house-red";
    case "BLUE":
      return "border-house-blue/25 bg-house-blue/10 text-house-blue";
    case "GREEN":
      return "border-house-green/25 bg-house-green/10 text-house-green";
    case "PURPLE":
      return "border-house-purple/25 bg-house-purple/10 text-house-purple";
    default:
      return "border-border bg-secondary text-muted-foreground";
  }
}

function getHouseDotClasses(house?: string | null): string {
  switch ((house ?? "").toUpperCase()) {
    case "RED":
      return "bg-house-red";
    case "BLUE":
      return "bg-house-blue";
    case "GREEN":
      return "bg-house-green";
    case "PURPLE":
      return "bg-house-purple";
    default:
      return "bg-muted-foreground";
  }
}

function formatHouseName(house?: string | null): string {
  if (!house) return "Unassigned";
  const upper = house.toUpperCase();
  return upper.charAt(0) + upper.slice(1).toLowerCase();
}

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function AdminDisciplineTab() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: recordsData, isLoading } = useQuery({
    queryKey: ["admin", "discipline"],
    queryFn: async () => {
      const res = await api.get("/admin/discipline");
      return (res.data.records ?? []) as DisciplineRecord[];
    },
  });

  const records = recordsData ?? [];

  const totalPointsDocked = useMemo(
    () => records.reduce((sum, item) => sum + (Number(item.pointsDeducted) || 0), 0),
    [records],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Header bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="m-0 flex items-center gap-2 font-sans text-lg font-semibold tracking-tight text-foreground">
              <Alert02Icon size={18} className="text-house-red" />
              <span>House discipline log</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
              <span>{records.length}</span>
              <span>{records.length === 1 ? "incident" : "incidents"}</span>
            </span>
            {totalPointsDocked > 0 ? (
              <span className="inline-flex items-center rounded-full border border-house-red/25 bg-house-red/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-house-red tabular-nums">
                -{totalPointsDocked} pts docked
              </span>
            ) : null}
          </div>
          <p className="m-0 max-w-[64ch] text-sm text-muted-foreground [text-wrap:pretty]">
            Verified lab or conduct infractions deduct points from the student ledger and recalculate live house cup standings.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-fit shrink-0 bg-house-red text-white hover-fine:hover:opacity-92"
        >
          <Add01Icon size={15} />
          <span>Log penalty</span>
        </Button>
      </div>

      {/* Discipline records table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {isLoading ? (
          <div className="flex items-center justify-center px-6 py-14 text-sm font-medium text-muted-foreground">
            Loading discipline ledger…
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
              <ShieldCheckIcon size={20} />
            </div>
            <p className="m-0 text-sm font-semibold text-foreground">
              No disciplinary incidents recorded
            </p>
            <p className="m-0 max-w-md text-xs text-muted-foreground [text-wrap:pretty]">
              All four specialization houses have a clean conduct ledger for this term.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-secondary/60">
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    Date
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    Student
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    House
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    Violation
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    Term
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                    Penalty
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const studentId = record.userId ?? record.user?.id;
                  return (
                    <tr
                      key={record.id}
                      className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatShortDate(record.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          {studentId ? (
                            <Link
                              to={`/profile/${studentId}`}
                              className="inline-flex w-fit items-center gap-1 text-sm font-medium text-foreground transition-colors duration-100 hover-fine:hover:text-[#FF5400] hover-fine:hover:underline"
                            >
                              <span>{record.user.name}</span>
                              <ArrowUpRight size={13} className="text-muted-foreground" />
                            </Link>
                          ) : (
                            <span className="text-sm font-medium text-foreground">
                              {record.user.name}
                            </span>
                          )}
                          {record.user.email ? (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {record.user.email}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                            getHousePillClasses(record.user.house),
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn("size-1.5 rounded-full", getHouseDotClasses(record.user.house))}
                          />
                          <span>{formatHouseName(record.user.house)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="m-0 max-w-md text-sm text-foreground [text-wrap:pretty]">
                          {record.violation}
                        </p>
                        {record.evidence ? (
                          <a
                            href={record.evidence}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#FF5400] underline-offset-4 transition-colors duration-100 hover-fine:hover:underline"
                          >
                            <span>Inspect evidence</span>
                            <ArrowUpRight size={12} />
                          </a>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-md border border-border bg-secondary/70 px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                          {record.termName || "Current"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold whitespace-nowrap text-house-red tabular-nums">
                        -{record.pointsDeducted} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <LogPenaltyModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
      />
    </div>
  );
}

interface LogPenaltyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LogPenaltyModal({ open, onOpenChange }: LogPenaltyModalProps) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchStudentResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<SearchStudentResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    violation: "",
    pointsDeducted: 10,
    evidence: "",
    termName: "Current",
  });

  useEffect(() => {
    if (!open) {
      setSearchQuery("");
      setSearchResults([]);
      setSelectedUser(null);
      setErrorMsg(null);
      setFormData({
        violation: "",
        pointsDeducted: 10,
        evidence: "",
        termName: "Current",
      });
    }
  }, [open]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = globalThis.setTimeout(async () => {
      try {
        const res = await api.get(`/admin/users/search?q=${encodeURIComponent(trimmed)}`);
        if (!cancelled) {
          setSearchResults((res.data.users ?? []) as SearchStudentResult[]);
        }
      } catch {
        if (!cancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      globalThis.clearTimeout(timer);
    };
  }, [searchQuery]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      await api.post("/admin/discipline", {
        userId: selectedUser.id,
        violation: formData.violation.trim(),
        pointsDeducted: Number(formData.pointsDeducted),
        evidence: formData.evidence.trim() || null,
        termName: formData.termName.trim() || "Current",
      });
    },
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "discipline"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard", "house-score"] });
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setErrorMsg(
        maybeAxios.response?.data?.error ?? "Unable to record disciplinary deduction. Check inputs and try again.",
      );
    },
  });

  const canSubmit =
    Boolean(selectedUser) &&
    formData.violation.trim().length > 0 &&
    Number.isFinite(formData.pointsDeducted) &&
    formData.pointsDeducted > 0 &&
    formData.pointsDeducted <= 10000 &&
    !submitMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg border-border bg-popover text-popover-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-house-red/25 bg-house-red/10 text-house-red">
              <Alert02Icon size={16} />
            </span>
            <DialogTitle>Log disciplinary action</DialogTitle>
          </div>
          <DialogDescription>
            Select a student and document the infraction. Points are deducted atomically from their standing and house cup score.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          {!selectedUser ? (
            <div className="space-y-2">
              <Label htmlFor="discipline-student-search">Search student</Label>
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="discipline-student-search"
                  autoFocus
                  placeholder="Search by student name or college email…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {searchQuery.trim().length >= 2 ? (
                <div
                  role="listbox"
                  aria-label="Matching students"
                  className="max-h-56 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border"
                >
                  {isSearching ? (
                    <div className="px-3.5 py-3 text-xs text-muted-foreground">
                      Searching student directory…
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-muted-foreground">
                      No matching student accounts for "{searchQuery.trim()}".
                    </div>
                  ) : (
                    searchResults.map((student) => (
                      <button
                        key={student.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setSelectedUser(student);
                          setErrorMsg(null);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-100 hover-fine:hover:bg-secondary/70"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {student.name}
                          </div>
                          <div className="truncate font-mono text-xs text-muted-foreground">
                            {student.email}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {typeof student.points === "number" ? (
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {student.points} pts
                            </span>
                          ) : null}
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                              getHousePillClasses(student.house),
                            )}
                          >
                            {formatHouseName(student.house)}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              ) : (
                <p className="m-0 text-xs text-muted-foreground">
                  Type at least 2 characters to search active students.
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Target student summary card */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/65 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Selected student
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {selectedUser.name}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        getHousePillClasses(selectedUser.house),
                      )}
                    >
                      {formatHouseName(selectedUser.house)}
                    </span>
                    {typeof selectedUser.points === "number" ? (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        ({selectedUser.points} pts)
                      </span>
                    ) : null}
                  </div>
                  <div className="truncate font-mono text-xs text-muted-foreground">
                    {selectedUser.email}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setSelectedUser(null)}
                >
                  Change
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="discipline-violation">Infraction details</Label>
                <Textarea
                  id="discipline-violation"
                  required
                  rows={3}
                  value={formData.violation}
                  onChange={(e) =>
                    setFormData({ ...formData, violation: e.target.value })
                  }
                  placeholder="e.g. Sharing active CTF flags across teams during internal qualifier"
                  className="resize-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="discipline-points">Points deducted</Label>
                  <Input
                    id="discipline-points"
                    required
                    type="number"
                    min={1}
                    max={10000}
                    value={formData.pointsDeducted}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        pointsDeducted: Number(e.target.value),
                      })
                    }
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="discipline-term">Term label</Label>
                  <Input
                    id="discipline-term"
                    value={formData.termName}
                    onChange={(e) =>
                      setFormData({ ...formData, termName: e.target.value })
                    }
                    placeholder="Current"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="discipline-evidence">Evidence URL (optional)</Label>
                <Input
                  id="discipline-evidence"
                  type="url"
                  value={formData.evidence}
                  onChange={(e) =>
                    setFormData({ ...formData, evidence: e.target.value })
                  }
                  placeholder="https://…"
                />
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="rounded-xl border border-house-red/30 bg-house-red/10 px-3.5 py-2.5 text-xs font-medium text-house-red"
                >
                  {errorMsg}
                </div>
              ) : null}
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          {selectedUser ? (
            <Button
              type="button"
              disabled={!canSubmit}
              onClick={() => submitMutation.mutate()}
              className="bg-house-red text-white hover-fine:hover:opacity-92"
            >
              {submitMutation.isPending
                ? "Logging deduction…"
                : `Deduct ${Number.isFinite(formData.pointsDeducted) && formData.pointsDeducted > 0 ? formData.pointsDeducted : 0} pts`}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
