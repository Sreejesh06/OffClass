import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Terminal } from "lucide-react";

import { cn } from "@/lib/cn";

export type TerminalLogLineType =
  | "cmd"
  | "out"
  | "ok"
  | "err"
  | "warn"
  | "info"
  | "accent";

export type TerminalLogLine = Readonly<{
  id?: string;
  type: TerminalLogLineType;
  text: string;
  timestamp?: string;
  meta?: string;
}>;

export type TerminalLogCardProps = Readonly<
  {
    title?: string;
    prompt?: string;
    lines?: readonly TerminalLogLine[];
    status?: ReactNode;
    isRunning?: boolean;
    actionSlot?: ReactNode;
    footerSlot?: ReactNode;
  } & ComponentPropsWithoutRef<"div">
>;

const DEFAULT_LINES: readonly TerminalLogLine[] = [
  { type: "cmd", text: "cryptid notary verify --network polygon-amoy" },
  { type: "out", text: "Computing deterministic SHA-256 credential digest..." },
  { type: "ok", text: "✓ Match confirmed on Polygon Amoy (0 PII on-chain)" },
];

const LINE_COLORS: Record<TerminalLogLineType, string> = {
  cmd: "text-[#F4EFEA]",
  accent: "text-[#FF5400]",
  ok: "text-emerald-400",
  info: "text-sky-400",
  warn: "text-amber-400",
  err: "text-rose-400",
  out: "text-[#A39B94]",
};

export const TerminalLogCard = forwardRef<HTMLDivElement, TerminalLogCardProps>(
  (
    {
      className,
      title = "cryptid-notary — zsh",
      prompt = "$",
      lines = DEFAULT_LINES,
      status = "READY",
      isRunning = false,
      actionSlot,
      footerSlot,
      ...props
    },
    ref,
  ) => (
    <div
      ref={ref}
      data-slot="terminal-log-card"
      className={cn(
        "w-full overflow-hidden rounded-2xl border border-[#2A2624] bg-[#121110] font-mono text-xs text-[#F4EFEA] tabular-nums shadow-[0_14px_34px_-12px_rgba(10,10,10,0.45)]",
        className,
      )}
      {...props}
    >
      <div
        data-slot="terminal-log-card-header"
        className="flex items-center justify-between gap-3 border-b border-[#262220] bg-[#181615] px-4 py-2.5"
      >
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#FF5400]" />
            <span className="size-2.5 rounded-full bg-[#3A3431]" />
            <span className="size-2.5 rounded-full bg-[#3A3431]" />
          </div>
          <span className="ml-1 inline-flex items-center gap-1.5 truncate text-[11px] font-medium tracking-wide text-[#A39B94]">
            <Terminal size={12} className="shrink-0 text-[#FF5400]" aria-hidden />
            <span className="truncate">{title}</span>
          </span>
        </div>

        {actionSlot ? (
          <div className="flex shrink-0 items-center gap-2">{actionSlot}</div>
        ) : null}
      </div>

      <div
        data-slot="terminal-log-card-body"
        className="space-y-1.5 px-4 py-3.5 leading-relaxed"
      >
        {lines.map((line, index) => (
          <div
            key={line.id ?? `${index}-${line.type}-${line.text}`}
            data-slot="terminal-log-card-line"
            className={cn(
              "flex items-baseline justify-between gap-3 break-all",
              LINE_COLORS[line.type],
            )}
          >
            <p className="min-w-0 flex-1">
              {line.timestamp ? (
                <span className="mr-2 text-[10px] text-[#6E6660] select-none">
                  [{line.timestamp}]
                </span>
              ) : null}
              {line.type === "cmd" ? (
                <span className="mr-1.5 font-semibold text-[#FF5400] select-none">
                  {prompt}
                </span>
              ) : null}
              <span>{line.text}</span>
            </p>
            {line.meta ? (
              <span className="shrink-0 text-[10px] text-[#7D746D]">
                {line.meta}
              </span>
            ) : null}
          </div>
        ))}

        {isRunning ? (
          <p className="flex items-center gap-1.5 text-[#A39B94]" aria-hidden>
            <span className="text-[#FF5400]">{prompt}</span>
            <span className="inline-block h-3.5 w-1.5 animate-pulse bg-[#FF5400] motion-reduce:animate-none" />
          </p>
        ) : null}
      </div>

      {status || footerSlot ? (
        <div
          data-slot="terminal-log-card-footer"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262220] bg-[#151312] px-4 py-2 text-[10px] tracking-wider text-[#8C837C] uppercase"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                isRunning ? "bg-[#FF5400]" : "bg-emerald-400",
              )}
            />
            {status}
          </span>
          {footerSlot ? <div className="normal-case">{footerSlot}</div> : null}
        </div>
      ) : null}
    </div>
  ),
);

TerminalLogCard.displayName = "TerminalLogCard";
