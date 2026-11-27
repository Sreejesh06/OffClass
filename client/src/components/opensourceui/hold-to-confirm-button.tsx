import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { AlertTriangle, Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type HoldToConfirmButtonProps = Readonly<
  {
    label?: string;
    holdingLabel?: string;
    confirmedLabel?: string;
    doneLabel?: string;
    holdDurationMs?: number;
    holdMs?: number;
    resetAfterConfirmMs?: number | null;
    variant?: "destructive" | "vermilion" | "ink";
    icon?: ReactNode;
    onConfirm?: () => void;
    onHoldComplete?: () => void;
  } & Omit<ComponentPropsWithoutRef<"button">, "onSelect">
>;

export const HoldToConfirmButton = forwardRef<
  HTMLButtonElement,
  HoldToConfirmButtonProps
>(
  (
    {
      className,
      label = "Hold to confirm",
      holdingLabel,
      confirmedLabel,
      doneLabel,
      holdDurationMs = 1500,
      holdMs,
      resetAfterConfirmMs = 2400,
      variant = "destructive",
      icon,
      disabled,
      onConfirm,
      onHoldComplete,
      ...props
    },
    ref,
  ) => {
    const durationMs = holdMs ?? holdDurationMs;
    const resolvedDoneLabel = confirmedLabel ?? doneLabel ?? "Confirmed";
    const resolvedHoldingLabel = holdingLabel ?? "Keep holding…";

    const [holding, setHolding] = useState(false);
    const [confirmed, setConfirmed] = useState(false);
    const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      return () => {
        if (holdTimerRef.current !== null) {
          globalThis.clearTimeout(holdTimerRef.current);
        }
        if (resetTimerRef.current !== null) {
          globalThis.clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const startHold = () => {
      if (disabled || confirmed || holdTimerRef.current !== null) return;
      setHolding(true);
      holdTimerRef.current = globalThis.setTimeout(() => {
        holdTimerRef.current = null;
        setHolding(false);
        setConfirmed(true);
        onConfirm?.();
        onHoldComplete?.();

        if (resetAfterConfirmMs !== null && resetAfterConfirmMs > 0) {
          resetTimerRef.current = globalThis.setTimeout(() => {
            setConfirmed(false);
          }, resetAfterConfirmMs);
        }
      }, durationMs);
    };

    const cancelHold = () => {
      if (holdTimerRef.current !== null) {
        globalThis.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setHolding(false);
    };

    const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      startHold();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.repeat) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        startHold();
      }
    };

    const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === " " || event.key === "Enter") {
        cancelHold();
      }
    };

    const palette = {
      destructive: {
        idle: "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300",
        fill: "bg-rose-600",
        ring: "focus-visible:ring-rose-500/45",
      },
      vermilion: {
        idle: "border-[#FF5400]/35 bg-[#FF5400]/10 text-[#FF5400]",
        fill: "bg-[#FF5400]",
        ring: "focus-visible:ring-[#FF5400]/45",
      },
      ink: {
        idle: "border-border bg-secondary text-foreground",
        fill: "bg-[#0A0A0A] dark:bg-[#F4EFEA]",
        ring: "focus-visible:ring-[#FF5400]/45",
      },
    }[variant];

    const fillTextClass =
      variant === "ink"
        ? "text-white dark:text-[#100F0E]"
        : "text-white";

    const activeText = confirmed
      ? resolvedDoneLabel
      : holding
        ? resolvedHoldingLabel
        : label;

    return (
      <button
        ref={ref}
        type="button"
        data-slot="hold-to-confirm-button"
        data-holding={holding || undefined}
        data-confirmed={confirmed || undefined}
        aria-label={activeText}
        disabled={disabled || confirmed}
        onPointerDown={handlePointerDown}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "relative inline-flex h-10 touch-none items-center justify-center overflow-hidden rounded-full border px-5 font-sans text-sm font-semibold outline-none select-none",
          "transition-[transform,border-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
          "focus-visible:ring-2",
          palette.idle,
          palette.ring,
          holding && "scale-[0.985]",
          disabled
            ? "cursor-not-allowed opacity-50"
            : !confirmed && "cursor-pointer",
          className,
        )}
        {...props}
      >
        {/* Linear hold progress bar / snappy 180ms cubic-bezier release */}
        <span
          aria-hidden
          style={{
            transform: holding || confirmed ? "scaleX(1)" : "scaleX(0)",
            transitionProperty: "transform",
            transitionDuration:
              holding || confirmed ? `${durationMs}ms` : "180ms",
            transitionTimingFunction: holding
              ? "linear"
              : "cubic-bezier(0.23, 1, 0.32, 1)",
          }}
          className={cn(
            "pointer-events-none absolute inset-0 origin-left motion-reduce:transition-none",
            palette.fill,
          )}
        />

        {/* Foreground label */}
        <span
          className={cn(
            "relative z-10 inline-flex items-center gap-2 transition-colors duration-150 motion-reduce:transition-none",
            (holding || confirmed) && fillTextClass,
          )}
        >
          {confirmed ? (
            <Check size={15} strokeWidth={2.5} aria-hidden />
          ) : (
            (icon ?? <AlertTriangle size={15} strokeWidth={2} aria-hidden />)
          )}
          <span>{activeText}</span>
        </span>

        <span className="sr-only" aria-live="polite">
          {confirmed ? resolvedDoneLabel : ""}
        </span>
      </button>
    );
  },
);

HoldToConfirmButton.displayName = "HoldToConfirmButton";
