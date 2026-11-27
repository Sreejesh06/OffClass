import type React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { NotchNavbar } from './ui/notch-navbar';
import { Footer } from './Footer';
import { HeroLeaderboardMockup } from './ui/HeroLeaderboardMockup';
import { HousesShowcase } from './HousesShowcase';
import { SwapyFeatures } from './SwapyFeatures';
import { ContributorsSection } from './ContributorsSection';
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

const RIBBON_ITEMS = [
  'PROOF OF WORK DOSSIERS',
  'FOUR SPECIALIZATION HOUSES',
  'POLYGON AMOY NOTARY',
  'ZERO-TRACE GRIEVANCES',
  'SEASONAL POINTS LEDGER',
] as const;

const MANIFESTO_PILLARS = [
  {
    index: '01',
    title: 'Proof over attendance sheets',
    body: 'GitHub commits, HackTheBox machine roots, Codeforces ratings, and faculty-verified certificates compile into one public dossier.',
  },
  {
    index: '02',
    title: 'Fairness across every batch',
    body: 'House and individual leaderboards reset each academic term so first-year students compete on equal footing with seniors.',
  },
  {
    index: '03',
    title: 'Trust without surveillance',
    body: 'Recruiters verify SHA-256 credential hashes on Polygon Amoy with zero PII on-chain, while grievances strip every trace of identity.',
  },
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

const EASE_OUT_CURVE: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const ModernLanding: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  const staggerProps = (step: number) =>
    prefersReducedMotion
      ? {
          initial: { opacity: 1, y: 0 },
          animate: { opacity: 1, y: 0 },
        }
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.38,
            delay: step * 0.05,
            ease: EASE_OUT_CURVE,
          },
        };

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md"
      >
        Skip to main content
      </a>

      <NotchNavbar />

      <main id="main-content" tabIndex={-1} className="w-full flex-1 outline-none">
        {/* 1. TWO26 STUDIO HERO (Warm Blush Canvas) */}
        <section className="relative overflow-hidden bg-[var(--canvas-blush)] pt-28 pb-16 sm:pt-32 md:pt-36 md:pb-24">
          <DotGridPattern
            cellSize={24}
            dotRadius={1.1}
            fadeEdges
            className="mx-auto max-w-7xl px-4 sm:px-6"
          >
            <div className="flex flex-col items-center text-center">
              {/* Tilted Studio Sticker Cluster */}
              <motion.div
                {...staggerProps(0)}
                className="mb-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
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
              </motion.div>

              {/* Monumental Crimson Pro Display Headline */}
              <motion.h1
                {...staggerProps(1)}
                className="font-display-condensed max-w-5xl text-[clamp(3.35rem,8.6vw,7.2rem)] font-bold tracking-[-0.028em] leading-[0.96] text-foreground"
              >
                <span className="block">Skill is earned.</span>
                <span className="mt-1 block">
                  <span className="italic text-[#FF5400]">Effort</span> is{' '}
                  <AnnotatedText variant="wavy" color="#FF5400">
                    <span className="text-foreground">visible.</span>
                  </AnnotatedText>
                </span>
              </motion.h1>

              {/* Crisp Human Subhead (55–62ch, zero AI clichés) */}
              <motion.p
                {...staggerProps(2)}
                className="mx-auto mt-6 max-w-[59ch] text-base sm:text-lg md:text-xl font-medium leading-relaxed text-foreground/80 [text-wrap:pretty]"
              >
                The department platform for Sri Eshwar cybersecurity students. Sync live GitHub, HackTheBox, and Codeforces work, compete across Red, Blue, Green, and Purple houses, trade earned points for On-Duty passes, and verify credentials on Polygon Amoy.
              </motion.p>

              {/* Signature Two26 Action Pills (Always 100% opaque for instant Light & Dark contrast) */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 1, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.26, ease: EASE_OUT_CURVE }}
                className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
              >
                <Two26ActionPill to="/login" variant="ink" size="lg">
                  Enter your dossier
                </Two26ActionPill>
                <Two26ActionPill to="/leaderboard" variant="surface" size="lg">
                  View live standings
                </Two26ActionPill>
              </motion.div>

              {/* 3-Mode Live Department Preview */}
              <motion.div
                {...staggerProps(4)}
                className="mt-14 w-full max-w-6xl md:mt-16"
              >
                <HeroLeaderboardMockup />
              </motion.div>
            </div>
          </DotGridPattern>
        </section>

        {/* 2. CURVED RIBBON TRANSITION (Blush -> Alabaster Paper) */}
        <div className="relative z-20 -my-8 bg-gradient-to-b from-[var(--canvas-blush)] via-background to-background py-2 sm:-my-10">
          <Two26RibbonMarquee items={RIBBON_ITEMS} />
        </div>

        {/* 3. EDITORIAL MANIFESTO SECTION */}
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-12 sm:px-6 md:pt-24 md:pb-16">
          <div className="mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
              <span className="size-2 rounded-full bg-[#FF5400]" aria-hidden="true" />
              WHY CRYPTID EXISTS
            </span>

            <h2 className="mt-4 font-display-condensed text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.02] tracking-[-0.025em] text-foreground">
              Attendance sheets say nothing about who can{' '}
              <AnnotatedText variant="underline" color="#FF5400">
                <span className="italic text-[#FF5400]">actually</span> secure a system.
              </AnnotatedText>
            </h2>

            <p className="mx-auto mt-6 max-w-[60ch] text-base sm:text-lg leading-relaxed text-muted-foreground [text-wrap:pretty]">
              Students spend hundreds of hours solving weekend CTFs, rooting HackTheBox machines, grinding competitive programming ratings, and earning security certifications in silence. Cryptid turns that effort into verifiable department recognition without email chains or manual spreadsheets.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {MANIFESTO_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="rounded-3xl border border-border bg-card p-6"
              >
                <span className="font-mono text-xs font-bold text-[#FF5400] tabular-nums">
                  {pillar.index} / PRINCIPLE
                </span>
                <h3 className="mt-2 font-sans text-lg font-bold text-foreground">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. 4-HOUSE CYBER ARCHITECTURE */}
        <HousesShowcase />

        {/* 5. MULTI-PLATFORM TELEMETRY & SWAPY CAPABILITIES BENTO */}
        <SwapyFeatures />

        {/* 6. CONVERSATIONAL BUBBLE FAQ */}
        <section
          id="faq"
          className="mx-auto max-w-5xl px-4 py-20 sm:px-6 md:py-28"
        >
          <div className="mb-12 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FF5400]">
                FREQUENTLY ASKED QUESTIONS
              </span>
              <h2 className="mt-2 font-display-condensed text-4xl sm:text-5xl md:text-6xl font-bold text-foreground">
                Things you <span className="italic text-[#FF5400]">might</span> ask.
              </h2>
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

        {/* 7. DEPARTMENT BUILDERS */}
        <ContributorsSection />
      </main>

      <Footer />
    </div>
  );
};
