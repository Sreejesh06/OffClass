import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cn } from '@/lib/cn';
import { GraphPaperBackground } from '@/components/opensourceui';
import {
  Award01Icon,
  FireIcon,
  Layers01Icon,
  ShieldCheckIcon,
  TrophyIcon,
} from '@/components/icons/huge';
import { LineMaskReveal } from './LineMaskReveal';
import { usePrefersReducedMotion } from './useLandingLenis';

gsap.registerPlugin(ScrollTrigger);

interface CascadeCardSpec {
  readonly index: string;
  readonly tag: string;
  readonly title: string;
  readonly summary: string;
  readonly metric: string;
  readonly accentColor: string;
  readonly surfaceTint: string;
  readonly borderTint: string;
  /** Static diagonal stage anchor on lg+ (`top` & `left` are NEVER animated) */
  readonly stageTop: string;
  readonly stageLeft: string;
  readonly stageZClass: string;
  /** Scroll runway window (`0..1`) over which this card scrubs into place */
  readonly enterStart: number;
  readonly enterEnd: number;
}

const CASCADE_CARDS: readonly CascadeCardSpec[] = [
  {
    index: '01',
    tag: 'SYNC',
    title: '5-Platform Sync',
    summary:
      'Background workers sync contributions, HTB roots, and contest ratings nightly and on demand.',
    metric: 'POSTGRES 17 + REDIS',
    accentColor: '#FF5400',
    surfaceTint: 'color-mix(in srgb, #FF5400 10%, transparent)',
    borderTint: 'color-mix(in srgb, #FF5400 28%, transparent)',
    stageTop: '8.5%',
    stageLeft: '1.5%',
    stageZClass: 'lg:z-10',
    enterStart: 0.0,
    enterEnd: 0.2,
  },
  {
    index: '02',
    tag: 'CTF PROOF',
    title: 'Exploit Profiles',
    summary:
      'CTF podiums, machine roots, and CVE research route through faculty sign-off.',
    metric: 'AUDITED RUBRIC',
    accentColor: 'var(--house-red)',
    surfaceTint: 'color-mix(in srgb, var(--house-red) 11%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-red) 28%, transparent)',
    stageTop: '20%',
    stageLeft: '19.5%',
    stageZClass: 'lg:z-20',
    enterStart: 0.16,
    enterEnd: 0.37,
  },
  {
    index: '03',
    tag: 'SEMESTER CUP',
    title: '4-House Cup',
    summary:
      'Red, Blue, Green, and Purple compete on a roster-normalized slate every semester.',
    metric: 'SEMESTER RESET',
    accentColor: 'var(--house-blue)',
    surfaceTint: 'color-mix(in srgb, var(--house-blue) 11%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-blue) 28%, transparent)',
    stageTop: '31.5%',
    stageLeft: '37.5%',
    stageZClass: 'lg:z-30',
    enterStart: 0.33,
    enterEnd: 0.54,
  },
  {
    index: '04',
    tag: 'PERKS',
    title: 'Department Perks',
    summary:
      'Redeem earned points for On-Duty passes, CTF seats, and lab slots safely.',
    metric: 'ATOMIC BALANCE',
    accentColor: 'var(--house-green)',
    surfaceTint: 'color-mix(in srgb, var(--house-green) 11%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-green) 28%, transparent)',
    stageTop: '43%',
    stageLeft: '55.5%',
    stageZClass: 'lg:z-40',
    enterStart: 0.5,
    enterEnd: 0.71,
  },
  {
    index: '05',
    tag: 'ON-CHAIN',
    title: 'Polygon Anchoring',
    summary:
      'High-value credentials anchor SHA-256 hashes on-chain with zero bytes of student PII.',
    metric: '0 PII ON-CHAIN',
    accentColor: 'var(--house-purple)',
    surfaceTint: 'color-mix(in srgb, var(--house-purple) 11%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-purple) 28%, transparent)',
    stageTop: '54.5%',
    stageLeft: '73.5%',
    stageZClass: 'lg:z-50',
    enterStart: 0.67,
    enterEnd: 0.89,
  },
];

function renderCascadeIcon(index: string) {
  switch (index) {
    case '01':
      return <Layers01Icon size={15} />;
    case '02':
      return <FireIcon size={15} />;
    case '03':
      return <TrophyIcon size={15} />;
    case '04':
      return <Award01Icon size={15} />;
    default:
      return <ShieldCheckIcon size={15} />;
  }
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

/**
 * `lenis.dev` Section 4 Iconic Diagonal Sticky Card Cascade.
 * - Desktop (`lg+`, `!prefersReducedMotion`): `260vh` scroll runway pinning a `100vh` studio stage
 *   over `GraphPaperBackground`, rotating an oversized Cipher Seal SVG watermark gently on scroll,
 *   and revealing 5 frosted cards (`01`..`05`) diagonally via direct GPU `translate3d` + `scale` + `opacity` setters.
 * - Copy & footer metadata on cards `01`–`04` stay anchored in the un-occluded upper/left optical zone,
 *   and hovering or focusing any card elevates it cleanly above neighbors (`hover-fine:hover:z-[60] focus-within:z-[60]`).
 * - Mobile (`<lg`) or `prefersReducedMotion`: Clean, zero-pin 1-to-2 column staggered studio grid.
 */
export function LenisCascadeDeck() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const runwayRef = useRef<HTMLElement | null>(null);
  const sealWatermarkRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pillIndicatorRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const clearInlineStyles = () => {
      if (sealWatermarkRef.current) {
        sealWatermarkRef.current.style.transform = '';
      }
      for (const cardEl of cardRefs.current) {
        if (cardEl) {
          cardEl.style.transform = '';
          cardEl.style.opacity = '';
        }
      }
      for (const pillEl of pillIndicatorRefs.current) {
        if (pillEl) {
          pillEl.style.opacity = '';
          pillEl.style.transform = '';
        }
      }
    };

    if (prefersReducedMotion) {
      clearInlineStyles();
      return;
    }

    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const runwayEl = runwayRef.current;
      if (!runwayEl) return;

      const applyCascadeFrame = (overallProgress: number) => {
        const sealEl = sealWatermarkRef.current;
        if (sealEl) {
          const deg = overallProgress * 55;
          const shiftY = overallProgress * -28;
          sealEl.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg)`;
        }

        CASCADE_CARDS.forEach((spec, idx) => {
          const cardEl = cardRefs.current[idx];
          if (cardEl) {
            const span = spec.enterEnd - spec.enterStart;
            const rawLocal =
              span > 0 ? (overallProgress - spec.enterStart) / span : 1;
            const clamped = Math.max(0, Math.min(1, rawLocal));
            const eased = easeOutCubic(clamped);

            const translateY = (1 - eased) * 90;
            const scale = 0.94 + eased * 0.06;
            cardEl.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
            cardEl.style.opacity = eased.toFixed(4);
          }

          const pillEl = pillIndicatorRefs.current[idx];
          if (pillEl) {
            const reached = overallProgress >= spec.enterStart + 0.03;
            pillEl.style.opacity = reached ? '1' : '0.38';
            pillEl.style.transform = reached ? 'scale(1)' : 'scale(0.94)';
          }
        });
      };

      applyCascadeFrame(0);

      const proxy = { progress: 0 };
      const tween = gsap.to(proxy, {
        progress: 1,
        ease: 'none',
        onUpdate: () => {
          applyCascadeFrame(proxy.progress);
        },
        scrollTrigger: {
          trigger: runwayEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        clearInlineStyles();
      };
    });

    return () => {
      mm.revert();
    };
  }, [prefersReducedMotion]);

  return (
    <section
      ref={runwayRef}
      id="architecture-cascade"
      data-slot="lenis-cascade-deck"
      className={cn(
        'relative w-full',
        !prefersReducedMotion && 'lg:h-[260vh]',
      )}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden border-y border-border bg-[var(--alabaster)]/65 py-16 sm:py-20 dark:bg-[#141211]',
          !prefersReducedMotion &&
            'lg:sticky lg:top-0 lg:h-screen lg:py-0',
        )}
      >
        {/* Architectural Graph Paper Backdrop */}
        <GraphPaperBackground
          cellSize={32}
          fadeEdges={false}
          className="pointer-events-none absolute inset-0 size-full"
        />

        {/* Oversized Cryptid Cipher Seal SVG Watermark (Scrub-Rotated on Desktop) */}
        <div
          ref={sealWatermarkRef}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-16 z-0 hidden size-[430px] items-center justify-center text-foreground/[0.055] will-change-transform lg:flex xl:size-[520px] dark:text-foreground/[0.07]"
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="size-full"
          >
            <path
              d="M 3 15 L 3 10 L 10 3 L 15 3 L 15 8 L 12 8 L 8 12 L 8 15 Z"
              fill="currentColor"
            />
            <path
              d="M 17 3 L 22 3 L 29 10 L 29 12 L 24 12 L 20 8 L 17 8 Z"
              fill="currentColor"
            />
            <path
              d="M 3 17 L 8 17 L 8 20 L 12 24 L 15 24 L 15 29 L 10 29 L 3 22 Z"
              fill="currentColor"
            />
            <path
              d="M 17 24 L 20 24 L 24 20 L 29 20 L 29 22 L 22 29 L 17 29 Z"
              fill="currentColor"
            />
            <polygon
              points="16,11.2 20.8,16 16,20.8 11.2,16"
              fill="#FF5400"
              fillOpacity="0.48"
            />
          </svg>
        </div>

        {/* Inner 1440px Stage Container */}
        <div
          className={cn(
            'relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 xl:px-10',
            !prefersReducedMotion && 'lg:h-full',
          )}
        >
          {/* Editorial Header — Top-Right on Desktop Stage, Natural Top Stack on Mobile / Reduced Motion */}
          <div
            className={cn(
              'mb-10 max-w-xl',
              !prefersReducedMotion &&
                'lg:absolute lg:top-20 lg:right-8 lg:z-20 lg:mb-0 lg:max-w-md lg:text-right xl:top-24 xl:right-12',
            )}
          >
            <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
              <span className="size-2 rounded-full bg-[#FF5400]" aria-hidden="true" />
              SYSTEM ARCHITECTURE CASCADE
            </span>

            <LineMaskReveal
              as="h2"
              className="mt-3 font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.026em] text-foreground sm:text-5xl xl:text-6xl"
              lines={[
                'Built for real',
                <span key="cascade-line-2">
                  <span className="italic text-[#FF5400]">security</span> craft.
                </span>,
              ]}
            />

            <p
              className={cn(
                'mt-3.5 text-sm leading-relaxed text-muted-foreground sm:text-base [text-wrap:pretty]',
                !prefersReducedMotion && 'lg:ml-auto lg:max-w-[40ch]',
              )}
            >
              Five interlocking layers connect student GitHub, HackTheBox, and CTF proof directly to faculty sign-off and on-chain verification.
            </p>
          </div>

          {/* 5 Frosted Studio Cards — Diagonal Sticky Cascade on Desktop, 1-to-2 Col Grid on Mobile / Reduced Motion */}
          <div
            className={cn(
              'grid grid-cols-1 gap-4 sm:grid-cols-2',
              !prefersReducedMotion && 'lg:block lg:h-full',
            )}
          >
            {CASCADE_CARDS.map((card, idx) => {
              const hasOverlapNeighbor = idx < CASCADE_CARDS.length - 1;

              return (
                <div
                  key={card.index}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  style={
                    prefersReducedMotion
                      ? undefined
                      : {
                          top: card.stageTop,
                          left: card.stageLeft,
                        }
                  }
                  className={cn(
                    'will-change-[transform,opacity]',
                    !prefersReducedMotion && [
                      'lg:absolute lg:w-[258px] xl:w-[296px]',
                      card.stageZClass,
                      'hover-fine:hover:z-[60] focus-within:z-[60]',
                    ],
                  )}
                >
                  <article
                    tabIndex={0}
                    className="flex h-full flex-col justify-between rounded-3xl border border-border bg-card/90 p-4 shadow-matte-md backdrop-blur-md outline-none transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover-fine:hover:-translate-y-1.5 hover-fine:hover:border-foreground/25 hover-fine:hover:shadow-matte-lg focus-visible:border-[#FF5400] focus-visible:ring-2 focus-visible:ring-[#FF5400]/45 xl:p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        style={{ color: card.accentColor }}
                        className="font-display-condensed text-4xl font-bold leading-none tabular-nums xl:text-[2.5rem]"
                      >
                        {card.index}
                      </span>

                      <span
                        style={{
                          color: card.accentColor,
                          backgroundColor: card.surfaceTint,
                          borderColor: card.borderTint,
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
                      >
                        {renderCascadeIcon(card.index)}
                        <span>{card.tag}</span>
                      </span>
                    </div>

                    <div
                      className={cn(
                        'my-3',
                        !prefersReducedMotion &&
                          hasOverlapNeighbor &&
                          'lg:max-w-[196px] xl:max-w-[216px]',
                      )}
                    >
                      <h3 className="font-display-condensed text-[1.35rem] font-bold leading-tight text-foreground xl:text-2xl">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-xs leading-snug text-muted-foreground [text-wrap:pretty]">
                        {card.summary}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 border-t border-border/80 pt-2.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground tabular-nums',
                        !prefersReducedMotion &&
                          hasOverlapNeighbor &&
                          'lg:max-w-[200px] xl:max-w-[220px]',
                      )}
                    >
                      <span>LAYER {card.index}</span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: card.accentColor }}>{card.metric}</span>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>

          {/* Bottom-Left Stage Sequence Legend (Desktop Only when Cascade is Active) */}
          {!prefersReducedMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-8 left-8 z-20 hidden items-center gap-2 rounded-full border border-border bg-card/85 px-3.5 py-2 shadow-matte-sm backdrop-blur-md lg:inline-flex xl:bottom-10 xl:left-12"
            >
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                SCROLL SEQUENCE
              </span>
              <div className="flex items-center gap-1.5 pl-1">
                {CASCADE_CARDS.map((card, idx) => (
                  <span
                    key={card.index}
                    ref={(el) => {
                      pillIndicatorRefs.current[idx] = el;
                    }}
                    style={{ backgroundColor: card.accentColor }}
                    className="inline-flex size-5 items-center justify-center rounded-full font-mono text-[9px] font-bold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] tabular-nums"
                  >
                    {card.index}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
