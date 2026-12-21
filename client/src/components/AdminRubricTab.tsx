import { useMemo, useState, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Search, X } from "lucide-react";

import { SlidersHorizontalIcon } from "@/components/icons/huge";
import { CATEGORY_DISPLAY_LABELS, CATEGORY_TIER_META } from "shared";
import { CryptidCipherLoader } from "@/components/opensourceui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";

export interface RubricItem {
  id: string;
  category: string;
  activityKey: string;
  description: string;
  points: number;
  isBonus: boolean;
  capPerTerm: number | null;
  isActive: boolean;
}

interface RubricEditDraft {
  points: number;
  capPerTerm: number | null;
  isActive: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  ...CATEGORY_DISPLAY_LABELS,
  HACKATHON: "Hackathons",
  CTF: "CTF competitions",
  COMPETITION: "Technical competitions",
  PUBLICATION: "Research & publications",
  CERTIFICATION: "Certifications",
  RESEARCH: "Security research",
  PROJECT: "Technical projects",
  VOLUNTEERING: "Event volunteering",
  BUG_BOUNTY: "CVE & bug bounty",
  STARTUP_PRODUCT: "Startup products",
};

function getTierPillClasses(tier: number): string {
  switch (tier) {
    case 1:
      return "border-[#FF5400]/35 bg-[#FF5400]/12 text-[#C2410C] dark:text-[#FF7A38]";
    case 2:
      return "border-house-blue/35 bg-house-blue/10 text-house-blue";
    case 3:
      return "border-house-green/35 bg-house-green/10 text-house-green";
    default:
      return "border-border bg-card text-muted-foreground";
  }
}

function formatCategoryTitle(category: string): string {
  const mapped = CATEGORY_LABELS[category];
  if (mapped) return mapped;
  const normalized = category.replace(/_/g, " ").toLowerCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function AdminRubricTab() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = hasPermission("rubric:edit");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "DISABLED">("ALL");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<RubricEditDraft>({
    points: 0,
    capPerTerm: null,
    isActive: true,
  });

  const { data: rubricData, isLoading } = useQuery({
    queryKey: ["admin", "rubric"],
    queryFn: async () => {
      const res = await api.get("/admin/rubric");
      return (res.data.rubric ?? []) as RubricItem[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      description: string;
      data: RubricEditDraft;
    }) => {
      await api.patch(`/admin/rubric/${id}`, data);
    },
    onSuccess: (_res, vars) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Updated "${vars.description}" to +${vars.data.points} pts (${vars.data.isActive ? "Active" : "Disabled"}).`,
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "rubric"] });
      setEditingId(null);
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setSuccessMsg(null);
      setErrorMsg(
        maybeAxios.response?.data?.error ??
          "Could not save rubric changes. Check your values and try again.",
      );
    },
  });

  const items = rubricData ?? [];

  const filteredItems = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === "ACTIVE" && !item.isActive) return false;
      if (statusFilter === "DISABLED" && item.isActive) return false;
      if (!q) return true;
      return (
        item.description.toLowerCase().includes(q) ||
        item.activityKey.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        formatCategoryTitle(item.category).toLowerCase().includes(q)
      );
    });
  }, [items, filterQuery, statusFilter]);

  const hasActiveFilter = filterQuery.trim().length > 0 || statusFilter !== "ALL";

  const grouped = useMemo(() => {
    return filteredItems.reduce<Record<string, RubricItem[]>>((acc, item) => {
      const bucket = acc[item.category] ?? [];
      bucket.push(item);
      acc[item.category] = bucket;
      return acc;
    }, {});
  }, [filteredItems]);

  const activeCount = useMemo(
    () => items.filter((item) => item.isActive).length,
    [items],
  );
  const disabledCount = items.length - activeCount;

  const bonusCount = useMemo(
    () => items.filter((item) => item.isBonus).length,
    [items],
  );

  const handleEditClick = (item: RubricItem) => {
    setErrorMsg(null);
    setEditingId(item.id);
    setEditForm({
      points: item.points,
      capPerTerm: item.capPerTerm,
      isActive: item.isActive,
    });
  };

  const handleCancelEdit = (item: RubricItem) => {
    setErrorMsg(null);
    setEditingId(null);
    setEditForm({
      points: item.points,
      capPerTerm: item.capPerTerm,
      isActive: item.isActive,
    });
  };

  const handleSave = (item: RubricItem) => {
    updateMutation.mutate({
      id: item.id,
      description: item.description,
      data: editForm,
    });
  };

  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    item: RubricItem,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSave(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      handleCancelEdit(item);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center rounded-2xl border border-border bg-card px-6 py-14">
        <CryptidCipherLoader
          size="sm"
          label="Points Rubric"
          phrases={[
            "Loading Points Rubric…",
          ]}
        />
      </div>
    );
  }

  const categoryEntries = Object.entries(grouped).sort(([catA], [catB]) => {
    const orderA = CATEGORY_TIER_META[catA]?.sortOrder ?? 99;
    const orderB = CATEGORY_TIER_META[catB]?.sortOrder ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return catA.localeCompare(catB);
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Header & filter bar */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 flex items-center gap-2 font-sans text-lg font-semibold tracking-tight text-foreground">
              <SlidersHorizontalIcon size={18} className="text-[#FF5400]" />
              <span>Points Rubric</span>
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
              {activeCount} / {items.length} active
            </span>
            {bonusCount > 0 ? (
              <span className="inline-flex items-center rounded-full border border-accent-amber/25 bg-accent-amber/10 px-2.5 py-0.5 font-mono text-xs font-medium text-accent-amber tabular-nums">
                {bonusCount} bonus
              </span>
            ) : null}
          </div>
          <p className="m-0 max-w-[64ch] text-sm text-muted-foreground [text-wrap:pretty]">
            Fixed point weights and semester caps published across all four houses. Updates apply to future submissions without altering historical transactions.
            {!isAdmin ? " Faculty view is read-only; administrators can edit weights." : ""}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div
            role="group"
            aria-label="Filter rubric by status"
            className="inline-flex w-fit items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
          >
            {(
              [
                { id: "ALL", label: "All", count: items.length },
                { id: "ACTIVE", label: "Active", count: activeCount },
                { id: "DISABLED", label: "Disabled", count: disabledCount },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={statusFilter === opt.id}
                onClick={() => setStatusFilter(opt.id)}
                className={cn(
                  "inline-flex min-h-[28px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-100",
                  statusFilter === opt.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover-fine:hover:text-foreground",
                )}
              >
                <span>{opt.label}</span>
                <span className="font-mono text-[10px] opacity-75 tabular-nums">
                  {opt.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              size={14}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              placeholder="Filter rubric rules…"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="h-9 pl-8 text-sm"
              aria-label="Filter rubric rules"
            />
          </div>
        </div>
      </div>

      {successMsg ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-house-green/30 bg-house-green/10 px-4 py-2.5 text-xs font-medium text-house-green"
        >
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-house-green transition-colors duration-100 hover-fine:hover:bg-house-green/15"
            aria-label="Dismiss confirmation"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-house-red/30 bg-house-red/10 px-4 py-2.5 text-xs font-medium text-house-red"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-house-red transition-colors duration-100 hover-fine:hover:bg-house-red/15"
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}

      {categoryEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="m-0 text-sm font-semibold text-foreground">
            No matching rules
          </p>
          <p className="m-0 text-xs text-muted-foreground">
            {hasActiveFilter
              ? `Clear the filter to see all ${items.length} rules.`
              : "No rubric rules have been configured yet."}
          </p>
          {hasActiveFilter ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFilterQuery("");
                setStatusFilter("ALL");
              }}
            >
              Clear filter
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {categoryEntries.map(([category, categoryItems]) => (
            <section
              key={category}
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/65 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="m-0 font-sans text-xs font-semibold tracking-tight text-foreground">
                    {formatCategoryTitle(category)}
                  </h3>
                  {CATEGORY_TIER_META[category] ? (
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                        getTierPillClasses(CATEGORY_TIER_META[category]!.tier),
                      )}
                    >
                      {CATEGORY_TIER_META[category]!.label}
                    </span>
                  ) : null}
                </div>
                <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                  {categoryItems.length} {categoryItems.length === 1 ? "rule" : "rules"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-card">
                      <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                        Activity
                      </th>
                      <th className="w-32 px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                        Points
                      </th>
                      <th className="w-36 px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                        Term cap
                      </th>
                      <th className="w-32 px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                        Status
                      </th>
                      <th className="w-36 px-4 py-2.5 text-right text-xs font-semibold text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryItems.map((item) => {
                      const isEditing = editingId === item.id;

                      return (
                        <tr
                          key={item.id}
                          className={cn(
                            "border-b border-border last:border-b-0 transition-colors duration-100",
                            isEditing
                              ? "bg-accent/55 dark:bg-accent/35"
                              : "hover-fine:hover:bg-secondary/40",
                            !item.isActive && !isEditing && "opacity-60",
                          )}
                        >
                          <td className="px-4 py-3" title={item.activityKey}>
                            <div className="text-sm font-medium text-foreground [text-wrap:pretty]">
                              {item.description}
                            </div>
                            {item.isBonus || isAdmin ? (
                              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                                {item.isBonus ? (
                                  <span className="inline-flex items-center rounded-full border border-accent-amber/25 bg-accent-amber/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-amber">
                                    Bonus
                                  </span>
                                ) : null}
                                {isAdmin ? (
                                  <code className="rounded bg-secondary/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground/80">
                                    {item.activityKey}
                                  </code>
                                ) : null}
                              </div>
                            ) : null}
                          </td>

                          <td className="px-4 py-3">
                            {isEditing ? (
                              <Input
                                type="number"
                                min={0}
                                value={editForm.points}
                                onKeyDown={(e) => handleRowKeyDown(e, item)}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    points: Number(e.target.value),
                                  })
                                }
                                aria-label={`Points for ${item.description}`}
                                className="h-8 w-24 font-mono text-sm tabular-nums"
                              />
                            ) : (
                              <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                                +{item.points} pts
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            {isEditing ? (
                              <Input
                                type="number"
                                min={1}
                                placeholder="No cap"
                                value={editForm.capPerTerm ?? ""}
                                onKeyDown={(e) => handleRowKeyDown(e, item)}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    capPerTerm: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  })
                                }
                                aria-label={`Term cap for ${item.description}`}
                                className="h-8 w-28 font-mono text-sm tabular-nums"
                              />
                            ) : item.capPerTerm !== null ? (
                              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                                {item.capPerTerm} / term
                              </span>
                            ) : (
                              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                No cap
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            {isEditing ? (
                              <button
                                type="button"
                                role="switch"
                                aria-checked={editForm.isActive}
                                onClick={() =>
                                  setEditForm({
                                    ...editForm,
                                    isActive: !editForm.isActive,
                                  })
                                }
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-100",
                                  editForm.isActive
                                    ? "border-house-green/30 bg-house-green/12 text-house-green"
                                    : "border-border bg-secondary text-muted-foreground",
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    "size-2 rounded-full",
                                    editForm.isActive
                                      ? "bg-house-green"
                                      : "bg-muted-foreground",
                                  )}
                                />
                                <span>{editForm.isActive ? "Active" : "Disabled"}</span>
                              </button>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                                  item.isActive
                                    ? "border-house-green/25 bg-house-green/10 text-house-green"
                                    : "border-house-red/25 bg-house-red/10 text-house-red",
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    "size-1.5 rounded-full",
                                    item.isActive ? "bg-house-green" : "bg-house-red",
                                  )}
                                />
                                <span>{item.isActive ? "Active" : "Disabled"}</span>
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  disabled={updateMutation.isPending}
                                  onClick={() => handleCancelEdit(item)}
                                >
                                  <X size={13} />
                                  <span>Cancel</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="xs"
                                  loading={updateMutation.isPending}
                                  disabled={updateMutation.isPending}
                                  onClick={() => handleSave(item)}
                                  className="bg-house-green text-white hover-fine:hover:opacity-92"
                                >
                                  {!updateMutation.isPending ? (
                                    <Check size={13} />
                                  ) : null}
                                  <span>
                                    {updateMutation.isPending ? "Saving…" : "Save"}
                                  </span>
                                </Button>
                              </div>
                            ) : isAdmin ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() => handleEditClick(item)}
                              >
                                <Pencil size={12} />
                                <span>Edit</span>
                              </Button>
                            ) : (
                              <span className="font-mono text-[11px] text-muted-foreground">
                                Read-only
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
