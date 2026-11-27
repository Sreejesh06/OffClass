import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

export interface CryptidLogoProps
  extends Omit<ComponentPropsWithoutRef<"span">, "children"> {
  /** Render emblem + Crimson Pro wordmark ("full") or standalone seal ("mark") */
  variant?: "full" | "mark";
  /** Optical size preset */
  size?: "sm" | "md" | "lg";
  /** Surface color contrast preset */
  tone?: "default" | "on-vermilion";
  /** Tint the 4 outer L-facets with the 4 Archival Mineral House pigments */
  multicolor?: boolean;
  /** Optional CSS color value for an active house status dot next to the wordmark */
  houseDot?: string | null;
  className?: string;
}

const SIZE_MAP = {
  sm: {
    svgPx: 22,
    gap: "gap-2",
    wordmark: "text-[1.25rem]",
    dot: "size-1.5",
  },
  md: {
    svgPx: 28,
    gap: "gap-2.5",
    wordmark: "text-[1.5rem] xl:text-[1.6rem]",
    dot: "size-2",
  },
  lg: {
    svgPx: 36,
    gap: "gap-3",
    wordmark: "text-[1.95rem] sm:text-[2.15rem]",
    dot: "size-2.5",
  },
} as const;

/**
 * Cryptid Brand Lockup — "The Cipher Seal"
 * 4 rotational chamfered L-facets (representing the 4 Specialization Houses)
 * forming an octagonal Cryptographic C-Aperture around a #FF5400 Vermilion Diamond Core.
 */
export const CryptidLogo = forwardRef<HTMLSpanElement, CryptidLogoProps>(
  (
    {
      variant = "full",
      size = "md",
      tone = "default",
      multicolor = false,
      houseDot = null,
      className,
      ...props
    },
    ref,
  ) => {
    const metrics = SIZE_MAP[size];
    const isOnVermilion = tone === "on-vermilion";

    const nwFill = multicolor
      ? "var(--house-red)"
      : isOnVermilion
        ? "#0A0A0A"
        : "currentColor";
    const neFill = multicolor
      ? "var(--house-blue)"
      : isOnVermilion
        ? "#0A0A0A"
        : "currentColor";
    const swFill = multicolor
      ? "var(--house-green)"
      : isOnVermilion
        ? "#0A0A0A"
        : "currentColor";
    const seFill = multicolor
      ? "var(--house-purple)"
      : isOnVermilion
        ? "#0A0A0A"
        : "currentColor";

    const coreFill = isOnVermilion ? "#EBEAE6" : "#FF5400";
    const pinholeFill = isOnVermilion ? "#0A0A0A" : "var(--card, #FFFFFF)";

    return (
      <span
        ref={ref}
        data-slot="cryptid-logo"
        className={cn(
          "group/logo inline-flex shrink-0 items-center select-none",
          metrics.gap,
          isOnVermilion ? "text-[#0A0A0A]" : "text-foreground",
          className,
        )}
        {...props}
      >
        <svg
          width={metrics.svgPx}
          height={metrics.svgPx}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="shrink-0 overflow-visible"
        >
          {/* Facet 01 (NW): Red / Offensive */}
          <path
            d="M 3 15 L 3 10 L 10 3 L 15 3 L 15 8 L 12 8 L 8 12 L 8 15 Z"
            fill={nwFill}
            className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(1px,1px,0)] hover-fine:group-hover/logo:[transform:translate3d(1px,1px,0)] motion-reduce:transition-none"
          />

          {/* Facet 02 (NE): Blue / Defensive — Upper C-Aperture Jaw */}
          <path
            d="M 17 3 L 22 3 L 29 10 L 29 12 L 24 12 L 20 8 L 17 8 Z"
            fill={neFill}
            className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(-1px,1px,0)] hover-fine:group-hover/logo:[transform:translate3d(-1px,1px,0)] motion-reduce:transition-none"
          />

          {/* Facet 03 (SW): Green / Innovation */}
          <path
            d="M 3 17 L 8 17 L 8 20 L 12 24 L 15 24 L 15 29 L 10 29 L 3 22 Z"
            fill={swFill}
            className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(1px,-1px,0)] hover-fine:group-hover/logo:[transform:translate3d(1px,-1px,0)] motion-reduce:transition-none"
          />

          {/* Facet 04 (SE): Purple / Strategic — Lower C-Aperture Jaw */}
          <path
            d="M 17 24 L 20 24 L 24 20 L 29 20 L 29 22 L 22 29 L 17 29 Z"
            fill={seFill}
            className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(-1px,-1px,0)] hover-fine:group-hover/logo:[transform:translate3d(-1px,-1px,0)] motion-reduce:transition-none"
          />

          {/* Central Vermilion Diamond Core — Rotates 45deg into orthogonal lock on hover */}
          <g className="[transform-box:view-box] [transform-origin:16px_16px] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:rotate(45deg)] hover-fine:group-hover/logo:[transform:rotate(45deg)] motion-reduce:transition-none">
            <polygon
              points="16,11.2 20.8,16 16,20.8 11.2,16"
              fill={coreFill}
            />
            <polygon
              points="16,14.6 17.4,16 16,17.4 14.6,16"
              fill={pinholeFill}
            />
          </g>
        </svg>

        {variant === "full" && (
          <span className="inline-flex items-baseline gap-1.5">
            <span
              className={cn(
                "font-display font-bold tracking-[-0.028em] leading-none",
                metrics.wordmark,
                isOnVermilion ? "text-[#0A0A0A]" : "text-foreground",
              )}
            >
              Cryptid
            </span>
            {houseDot ? (
              <span
                aria-hidden="true"
                style={{ backgroundColor: houseDot }}
                className={cn(
                  "inline-block shrink-0 self-center rounded-xs rotate-45 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-125 hover-fine:group-hover/logo:scale-125 motion-reduce:transition-none",
                  metrics.dot,
                )}
              />
            ) : null}
          </span>
        )}
      </span>
    );
  },
);

CryptidLogo.displayName = "CryptidLogo";
