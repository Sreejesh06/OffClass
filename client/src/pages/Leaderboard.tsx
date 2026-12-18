import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import type { House } from "../components/ThemeProvider";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import {
  HOUSE_IDS,
  HOUSE_PALETTE,
  normalizeHouseId,
  type HouseId,
  type HousePaletteEntry,
} from "@/lib/houses";
import {
  CryptidCipherLoader,
  SegmentedToggleButton,
  SpotlightBar,
  Two26ActionPill,
  Two26StickerPill,
  type SegmentedOptionItem,
} from "@/components/opensourceui";
import {
  ArrowUpRight01Icon,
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
}

interface HallOfFameHouseStanding {
  name?: string;
  house?: string;
  points?: number;
  rawPoints?: number;
  memberCount?: number;
  activeMemberCount?: number;
  avgPointsPerMember?: number;
  multiplier?: number;
}

const SEGMENT_OPTIONS: readonly SegmentedOptionItem[] = [
  { value: "overall", label: "Overall", accentColor: "#FF5400" },
  { value: "red", label: "Red", accentColor: HOUSE_PALETTE.red.color },
  { value: "blue", label: "Blue", accentColor: HOUSE_PALETTE.blue.color },
  { value: "green", label: "Green", accentColor: HOUSE_PALETTE.green.color },
  { value: "purple", label: "Purple", accentColor: HOUSE_PALETTE.purple.color },
];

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

function getHouseEntry(raw: string | null | undefined): HousePaletteEntry | null {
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
          backgroundColor: "color-mix(in srgb, var(--house-green) 11%, transparent)",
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
          backgroundColor: "color-mix(in srgb, var(--house-red) 11%, transparent)",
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
        className="hidden min-h-[300px] w-full rounded-3xl border border-dashed border-border/60 bg-card/40 md:block"
      />
    );
  }

  const isFirst = position === 1;
  const meta = getHouseEntry(entry.house);
  const rankDiff = entry.previousRank - entry.rank;
  const relativePct = Math.round((entry.points / Math.max(maxPoints, 1)) * 100);

  return (
    <article
      style={
        meta
          ? {
              borderColor: `color-mix(in srgb, ${meta.color} 26%, var(--border))`,
              backgroundColor: `color-mix(in srgb, ${meta.color} 7%, var(--card))`,
            }
          : undefined
      }
      className={`group relative flex w-full flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-6 transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-1 motion-reduce:transition-none ${
        isFirst
          ? "min-h-[360px] shadow-[0_16px_38px_-14px_rgba(13,13,13,0.16)] md:-translate-y-2"
          : "min-h-[330px] shadow-[0_8px_24px_-12px_rgba(13,13,13,0.10)]"
      }`}
    >
      {/* Condensed Rank Watermark */}
      <span
        aria-hidden
        className="font-display-condensed pointer-events-none absolute top-4 right-5 text-7xl font-bold text-foreground/[0.06] tabular-nums select-none dark:text-foreground/[0.08]"
      >
        0{position}
      </span>

      {/* Top Row: Rank Badge + Trophy/Medal */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
            isFirst
              ? "border-[#FF5400]/35 bg-[#FF5400]/12 text-[#FF5400]"
              : "border-border bg-background/80 text-foreground"
          }`}
        >
          {isFirst ? (
            <TrophyIcon size={14} className="text-[#FF5400]" />
          ) : (
            <Award01Icon size={14} className="text-muted-foreground" />
          )}
          Rank #{entry.rank}
        </span>

        {isCurrentUser ? (
          <span className="rounded-full bg-[#FF5400] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
            You
          </span>
        ) : (
          <RankDeltaBadge diff={rankDiff} />
        )}
      </div>

      {/* Avatar + Identity */}
      <div className="relative z-10 mt-5 flex flex-col items-center text-center">
        <div className="relative size-20 shrink-0 rounded-full border-2 border-border bg-background p-1 shadow-xs">
          <img
            src={getAvatar(entry.id, entry.avatar)}
            alt={entry.name}
            className="size-full rounded-full object-cover"
          />
        </div>

        <h3 className="mt-4 max-w-full truncate px-2 text-lg font-bold tracking-tight text-foreground">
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
      </div>

      {/* Points & Share of Leader */}
      <div className="relative z-10 mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-border/80 bg-background/75 p-3 text-center">
        <div>
          <p className="text-[11px] font-medium text-muted-foreground">
            Term points
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
            {entry.points.toLocaleString()}
          </p>
        </div>
        <div className="border-l border-border/70">
          <p className="text-[11px] font-medium text-muted-foreground">
            Pace vs #1
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
            {relativePct}%
          </p>
        </div>
      </div>

      <Link
        to={`/profile/${entry.id}`}
        className="relative z-10 mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 py-2.5 text-xs font-semibold text-foreground transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary/70 active:scale-[0.98] motion-reduce:transition-none"
      >
        <span>Inspect dossier</span>
        <ArrowUpRight01Icon size={14} className="text-[#FF5400]" />
      </Link>
    </article>
  );
}

export function Leaderboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<House | "overall">("overall");
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const perPage = 50;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["leaderboard", activeTab],
    queryFn: async () => {
      const endpoint =
        activeTab === "overall"
          ? "/leaderboard/overall"
          : `/leaderboard/house/${activeTab.toUpperCase()}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    retry: 1,
    refetchInterval: 30 * 1000,
    refetchIntervalInBackground: false,
  });

  const { data: hallOfFameData } = useQuery({
    queryKey: ["hero-hall-of-fame"],
    queryFn: async () => {
      const res = await api.get("/leaderboard/hall-of-fame");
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
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await api.post<{ synced?: boolean; changed?: boolean }>(
          "/leaderboard/sync-sheets",
        );
        if (active && res.data?.changed) {
          void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
          void queryClient.invalidateQueries({ queryKey: ["hero-hall-of-fame"] });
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
    return rawEntries.filter((e) => e.name.toLowerCase().includes(q));
  }, [rawEntries, searchQuery]);

  // Aggregate accurate 4-House Cup Standings from /leaderboard/hall-of-fame
  const houseCup = useMemo(() => {
    const emptyMeta = (): {
      points: number;
      rawPoints?: number;
      memberCount?: number;
      avgPointsPerMember?: number;
      multiplier?: number;
    } => ({ points: 0 });

    const metaByHouse: Record<HouseId, ReturnType<typeof emptyMeta>> = {
      red: emptyMeta(),
      blue: emptyMeta(),
      green: emptyMeta(),
      purple: emptyMeta(),
    };

    const rawStandings: HallOfFameHouseStanding[] | undefined =
      hallOfFameData?.houseStandings;

    if (Array.isArray(rawStandings) && rawStandings.length > 0) {
      for (const item of rawStandings) {
        const key = matchHouseId(item.name ?? item.house);
        if (key) {
          metaByHouse[key] = {
            points: Number(item.points) || 0,
            rawPoints: item.rawPoints !== undefined ? Number(item.rawPoints) : undefined,
            memberCount: item.memberCount !== undefined ? Number(item.memberCount) : undefined,
            avgPointsPerMember:
              item.avgPointsPerMember !== undefined ? Number(item.avgPointsPerMember) : undefined,
            multiplier: item.multiplier !== undefined ? Number(item.multiplier) : undefined,
          };
        }
      }
    } else if (activeTab === "overall" && rawEntries.length > 0) {
      for (const entry of rawEntries) {
        const key = matchHouseId(entry.house);
        if (key) {
          metaByHouse[key].points += entry.points || 0;
        }
      }
    }

    const sorted = HOUSE_IDS.map((key) => ({
      ...HOUSE_PALETTE[key],
      ...metaByHouse[key],
    })).sort((a, b) => b.points - a.points);

    const leaderPoints = sorted[0]?.points ?? 0;
    const totalPoints = sorted.reduce((acc, h) => acc + h.points, 0);

    return {
      sorted,
      leader: sorted[0] ?? null,
      runnerUp: sorted[1] ?? null,
      leaderPoints,
      totalPoints,
    };
  }, [hallOfFameData, activeTab, rawEntries]);

  // Psychological Goal-Gradient Standing for logged-in student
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
            Math.round((myEntry.points / Math.max(aboveEntry.points + 1, 1)) * 100),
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

  // Podium logic: top 3
  const top1 = allEntries[0] || null;
  const top2 = allEntries[1] || null;
  const top3 = allEntries[2] || null;
  const maxPoints = top1?.points || 1;

  // List logic: 4 onwards unless filtering by search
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
  };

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
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 md:py-10 font-sans space-y-8">
      {/* Studio Display Header */}
      <header className="flex flex-col items-start justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
        <div className="space-y-3">
          <Two26StickerPill
            tone="blush"
            tilt="left"
            icon={<TrophyIcon size={14} className="text-[#FF5400]" />}
          >
            Seasonal Ledger • Resets Each Term
          </Two26StickerPill>
          <h1 className="font-display-condensed text-5xl font-bold tracking-tight text-foreground sm:text-6xl md:text-7xl">
            Inter-house <span className="italic text-[#FF5400]">standings</span>.
          </h1>
          <p className="max-w-[60ch] text-sm sm:text-base leading-relaxed text-muted-foreground text-pretty">
            Every point is backed by synced commits, competitive ratings, CTF
            solves, or faculty-verified credentials across all four SECE
            specialization houses.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          <SegmentedToggleButton
            options={SEGMENT_OPTIONS}
            value={activeTab}
            onValueChange={(val) => handleTabChange(val as House | "overall")}
            aria-label="Filter standings by specialization house"
          />
        </div>
      </header>

      {/* Live 4-House Cup Standings Bar */}
      <section
        aria-label="4-House Cup Standings"
        className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-[0_2px_10px_rgba(13,13,13,0.04)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#FF5400]/12 text-[#FF5400]">
              <TrophyIcon size={16} />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                4-House Cup Standings
              </h2>
              <p className="text-xs text-muted-foreground">
                Roster-balanced standings — weighted by house size so smaller
                houses compete fairly
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <span className="rounded-full border border-border bg-secondary px-3 py-1 font-medium text-muted-foreground">
              Department pool:{" "}
              <strong className="font-bold text-foreground">
                {houseCup.totalPoints.toLocaleString()} pts
              </strong>
            </span>
          </div>
        </div>

        {/* Proportional 4-House Cup Bar */}
        <div
          aria-hidden
          className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-secondary p-0.5"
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
                className={`h-full rounded-full transition-[width,opacity] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
                  activeTab === "overall" || activeTab === house.id
                    ? "opacity-100"
                    : "opacity-35"
                }`}
              />
            );
          })}
        </div>

        {/* 4 House Cards with Exact Deficit from #1 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {houseCup.sorted.map((house, idx) => {
            const isSelected = activeTab === house.id;
            const deficit = houseCup.leaderPoints - house.points;
            const leadOverSecond =
              idx === 0 && houseCup.runnerUp
                ? house.points - houseCup.runnerUp.points
                : 0;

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
                        borderColor: `color-mix(in srgb, ${house.color} 28%, var(--border))`,
                        backgroundColor: `color-mix(in srgb, ${house.color} 8%, var(--card))`,
                      }
                    : undefined
                }
                className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98] motion-reduce:transition-none ${
                  isSelected
                    ? ""
                    : "border-border bg-background/60 hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
                    <span
                      aria-hidden
                      style={{ backgroundColor: house.color }}
                      className="size-2.5 rounded-full"
                    />
                    {house.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      idx === 0
                        ? "bg-[#FF5400]/12 text-[#FF5400]"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    #{idx + 1}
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
                      idx === 0
                        ? "text-[var(--house-green)]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {idx === 0
                      ? houseCup.totalPoints > 0
                        ? leadOverSecond > 0
                          ? `+${leadOverSecond.toLocaleString()} ahead`
                          : "Cup leader"
                        : "Cup leader"
                      : `-${deficit.toLocaleString()} from #1`}
                  </span>
                </div>

                {house.memberCount !== undefined && house.memberCount > 0 ? (
                  <p className="mt-1.5 m-0 font-mono text-[10px] text-muted-foreground tabular-nums">
                    {house.memberCount} members · {(house.multiplier ?? 1).toFixed(2)}× weight ·{" "}
                    {(house.avgPointsPerMember ?? 0).toFixed(1)} avg
                    {house.rawPoints !== undefined
                      ? ` · raw ${house.rawPoints.toLocaleString()}`
                      : ""}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active House Track Banner */}
      {activeHouseMeta ? (
        <section
          style={{
            borderColor: `color-mix(in srgb, ${activeHouseMeta.color} 26%, var(--border))`,
            backgroundColor: `color-mix(in srgb, ${activeHouseMeta.color} 7%, var(--card))`,
          }}
          className="flex flex-col items-start justify-between gap-4 rounded-3xl border p-5 sm:p-6 md:flex-row md:items-center"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                style={{
                  borderColor: activeHouseMeta.border,
                  backgroundColor: activeHouseMeta.surface,
                  color: activeHouseMeta.color,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase"
              >
                Mascot: {activeHouseMeta.mascot}
              </span>
              <span className="font-mono text-xs font-medium text-muted-foreground">
                {activeHouseMeta.subtitle} • {activeHouseMeta.pigmentName}
              </span>
            </div>
            <h2 className="font-display-condensed text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              &ldquo;{activeHouseMeta.motto}&rdquo;
            </h2>
            <p className="max-w-[62ch] text-xs sm:text-sm leading-relaxed text-muted-foreground">
              {activeHouseMeta.philosophy}
            </p>
          </div>
          <Two26ActionPill to="/houses" variant="surface" size="sm">
            Explore house track
          </Two26ActionPill>
        </section>
      ) : null}

      {/* Psychological Goal-Gradient Strip ("Your Current Standing") */}
      {currentUserStanding ? (
        <section
          aria-label="Your current standing"
          className="rounded-3xl border border-[#FF5400]/35 bg-[color-mix(in_srgb,#FF5400_6%,var(--card))] p-4 sm:p-5 shadow-[0_8px_24px_-12px_rgba(255,84,0,0.18)]"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3.5">
              <div className="size-12 shrink-0 overflow-hidden rounded-full border border-[#FF5400]/40 bg-background p-0.5">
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
                  <span className="font-mono text-[11px] font-bold tracking-wider text-[#FF5400] uppercase">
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
                  <span className="text-xs sm:text-sm text-muted-foreground">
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
                <div className="w-full sm:w-36 space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                    <span>Next rank pace</span>
                    <span>{currentUserStanding.progressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      style={{ width: `${currentUserStanding.progressPct}%` }}
                      className="h-full rounded-full bg-[#FF5400] transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                    />
                  </div>
                </div>
              ) : null}

              <Two26ActionPill to="/profile" variant="ink" size="sm">
                Your dossier
              </Two26ActionPill>
            </div>
          </div>
        </section>
      ) : null}

      {/* Top 3 Podium */}
      {!searchQuery.trim() && !showLoading && allEntries.length > 0 ? (
        <section
          aria-label="Top three operatives"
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

      {/* KPI Strip + Spotlight Filter Bar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        <div className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card px-2 py-3.5 lg:col-span-7">
          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground sm:inline-flex">
              <UserGroupIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Ranked students
              </p>
              <p className="font-mono text-base sm:text-lg font-bold text-foreground tabular-nums">
                {allEntries.length.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-[#FF5400] sm:inline-flex">
              <ChartLineIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                View points
              </p>
              <p className="font-mono text-base sm:text-lg font-bold text-foreground tabular-nums">
                {totalVisiblePoints.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3">
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-xl bg-[#FF5400]/12 text-[#FF5400] sm:inline-flex">
              <TrophyIcon size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Leading house
              </p>
              <p className="truncate font-mono text-base sm:text-lg font-bold text-foreground">
                {houseCup.totalPoints > 0 && houseCup.leader
                  ? houseCup.leader.shortName
                  : activeHouseMeta
                    ? activeHouseMeta.shortName
                    : "—"}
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
            placeholder="Filter roster by student name…"
            showShortcut
            shortcutKey="K"
            clearable
          />
        </div>
      </div>

      {/* Dense Studio Standings Table */}
      <section aria-label="Full standings table">
        {showLoading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-card py-20">
            <CryptidCipherLoader
              size="md"
              label="Seasonal Standings"
              phrases={[
                "Verifying seasonal house ledger…",
                "Ranking department dossiers…",
              ]}
            />
          </div>
        ) : allEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-card px-6 py-16 text-center">
            <p className="text-base font-semibold text-foreground">
              {searchQuery.trim()
                ? `No students matching "${searchQuery.trim()}"`
                : "No ranked students in this view yet"}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {searchQuery.trim()
                ? "Check the spelling or clear the search filter to return to the full roster."
                : "Standings update automatically as GitHub, HackTheBox, Codeforces, and faculty submissions are verified."}
            </p>
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="mt-2 inline-flex cursor-pointer items-center rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] motion-reduce:transition-none"
              >
                Clear filter
              </button>
            ) : null}
          </div>
        ) : paginatedData.length === 0 ? null : (
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-[0_2px_10px_rgba(13,13,13,0.04)]">
            <div className="hidden grid-cols-12 items-center border-b border-border bg-secondary/55 px-5 py-3 text-xs font-semibold text-muted-foreground md:grid">
              <div className="col-span-1">Rank</div>
              <div className="col-span-5">Student</div>
              <div className="col-span-2">House</div>
              <div className="col-span-2 text-center">Movement</div>
              <div className="col-span-2 text-right">Term points</div>
            </div>

            <div className="divide-y divide-border">
              {paginatedData.map((entry) => {
                const rankDiff = entry.previousRank - entry.rank;
                const meta = getHouseEntry(entry.house);
                const isSelf = Boolean(user && user.id === entry.id);

                return (
                  <div
                    key={entry.id}
                    onClick={() => navigate(`/profile/${entry.id}`)}
                    className={`group grid cursor-pointer grid-cols-1 items-center gap-3 px-4 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] md:grid-cols-12 md:px-5 ${
                      isSelf
                        ? "bg-[#FF5400]/[0.06] hover-fine:hover:bg-[#FF5400]/[0.10]"
                        : "hover-fine:hover:bg-secondary/60"
                    }`}
                  >
                    {/* Mobile + Desktop Row */}
                    <div className="flex items-center justify-between gap-3 md:col-span-6">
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
                              className="truncate text-sm font-semibold text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:text-[#FF5400]"
                            >
                              {entry.name}
                            </Link>
                            {isSelf ? (
                              <span className="rounded-full bg-[#FF5400] px-2 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
                                You
                              </span>
                            ) : null}
                          </div>

                          {/* Mobile inline house badge */}
                          <div className="mt-0.5 flex items-center gap-2 md:hidden">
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
                    <div className="hidden justify-center md:col-span-2 md:flex">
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
                        aria-label={`View ${entry.name}'s dossier`}
                        className="inline-flex size-7 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:group-hover:border-[#FF5400]/50 hover-fine:group-hover:text-[#FF5400] active:scale-[0.95] motion-reduce:transition-none"
                      >
                        <ArrowUpRight size={14} strokeWidth={2.2} />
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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-[transform,background-color,border-color,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-[transform,background-color,border-color,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
          >
            Next
            <ChevronRight size={14} strokeWidth={2.2} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
