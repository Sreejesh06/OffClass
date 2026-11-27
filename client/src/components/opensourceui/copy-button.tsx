import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
} from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/cn";

export type CopyButtonProps = Readonly<
  {
    value: string;
    label?: string;
    copiedLabel?: string;
    resetMs?: number;
    iconOnly?: boolean;
    size?: "sm" | "md";
    variant?: "default" | "ink" | "ghost";
    onCopy?: (value: string) => void;
  } & Omit<ComponentPropsWithoutRef<"button">, "value" | "onCopy">
>;

const ICON_LAYER =
  "absolute inset-0 grid place-items-center transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

const LABEL_LAYER =
  "col-start-1 row-start-1 text-left transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

export const CopyButton = forwardRef<HTMLButtonElement, CopyButtonProps>(
  (
    {
      className,
      value,
      label = "Copy",
      copiedLabel = "Copied",
      resetMs = 1600,
      iconOnly = false,
      size = "md",
      variant = "default",
      onCopy,
      onClick,
      ...props
    },
    ref,
  ) => {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      return () => {
        if (timerRef.current !== null) {
          globalThis.clearTimeout(timerRef.current);
        }
      };
    }, []);

    const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        // Fallback textarea copy if clipboard API is restricted
        try {
          const textarea = document.createElement("textarea");
          textarea.value = value;
          textarea.style.position = "fixed";
          textarea.style.opacity = "0";
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        } catch {
          // Ignore clipboard write failure in restricted contexts
        }
      }
      setCopied(true);
      onCopy?.(value);
      if (timerRef.current !== null) globalThis.clearTimeout(timerRef.current);
      timerRef.current = globalThis.setTimeout(() => setCopied(false), resetMs);
    };

    const variantClasses = {
      default:
        "border border-border bg-card text-foreground hover:bg-secondary shadow-[0_1px_2px_rgba(13,13,13,0.05)]",
      ink: "border border-transparent bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] hover:opacity-92",
      ghost:
        "border border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground",
    }[variant];

    return (
      <button
        ref={ref}
        type="button"
        data-slot="copy-button"
        data-copied={copied || undefined}
        aria-label={iconOnly ? (copied ? copiedLabel : label) : undefined}
        onClick={handleClick}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-sans font-medium outline-none select-none",
          "transition-[transform,background-color,color,border-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:transition-none",
          "focus-visible:ring-2 focus-visible:ring-[#FF5400]/40",
          size === "sm"
            ? iconOnly
              ? "size-8 text-xs"
              : "h-8 px-3 text-xs"
            : iconOnly
              ? "size-9 text-sm"
              : "h-9 px-3.5 text-sm",
          variantClasses,
          copied && variant !== "ink" && "border-emerald-500/35 text-emerald-600 dark:text-emerald-400",
          className,
        )}
        {...props}
      >
        <span className="relative size-4 shrink-0">
          <span
            aria-hidden
            className={cn(
              ICON_LAYER,
              copied ? "scale-75 opacity-0" : "scale-100 opacity-100",
            )}
          >
            <Copy size={size === "sm" ? 13 : 14} strokeWidth={2} />
          </span>
          <span
            aria-hidden
            className={cn(
              ICON_LAYER,
              copied
                ? "scale-100 opacity-100 text-emerald-500"
                : "scale-75 opacity-0",
            )}
          >
            <Check size={size === "sm" ? 14 : 15} strokeWidth={2.5} />
          </span>
        </span>

        {!iconOnly ? (
          <span className="grid">
            <span
              aria-hidden={copied}
              className={cn(LABEL_LAYER, copied ? "opacity-0" : "opacity-100")}
            >
              {label}
            </span>
            <span
              aria-hidden={!copied}
              className={cn(LABEL_LAYER, copied ? "opacity-100" : "opacity-0")}
            >
              {copiedLabel}
            </span>
          </span>
        ) : null}

        <span className="sr-only" aria-live="polite">
          {copied ? copiedLabel : ""}
        </span>
      </button>
    );
  },
);

CopyButton.displayName = "CopyButton";
