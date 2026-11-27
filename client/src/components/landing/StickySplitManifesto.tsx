import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnnotatedText } from '@/components/opensourceui';
import {
  FileCheckIcon,
  LockKeyholeIcon,
  ShieldCheckIcon,
  TrophyIcon,
} from '@/components/icons/huge';
import { LineMaskReveal } from './LineMaskReveal';
import { useLandingLenisContext, usePrefersReducedMotion } from './useLandingLenis';

gsap.registerPlugin(ScrollTrigger);

interface ManifestoPrinciple {
  readonly index: string;
  readonly shortLabel: string;
  readonly title: string;
  readonly body: string;
  readonly detail: string;
  readonly accentColor: string;
  readonly surfaceTint: string;
  readonly borderTint: string;
  readonly tags: readonly string[];
  readonly parallaxFromY: number;
  readonly parallaxToY: number;
}

const MANIFESTO_PRINCIPLES: readonly ManifestoPrinciple[] = [
  {
    index: '01',
    shortLabel: 'Proof of Work',
    title: 'Proof over attendance sheets',
    body: 'GitHub commits, HackTheBox machine roots, Codeforces ratings, TryHackMe rooms, and faculty-verified certificates compile into one public student dossier.',
    detail:
      'Instead of static PDF resumes or self-reported claims, real engineering output becomes auditable across all four undergraduate years.',
    accentColor: '#FF5400',
    surfaceTint: 'color-mix(in srgb, #FF5400 9%, transparent)',
    borderTint: 'color-mix(in srgb, #FF5400 26%, transparent)',
    tags: ['6 Live Connectors', '365d Activity Matrix', 'Public Dossier URL'],
    parallaxFromY: 24,
    parallaxToY: -22,
  },
  {
    index: '02',
    shortLabel: 'Seasonal Fairness',
    title: 'Fairness across every batch',
    body: 'House and individual leaderboards reset each academic term so incoming first-year students compete on equal footing alongside graduating seniors.',
    detail:
      'Every semester opens a clean House Cup ledger with published rubric weights, while your permanent technical portfolio never expires.',
    accentColor: 'var(--house-blue)',
    surfaceTint: 'color-mix(in srgb, var(--house-blue) 10%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-blue) 26%, transparent)',
    tags: ['Semester Ledger Reset', '4 Specialization Houses', '0 Arbitrary Points'],
    parallaxFromY: 36,
    parallaxToY: -16,
  },
  {
    index: '03',
    shortLabel: 'Polygon Notary',
    title: 'Immutable verification, zero PII',
    body: 'External recruiters verify deterministic SHA-256 credential digests directly on Polygon Amoy without needing a Cryptid login or trusting campus servers.',
    detail:
      'PostgreSQL stays the fast campus source of truth while zero bytes of student names, emails, or roll numbers ever touch the blockchain.',
    accentColor: 'var(--house-green)',
    surfaceTint: 'color-mix(in srgb, var(--house-green) 10%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-green) 26%, transparent)',
    tags: ['SHA-256 Digest Only', 'Polygon Amoy Contract', '0 Bytes PII On-Chain'],
    parallaxFromY: 22,
    parallaxToY: -24,
  },
  {
    index: '04',
    shortLabel: 'Zero-Trace Speak Up',
    title: 'Untraceable student grievances',
    body: 'The Speak Up pipeline is architected not to know who submitted a report—stripping cookies, JWTs, client IPs, roll numbers, and exact timestamps before storage.',
    detail:
      'Local browser SHA-256 proof-of-work blocks spam without authentication, issuing an anonymous tracking key receipt to check faculty resolutions safely.',
    accentColor: 'var(--house-purple)',
    surfaceTint: 'color-mix(in srgb, var(--house-purple) 10%, transparent)',
    borderTint: 'color-mix(in srgb, var(--house-purple) 26%, transparent)',
    tags: ['0 Identity Stored', 'Browser SHA-256 PoW', 'Anonymous Receipt Key'],
    parallaxFromY: 34,
    parallaxToY: -14,
  },
];

function renderPrincipleIcon(index: string) {
  switch (index) {
    case '01':
      return <FileCheckIcon size={18} />;
    case '02':
      return <TrophyIcon size={18} />;
    case '03':
      return <ShieldCheckIcon size={18} />;
    default:
      return <LockKeyholeIcon size={18} />;
  }
}

/**
 * `lenis.dev` Section 1 Sticky Split + Section 2 Opposing Vertical Parallax.
 * Left column anchors via native sticky positioning while right architectural cards
 * scrub gentle opposing `translate3d` depth on desktop (`!prefersReducedMotion`).
 */
export function StickySplitManifesto() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { lenisRef } = useLandingLenisContext();
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const sectionRef = useRef<HTMLElement | null>(null);
  const cardSlotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardParallaxRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Active principle tracker (`01 / 04` .. `04 / 04`) via IntersectionObserver near viewport center
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const nodes = cardSlotRefs.current.filter(
      (node): node is HTMLDivElement => node !== null,
    );
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const rawIdx = Number((entry.target as HTMLElement).dataset.principleIndex);
            if (!Number.isNaN(rawIdx)) {
              setActiveIndex(rawIdx);
            }
          }
        }
      },
      {
        rootMargin: '-38% 0px -42% 0px',
        threshold: 0.05,
      },
    );

    for (const node of nodes) {
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, []);

  // Desktop opposing vertical parallax via direct ref `translate3d` setters
  useEffect(() => {
    if (prefersReducedMotion) {
      for (const el of cardParallaxRefs.current) {
        if (el) el.style.transform = '';
      }
      return;
    }

    const mm = gsap.matchMedia();
    const parallaxNodes = cardParallaxRefs.current;

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const triggers: ScrollTrigger[] = [];

      MANIFESTO_PRINCIPLES.forEach((principle, idx) => {
        const slotEl = cardSlotRefs.current[idx];
        const parallaxEl = parallaxNodes[idx];
        if (!slotEl || !parallaxEl) return;

        const state = { y: principle.parallaxFromY };
        parallaxEl.style.transform = `translate3d(0, ${state.y.toFixed(2)}px, 0)`;

        const tween = gsap.to(state, {
          y: principle.parallaxToY,
          ease: 'none',
          onUpdate: () => {
            parallaxEl.style.transform = `translate3d(0, ${state.y.toFixed(2)}px, 0)`;
          },
          scrollTrigger: {
            trigger: slotEl,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.45,
          },
        });

        if (tween.scrollTrigger) {
          triggers.push(tween.scrollTrigger);
        }
      });

      return () => {
        for (const trigger of triggers) {
          trigger.kill();
        }
        for (const el of parallaxNodes) {
          if (el) el.style.transform = '';
        }
      };
    });

    return () => {
      mm.revert();
    };
  }, [prefersReducedMotion]);

  const scrollToPrinciple = (idx: number) => {
    const target = cardSlotRefs.current[idx];
    if (!target) return;
    setActiveIndex(idx);

    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(target, { offset: -132, duration: 0.9 });
      return;
    }

    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  };

  const activePrinciple =
    MANIFESTO_PRINCIPLES[activeIndex] ?? MANIFESTO_PRINCIPLES[0]!;
  const railScaleY = (activeIndex + 1) / MANIFESTO_PRINCIPLES.length;

  return (
    <section
      ref={sectionRef}
      id="manifesto"
      data-slot="sticky-split-manifesto"
      className="mx-auto max-w-7xl px-4 pt-20 pb-16 sm:px-6 md:pt-28 md:pb-24"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
        {/* Left Sticky Editorial Column */}
        <div className="space-y-6 lg:sticky lg:top-[22vh] lg:col-span-5 lg:self-start">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
            <span className="size-2 rounded-full bg-[#FF5400]" aria-hidden="true" />
            WHY CRYPTID EXISTS
          </span>

          <LineMaskReveal
            as="h2"
            maskAllowance="annotated"
            className="font-display-condensed text-4xl font-bold leading-[1.02] tracking-[-0.025em] text-foreground sm:text-5xl xl:text-[3.55rem]"
            lines={[
              'Attendance sheets say',
              'nothing about who can',
              <span key="manifesto-line-3">
                <AnnotatedText variant="underline" color="#FF5400">
                  <span className="italic text-[#FF5400]">actually</span>
                </AnnotatedText>{' '}
                secure a system.
              </span>,
            ]}
          />

          <p className="max-w-[54ch] text-base leading-relaxed text-muted-foreground sm:text-lg [text-wrap:pretty]">
            Students spend hundreds of hours solving weekend CTFs, rooting HackTheBox machines, grinding competitive programming ratings, and earning security certifications in silence. Cryptid turns that effort into verifiable department recognition without email chains or manual spreadsheets.
          </p>

          {/* Active Principle Readout + Compositor `scaleY` Progress Rail */}
          <div className="flex items-stretch gap-4 rounded-2xl border border-border bg-card/85 p-4 shadow-matte-sm">
            <div
              aria-hidden="true"
              className="relative w-1.5 shrink-0 overflow-hidden rounded-full bg-secondary"
            >
              <div
                style={{
                  transform: `scaleY(${railScaleY.toFixed(2)})`,
                  backgroundColor: activePrinciple.accentColor,
                }}
                className="size-full origin-top rounded-full transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold tracking-wider text-[#FF5400] tabular-nums">
                  {activePrinciple.index} / 04 — ACTIVE PRINCIPLE
                </span>
                <span className="truncate font-mono text-[11px] font-medium text-muted-foreground">
                  {activePrinciple.shortLabel}
                </span>
              </div>

              <p className="truncate font-sans text-sm font-bold text-foreground sm:text-base">
                {activePrinciple.title}
              </p>

              <div
                role="group"
                aria-label="Jump to architectural principle"
                className="flex flex-wrap items-center gap-1.5 pt-0.5"
              >
                {MANIFESTO_PRINCIPLES.map((item, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={item.index}
                      type="button"
                      onClick={() => scrollToPrinciple(idx)}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition-[transform,border-color,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
                        isCurrent
                          ? 'border-[#FF5400] bg-[#FF5400] text-white'
                          : 'border-border bg-secondary/70 text-muted-foreground hover-fine:hover:border-foreground/25 hover-fine:hover:text-foreground'
                      }`}
                    >
                      {item.index}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Opposing-Parallax Architectural Cards Column */}
        <div className="space-y-6 lg:col-span-7 lg:space-y-8">
          {MANIFESTO_PRINCIPLES.map((pillar, idx) => {
            const isActive = idx === activeIndex;

            return (
              <div
                key={pillar.index}
                ref={(el) => {
                  cardSlotRefs.current[idx] = el;
                }}
                data-principle-index={idx}
              >
                <div
                  ref={(el) => {
                    cardParallaxRefs.current[idx] = el;
                  }}
                  className="will-change-transform"
                >
                  <article
                    style={{
                      borderColor: isActive ? pillar.borderTint : undefined,
                    }}
                    className="group rounded-[28px] border border-border bg-card p-6 sm:p-8 shadow-matte-sm transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover-fine:hover:-translate-y-1 hover-fine:hover:shadow-matte-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span
                        style={{
                          color: pillar.accentColor,
                          backgroundColor: pillar.surfaceTint,
                          borderColor: pillar.borderTint,
                        }}
                        className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-wider uppercase tabular-nums"
                      >
                        {renderPrincipleIcon(pillar.index)}
                        <span>
                          {pillar.index} • {pillar.shortLabel}
                        </span>
                      </span>

                      <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                        SECE ARCHITECTURE
                      </span>
                    </div>

                    <h3 className="mt-5 font-display-condensed text-2xl font-bold text-foreground sm:text-3xl">
                      {pillar.title}
                    </h3>

                    <p className="mt-2.5 text-base leading-relaxed text-foreground/85">
                      {pillar.body}
                    </p>

                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {pillar.detail}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      {pillar.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-border bg-secondary/60 px-3 py-1 font-mono text-[11px] font-semibold text-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </article>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
