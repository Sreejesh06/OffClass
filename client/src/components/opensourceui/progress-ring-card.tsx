import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

export type ProgressStage = Readonly<{
  label: string;
  value: number;
  displayValue?: string;
  color?: string;
}>;

export type ProgressRingCardProps = Readonly<
  {
    title?: string;
    subtitle?: string;
    progress?: number;
    valueText?: string;
    progressLabel?: string;
    showPercentage?: boolean;
    ringStartColor?: string;
    ringEndColor?: string;
    stages?: readonly ProgressStage[];
    animateOnMount?: boolean;
    compact?: boolean;
    footerSlot?: ReactNode;
    onStageClick?: (stage: ProgressStage, index: number) => void;
  } & ComponentPropsWithoutRef<"div">
>;

const RADIUS = 40;
const STROKE_WIDTH = 6.5;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const ProgressRingCard = forwardRef<
  HTMLDivElement,
  ProgressRingCardProps
>(
  (
    {
      className,
      title = "Readiness Progress",
      subtitle,
      progress = 75,
      valueText,
      progressLabel = "Complete",
      showPercentage = true,
      ringStartColor = "#FF5400",
      ringEndColor = "#FF7A33",
      stages = [],
      animateOnMount = true,
      compact = false,
      footerSlot,
      onStageClick,
      ...props
    },
    ref,
  ) => {
    const gradientId = useId();
    const normalizedProgress = useMemo(
      () => Math.min(100, Math.max(0, Math.round(progress))),
      [progress],
    );

    const shouldAnimate = animateOnMount && !prefersReducedMotion();
    const [animatedProgress, setAnimatedProgress] = useState(0);
    const displayProgress = shouldAnimate
      ? animatedProgress
      : normalizedProgress;
    const [activeStage, setActiveStage] = useState<number | null>(null);

    const normalizedStages = useMemo(
      () =>
        stages.map((stage) => ({
          ...stage,
          value: Math.min(100, Math.max(0, Math.round(stage.value))),
        })),
      [stages],
    );

    const circumference = useMemo(() => 2 * Math.PI * RADIUS, []);
    const offset = useMemo(
      () => circumference - (displayProgress / 100) * circumference,
      [circumference, displayProgress],
    );

    useEffect(() => {
      if (!shouldAnimate) return;

      const start = performance.now();
      const duration = 240;
      let raf = 0;

      const frame = (time: number) => {
        const t = Math.min(1, (time - start) / duration);
        // cubic-bezier(0.23, 1, 0.32, 1)-matched quintic ease-out
        const eased = 1 - (1 - t) ** 4;
        setAnimatedProgress(Math.round(normalizedProgress * eased));
        if (t < 1) {
          raf = requestAnimationFrame(frame);
        }
      };

      raf = requestAnimationFrame(frame);
      return () => cancelAnimationFrame(raf);
    }, [shouldAnimate, normalizedProgress]);

    const handleStageClick = (stage: ProgressStage, index: number) => {
      if (!onStageClick) return;
      setActiveStage(index);
      onStageClick(stage, index);
    };

    const ringElement = (
      <div
        data-slot="progress-ring-card-ring"
        className={cn(
          "relative shrink-0",
          compact ? "size-20" : "mx-auto mb-4 size-28",
        )}
      >
        <svg
          role="img"
          aria-label={`${valueText ?? `${displayProgress}%`} ${progressLabel}`}
          viewBox="0 0 100 100"
          className="size-full -rotate-90"
        >
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            className="stroke-secondary"
            strokeWidth={STROKE_WIDTH}
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-240 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          />
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={ringStartColor} />
              <stop offset="100%" stopColor={ringEndColor} />
            </linearGradient>
          </defs>
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {valueText ? (
            <span
              className={cn(
                "font-mono font-bold tracking-tight text-foreground tabular-nums",
                compact ? "text-sm" : "text-lg",
              )}
            >
              {valueText}
            </span>
          ) : showPercentage ? (
            <span
              className={cn(
                "font-mono font-bold tracking-tight text-foreground tabular-nums",
                compact ? "text-base" : "text-2xl",
              )}
            >
              {displayProgress}%
            </span>
          ) : null}
          {progressLabel ? (
            <span className="font-mono text-[9px] tracking-wider text-muted-foreground uppercase">
              {progressLabel}
            </span>
          ) : null}
        </div>
      </div>
    );

    return (
      <div
        ref={ref}
        data-slot="progress-ring-card"
        className={cn(
          "w-full rounded-2xl border border-border bg-card p-5 font-sans text-card-foreground shadow-[0_1px_3px_rgba(13,13,13,0.04)]",
          className,
        )}
        {...props}
      >
        {(title || subtitle) && !compact ? (
          <div className="mb-4">
            {title ? (
              <p
                data-slot="progress-ring-card-title"
                className="font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase"
              >
                {title}
              </p>
            ) : null}
            {subtitle ? (
              <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        ) : null}

        <div
          className={cn(
            compact && "flex items-center gap-4",
          )}
        >
          {ringElement}

          <div className="min-w-0 flex-1">
            {compact && (title || subtitle) ? (
              <div className="mb-2.5">
                {title ? (
                  <p
                    data-slot="progress-ring-card-title"
                    className="font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase"
                  >
                    {title}
                  </p>
                ) : null}
                {subtitle ? (
                  <p className="mt-0.5 text-sm font-medium text-foreground">
                    {subtitle}
                  </p>
                ) : null}
              </div>
            ) : null}

            {normalizedStages.length > 0 ? (
              <div
                data-slot="progress-ring-card-breakdown"
                className="space-y-2"
              >
                {normalizedStages.map((stage, index) => {
                  const InteractiveTag = onStageClick ? "button" : "div";
                  return (
                    <InteractiveTag
                      key={stage.label}
                      type={onStageClick ? "button" : undefined}
                      onClick={
                        onStageClick
                          ? () => handleStageClick(stage, index)
                          : undefined
                      }
                      data-slot="progress-ring-card-stage"
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg py-0.5 text-left",
                        onStageClick &&
                          "cursor-pointer px-1.5 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-secondary motion-reduce:transition-none",
                        activeStage === index && "bg-secondary",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">
                        {stage.label}
                      </span>
                      <div className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-secondary sm:w-28">
                        <div
                          className={cn(
                            "h-full w-full origin-left rounded-full transition-transform duration-240 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                            stage.color ?? "bg-[#FF5400]",
                          )}
                          style={{
                            transform: `scaleX(${stage.value / 100})`,
                          }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-[11px] font-medium text-foreground tabular-nums">
                        {stage.displayValue ?? `${stage.value}%`}
                      </span>
                    </InteractiveTag>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {footerSlot ? (
          <div className="mt-4 border-t border-border pt-3">{footerSlot}</div>
        ) : null}
      </div>
    );
  },
);

ProgressRingCard.displayName = "ProgressRingCard";
