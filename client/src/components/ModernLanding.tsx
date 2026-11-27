import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NotchNavbar } from './ui/notch-navbar';
import { Footer } from './Footer';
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
  AnnotatedText,
  DotGridPattern,
  Two26ActionPill,
  Two26BubbleFaq,
  Two26RibbonMarquee,
  Two26StickerPill,
  type Two26FaqItem,
} from '@/components/opensourceui';
import { ShieldCheckIcon, SparklesIcon } from '@/components/icons/huge';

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

  // Crisp GPU Hero Depth Scrub + 3-Mode Department Preview Portal Reveal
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
        {/* Fixed Top-Edge Vermilion Scroll Progress Bar (`transform: scaleX(...)` ONLY) */}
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
          {/* 1. TWO26 STUDIO HERO + SCROLL-SCRUBBED 3-MODE DEPARTMENT PREVIEW PORTAL */}
          <section
            ref={heroSectionRef}
            className="relative overflow-hidden bg-[var(--canvas-blush)] pt-28 pb-16 sm:pt-32 md:pt-36 md:pb-24"
          >
            <DotGridPattern
              cellSize={24}
              dotRadius={1.1}
              fadeEdges
              className="mx-auto max-w-7xl px-4 sm:px-6"
            >
              <div className="flex flex-col items-center text-center">
                <div
                  ref={heroCopyDepthRef}
                  className="flex flex-col items-center will-change-transform"
                >
                  {/* Tilted Studio Sticker Cluster */}
                  <div
                    style={
                      prefersReducedMotion
                        ? undefined
                        : { transitionDelay: '0ms' }
                    }
                    className={`mb-6 flex flex-wrap items-center justify-center gap-2.5 transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:gap-3 ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)] opacity-100'
                        : '[transform:translate3d(0,14px,0)] opacity-0'
                    }`}
                  >
                    <Two26StickerPill tone="ink" tilt="left" dotColor="#FF5400">
                      SECE Cybersecurity
                    </Two26StickerPill>
                    <Two26StickerPill
                      tone="surface"
                      tilt="right"
                      icon={<ShieldCheckIcon size={14} className="text-[#FF5400]" />}
                    >
                      4 Specialization Houses
                    </Two26StickerPill>
                    <Two26StickerPill
                      tone="vermilion"
                      tilt={-1.8}
                      icon={<SparklesIcon size={13} />}
                    >
                      Zero Spreadsheets
                    </Two26StickerPill>
                  </div>

                  {/* Monumental Crimson Pro Line-Mask Display Headline */}
                  <LineMaskReveal
                    as="h1"
                    maskAllowance="annotated"
                    baseDelayMs={40}
                    staggerMs={70}
                    className="font-display-condensed max-w-5xl text-[clamp(3.35rem,8.6vw,7.2rem)] font-bold leading-[0.96] tracking-[-0.028em] text-foreground"
                    lines={[
                      'Skill is earned.',
                      <span key="hero-line-2" className="mt-1 inline-block">
                        <span className="italic text-[#FF5400]">Effort</span> is{' '}
                        <AnnotatedText variant="wavy" color="#FF5400">
                          <span className="text-foreground">visible.</span>
                        </AnnotatedText>
                      </span>,
                    ]}
                  />

                  {/* Crisp Human Subhead (55–62ch, zero AI clichés) */}
                  <p
                    style={
                      prefersReducedMotion
                        ? undefined
                        : { transitionDelay: '130ms' }
                    }
                    className={`mx-auto mt-6 max-w-[59ch] text-base font-medium leading-relaxed text-foreground/80 transition-[transform,opacity] duration-[460ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:text-lg md:text-xl [text-wrap:pretty] ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)] opacity-100'
                        : '[transform:translate3d(0,14px,0)] opacity-0'
                    }`}
                  >
                    The department platform for Sri Eshwar cybersecurity students. Sync live GitHub, HackTheBox, and Codeforces work, compete across Red, Blue, Green, and Purple houses, trade earned points for On-Duty passes, and verify credentials on Polygon Amoy.
                  </p>

                  {/* Signature Two26 Action Pills (Always 100% opaque for instant Light & Dark contrast) */}
                  <div
                    className={`mt-9 flex flex-wrap items-center justify-center gap-3.5 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)]'
                        : '[transform:translate3d(0,10px,0)]'
                    }`}
                  >
                    <Two26ActionPill to="/login" variant="ink" size="lg">
                      Enter your dossier
                    </Two26ActionPill>
                    <Two26ActionPill to="/leaderboard" variant="surface" size="lg">
                      View live standings
                    </Two26ActionPill>
                  </div>
                </div>

                {/* 3-Mode Live Department Preview (Scroll-Scrubbed Clip-Path + Scale Portal) */}
                <div
                  ref={previewTriggerRef}
                  className="mt-14 w-full max-w-6xl md:mt-16"
                >
                  <div
                    ref={previewPortalRef}
                    className="w-full will-change-[transform,clip-path]"
                  >
                    <HeroLeaderboardMockup />
                  </div>
                </div>
              </div>
            </DotGridPattern>
          </section>

          {/* 2. VELOCITY-REACTIVE CURVED RIBBON MARQUEE (Blush -> Alabaster Paper) */}
          <div className="relative z-20 -my-8 bg-gradient-to-b from-[var(--canvas-blush)] via-background to-background py-2 sm:-my-10">
            <Two26RibbonMarquee items={RIBBON_ITEMS} />
          </div>

          {/* 3. STICKY SPLIT MANIFESTO + OPPOSING PARALLAX */}
          <StickySplitManifesto />

          {/* 4. 4-HOUSE CYBER ARCHITECTURE */}
          <HousesShowcase />

          {/* 5. LENIS SIGNATURE 5-CARD DIAGONAL STICKY CASCADE */}
          <LenisCascadeDeck />

          {/* 6. MULTI-PLATFORM TELEMETRY & SWAPY INTERACTIVE BENTO */}
          <SwapyFeatures />

          {/* 7. CONVERSATIONAL BUBBLE FAQ */}
          <section
            id="faq"
            className="mx-auto max-w-5xl px-4 py-20 sm:px-6 md:py-28"
          >
            <div className="mb-12 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
              <div>
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
                  FREQUENTLY ASKED QUESTIONS
                </span>
                <LineMaskReveal
                  as="h2"
                  className="mt-2 font-display-condensed text-4xl font-bold text-foreground sm:text-5xl md:text-6xl"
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

          {/* 8. CLIP-PATH EXPANDING NOTARY PORTAL + DEPARTMENT BUILDERS */}
          <ClipPortalCallout />
          <ContributorsSection />
        </main>

        {/* 9. FOOTER */}
        <Footer />
      </div>
    </LandingLenisContext.Provider>
  );
};
