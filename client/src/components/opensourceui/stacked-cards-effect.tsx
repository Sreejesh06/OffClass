import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

export type StackedCardItem = Readonly<{
  id: string;
  badge?: string;
  title: string;
  subtitle?: string;
  description?: string;
  meta?: string;
  accentColor?: string;
  tags?: readonly string[];
  avatarText?: string;
  headerVisual?: ReactNode;
}>;

export type StackedCardsEffectProps = Readonly<
  {
    cards?: readonly StackedCardItem[];
    featuredCard?: StackedCardItem;
    children?: ReactNode;
  } & ComponentPropsWithoutRef<"div">
>;

const DEFAULT_FEATURED: StackedCardItem = {
  id: "cryptid-specimen",
  badge: "VERIFIED DOSSIER",
  title: "Red House • Offensive Security",
  subtitle: "Polygon Amoy Anchored",
  description:
    "Live GitHub, HackTheBox, and CTF proof-of-work compiled into a verifiable student credential.",
  meta: "1,420 PTS",
  accentColor: "#FF5400",
  tags: ["HTB Pro", "CTF #1", "SHA-256"],
  avatarText: "CR",
};

const DECK_TRANSITION =
  "transition-[transform,opacity] duration-240 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

export const StackedCardsEffect = forwardRef<
  HTMLDivElement,
  StackedCardsEffectProps
>(({ className, cards, featuredCard, children, ...props }, ref) => {
  const primary = featuredCard ?? cards?.[0] ?? DEFAULT_FEATURED;
  const backOne = cards?.[1];
  const backTwo = cards?.[2];

  return (
    <div
      ref={ref}
      data-slot="stacked-cards-effect"
      className={cn("group relative w-full max-w-xs pt-5 pb-2 font-sans", className)}
      {...props}
    >
      {/* Back layer 2 */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-5 top-0 bottom-4 -rotate-[4.5deg] rounded-3xl border border-border bg-secondary/85 opacity-80",
          "[@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-x-3 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-1 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-rotate-[7.5deg] [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-95",
          DECK_TRANSITION,
        )}
      >
        {backTwo ? (
          <div className="flex items-center justify-between px-4 pt-2.5 text-[10px] font-mono text-muted-foreground">
            <span className="truncate">{backTwo.title}</span>
            {backTwo.meta ? <span className="tabular-nums">{backTwo.meta}</span> : null}
          </div>
        ) : null}
      </div>

      {/* Back layer 1 */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-2.5 top-2.5 bottom-2 rotate-[3deg] rounded-3xl border border-border bg-card/90 opacity-90 shadow-sm",
          "[@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-3 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:rotate-[5.5deg] [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100",
          DECK_TRANSITION,
        )}
      >
        {backOne ? (
          <div className="flex items-center justify-between px-4 pt-2.5 text-[10px] font-mono text-muted-foreground">
            <span className="truncate">{backOne.title}</span>
            {backOne.meta ? <span className="tabular-nums">{backOne.meta}</span> : null}
          </div>
        ) : null}
      </div>

      {/* Front active card */}
      <div
        className={cn(
          "relative z-10 overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-[0_12px_32px_-12px_rgba(13,13,13,0.16)]",
          "[@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-1.5",
          DECK_TRANSITION,
        )}
      >
        {children ?? (
          <>
            {primary.headerVisual ? (
              <div className="border-b border-border bg-secondary/50">
                {primary.headerVisual}
              </div>
            ) : (
              <div className="flex items-center justify-between border-b border-border bg-secondary/45 px-5 py-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  <span
                    aria-hidden
                    style={{
                      backgroundColor: primary.accentColor ?? "#FF5400",
                    }}
                    className="size-2 rounded-full"
                  />
                  {primary.badge ?? "SPECIMEN"}
                </span>
                {primary.meta ? (
                  <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                    {primary.meta}
                  </span>
                ) : null}
              </div>
            )}

            <div className="p-5">
              <div className="mb-3 flex items-center gap-3">
                <div
                  style={{
                    backgroundColor: primary.accentColor ?? "#FF5400",
                  }}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white"
                >
                  {primary.avatarText ??
                    primary.title.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {primary.title}
                  </p>
                  {primary.subtitle ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {primary.subtitle}
                    </p>
                  ) : null}
                </div>
              </div>

              {primary.description ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {primary.description}
                </p>
              ) : null}

              {primary.tags && primary.tags.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {primary.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-medium text-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

StackedCardsEffect.displayName = "StackedCardsEffect";
