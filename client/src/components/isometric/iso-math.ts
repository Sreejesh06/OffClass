import type { KeyboardEvent } from 'react';

/**
 * True 30° architectural isometric projection helpers.
 * World axes:
 *  +x -> down-right (screen +0.866, +0.5)
 *  +y -> down-left  (screen -0.866, +0.5)
 *  +z -> straight up (screen 0, -1)
 */
export const COS_30 = 0.8660254;
export const SIN_30 = 0.5;

export type Point3D = readonly [number, number, number];

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function isoPoint(
  x: number,
  y: number,
  z: number,
  ox: number,
  oy: number,
  scale = 1,
): Point2D {
  return {
    x: round2(ox + (x - y) * COS_30 * scale),
    y: round2(oy + (x + y) * SIN_30 * scale - z * scale),
  };
}

export function isoPoly(
  pts: readonly Point3D[],
  ox: number,
  oy: number,
  scale = 1,
): string {
  return pts
    .map(([x, y, z]) => {
      const p = isoPoint(x, y, z, ox, oy, scale);
      return `${p.x},${p.y}`;
    })
    .join(' ');
}

export function isoPath(
  pts: readonly Point3D[],
  ox: number,
  oy: number,
  scale = 1,
  closed = false,
): string {
  if (pts.length === 0) return '';
  const projected = pts.map(([x, y, z]) => isoPoint(x, y, z, ox, oy, scale));
  const [first, ...rest] = projected;
  if (!first) return '';
  const segments = rest.map((p) => `L ${p.x} ${p.y}`).join(' ');
  return `M ${first.x} ${first.y}${segments ? ` ${segments}` : ''}${closed ? ' Z' : ''}`;
}

export interface IsoBoxGeometry {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  readonly shadow: string;
  readonly topCenter: Point2D;
}

/**
 * Exact 3 visible faces of an axis-aligned rectangular prism [x0..x0+dx, y0..y0+dy, z0..z0+dz]
 * viewed from front-south (+x, +y, +z):
 *  - top:   z = z0 + dz
 *  - left:  y = y0 + dy (screen-left visible face)
 *  - right: x = x0 + dx (screen-right visible face)
 */
export function isoBoxFaces(
  x0: number,
  y0: number,
  z0: number,
  dx: number,
  dy: number,
  dz: number,
  ox: number,
  oy: number,
  scale = 1,
  shadowOffset = 4,
): IsoBoxGeometry {
  const x1 = x0 + dx;
  const y1 = y0 + dy;
  const z1 = z0 + dz;

  const top = isoPoly(
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    ox,
    oy,
    scale,
  );

  const left = isoPoly(
    [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    ox,
    oy,
    scale,
  );

  const right = isoPoly(
    [
      [x1, y1, z1],
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
    ],
    ox,
    oy,
    scale,
  );

  const shadow = isoPoly(
    [
      [x0 + shadowOffset, y0 + shadowOffset, 0],
      [x1 + shadowOffset, y0 + shadowOffset, 0],
      [x1 + shadowOffset, y1 + shadowOffset, 0],
      [x0 + shadowOffset, y1 + shadowOffset, 0],
    ],
    ox,
    oy,
    scale,
  );

  const topCenter = isoPoint(x0 + dx / 2, y0 + dy / 2, z1, ox, oy, scale);

  return { top, left, right, shadow, topCenter };
}

export interface IsoPyramidGeometry {
  readonly leftFace: string;
  readonly rightFace: string;
  readonly apex: Point2D;
}

/**
 * Visible front-left and front-right triangular faces of an isometric pyramid cap.
 */
export function isoPyramidFaces(
  cx: number,
  cy: number,
  zBase: number,
  halfW: number,
  zApex: number,
  ox: number,
  oy: number,
  scale = 1,
): IsoPyramidGeometry {
  const leftFace = isoPoly(
    [
      [cx - halfW, cy + halfW, zBase],
      [cx + halfW, cy + halfW, zBase],
      [cx, cy, zApex],
    ],
    ox,
    oy,
    scale,
  );

  const rightFace = isoPoly(
    [
      [cx + halfW, cy + halfW, zBase],
      [cx + halfW, cy - halfW, zBase],
      [cx, cy, zApex],
    ],
    ox,
    oy,
    scale,
  );

  return {
    leftFace,
    rightFace,
    apex: isoPoint(cx, cy, zApex, ox, oy, scale),
  };
}

export function isoGridPaths(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  step: number,
  z: number,
  ox: number,
  oy: number,
  scale = 1,
): string {
  const segments: string[] = [];
  for (let x = minX; x <= maxX; x += step) {
    const a = isoPoint(x, minY, z, ox, oy, scale);
    const b = isoPoint(x, maxY, z, ox, oy, scale);
    segments.push(`M ${a.x} ${a.y} L ${b.x} ${b.y}`);
  }
  for (let y = minY; y <= maxY; y += step) {
    const a = isoPoint(minX, y, z, ox, oy, scale);
    const b = isoPoint(maxX, y, z, ox, oy, scale);
    segments.push(`M ${a.x} ${a.y} L ${b.x} ${b.y}`);
  }
  return segments.join(' ');
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function handleNodeKeyDown(
  e: KeyboardEvent<Element>,
  onActivate: () => void,
): void {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    onActivate();
  }
}

export function formatShortDigest(hash?: string | null, fallback = '0x9f86d081...884c7d65'): string {
  if (!hash) return fallback;
  const normalized = hash.startsWith('0x') ? hash : `0x${hash}`;
  if (normalized.length <= 22) return normalized;
  return `${normalized.slice(0, 12)}…${normalized.slice(-8)}`;
}

/**
 * Scoped Two26 Studio surface palette + Emil Kowalski motion gates for all 4 isometric schematics.
 * Adapts automatically between Light Studio (:root) and Dark Obsidian Studio (.dark),
 * gates hover elevation to fine pointers, and honors prefers-reduced-motion.
 */
export const ISO_STUDIO_STYLES = `
.iso-studio-root {
  --iso-canvas-bg: var(--card, #FFFFFF);
  --iso-stage-well: #FAF7F3;
  --iso-grid-line: rgba(13, 13, 13, 0.065);
  --iso-plinth-top: #FFFFFF;
  --iso-plinth-left: #EFEAE3;
  --iso-plinth-right: #E2DBD2;
  --iso-obj-top: #FAF7F2;
  --iso-obj-left: #E7E0D6;
  --iso-obj-right: #D6CEC2;
  --iso-ink-top: #262321;
  --iso-ink-left: #191715;
  --iso-ink-right: #0E0D0C;
  --iso-sunken-top: #E6DFD6;
  --iso-sunken-wall: #D5CCC0;
  --iso-stroke: rgba(13, 13, 13, 0.76);
  --iso-stroke-soft: rgba(13, 13, 13, 0.26);
  --iso-shadow: rgba(13, 13, 13, 0.08);
  --iso-conduit-idle: rgba(13, 13, 13, 0.18);
  --iso-label-bg: rgba(255, 255, 255, 0.94);
  --iso-label-ink: #0D0D0D;
  --iso-label-muted: #5C5550;
  --iso-vermilion: #FF5400;
  --iso-emerald: var(--house-green, #265C47);
  --iso-rose: var(--house-red, #A82E26);
  --iso-amber: var(--accent-amber, #B86B19);
  --iso-ease: cubic-bezier(0.23, 1, 0.32, 1);
}

.dark .iso-studio-root,
.iso-studio-root:is(.dark *) {
  --iso-canvas-bg: var(--card, #181615);
  --iso-stage-well: #131110;
  --iso-grid-line: rgba(244, 239, 234, 0.06);
  --iso-plinth-top: #25211F;
  --iso-plinth-left: #1C1917;
  --iso-plinth-right: #141210;
  --iso-obj-top: #312C29;
  --iso-obj-left: #25211E;
  --iso-obj-right: #1A1715;
  --iso-ink-top: #3D3632;
  --iso-ink-left: #2D2825;
  --iso-ink-right: #201C1A;
  --iso-sunken-top: #0E0C0B;
  --iso-sunken-wall: #181514;
  --iso-stroke: rgba(244, 239, 234, 0.74);
  --iso-stroke-soft: rgba(244, 239, 234, 0.22);
  --iso-shadow: rgba(0, 0, 0, 0.45);
  --iso-conduit-idle: rgba(244, 239, 234, 0.18);
  --iso-label-bg: rgba(24, 22, 21, 0.94);
  --iso-label-ink: #F4EFEA;
  --iso-label-muted: #A39B94;
  --iso-vermilion: #FF5400;
  --iso-emerald: var(--house-green, #6DB898);
  --iso-rose: var(--house-red, #E06B60);
  --iso-amber: var(--accent-amber, #E5A44E);
}

.iso-node {
  cursor: pointer;
  outline: none;
  transform: translate3d(0, 0, 0);
  transition: transform 190ms var(--iso-ease), opacity 190ms var(--iso-ease);
}

.iso-node[data-active="true"] {
  transform: translate3d(0, -4px, 0);
}

.iso-node-quadrant {
  cursor: pointer;
  outline: none;
  transform: translate3d(0, 0, 0);
  transition: transform 200ms var(--iso-ease), opacity 200ms var(--iso-ease);
}

.iso-node-quadrant[data-active="true"] {
  transform: translate3d(0, -6px, 0);
}

@media (hover: hover) and (pointer: fine) {
  .iso-node:hover {
    transform: translate3d(0, -4px, 0);
  }
  .iso-node-quadrant:hover {
    transform: translate3d(0, -6px, 0);
  }
}

.iso-node:focus-visible .iso-focus-ring,
.iso-node-quadrant:focus-visible .iso-focus-ring {
  opacity: 1;
}

.iso-focus-ring {
  opacity: 0;
  transition: opacity 150ms var(--iso-ease);
}

@keyframes isoConduitPulse {
  from {
    stroke-dashoffset: 36;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes isoPrismBreath {
  0%, 100% {
    opacity: 0.92;
    transform: translate3d(0, 0, 0);
  }
  50% {
    opacity: 1;
    transform: translate3d(0, -3px, 0);
  }
}

.iso-pulse-line {
  stroke-dasharray: 8 10;
  animation: isoConduitPulse 1.15s linear infinite;
}

.iso-pow-active {
  animation: isoPrismBreath 1.1s var(--iso-ease) infinite;
}

.iso-drop-tag {
  transform: translate3d(0, 0, 0);
  opacity: 0.9;
  transition: transform 220ms var(--iso-ease), opacity 220ms var(--iso-ease);
}

.iso-drop-tag[data-dropped="true"] {
  transform: translate3d(0, 14px, 0);
  opacity: 0.62;
}

@media (prefers-reduced-motion: reduce) {
  .iso-node,
  .iso-node-quadrant,
  .iso-drop-tag {
    transition: opacity 150ms linear !important;
    transform: none !important;
  }
  .iso-pulse-line,
  .iso-pow-active {
    animation: none !important;
  }
}
`;
