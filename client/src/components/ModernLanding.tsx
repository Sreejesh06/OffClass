import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NotchNavbar } from './ui/notch-navbar';
import { Footer } from './Footer';
import { AestheticBackground } from './AestheticBackground';
import { HeroLeaderboardMockup } from './ui/HeroLeaderboardMockup';
import { HousesShowcase } from './HousesShowcase';
import { SwapyFeatures } from './SwapyFeatures';
import { ContributorsSection } from './ContributorsSection';
import {
  ClipPortalCallout,
  LandingLenisContext,
  LenisCascadeDeck,
  LineMaskReveal,
  StickySplitManifesto,
  useLandingLenis,
} from './landing';
import {
  Two26ActionPill,
  Two26BubbleFaq,
  Two26RibbonMarquee,
  type Two26FaqItem,
} from '@/components/opensourceui';

gsap.registerPlugin(ScrollTrigger);

const RIBBON_ITEMS = [
  'PROOF OF WORK DOSSIERS',
  'FOUR SPECIALIZATION HOUSES',
  'POLYGON AMOY NOTARY',
  'ZERO-TRACE GRIEVANCES',
  'SEASONAL POINTS LEDGER',
] as const;

const FAQ_ITEMS: readonly Two26FaqItem[] = [
  {
    id: 'faq-term-resets',
    tag: 'SEASONAL LEDGER',
    badgeLabel: '01',
    question: 'Why do leaderboard points reset every academic term?',
    answer:
      'If points accumulated forever, incoming first-year students could never catch fourth-year seniors. Resetting the competitive points ledger each semester keeps the House Cup contested every term, while your permanent proof-of-work—anchored certificates, CTF victories, and 365-day platform activity—stays on your dossier permanently.',
  },
  {
    id: 'faq-platform-syncs',
    tag: 'EXTERNAL TELEMETRY',
    badgeLabel: '02',
    question: 'How do external platform syncs work across GitHub, HackTheBox, and Codeforces?',
    answer:
      'Once you link your public handles in your dossier, background BullMQ workers fetch and normalize stats from GitHub, HackTheBox, Codeforces, TryHackMe, LeetCode, and GeeksforGeeks. Automatic activity pairs with faculty-reviewed submissions for CTF writeups, workshops, and industry certifications.',
  },
  {
    id: 'faq-od-redemptions',
    tag: 'PERKS & REDEMPTIONS',
    badgeLabel: '03',
    question: 'How do On-Duty (OD) pass and perk redemptions stay fair?',
    answer:
      'Every point earned references a published rubric category, and every perk—academic On-Duty passes, priority CTF team seats, workshop slots, or lab access—runs inside an atomic PostgreSQL transaction so balances can never double-spend. Academic perks route directly to teachers for recorded sign-off.',
  },
  {
    id: 'faq-polygon-amoy',
    tag: 'IMMUTABLE NOTARY',
    badgeLabel: '04',
    question: 'What student data is placed on the Polygon Amoy blockchain?',
    answer:
      'Zero personal information ever touches the blockchain. Campus PostgreSQL remains the primary database. When a high-value credential is approved, the server computes a deterministic SHA-256 integrity hash and anchors only that digest asynchronously to our lightweight Polygon Amoy contract so external recruiters can verify authenticity without trusting our server.',
  },
  {
    id: 'faq-anonymous-complaints',
    tag: 'SPEAK UP PRIVACY',
    badgeLabel: '05',
    question: 'Are anonymous grievances genuinely untraceable to my student account?',
    answer:
      'Yes. The Speak Up pipeline is engineered not to know who submitted a report: session cookies, JWTs, IP addresses, roll numbers, and exact timestamps are stripped before storage, while browser-side SHA-256 proof-of-work prevents spam without login. You receive a random tracking key receipt to check faculty responses anonymously.',
  },
];

export const ModernLanding: React.FC = () => {
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroCopyDepthRef = useRef<HTMLDivElement | null>(null);
  const previewTriggerRef = useRef<HTMLDivElement | null>(null);
  const previewPortalRef = useRef<HTMLDivElement | null>(null);

  const lenisCtx = useLandingLenis({ progressBarRef });
  const { prefersReducedMotion } = lenisCtx;
  const [heroMounted, setHeroMounted] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion || heroMounted) return;
    const frame = window.requestAnimationFrame(() => {
      setHeroMounted(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [prefersReducedMotion, heroMounted]);

  // GPU Hero Depth Scrub + 3-Mode Department Preview Portal Reveal
  useEffect(() => {
    const copyEl = heroCopyDepthRef.current;
    const portalEl = previewPortalRef.current;
    const triggerEl = previewTriggerRef.current;
    const heroEl = heroSectionRef.current;

    const resetStyles = () => {
      if (copyEl) copyEl.style.transform = '';
      if (portalEl) {
        portalEl.style.clipPath = '';
        portalEl.style.transform = '';
      }
    };

    if (prefersReducedMotion) {
      resetStyles();
      return;
    }

    const triggers: ScrollTrigger[] = [];

    if (heroEl && copyEl) {
      const depthState = { y: 0 };
      const copyTween = gsap.to(depthState, {
        y: -18,
        ease: 'none',
        onUpdate: () => {
          copyEl.style.transform = `translate3d(0, ${depthState.y.toFixed(2)}px, 0)`;
        },
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.4,
        },
      });
      if (copyTween.scrollTrigger) {
        triggers.push(copyTween.scrollTrigger);
      }
    }

    if (triggerEl && portalEl) {
      const applyPortalFrame = (p: number) => {
        const clamped = Math.max(0, Math.min(1, p));
        if (clamped >= 0.996) {
          portalEl.style.clipPath = 'inset(0% 0% 0% 0% round 24px)';
          portalEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
          return;
        }
        const inv = 1 - clamped;
        const insetY = inv * 4;
        const insetX = inv * 3;
        const radius = 24 + inv * 4;
        const scale = 0.96 + clamped * 0.04;

        portalEl.style.clipPath = `inset(${insetY.toFixed(3)}% ${insetX.toFixed(3)}% ${insetY.toFixed(3)}% ${insetX.toFixed(3)}% round ${radius.toFixed(2)}px)`;
        portalEl.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`;
      };

      applyPortalFrame(0);

      const portalState = { progress: 0 };
      const portalTween = gsap.to(portalState, {
        progress: 1,
        ease: 'none',
        onUpdate: () => {
          applyPortalFrame(portalState.progress);
        },
        scrollTrigger: {
          trigger: triggerEl,
          start: 'top 86%',
          end: 'top 22%',
          scrub: 0.4,
          invalidateOnRefresh: true,
        },
      });

      if (portalTween.scrollTrigger) {
        triggers.push(portalTween.scrollTrigger);
      }
    }

    return () => {
      for (const trigger of triggers) {
        trigger.kill();
      }
      resetStyles();
    };
  }, [prefersReducedMotion]);

  const heroEntranceVisible = prefersReducedMotion || heroMounted;

  return (
    <LandingLenisContext.Provider value={lenisCtx}>
      <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
        {/* Fixed Top-Edge Scroll Progress Indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] bg-transparent"
        >
          <div
            ref={progressBarRef}
            style={{ transform: 'scaleX(0)' }}
            className="h-full w-full origin-left bg-[#FF5400] will-change-transform"
          />
        </div>

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md"
        >
          Skip to main content
        </a>

        <NotchNavbar />

        <main id="main-content" tabIndex={-1} className="w-full flex-1 outline-none">
          {/* 1. EDITORIAL DARK HERO STAGE + LIVE DEPARTMENT PREVIEW PORTAL */}
          <section
            ref={heroSectionRef}
            className="relative overflow-hidden bg-[#0B0A09] pt-28 pb-16 text-[#F4EFEA] sm:pt-32 md:pt-36 md:pb-24"
          >
            <AestheticBackground variant="hero" fadeToBackground />

            <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
              <div className="flex flex-col items-center text-center">
                <div
                  ref={heroCopyDepthRef}
                  className="flex flex-col items-center will-change-transform"
                >
                  {/* Calm Mono Department Eyebrow */}
                  <div
                    style={
                      prefersReducedMotion
                        ? undefined
                        : { transitionDelay: '0ms' }
                    }
                    className={`mb-7 inline-flex items-center gap-2.5 rounded-full border border-white/18 bg-[#0B0A09]/68 px-4 py-1.5 backdrop-blur-md transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)] opacity-100'
                        : '[transform:translate3d(0,12px,0)] opacity-0'
                    }`}
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-[#FF8C4B]"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#F4EFEA]">
                      Sri Eshwar College of Engineering · Dept. of Cybersecurity
                    </span>
                  </div>

                  {/* Crimson Pro Display Headline */}
                  <LineMaskReveal
                    as="h1"
                    baseDelayMs={40}
                    staggerMs={70}
                    className="font-display-condensed max-w-5xl text-[clamp(3.35rem,8.4vw,7.1rem)] font-bold leading-[0.96] tracking-[-0.028em] text-[#F4EFEA] drop-shadow-[0_2px_22px_rgba(0,0,0,0.65)]"
                    lines={[
                      'Skill is earned.',
                      <span key="hero-line-2" className="mt-1 inline-block">
                        <span className="italic text-[#FF8C4B]">Effort</span> is visible.
                      </span>,
                    ]}
                  />

                  {/* Subhead */}
                  <p
                    style={
                      prefersReducedMotion
                        ? undefined
                        : { transitionDelay: '130ms' }
                    }
                    className={`mx-auto mt-6 max-w-[58ch] text-base font-normal leading-relaxed text-[#EBE5DD] drop-shadow-[0_1px_14px_rgba(0,0,0,0.65)] transition-[transform,opacity] duration-[460ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:text-lg md:text-[1.125rem] [text-wrap:pretty] ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)] opacity-100'
                        : '[transform:translate3d(0,12px,0)] opacity-0'
                    }`}
                  >
                    The department platform for Sri Eshwar cybersecurity students. Sync live GitHub, HackTheBox, and Codeforces work, compete across Red, Blue, Green, and Purple houses, trade earned points for On-Duty passes, and verify credentials on Polygon Amoy.
                  </p>

                  {/* Primary & Secondary Actions (Scoped High-Contrast for Dark Stage) */}
                  <div
                    className={`mt-9 flex flex-wrap items-center justify-center gap-3.5 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)]'
                        : '[transform:translate3d(0,10px,0)]'
                    }`}
                  >
                    <Two26ActionPill
                      to="/login"
                      variant="ink"
                      size="lg"
                      className="bg-[#F4EFEA] text-[#0B0A09] shadow-[0_12px_32px_-8px_rgba(0,0,0,0.65)] hover-fine:hover:bg-white dark:bg-[#F4EFEA] dark:text-[#0B0A09]"
                    >
                      Enter your dossier
                    </Two26ActionPill>
                    <Two26ActionPill
                      to="/leaderboard"
                      variant="surface"
                      size="lg"
                      className="border-white/22 bg-[#141312]/80 text-[#F4EFEA] backdrop-blur-md hover-fine:hover:border-white/40 hover-fine:hover:bg-[#1C1A19]/90 dark:border-white/22 dark:bg-[#141312]/80 dark:text-[#F4EFEA]"
                    >
                      View live standings
                    </Two26ActionPill>
                  </div>
                </div>

                {/* 3-Mode Live Department Preview Portal */}
                <div
                  ref={previewTriggerRef}
                  className="mt-14 w-full max-w-6xl text-left text-foreground md:mt-16"
                >
                  <div
                    ref={previewPortalRef}
                    className="w-full rounded-[24px] ring-1 ring-white/12 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] will-change-[transform,clip-path]"
                  >
                    <HeroLeaderboardMockup />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. VELOCITY-REACTIVE RIBBON MARQUEE */}
          <div className="relative z-20 bg-background py-6 sm:py-8">
            <Two26RibbonMarquee items={RIBBON_ITEMS} />
          </div>

          {/* 3. STICKY SPLIT MANIFESTO */}
          <StickySplitManifesto />

          {/* 4. 4-HOUSE CYBER ARCHITECTURE */}
          <HousesShowcase />

          {/* 5. 5-CARD DIAGONAL STICKY CASCADE */}
          <LenisCascadeDeck />

          {/* 6. MULTI-PLATFORM TELEMETRY BENTO */}
          <SwapyFeatures />

          {/* 7. FAQ SECTION */}
          <section
            id="faq"
            className="mx-auto max-w-5xl px-4 py-20 sm:px-6 md:py-28"
          >
            <div className="mb-12 flex flex-col items-start justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-end">
              <div>
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-[#FF5400]" aria-hidden="true" />
                  Frequently Asked Questions
                </span>
                <LineMaskReveal
                  as="h2"
                  className="mt-3 font-display-condensed text-4xl font-bold text-foreground sm:text-5xl md:text-6xl"
                  lines={[
                    <span key="faq-heading">
                      Things you <span className="italic text-[#FF5400]">might</span> ask.
                    </span>,
                  ]}
                />
              </div>

              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Straight answers on how seasonal points, platform syncs, academic perks, and privacy protections work on campus.
              </p>
            </div>

            <Two26BubbleFaq
              items={FAQ_ITEMS}
              defaultOpenIndex={0}
              badgeText="CYS"
            />
          </section>

          {/* 8. NOTARY CALLOUT + DEPARTMENT BUILDERS */}
          <ClipPortalCallout />
          <ContributorsSection />
        </main>

        {/* 9. FOOTER */}
        <Footer />
      </div>
    </LandingLenisContext.Provider>
  );
};
