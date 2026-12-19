import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type Ref,
} from "react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/cn";
import { CryptidStrobeSpinner } from "./cryptid-loader";

/* -------------------------------------------------------------------------- */
/* 1. Two26ActionPill                                                         */
/* -------------------------------------------------------------------------- */

export type Two26ActionPillProps = Readonly<{
  children: ReactNode;
  to?: string;
  href?: string;
  external?: boolean;
  variant?: "ink" | "vermilion" | "surface";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  loading?: boolean;
  className?: string;
  disabled?: boolean;
  type?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
  onClick?: () => void;
  "aria-label"?: string;
}>;

export const Two26ActionPill = forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  Two26ActionPillProps
>(
  (
    {
      children,
      to,
      href,
      external,
      variant = "ink",
      size = "md",
      icon,
      loading = false,
      className,
      disabled = false,
      type = "button",
      onClick,
      "aria-label": ariaLabel,
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    const sizeStyles = {
      sm: {
        pill: "pl-3.5 pr-1 py-1 text-xs gap-2.5",
        circle: "size-6",
        iconSize: 13,
      },
      md: {
        pill: "pl-4.5 pr-1.5 py-1.5 text-sm gap-3",
        circle: "size-7",
        iconSize: 15,
      },
      lg: {
        pill: "pl-6 pr-2 py-2 text-base gap-3.5",
        circle: "size-9",
        iconSize: 17,
      },
    }[size];

    const variantStyles = {
      ink: {
        pill: "border border-transparent bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_-6px_rgba(10,10,10,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_8px_22px_-6px_rgba(0,0,0,0.62)]",
        circle: "bg-[#FF5400] text-white",
      },
      vermilion: {
        pill: "border border-transparent bg-[#FF5400] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_20px_-6px_rgba(255,84,0,0.36)]",
        circle: "bg-[#0A0A0A] text-white",
      },
      surface: {
        pill: "border border-foreground/15 bg-card text-foreground dark:border-[#F4EFEA]/28 dark:bg-[#221F1D] dark:text-[#F4EFEA] hover-fine:hover:border-[#FF5400]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.68),0_6px_16px_-6px_rgba(13,13,13,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_8px_20px_-6px_rgba(0,0,0,0.52)]",
        circle: "bg-[#FF5400] text-white",
      },
    }[variant];

    const sharedClasses = cn(
      "group inline-flex w-fit items-center justify-between rounded-full font-sans font-semibold tracking-tight outline-none select-none",
      "transition-[transform,background-color,color,border-color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:-translate-y-[1px] active:translate-y-[0.5px] active:scale-[0.975] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
      "focus-visible:ring-2 focus-visible:ring-[#FF5400]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      sizeStyles.pill,
      variantStyles.pill,
      isDisabled ? "pointer-events-none opacity-50" : "cursor-pointer",
      className,
    );

    const resolvedIcon = icon ?? (
      <ArrowUpRight size={sizeStyles.iconSize} strokeWidth={2.4} />
    );

    const innerContent = (
      <>
        <span className="whitespace-nowrap">{children}</span>
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full transition-transform duration-[210ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
            sizeStyles.circle,
            variantStyles.circle,
          )}
        >
          {loading ? (
            <CryptidStrobeSpinner size={sizeStyles.iconSize} aria-hidden />
          ) : (
            <>
              <span className="inline-flex items-center justify-center [transform:translate3d(0,0,0)] transition-transform duration-[210ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(125%,-125%,0)] motion-reduce:transition-none motion-reduce:group-hover:[transform:translate3d(0,0,0)]">
                {resolvedIcon}
              </span>
              <span className="pointer-events-none absolute inset-0 inline-flex items-center justify-center [transform:translate3d(-125%,125%,0)] transition-transform duration-[210ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:[transform:translate3d(0,0,0)] motion-reduce:transition-none motion-reduce:hidden">
                {resolvedIcon}
              </span>
            </>
          )}
        </span>
      </>
    );

    if (to && !isDisabled) {
      return (
        <Link
          ref={ref as Ref<HTMLAnchorElement>}
          to={to}
          onClick={onClick}
          aria-label={ariaLabel}
          data-slot="two26-action-pill"
          className={sharedClasses}
        >
          {innerContent}
        </Link>
      );
    }

    if (href && !isDisabled) {
      const isExternal = external ?? /^https?:\/\//.test(href);
      return (
        <a
          ref={ref as Ref<HTMLAnchorElement>}
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          onClick={onClick}
          aria-label={ariaLabel}
          data-slot="two26-action-pill"
          className={sharedClasses}
        >
          {innerContent}
        </a>
      );
    }

    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        onClick={onClick}
        aria-label={ariaLabel}
        data-slot="two26-action-pill"
        className={sharedClasses}
      >
        {innerContent}
      </button>
    );
  },
);

Two26ActionPill.displayName = "Two26ActionPill";

/* -------------------------------------------------------------------------- */
/* 2. Two26StickerPill                                                        */
/* -------------------------------------------------------------------------- */

export type Two26StickerPillProps = Readonly<
  {
    tilt?: "left" | "right" | "none" | number;
    tone?: "ink" | "vermilion" | "blush" | "surface";
    dotColor?: string;
    icon?: ReactNode;
  } & ComponentPropsWithoutRef<"span">
>;

export const Two26StickerPill = forwardRef<
  HTMLSpanElement,
  Two26StickerPillProps
>(
  (
    {
      className,
      tilt = "left",
      tone = "ink",
      dotColor,
      icon,
      style,
      children,
      ...props
    },
    ref,
  ) => {
    const tiltClass =
      tilt === "left"
        ? "-rotate-[2.5deg]"
        : tilt === "right"
          ? "rotate-[2deg]"
          : "";

    const toneClass = {
      ink: "bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] shadow-[0_4px_12px_rgba(10,10,10,0.14)]",
      vermilion:
        "bg-[#FF5400] text-white shadow-[0_4px_14px_rgba(255,84,0,0.28)]",
      blush:
        "border border-[#FF5400]/25 bg-[#F9E2E1] text-[#0D0D0D] dark:bg-[#261C19] dark:text-[#F4EFEA]",
      surface:
        "border border-border bg-card text-foreground shadow-[0_2px_8px_rgba(13,13,13,0.06)]",
    }[tone];

    return (
      <span
        ref={ref}
        data-slot="two26-sticker-pill"
        style={
          typeof tilt === "number"
            ? { transform: `rotate(${tilt}deg)`, ...style }
            : style
        }
        className={cn(
          "inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold tracking-tight select-none",
          "transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:rotate-0 motion-reduce:transition-none",
          tiltClass,
          toneClass,
          className,
        )}
        {...props}
      >
        {dotColor ? (
          <span
            aria-hidden
            style={{ backgroundColor: dotColor }}
            className="size-2 shrink-0 rounded-full"
          />
        ) : null}
        {icon ? (
          <span className="shrink-0" aria-hidden>
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </span>
    );
  },
);

Two26StickerPill.displayName = "Two26StickerPill";

/* -------------------------------------------------------------------------- */
/* 3. Two26RibbonMarquee                                                      */
/* -------------------------------------------------------------------------- */

export type Two26RibbonMarqueeProps = Readonly<
  {
    items?: readonly string[];
    ribbonColor?: string;
    textColor?: string;
    speedSeconds?: number;
    animate?: boolean;
  } & ComponentPropsWithoutRef<"div">
>;

const DEFAULT_RIBBON_ITEMS = [
  "4 SPECIALIZATION HOUSES",
  "VERIFIED PROOF OF WORK",
  "POLYGON AMOY NOTARY",
  "ZERO-KNOWLEDGE SPEAK UP",
  "LIVE GITHUB · HTB · CODEFORCES",
  "SECE CYBERSECURITY",
] as const;

export const Two26RibbonMarquee = forwardRef<
  HTMLDivElement,
  Two26RibbonMarqueeProps
>(
  (
    {
      className,
      items = DEFAULT_RIBBON_ITEMS,
      ribbonColor = "#FF5400",
      textColor = "#FFFFFF",
      speedSeconds = 28,
      animate = true,
      ...props
    },
    ref,
  ) => {
    const rawId = useId();
    const pathId = `two26-ribbon-${rawId.replace(/:/g, "")}`;
    const reducedMotion = useReducedMotion();
    const containerRef = useRef<HTMLDivElement | null>(null);
    const textPathRef = useRef<SVGTextPathElement | null>(null);

    const segment = `${items.map((item) => item.toUpperCase()).join("   •   ")}   •   `;
    const repeatedText = segment.repeat(6);

    useEffect(() => {
      const node = textPathRef.current;
      const wrapper = containerRef.current;
      if (!node || !wrapper) return;
      if (!animate || reducedMotion) {
        node.setAttribute("startOffset", "-8%");
        return;
      }

      let raf = 0;
      let isInView = false;
      let phase = 0;
      let prevNow = performance.now();
      let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
      let velocityBoost = 0;

      const cycleMs = Math.max(8, speedSeconds) * 1000;
      const baseRatePerMs = 1 / cycleMs;

      const tick = (now: number) => {
        if (!isInView) {
          raf = 0;
          return;
        }

        const dt = Math.min(64, Math.max(0, now - prevNow));
        prevNow = now;

        const currentScrollY = window.scrollY;
        const rawDelta = currentScrollY - lastScrollY;
        lastScrollY = currentScrollY;

        // Damped scroll-velocity boost + directional nudge, decaying smoothly via lerp
        const clampedDelta = Math.max(-140, Math.min(140, rawDelta));
        const targetBoost = clampedDelta * 0.00042;
        velocityBoost += (targetBoost - velocityBoost) * 0.12;
        if (Math.abs(velocityBoost) < 0.000001) {
          velocityBoost = 0;
        }

        phase = phase + dt * baseRatePerMs + velocityBoost;
        phase = ((phase % 1) + 1) % 1;

        // Smoothly glide across a seamless 25% cycle along the 1440-unit ribbon path
        const offsetPct = -35 + phase * 25;
        node.setAttribute("startOffset", `${offsetPct.toFixed(3)}%`);

        raf = requestAnimationFrame(tick);
      };

      const startLoop = () => {
        if (raf !== 0) return;
        prevNow = performance.now();
        lastScrollY = window.scrollY;
        raf = requestAnimationFrame(tick);
      };

      const stopLoop = () => {
        if (raf !== 0) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      };

      if (typeof IntersectionObserver === "undefined") {
        isInView = true;
        startLoop();
        return () => stopLoop();
      }

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isInView = entry.isIntersecting;
          if (isInView) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { rootMargin: "120px 0px" },
      );

      observer.observe(wrapper);

      return () => {
        isInView = false;
        observer.disconnect();
        stopLoop();
      };
    }, [animate, reducedMotion, speedSeconds]);

    const curvePath =
      "M -140 168 C 240 46, 560 228, 920 112 C 1180 30, 1380 148, 1580 86";

    return (
      <div
        ref={(el) => {
          containerRef.current = el;
          if (typeof ref === "function") {
            ref(el);
          } else if (ref) {
            ref.current = el;
          }
        }}
        role="region"
        data-slot="two26-ribbon-marquee"
        aria-label={`Department highlights: ${items.join(", ")}`}
        className={cn(
          "relative w-full overflow-hidden py-2 select-none",
          className,
        )}
        {...props}
      >
        <svg
          viewBox="0 0 1440 240"
          fill="none"
          aria-hidden
          className="h-auto w-full min-w-[760px]"
        >
          <defs>
            <path id={pathId} d={curvePath} />
          </defs>

          {/* Ribbon band */}
          <path
            d={curvePath}
            stroke={ribbonColor}
            strokeWidth={58}
            strokeLinecap="round"
            fill="none"
          />

          {/* Curved classical typography */}
          <text
            fill={textColor}
            dy="8"
            style={{
              fontFamily: "var(--font-display, 'Crimson Pro', Georgia, serif)",
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            <textPath ref={textPathRef} href={`#${pathId}`} startOffset="-8%">
              {repeatedText}
            </textPath>
          </text>
        </svg>
      </div>
    );
  },
);

Two26RibbonMarquee.displayName = "Two26RibbonMarquee";

/* -------------------------------------------------------------------------- */
/* 4. Two26BubbleFaq                                                          */
/* -------------------------------------------------------------------------- */

export type Two26FaqItem = Readonly<{
  id?: string;
  question: string;
  answer: ReactNode;
  tag?: string;
  badgeLabel?: string;
}>;

export type Two26BubbleFaqProps = Readonly<
  {
    items: readonly Two26FaqItem[];
    defaultOpenIndex?: number | null;
    allowMultiple?: boolean;
    badgeText?: string;
  } & ComponentPropsWithoutRef<"div">
>;

export const Two26BubbleFaq = forwardRef<HTMLDivElement, Two26BubbleFaqProps>(
  (
    {
      className,
      items,
      defaultOpenIndex = 0,
      allowMultiple = false,
      badgeText = "26",
      ...props
    },
    ref,
  ) => {
    const baseId = useId();
    const [openIndices, setOpenIndices] = useState<ReadonlySet<number>>(() =>
      defaultOpenIndex !== null && defaultOpenIndex >= 0
        ? new Set([defaultOpenIndex])
        : new Set(),
    );

    const toggle = (index: number) => {
      setOpenIndices((prev) => {
        const next = new Set(allowMultiple ? prev : []);
        if (prev.has(index)) {
          next.delete(index);
        } else {
          next.add(index);
        }
        return next;
      });
    };

    return (
      <div
        ref={ref}
        data-slot="two26-bubble-faq"
        className={cn("w-full space-y-3 font-sans", className)}
        {...props}
      >
        {items.map((item, index) => {
          const isOpen = openIndices.has(index);
          const triggerId = `${baseId}-q-${index}`;
          const panelId = `${baseId}-a-${index}`;
          const indexLabel =
            item.badgeLabel ??
            (items.length > 0 ? String(index + 1).padStart(2, "0") : badgeText);

          return (
            <div
              key={item.id ?? `${index}-${item.question}`}
              className={cn(
                "w-full overflow-hidden rounded-2xl border transition-[border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                isOpen
                  ? "border-[#FF5400]/75 bg-card shadow-[0_10px_30px_-14px_rgba(255,84,0,0.22)]"
                  : "border-border bg-card/60 hover:border-foreground/20 hover:bg-card",
              )}
            >
              <button
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(index)}
                className={cn(
                  "group flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left outline-none sm:gap-5 sm:px-6 sm:py-5",
                  "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5400]/50",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold tabular-nums transition-colors duration-180 motion-reduce:transition-none",
                    isOpen
                      ? "border-[#FF5400] bg-[#FF5400] text-white"
                      : "border-border bg-secondary/70 text-muted-foreground group-hover:border-[#FF5400]/40 group-hover:text-foreground",
                  )}
                >
                  {indexLabel}
                </span>

                <span className="min-w-0 flex-1 space-y-1">
                  {item.tag ? (
                    <span
                      className={cn(
                        "block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors duration-180",
                        isOpen ? "text-[#FF5400]" : "text-[#FF5400]/80",
                      )}
                    >
                      {item.tag}
                    </span>
                  ) : null}
                  <span className="block text-base font-semibold leading-snug text-foreground sm:text-[17px]">
                    {item.question}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-180 motion-reduce:transition-none",
                    isOpen
                      ? "border-[#FF5400]/40 bg-[#FF5400]/12 text-[#FF5400]"
                      : "border-border bg-secondary/70 text-muted-foreground group-hover:border-foreground/25 group-hover:text-foreground",
                  )}
                >
                  {isOpen ? (
                    <Minus size={15} strokeWidth={2.25} />
                  ) : (
                    <Plus size={15} strokeWidth={2.25} />
                  )}
                </span>
              </button>

              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                  isOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "pointer-events-none grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div className="border-t border-border/60 px-5 pt-4 pb-5 sm:px-6 sm:pl-[80px] sm:pr-14 sm:pb-6">
                    <div className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                      {item.answer}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  },
);

Two26BubbleFaq.displayName = "Two26BubbleFaq";

/* -------------------------------------------------------------------------- */
/* 5. GraphPaperBackground & DotMatrixBackground                              */
/* -------------------------------------------------------------------------- */

export type StudioPatternBackgroundProps = Readonly<
  {
    cellSize?: number;
    fadeEdges?: boolean;
    patternClassName?: string;
  } & ComponentPropsWithoutRef<"div">
>;

export const GraphPaperBackground = forwardRef<
  HTMLDivElement,
  StudioPatternBackgroundProps
>(
  (
    {
      className,
      cellSize = 28,
      fadeEdges = true,
      patternClassName,
      children,
      ...props
    },
    ref,
  ) => {
    const rawId = useId();
    const patternId = `studio-grid-${rawId.replace(/:/g, "")}`;

    return (
      <div
        ref={ref}
        data-slot="graph-paper-background"
        className={cn("relative overflow-hidden", className)}
        {...props}
      >
        <svg
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 size-full text-foreground/[0.055] dark:text-foreground/[0.06]",
            fadeEdges &&
              "[mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]",
            patternClassName,
          )}
        >
          <defs>
            <pattern
              id={patternId}
              width={cellSize}
              height={cellSize}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${cellSize} 0 L 0 0 0 ${cellSize}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
        <div className="relative z-10">{children}</div>
      </div>
    );
  },
);

GraphPaperBackground.displayName = "GraphPaperBackground";

export const DotMatrixBackground = forwardRef<
  HTMLDivElement,
  StudioPatternBackgroundProps & Readonly<{ dotRadius?: number }>
>(
  (
    {
      className,
      cellSize = 20,
      dotRadius = 1.15,
      fadeEdges = true,
      patternClassName,
      children,
      ...props
    },
    ref,
  ) => {
    const rawId = useId();
    const patternId = `studio-dots-${rawId.replace(/:/g, "")}`;

    return (
      <div
        ref={ref}
        data-slot="dot-matrix-background"
        className={cn("relative overflow-hidden", className)}
        {...props}
      >
        <svg
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 size-full text-foreground/[0.11] dark:text-foreground/[0.12]",
            fadeEdges &&
              "[mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]",
            patternClassName,
          )}
        >
          <defs>
            <pattern
              id={patternId}
              width={cellSize}
              height={cellSize}
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx={cellSize / 2}
                cy={cellSize / 2}
                r={dotRadius}
                fill="currentColor"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
        <div className="relative z-10">{children}</div>
      </div>
    );
  },
);

DotMatrixBackground.displayName = "DotMatrixBackground";

export const GraphPaperPattern = GraphPaperBackground;
export const DotGridPattern = DotMatrixBackground;
