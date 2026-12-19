import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Command, Search, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type SpotlightSuggestion = Readonly<{
  id: string;
  label: string;
  sublabel?: string;
  hint?: string;
  icon?: ReactNode;
}>;

export type SpotlightBarProps = Readonly<
  {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    placeholder?: string;
    suggestions?: readonly SpotlightSuggestion[];
    showShortcut?: boolean;
    shortcutKey?: string;
    clearable?: boolean;
    clearOnSubmit?: boolean;
    leadingIcon?: ReactNode;
    trailingSlot?: ReactNode;
    inputClassName?: string;
    inputId?: string;
    onSubmit?: (value: string) => void;
    onSelectSuggestion?: (id: string, suggestion: SpotlightSuggestion) => void;
  } & Omit<ComponentPropsWithoutRef<"form">, "onSubmit">
>;

export const SpotlightBar = forwardRef<HTMLFormElement, SpotlightBarProps>(
  (
    {
      className,
      value: controlledValue,
      defaultValue = "",
      onValueChange,
      placeholder = "Search profiles, credentials, opportunities…",
      suggestions = [],
      showShortcut = false,
      shortcutKey = "K",
      clearable = true,
      clearOnSubmit,
      leadingIcon,
      trailingSlot,
      inputClassName,
      inputId: providedInputId,
      onSubmit,
      onSelectSuggestion,
      ...props
    },
    ref,
  ) => {
    const generatedInputId = useId();
    const inputId = providedInputId ?? generatedInputId;
    const listboxId = useId();
    const inputRef = useRef<HTMLInputElement | null>(null);
    const containerRef = useRef<HTMLFormElement | null>(null);

    const isControlled = controlledValue !== undefined;
    const [internalValue, setInternalValue] = useState(defaultValue);
    const currentValue = isControlled ? controlledValue : internalValue;

    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const setValue = (next: string) => {
      if (!isControlled) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    };

    const query = currentValue.trim().toLowerCase();
    const filtered = suggestions.filter((item) => {
      if (!query) return true;
      return (
        item.label.toLowerCase().includes(query) ||
        (item.sublabel?.toLowerCase().includes(query) ?? false)
      );
    });

    const hasListbox = suggestions.length > 0 && filtered.length > 0;
    const isExpanded = open && hasListbox;

    useEffect(() => {
      if (!showShortcut) return;
      const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key.toLowerCase() === shortcutKey.toLowerCase()
        ) {
          event.preventDefault();
          inputRef.current?.focus();
          setOpen(true);
        }
      };
      window.addEventListener("keydown", handleGlobalKeyDown);
      return () => window.removeEventListener("keydown", handleGlobalKeyDown);
    }, [showShortcut, shortcutKey]);

    useEffect(() => {
      if (!open) return;
      const handleOutsidePointer = (event: PointerEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(event.target as Node)
        ) {
          setOpen(false);
        }
      };
      document.addEventListener("pointerdown", handleOutsidePointer);
      return () =>
        document.removeEventListener("pointerdown", handleOutsidePointer);
    }, [open]);

    const shouldClearAfterSubmit = clearOnSubmit ?? (!isControlled && suggestions.length > 0);

    const run = (event?: FormEvent) => {
      event?.preventDefault();
      if (isExpanded && filtered[activeIndex]) {
        const target = filtered[activeIndex];
        onSelectSuggestion?.(target.id, target);
        if (shouldClearAfterSubmit) {
          setValue("");
        }
        setOpen(false);
        return;
      }
      const trimmed = currentValue.trim();
      if (trimmed || onSubmit) {
        onSubmit?.(trimmed);
        if (shouldClearAfterSubmit) {
          setValue("");
        }
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      if (
        !open &&
        suggestions.length > 0 &&
        (event.key === "ArrowDown" || event.key === "ArrowUp")
      ) {
        setOpen(true);
        return;
      }
      if (event.key === "ArrowDown" && hasListbox) {
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % filtered.length);
      } else if (event.key === "ArrowUp" && hasListbox) {
        event.preventDefault();
        setActiveIndex(
          (index) => (index - 1 + filtered.length) % filtered.length,
        );
      } else if (event.key === "Escape") {
        if (open && suggestions.length > 0) {
          setOpen(false);
        } else if (currentValue) {
          setValue("");
        }
      }
    };

    return (
      <form
        ref={(node) => {
          containerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        data-slot="spotlight-bar"
        onSubmit={run}
        className={cn("relative w-full font-sans", className)}
        {...props}
      >
        <div
          className={cn(
            "flex items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-0.5 text-card-foreground",
            "shadow-[0_1px_2px_rgba(13,13,13,0.04)]",
            "transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            "focus-within:border-[#FF5400] focus-within:ring-2 focus-within:ring-[#FF5400]/20",
          )}
        >
          <label htmlFor={inputId} className="sr-only">
            {placeholder}
          </label>
          <span className="ml-0.5 shrink-0 text-muted-foreground" aria-hidden>
            {leadingIcon ?? <Search size={16} strokeWidth={2} />}
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role={suggestions.length > 0 ? "combobox" : undefined}
            aria-expanded={suggestions.length > 0 ? isExpanded : undefined}
            aria-controls={suggestions.length > 0 ? listboxId : undefined}
            aria-autocomplete={suggestions.length > 0 ? "list" : undefined}
            value={currentValue}
            onChange={(event) => {
              setValue(event.target.value);
              if (suggestions.length > 0) {
                setOpen(true);
                setActiveIndex(0);
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0) setOpen(true);
            }}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className={cn(
              "h-10 min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground",
              inputClassName,
            )}
          />
          {clearable && currentValue.length > 0 ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setValue("");
                inputRef.current?.focus();
              }}
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-secondary hover:text-foreground active:scale-[0.95] motion-reduce:transition-none"
            >
              <X size={14} strokeWidth={2} aria-hidden />
            </button>
          ) : null}
          {trailingSlot}
          {showShortcut ? (
            <kbd className="hidden items-center gap-0.5 rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline-flex">
              <Command size={10} aria-hidden />
              {shortcutKey}
            </kbd>
          ) : null}
        </div>

        {suggestions.length > 0 ? (
          <ul
            id={listboxId}
            role="listbox"
            className={cn(
              "absolute top-[calc(100%+0.5rem)] left-0 z-30 w-full origin-top overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-xl shadow-black/10",
              "transition-[opacity,transform] duration-160 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              isExpanded
                ? "pointer-events-auto scale-100 opacity-100"
                : "pointer-events-none scale-[0.96] opacity-0",
            )}
          >
            {filtered.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onSelectSuggestion?.(item.id, item);
                      if (shouldClearAfterSubmit) {
                        setValue("");
                      }
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-100",
                      isActive
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden
                        className={cn(
                          "shrink-0",
                          isActive ? "text-[#FF5400]" : "text-muted-foreground",
                        )}
                      >
                        {item.icon ?? <Sparkles size={14} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {item.label}
                        </span>
                        {item.sublabel ? (
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.sublabel}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    {item.hint ? (
                      <kbd className="shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                        {item.hint}
                      </kbd>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </form>
    );
  },
);

SpotlightBar.displayName = "SpotlightBar";
