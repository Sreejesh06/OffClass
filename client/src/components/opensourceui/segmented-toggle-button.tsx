import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";

export type SegmentedOptionItem = Readonly<{
  value: string;
  label: string;
  count?: number;
  accentColor?: string;
  icon?: ReactNode;
  disabled?: boolean;
}>;

export type SegmentedOption = string | SegmentedOptionItem;

export type SegmentedToggleButtonProps = Readonly<
  {
    options?: readonly SegmentedOption[];
    value?: string;
    defaultValue?: string;
    defaultIndex?: number;
    onValueChange?: (value: string, index: number) => void;
    onChange?: (index: number, value: string) => void;
    size?: "sm" | "md";
    fullWidth?: boolean;
  } & Omit<ComponentPropsWithoutRef<"div">, "onChange">
>;

function normalizeOption(opt: SegmentedOption): SegmentedOptionItem {
  return typeof opt === "string" ? { value: opt, label: opt } : opt;
}

const SEGMENT_EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

const LABEL_MOTION =
  "transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

export const SegmentedToggleButton = forwardRef<
  HTMLDivElement,
  SegmentedToggleButtonProps
>(
  (
    {
      className,
      options = ["Overall", "Red", "Blue", "Green", "Purple"],
      value: controlledValue,
      defaultValue,
      defaultIndex = 0,
      onValueChange,
      onChange,
      size = "md",
      fullWidth = false,
      ...props
    },
    ref,
  ) => {
    const prefersReducedMotion = Boolean(useReducedMotion());
    const rawId = useId();
    const indicatorLayoutId = `segmented-pill-${rawId}`;
    const items = options.map(normalizeOption);
    const count = Math.max(items.length, 1);
    const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const initialIndex = (() => {
      if (defaultValue !== undefined) {
        const idx = items.findIndex((item) => item.value === defaultValue);
        if (idx >= 0) return idx;
      }
      return defaultIndex;
    })();

    const [internalIndex, setInternalIndex] = useState(initialIndex);

    const resolvedIndex = (() => {
      if (controlledValue !== undefined) {
        const idx = items.findIndex((item) => item.value === controlledValue);
        return idx >= 0 ? idx : 0;
      }
      return internalIndex;
    })();

    const safeActive = Math.min(Math.max(resolvedIndex, 0), count - 1);

    const select = (index: number) => {
      const target = items[index];
      if (!target || target.disabled) return;
      if (controlledValue === undefined) {
        setInternalIndex(index);
      }
      onValueChange?.(target.value, index);
      onChange?.(index, target.value);
    };

    const handleKeyDown = (
      event: KeyboardEvent<HTMLButtonElement>,
      index: number,
    ) => {
      if (
        event.key !== "ArrowRight" &&
        event.key !== "ArrowLeft" &&
        event.key !== "Home" &&
        event.key !== "End"
      ) {
        return;
      }
      event.preventDefault();
      let next = index;
      if (event.key === "Home") {
        next = items.findIndex((i) => !i.disabled);
      } else if (event.key === "End") {
        for (let i = items.length - 1; i >= 0; i -= 1) {
          if (!items[i]?.disabled) {
            next = i;
            break;
          }
        }
      } else {
        const dir = event.key === "ArrowRight" ? 1 : -1;
        for (let step = 1; step <= items.length; step += 1) {
          const candidate = (index + dir * step + items.length) % items.length;
          if (!items[candidate]?.disabled) {
            next = candidate;
            break;
          }
        }
      }
      if (next >= 0 && next !== index) {
        select(next);
        tabRefs.current[next]?.focus();
      }
    };

    return (
      <div
        className={cn(
          "max-w-full shrink-0",
          fullWidth && "w-full",
        )}
      >
        <div
          ref={ref}
          role="tablist"
          data-slot="segmented-toggle-button"
          className={cn(
            "relative flex-wrap sm:flex-nowrap items-center gap-1 rounded-2xl sm:rounded-full border border-border bg-secondary p-1 font-sans select-none",
            fullWidth ? "flex w-full" : "inline-flex max-w-full",
            size === "sm" ? "text-xs" : "text-xs sm:text-sm",
            className,
          )}
          {...props}
        >
          {items.map((item, index) => {
            const isActive = safeActive === index;
            const pillBorderStyle = item.accentColor
              ? {
                  borderColor: `color-mix(in srgb, ${item.accentColor} 35%, transparent)`,
                }
              : undefined;

            return (
              <button
                key={item.value}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={item.disabled}
                tabIndex={isActive ? 0 : -1}
                onClick={() => select(index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                className={cn(
                  "relative z-10 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap outline-none",
                  fullWidth && "flex-1",
                  "focus-visible:ring-2 focus-visible:ring-[#FF5400]/45",
                  size === "sm" ? "px-3 py-1.5" : "px-3.5 py-1.5 sm:px-4 sm:py-2",
                  item.disabled
                    ? "cursor-not-allowed opacity-45"
                    : "cursor-pointer",
                  LABEL_MOTION,
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isActive ? (
                  prefersReducedMotion ? (
                    <span
                      aria-hidden
                      style={pillBorderStyle}
                      className="pointer-events-none absolute inset-0 -z-10 rounded-full border border-border/80 bg-card shadow-[0_1px_3px_rgba(13,13,13,0.10),0_1px_1px_rgba(13,13,13,0.06)]"
                    />
                  ) : (
                    <motion.span
                      aria-hidden
                      layoutId={indicatorLayoutId}
                      transition={{
                        type: "tween",
                        duration: 0.2,
                        ease: SEGMENT_EASE,
                      }}
                      style={pillBorderStyle}
                      className="pointer-events-none absolute inset-0 -z-10 rounded-full border border-border/80 bg-card shadow-[0_1px_3px_rgba(13,13,13,0.10),0_1px_1px_rgba(13,13,13,0.06)]"
                    />
                  )
                ) : null}

                {item.accentColor ? (
                  <span
                    aria-hidden
                    style={{ backgroundColor: item.accentColor }}
                    className={cn(
                      "size-2 shrink-0 rounded-full transition-opacity duration-150 motion-reduce:transition-none",
                      isActive ? "opacity-100" : "opacity-65",
                    )}
                  />
                ) : null}
                {item.icon ? (
                  <span className="shrink-0" aria-hidden>
                    {item.icon}
                  </span>
                ) : null}
                <span>{item.label}</span>
                {item.count !== undefined ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold tabular-nums",
                      isActive
                        ? "bg-[#FF5400]/12 text-[#FF5400]"
                        : "bg-background/70 text-muted-foreground",
                    )}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  },
);

SegmentedToggleButton.displayName = "SegmentedToggleButton";
