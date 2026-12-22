import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Link } from "react-router-dom";

import { Add01Icon, Alert02Icon, ShieldCheckIcon } from "@/components/icons/huge";
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
} from "@/components/opensourceui";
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
import { getHousePalette } from "@/lib/houses";
import { api } from "../lib/api";
import { toSafeExternalHref } from "../lib/safeUrl";

const HOUSE_FILTERS = [
  { id: "ALL", label: "All houses" },
  { id: "RED", label: "Red" },
  { id: "BLUE", label: "Blue" },
  { id: "GREEN", label: "Green" },
  { id: "PURPLE", label: "Purple" },
] as const;

const SEVERITY_PRESETS = [
  { points: 10, label: "-10 Minor" },
  { points: 25, label: "-25 Moderate" },
  { points: 50, label: "-50 Major" },
  { points: 100, label: "-100 Severe" },
] as const;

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

function HouseBadge({
  house,
  showDot = false,
}: {
  house?: string | null;
  showDot?: boolean;
}) {
  const palette = getHousePalette(house);
  if (!palette) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        {showDot ? (
          <span aria-hidden className="size-1.5 rounded-full bg-muted-foreground" />
        ) : null}
        <span>Unassigned</span>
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
      {showDot ? (
        <span
          aria-hidden
          style={{ backgroundColor: palette.color }}
          className="size-1.5 rounded-full"
        />
      ) : null}
      <span>{palette.shortName}</span>
    </span>
  );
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
  const [searchQ, setSearchQ] = useState("");
  const [houseFilter, setHouseFilter] = useState<string>("ALL");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: recordsData, isLoading } = useQuery({
    queryKey: ["admin", "discipline"],
    queryFn: async () => {
      const res = await api.get("/admin/discipline");
      return (res.data.records ?? []) as DisciplineRecord[];
    },
  });

  const records = recordsData ?? [];

  const filteredRecords = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return records.filter((record) => {
      if (houseFilter !== "ALL" && record.user?.house?.toUpperCase() !== houseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (record.user?.name ?? "").toLowerCase().includes(q) ||
        (record.user?.email ?? "").toLowerCase().includes(q) ||
        record.violation.toLowerCase().includes(q) ||
        (record.termName ?? "").toLowerCase().includes(q)
      );
    });
  }, [records, searchQ, houseFilter]);

  const hasActiveFilter = searchQ.trim().length > 0 || houseFilter !== "ALL";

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

      {feedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-house-green/30 bg-house-green/10 px-4 py-2.5 text-xs font-medium text-house-green"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-house-green transition-colors duration-100 hover-fine:hover:bg-house-green/15"
            aria-label="Dismiss confirmation"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}

      {/* Filter toolbar */}
      {records.length > 0 ? (
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search student or infraction…"
                aria-label="Search discipline log"
                className="h-9 pl-8 text-sm"
              />
            </div>
            <div
              role="group"
              aria-label="Filter by house"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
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
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover-fine:hover:text-foreground",
                  )}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Showing {filteredRecords.length} of {records.length}
            </span>
            {hasActiveFilter ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setSearchQ("");
                  setHouseFilter("ALL");
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Discipline records table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {isLoading ? (
          <div className="flex justify-center px-6 py-14">
            <CryptidCipherLoader
              size="sm"
              label="Discipline log"
              phrases={[
                "Loading penalties…",
              ]}
            />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
              <ShieldCheckIcon size={20} />
            </div>
            <p className="m-0 text-sm font-semibold text-foreground">
              No penalties recorded
            </p>
            <p className="m-0 max-w-md text-xs text-muted-foreground [text-wrap:pretty]">
              All four houses have a clean record this term.
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
            <p className="m-0 text-sm font-semibold text-foreground">
              No penalties match your filter
            </p>
            <p className="m-0 text-xs text-muted-foreground">
              Try a different house or clear the search query.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQ("");
                setHouseFilter("ALL");
              }}
            >
              Clear filters
            </Button>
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
                {filteredRecords.map((record) => {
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
                        <HouseBadge house={record.user.house} showDot />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="m-0 max-w-md text-sm text-foreground [text-wrap:pretty]">
                          {record.violation}
                        </p>
                        {(() => {
                          const safeEvidenceHref = toSafeExternalHref(record.evidence);
                          return safeEvidenceHref ? (
                            <a
                              href={safeEvidenceHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#FF5400] underline-offset-4 transition-colors duration-100 hover-fine:hover:underline"
                            >
                              <span>Inspect evidence</span>
                              <ArrowUpRight size={12} />
                            </a>
                          ) : null;
                        })()}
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
        onLogged={(summary) => setFeedback(summary)}
      />
    </div>
  );
}

interface LogPenaltyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogged: (summary: string) => void;
}

function LogPenaltyModal({ open, onOpenChange, onLogged }: LogPenaltyModalProps) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchStudentResult[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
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
      setHighlightedIndex(0);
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
      setHighlightedIndex(0);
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
          setHighlightedIndex(0);
        }
      } catch {
        if (!cancelled) {
          setSearchResults([]);
          setHighlightedIndex(0);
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
      const studentName = selectedUser?.name ?? "student";
      const pts = Number(formData.pointsDeducted) || 0;
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "discipline"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard", "house-score"] });
      queryClient.invalidateQueries({ queryKey: ["hero-hall-of-fame"] });
      onLogged(`Logged -${pts} pts penalty for ${studentName}.`);
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setErrorMsg(
        maybeAxios.response?.data?.error ?? "Could not log penalty. Check the fields and try again.",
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

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (searchResults.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % searchResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = searchResults[highlightedIndex];
      if (target) {
        setSelectedUser(target);
        setErrorMsg(null);
      }
    } else if (event.key === "Escape") {
      setSearchQuery("");
      setSearchResults([]);
    }
  };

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
            Select a student and describe the infraction. Points are deducted from their account and house score.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) submitMutation.mutate();
          }}
          className="flex flex-col gap-4"
        >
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
                    role="combobox"
                    aria-expanded={searchQuery.trim().length >= 2}
                    aria-controls="discipline-student-listbox"
                    aria-activedescendant={
                      searchResults[highlightedIndex]
                        ? `discipline-student-opt-${searchResults[highlightedIndex].id}`
                        : undefined
                    }
                    placeholder="Search by student name or college email…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    className="pl-9"
                  />
                </div>

                {searchQuery.trim().length >= 2 ? (
                  <div
                    id="discipline-student-listbox"
                    role="listbox"
                    aria-label="Matching students"
                    className="max-h-56 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border"
                  >
                    {isSearching ? (
                      <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground">
                        <CryptidStrobeSpinner size={13} className="text-[#FF5400]" aria-hidden />
                        <span>Searching student directory…</span>
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-muted-foreground">
                        No matching student accounts for &quot;{searchQuery.trim()}&quot;.
                      </div>
                    ) : (
                      searchResults.map((student, idx) => {
                        const isHighlighted = idx === highlightedIndex;
                        return (
                          <button
                            key={student.id}
                            id={`discipline-student-opt-${student.id}`}
                            type="button"
                            role="option"
                            aria-selected={isHighlighted}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => {
                              setSelectedUser(student);
                              setErrorMsg(null);
                            }}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-100",
                              isHighlighted
                                ? "bg-secondary/85"
                                : "hover-fine:hover:bg-secondary/60",
                            )}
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
                              <HouseBadge house={student.house} />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <p className="m-0 text-xs text-muted-foreground">
                    Type at least 2 characters, then use ↑/↓ and Enter to select a student.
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
                      <HouseBadge house={selectedUser.house} />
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

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="discipline-points">Severity &amp; points deducted</Label>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Quick presets
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Penalty severity presets">
                    {SEVERITY_PRESETS.map((preset) => {
                      const active = formData.pointsDeducted === preset.points;
                      return (
                        <button
                          key={preset.points}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              pointsDeducted: preset.points,
                            }))
                          }
                          className={cn(
                            "min-h-[28px] cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-medium transition-colors duration-100",
                            active
                              ? "border-house-red/40 bg-house-red/12 text-house-red"
                              : "border-border bg-secondary/50 text-muted-foreground hover-fine:hover:text-foreground",
                          )}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="discipline-points">Custom points</Label>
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
                type="submit"
                loading={submitMutation.isPending}
                disabled={!canSubmit}
                className="bg-house-red text-white hover-fine:hover:opacity-92"
              >
                {submitMutation.isPending
                  ? "Logging penalty…"
                  : `Deduct ${Number.isFinite(formData.pointsDeducted) && formData.pointsDeducted > 0 ? formData.pointsDeducted : 0} pts`}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
