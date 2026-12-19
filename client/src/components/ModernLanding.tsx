import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { NotchNavbar } from './ui/notch-navbar';
import { Footer } from './Footer';
import { AestheticBackground } from './AestheticBackground';
import { HeroLeaderboardMockup } from './ui/HeroLeaderboardMockup';
import { HousesShowcase } from './HousesShowcase';
import { ContributorsSection } from './ContributorsSection';
import {
  LandingLenisContext,
  LineMaskReveal,
  useLandingLenis,
} from './landing';
import {
  Two26ActionPill,
  Two26BubbleFaq,
  type Two26FaqItem,
} from '@/components/opensourceui';

gsap.registerPlugin(ScrollTrigger);

const FAQ_ITEMS: readonly Two26FaqItem[] = [
  {
    id: 'faq-term-resets',
    tag: 'HOUSE CUP',
    badgeLabel: '01',
    question: 'Why do leaderboard points reset each semester?',
    answer:
      'Resetting the House Cup each term gives first-year students a fair shot alongside seniors. Your profile keeps all your past certificates, CTF wins, and linked accounts permanently.',
  },
  {
    id: 'faq-platform-syncs',
    tag: 'EARNING POINTS',
    badgeLabel: '02',
    question: 'How do I earn points on Cryptid?',
    answer:
      'Link your GitHub, HackTheBox, Codeforces, LeetCode, or GeeksforGeeks handles once in your profile to sync activity automatically. You can also submit CTF wins, workshops, and certificates for teacher approval.',
  },
  {
    id: 'faq-od-redemptions',
    tag: 'CAMPUS PERKS',
    badgeLabel: '03',
    question: 'What can I spend my points on?',
    answer:
      'Redeem earned points in the Perks store for On-Duty (OD) passes, priority CTF team seats, workshop slots, and profile badges. Academic perks like OD passes go to faculty for approval.',
  },
  {
    id: 'faq-anonymous-complaints',
    tag: 'SPEAK UP',
    badgeLabel: '04',
    question: 'Is Speak Up actually anonymous?',
    answer:
      'Yes. You do not need to sign in, and Speak Up never stores your name, email, or roll number. You get a random tracking code so you can check back for a reply later.',
  },
];

export const ModernLanding: React.FC = () => {
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroCopyDepthRef = useRef<HTMLDivElement | null>(null);
  const previewTriggerRef = useRef<HTMLElement | null>(null);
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

  // GPU Hero Depth Scrub + Non-Clipping Live Preview Entrance
  useEffect(() => {
    const copyEl = heroCopyDepthRef.current;
    const portalEl = previewPortalRef.current;
    const triggerEl = previewTriggerRef.current;
    const heroEl = heroSectionRef.current;

    const resetStyles = () => {
      if (copyEl) copyEl.style.transform = '';
      if (portalEl) {
        portalEl.style.transform = '';
        portalEl.style.opacity = '';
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
          portalEl.style.transform = 'translate3d(0, 0, 0)';
          portalEl.style.opacity = '1';
          return;
        }
        const inv = 1 - clamped;
        const offsetY = inv * 24;
        const opacity = 0.88 + clamped * 0.12;

        portalEl.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
        portalEl.style.opacity = opacity.toFixed(3);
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
          start: 'top 90%',
          end: 'top 38%',
          scrub: 0.35,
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
          {/* 1. HERO STAGE */}
          <section
            ref={heroSectionRef}
            className="relative flex min-h-[min(860px,calc(100svh-16px))] flex-col justify-center overflow-hidden border-b border-white/10 bg-[#0B0A09] pt-28 pb-16 text-[#F4EFEA] sm:pt-32 md:pt-36 md:pb-20"
          >
            <AestheticBackground variant="hero" />

            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
              <div className="flex flex-col items-center text-center">
                <div
                  ref={heroCopyDepthRef}
                  className="flex flex-col items-center will-change-transform"
                >
                  {/* Department Eyebrow */}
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

                  {/* Display Headline */}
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
                    className={`mx-auto mt-6 max-w-[56ch] text-base font-normal leading-relaxed text-[#EBE5DD] drop-shadow-[0_1px_14px_rgba(0,0,0,0.65)] transition-[transform,opacity] duration-[460ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:text-lg md:text-[1.125rem] [text-wrap:pretty] ${
                      heroEntranceVisible
                        ? '[transform:translate3d(0,0,0)] opacity-100'
                        : '[transform:translate3d(0,12px,0)] opacity-0'
                    }`}
                  >
                    Your department dashboard for GitHub, HackTheBox, and Codeforces. Earn points for your house, claim On-Duty passes, and share verified certificates.
                  </p>

                  {/* Primary & Secondary Actions */}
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
                      Open your profile
                    </Two26ActionPill>
                    <Two26ActionPill
                      to="/leaderboard"
                      variant="surface"
                      size="lg"
                      className="border-white/22 bg-[#141312]/80 text-[#F4EFEA] backdrop-blur-md hover-fine:hover:border-white/40 hover-fine:hover:bg-[#1C1A19]/90 dark:border-white/22 dark:bg-[#141312]/80 dark:text-[#F4EFEA]"
                    >
                      View standings
                    </Two26ActionPill>
                  </div>
                </div>

                {/* Compact Department Highlights */}
                <div className="mt-14 w-full max-w-4xl border-t border-white/14 pt-6 sm:mt-16">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-left sm:grid-cols-4">
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF8C4B]">
                        4 Houses
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#E8E2DA]">
                        Red, Blue, Green, and Purple
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF8C4B]">
                        Auto Sync
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#E8E2DA]">
                        GitHub, HackTheBox, Codeforces
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF8C4B]">
                        Campus Perks
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#E8E2DA]">
                        OD passes, seats, and badges
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF8C4B]">
                        Speak Up
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#E8E2DA]">
                        Private anonymous feedback
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. LIVE DEPARTMENT PREVIEW */}
          <section
            ref={previewTriggerRef}
            aria-label="Live department preview"
            className="mx-auto w-full max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-24"
          >
            <div className="mb-8 flex flex-col items-start justify-between gap-4 md:mb-10 md:flex-row md:items-end">
              <div>
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-[#FF5400]" aria-hidden="true" />
                  Live Dashboard
                </span>
                <h2 className="mt-2.5 font-display-condensed text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
                  Standings, profiles, and <span className="italic text-[#FF5400]">verified certificates.</span>
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Switch tabs below to see current house points, a student profile example, or look up a certificate ID.
              </p>
            </div>

            <div
              ref={previewPortalRef}
              className="w-full will-change-[transform,opacity]"
            >
              <HeroLeaderboardMockup />
            </div>
          </section>

          {/* 3. FOUR HOUSES */}
          <HousesShowcase />

          {/* 4. QUICK FAQ */}
          <section
            id="faq"
            className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-24"
          >
            <div className="mb-10 flex flex-col items-start justify-between gap-4 border-b border-border pb-7 md:flex-row md:items-end">
              <div>
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-[#FF5400]" aria-hidden="true" />
                  Quick Answers
                </span>
                <LineMaskReveal
                  as="h2"
                  className="mt-2.5 font-display-condensed text-4xl font-bold text-foreground sm:text-5xl"
                  lines={[
                    <span key="faq-heading">
                      Common <span className="italic text-[#FF5400]">questions.</span>
                    </span>,
                  ]}
                />
              </div>

              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground md:text-right">
                How semester points, linked accounts, perks, and anonymous reporting work.
              </p>
            </div>

            <Two26BubbleFaq
              items={FAQ_ITEMS}
              defaultOpenIndex={0}
              badgeText="CYS"
            />
          </section>

          {/* 5. STUDENT BUILDERS */}
          <ContributorsSection />
        </main>

        {/* 6. FOOTER */}
        <Footer />
      </div>
    </LandingLenisContext.Provider>
  );
};
