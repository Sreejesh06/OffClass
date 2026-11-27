import type React from "react";
import { useEffect, useRef, type MutableRefObject } from "react";
import {
  createSwapy,
  type BeforeSwapHandler,
  type Config,
  type SwapEndEventHandler,
  type SwapEventHandler,
  type SwapStartEventHandler,
  type Swapy,
} from "swapy";

export function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

export type SwapyLayoutProps = {
  id: string;
  enable?: boolean;
  swapyRef?: MutableRefObject<Swapy | null>;
  onBeforeSwap?: BeforeSwapHandler;
  onSwapStart?: SwapStartEventHandler;
  onSwap?: SwapEventHandler;
  onSwapEnd?: SwapEndEventHandler;
  config?: Partial<Config>;
  className?: string;
  children: React.ReactNode;
};

function setGlobalSwapyDragging(active: boolean) {
  if (typeof document === "undefined") return;
  if (active) {
    document.documentElement.dataset.swapyDragging = "true";
  } else {
    delete document.documentElement.dataset.swapyDragging;
  }
}

export const SwapyLayout = ({
  id,
  enable = true,
  swapyRef: externalSwapyRef,
  onBeforeSwap,
  onSwapStart,
  onSwap,
  onSwapEnd,
  config = {},
  className,
  children,
}: SwapyLayoutProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalSwapyRef = useRef<Swapy | null>(null);

  // Store callbacks & initial config in refs so React re-renders NEVER destroy/re-create Swapy mid-drag
  const initialConfigRef = useRef<Partial<Config>>(config);
  const externalSwapyRefHolder = useRef<MutableRefObject<Swapy | null> | undefined>(
    externalSwapyRef,
  );
  const onBeforeSwapRef = useRef<BeforeSwapHandler | undefined>(onBeforeSwap);
  const onSwapStartRef = useRef<SwapStartEventHandler | undefined>(onSwapStart);
  const onSwapRef = useRef<SwapEventHandler | undefined>(onSwap);
  const onSwapEndRef = useRef<SwapEndEventHandler | undefined>(onSwapEnd);

  useEffect(() => {
    externalSwapyRefHolder.current = externalSwapyRef;
    onBeforeSwapRef.current = onBeforeSwap;
    onSwapStartRef.current = onSwapStart;
    onSwapRef.current = onSwap;
    onSwapEndRef.current = onSwapEnd;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const instance = createSwapy(container, initialConfigRef.current);
    internalSwapyRef.current = instance;
    if (externalSwapyRefHolder.current) {
      externalSwapyRefHolder.current.current = instance;
    }

    instance.onBeforeSwap((event) =>
      onBeforeSwapRef.current ? onBeforeSwapRef.current(event) : true,
    );

    instance.onSwapStart((event) => {
      setGlobalSwapyDragging(true);
      onSwapStartRef.current?.(event);
    });

    instance.onSwap((event) => {
      onSwapRef.current?.(event);
    });

    instance.onSwapEnd((event) => {
      setGlobalSwapyDragging(false);
      onSwapEndRef.current?.(event);
    });

    const clearOnCancel = () => {
      setGlobalSwapyDragging(false);
    };
    window.addEventListener("pointercancel", clearOnCancel);
    window.addEventListener("blur", clearOnCancel);

    return () => {
      window.removeEventListener("pointercancel", clearOnCancel);
      window.removeEventListener("blur", clearOnCancel);
      setGlobalSwapyDragging(false);
      instance.destroy();
      internalSwapyRef.current = null;
      if (externalSwapyRefHolder.current) {
        externalSwapyRefHolder.current.current = null;
      }
    };
  }, []);

  useEffect(() => {
    internalSwapyRef.current?.enable(enable);
  }, [enable]);

  return (
    <div id={id} ref={containerRef} className={className}>
      {children}
    </div>
  );
};

export const DragHandle = ({ className }: { className?: string }) => {
  return (
    <div
      data-swapy-handle
      className={cn(
        "absolute top-2 left-2 cursor-grab rounded-md text-muted-foreground active:cursor-grabbing dark:border-gray-700 dark:bg-gray-800",
        className,
      )}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-grip-vertical opacity-80"
      >
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    </div>
  );
};

export const SwapySlot = ({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <div
      className={cn(
        "rounded-3xl transition-[background-color,box-shadow] duration-150 data-[swapy-highlighted]:bg-[#FF5400]/[0.06] data-[swapy-highlighted]:ring-1 data-[swapy-highlighted]:ring-[#FF5400]/35",
        className,
      )}
      data-swapy-slot={id}
    >
      {children}
    </div>
  );
};

const dragOpacityClassMap: Record<number, string> = {
  10: "data-[swapy-dragging]:opacity-10",
  20: "data-[swapy-dragging]:opacity-20",
  30: "data-[swapy-dragging]:opacity-30",
  40: "data-[swapy-dragging]:opacity-40",
  50: "data-[swapy-dragging]:opacity-50",
  60: "data-[swapy-dragging]:opacity-60",
  70: "data-[swapy-dragging]:opacity-70",
  80: "data-[swapy-dragging]:opacity-80",
  90: "data-[swapy-dragging]:opacity-90",
  100: "data-[swapy-dragging]:opacity-100",
};

export const SwapyItem = ({
  id,
  className,
  children,
  dragItemOpacity = 100,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
  dragItemOpacity?: number;
}) => {
  const opacityClass =
    dragOpacityClassMap[dragItemOpacity] ?? "data-[swapy-dragging]:opacity-100";
  return (
    <div
      className={cn(
        "group/swapy-item select-none data-[swapy-dragging]:z-30",
        opacityClass,
        className,
      )}
      data-swapy-item={id}
    >
      {children}
    </div>
  );
};
