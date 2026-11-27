import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Download, QrCode, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";
import { CopyButton } from "./copy-button";

export type ThermalReceiptItem = Readonly<{
  name: string;
  price: string;
}>;

export type ThermalReceiptRow = Readonly<{
  label: string;
  value: string;
  tone?: "default" | "accent" | "ok" | "muted";
}>;

export type ThermalReceiptProps = Readonly<
  {
    title?: string;
    storeName?: string;
    subtitle?: string;
    storeAddress?: string;
    receiptId?: string;
    orderId?: string;
    timestamp?: string;
    date?: string;
    badgeText?: string;
    highlightLabel?: string;
    highlightValue?: string;
    rows?: readonly ThermalReceiptRow[];
    items?: readonly ThermalReceiptItem[];
    summaryRows?: readonly ThermalReceiptRow[];
    subtotal?: string;
    tax?: string;
    total?: string;
    footer?: string;
    copyValue?: string;
    copyLabel?: string;
    downloadFileName?: string;
    showActions?: boolean;
    showQr?: boolean;
    extraActions?: ReactNode;
    onCopy?: (value: string) => void;
    onDownload?: (content: string) => void;
  } & Omit<ComponentPropsWithoutRef<"div">, "onCopy">
>;

function PerforatedEdge({ flip = false }: Readonly<{ flip?: boolean }>) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 320 10"
      preserveAspectRatio="none"
      className={cn(
        "block h-2.5 w-full text-[#FAF7F2] dark:text-[#1C1917]",
        flip && "rotate-180",
      )}
    >
      <path
        d="M0,10 L0,4 L8,0 L16,8 L24,0 L32,8 L40,0 L48,8 L56,0 L64,8 L72,0 L80,8 L88,0 L96,8 L104,0 L112,8 L120,0 L128,8 L136,0 L144,8 L152,0 L160,8 L168,0 L176,8 L184,0 L192,8 L200,0 L208,8 L216,0 L224,8 L232,0 L240,8 L248,0 L256,8 L264,0 L272,8 L280,0 L288,8 L296,0 L304,8 L312,0 L320,4 L320,10 Z"
        fill="currentColor"
      />
    </svg>
  );
}

const ROW_TONE_CLASSES: Record<NonNullable<ThermalReceiptRow["tone"]>, string> =
  {
    default: "text-[#1A1817] dark:text-[#F4EFEA]",
    accent: "text-[#FF5400] font-semibold",
    ok: "text-emerald-700 dark:text-emerald-400 font-semibold",
    muted: "text-[#6E6660] dark:text-[#A39B94]",
  };

export const ThermalReceipt = forwardRef<HTMLDivElement, ThermalReceiptProps>(
  (
    {
      className,
      title,
      storeName,
      subtitle,
      storeAddress,
      receiptId,
      orderId,
      timestamp,
      date,
      badgeText,
      highlightLabel,
      highlightValue,
      rows,
      items,
      summaryRows,
      subtotal,
      tax,
      total,
      footer = "CRYPTID • VERIFIABLE RECORD • ZERO PII LEAKAGE",
      copyValue,
      copyLabel = "Copy Key",
      downloadFileName,
      showActions,
      showQr = false,
      extraActions,
      onCopy,
      onDownload,
      ...props
    },
    ref,
  ) => {
    const resolvedTitle = title ?? storeName ?? "CRYPTID STUDIO RECEIPT";
    const resolvedSubtitle =
      subtitle ?? storeAddress ?? "SECE Cybersecurity Department";
    const resolvedId = receiptId ?? orderId;
    const resolvedTime = timestamp ?? date;

    const resolvedRows: readonly ThermalReceiptRow[] =
      rows ??
      (items
        ? items.map((item) => ({
            label: item.name,
            value: item.price,
            tone: "default" as const,
          }))
        : []);

    const resolvedSummary: readonly ThermalReceiptRow[] =
      summaryRows ??
      [
        ...(subtotal ? [{ label: "Subtotal", value: subtotal, tone: "muted" as const }] : []),
        ...(tax ? [{ label: "Fee", value: tax, tone: "muted" as const }] : []),
        ...(total ? [{ label: "TOTAL", value: total, tone: "accent" as const }] : []),
      ];

    const effectiveCopyValue = copyValue ?? highlightValue;
    const shouldShowActions =
      showActions ?? Boolean(effectiveCopyValue || downloadFileName);

    const buildPlainTextReceipt = () => {
      const lines: string[] = [
        "================================================",
        `  ${resolvedTitle}`,
        `  ${resolvedSubtitle}`,
      ];
      if (resolvedId || resolvedTime) {
        lines.push(
          `  ${[resolvedId, resolvedTime].filter(Boolean).join(" • ")}`,
        );
      }
      lines.push("================================================");
      if (badgeText) {
        lines.push(`STATUS: ${badgeText}`);
      }
      if (highlightValue) {
        lines.push("");
        lines.push(`${highlightLabel ?? "KEY"}:`);
        lines.push(highlightValue);
        lines.push("");
      }
      if (resolvedRows.length > 0) {
        lines.push("------------------------------------------------");
        for (const r of resolvedRows) {
          lines.push(`${r.label}: ${r.value}`);
        }
      }
      if (resolvedSummary.length > 0) {
        lines.push("------------------------------------------------");
        for (const s of resolvedSummary) {
          lines.push(`${s.label}: ${s.value}`);
        }
      }
      if (footer) {
        lines.push("------------------------------------------------");
        lines.push(footer);
      }
      lines.push("================================================");
      return lines.join("\n");
    };

    const handleDownload = () => {
      const content = buildPlainTextReceipt();
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = downloadFileName ?? "cryptid-receipt.txt";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onDownload?.(content);
    };

    return (
      <div
        ref={ref}
        data-slot="thermal-receipt"
        className={cn(
          "w-full max-w-sm font-mono tabular-nums drop-shadow-[0_12px_24px_rgba(13,13,13,0.12)]",
          className,
        )}
        {...props}
      >
        <PerforatedEdge />

        <div className="border-x border-[#E5DEC9]/80 bg-[#FAF7F2] px-5 py-5 text-[#1A1817] dark:border-[#2E2926] dark:bg-[#1C1917] dark:text-[#F4EFEA]">
          <div data-slot="thermal-receipt-header" className="text-center">
            {badgeText ? (
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#FF5400]/12 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-[#FF5400] uppercase">
                <ShieldCheck size={11} aria-hidden />
                {badgeText}
              </span>
            ) : null}
            <p className="text-xs font-bold tracking-[0.18em] uppercase">
              {resolvedTitle}
            </p>
            {resolvedSubtitle ? (
              <p className="mt-1 text-[11px] leading-snug text-[#6E6660] dark:text-[#A39B94]">
                {resolvedSubtitle}
              </p>
            ) : null}
            {resolvedId || resolvedTime ? (
              <p className="mt-1.5 text-[10px] text-[#8C837C]">
                {[resolvedId, resolvedTime].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>

          {highlightValue ? (
            <div className="my-4 rounded-xl border border-dashed border-[#FF5400]/45 bg-[#FF5400]/6 p-3 text-center">
              {highlightLabel ? (
                <p className="text-[10px] font-semibold tracking-widest text-[#6E6660] uppercase dark:text-[#A39B94]">
                  {highlightLabel}
                </p>
              ) : null}
              <p className="mt-1 text-sm font-bold tracking-wider break-all text-[#1A1817] select-all dark:text-[#F4EFEA]">
                {highlightValue}
              </p>
            </div>
          ) : null}

          {resolvedRows.length > 0 ? (
            <>
              <div
                data-slot="thermal-receipt-divider"
                className="my-3.5 border-t border-dashed border-[#D6CFC2] dark:border-[#36302C]"
              />
              <div data-slot="thermal-receipt-items" className="space-y-2">
                {resolvedRows.map((row, idx) => (
                  <div
                    key={`${idx}-${row.label}`}
                    className="flex items-baseline justify-between gap-3 text-xs"
                  >
                    <span className="text-[#6E6660] dark:text-[#A39B94]">
                      {row.label}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 text-right break-all",
                        ROW_TONE_CLASSES[row.tone ?? "default"],
                      )}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {resolvedSummary.length > 0 ? (
            <>
              <div className="my-3.5 border-t border-dashed border-[#D6CFC2] dark:border-[#36302C]" />
              <div className="space-y-1.5 text-xs">
                {resolvedSummary.map((row, idx) => (
                  <div
                    key={`${idx}-${row.label}`}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="font-semibold text-[#6E6660] dark:text-[#A39B94]">
                      {row.label}
                    </span>
                    <span
                      className={cn(
                        "text-right",
                        ROW_TONE_CLASSES[row.tone ?? "default"],
                      )}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {shouldShowActions ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-dashed border-[#D6CFC2] pt-4 font-sans dark:border-[#36302C]">
              {effectiveCopyValue ? (
                <CopyButton
                  size="sm"
                  variant="ink"
                  value={effectiveCopyValue}
                  label={copyLabel}
                  copiedLabel="Copied"
                  onCopy={onCopy}
                />
              ) : null}
              {downloadFileName !== undefined || effectiveCopyValue ? (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#D6CFC2] bg-white px-3 text-xs font-medium text-[#1A1817] transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#FF5400] active:scale-[0.97] motion-reduce:transition-none dark:border-[#36302C] dark:bg-[#262220] dark:text-[#F4EFEA]"
                >
                  <Download size={13} strokeWidth={2} aria-hidden />
                  <span>Download .txt</span>
                </button>
              ) : null}
              {extraActions}
            </div>
          ) : null}

          {(showQr || footer) ? (
            <div className="mt-4 flex flex-col items-center gap-2 border-t border-dashed border-[#D6CFC2] pt-3.5 dark:border-[#36302C]">
              {showQr ? (
                <QrCode
                  size={34}
                  className="text-[#1A1817] opacity-80 dark:text-[#F4EFEA]"
                  aria-hidden
                />
              ) : null}
              {footer ? (
                <p className="text-center text-[10px] leading-snug tracking-wider text-[#8C837C] uppercase">
                  {footer}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <PerforatedEdge flip />
      </div>
    );
  },
);

ThermalReceipt.displayName = "ThermalReceipt";

export const ThermalReceiptCard = ThermalReceipt;
export type ThermalReceiptCardProps = ThermalReceiptProps;
