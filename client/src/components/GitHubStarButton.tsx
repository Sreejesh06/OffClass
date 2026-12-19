import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { SiGithub } from "react-icons/si";
import { cn } from "@/lib/cn";

export const GITHUB_REPO_SLUG = "Sreejesh06/OffClass";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`;

const STAR_CACHE_KEY = "cryptid_github_stars_cache";
const STAR_CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedStars {
  count: number;
  ts: number;
}

function readCachedStars(): number | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.sessionStorage.getItem(STAR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedStars>;
    if (
      typeof parsed.count === "number" &&
      Number.isFinite(parsed.count) &&
      typeof parsed.ts === "number" &&
      Date.now() - parsed.ts < STAR_CACHE_TTL_MS
    ) {
      return parsed.count;
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return null;
}

function writeCachedStars(count: number): void {
  try {
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(
      STAR_CACHE_KEY,
      JSON.stringify({ count, ts: Date.now() }),
    );
  } catch {
    // Ignore storage errors
  }
}

function formatStarCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  }
  return String(count);
}

export interface GitHubStarButtonProps {
  className?: string;
  repo?: string;
}

export function GitHubStarButton({
  className,
  repo = GITHUB_REPO_SLUG,
}: GitHubStarButtonProps) {
  const [stars, setStars] = useState<number | null>(() => readCachedStars());

  useEffect(() => {
    if (stars !== null) return;
    let cancelled = false;

    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stargazers_count?: number } | null) => {
        if (cancelled || !data || typeof data.stargazers_count !== "number") return;
        setStars(data.stargazers_count);
        writeCachedStars(data.stargazers_count);
      })
      .catch(() => {
        // Silently degrade if offline or GitHub API rate-limits
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [repo, stars]);

  const showCount = typeof stars === "number" && stars > 0;

  return (
    <a
      href={`https://github.com/${repo}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={
        showCount
          ? `Star Cryptid on GitHub (${stars} stars)`
          : "Star Cryptid on GitHub"
      }
      className={cn(
        "group relative inline-flex h-[54px] w-fit cursor-pointer items-center gap-3 overflow-hidden rounded-full",
        "border border-white/20 bg-[#141210]/78 pl-5 pr-2.5 text-base font-semibold tracking-tight text-[#F4EFEA] backdrop-blur-md select-none",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_32px_-8px_rgba(0,0,0,0.65)]",
        "transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        "hover-fine:hover:-translate-y-[1px] hover-fine:hover:border-[#FF8C4B]/55 hover-fine:hover:bg-[#1B1816]/90 hover-fine:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_14px_34px_-8px_rgba(255,84,0,0.32)]",
        "active:translate-y-[0.5px] active:scale-[0.96]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A09]",
        "motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100",
        className,
      )}
    >
      {/* Subtle GPU-composited warm specular sheen across the obsidian glass on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.09] to-transparent transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-full motion-reduce:hidden"
      />

      {/* GitHub Mark + Label */}
      <span className="relative z-10 inline-flex items-center gap-2.5">
        <SiGithub
          className="size-[19px] shrink-0 text-[#F4EFEA] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 motion-reduce:transition-none"
          aria-hidden="true"
        />
        <span>Star on GitHub</span>
      </span>

      {/* Hairline Divider */}
      <span
        aria-hidden="true"
        className="relative z-10 h-5 w-px bg-white/16 transition-colors duration-200 group-hover:bg-[#FF8C4B]/40"
      />

      {/* Interactive Gold Star Badge (with live count once stars > 0) */}
      <span
        className={cn(
          "relative z-10 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] font-mono text-xs font-semibold text-[#F4EFEA] tabular-nums",
          "transition-[background-color,border-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
          "group-hover:border-[#FBBF24]/45 group-hover:bg-[#FBBF24]/14 group-hover:text-[#FDE68A]",
          showCount ? "px-3" : "w-9",
        )}
      >
        <Star
          className="size-4 shrink-0 text-[#FBBF24] transition-[transform,fill,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-rotate-12 group-hover:scale-115 group-hover:fill-[#FBBF24] group-hover:drop-shadow-[0_0_8px_rgba(251,191,36,0.65)] motion-reduce:transition-none motion-reduce:group-hover:rotate-0 motion-reduce:group-hover:scale-100"
          aria-hidden="true"
        />
        {showCount ? <span>{formatStarCount(stars)}</span> : null}
      </span>
    </a>
  );
}
