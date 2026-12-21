import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Minus,
  RefreshCw,
} from "lucide-react";
import {
  formatBatchBadge,
  parseYearFilter,
  YEAR_OF_STUDY_OPTIONS,
  type YearOfStudyFilter,
} from "shared";
import type { House } from "../components/ThemeProvider";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import {
  HOUSE_IDS,
  HOUSE_LIST,
  HOUSE_PALETTE,
  normalizeHouseId,
  type HouseId,
  type HousePaletteEntry,
} from "@/lib/houses";
import { CryptidCipherLoader, SpotlightBar } from "@/components/opensourceui";
import {
  Award01Icon,
  ChartLineIcon,
  TrophyIcon,
  UserGroupIcon,
} from "@/components/icons/huge";

interface LeaderboardEntry {
  id: string;
  rank: number;
  previousRank: number;
  name: string;
  house: House;
  points: number;
  avatar: string | null;
  yearOfStudy?: number | null;
  yearLabel?: string | null;
  batchLabel?: string | null;
}

interface HouseStandingPayload {
  name?: string;
  house?: string;
  rank?: number;
  isTied?: boolean;
  points?: number;
  rawPoints?: number;
  memberCount?: number;
  activeMemberCount?: number;
  participationRate?: number;
  avgPointsPerMember?: number;
  multiplier?: number;
}

function matchHouseId(raw: string | null | undefined): HouseId | null {
  const direct = normalizeHouseId(raw);
  if (direct) return direct;
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower.includes("red")) return "red";
  if (lower.includes("blue")) return "blue";
  if (lower.includes("green")) return "green";
  if (lower.includes("purple")) return "purple";
  return null;
}

function getHouseEntry(
  raw: string | null | undefined,
): HousePaletteEntry | null {
  const id = matchHouseId(raw);
  return id ? HOUSE_PALETTE[id] : null;
}

const getAvatar = (fallbackSeed: string, avatarSeed?: string | null) => {
  const seed = avatarSeed || fallbackSeed;
  if (seed && seed.startsWith("data:image")) return seed;
  return `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;
};

function RankDeltaBadge({ diff }: Readonly<{ diff: number }>) {
  if (diff > 0) {
    return (
      <span
        style={{
          borderColor: "color-mix(in srgb, var(--house-green) 28%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--house-green) 11%, transparent)",
          color: "var(--house-green)",
        }}
        className="inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums"
      >
        <ArrowUpRight size={12} strokeWidth={2.4} aria-hidden />+{diff}
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span
        style={{
          borderColor: "color-mix(in srgb, var(--house-red) 28%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--house-red) 11%, transparent)",
          color: "var(--house-red)",
        }}
        className="inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums"
      >
        <ArrowDownRight size={12} strokeWidth={2.4} aria-hidden />
        {diff}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full border border-border bg-secondary/70 px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
      <Minus size={11} strokeWidth={2.2} aria-hidden />0
    </span>
  );
}

function PodiumCard({
  entry,
  position,
  maxPoints,
  isCurrentUser,
}: Readonly<{
  entry: LeaderboardEntry | null;
  position: 1 | 2 | 3;
  maxPoints: number;
  isCurrentUser: boolean;
}>) {
  if (!entry) {
    return (
      <div
        aria-hidden
        className="hidden min-h-[300px] w-full rounded-2xl border border-dashed border-border/60 bg-card/40 md:block"
      />
    );
  }

  const isFirst = position === 1;
  const meta = getHouseEntry(entry.house);
  const rankDiff = entry.previousRank - entry.rank;
  const relativePct = Math.round((entry.points / Math.max(maxPoints, 1)) * 100);
  const batchBadge = formatBatchBadge({
    yearLabel: entry.yearLabel,
    batchLabel: entry.batchLabel,
  });

  return (
    <article
      className={`group relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-6 transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-foreground/25 motion-reduce:transition-none ${
        isFirst ? "min-h-[348px] md:-translate-y-2" : "min-h-[320px]"
      }`}
    >
      {/* Top Mineral Accent Line */}
      <div
        aria-hidden="true"
        style={{ backgroundColor: meta?.color ?? "#FF5400" }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
      />

      {/* Condensed Rank Watermark */}
      <span
        aria-hidden
        className="font-display-condensed pointer-events-none absolute top-4 right-5 text-7xl font-bold text-foreground/[0.05] tabular-nums select-none dark:text-foreground/[0.07]"
      >
        0{position}
      </span>

      {/* Top Row: Rank Badge + Delta */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
            isFirst
              ? "border-primary/35 bg-primary/10 text-primary"
              : "border-border bg-secondary/70 text-foreground"
          }`}
        >
          {isFirst ? (
            <TrophyIcon size={14} className="text-primary" />
          ) : (
            <Award01Icon size={14} className="text-muted-foreground" />
          )}
          Rank #{entry.rank}
        </span>

        {isCurrentUser ? (
          <span className="rounded-full bg-primary px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-primary-foreground uppercase">
            You
          </span>
        ) : (
          <RankDeltaBadge diff={rankDiff} />
        )}
      </div>

      {/* Avatar + Identity */}
      <div className="relative z-10 mt-5 flex flex-col items-center text-center">
        <div className="relative size-20 shrink-0 rounded-full border-2 border-border bg-background p-1">
          <img
            src={getAvatar(entry.id, entry.avatar)}
            alt={entry.name}
            className="size-full rounded-full object-cover"
          />
        </div>

        <h3 className="mt-4 max-w-full truncate px-2 font-sans text-lg font-bold tracking-tight text-foreground">
          {entry.name}
        </h3>

        <span
          style={
            meta
              ? {
                  borderColor: meta.border,
                  backgroundColor: meta.surface,
                  color: meta.color,
                }
              : undefined
          }
          className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          {meta ? (
            <span
              aria-hidden
              style={{ backgroundColor: meta.color }}
              className="size-1.5 rounded-full"
            />
          ) : null}
          {meta ? `${meta.shortName} · ${meta.mascot}` : String(entry.house)}
        </span>

        {batchBadge ? (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
            <GraduationCap size={12} aria-hidden="true" />
            <span>{batchBadge}</span>
          </span>
        ) : null}
      </div>

      {/* Points & Share of Leader */}
      <div className="relative z-10 mt-6 grid grid-cols-2 divide-x divide-border border-y border-border py-3 text-center">
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Term points
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
            {entry.points.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Pace vs #1
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
            {relativePct}%
          </p>
        </div>
      </div>

      <Link
        to={`/profile/${entry.id}`}
        className="relative z-10 mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 font-sans text-xs font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/70 active:scale-[0.98] motion-reduce:transition-none"
      >
        <span>View profile</span>
        <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </article>
  );
}

export function Leaderboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<House | "overall">(() => {
    const paramHouse = normalizeHouseId(searchParams.get("house"));
    return paramHouse ?? "overall";
  });
  const [yearFilter, setYearFilter] = useState<YearOfStudyFilter | "all">(() => {
    return parseYearFilter(searchParams.get("year")) ?? "all";
  });
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const perPage = 50;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["leaderboard", activeTab, yearFilter],
    queryFn: async () => {
      const baseEndpoint =
        activeTab === "overall"
          ? "/leaderboard/overall"
          : `/leaderboard/house/${activeTab.toUpperCase()}`;
      const endpoint =
        yearFilter === "all"
          ? baseEndpoint
          : `${baseEndpoint}?year=${yearFilter}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    retry: 1,
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: false,
  });

  const { data: housesData } = useQuery({
    queryKey: ["leaderboard", "houses", yearFilter],
    queryFn: async () => {
      const endpoint =
        yearFilter === "all"
          ? "/leaderboard/houses"
          : `/leaderboard/houses?year=${yearFilter}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    retry: 1,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    let active = true;
    const triggerSheetSync = async () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }
      try {
        const res = await api.post<{ synced?: boolean; changed?: boolean }>(
          "/leaderboard/sync-sheets",
        );
        if (active && res.data?.changed) {
          void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
          void queryClient.invalidateQueries({
            queryKey: ["hero-hall-of-fame"],
          });
        }
      } catch {
        // Non-blocking background refresh
      }
    };

    void triggerSheetSync();
    const timer = window.setInterval(() => void triggerSheetSync(), 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [queryClient]);

  const rawEntries: LeaderboardEntry[] = useMemo(
    () => data?.leaderboard ?? [],
    [data?.leaderboard],
  );

  const allEntries: LeaderboardEntry[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rawEntries;
    return rawEntries.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.yearLabel ?? "").toLowerCase().includes(q) ||
        (e.batchLabel ?? "").toLowerCase().includes(q),
    );
  }, [rawEntries, searchQuery]);

  // Aggregate authoritative 4-House Cup standings from /leaderboard/houses
  const houseCup = useMemo(() => {
    const emptyMeta = (
      rank: number,
    ): {
      rank: number;
      isTied: boolean;
      points: number;
      rawPoints?: number;
      memberCount?: number;
      activeMemberCount?: number;
      participationRate?: number;
      avgPointsPerMember?: number;
      multiplier?: number;
    } => ({ rank, isTied: true, points: 0 });

    const metaByHouse: Record<HouseId, ReturnType<typeof emptyMeta>> = {
      red: emptyMeta(1),
      blue: emptyMeta(1),
      green: emptyMeta(1),
      purple: emptyMeta(1),
    };

    const rawStandings: HouseStandingPayload[] | undefined =
      housesData?.houseStandings;
    const orderedKeys: HouseId[] = [];

    if (Array.isArray(rawStandings) && rawStandings.length > 0) {
      rawStandings.forEach((item, index) => {
        const key = matchHouseId(item.house ?? item.name);
        if (key) {
          if (!orderedKeys.includes(key)) {
            orderedKeys.push(key);
          }
          metaByHouse[key] = {
            rank: typeof item.rank === "number" ? item.rank : index + 1,
            isTied: Boolean(item.isTied),
            points: Number(item.points) || 0,
            rawPoints:
              item.rawPoints !== undefined ? Number(item.rawPoints) : undefined,
            memberCount:
              item.memberCount !== undefined
                ? Number(item.memberCount)
                : undefined,
            activeMemberCount:
              item.activeMemberCount !== undefined
                ? Number(item.activeMemberCount)
                : undefined,
            participationRate:
              item.participationRate !== undefined
                ? Number(item.participationRate)
                : undefined,
            avgPointsPerMember:
              item.avgPointsPerMember !== undefined
                ? Number(item.avgPointsPerMember)
                : undefined,
            multiplier:
              item.multiplier !== undefined
                ? Number(item.multiplier)
                : undefined,
          };
        }
      });
    }

    for (const key of HOUSE_IDS) {
      if (!orderedKeys.includes(key)) {
        orderedKeys.push(key);
      }
    }

    const sorted = orderedKeys.map((key) => ({
      ...HOUSE_PALETTE[key],
      ...metaByHouse[key],
    }));

    const leaderPoints = sorted[0]?.points ?? 0;
    const totalPoints = sorted.reduce((acc, h) => acc + h.points, 0);
    const hasPoints = totalPoints > 0;
    const avgHouseSize = Number(housesData?.houseNormalization?.avgHouseSize ?? 0);
    const totalStudents = Number(housesData?.houseNormalization?.totalStudents ?? 0);

    return {
      sorted,
      leader: hasPoints ? (sorted[0] ?? null) : null,
      runnerUp: hasPoints ? (sorted[1] ?? null) : null,
      leaderPoints,
      totalPoints,
      hasPoints,
      avgHouseSize,
      totalStudents,
    };
  }, [housesData]);

  // Goal-Gradient Standing for logged-in student
  const currentUserStanding = useMemo(() => {
    if (!user) return null;
    const inFiltered = allEntries.some((e) => e.id === user.id);
    if (!inFiltered) return null;

    const rawIndex = rawEntries.findIndex((e) => e.id === user.id);
    if (rawIndex < 0) return null;

    const myEntry = rawEntries[rawIndex]!;
    const aboveEntry = rawIndex > 0 ? rawEntries[rawIndex - 1]! : null;
    const rankMovement = myEntry.previousRank - myEntry.rank;
    const pointsBehind = aboveEntry
      ? Math.max(0, aboveEntry.points - myEntry.points)
      : 0;
    const pointsToOvertake = aboveEntry ? pointsBehind + 1 : 0;
    const progressPct = aboveEntry
      ? Math.min(
          99,
          Math.max(
            8,
            Math.round(
              (myEntry.points / Math.max(aboveEntry.points + 1, 1)) * 100,
            ),
          ),
        )
      : 100;

    return {
      myEntry,
      aboveEntry,
      rankMovement,
      pointsBehind,
      pointsToOvertake,
      progressPct,
    };
  }, [user, allEntries, rawEntries]);

  const top1 = allEntries[0] || null;
  const top2 = allEntries[1] || null;
  const top3 = allEntries[2] || null;
  const maxPoints = top1?.points || 1;

  const remainingEntries = searchQuery.trim() ? allEntries : allEntries.slice(3);
  const totalPages = Math.max(1, Math.ceil(remainingEntries.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paginatedData = remainingEntries.slice(
    (safePage - 1) * perPage,
    safePage * perPage,
  );

  const handleTabChange = (tab: House | "overall") => {
    setActiveTab(tab);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (tab === "overall" || tab === "none") {
      nextParams.delete("house");
    } else {
      nextParams.set("house", tab);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleYearChange = (nextYear: YearOfStudyFilter | "all") => {
    setYearFilter(nextYear);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextYear === "all") {
      nextParams.delete("year");
    } else {
      nextParams.set("year", String(nextYear));
    }
    setSearchParams(nextParams, { replace: true });
  };

  const activeYearOption =
    yearFilter === "all"
      ? null
      : (YEAR_OF_STUDY_OPTIONS.find((opt) => opt.value === yearFilter) ?? null);

  const activeHouseMeta =
    activeTab !== "overall" && activeTab !== "none"
      ? getHouseEntry(activeTab)
      : null;

  const totalVisiblePoints = useMemo(
    () => allEntries.reduce((sum, e) => sum + e.points, 0),
    [allEntries],
  );

  const showLoading = isLoading && !isError;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Dark Obsidian Architectural Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B0A09] px-6 py-9 text-[#F4EFEA] sm:px-10 md:py-12">
        {/* Fluted-Glass Color Gradient Backdrop (Active House or 4-House Quartet) */}
        {activeHouseMeta ? (
          <img
            src={activeHouseMeta.artwork}
            alt=""
            aria-hidden="true"
            style={{ objectPosition: activeHouseMeta.artworkPosition }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-82"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-4 opacity-62"
          >
            {HOUSE_LIST.map((house) => (
              <div
                key={house.id}
                className="relative h-full w-full overflow-hidden"
              >
                <img
                  src={house.artwork}
                  alt=""
                  style={{ objectPosition: house.artworkPosition }}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/94 via-[#0B0A09]/66 to-[#0B0A09]/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/90 via-[#0B0A09]/22 to-[#0B0A09]/40"
        />

        <div className="relative z-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Term Standings &middot; Resets Each Semester
              </p>
              <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
                Inter-house{" "}
                <span className="italic text-[#F4EFEA]/85">standings.</span>
              </h1>
              <p className="max-w-[58ch] font-sans text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
                Points come from synced GitHub commits, competitive ratings,
                CTF solves, and faculty-approved submissions across all four
                houses.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/houses"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2 font-sans text-xs font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:border-white/35 hover-fine:hover:bg-white/12 motion-reduce:transition-none"
              >
                <span>Browse houses</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/hall-of-fame"
                className="inline-flex items-center gap-2 rounded-full bg-[#F4EFEA] px-4 py-2 font-sans text-xs font-semibold text-[#100F0E] transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
              >
                <span>Hall of Fame</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* House Filter Tabs & Live Department Pool */}
          <div className="mt-8 flex flex-col gap-4 border-t border-white/12 pt-5 md:flex-row md:items-center md:justify-between">
            <div
              role="tablist"
              aria-label="Filter standings by specialization house"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "overall"}
                onClick={() => handleTabChange("overall")}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  activeTab === "overall"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                Overall
              </button>

              {HOUSE_LIST.map((house) => {
                const isSelected = activeTab === house.id;
                return (
                  <button
                    key={house.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleTabChange(house.id)}
                    style={{
                      borderColor: isSelected ? house.darkHex : undefined,
                    }}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                      isSelected
                        ? "bg-white/12 text-[#F4EFEA]"
                        : "border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-[2px]"
                      style={{ backgroundColor: house.darkHex }}
                    />
                    <span>{house.shortName}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#D6CFC7] tabular-nums">
              <span>
                Cup pool:{" "}
                <strong className="font-semibold text-[#F4EFEA]">
                  {houseCup.totalPoints.toLocaleString()} pts
                </strong>
              </span>
              <span>Normalized per student</span>
            </div>
          </div>

          {/* Academic Year Filter Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B5AEA7] mr-1">
              <GraduationCap size={13} aria-hidden="true" />
              <span>Year</span>
            </span>
            <div
              role="group"
              aria-label="Filter standings by year of study"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={yearFilter === "all"}
                onClick={() => handleYearChange("all")}
                className={`inline-flex min-h-8 cursor-pointer items-center rounded-full px-3 py-1 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  yearFilter === "all"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                All Years
              </button>
              {YEAR_OF_STUDY_OPTIONS.map((opt) => {
                const active = yearFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleYearChange(opt.value)}
                    className={`inline-flex min-h-8 cursor-pointer items-center rounded-full px-3 py-1 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                      active
                        ? "bg-[#FF5400] text-white"
                        : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Live 4-House Cup Standings Strip (Hairline Divided) */}
      <section
        aria-label="4-House Cup Standings"
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-sans text-sm font-bold tracking-tight text-foreground">
              {activeYearOption
                ? `${activeYearOption.label} House Leaderboard`
                : "4-House Cup Leaderboard"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Ranked by points per student
              {houseCup.avgHouseSize > 0
                ? ` (scaled to the ${houseCup.avgHouseSize}-student average house size)`
                : ""}{" "}
              so smaller houses like Purple compete fairly against larger houses.
              Perk spending does not reduce a house&apos;s score.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {houseCup.hasPoints && houseCup.leader
              ? houseCup.leader.isTied
                ? "Tied at #1"
                : `${houseCup.leader.name} leads the Cup`
              : "Select a house to filter"}
          </span>
        </div>

        {/* Proportional 4-House Bar */}
        <div
          aria-hidden
          className="flex h-1.5 w-full gap-0.5 bg-secondary"
        >
          {houseCup.sorted.map((house) => {
            const share =
              houseCup.totalPoints > 0
                ? Math.max(4, (house.points / houseCup.totalPoints) * 100)
                : 25;
            return (
              <div
                key={house.id}
                style={{
                  width: `${share}%`,
                  backgroundColor: house.color,
                }}
                className={`h-full transition-[width,opacity] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
                  activeTab === "overall" || activeTab === house.id
                    ? "opacity-100"
                    : "opacity-30"
                }`}
              />
            );
          })}
        </div>

        {/* Hairline 4-House Standings Cells */}
        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {houseCup.sorted.map((house) => {
            const isSelected = activeTab === house.id;
            const deficit = houseCup.leaderPoints - house.points;
            const leadOverSecond =
              house.rank === 1 && !house.isTied && houseCup.runnerUp
                ? house.points - houseCup.runnerUp.points
                : 0;
            const isBestSolo = houseCup.hasPoints && house.rank === 1 && !house.isTied;
            const isTopRank = houseCup.hasPoints && house.rank === 1;

            return (
              <button
                key={house.id}
                type="button"
                onClick={() =>
                  handleTabChange(isSelected ? "overall" : house.id)
                }
                style={
                  isSelected
                    ? {
                        backgroundColor: `color-mix(in srgb, ${house.color} 8%, var(--card))`,
                      }
                    : undefined
                }
                className="group flex cursor-pointer flex-col justify-between p-4 text-left transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary motion-reduce:transition-none sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-sans text-xs font-bold text-foreground">
                    <span
                      aria-hidden
                      style={{ backgroundColor: house.color }}
                      className="size-2.5 rounded-[2px]"
                    />
                    {house.name}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isTopRank ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {isBestSolo
                      ? "#1 · Best"
                      : houseCup.hasPoints
                        ? `#${house.rank}`
                        : "Even"}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-lg font-bold text-foreground tabular-nums">
                    {house.points.toLocaleString()}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      pts
                    </span>
                  </span>

                  <span
                    className={`font-mono text-[11px] font-medium tabular-nums ${
                      isTopRank
                        ? "text-[var(--house-green)]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {!houseCup.hasPoints
                      ? "Even slate"
                      : house.rank === 1 && house.isTied
                        ? "Tied for #1"
                        : house.rank === 1
                          ? leadOverSecond > 0
                            ? `+${leadOverSecond.toLocaleString()} ahead`
                            : "Cup leader"
                          : `-${deficit.toLocaleString()} from #1`}
                  </span>
                </div>

                {house.memberCount !== undefined && house.memberCount > 0 ? (
                  <div className="mt-2 space-y-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    <p className="font-semibold text-foreground/85">
                      {(house.avgPointsPerMember ?? 0).toFixed(1)} pts/student
                    </p>
                    <p className="text-[10px]">
                      {house.memberCount}{" "}
                      {house.memberCount === 1 ? "member" : "members"} (
                      {house.activeMemberCount ?? 0} active) &middot;{" "}
                      {(house.rawPoints ?? 0).toLocaleString()} raw &times;{" "}
                      {(house.multiplier ?? 1).toFixed(2)}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                    {house.subtitle}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active House Architectural Banner */}
      {activeHouseMeta ? (
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B0A09] p-5 text-[#F4EFEA] sm:p-6">
          <img
            src={activeHouseMeta.artwork}
            alt=""
            aria-hidden="true"
            style={{ objectPosition: activeHouseMeta.artworkPosition }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/94 via-[#0B0A09]/66 to-[#0B0A09]/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/78 via-transparent to-[#0B0A09]/30"
          />
          <div
            aria-hidden="true"
            style={{ backgroundColor: activeHouseMeta.darkHex }}
            className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
          />

          <div className="relative z-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em]">
                <span
                  style={{ color: activeHouseMeta.darkHex }}
                  className="font-semibold"
                >
                  {activeHouseMeta.code}
                </span>
                <span className="text-[#D6CFC7]">
                  {activeHouseMeta.mascot} &middot; {activeHouseMeta.subtitle}
                </span>
              </div>
              <h2 className="font-display-condensed text-2xl font-bold tracking-tight text-[#F4EFEA] sm:text-3xl">
                &ldquo;{activeHouseMeta.motto}&rdquo;
              </h2>
              <p className="max-w-[60ch] font-sans text-xs leading-relaxed text-[#D6CFC7] sm:text-sm">
                {activeHouseMeta.philosophy}
              </p>
            </div>
            <Link
              to={`/houses#house-${activeHouseMeta.id}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F4EFEA] px-4 py-2 font-sans text-xs font-semibold text-[#100F0E] transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
            >
              <span>View house track</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : null}

      {/* Goal-Gradient Strip ("Your Current Standing") */}
      {currentUserStanding ? (
        <section
          aria-label="Your current standing"
          className="rounded-2xl border border-primary/35 bg-[color-mix(in_srgb,#FF5400_5%,var(--card))] p-4 sm:p-5"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3.5">
              <div className="size-12 shrink-0 overflow-hidden rounded-full border border-primary/40 bg-background p-0.5">
                <img
                  src={getAvatar(
                    currentUserStanding.myEntry.id,
                    currentUserStanding.myEntry.avatar,
                  )}
                  alt={currentUserStanding.myEntry.name}
                  className="size-full rounded-full object-cover"
                />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-primary uppercase">
                    Your Current Standing
                  </span>
                  <RankDeltaBadge diff={currentUserStanding.rankMovement} />
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display-condensed text-3xl font-bold text-foreground tabular-nums">
                    Rank #{currentUserStanding.myEntry.rank}
                  </span>
                  <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                    {currentUserStanding.myEntry.points.toLocaleString()} pts
                  </span>
                  <span className="text-xs text-muted-foreground sm:text-sm">
                    {currentUserStanding.aboveEntry ? (
                      <>
                        Need{" "}
                        <strong className="font-mono font-bold text-foreground tabular-nums">
                          {currentUserStanding.pointsToOvertake.toLocaleString()}{" "}
                          pts
                        </strong>{" "}
                        to overtake{" "}
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          #{currentUserStanding.aboveEntry.rank}
                        </span>{" "}
                        ({currentUserStanding.aboveEntry.name})
                      </>
                    ) : (
                      <strong className="font-semibold text-[var(--house-green)]">
                        You hold the #1 spot in this view
                      </strong>
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:min-w-[260px] lg:justify-end">
              {currentUserStanding.aboveEntry ? (
                <div className="w-full space-y-1 sm:w-36">
                  <div className="flex justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                    <span>Next rank pace</span>
                    <span>{currentUserStanding.progressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      style={{ width: `${currentUserStanding.progressPct}%` }}
                      className="h-full rounded-full bg-primary transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                    />
                  </div>
                </div>
              ) : null}

              <Link
                to="/profile"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 font-sans text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 motion-reduce:transition-none"
              >
                <span>Your profile</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* Top 3 Podium */}
      {!searchQuery.trim() && !showLoading && allEntries.length > 0 ? (
        <section
          aria-label="Top three students"
          className="grid grid-cols-1 items-end gap-5 pt-2 md:grid-cols-3"
        >
          <div className="order-2 md:order-1">
            <PodiumCard
              entry={top2}
              position={2}
              maxPoints={maxPoints}
              isCurrentUser={Boolean(user && top2?.id === user.id)}
            />
          </div>
          <div className="order-1 md:order-2">
            <PodiumCard
              entry={top1}
              position={1}
              maxPoints={maxPoints}
              isCurrentUser={Boolean(user && top1?.id === user.id)}
            />
          </div>
          <div className="order-3 md:order-3">
            <PodiumCard
              entry={top3}
              position={3}
              maxPoints={maxPoints}
              isCurrentUser={Boolean(user && top3?.id === user.id)}
            />
          </div>
        </section>
      ) : null}

      {/* KPI Strip + Roster Search Bar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        <div className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card px-2 py-3.5 lg:col-span-7">
          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground sm:inline-flex">
              <UserGroupIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Ranked students
              </p>
              <p className="font-mono text-base font-bold text-foreground tabular-nums sm:text-lg">
                {allEntries.length.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary sm:inline-flex">
              <ChartLineIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Total points
              </p>
              <p className="font-mono text-base font-bold text-foreground tabular-nums sm:text-lg">
                {totalVisiblePoints.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:inline-flex">
              <TrophyIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Leading house
              </p>
              <p className="truncate font-mono text-base font-bold text-foreground sm:text-lg">
                {houseCup.hasPoints && houseCup.leader
                  ? houseCup.leader.isTied
                    ? "Tied"
                    : houseCup.leader.shortName
                  : activeHouseMeta
                    ? activeHouseMeta.shortName
                    : "--"}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <SpotlightBar
            value={searchQuery}
            onValueChange={(next) => {
              setSearchQuery(next);
              setPage(1);
            }}
            placeholder="Search students by name…"
            showShortcut
            shortcutKey="K"
            clearable
          />
        </div>
      </div>

      {/* Dense Standings Table */}
      <section aria-label="Full standings table">
        {showLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card py-20">
            <CryptidCipherLoader
              size="md"
              label="Term Standings"
              phrases={[
                "Loading standings…",
                "Updating house totals…",
              ]}
            />
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-destructive/30 bg-card px-6 py-16 text-center"
          >
            <span className="inline-flex size-11 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
              <AlertCircle size={20} aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-foreground">
              Could not load leaderboard standings.
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              The standings service did not respond. Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-2 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-2 text-xs font-semibold text-ink-foreground transition-opacity duration-150 hover-fine:hover:opacity-90 active:scale-[0.97] motion-reduce:transition-none"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : allEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <p className="text-base font-semibold text-foreground">
              {searchQuery.trim()
                ? `No students matching "${searchQuery.trim()}"`
                : activeYearOption
                  ? `No ranked ${activeYearOption.label} students yet.`
                  : "No ranked students yet."}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {searchQuery.trim()
                ? "Check the spelling or clear the search filter to return to the full roster."
                : activeYearOption
                  ? "Switch back to All Years to view standings across every batch."
                  : "Link your accounts or submit an achievement from your profile to earn points."}
            </p>
            {searchQuery.trim() || activeYearOption ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  handleYearChange("all");
                  setPage(1);
                }}
                className="mt-2 inline-flex cursor-pointer items-center rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 active:scale-[0.97] motion-reduce:transition-none"
              >
                Clear filters
              </button>
            ) : (
              <Link
                to="/profile"
                className="mt-2 inline-flex items-center rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 active:scale-[0.97] motion-reduce:transition-none"
              >
                Go to profile
              </Link>
            )}
          </div>
        ) : paginatedData.length === 0 ? null : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="hidden grid-cols-12 items-center border-b border-border bg-secondary/50 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
              <div className="col-span-1">Rank</div>
              <div className="col-span-4">Student</div>
              <div className="col-span-2">Year &amp; Batch</div>
              <div className="col-span-2">House</div>
              <div className="col-span-1 text-center">Trend</div>
              <div className="col-span-2 text-right">Term points</div>
            </div>

            <div className="divide-y divide-border">
              {paginatedData.map((entry) => {
                const rankDiff = entry.previousRank - entry.rank;
                const meta = getHouseEntry(entry.house);
                const isSelf = Boolean(user && user.id === entry.id);
                const batchBadge = formatBatchBadge({
                  yearLabel: entry.yearLabel,
                  batchLabel: entry.batchLabel,
                });

                return (
                  <div
                    key={entry.id}
                    onClick={() => navigate(`/profile/${entry.id}`)}
                    className={`group grid cursor-pointer grid-cols-1 items-center gap-3 px-4 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] md:grid-cols-12 md:px-5 ${
                      isSelf
                        ? "bg-primary/[0.06] hover-fine:hover:bg-primary/[0.10]"
                        : "hover-fine:hover:bg-secondary/55"
                    }`}
                  >
                    {/* Mobile + Desktop Row */}
                    <div className="flex items-center justify-between gap-3 md:col-span-5">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-10 shrink-0 font-mono text-sm font-bold text-muted-foreground tabular-nums group-hover:text-foreground">
                          #{String(entry.rank).padStart(2, "0")}
                        </span>

                        <div className="size-9 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                          <img
                            src={getAvatar(entry.id, entry.avatar)}
                            alt={entry.name}
                            className="size-full object-cover"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/profile/${entry.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="truncate text-sm font-semibold text-foreground transition-colors duration-150 hover-fine:hover:text-primary"
                            >
                              {entry.name}
                            </Link>
                            {isSelf ? (
                              <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] font-bold text-primary-foreground uppercase">
                                You
                              </span>
                            ) : null}
                          </div>

                          {/* Mobile inline house + batch badge */}
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 md:hidden">
                            <span
                              style={
                                meta
                                  ? {
                                      borderColor: meta.border,
                                      backgroundColor: meta.surface,
                                      color: meta.color,
                                    }
                                  : undefined
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground uppercase"
                            >
                              {meta ? meta.shortName : String(entry.house)}
                            </span>
                            {batchBadge ? (
                              <span className="inline-flex items-center rounded-full border border-border bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                {batchBadge}
                              </span>
                            ) : null}
                            <RankDeltaBadge diff={rankDiff} />
                          </div>
                        </div>
                      </div>

                      {/* Mobile Points + Arrow */}
                      <div className="flex items-center gap-2.5 md:hidden">
                        <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                          {entry.points.toLocaleString()} pts
                        </span>
                        <ArrowUpRight
                          size={16}
                          className="text-muted-foreground"
                          aria-hidden
                        />
                      </div>
                    </div>

                    {/* Desktop Year & Batch */}
                    <div className="hidden md:col-span-2 md:flex">
                      {batchBadge ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground/90 tabular-nums">
                          {batchBadge}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-muted-foreground">
                          Unlisted
                        </span>
                      )}
                    </div>

                    {/* Desktop House */}
                    <div className="hidden md:col-span-2 md:flex">
                      <span
                        style={
                          meta
                            ? {
                                borderColor: meta.border,
                                backgroundColor: meta.surface,
                                color: meta.color,
                              }
                            : undefined
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground uppercase"
                      >
                        {meta ? (
                          <span
                            aria-hidden
                            style={{ backgroundColor: meta.color }}
                            className="size-1.5 rounded-full"
                          />
                        ) : null}
                        {meta ? meta.shortName : String(entry.house)}
                      </span>
                    </div>

                    {/* Desktop Movement */}
                    <div className="hidden justify-center md:col-span-1 md:flex">
                      <RankDeltaBadge diff={rankDiff} />
                    </div>

                    {/* Desktop Points + Inspect Affordance */}
                    <div className="hidden items-center justify-end gap-3 md:col-span-2 md:flex">
                      <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {entry.points.toLocaleString()}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          pts
                        </span>
                      </span>
                      <Link
                        to={`/profile/${entry.id}`}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`View ${entry.name}'s profile`}
                        className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors duration-150 hover-fine:group-hover:border-foreground/30 hover-fine:group-hover:text-foreground motion-reduce:transition-none"
                      >
                        <ArrowUpRight size={15} strokeWidth={2.2} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Pagination Controls */}
      {!showLoading && totalPages > 1 ? (
        <nav
          aria-label="Leaderboard pagination"
          className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3"
        >
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
          >
            <ChevronLeft size={14} strokeWidth={2.2} aria-hidden />
            Previous
          </button>

          <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
            Page <strong className="text-foreground">{safePage}</strong> of{" "}
            <strong className="text-foreground">{totalPages}</strong>
          </span>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
          >
            Next
            <ChevronRight size={14} strokeWidth={2.2} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
