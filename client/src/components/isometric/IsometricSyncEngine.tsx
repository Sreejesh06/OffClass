import { useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  ISO_STUDIO_STYLES,
  cx,
  handleNodeKeyDown,
  isoBoxFaces,
  isoGridPaths,
  isoPath,
  isoPoint,
  isoPoly,
  isoPyramidFaces,
  type Point3D,
} from './iso-math';

export type SyncPlatformId =
  | 'GITHUB'
  | 'HTB'
  | 'CODEFORCES'
  | 'THM'
  | 'LEETCODE'
  | 'GFG';

export interface IsometricSyncEngineProps {
  activePlatform?: string;
  onSelectPlatform?: (platform: string) => void;
  syncedPlatforms?: string[];
  className?: string;
}

interface SatelliteNodeSpec {
  readonly id: SyncPlatformId;
  readonly name: string;
  readonly shortCode: string;
  readonly categoryBadge: string;
  readonly proofMetrics: string;
  readonly ledgerRule: string;
  readonly center: readonly [number, number];
  readonly conduitWaypoints: readonly Point3D[];
}

const PLATFORM_ALIASES: Record<string, SyncPlatformId> = {
  github: 'GITHUB',
  gh: 'GITHUB',
  htb: 'HTB',
  hackthebox: 'HTB',
  'hack-the-box': 'HTB',
  codeforces: 'CODEFORCES',
  cf: 'CODEFORCES',
  thm: 'THM',
  tryhackme: 'THM',
  'try-hack-me': 'THM',
  leetcode: 'LEETCODE',
  lc: 'LEETCODE',
  gfg: 'GFG',
  geeksforgeeks: 'GFG',
  'geeks-for-geeks': 'GFG',
};

function normalizePlatformId(raw?: string | null): SyncPlatformId | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  return PLATFORM_ALIASES[cleaned] ?? null;
}

/**
 * 6 outer satellite pads arranged symmetrically around Central Dossier & Seasonal Ledger (0,0),
 * ordered strictly back-to-front by isometric depth (x + y):
 *  - Depth -160: GITHUB (-170, +10), HTB (+10, -170)
 *  - Depth  -40: CODEFORCES (-155, +115), THM (+115, -155)
 *  - Depth    0: CENTRAL VERIFIED DOSSIER & SEASONAL LEDGER (0, 0)
 *  - Depth +160: LEETCODE (-10, +170), GFG (+170, -10)
 */
const SATELLITE_NODES: readonly SatelliteNodeSpec[] = [
  {
    id: 'GITHUB',
    name: 'GitHub',
    shortCode: 'GH',
    categoryBadge: 'OPEN SOURCE & CODE',
    proofMetrics: 'Commits, Public Repos & 365d Contributions',
    ledgerRule: 'Daily commit deltas feed the 365-day Dossier Heatmap + Seasonal Engineering Ledger.',
    center: [-170, 10],
    conduitWaypoints: [
      [-136, 10, 6],
      [-68, 10, 6],
      [-68, 0, 6],
      [-38, 0, 6],
    ],
  },
  {
    id: 'HTB',
    name: 'HackTheBox',
    shortCode: 'HTB',
    categoryBadge: 'OFFENSIVE LABS',
    proofMetrics: 'Owned Root/User Boxes, Respect & Global Rank',
    ledgerRule: 'Public HTB profile machine owns & rank tiers convert into verified Offensive House points.',
    center: [10, -170],
    conduitWaypoints: [
      [10, -136, 6],
      [10, -68, 6],
      [0, -68, 6],
      [0, -38, 6],
    ],
  },
  {
    id: 'CODEFORCES',
    name: 'Codeforces',
    shortCode: 'CF',
    categoryBadge: 'COMPETITIVE ALGORITHMS',
    proofMetrics: 'Contest Rating, Max Tier & Rated Solves',
    ledgerRule: 'Live contest rating milestones & problem solves sync directly to competitive standing.',
    center: [-155, 115],
    conduitWaypoints: [
      [-121, 115, 6],
      [-78, 115, 6],
      [-78, 24, 6],
      [-38, 24, 6],
    ],
  },
  {
    id: 'THM',
    name: 'TryHackMe',
    shortCode: 'THM',
    categoryBadge: 'CYBER RANGE ROOMS',
    proofMetrics: 'Completed Rooms, Badges & Streak Rank',
    ledgerRule: 'Defensive & offensive room completions credit foundational skill tracks per semester.',
    center: [115, -155],
    conduitWaypoints: [
      [115, -121, 6],
      [115, -78, 6],
      [24, -78, 6],
      [24, -38, 6],
    ],
  },
  {
    id: 'LEETCODE',
    name: 'LeetCode',
    shortCode: 'LC',
    categoryBadge: 'DSA & PROBLEM SOLVING',
    proofMetrics: 'Easy / Medium / Hard Solved & Contest Rank',
    ledgerRule: 'Difficulty-weighted problem completions verify interview readiness on the public dossier.',
    center: [-10, 170],
    conduitWaypoints: [
      [-10, 136, 6],
      [-10, 68, 6],
      [0, 68, 6],
      [0, 38, 6],
    ],
  },
  {
    id: 'GFG',
    name: 'GeeksforGeeks',
    shortCode: 'GFG',
    categoryBadge: 'CS FUNDAMENTALS',
    proofMetrics: 'Coding Score, Problems Solved & POTD Streak',
    ledgerRule: 'Consistent POTD streaks and CS practice scores prevent student inactivity drift.',
    center: [170, -10],
    conduitWaypoints: [
      [136, -10, 6],
      [68, -10, 6],
      [68, 0, 6],
      [38, 0, 6],
    ],
  },
];

export function IsometricSyncEngine({
  activePlatform,
  onSelectPlatform,
  syncedPlatforms = [],
  className,
}: IsometricSyncEngineProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [internalPlatform, setInternalPlatform] = useState<SyncPlatformId>('GITHUB');
  const [hoveredPlatform, setHoveredPlatform] = useState<SyncPlatformId | null>(null);

  const syncedSet = useMemo(() => {
    const set = new Set<SyncPlatformId>();
    for (const item of syncedPlatforms) {
      const normalized = normalizePlatformId(item);
      if (normalized) set.add(normalized);
    }
    return set;
  }, [syncedPlatforms]);

  const controlledId = normalizePlatformId(activePlatform);
  const selectedId = controlledId ?? internalPlatform;
  const highlightedId = hoveredPlatform ?? selectedId;

  const activeSpec =
    SATELLITE_NODES.find((n) => n.id === highlightedId) ?? SATELLITE_NODES[0]!;

  const selectNode = (id: SyncPlatformId) => {
    setInternalPlatform(id);
    onSelectPlatform?.(id);
  };

  const ox = 440;
  const oy = 224;
  const floorGrid = isoGridPaths(-235, 235, -235, 235, 38, 0, ox, oy);

  // Central Verified Student Dossier & Seasonal Ledger Plinth around (0, 0)
  const hubBase = isoBoxFaces(-48, -48, 0, 96, 96, 12, ox, oy);
  const hubPermanentVault = isoBoxFaces(-34, -34, 12, 68, 68, 18, ox, oy);
  const hubVermilionBand = isoBoxFaces(-36, -36, 30, 72, 72, 6, ox, oy);
  const hubSeasonalLedger = isoBoxFaces(-26, -26, 36, 52, 52, 22, ox, oy);
  const hubBeacon = isoPyramidFaces(0, 0, 58, 15, 78, ox, oy);
  const hubLabelPos = isoPoint(0, 52, 0, ox, oy);

  const renderSatellite = (node: SatelliteNodeSpec) => {
    const [cx3, cy3] = node.center;
    const isHighlighted = highlightedId === node.id;
    const isSynced = syncedSet.has(node.id);
    const pad = isoBoxFaces(cx3 - 34, cy3 - 34, 0, 68, 68, 11, ox, oy);
    const focusRing = isoPoly(
      [
        [cx3 - 40, cy3 - 40, 1],
        [cx3 + 40, cy3 - 40, 1],
        [cx3 + 40, cy3 + 40, 1],
        [cx3 - 40, cy3 + 40, 1],
      ],
      ox,
      oy,
    );

    const statusDot = isoPoint(cx3 + 22, cy3 + 22, 12, ox, oy);
    const isTopHalf = cx3 + cy3 < 0;
    const labelAnchor = isTopHalf
      ? isoPoint(cx3, cy3 - 36, 42, ox, oy)
      : isoPoint(cx3, cy3 + 38, 0, ox, oy);

    return (
      <g
        key={node.id}
        role="button"
        tabIndex={0}
        aria-pressed={selectedId === node.id}
        aria-label={`${node.name} telemetry pad (${isSynced ? 'Synced' : 'Available'}). ${node.proofMetrics}`}
        data-active={isHighlighted}
        className="iso-node"
        onClick={() => selectNode(node.id)}
        onMouseEnter={() => setHoveredPlatform(node.id)}
        onMouseLeave={() => setHoveredPlatform(null)}
        onFocus={() => selectNode(node.id)}
        onKeyDown={(e) => handleNodeKeyDown(e, () => selectNode(node.id))}
      >
        <polygon points={pad.shadow} fill="var(--iso-shadow)" />
        <polygon
          points={focusRing}
          fill="none"
          stroke="var(--iso-vermilion)"
          strokeWidth="2"
          strokeDasharray="4 3"
          className="iso-focus-ring"
        />

        {/* Satellite Isometric Plinth */}
        <polygon
          points={pad.top}
          fill="var(--iso-plinth-top)"
          stroke={isHighlighted ? 'var(--iso-vermilion)' : isSynced ? 'var(--iso-emerald)' : 'var(--iso-stroke)'}
          strokeWidth={isHighlighted ? '1.85' : '1.35'}
          strokeLinejoin="round"
        />
        <polygon points={pad.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
        <polygon points={pad.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

        {/* Bespoke Isometric Micro-Architecture per Platform */}
        {node.id === 'GITHUB' && (() => {
          // Stepped Commit Matrix Cubes
          const c1 = isoBoxFaces(cx3 - 18, cy3 - 18, 11, 14, 14, 12, ox, oy);
          const c2 = isoBoxFaces(cx3 + 2, cy3 - 18, 11, 14, 14, 22, ox, oy);
          const c3 = isoBoxFaces(cx3 - 18, cy3 + 2, 11, 14, 14, 18, ox, oy);
          const c4 = isoBoxFaces(cx3 + 2, cy3 + 2, 11, 14, 14, 28, ox, oy);
          return (
            <g>
              {[c1, c2, c3, c4].map((cube, idx) => (
                <g key={idx}>
                  <polygon
                    points={cube.top}
                    fill={idx === 3 && isHighlighted ? 'var(--iso-vermilion)' : idx >= 2 ? 'var(--iso-ink-top)' : 'var(--iso-obj-top)'}
                    stroke="var(--iso-stroke)"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <polygon points={cube.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
                  <polygon points={cube.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
                </g>
              ))}
            </g>
          );
        })()}

        {node.id === 'HTB' && (() => {
          // Penetration Target Cube + Root Flag Beacon
          const box = isoBoxFaces(cx3 - 16, cy3 - 16, 11, 32, 32, 26, ox, oy);
          const rootSpire = isoPyramidFaces(cx3, cy3, 37, 10, 50, ox, oy);
          return (
            <g>
              <polygon points={box.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={box.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={box.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon
                points={rootSpire.leftFace}
                fill={isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-emerald)'}
                stroke="var(--iso-stroke)"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <polygon
                points={rootSpire.rightFace}
                fill={isHighlighted ? '#CC4300' : 'var(--iso-emerald)'}
                fillOpacity="0.78"
                stroke="var(--iso-stroke)"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </g>
          );
        })()}

        {node.id === 'CODEFORCES' && (() => {
          // 3 Competitive Rating Podium Bars
          const bar1 = isoBoxFaces(cx3 - 20, cy3 - 10, 11, 11, 20, 14, ox, oy);
          const bar2 = isoBoxFaces(cx3 - 5, cy3 - 10, 11, 11, 20, 24, ox, oy);
          const bar3 = isoBoxFaces(cx3 + 10, cy3 - 10, 11, 11, 20, 34, ox, oy);
          return (
            <g>
              {[bar1, bar2, bar3].map((bar, idx) => (
                <g key={idx}>
                  <polygon
                    points={bar.top}
                    fill={idx === 2 ? 'var(--iso-vermilion)' : 'var(--iso-obj-top)'}
                    stroke="var(--iso-stroke)"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                  <polygon points={bar.left} fill={idx === 2 && isHighlighted ? '#E04800' : 'var(--iso-obj-left)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points={bar.right} fill={idx === 2 && isHighlighted ? '#BA3B00' : 'var(--iso-obj-right)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                </g>
              ))}
            </g>
          );
        })()}

        {node.id === 'THM' && (() => {
          // Cyber Range Lab Terminal + Bastion Shield Slab
          const lab = isoBoxFaces(cx3 - 18, cy3 - 16, 11, 36, 22, 20, ox, oy);
          const shield = isoBoxFaces(cx3 - 12, cy3 + 8, 11, 24, 8, 28, ox, oy);
          return (
            <g>
              <polygon points={lab.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={lab.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={lab.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

              <polygon points={shield.top} fill={isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-obj-top)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={shield.left} fill={isHighlighted ? '#E04800' : 'var(--iso-obj-left)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={shield.right} fill={isHighlighted ? '#BA3B00' : 'var(--iso-obj-right)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
            </g>
          );
        })()}

        {node.id === 'LEETCODE' && (() => {
          // Algorithm Tree Nodes (2 child blocks + elevated root node)
          const leftChild = isoBoxFaces(cx3 - 20, cy3 - 8, 11, 16, 16, 14, ox, oy);
          const rightChild = isoBoxFaces(cx3 + 4, cy3 - 8, 11, 16, 16, 14, ox, oy);
          const rootNode = isoBoxFaces(cx3 - 9, cy3 - 9, 28, 18, 18, 16, ox, oy);
          return (
            <g>
              {[leftChild, rightChild].map((child, idx) => (
                <g key={idx}>
                  <polygon points={child.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
                  <polygon points={child.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
                  <polygon points={child.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
                </g>
              ))}
              <polygon points={rootNode.top} fill={isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-ink-top)'} stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={rootNode.left} fill={isHighlighted ? '#E04800' : 'var(--iso-ink-left)'} stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={rootNode.right} fill={isHighlighted ? '#BA3B00' : 'var(--iso-ink-right)'} stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            </g>
          );
        })()}

        {node.id === 'GFG' && (() => {
          // Twin DSA Archive Columns + Connecting Bridge
          const colA = isoBoxFaces(cx3 - 18, cy3 - 14, 11, 14, 28, 24, ox, oy);
          const colB = isoBoxFaces(cx3 + 4, cy3 - 14, 11, 14, 28, 24, ox, oy);
          const cap = isoBoxFaces(cx3 - 18, cy3 - 14, 35, 36, 28, 6, ox, oy);
          return (
            <g>
              {[colA, colB].map((col, idx) => (
                <g key={idx}>
                  <polygon points={col.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points={col.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points={col.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                </g>
              ))}
              <polygon points={cap.top} fill={isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-obj-top)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={cap.left} fill={isHighlighted ? '#E04800' : 'var(--iso-obj-left)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={cap.right} fill={isHighlighted ? '#BA3B00' : 'var(--iso-obj-right)'} stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
            </g>
          );
        })()}

        {/* Synced / Active LED Dot on Plinth Corner */}
        <circle
          cx={statusDot.x}
          cy={statusDot.y}
          r="3.2"
          fill={isSynced ? 'var(--iso-emerald)' : isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-stroke-soft)'}
        />

        {/* Satellite Caption Pill */}
        <g transform={`translate(${labelAnchor.x}, ${isTopHalf ? labelAnchor.y - 10 : labelAnchor.y + 17})`}>
          <rect
            x="-56"
            y="-10"
            width="112"
            height="20"
            rx="6"
            fill="var(--iso-label-bg)"
            stroke={isHighlighted ? 'var(--iso-vermilion)' : isSynced ? 'var(--iso-emerald)' : 'var(--iso-stroke-soft)'}
            strokeWidth="1.2"
          />
          <circle
            cx="-43"
            cy="0"
            r="3"
            fill={isSynced ? 'var(--iso-emerald)' : isHighlighted ? 'var(--iso-vermilion)' : 'var(--iso-stroke-soft)'}
          />
          <text
            x="5"
            y="3.2"
            textAnchor="middle"
            fontSize="9.2"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="700"
            fill="var(--iso-label-ink)"
          >
            {node.name.toUpperCase()}
          </text>
        </g>
      </g>
    );
  };

  // Strict painter's order: back row (-160), mid row (-40), central hub (0), front row (+160)
  const backSatellites = SATELLITE_NODES.slice(0, 2);
  const midSatellites = SATELLITE_NODES.slice(2, 4);
  const frontSatellites = SATELLITE_NODES.slice(4, 6);
  const isActiveSynced = syncedSet.has(activeSpec.id);

  return (
    <div
      className={cx(
        'iso-studio-root w-full rounded-2xl border border-border bg-[var(--iso-canvas-bg)] text-foreground overflow-hidden select-none',
        className,
      )}
    >
      <style>{ISO_STUDIO_STYLES}</style>

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block size-2 rounded-full bg-[#FF5400]" aria-hidden="true" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            6-Node Proof-of-Work Telemetry Engine
          </span>
        </div>

        <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
          {syncedSet.size > 0 ? `${syncedSet.size} / 6 PLATFORMS LINKED` : '6 VERIFIED TELEMETRY FEEDS'}
        </span>
      </div>

      {/* Isometric 6-Satellite Stage */}
      <div className="relative w-full bg-[var(--iso-stage-well)]">
        <svg
          viewBox="65 28 750 385"
          className="w-full h-auto max-h-[390px] block"
          role="group"
          aria-label="Interactive 6-platform isometric telemetry hub feeding student dossier and seasonal ledger"
        >
          {/* Blueprint Grid */}
          <path d={floorGrid} fill="none" stroke="var(--iso-grid-line)" strokeWidth="1" />

          {/* 6 Isometric Signal Conduits into Central Dossier */}
          {SATELLITE_NODES.map((node) => {
            const isHighlighted = highlightedId === node.id;
            const isSynced = syncedSet.has(node.id);
            const pathD = isoPath(node.conduitWaypoints, ox, oy);
            return (
              <g key={`track-${node.id}`} aria-hidden="true">
                <path
                  d={pathD}
                  fill="none"
                  stroke={
                    isHighlighted
                      ? 'var(--iso-vermilion)'
                      : isSynced
                        ? 'var(--iso-emerald)'
                        : 'var(--iso-conduit-idle)'
                  }
                  strokeWidth={isHighlighted ? '2.8' : isSynced ? '2' : '1.5'}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {isHighlighted && !prefersReducedMotion && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    className="iso-pulse-line"
                  />
                )}
              </g>
            );
          })}

          {/* Back & Mid Satellites */}
          {backSatellites.map(renderSatellite)}
          {midSatellites.map(renderSatellite)}

          {/* Central Verified Student Dossier & Seasonal Ledger Plinth */}
          <g aria-hidden="true">
            <polygon points={hubBase.shadow} fill="var(--iso-shadow)" />
            <polygon points={hubBase.top} fill="var(--iso-plinth-top)" stroke="var(--iso-stroke)" strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points={hubBase.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points={hubBase.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.4" strokeLinejoin="round" />

            {/* Permanent Proof-of-Work Vault Layer */}
            <polygon points={hubPermanentVault.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={hubPermanentVault.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={hubPermanentVault.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Two26 Vermilion Normalization Coupling Ring */}
            <polygon points={hubVermilionBand.top} fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points={hubVermilionBand.left} fill="#E04800" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points={hubVermilionBand.right} fill="#BA3B00" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

            {/* Seasonal Term Points Ledger Layer */}
            <polygon points={hubSeasonalLedger.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={hubSeasonalLedger.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={hubSeasonalLedger.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Dossier Beacon */}
            <polygon points={hubBeacon.leftFace} fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={hubBeacon.rightFace} fill="#CC4300" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            <g transform={`translate(${hubLabelPos.x}, ${hubLabelPos.y + 14})`}>
              <rect
                x="-68"
                y="-10"
                width="136"
                height="20"
                rx="5.5"
                fill="var(--iso-label-bg)"
                stroke="var(--iso-vermilion)"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3.2"
                textAnchor="middle"
                fontSize="8.6"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                letterSpacing="0.05em"
                fill="var(--iso-vermilion)"
              >
                DOSSIER & LEDGER
              </text>
            </g>
          </g>

          {/* Front Satellites */}
          {frontSatellites.map(renderSatellite)}
        </svg>
      </div>

      {/* Bottom Interactive Platform Selector Pills & Telemetry Readout */}
      <div className="border-t border-border bg-[var(--iso-canvas-bg)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Telemetry Platforms">
          {SATELLITE_NODES.map((node) => {
            const isSelected = highlightedId === node.id;
            const isSynced = syncedSet.has(node.id);
            return (
              <button
                key={node.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectNode(node.id)}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums',
                  'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                  isSelected
                    ? 'border-[#FF5400] bg-[#FF5400] text-white'
                    : 'border-border bg-secondary/60 text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{
                    backgroundColor: isSelected
                      ? '#FFFFFF'
                      : isSynced
                        ? 'var(--iso-emerald)'
                        : 'currentColor',
                  }}
                />
                <span>{node.name}</span>
              </button>
            );
          })}
        </div>

        {/* Active Platform Synced Metrics Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center rounded-xl border border-border bg-muted/35 px-4 py-3">
          <div className="md:col-span-7">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-bold text-sm text-foreground">{activeSpec.name}</span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary text-muted-foreground">
                {activeSpec.categoryBadge}
              </span>
              {isActiveSynced && (
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  SYNCED
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{activeSpec.ledgerRule}</p>
          </div>

          <div className="md:col-span-5 rounded-lg border border-border bg-[var(--iso-canvas-bg)] px-3 py-2 font-mono text-xs tabular-nums">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
              INGESTED PROOF METRICS
            </div>
            <div className="text-xs font-semibold text-foreground">{activeSpec.proofMetrics}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
