import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  AnnotatedText,
  DotGridPattern,
  Two26ActionPill,
  Two26StickerPill,
} from '@/components/opensourceui';
import {
  BadgeCheckIcon,
  QrCodeScanIcon,
  ShieldCheckIcon,
} from '@/components/icons/huge';
import { LineMaskReveal } from './LineMaskReveal';
import { usePrefersReducedMotion } from './useLandingLenis';

gsap.registerPlugin(ScrollTrigger);

const NOTARY_GUARANTEES = [
  {
    label: 'Deterministic Digest',
    value: 'SHA-256',
  },
  {
    label: 'Settlement Network',
    value: 'Polygon Amoy',
  },
  {
    label: 'Student PII On-Chain',
    value: '0 Bytes',
  },
  {
    label: 'Login Required to Audit',
    value: 'None',
  },
] as const;

/**
 * `lenis.dev` Section 3 / FreeFrontend `clip-path` Expanding Portal Callout.
 * Scrubs smoothly on GPU compositor from:
 *   `clip-path: inset(8% 10% 8% 10% round 36px)` + `scale(0.95)`
 * to:
 *   `clip-path: inset(0% 0% 0% 0% round 28px)` + `scale(1)`
 * as the callout enters the viewport.
 */
export function ClipPortalCallout() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const triggerRef = useRef<HTMLElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const portalEl = portalRef.current;
    const triggerEl = triggerRef.current;
    if (!portalEl || !triggerEl) return;

    if (prefersReducedMotion) {
      portalEl.style.clipPath = 'none';
      portalEl.style.transform = 'none';
      return;
    }

    const applyFrame = (p: number) => {
      const clamped = Math.max(0, Math.min(1, p));
      const inv = 1 - clamped;
      const insetY = inv * 8;
      const insetX = inv * 10;
      const radius = 28 + inv * 8;
      const scale = 0.95 + clamped * 0.05;

      portalEl.style.clipPath = `inset(${insetY.toFixed(3)}% ${insetX.toFixed(3)}% ${insetY.toFixed(3)}% ${insetX.toFixed(3)}% round ${radius.toFixed(2)}px)`;
      portalEl.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`;
    };

    applyFrame(0);

    const state = { progress: 0 };
    const tween = gsap.to(state, {
      progress: 1,
      ease: 'none',
      onUpdate: () => {
        applyFrame(state.progress);
      },
      scrollTrigger: {
        trigger: triggerEl,
        start: 'top 90%',
        end: 'top 30%',
        scrub: 0.45,
        invalidateOnRefresh: true,
      },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      portalEl.style.clipPath = '';
      portalEl.style.transform = '';
    };
  }, [prefersReducedMotion]);

  return (
    <section
      ref={triggerRef}
      data-slot="clip-portal-callout"
      className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 md:py-16"
    >
      <div
        ref={portalRef}
        className="overflow-hidden rounded-[28px] border border-[#2A2523] bg-[#0F0E0D] text-[#F4EFEA] shadow-matte-lg will-change-[transform,clip-path] dark:border-border dark:bg-[#181615]"
      >
        <DotGridPattern
          cellSize={24}
          dotRadius={1.05}
          fadeEdges
          patternClassName="text-white/[0.11]"
          className="px-6 py-14 sm:px-10 sm:py-18 md:px-16 md:py-22"
        >
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <div className="mb-6 flex flex-wrap items-center justify-center gap-2.5">
              <Two26StickerPill
                tone="vermilion"
                tilt="left"
                icon={<ShieldCheckIcon size={14} />}
              >
                Immutable Notary Protocol
              </Two26StickerPill>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#F4EFEA]">
                <QrCodeScanIcon size={14} className="text-[#FF5400]" />
                <span>Recruiter-Ready Audit</span>
              </span>
            </div>

            <LineMaskReveal
              as="h2"
              maskAllowance="annotated"
              className="font-display-condensed text-3xl font-bold leading-[1.03] tracking-[-0.025em] text-white sm:text-5xl md:text-6xl"
              lines={[
                'Verify any SECE credential',
                'directly on Polygon Amoy —',
                <span key="portal-line-3">
                  <AnnotatedText variant="wavy" color="#FF5400">
                    <span className="italic text-[#FF5400]">zero trust</span>
                  </AnnotatedText>{' '}
                  required.
                </span>,
              ]}
            />

            <p className="mx-auto mt-6 max-w-[58ch] text-base leading-relaxed text-[#D5CDC6] sm:text-lg [text-wrap:pretty]">
              Hiring teams and partner labs never have to take a resume screenshot on faith. Paste any Cryptid credential UUID to compare our campus SHA-256 digest against the anchored Polygon Amoy contract in real time.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Two26ActionPill to="/verify" variant="vermilion" size="lg">
                Verify a credential
              </Two26ActionPill>
              <Two26ActionPill
                to="/houses"
                variant="surface"
                size="lg"
                className="border-white/20 bg-white/10 text-white hover-fine:hover:border-[#FF5400]"
              >
                Explore 4 houses
              </Two26ActionPill>
            </div>

            {/* 4-Column Cryptographic Notary Guarantee Strip */}
            <div className="mt-12 grid w-full grid-cols-2 gap-3 border-t border-white/12 pt-8 sm:grid-cols-4">
              {NOTARY_GUARANTEES.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A39B94]">
                    <BadgeCheckIcon size={13} className="text-[#FF5400]" />
                    <span>{item.label}</span>
                  </div>
                  <p className="mt-1 font-mono text-sm font-bold text-white sm:text-base tabular-nums">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </DotGridPattern>
      </div>
    </section>
  );
}
