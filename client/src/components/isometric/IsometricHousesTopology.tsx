import { useState } from 'react';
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
} from './iso-math';

export type HouseId = 'red' | 'blue' | 'green' | 'purple';

export interface IsometricHousesTopologyProps {
  activeHouse?: HouseId;
  onSelectHouse?: (house: HouseId) => void;
  houseScores?: Partial<Record<HouseId, number>>;
  className?: string;
}

interface HouseQuadrantSpec {
  readonly id: HouseId;
  readonly name: string;
  readonly mascot: string;
  readonly title: string;
  readonly motto: string;
  readonly accent: string;
  readonly architectureLabel: string;
  readonly focusDomains: readonly string[];
  readonly center: readonly [number, number];
}

/**
 * Coordinates placed symmetrically in the 4 screen quadrants around (0, 0):
 *  - Red    (-158, +34): Upper-Left quadrant  (depth x+y = -124)
 *  - Blue   (+34, -158): Upper-Right quadrant (depth x+y = -124)
 *  - Core   (0, 0):      Central Cryptid Obelisk (depth x+y = 0)
 *  - Green  (-34, +158): Lower-Left quadrant  (depth x+y = +124)
 *  - Purple (+158, -34): Lower-Right quadrant (depth x+y = +124)
 * Zero occlusion with central core and strict back-to-front painter's depth order!
 */
const HOUSE_QUADRANTS: readonly HouseQuadrantSpec[] = [
  {
    id: 'red',
    name: 'Red House',
    mascot: 'Lion',
    title: 'Offensive Force',
    motto: 'Find. Break. Improve.',
    accent: '#E11D48',
    architectureLabel: 'Breach Vector Prism & Exploit Lab',
    focusDomains: ['Penetration Testing', 'Exploit Dev', 'Red Team Ops', 'Web & AD Security'],
    center: [-158, 34],
  },
  {
    id: 'blue',
    name: 'Blue House',
    mascot: 'Wolf',
    title: 'Defensive Shield',
    motto: 'Detect. Defend. Stay Ahead.',
    accent: '#2563EB',
    architectureLabel: 'SOC Bastion & SIEM Telemetry Tower',
    focusDomains: ['SIEM & Log Triage', 'Threat Hunting', 'Incident Response', 'Digital Forensics'],
    center: [34, -158],
  },
  {
    id: 'green',
    name: 'Green House',
    mascot: 'Phoenix',
    title: 'Innovation Engine',
    motto: 'Build. Research. Create.',
    accent: '#059669',
    architectureLabel: 'DevSecOps Build Forge & Crypto Core',
    focusDomains: ['Secure Coding & AppSec', 'Cloud & Containers', 'Applied Cryptography', 'AI Security'],
    center: [-34, 158],
  },
  {
    id: 'purple',
    name: 'Purple House',
    mascot: 'Panther',
    title: 'Strategic Mind',
    motto: 'Analyse. Solve. Lead.',
    accent: '#7C3AED',
    architectureLabel: 'OSINT Radar Array & GRC Command Bridge',
    focusDomains: ['OSINT & Threat Intel', 'GRC & Policy', 'Risk Analysis', 'Security Strategy'],
    center: [158, -34],
  },
];

export function IsometricHousesTopology({
  activeHouse,
  onSelectHouse,
  houseScores,
  className,
}: IsometricHousesTopologyProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [internalHouse, setInternalHouse] = useState<HouseId>('red');
  const [hoveredHouse, setHoveredHouse] = useState<HouseId | null>(null);

  const selectedHouse = activeHouse ?? internalHouse;
  const highlightedHouse = hoveredHouse ?? selectedHouse;
  const activeSpec =
    HOUSE_QUADRANTS.find((q) => q.id === highlightedHouse) ?? HOUSE_QUADRANTS[0]!;

  const selectQuadrant = (house: HouseId) => {
    setInternalHouse(house);
    onSelectHouse?.(house);
  };

  const ox = 440;
  const oy = 216;
  const floorGrid = isoGridPaths(-230, 230, -230, 230, 38, 0, ox, oy);

  // Conduits along pure X / Y isometric axes from each House plinth into Central Obelisk (0, 0)
  const conduits: Record<HouseId, string> = {
    red: isoPath(
      [
        [-116, 34, 6],
        [-58, 34, 6],
        [-58, 0, 6],
        [-28, 0, 6],
      ],
      ox,
      oy,
    ),
    blue: isoPath(
      [
        [34, -116, 6],
        [34, -58, 6],
        [0, -58, 6],
        [0, -28, 6],
      ],
      ox,
      oy,
    ),
    green: isoPath(
      [
        [-34, 116, 6],
        [-34, 58, 6],
        [0, 58, 6],
        [0, 28, 6],
      ],
      ox,
      oy,
    ),
    purple: isoPath(
      [
        [116, -34, 6],
        [58, -34, 6],
        [58, 0, 6],
        [28, 0, 6],
      ],
      ox,
      oy,
    ),
  };

  // Central CRYPTID CORE Ledger Obelisk around (0, 0)
  const coreDais = isoBoxFaces(-42, -42, 0, 84, 84, 10, ox, oy);
  const coreStep = isoBoxFaces(-28, -28, 10, 56, 56, 10, ox, oy);
  const coreShaftLow = isoBoxFaces(-17, -17, 20, 34, 34, 36, ox, oy);
  const coreRing = isoBoxFaces(-20, -20, 56, 40, 40, 7, ox, oy);
  const coreShaftHigh = isoBoxFaces(-14, -14, 63, 28, 28, 28, ox, oy);
  const coreApex = isoPyramidFaces(0, 0, 91, 14, 114, ox, oy);
  const coreLabelPos = isoPoint(0, 44, 0, ox, oy);

  const renderQuadrant = (spec: HouseQuadrantSpec) => {
    const [cx3, cy3] = spec.center;
    const isHighlighted = highlightedHouse === spec.id;
    const plinth = isoBoxFaces(cx3 - 46, cy3 - 46, 0, 92, 92, 13, ox, oy);
    const focusRing = isoPoly(
      [
        [cx3 - 52, cy3 - 52, 1],
        [cx3 + 52, cy3 - 52, 1],
        [cx3 + 52, cy3 + 52, 1],
        [cx3 - 52, cy3 + 52, 1],
      ],
      ox,
      oy,
    );

    const score = houseScores?.[spec.id];
    const captionPos =
      spec.id === 'red' || spec.id === 'blue'
        ? isoPoint(cx3, cy3 - 48, 56, ox, oy)
        : isoPoint(cx3, cy3 + 50, 0, ox, oy);

    return (
      <g
        key={spec.id}
        role="button"
        tabIndex={0}
        aria-pressed={selectedHouse === spec.id}
        aria-label={`${spec.name} (${spec.mascot} — ${spec.title}). Motto: ${spec.motto}${typeof score === 'number' ? `. ${score.toLocaleString()} points.` : ''}`}
        data-active={isHighlighted}
        className="iso-node-quadrant"
        onClick={() => selectQuadrant(spec.id)}
        onMouseEnter={() => setHoveredHouse(spec.id)}
        onMouseLeave={() => setHoveredHouse(null)}
        onFocus={() => selectQuadrant(spec.id)}
        onKeyDown={(e) => handleNodeKeyDown(e, () => selectQuadrant(spec.id))}
      >
        {/* Ground Shadow & Focus Ring */}
        <polygon points={plinth.shadow} fill="var(--iso-shadow)" />
        <polygon
          points={focusRing}
          fill="none"
          stroke={spec.accent}
          strokeWidth="2"
          strokeDasharray="4 3"
          className="iso-focus-ring"
        />

        {/* Sector Base Plinth */}
        <polygon
          points={plinth.top}
          fill="var(--iso-plinth-top)"
          stroke={isHighlighted ? spec.accent : 'var(--iso-stroke)'}
          strokeWidth={isHighlighted ? '1.85' : '1.35'}
          strokeLinejoin="round"
        />
        <polygon points={plinth.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
        <polygon points={plinth.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

        {/* Subtle accent deck trim */}
        <polygon
          points={isoPoly(
            [
              [cx3 - 38, cy3 - 38, 13.2],
              [cx3 + 38, cy3 - 38, 13.2],
              [cx3 + 38, cy3 + 38, 13.2],
              [cx3 - 38, cy3 + 38, 13.2],
            ],
            ox,
            oy,
          )}
          fill={spec.accent}
          fillOpacity={isHighlighted ? '0.12' : '0.05'}
          stroke={spec.accent}
          strokeOpacity={isHighlighted ? '0.55' : '0.24'}
          strokeWidth="1"
        />

        {/* Bespoke House Architecture */}
        {spec.id === 'red' && (() => {
          // RED: Exploit Terminals + Target Firewall Wall + Piercing Breach Vector Spear-Prism
          const exploitRig = isoBoxFaces(cx3 - 32, cy3 - 18, 13, 24, 38, 22, ox, oy);
          const targetWall = isoBoxFaces(cx3 + 6, cy3 - 26, 13, 10, 52, 36, ox, oy);
          const breachPrism = isoPyramidFaces(cx3 - 4, cy3, 24, 14, 58, ox, oy);
          const laserVector = isoPath(
            [
              [cx3 - 20, cy3, 35],
              [cx3 + 28, cy3, 35],
            ],
            ox,
            oy,
          );
          return (
            <g>
              <polygon points={exploitRig.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={exploitRig.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={exploitRig.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

              <polygon points={targetWall.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={targetWall.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={targetWall.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

              <polygon points={breachPrism.leftFace} fill={spec.accent} fillOpacity="0.9" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={breachPrism.rightFace} fill={spec.accent} fillOpacity="0.72" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <path d={laserVector} stroke={spec.accent} strokeWidth="1.8" strokeDasharray="3 2" />
            </g>
          );
        })()}

        {spec.id === 'blue' && (() => {
          // BLUE: Stepped SOC Bastion Perimeter Walls + Tall SIEM Telemetry Tower + Shield Crest
          const wallBack = isoBoxFaces(cx3 - 30, cy3 - 30, 13, 60, 14, 18, ox, oy);
          const wallLeft = isoBoxFaces(cx3 - 30, cy3 - 16, 13, 14, 46, 18, ox, oy);
          const siemTower = isoBoxFaces(cx3 - 10, cy3 - 10, 13, 28, 28, 44, ox, oy);
          const shieldWall = isoBoxFaces(cx3 - 6, cy3 + 20, 15, 32, 8, 26, ox, oy);
          const beacon = isoPoint(cx3 + 4, cy3 + 4, 63, ox, oy);
          return (
            <g>
              <polygon points={wallBack.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={wallBack.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={wallBack.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

              <polygon points={wallLeft.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={wallLeft.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={wallLeft.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

              <polygon points={siemTower.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
              <polygon points={siemTower.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
              <polygon points={siemTower.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

              <polygon points={shieldWall.top} fill={spec.accent} fillOpacity="0.9" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={shieldWall.left} fill={spec.accent} fillOpacity="0.82" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={shieldWall.right} fill={spec.accent} fillOpacity="0.65" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

              <ellipse cx={beacon.x} cy={beacon.y} rx="12" ry="6" fill="none" stroke={spec.accent} strokeWidth="1.4" />
              <circle cx={beacon.x} cy={beacon.y} r="3" fill={spec.accent} />
            </g>
          );
        })()}

        {spec.id === 'green' && (() => {
          // GREEN: Interlocking DevSecOps Build Containers + Elevated Suspended Crypto Core Cube
          const modA = isoBoxFaces(cx3 - 28, cy3 - 24, 13, 24, 24, 16, ox, oy);
          const modB = isoBoxFaces(cx3 + 4, cy3 - 24, 13, 24, 24, 16, ox, oy);
          const modC = isoBoxFaces(cx3 - 28, cy3 + 4, 13, 24, 24, 16, ox, oy);
          const modD = isoBoxFaces(cx3 + 4, cy3 + 4, 13, 24, 24, 16, ox, oy);
          const cryptoCore = isoBoxFaces(cx3 - 13, cy3 - 13, 34, 26, 26, 26, ox, oy);
          return (
            <g>
              {[modA, modB, modC, modD].map((m, idx) => (
                <g key={idx}>
                  <polygon points={m.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points={m.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points={m.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
                </g>
              ))}
              <polygon points={cryptoCore.top} fill={spec.accent} fillOpacity="0.92" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
              <polygon points={cryptoCore.left} fill={spec.accent} fillOpacity="0.78" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
              <polygon points={cryptoCore.right} fill={spec.accent} fillOpacity="0.62" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            </g>
          );
        })()}

        {spec.id === 'purple' && (() => {
          // PURPLE: GRC Command Bridge Deck + Isometric Parabolic OSINT Dish Array + Feed Horn
          const bridge = isoBoxFaces(cx3 - 30, cy3 - 26, 13, 60, 24, 18, ox, oy);
          const dishPedestal = isoBoxFaces(cx3 - 8, cy3 + 4, 13, 20, 20, 18, ox, oy);
          const dishHex = isoPoly(
            [
              [cx3 - 18, cy3 + 10, 42],
              [cx3 + 2, cy3 - 6, 48],
              [cx3 + 22, cy3 + 4, 42],
              [cx3 + 18, cy3 + 24, 31],
              [cx3 - 2, cy3 + 30, 28],
              [cx3 - 20, cy3 + 22, 33],
            ],
            ox,
            oy,
          );
          const dishCenter = isoPoint(cx3 + 2, cy3 + 12, 36, ox, oy);
          const feedHorn = isoPoint(cx3 + 2, cy3 + 12, 56, ox, oy);
          return (
            <g>
              <polygon points={bridge.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={bridge.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points={bridge.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

              <polygon points={dishPedestal.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={dishPedestal.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
              <polygon points={dishPedestal.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

              <polygon
                points={dishHex}
                fill={spec.accent}
                fillOpacity="0.86"
                stroke="var(--iso-stroke)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <line x1={dishCenter.x} y1={dishCenter.y} x2={feedHorn.x} y2={feedHorn.y} stroke="var(--iso-stroke)" strokeWidth="1.6" />
              <circle cx={feedHorn.x} cy={feedHorn.y} r="3.5" fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1" />
            </g>
          );
        })()}

        {/* Quadrant Label Pill */}
        <g
          transform={`translate(${captionPos.x}, ${
            spec.id === 'red' || spec.id === 'blue' ? captionPos.y - 12 : captionPos.y + 18
          })`}
        >
          <rect
            x="-68"
            y="-11"
            width="136"
            height="22"
            rx="7"
            fill="var(--iso-label-bg)"
            stroke={isHighlighted ? spec.accent : 'var(--iso-stroke-soft)'}
            strokeWidth="1.25"
          />
          <circle cx="-54" cy="0" r="3.5" fill={spec.accent} />
          <text
            x="4"
            y="3.5"
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="700"
            fill="var(--iso-label-ink)"
          >
            {spec.name.toUpperCase()}
            {typeof score === 'number' ? ` • ${score.toLocaleString()}` : ''}
          </text>
        </g>
      </g>
    );
  };

  const upperLeft = HOUSE_QUADRANTS[0]!; // Red
  const upperRight = HOUSE_QUADRANTS[1]!; // Blue
  const lowerLeft = HOUSE_QUADRANTS[2]!; // Green
  const lowerRight = HOUSE_QUADRANTS[3]!; // Purple

  return (
    <div
      className={cx(
        'iso-studio-root w-full rounded-2xl border border-border bg-[var(--iso-canvas-bg)] text-foreground overflow-hidden select-none',
        className,
      )}
    >
      <style>{ISO_STUDIO_STYLES}</style>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block size-2.5 rounded-full"
            style={{ backgroundColor: activeSpec.accent }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            4-Quadrant Cybersecurity Campus Topology
          </span>
        </div>
        <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
          SELECT QUADRANT TO INSPECT TRACK
        </span>
      </div>

      {/* Isometric 4-Quadrant Stage */}
      <div className="relative w-full bg-[var(--iso-stage-well)]">
        <svg
          viewBox="65 20 750 385"
          className="w-full h-auto max-h-[395px] block"
          role="group"
          aria-label="Interactive 4-quadrant isometric map of Red, Blue, Green, and Purple cybersecurity houses connected to Cryptid Core"
        >
          {/* Blueprint Grid */}
          <path d={floorGrid} fill="none" stroke="var(--iso-grid-line)" strokeWidth="1" />

          {/* 4 Orthogonal Isometric Conduits to CRYPTID CORE */}
          {HOUSE_QUADRANTS.map((q) => {
            const isHighlighted = highlightedHouse === q.id;
            return (
              <g key={`conduit-${q.id}`} aria-hidden="true">
                <path
                  d={conduits[q.id]}
                  fill="none"
                  stroke={isHighlighted ? q.accent : 'var(--iso-conduit-idle)'}
                  strokeWidth={isHighlighted ? '2.8' : '1.6'}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {isHighlighted && !prefersReducedMotion && (
                  <path
                    d={conduits[q.id]}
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

          {/* Back Row (Depth -124): RED (Upper-Left) & BLUE (Upper-Right) */}
          {renderQuadrant(upperLeft)}
          {renderQuadrant(upperRight)}

          {/* Middle Depth (0): CENTRAL CRYPTID CORE OBELISK */}
          <g aria-hidden="true">
            <polygon points={coreDais.shadow} fill="var(--iso-shadow)" />
            <polygon points={coreDais.top} fill="var(--iso-plinth-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreDais.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreDais.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            <polygon points={coreStep.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={coreStep.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={coreStep.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            <polygon points={coreShaftLow.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreShaftLow.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreShaftLow.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Illuminated Vermilion / Active House Coupling Band */}
            <polygon points={coreRing.top} fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points={coreRing.left} fill={activeSpec.accent} stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points={coreRing.right} fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1.2" strokeLinejoin="round" />

            <polygon points={coreShaftHigh.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreShaftHigh.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={coreShaftHigh.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            <polygon points={coreApex.leftFace} fill="var(--iso-vermilion)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={coreApex.rightFace} fill="#CC4300" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            <g transform={`translate(${coreLabelPos.x}, ${coreLabelPos.y + 12})`}>
              <rect
                x="-52"
                y="-10"
                width="104"
                height="19"
                rx="5"
                fill="var(--iso-label-bg)"
                stroke="var(--iso-vermilion)"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="8.8"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                letterSpacing="0.06em"
                fill="var(--iso-vermilion)"
              >
                CRYPTID CORE
              </text>
            </g>
          </g>

          {/* Front Row (Depth +124): GREEN (Lower-Left) & PURPLE (Lower-Right) */}
          {renderQuadrant(lowerLeft)}
          {renderQuadrant(lowerRight)}
        </svg>
      </div>

      {/* Bottom Interactive House Selector & Live Standings Strip */}
      <div className="border-t border-border bg-[var(--iso-canvas-bg)] p-4 sm:p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4" role="tablist" aria-label="Cybersecurity Houses">
          {HOUSE_QUADRANTS.map((q) => {
            const isSelected = highlightedHouse === q.id;
            const pts = houseScores?.[q.id];
            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectQuadrant(q.id)}
                className={cx(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left',
                  'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]',
                  isSelected ? 'bg-card shadow-xs' : 'bg-muted/35 border-border hover:bg-muted/65',
                )}
                style={
                  isSelected
                    ? {
                        borderColor: q.accent,
                        backgroundColor: `color-mix(in srgb, ${q.accent} 9%, var(--card, transparent))`,
                      }
                    : undefined
                }
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: q.accent }} />
                    <span className="font-mono text-xs font-bold text-foreground truncate">{q.name}</span>
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground truncate">{q.mascot}</div>
                </div>
                {typeof pts === 'number' && (
                  <span className="font-mono text-xs font-bold tabular-nums shrink-0" style={{ color: q.accent }}>
                    {pts.toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Quadrant Specification Readout */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase"
                style={{
                  backgroundColor: `color-mix(in srgb, ${activeSpec.accent} 14%, transparent)`,
                  color: activeSpec.accent,
                }}
              >
                {activeSpec.mascot} • {activeSpec.title}
              </span>
              <span className="font-mono text-xs italic text-muted-foreground">“{activeSpec.motto}”</span>
              {typeof houseScores?.[activeSpec.id] === 'number' && (
                <span
                  className="font-mono text-xs font-bold tabular-nums ml-auto md:ml-1"
                  style={{ color: activeSpec.accent }}
                >
                  {houseScores[activeSpec.id]?.toLocaleString()} PTS
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{activeSpec.architectureLabel}:</span>{' '}
              {activeSpec.focusDomains.join(' • ')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
