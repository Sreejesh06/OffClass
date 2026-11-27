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

export type AirgapDiodeState = 'idle' | 'hashing' | 'submitted';

export interface IsometricAirgapDiodeProps {
  state?: AirgapDiodeState;
  selectedCategory?: string;
  contentLength?: number;
  attachmentCount?: number;
  isLoggedIn?: boolean;
  powStatusText?: string;
  defaultInspectPacket?: boolean;
  className?: string;
}

type AirgapStageId = 'browser' | 'grate' | 'queue';

interface AirgapStageSpec {
  readonly id: AirgapStageId;
  readonly index: string;
  readonly shortLabel: string;
  readonly title: string;
  readonly detail: string;
}

const AIRGAP_STAGES: readonly AirgapStageSpec[] = [
  {
    id: 'browser',
    index: '01',
    shortLabel: 'Student Browser',
    title: 'Client-Side SHA-256 Proof-of-Work',
    detail:
      'Computes anti-spam SHA-256 nonce locally via WebCrypto—zero third-party CAPTCHA scripts, cookies, or fingerprinting.',
  },
  {
    id: 'grate',
    index: '02',
    shortLabel: 'Zero-Trace Grate',
    title: 'Stateless Redaction Airgap Filter',
    detail:
      'Auth JWT, IP headers, student roll number & sub-second timestamps are never read or persisted—dropped before DB write.',
  },
  {
    id: 'queue',
    index: '03',
    shortLabel: 'Faculty Queue',
    title: 'Isolated Faculty Triage & 8-Char Receipt',
    detail:
      'Stores only { category, dayBucket, reportText, 8CharTrackingKey } so faculty can act while identity remains mathematically unrecoverable.',
  },
];

const STRIPPED_TAGS = [
  '✗ IP Address',
  '✗ Auth JWT',
  '✗ Roll Number',
  '✗ Exact Timestamp',
] as const;

export function IsometricAirgapDiode({
  state = 'idle',
  selectedCategory = 'GRADING',
  contentLength = 0,
  attachmentCount = 0,
  isLoggedIn = false,
  powStatusText,
  defaultInspectPacket = true,
  className,
}: IsometricAirgapDiodeProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [userSelection, setUserSelection] = useState<{
    stage: AirgapStageId;
    forState: AirgapDiodeState;
  } | null>(null);
  const [hoveredStage, setHoveredStage] = useState<AirgapStageId | null>(null);
  const [inspectPacket, setInspectPacket] = useState<boolean>(
    defaultInspectPacket,
  );

  const defaultStageForState: AirgapStageId =
    state === 'hashing' ? 'browser' : state === 'submitted' ? 'queue' : 'grate';

  const selectedStage: AirgapStageId =
    userSelection && userSelection.forState === state
      ? userSelection.stage
      : defaultStageForState;

  const selectStage = (stage: AirgapStageId) => {
    setUserSelection({ stage, forState: state });
  };

  const activeStage = hoveredStage ?? selectedStage;
  const activeSpec =
    AIRGAP_STAGES.find((s) => s.id === activeStage) ?? AIRGAP_STAGES[1]!;

  const shouldDropTags =
    hoveredStage === 'grate' || inspectPacket || state === 'submitted';

  const stateAccent =
    state === 'submitted' ? 'var(--iso-emerald)' : 'var(--iso-vermilion)';

  const ox = 440;
  const oy = 178;
  const floorGrid = isoGridPaths(-230, 230, -230, 230, 38, 0, ox, oy);

  // --- STAGE 1: STUDENT BROWSER + LOCAL SHA-256 PoW ---
  const bPlinth = isoBoxFaces(-182, 52, 0, 88, 88, 13, ox, oy);
  const bFocusRing = isoPoly(
    [
      [-188, 46, 1],
      [-88, 46, 1],
      [-88, 146, 1],
      [-188, 146, 1],
    ],
    ox,
    oy,
  );
  const bDeck = isoBoxFaces(-166, 72, 13, 54, 46, 7, ox, oy);
  const bScreen = isoBoxFaces(-166, 68, 20, 8, 46, 32, ox, oy);
  const powCube = isoBoxFaces(-142, 82, 24, 24, 24, 24, ox, oy);
  const powApex = isoPyramidFaces(-130, 94, 48, 12, 62, ox, oy);
  const bCaptionPos = isoPoint(-138, 142, 0, ox, oy);

  const conduitRaw = isoPath(
    [
      [-94, 92, 9],
      [-46, 44, 9],
    ],
    ox,
    oy,
  );

  // --- STAGE 2: ZERO-TRACE AIRGAP FILTER + SUNKEN SHREDDER PLANE ---
  const gPlinthBack = isoBoxFaces(-46, -46, 0, 92, 34, 13, ox, oy);
  const gPlinthFront = isoBoxFaces(-46, 12, 0, 92, 34, 13, ox, oy);
  const shredSink = isoBoxFaces(-36, -12, -16, 76, 86, 16, ox, oy);
  const gFocusRing = isoPoly(
    [
      [-52, -52, 1],
      [52, -52, 1],
      [52, 52, 1],
      [-52, 52, 1],
    ],
    ox,
    oy,
  );
  const gratePillarL = isoBoxFaces(-30, -34, 13, 14, 68, 42, ox, oy);
  const gratePillarR = isoBoxFaces(16, -34, 13, 14, 68, 42, ox, oy);
  const grateBeamTop = isoBoxFaces(-30, -34, 51, 60, 68, 7, ox, oy);
  const slatHeights = [22, 31, 40, 48];
  const shredCenter = isoPoint(4, 58, -8, ox, oy);
  const gCaptionPos = isoPoint(-10, -48, 62, ox, oy);

  const conduitClean = isoPath(
    [
      [46, -10, 10],
      [98, -62, 10],
    ],
    ox,
    oy,
  );
  const cleanBeamBadge = isoPoint(86, -48, 36, ox, oy);

  // --- STAGE 3: FACULTY REVIEW QUEUE ---
  const qPlinth = isoBoxFaces(96, -138, 0, 88, 88, 13, ox, oy);
  const qFocusRing = isoPoly(
    [
      [90, -144, 1],
      [190, -144, 1],
      [190, -44, 1],
      [90, -44, 1],
    ],
    ox,
    oy,
  );
  const qConsole = isoBoxFaces(114, -120, 13, 52, 52, 22, ox, oy);
  const qTray1 = isoBoxFaces(120, -114, 35, 40, 26, 7, ox, oy);
  const qTray2 = isoBoxFaces(120, -114, 44, 40, 26, 7, ox, oy);
  const qReceipt = isoBoxFaces(126, -84, 35, 28, 12, 24, ox, oy);
  const qCaptionPos = isoPoint(140, -46, 0, ox, oy);

  const todayBucket = new Date().toISOString().slice(0, 10);
  const normalizedCategory = (selectedCategory || 'GRADING').toUpperCase();
  const resolvedPowStatus =
    powStatusText ??
    (state === 'hashing'
      ? 'COMPUTING_SHA256_NONCE…'
      : state === 'submitted'
        ? 'VERIFIED_NONCE_DISCARDED'
        : 'READY_LOCAL_WEBCRYPTO');

  return (
    <div
      className={cx(
        'iso-studio-root w-full rounded-2xl border border-border bg-[var(--iso-canvas-bg)] text-foreground overflow-hidden select-none',
        className,
      )}
    >
      <style>{ISO_STUDIO_STYLES}</style>

      {/* Top Studio Bar + Packet Inspector Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block size-2 rounded-xs rotate-45"
            style={{ backgroundColor: stateAccent }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Zero-Knowledge Grievance Airgap Diode
          </span>
        </div>

        <button
          type="button"
          aria-pressed={inspectPacket}
          onClick={() => setInspectPacket((prev) => !prev)}
          className={cx(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold',
            'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
            inspectPacket
              ? 'border-[#FF5400] bg-[#FF5400] text-white'
              : 'border-border bg-secondary/70 text-foreground hover-fine:hover:border-[#FF5400]/50',
          )}
        >
          <span>
            {inspectPacket
              ? 'Hide Live Packet Comparison'
              : 'Show Live Packet Comparison'}
          </span>
        </button>
      </div>

      {/* Interactive 2.5D Isometric Stage */}
      <div className="relative w-full bg-[var(--iso-stage-well)]">
        <svg
          viewBox="85 20 715 335"
          className="w-full h-auto max-h-[355px] block"
          role="group"
          aria-label="Interactive 3-stage isometric diagram proving anonymous grievance metadata stripping"
        >
          <path
            d={floorGrid}
            fill="none"
            stroke="var(--iso-grid-line)"
            strokeWidth="1"
          />

          {/* Sunken Nullified / Shredder Sink Plane under Stage 2 */}
          <g aria-hidden="true">
            <polygon
              points={shredSink.top}
              fill="var(--iso-sunken-top)"
              stroke="var(--iso-rose)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <polygon
              points={shredSink.left}
              fill="var(--iso-sunken-wall)"
              stroke="var(--iso-stroke-soft)"
              strokeWidth="1"
            />
            <polygon
              points={shredSink.right}
              fill="var(--iso-sunken-wall)"
              stroke="var(--iso-stroke-soft)"
              strokeWidth="1"
            />
          </g>

          {/* Conduits */}
          <g aria-hidden="true">
            <path
              d={conduitRaw}
              fill="none"
              stroke={
                activeStage === 'browser' ||
                activeStage === 'grate' ||
                state === 'hashing'
                  ? 'var(--iso-vermilion)'
                  : 'var(--iso-conduit-idle)'
              }
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            {(activeStage === 'browser' || state === 'hashing') &&
              !prefersReducedMotion && (
                <path
                  d={conduitRaw}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  className="iso-pulse-line"
                />
              )}

            <path
              d={conduitClean}
              fill="none"
              stroke={
                state === 'submitted'
                  ? 'var(--iso-emerald)'
                  : activeStage === 'grate' || activeStage === 'queue'
                    ? 'var(--iso-vermilion)'
                    : 'var(--iso-conduit-idle)'
              }
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {(activeStage === 'grate' ||
              activeStage === 'queue' ||
              state === 'submitted') &&
              !prefersReducedMotion && (
                <path
                  d={conduitClean}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  className="iso-pulse-line"
                />
              )}
          </g>

          {/* ============================================================== */}
          {/* STAGE 3 (Back-Right): FACULTY REVIEW QUEUE                     */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'queue'}
            aria-label="Stage 3: Faculty Review Queue. Receives only category, day bucket, report text, and 8-character tracking key."
            data-active={activeStage === 'queue'}
            className="iso-node"
            onClick={() => selectStage('queue')}
            onMouseEnter={() => setHoveredStage('queue')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('queue')}
            onKeyDown={(e) => handleNodeKeyDown(e, () => selectStage('queue'))}
          >
            <polygon points={qPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={qFocusRing}
              fill="none"
              stroke={stateAccent}
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            <polygon
              points={qPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={
                activeStage === 'queue' || state === 'submitted'
                  ? stateAccent
                  : 'var(--iso-stroke)'
              }
              strokeWidth={activeStage === 'queue' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon
              points={qPlinth.left}
              fill="var(--iso-plinth-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={qPlinth.right}
              fill="var(--iso-plinth-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={qConsole.top}
              fill="var(--iso-ink-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={qConsole.left}
              fill="var(--iso-ink-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={qConsole.right}
              fill="var(--iso-ink-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {[qTray1, qTray2].map((tray, idx) => (
              <g key={idx}>
                <polygon
                  points={tray.top}
                  fill="var(--iso-obj-top)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                <polygon
                  points={tray.left}
                  fill="var(--iso-obj-left)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                <polygon
                  points={tray.right}
                  fill="var(--iso-obj-right)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            <polygon
              points={qReceipt.top}
              fill={
                state === 'submitted'
                  ? 'var(--iso-emerald)'
                  : 'var(--iso-vermilion)'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <polygon
              points={qReceipt.left}
              fill={
                state === 'submitted'
                  ? 'var(--iso-emerald)'
                  : 'var(--iso-vermilion)'
              }
              fillOpacity="0.85"
              stroke="var(--iso-stroke)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <polygon
              points={qReceipt.right}
              fill={
                state === 'submitted'
                  ? 'var(--iso-emerald)'
                  : 'var(--iso-vermilion)'
              }
              fillOpacity="0.68"
              stroke="var(--iso-stroke)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />

            <g transform={`translate(${qCaptionPos.x + 12}, ${qCaptionPos.y + 18})`}>
              <rect
                x="-62"
                y="-10"
                width="124"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'queue'
                    ? stateAccent
                    : 'var(--iso-stroke-soft)'
                }
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill="var(--iso-label-ink)"
              >
                03 FACULTY QUEUE
              </text>
            </g>
          </g>

          {/* ============================================================== */}
          {/* STAGE 2 (Center): ZERO-TRACE AIRGAP REDACTION GRATE            */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'grate'}
            aria-label="Stage 2: Zero-Trace Airgap Filter. Strips IP Address, Auth JWT, Roll Number, and Exact Timestamp."
            data-active={activeStage === 'grate'}
            className="iso-node"
            onClick={() => selectStage('grate')}
            onMouseEnter={() => setHoveredStage('grate')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('grate')}
            onKeyDown={(e) => handleNodeKeyDown(e, () => selectStage('grate'))}
          >
            <polygon
              points={gFocusRing}
              fill="none"
              stroke="var(--iso-vermilion)"
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            {[gPlinthBack, gPlinthFront].map((half, idx) => (
              <g key={idx}>
                <polygon
                  points={half.top}
                  fill="var(--iso-plinth-top)"
                  stroke={
                    activeStage === 'grate'
                      ? 'var(--iso-vermilion)'
                      : 'var(--iso-stroke)'
                  }
                  strokeWidth={activeStage === 'grate' ? '1.75' : '1.35'}
                  strokeLinejoin="round"
                />
                <polygon
                  points={half.left}
                  fill="var(--iso-plinth-left)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                <polygon
                  points={half.right}
                  fill="var(--iso-plinth-right)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            <polygon
              points={gratePillarL.top}
              fill="var(--iso-ink-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={gratePillarL.left}
              fill="var(--iso-ink-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={gratePillarL.right}
              fill="var(--iso-ink-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {slatHeights.map((zSlat) => {
              const slatPath = isoPath(
                [
                  [-16, -24, zSlat],
                  [16, -24, zSlat],
                  [16, 24, zSlat],
                  [-16, 24, zSlat],
                ],
                ox,
                oy,
                1,
                true,
              );
              return (
                <path
                  key={zSlat}
                  d={slatPath}
                  fill="var(--iso-vermilion)"
                  fillOpacity="0.16"
                  stroke="var(--iso-vermilion)"
                  strokeWidth="1.35"
                />
              );
            })}

            <polygon
              points={gratePillarR.top}
              fill="var(--iso-ink-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={gratePillarR.left}
              fill="var(--iso-ink-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={gratePillarR.right}
              fill="var(--iso-ink-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <polygon
              points={grateBeamTop.top}
              fill="var(--iso-vermilion)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={grateBeamTop.left}
              fill="#E04800"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={grateBeamTop.right}
              fill="#BA3B00"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <g transform={`translate(${gCaptionPos.x}, ${gCaptionPos.y - 12})`}>
              <rect
                x="-64"
                y="-10"
                width="128"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'grate'
                    ? 'var(--iso-vermilion)'
                    : 'var(--iso-stroke-soft)'
                }
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill="var(--iso-label-ink)"
              >
                02 AIRGAP FILTER
              </text>
            </g>

            {/* Downward Drop Vectors + 4 Stripped Identifier Chips */}
            <g className="iso-drop-tag" data-dropped={shouldDropTags}>
              <line
                x1={shredCenter.x - 36}
                y1={shredCenter.y - 24}
                x2={shredCenter.x - 36}
                y2={shredCenter.y + 8}
                stroke="var(--iso-rose)"
                strokeWidth="1.3"
                strokeDasharray="3 2"
              />
              <line
                x1={shredCenter.x + 36}
                y1={shredCenter.y - 24}
                x2={shredCenter.x + 36}
                y2={shredCenter.y + 8}
                stroke="var(--iso-rose)"
                strokeWidth="1.3"
                strokeDasharray="3 2"
              />
              {STRIPPED_TAGS.map((tag, idx) => {
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const chipX = shredCenter.x + (col === 0 ? -52 : 52);
                const chipY = shredCenter.y + 16 + row * 21;
                return (
                  <g key={tag} transform={`translate(${chipX}, ${chipY})`}>
                    <rect
                      x="-48"
                      y="-9"
                      width="96"
                      height="17"
                      rx="4.5"
                      fill="var(--iso-label-bg)"
                      stroke="var(--iso-rose)"
                      strokeWidth="1.05"
                    />
                    <text
                      x="0"
                      y="2.5"
                      textAnchor="middle"
                      fontSize="8"
                      fontFamily="var(--font-mono, monospace)"
                      fontWeight="700"
                      fill="var(--iso-rose)"
                    >
                      {tag}
                    </text>
                  </g>
                );
              })}
            </g>
          </g>

          {/* ============================================================== */}
          {/* STAGE 1 (Front-Left): STUDENT BROWSER + LOCAL SHA-256 PoW      */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'browser'}
            aria-label="Stage 1: Student Browser computing local SHA-256 Proof of Work."
            data-active={activeStage === 'browser'}
            className="iso-node"
            onClick={() => selectStage('browser')}
            onMouseEnter={() => setHoveredStage('browser')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('browser')}
            onKeyDown={(e) =>
              handleNodeKeyDown(e, () => selectStage('browser'))
            }
          >
            <polygon points={bPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={bFocusRing}
              fill="none"
              stroke="var(--iso-vermilion)"
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            <polygon
              points={bPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={
                activeStage === 'browser' || state === 'hashing'
                  ? 'var(--iso-vermilion)'
                  : 'var(--iso-stroke)'
              }
              strokeWidth={activeStage === 'browser' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon
              points={bPlinth.left}
              fill="var(--iso-plinth-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={bPlinth.right}
              fill="var(--iso-plinth-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={bDeck.top}
              fill="var(--iso-obj-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={bDeck.left}
              fill="var(--iso-obj-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={bDeck.right}
              fill="var(--iso-obj-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <polygon
              points={bScreen.top}
              fill="var(--iso-ink-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={bScreen.left}
              fill="var(--iso-ink-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={bScreen.right}
              fill="var(--iso-ink-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <g
              className={cx(
                state === 'hashing' && !prefersReducedMotion && 'iso-pow-active',
              )}
            >
              <polygon
                points={powCube.top}
                fill={
                  state === 'hashing' || activeStage === 'browser'
                    ? 'var(--iso-vermilion)'
                    : 'var(--iso-obj-top)'
                }
                stroke="var(--iso-stroke)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <polygon
                points={powCube.left}
                fill={
                  state === 'hashing' || activeStage === 'browser'
                    ? '#E04800'
                    : 'var(--iso-obj-left)'
                }
                stroke="var(--iso-stroke)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <polygon
                points={powCube.right}
                fill={
                  state === 'hashing' || activeStage === 'browser'
                    ? '#BA3B00'
                    : 'var(--iso-obj-right)'
                }
                stroke="var(--iso-stroke)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <polygon
                points={powApex.leftFace}
                fill="var(--iso-vermilion)"
                stroke="var(--iso-stroke)"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              <polygon
                points={powApex.rightFace}
                fill="#CC4300"
                stroke="var(--iso-stroke)"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            </g>

            <g transform={`translate(${bCaptionPos.x - 12}, ${bCaptionPos.y + 18})`}>
              <rect
                x="-66"
                y="-10"
                width="132"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'browser' || state === 'hashing'
                    ? 'var(--iso-vermilion)'
                    : 'var(--iso-stroke-soft)'
                }
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="9.3"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill="var(--iso-label-ink)"
              >
                {state === 'hashing' ? '01 HASHING PoW…' : '01 LOCAL PoW'}
              </text>
            </g>
          </g>

          {/* Top Callout Layer */}
          <g aria-hidden="true">
            <g transform={`translate(${cleanBeamBadge.x}, ${cleanBeamBadge.y})`}>
              <line
                x1="0"
                y1="8"
                x2="0"
                y2="25"
                stroke="var(--iso-emerald)"
                strokeWidth="1.15"
                strokeDasharray="2 2"
              />
              <rect
                x="-58"
                y="-10"
                width="116"
                height="18"
                rx="5"
                fill="var(--iso-label-bg)"
                stroke="var(--iso-emerald)"
                strokeWidth="1.15"
              />
              <text
                x="0"
                y="2"
                textAnchor="middle"
                fontSize="8.3"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill="var(--iso-emerald)"
              >
                ✓ ZERO-PII PAYLOAD
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Stage Controls & Live-Wired JSON Packet Comparison */}
      <div className="border-t border-border bg-[var(--iso-canvas-bg)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Airgap Diode Stages"
          >
            {AIRGAP_STAGES.map((stage) => {
              const isSelected = activeStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectStage(stage.id)}
                  className={cx(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums',
                    'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                    isSelected
                      ? 'border-[#FF5400] bg-[#FF5400] text-white'
                      : 'border-border bg-secondary/60 text-muted-foreground hover-fine:hover:text-foreground',
                  )}
                >
                  <span>{stage.index}</span>
                  <span>{stage.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground tabular-nums">
            STATE: <strong className="text-foreground">{state.toUpperCase()}</strong>
          </span>
        </div>

        <div>
          <div className="text-base font-bold text-foreground mb-0.5">
            {activeSpec.title}
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {activeSpec.detail}
          </p>
        </div>

        {inspectPacket && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 font-mono text-[11px] tabular-nums select-text">
            {/* Stripped / Never Stored Metadata */}
            <div
              className="rounded-xl border p-3.5"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--house-red) 32%, transparent)',
                backgroundColor:
                  'color-mix(in srgb, var(--house-red) 6%, var(--card))',
              }}
            >
              <div
                className="font-bold mb-2 flex items-center justify-between"
                style={{ color: 'var(--house-red)' }}
              >
                <span>✗ STRIPPED AT AIRGAP</span>
                <span>0 BYTES LOGGED</span>
              </div>
              <pre className="text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {JSON.stringify(
                  {
                    browserSessionCookie: isLoggedIn
                      ? 'PRESENT LOCALLY → BLOCKED'
                      : 'NONE',
                    clientIpHeader: 'DROPPED_AT_INGRESS',
                    studentRollNo: 'NEVER_READ',
                    exactTimestamp: 'TRUNCATED_TO_UTC_DAY',
                  },
                  null,
                  2,
                )}
              </pre>
            </div>

            {/* Actual Zero-Knowledge Stored Payload */}
            <div
              className="rounded-xl border p-3.5"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--house-green) 32%, transparent)',
                backgroundColor:
                  'color-mix(in srgb, var(--house-green) 6%, var(--card))',
              }}
            >
              <div
                className="font-bold mb-2 flex items-center justify-between"
                style={{ color: 'var(--house-green)' }}
              >
                <span>✓ CRYPTID STORED PAYLOAD</span>
                <span>ZERO-PII</span>
              </div>
              <pre className="text-foreground whitespace-pre-wrap leading-relaxed">
                {JSON.stringify(
                  {
                    category: normalizedCategory,
                    dayBucket: todayBucket,
                    contentChars: contentLength,
                    exifStrippedImages: attachmentCount,
                    powNonce: resolvedPowStatus,
                    trackingKey: '8-CHAR-RECEIPT',
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
