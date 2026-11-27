import { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  ISO_STUDIO_STYLES,
  cx,
  formatShortDigest,
  handleNodeKeyDown,
  isoBoxFaces,
  isoGridPaths,
  isoPath,
  isoPoint,
  isoPoly,
  isoPyramidFaces,
} from './iso-math';

export type NotaryPipelineStatus = 'IDLE' | 'LOADING' | 'VERIFIED' | 'FAILED';

export interface IsometricNotaryPipelineProps {
  status?: NotaryPipelineStatus;
  expectedHash?: string;
  onChainHash?: string;
  className?: string;
  compact?: boolean;
}

type StageId = 'vault' | 'diode' | 'amoy';

interface StageSpec {
  readonly id: StageId;
  readonly index: string;
  readonly shortLabel: string;
  readonly title: string;
  readonly zoneBadge: string;
  readonly boundaryNote: string;
  readonly payloadLabel: string;
}

const STAGE_SPECS: readonly StageSpec[] = [
  {
    id: 'vault',
    index: '01',
    shortLabel: 'Campus Vault',
    title: 'Campus PostgreSQL + MinIO Vault',
    zoneBadge: 'PRIVATE OFF-CHAIN',
    boundaryNote: 'Full student dossier, certificate PDFs, roll number & faculty approval logs stay strictly inside campus storage.',
    payloadLabel: 'record { student, rollNo, certFile, approvedBy }',
  },
  {
    id: 'diode',
    index: '02',
    shortLabel: 'SHA-256 Diode',
    title: 'Deterministic SHA-256 One-Way Conduit',
    zoneBadge: 'PII DEFLECTED',
    boundaryNote: 'Name, Roll No & Email stay inside the campus boundary; only a deterministic 32-byte digest crosses out.',
    payloadLabel: 'sha256(canonicalRecord) -> bytes32[32]',
  },
  {
    id: 'amoy',
    index: '03',
    shortLabel: 'Polygon Amoy',
    title: 'Polygon Amoy Notary Contract',
    zoneBadge: 'PUBLIC ZERO-PII RPC',
    boundaryNote: 'Recruiter browser calls achievementHashes(bytes32) directly over RPC—verifying faculty approval without trusting our server.',
    payloadLabel: 'achievementHashes(idBytes32) -> bytes32',
  },
];

export function IsometricNotaryPipeline({
  status = 'IDLE',
  expectedHash,
  onChainHash,
  className,
  compact = false,
}: IsometricNotaryPipelineProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [userSelection, setUserSelection] = useState<{
    stage: StageId;
    forStatus: NotaryPipelineStatus;
  } | null>(null);
  const [hoveredStage, setHoveredStage] = useState<StageId | null>(null);

  const defaultStageForStatus: StageId =
    status === 'VERIFIED' || status === 'FAILED' ? 'amoy' : 'diode';

  const selectedStage: StageId =
    userSelection && userSelection.forStatus === status
      ? userSelection.stage
      : defaultStageForStatus;

  const selectStage = (stage: StageId) => {
    setUserSelection({ stage, forStatus: status });
  };

  const activeStage = hoveredStage ?? selectedStage;
  const activeSpec = STAGE_SPECS.find((s) => s.id === activeStage) ?? STAGE_SPECS[1]!;

  // Accent resolution based on verification status
  const statusAccent =
    status === 'VERIFIED'
      ? 'var(--iso-emerald)'
      : status === 'FAILED'
        ? 'var(--iso-rose)'
        : 'var(--iso-vermilion)';

  const stageAccent = (stage: StageId): string => {
    if (stage === 'amoy' && (status === 'VERIFIED' || status === 'FAILED')) {
      return statusAccent;
    }
    if (status === 'VERIFIED' && activeStage === stage) {
      return 'var(--iso-emerald)';
    }
    return 'var(--iso-vermilion)';
  };

  // Isometric coordinate system:
  // Pipeline progresses from upper-left (-x/+y) -> center (0,0) -> lower-right (+x/-y)
  // so all 3 plinths sit side-by-side horizontally at true 30° isometric angles!
  const ox = 440;
  const oy = 188;

  const floorGrid = isoGridPaths(-230, 230, -230, 230, 38, 0, ox, oy);

  // Campus Privacy Boundary line cleanly centered in the Stage 02 -> Stage 03 gap (x - y = 120 => sx = 543.9)
  const boundaryLine = isoPath(
    [
      [-24, -144, 0],
      [108, -12, 0],
    ],
    ox,
    oy,
  );
  const boundaryLabelAnchor = isoPoint(-24, -144, 34, ox, oy);

  // --- STAGE 1: CAMPUS VAULT (-135, 95) -> screen left (~241, 168) ---
  const vPlinth = isoBoxFaces(-182, 52, 0, 88, 88, 14, ox, oy);
  const vFocusRing = isoPoly(
    [
      [-188, 46, 1],
      [-88, 46, 1],
      [-88, 146, 1],
      [-188, 146, 1],
    ],
    ox,
    oy,
  );
  // 3 stacked PostgreSQL + MinIO server rack blades
  const vRack1 = isoBoxFaces(-164, 68, 14, 52, 46, 14, ox, oy);
  const vRack2 = isoBoxFaces(-164, 68, 30, 52, 46, 14, ox, oy);
  const vRack3 = isoBoxFaces(-164, 68, 46, 52, 46, 14, ox, oy);
  // Isometric Vault Shield plate mounted on front-left face
  const vShieldPlate = isoBoxFaces(-154, 115, 18, 30, 6, 36, ox, oy);
  const vShieldCrest = isoPoly(
    [
      [-146, 122, 46],
      [-132, 122, 46],
      [-132, 122, 31],
      [-139, 122, 23],
      [-146, 122, 31],
    ],
    ox,
    oy,
  );
  const vBadgePos = isoPoint(-138, 138, 0, ox, oy);

  // --- CONDUIT 1 -> 2 (Vault -> SHA-256 Diode) ---
  const conduit1Main = isoPath(
    [
      [-94, 88, 8],
      [-62, 56, 8],
      [-44, 38, 8],
    ],
    ox,
    oy,
  );
  const conduit1Aux = isoPath(
    [
      [-94, 102, 8],
      [-56, 64, 8],
      [-44, 52, 8],
    ],
    ox,
    oy,
  );

  // --- STAGE 2: DETERMINISTIC SHA-256 DIODE (-44..44, -44..44) -> screen center (440, 188) ---
  const dPlinth = isoBoxFaces(-46, -46, 0, 92, 92, 14, ox, oy);
  const dFocusRing = isoPoly(
    [
      [-52, -52, 1],
      [52, -52, 1],
      [52, 52, 1],
      [-52, 52, 1],
    ],
    ox,
    oy,
  );
  // Left intake chamber + central laser aperture + right digest emitter
  const dIntake = isoBoxFaces(-30, -18, 14, 24, 44, 38, ox, oy);
  const dCore = isoBoxFaces(-4, -24, 14, 14, 52, 48, ox, oy);
  const dEmitter = isoBoxFaces(12, -14, 14, 20, 34, 28, ox, oy);
  const dPrismCap = isoPyramidFaces(3, 2, 62, 12, 78, ox, oy);

  // PII Deflection Spur (stays strictly left of Campus Boundary, routing forward-left to local tray)
  const piiDeflectPath = isoPath(
    [
      [-6, 28, 18],
      [-6, 68, 6],
      [18, 92, 4],
    ],
    ox,
    oy,
  );
  const piiTray = isoBoxFaces(-6, 74, 0, 48, 38, 5, ox, oy);
  const piiTrayPos = isoPoint(18, 95, 8, ox, oy);
  const dBadgePos = isoPoint(3, 2, 96, ox, oy);

  // --- CONDUIT 2 -> 3 (SHA-256 bytes32 Digest crossing Campus Boundary -> Polygon Amoy) ---
  const conduit2Digest = isoPath(
    [
      [46, -10, 10],
      [82, -46, 10],
      [104, -68, 10],
    ],
    ox,
    oy,
  );
  const digestTagPos = isoPoint(84, -46, 36, ox, oy);

  // --- STAGE 3: POLYGON AMOY NOTARY CONTRACT (94..184, -140..-50) -> screen right (~640, 168) ---
  // Ghosted parent block behind main notary block to express immutable chain
  const aPrevBlock = isoBoxFaces(102, -162, 8, 42, 42, 28, ox, oy);
  const aChainLink = isoPath(
    [
      [124, -120, 22],
      [134, -110, 22],
    ],
    ox,
    oy,
  );
  const aPlinth = isoBoxFaces(96, -140, 0, 90, 90, 14, ox, oy);
  const aFocusRing = isoPoly(
    [
      [90, -146, 1],
      [192, -146, 1],
      [192, -44, 1],
      [90, -44, 1],
    ],
    ox,
    oy,
  );
  // Immutable Notary Ledger Cube + Beacon Spire
  const aBlockBase = isoBoxFaces(114, -120, 14, 54, 54, 14, ox, oy);
  const aBlockCore = isoBoxFaces(120, -114, 28, 42, 42, 30, ox, oy);
  const aBeaconCap = isoPyramidFaces(141, -93, 58, 18, 76, ox, oy);
  const aBeaconTip = isoPoint(141, -93, 84, ox, oy);
  const aBadgePos = isoPoint(141, -46, 0, ox, oy);

  const animateConduits = !prefersReducedMotion;
  const conduit1Highlighted = activeStage === 'vault' || activeStage === 'diode' || status === 'LOADING';
  const conduit2Highlighted =
    activeStage === 'diode' ||
    activeStage === 'amoy' ||
    status === 'LOADING' ||
    status === 'VERIFIED' ||
    status === 'FAILED';

  const statusPillText =
    status === 'VERIFIED'
      ? 'ON-CHAIN MATCH VERIFIED'
      : status === 'FAILED'
        ? 'HASH MISMATCH DETECTED'
        : status === 'LOADING'
          ? 'QUERYING POLYGON AMOY RPC…'
          : 'IMMUTABLE NOTARY ARCHITECTURE';

  return (
    <div
      className={cx(
        'iso-studio-root w-full rounded-2xl border border-border bg-[var(--iso-canvas-bg)] text-foreground overflow-hidden select-none',
        className,
      )}
    >
      <style>{ISO_STUDIO_STYLES}</style>

      {/* Top Studio Schematic Header */}
      <div
        className={cx(
          'flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 sm:px-5',
          compact ? 'py-2.5' : 'py-3.5',
        )}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: statusAccent }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            ADR-01 • Off-Chain Vault → Polygon Amoy Notary
          </span>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide tabular-nums"
          style={{
            borderColor: `color-mix(in srgb, ${statusAccent} 35%, transparent)`,
            backgroundColor: `color-mix(in srgb, ${statusAccent} 10%, transparent)`,
            color: statusAccent,
          }}
        >
          {statusPillText}
        </span>
      </div>

      {/* Interactive 2.5D Isometric Schematic Stage */}
      <div className="relative w-full bg-[var(--iso-stage-well)]">
        <svg
          viewBox={compact ? '110 38 660 285' : '85 26 710 312'}
          className={cx('w-full h-auto block', compact ? 'max-h-[250px]' : 'max-h-[340px]')}
          role="group"
          aria-label="Interactive 3-stage isometric diagram of Cryptid's Immutable Notary architecture"
        >
          {/* Blueprint Isometric Floor Grid */}
          <path
            d={floorGrid}
            fill="none"
            stroke="var(--iso-grid-line)"
            strokeWidth="1"
          />

          {/* Campus Privacy Perimeter Line (Separating Stage 1/2 from Public Blockchain) */}
          <g aria-hidden="true">
            <path
              d={boundaryLine}
              fill="none"
              stroke="var(--iso-vermilion)"
              strokeWidth="1.4"
              strokeDasharray="5 5"
              opacity="0.65"
            />
          </g>

          {/* Ground Conduits */}
          <g aria-hidden="true">
            {/* Conduit 1 -> 2 */}
            <path
              d={conduit1Main}
              fill="none"
              stroke={conduit1Highlighted ? 'var(--iso-vermilion)' : 'var(--iso-conduit-idle)'}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d={conduit1Aux}
              fill="none"
              stroke="var(--iso-conduit-idle)"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            {conduit1Highlighted && animateConduits && (
              <path
                d={conduit1Main}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="iso-pulse-line"
              />
            )}

            {/* Conduit 2 -> 3 (32-byte SHA-256 Digest only) */}
            <path
              d={conduit2Digest}
              fill="none"
              stroke={
                conduit2Highlighted
                  ? status === 'VERIFIED'
                    ? 'var(--iso-emerald)'
                    : status === 'FAILED'
                      ? 'var(--iso-rose)'
                      : 'var(--iso-vermilion)'
                  : 'var(--iso-conduit-idle)'
              }
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {conduit2Highlighted && animateConduits && (
              <path
                d={conduit2Digest}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="iso-pulse-line"
              />
            )}
          </g>

          {/* ============================================================== */}
          {/* STAGE 3 (Back-Right in depth): POLYGON AMOY NOTARY CONTRACT     */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'amoy'}
            aria-label="Stage 3: Polygon Amoy Notary Contract. Click to inspect on-chain hash verification."
            data-active={activeStage === 'amoy'}
            className="iso-node"
            onClick={() => selectStage('amoy')}
            onMouseEnter={() => setHoveredStage('amoy')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('amoy')}
            onKeyDown={(e) => handleNodeKeyDown(e, () => selectStage('amoy'))}
          >
            {/* Ghosted previous chain block */}
            <g opacity="0.45">
              <polygon points={aPrevBlock.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke-soft)" strokeWidth="1.1" />
              <polygon points={aPrevBlock.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke-soft)" strokeWidth="1.1" />
              <polygon points={aPrevBlock.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke-soft)" strokeWidth="1.1" />
              <path d={aChainLink} stroke="var(--iso-stroke-soft)" strokeWidth="1.5" strokeDasharray="2 2" />
            </g>

            {/* Shadow & Focus Ring */}
            <polygon points={aPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={aFocusRing}
              fill="none"
              stroke={stageAccent('amoy')}
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            {/* Plinth */}
            <polygon
              points={aPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={activeStage === 'amoy' || status === 'VERIFIED' || status === 'FAILED' ? stageAccent('amoy') : 'var(--iso-stroke)'}
              strokeWidth={activeStage === 'amoy' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon points={aPlinth.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={aPlinth.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Ledger Base Pedestal */}
            <polygon points={aBlockBase.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={aBlockBase.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={aBlockBase.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            {/* Immutable Notary Contract Cube */}
            <polygon points={aBlockCore.top} fill="var(--iso-ink-top)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={aBlockCore.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={aBlockCore.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Beacon Pyramid Cap */}
            <polygon
              points={aBeaconCap.leftFace}
              fill={activeStage === 'amoy' || status === 'VERIFIED' || status === 'FAILED' ? stageAccent('amoy') : 'var(--iso-obj-left)'}
              fillOpacity={activeStage === 'amoy' || status !== 'IDLE' ? '0.88' : '1'}
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={aBeaconCap.rightFace}
              fill={activeStage === 'amoy' || status === 'VERIFIED' || status === 'FAILED' ? stageAccent('amoy') : 'var(--iso-obj-right)'}
              fillOpacity={activeStage === 'amoy' || status !== 'IDLE' ? '0.72' : '1'}
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {/* Verification Beacon Halo */}
            <circle
              cx={aBeaconTip.x}
              cy={aBeaconTip.y - 4}
              r="9"
              fill="var(--iso-label-bg)"
              stroke={stageAccent('amoy')}
              strokeWidth="1.6"
            />
            {status === 'FAILED' ? (
              <path
                d={`M ${aBeaconTip.x - 3} ${aBeaconTip.y - 7} L ${aBeaconTip.x + 3} ${aBeaconTip.y - 1} M ${aBeaconTip.x + 3} ${aBeaconTip.y - 7} L ${aBeaconTip.x - 3} ${aBeaconTip.y - 1}`}
                stroke="var(--iso-rose)"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            ) : (
              <path
                d={`M ${aBeaconTip.x - 3.5} ${aBeaconTip.y - 4} L ${aBeaconTip.x - 1} ${aBeaconTip.y - 1.5} L ${aBeaconTip.x + 4} ${aBeaconTip.y - 6.5}`}
                fill="none"
                stroke={status === 'VERIFIED' ? 'var(--iso-emerald)' : 'var(--iso-vermilion)'}
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Plinth Caption Tag */}
            <g transform={`translate(${aBadgePos.x + 12}, ${aBadgePos.y + 18})`}>
              <rect
                x="-62"
                y="-10"
                width="124"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={activeStage === 'amoy' ? stageAccent('amoy') : 'var(--iso-stroke-soft)'}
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
                03 POLYGON AMOY
              </text>
            </g>
          </g>

          {/* ============================================================== */}
          {/* STAGE 2 (Center): DETERMINISTIC SHA-256 ONE-WAY DIODE          */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'diode'}
            aria-label="Stage 2: Deterministic SHA-256 One-Way Conduit. Click to inspect how PII stays inside campus."
            data-active={activeStage === 'diode'}
            className="iso-node"
            onClick={() => selectStage('diode')}
            onMouseEnter={() => setHoveredStage('diode')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('diode')}
            onKeyDown={(e) => handleNodeKeyDown(e, () => selectStage('diode'))}
          >
            <polygon points={dPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={dFocusRing}
              fill="none"
              stroke={stageAccent('diode')}
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            {/* Base Plinth */}
            <polygon
              points={dPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={activeStage === 'diode' ? stageAccent('diode') : 'var(--iso-stroke)'}
              strokeWidth={activeStage === 'diode' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon points={dPlinth.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={dPlinth.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* Intake Chamber */}
            <polygon points={dIntake.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={dIntake.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={dIntake.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            {/* Central Cryptographic Hash Gate */}
            <polygon
              points={dCore.top}
              fill={activeStage === 'diode' || status === 'LOADING' ? 'var(--iso-vermilion)' : 'var(--iso-ink-top)'}
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={dCore.left}
              fill={activeStage === 'diode' || status === 'LOADING' ? '#E04800' : 'var(--iso-ink-left)'}
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={dCore.right}
              fill={activeStage === 'diode' || status === 'LOADING' ? '#BA3B00' : 'var(--iso-ink-right)'}
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            {/* Prism Cap */}
            <polygon points={dPrismCap.leftFace} fill="var(--iso-vermilion)" fillOpacity="0.9" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />
            <polygon points={dPrismCap.rightFace} fill="#CC4300" fillOpacity="0.9" stroke="var(--iso-stroke)" strokeWidth="1.25" strokeLinejoin="round" />

            {/* Digest Emitter */}
            <polygon points={dEmitter.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={dEmitter.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={dEmitter.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />

            {/* Deflected PII Spur & Local Retention Tray (Inside Campus Boundary!) */}
            <polygon points={piiTray.top} fill="var(--iso-sunken-top)" stroke="var(--iso-stroke-soft)" strokeWidth="1.15" strokeLinejoin="round" />
            <polygon points={piiTray.left} fill="var(--iso-sunken-wall)" stroke="var(--iso-stroke-soft)" strokeWidth="1.15" strokeLinejoin="round" />
            <polygon points={piiTray.right} fill="var(--iso-sunken-wall)" stroke="var(--iso-stroke-soft)" strokeWidth="1.15" strokeLinejoin="round" />
            <path
              d={piiDeflectPath}
              fill="none"
              stroke="var(--iso-rose)"
              strokeWidth="1.6"
              strokeDasharray="3 3"
            />
            <g transform={`translate(${piiTrayPos.x + 12}, ${piiTrayPos.y + 18})`}>
              <rect
                x="-76"
                y="-11"
                width="152"
                height="20"
                rx="5"
                fill="var(--iso-label-bg)"
                stroke="var(--iso-rose)"
                strokeWidth="1"
              />
              <text
                x="0"
                y="2.5"
                textAnchor="middle"
                fontSize="8.2"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill="var(--iso-rose)"
              >
                ✗ NAME • ROLL • EMAIL KEPT
              </text>
            </g>

            {/* Plinth Caption Tag */}
            <g transform={`translate(${dBadgePos.x}, ${dBadgePos.y})`}>
              <rect
                x="-58"
                y="-10"
                width="116"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={activeStage === 'diode' ? stageAccent('diode') : 'var(--iso-stroke-soft)'}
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
                02 SHA-256 DIODE
              </text>
            </g>
          </g>

          {/* ============================================================== */}
          {/* STAGE 1 (Front-Left): CAMPUS POSTGRESQL + MINIO VAULT          */}
          {/* ============================================================== */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStage === 'vault'}
            aria-label="Stage 1: Campus PostgreSQL and MinIO Vault. Click to inspect private off-chain dossier storage."
            data-active={activeStage === 'vault'}
            className="iso-node"
            onClick={() => selectStage('vault')}
            onMouseEnter={() => setHoveredStage('vault')}
            onMouseLeave={() => setHoveredStage(null)}
            onFocus={() => selectStage('vault')}
            onKeyDown={(e) => handleNodeKeyDown(e, () => selectStage('vault'))}
          >
            <polygon points={vPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={vFocusRing}
              fill="none"
              stroke={stageAccent('vault')}
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            {/* Plinth */}
            <polygon
              points={vPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={activeStage === 'vault' ? stageAccent('vault') : 'var(--iso-stroke)'}
              strokeWidth={activeStage === 'vault' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon points={vPlinth.left} fill="var(--iso-plinth-left)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />
            <polygon points={vPlinth.right} fill="var(--iso-plinth-right)" stroke="var(--iso-stroke)" strokeWidth="1.35" strokeLinejoin="round" />

            {/* 3 Stacked Server Rack Blades */}
            {[vRack1, vRack2, vRack3].map((rack, idx) => (
              <g key={idx}>
                <polygon
                  points={rack.top}
                  fill={idx === 2 && activeStage === 'vault' ? 'var(--iso-obj-top)' : 'var(--iso-ink-top)'}
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <polygon points={rack.left} fill="var(--iso-ink-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
                <polygon points={rack.right} fill="var(--iso-ink-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
              </g>
            ))}

            {/* Rack Status LEDs on right blade face */}
            {[21, 37, 53].map((zLed, idx) => {
              const led = isoPoint(-112, 92, zLed, ox, oy);
              return (
                <circle
                  key={idx}
                  cx={led.x}
                  cy={led.y}
                  r="2.1"
                  fill={idx === 2 ? 'var(--iso-vermilion)' : 'var(--iso-emerald)'}
                />
              );
            })}

            {/* Isometric Vault Shield Plate */}
            <polygon points={vShieldPlate.top} fill="var(--iso-obj-top)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={vShieldPlate.left} fill="var(--iso-obj-left)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={vShieldPlate.right} fill="var(--iso-obj-right)" stroke="var(--iso-stroke)" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon
              points={vShieldCrest}
              fill={activeStage === 'vault' ? 'var(--iso-vermilion)' : 'var(--iso-emerald)'}
              fillOpacity="0.85"
              stroke="var(--iso-stroke)"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />

            {/* Plinth Caption Tag */}
            <g transform={`translate(${vBadgePos.x - 14}, ${vBadgePos.y + 18})`}>
              <rect
                x="-60"
                y="-10"
                width="120"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={activeStage === 'vault' ? stageAccent('vault') : 'var(--iso-stroke-soft)'}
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
                01 CAMPUS VAULT
              </text>
            </g>
          </g>

          {/* Top Callout Layer (Rendered after all 3 stages so cubes never occlude badges) */}
          <g aria-hidden="true">
            {/* Campus Privacy Boundary Callout */}
            <g transform={`translate(${boundaryLabelAnchor.x}, ${boundaryLabelAnchor.y})`}>
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="34"
                stroke="var(--iso-vermilion)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <rect
                x="-68"
                y="-18"
                width="136"
                height="18"
                rx="9"
                fill="var(--iso-label-bg)"
                stroke="var(--iso-vermilion)"
                strokeWidth="1.1"
              />
              <text
                x="0"
                y="-6"
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                letterSpacing="0.08em"
                fill="var(--iso-vermilion)"
              >
                CAMPUS PII BOUNDARY
              </text>
            </g>

            {/* Outbound bytes32 Digest Callout in Stage 02 -> 03 Gap */}
            <g transform={`translate(${digestTagPos.x}, ${digestTagPos.y})`}>
              <line
                x1="0"
                y1="7"
                x2="0"
                y2="24"
                stroke={conduit2Highlighted ? statusAccent : 'var(--iso-stroke-soft)'}
                strokeWidth="1.1"
                strokeDasharray="2 2"
              />
              <rect
                x="-44"
                y="-10"
                width="88"
                height="17"
                rx="5"
                fill="var(--iso-label-bg)"
                stroke={conduit2Highlighted ? statusAccent : 'var(--iso-stroke-soft)'}
                strokeWidth="1.1"
              />
              <text
                x="0"
                y="1.5"
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="600"
                fill="var(--iso-label-ink)"
              >
                bytes32 ONLY
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Interactive Layer Selector + Tabular Specification Strip */}
      <div className={cx('border-t border-border bg-[var(--iso-canvas-bg)]', compact ? 'p-3.5' : 'p-4 sm:p-5')}>
        {/* Accessible Stage Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Notary Pipeline Stages">
            {STAGE_SPECS.map((stage) => {
              const isSelected = activeStage === stage.id;
              const accent = stageAccent(stage.id);
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectStage(stage.id)}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums',
                    'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                    isSelected
                      ? 'text-white shadow-xs'
                      : 'border-border bg-secondary/60 text-muted-foreground hover:text-foreground',
                  )}
                  style={
                    isSelected
                      ? { backgroundColor: accent, borderColor: accent }
                      : undefined
                  }
                >
                  <span>{stage.index}</span>
                  <span>{stage.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-md border border-border bg-muted/50 text-muted-foreground">
            {activeSpec.zoneBadge}
          </span>
        </div>

        {/* Active Layer Specification & Live Hash Readout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className={cx(compact ? 'md:col-span-7' : 'md:col-span-7')}>
            <div className="text-sm font-bold text-foreground mb-0.5">{activeSpec.title}</div>
            <p className="text-xs text-muted-foreground leading-relaxed">{activeSpec.boundaryNote}</p>
          </div>

          <div className="md:col-span-5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mb-1">
              <span>SCHEMA / DIGEST</span>
              <span style={{ color: statusAccent }} className="font-semibold">
                {status}
              </span>
            </div>
            {expectedHash || onChainHash ? (
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">DB SHA-256:</span>
                  <span className="font-semibold text-foreground">{formatShortDigest(expectedHash, '—')}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Amoy RPC:</span>
                  <span className="font-semibold text-foreground">
                    {status === 'LOADING' ? 'fetching…' : formatShortDigest(onChainHash, '0x00000000…0000')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[11px] font-semibold text-foreground truncate">{activeSpec.payloadLabel}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
