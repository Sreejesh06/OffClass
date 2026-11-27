import { useEffect, useState, type ComponentPropsWithoutRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

/* -------------------------------------------------------------------------- */
/* 1. CryptidCipherLoader — Full-Section Architectural Stepped Prism Loader   */
/* -------------------------------------------------------------------------- */

const DEFAULT_CIPHER_PHRASES = [
  "Decrypting student dossier…",
  "Verifying seasonal house ledger…",
  "Syncing campus telemetry…",
  "Checking cryptographic seals…",
] as const;

const CIPHER_PRISM_BARS = [
  { x: 16, color: "var(--house-red)", delayMs: 0, staticScale: 0.55 },
  { x: 25, color: "var(--house-blue)", delayMs: 110, staticScale: 0.85 },
  { x: 34, color: "var(--house-green)", delayMs: 220, staticScale: 1 },
  { x: 43, color: "var(--house-purple)", delayMs: 330, staticScale: 0.7 },
] as const;

const LOADER_SIZES = {
  sm: {
    svg: "w-12 h-9",
    label: "text-[10px]",
    phrase: "text-sm",
  },
  md: {
    svg: "w-16 h-12",
    label: "text-[11px]",
    phrase: "text-base",
  },
  lg: {
    svg: "w-20 h-[60px]",
    label: "text-xs",
    phrase: "text-lg",
  },
} as const;

export interface CryptidCipherLoaderProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** Rotating Crimson Pro italic status lines */
  phrases?: readonly string[];
  /** Optional monospace eyebrow label above the italic status line */
  label?: string;
  /** Optical size preset */
  size?: "sm" | "md" | "lg";
  /** Interval in ms between rotating phrases (default 2200ms) */
  phraseIntervalMs?: number;
  className?: string;
}

export function CryptidCipherLoader({
  phrases = DEFAULT_CIPHER_PHRASES,
  label,
  size = "md",
  phraseIntervalMs = 2200,
  className,
  ...props
}: CryptidCipherLoaderProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [phraseIndex, setPhraseIndex] = useState(0);

  const activePhrases = phrases.length > 0 ? phrases : DEFAULT_CIPHER_PHRASES;

  useEffect(() => {
    if (prefersReducedMotion || activePhrases.length <= 1) return;
    const id = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % activePhrases.length);
    }, Math.max(1200, phraseIntervalMs));
    return () => window.clearInterval(id);
  }, [prefersReducedMotion, activePhrases.length, phraseIntervalMs]);

  const currentPhrase = activePhrases[phraseIndex % activePhrases.length];
  const metrics = LOADER_SIZES[size];

  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="cryptid-cipher-loader"
      className={cn(
        "inline-flex flex-col items-center justify-center gap-3.5 text-center select-none",
        className,
      )}
      {...props}
    >
      {/* Architectural Stepped Prism SVG (Zero Circular Rings) */}
      <svg
        viewBox="0 0 64 48"
        fill="none"
        aria-hidden="true"
        className={cn("shrink-0 overflow-visible text-foreground", metrics.svg)}
      >
        {/* 4 Chamfered Corner Framing Brackets */}
        <path
          d="M 4 14 L 4 8 L 8 4 L 14 4"
          stroke="#FF5400"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
        <path
          d="M 50 4 L 56 4 L 60 8 L 60 14"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
        <path
          d="M 4 34 L 4 40 L 8 44 L 14 44"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
        <path
          d="M 50 44 L 56 44 L 60 40 L 60 34"
          stroke="#FF5400"
          strokeWidth="1.75"
          strokeLinecap="square"
        />

        {/* 4 Mineral House Cipher Prism Bars */}
        {CIPHER_PRISM_BARS.map((bar, index) => (
          <rect
            key={index}
            x={bar.x}
            y={10}
            width={5}
            height={28}
            rx={1}
            fill={bar.color}
            style={
              prefersReducedMotion
                ? {
                    transformBox: "fill-box",
                    transformOrigin: "center",
                    transform: `scaleY(${bar.staticScale})`,
                    opacity: 0.9,
                  }
                : {
                    transformBox: "fill-box",
                    transformOrigin: "center",
                    animation: `cryptid-cipher-bar 1.05s cubic-bezier(0.23, 1, 0.32, 1) ${bar.delayMs}ms infinite`,
                  }
            }
          />
        ))}

        {/* Horizontal Vermilion Optical Scan Line */}
        <line
          x1="12"
          y1="24"
          x2="52"
          y2="24"
          stroke="#FF5400"
          strokeWidth="1.25"
          strokeLinecap="round"
          style={
            prefersReducedMotion
              ? { opacity: 0.45 }
              : {
                  animation:
                    "cryptid-cipher-scan 1.6s cubic-bezier(0.23, 1, 0.32, 1) infinite",
                }
          }
        />
      </svg>

      {/* Monospace Eyebrow + Crimson Pro Italic Phrase */}
      <div className="space-y-1">
        {label ? (
          <p
            className={cn(
              "font-mono font-semibold uppercase tracking-[0.16em] text-muted-foreground",
              metrics.label,
            )}
          >
            {label}
          </p>
        ) : null}

        {currentPhrase ? (
          <div className="min-h-[1.6em] flex items-center justify-center">
            {prefersReducedMotion ? (
              <p
                className={cn(
                  "font-sans italic text-foreground/85",
                  metrics.phrase,
                )}
              >
                {currentPhrase}
              </p>
            ) : (
              <AnimatePresence mode="wait">
                <motion.p
                  key={currentPhrase}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  className={cn(
                    "font-sans italic text-foreground/85",
                    metrics.phrase,
                  )}
                >
                  {currentPhrase}
                </motion.p>
              </AnimatePresence>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. CryptidStrobeSpinner — Compact Inline Non-Circular Micro-Bar Spinner    */
/* -------------------------------------------------------------------------- */

const STROBE_MICRO_BARS = [
  { x: 1.5, delayMs: 0, staticScale: 0.55 },
  { x: 5.25, delayMs: 95, staticScale: 0.85 },
  { x: 9, delayMs: 190, staticScale: 1 },
  { x: 12.75, delayMs: 285, staticScale: 0.68 },
] as const;

export interface CryptidStrobeSpinnerProps
  extends Omit<ComponentPropsWithoutRef<"svg">, "children"> {
  /** Pixel width & height (default 16) */
  size?: number;
  /** Accessible label when used standalone; omit or pass aria-hidden inside labeled buttons */
  label?: string;
  className?: string;
}

export function CryptidStrobeSpinner({
  size = 16,
  label,
  className,
  "aria-hidden": ariaHidden,
  ...props
}: CryptidStrobeSpinnerProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const isDecorative = ariaHidden === true || ariaHidden === "true" || !label;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      role={isDecorative ? undefined : "status"}
      aria-label={isDecorative ? undefined : label}
      aria-hidden={isDecorative ? true : undefined}
      data-slot="cryptid-strobe-spinner"
      className={cn("inline-block shrink-0 align-middle", className)}
      {...props}
    >
      {STROBE_MICRO_BARS.map((bar, index) => (
        <rect
          key={index}
          x={bar.x}
          y={2.5}
          width={1.85}
          height={11}
          rx={0.45}
          fill="currentColor"
          className="motion-reduce:animate-none"
          style={
            prefersReducedMotion
              ? {
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  transform: `scaleY(${bar.staticScale})`,
                }
              : {
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  animation: `cryptid-cipher-bar 0.88s cubic-bezier(0.23, 1, 0.32, 1) ${bar.delayMs}ms infinite`,
                }
          }
        />
      ))}
    </svg>
  );
}
