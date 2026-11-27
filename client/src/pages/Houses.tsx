import type React from 'react';
import { HousesShowcase } from '../components/HousesShowcase';
import {
  AnnotatedText,
  DotGridPattern,
  Two26ActionPill,
  Two26StickerPill,
} from '@/components/opensourceui';
import { ShieldCheckIcon } from '@/components/icons/huge';

export const Houses: React.FC = () => {
  return (
    <div className="w-full font-sans">
      {/* Studio Page Header */}
      <div className="mx-auto max-w-7xl px-4 pt-2 sm:px-6">
        <DotGridPattern
          cellSize={22}
          dotRadius={1.1}
          fadeEdges
          className="rounded-[32px] border border-border bg-[var(--canvas-blush)] px-6 py-10 sm:px-10 md:py-14"
        >
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Two26StickerPill tone="ink" tilt="left" dotColor="#FF5400">
                  Specialization Architecture
                </Two26StickerPill>
                <Two26StickerPill
                  tone="surface"
                  tilt="right"
                  icon={<ShieldCheckIcon size={14} className="text-[#FF5400]" />}
                >
                  Red • Blue • Green • Purple
                </Two26StickerPill>
              </div>

              <h1 className="font-display-condensed text-5xl sm:text-6xl md:text-7xl font-bold leading-[0.96] tracking-[-0.028em] text-foreground">
                Four houses,{' '}
                <span className="italic text-[#FF5400]">distinct</span>{' '}
                <AnnotatedText variant="wavy" color="#FF5400">
                  craft.
                </AnnotatedText>
              </h1>

              <p className="max-w-[60ch] text-base sm:text-lg font-medium leading-relaxed text-foreground/80 [text-wrap:pretty]">
                Every cybersecurity student is placed into an operational house matching their technical focus—from offensive adversary simulation and SOC defense to DevSecOps engineering and strategic threat intelligence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Two26ActionPill to="/leaderboard" variant="ink" size="md">
                View House standings
              </Two26ActionPill>
              <Two26ActionPill to="/opportunities" variant="surface" size="md">
                Find CTF &amp; lab teams
              </Two26ActionPill>
            </div>
          </div>
        </DotGridPattern>
      </div>

      {/* Interactive 4-House Topology + Canonical Curricula */}
      <HousesShowcase hideHeader />
    </div>
  );
};
