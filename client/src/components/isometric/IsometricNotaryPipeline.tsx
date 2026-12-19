import { useEffect, useMemo, useState } from 'react';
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

export type NotaryPipelineStatus =
  | 'IDLE'
  | 'LOADING'
  | 'VERIFIED'
  | 'FAILED'
  | 'OFFLINE'
  | 'NOT_FOUND';

export interface IsometricNotaryPipelineProps {
  status?: NotaryPipelineStatus;
  expectedHash?: string;
  onChainHash?: string;
  defaultSimulatorOpen?: boolean;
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
    shortLabel: 'Department DB',
    title: 'Department Database & File Storage',
    zoneBadge: 'PRIVATE OFF-CHAIN',
    boundaryNote:
      'Student profiles, certificate PDFs, roll numbers, and approval logs stay inside the department database.',
    payloadLabel: 'record { student, rollNo, certFile, approvedBy }',
  },
  {
    id: 'diode',
    index: '02',
    shortLabel: 'SHA-256 Filter',
    title: 'One-Way SHA-256 Hash Filter',
    zoneBadge: 'PII KEPT OFF-CHAIN',
    boundaryNote:
      'Names, roll numbers, and emails stay off-chain. Only a 32-byte SHA-256 hash crosses out.',
    payloadLabel: 'sha256(record) -> bytes32[32]',
  },
  {
    id: 'amoy',
    index: '03',
    shortLabel: 'Polygon Amoy',
    title: 'Polygon Amoy CryptidRegistry Contract',
    zoneBadge: 'PUBLIC ZERO-PII CHECK',
    boundaryNote:
      'Your browser calls CryptidRegistry.verifyHash(sha256) directly on Polygon Amoy to confirm faculty approval without trusting our server.',
    payloadLabel: 'verifyHash(sha256Digest) -> (bool, address)',
  },
];

interface SampleNotaryRecord {
  readonly student: string;
  readonly title: string;
  readonly points: number;
  readonly approvedBy: string;
}

const CANONICAL_SAMPLE_RECORD: SampleNotaryRecord = {
  student: '722823CYS042',
  title: '1st Place · National CTF',
  points: 250,
  approvedBy: 'Faculty Senate',
};

async function computeWebCryptoSha256(
  record: SampleNotaryRecord,
): Promise<string> {
  const canonical = JSON.stringify({
    student: record.student,
    title: record.title,
    points: record.points,
    approvedBy: record.approvedBy,
  });
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(canonical);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `0x${hex}`;
  }
  return '0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
}

function countDiffHexChars(a: string, b: string): number {
  const cleanA = a.replace(/^0x/i, '');
  const cleanB = b.replace(/^0x/i, '');
  const len = Math.min(cleanA.length, cleanB.length);
  let diff = Math.abs(cleanA.length - cleanB.length);
  for (let i = 0; i < len; i++) {
    if (cleanA[i] !== cleanB[i]) diff++;
  }
  return diff;
}

type SimulatorPreset = 'authentic' | 'tamper-points' | 'tamper-title' | 'custom';

export function IsometricNotaryPipeline({
  status = 'IDLE',
  expectedHash,
  onChainHash,
  defaultSimulatorOpen,
  className,
  compact = false,
}: IsometricNotaryPipelineProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [userSelection, setUserSelection] = useState<{
    stage: StageId;
    forStatus: NotaryPipelineStatus;
  } | null>(null);
  const [hoveredStage, setHoveredStage] = useState<StageId | null>(null);

  // Interactive WebCrypto SHA-256 Avalanche Simulator State
  const [simToggleOverride, setSimToggleOverride] = useState<boolean | null>(
    defaultSimulatorOpen ?? null,
  );
  const [simPreset, setSimPreset] = useState<SimulatorPreset>('authentic');
  const [simTitle, setSimTitle] = useState<string>(
    CANONICAL_SAMPLE_RECORD.title,
  );
  const [simPoints, setSimPoints] = useState<number>(
    CANONICAL_SAMPLE_RECORD.points,
  );
  const [onChainSampleHash, setOnChainSampleHash] = useState<string>('');
  const [liveSampleHash, setLiveSampleHash] = useState<string>('');

  // Simulator is automatically visible when IDLE or OFFLINE (unless compact or explicitly closed)
  const isSimulatorOpen =
    simToggleOverride !== null
      ? simToggleOverride
      : !compact && (status === 'IDLE' || status === 'OFFLINE');

  // Compute canonical anchored sample digest once on mount
  useEffect(() => {
    let cancelled = false;
    void computeWebCryptoSha256(CANONICAL_SAMPLE_RECORD).then((digest) => {
      if (!cancelled) {
        setOnChainSampleHash(digest);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Recompute live SHA-256 digest instantaneously whenever sample record fields mutate
  useEffect(() => {
    let cancelled = false;
    void computeWebCryptoSha256({
      student: CANONICAL_SAMPLE_RECORD.student,
      title: simTitle,
      points: simPoints,
      approvedBy: CANONICAL_SAMPLE_RECORD.approvedBy,
    }).then((digest) => {
      if (!cancelled) {
        setLiveSampleHash(digest);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [simTitle, simPoints]);

  const applyPreset = (preset: Exclude<SimulatorPreset, 'custom'>) => {
    setSimPreset(preset);
    if (preset === 'authentic') {
      setSimTitle(CANONICAL_SAMPLE_RECORD.title);
      setSimPoints(CANONICAL_SAMPLE_RECORD.points);
    } else if (preset === 'tamper-points') {
      setSimTitle(CANONICAL_SAMPLE_RECORD.title);
      setSimPoints(CANONICAL_SAMPLE_RECORD.points + 1000);
    } else if (preset === 'tamper-title') {
      setSimTitle('1st Place · National CTf');
      setSimPoints(CANONICAL_SAMPLE_RECORD.points);
    }
  };

  const hasLiveExternalHashes = Boolean(expectedHash || onChainHash);
  const simActiveOnConduit = isSimulatorOpen && !hasLiveExternalHashes;
  const isSimMatch = Boolean(
    onChainSampleHash &&
      liveSampleHash &&
      onChainSampleHash.toLowerCase() === liveSampleHash.toLowerCase(),
  );
  const mutatedHexCount = useMemo(
    () =>
      onChainSampleHash && liveSampleHash
        ? countDiffHexChars(onChainSampleHash, liveSampleHash)
        : 0,
    [onChainSampleHash, liveSampleHash],
  );

  // Effective visual outcome driving Stage 02 -> 03 conduit & Polygon Amoy beacon
  const effectiveMatchState: 'match' | 'mismatch' | 'neutral' =
    status === 'VERIFIED'
      ? 'match'
      : status === 'FAILED'
        ? 'mismatch'
        : simActiveOnConduit && onChainSampleHash && liveSampleHash
          ? isSimMatch
            ? 'match'
            : 'mismatch'
          : 'neutral';

  const defaultStageForStatus: StageId =
    status === 'VERIFIED' || status === 'FAILED'
      ? 'amoy'
      : status === 'NOT_FOUND' || status === 'OFFLINE'
        ? 'vault'
        : 'diode';

  const selectedStage: StageId =
    userSelection && userSelection.forStatus === status
      ? userSelection.stage
      : defaultStageForStatus;

  const selectStage = (stage: StageId) => {
    setUserSelection({ stage, forStatus: status });
  };

  const activeStage = hoveredStage ?? selectedStage;
  const activeSpec =
    STAGE_SPECS.find((s) => s.id === activeStage) ?? STAGE_SPECS[1]!;

  // Accent resolution across all 6 NotaryPipelineStatus states + simulator override
  const statusAccent =
    status === 'VERIFIED'
      ? 'var(--iso-emerald)'
      : status === 'FAILED'
        ? 'var(--iso-rose)'
        : status === 'OFFLINE'
          ? 'var(--iso-amber)'
          : status === 'NOT_FOUND'
            ? 'var(--iso-label-muted)'
            : effectiveMatchState === 'mismatch'
              ? 'var(--iso-rose)'
              : effectiveMatchState === 'match' && simPreset !== 'authentic'
                ? 'var(--iso-emerald)'
                : 'var(--iso-vermilion)';

  const conduit2Accent =
    effectiveMatchState === 'match'
      ? 'var(--iso-emerald)'
      : effectiveMatchState === 'mismatch'
        ? 'var(--iso-rose)'
        : 'var(--iso-vermilion)';

  const stageAccent = (stage: StageId): string => {
    if (stage === 'amoy' && effectiveMatchState !== 'neutral') {
      return conduit2Accent;
    }
    if (stage === 'vault' && status === 'OFFLINE') {
      return 'var(--iso-amber)';
    }
    if (stage === 'vault' && status === 'NOT_FOUND') {
      return 'var(--iso-label-muted)';
    }
    if (status === 'VERIFIED' && activeStage === stage) {
      return 'var(--iso-emerald)';
    }
    return 'var(--iso-vermilion)';
  };

  const ox = 440;
  const oy = 188;

  const floorGrid = isoGridPaths(-230, 230, -230, 230, 38, 0, ox, oy);

  const boundaryLine = isoPath(
    [
      [-24, -144, 0],
      [108, -12, 0],
    ],
    ox,
    oy,
  );
  const boundaryLabelAnchor = isoPoint(-24, -144, 34, ox, oy);

  // --- STAGE 1: CAMPUS VAULT ---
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
  const vRack1 = isoBoxFaces(-164, 68, 14, 52, 46, 14, ox, oy);
  const vRack2 = isoBoxFaces(-164, 68, 30, 52, 46, 14, ox, oy);
  const vRack3 = isoBoxFaces(-164, 68, 46, 52, 46, 14, ox, oy);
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

  // --- CONDUIT 1 -> 2 ---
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

  // --- STAGE 2: DETERMINISTIC SHA-256 DIODE ---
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
  const dIntake = isoBoxFaces(-30, -18, 14, 24, 44, 38, ox, oy);
  const dCore = isoBoxFaces(-4, -24, 14, 14, 52, 48, ox, oy);
  const dEmitter = isoBoxFaces(12, -14, 14, 20, 34, 28, ox, oy);
  const dPrismCap = isoPyramidFaces(3, 2, 62, 12, 78, ox, oy);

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

  // --- CONDUIT 2 -> 3 ---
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

  // --- STAGE 3: POLYGON AMOY NOTARY CONTRACT ---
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
  const aBlockBase = isoBoxFaces(114, -120, 14, 54, 54, 14, ox, oy);
  const aBlockCore = isoBoxFaces(120, -114, 28, 42, 42, 30, ox, oy);
  const aBeaconCap = isoPyramidFaces(141, -93, 58, 18, 76, ox, oy);
  const aBeaconTip = isoPoint(141, -93, 84, ox, oy);
  const aBadgePos = isoPoint(141, -46, 0, ox, oy);

  const animateConduits = !prefersReducedMotion;
  const conduit1Highlighted =
    (status !== 'OFFLINE' && status !== 'NOT_FOUND') &&
    (activeStage === 'vault' || activeStage === 'diode' || status === 'LOADING' || simActiveOnConduit);
  const conduit2Highlighted =
    activeStage === 'diode' ||
    activeStage === 'amoy' ||
    status === 'LOADING' ||
    effectiveMatchState !== 'neutral';

  const statusPillText =
    status === 'VERIFIED'
      ? 'ON-CHAIN MATCH VERIFIED'
      : status === 'FAILED'
        ? 'TAMPER / HASH MISMATCH DETECTED'
        : status === 'OFFLINE'
          ? 'VERIFICATION OFFLINE'
          : status === 'NOT_FOUND'
            ? 'ID NOT FOUND'
            : status === 'LOADING'
              ? 'CHECKING POLYGON AMOY…'
              : 'VERIFICATION PIPELINE';

  const conduit2CalloutLabel =
    effectiveMatchState === 'mismatch'
      ? '✗ HASH MISMATCH'
      : effectiveMatchState === 'match' && (status === 'VERIFIED' || simActiveOnConduit)
        ? '✓ bytes32 MATCH'
        : 'bytes32 ONLY';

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
            className="inline-block size-2 rounded-xs rotate-45"
            style={{ backgroundColor: statusAccent }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Verification Pipeline · Department Database → Polygon Amoy
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={isSimulatorOpen}
            onClick={() => setSimToggleOverride(!isSimulatorOpen)}
            className={cx(
              'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
              isSimulatorOpen
                ? 'border-[#FF5400] bg-[#FF5400] text-white'
                : 'border-border bg-secondary/70 text-foreground hover-fine:hover:border-[#FF5400]/50',
            )}
          >
            <span>
              {isSimulatorOpen
                ? 'Hide hash demo'
                : 'Try hash demo'}
            </span>
          </button>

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
      </div>

      {/* Interactive 2.5D Isometric Schematic Stage */}
      <div className="relative w-full bg-[var(--iso-stage-well)]">
        <svg
          viewBox={compact ? '110 38 660 285' : '85 26 710 312'}
          className={cx(
            'w-full h-auto block',
            compact ? 'max-h-[250px]' : 'max-h-[340px]',
          )}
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

          {/* Campus Privacy Perimeter Line */}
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
            <path
              d={conduit1Main}
              fill="none"
              stroke={
                conduit1Highlighted
                  ? 'var(--iso-vermilion)'
                  : 'var(--iso-conduit-idle)'
              }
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

            <path
              d={conduit2Digest}
              fill="none"
              stroke={
                conduit2Highlighted ? conduit2Accent : 'var(--iso-conduit-idle)'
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
          {/* STAGE 3 (Back-Right): POLYGON AMOY NOTARY CONTRACT             */}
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
            <g opacity="0.45">
              <polygon
                points={aPrevBlock.top}
                fill="var(--iso-obj-top)"
                stroke="var(--iso-stroke-soft)"
                strokeWidth="1.1"
              />
              <polygon
                points={aPrevBlock.left}
                fill="var(--iso-obj-left)"
                stroke="var(--iso-stroke-soft)"
                strokeWidth="1.1"
              />
              <polygon
                points={aPrevBlock.right}
                fill="var(--iso-obj-right)"
                stroke="var(--iso-stroke-soft)"
                strokeWidth="1.1"
              />
              <path
                d={aChainLink}
                stroke="var(--iso-stroke-soft)"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
            </g>

            <polygon points={aPlinth.shadow} fill="var(--iso-shadow)" />
            <polygon
              points={aFocusRing}
              fill="none"
              stroke={stageAccent('amoy')}
              strokeWidth="2"
              strokeDasharray="4 3"
              className="iso-focus-ring"
            />

            <polygon
              points={aPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={
                activeStage === 'amoy' || effectiveMatchState !== 'neutral'
                  ? stageAccent('amoy')
                  : 'var(--iso-stroke)'
              }
              strokeWidth={activeStage === 'amoy' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon
              points={aPlinth.left}
              fill="var(--iso-plinth-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={aPlinth.right}
              fill="var(--iso-plinth-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={aBlockBase.top}
              fill="var(--iso-obj-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={aBlockBase.left}
              fill="var(--iso-obj-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={aBlockBase.right}
              fill="var(--iso-obj-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <polygon
              points={aBlockCore.top}
              fill="var(--iso-ink-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={aBlockCore.left}
              fill="var(--iso-ink-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={aBlockCore.right}
              fill="var(--iso-ink-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={aBeaconCap.leftFace}
              fill={
                activeStage === 'amoy' || effectiveMatchState !== 'neutral'
                  ? stageAccent('amoy')
                  : 'var(--iso-obj-left)'
              }
              fillOpacity={
                activeStage === 'amoy' || effectiveMatchState !== 'neutral'
                  ? '0.88'
                  : '1'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={aBeaconCap.rightFace}
              fill={
                activeStage === 'amoy' || effectiveMatchState !== 'neutral'
                  ? stageAccent('amoy')
                  : 'var(--iso-obj-right)'
              }
              fillOpacity={
                activeStage === 'amoy' || effectiveMatchState !== 'neutral'
                  ? '0.72'
                  : '1'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <circle
              cx={aBeaconTip.x}
              cy={aBeaconTip.y - 4}
              r="9"
              fill="var(--iso-label-bg)"
              stroke={stageAccent('amoy')}
              strokeWidth="1.6"
            />
            {effectiveMatchState === 'mismatch' ? (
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
                stroke={
                  effectiveMatchState === 'match'
                    ? 'var(--iso-emerald)'
                    : 'var(--iso-vermilion)'
                }
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            <g transform={`translate(${aBadgePos.x + 12}, ${aBadgePos.y + 18})`}>
              <rect
                x="-62"
                y="-10"
                width="124"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'amoy'
                    ? stageAccent('amoy')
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

            <polygon
              points={dPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={
                activeStage === 'diode'
                  ? stageAccent('diode')
                  : 'var(--iso-stroke)'
              }
              strokeWidth={activeStage === 'diode' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon
              points={dPlinth.left}
              fill="var(--iso-plinth-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={dPlinth.right}
              fill="var(--iso-plinth-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={dIntake.top}
              fill="var(--iso-obj-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={dIntake.left}
              fill="var(--iso-obj-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={dIntake.right}
              fill="var(--iso-obj-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <polygon
              points={dCore.top}
              fill={
                activeStage === 'diode' || status === 'LOADING'
                  ? 'var(--iso-vermilion)'
                  : 'var(--iso-ink-top)'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={dCore.left}
              fill={
                activeStage === 'diode' || status === 'LOADING'
                  ? '#E04800'
                  : 'var(--iso-ink-left)'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={dCore.right}
              fill={
                activeStage === 'diode' || status === 'LOADING'
                  ? '#BA3B00'
                  : 'var(--iso-ink-right)'
              }
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            <polygon
              points={dPrismCap.leftFace}
              fill="var(--iso-vermilion)"
              fillOpacity="0.9"
              stroke="var(--iso-stroke)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <polygon
              points={dPrismCap.rightFace}
              fill="#CC4300"
              fillOpacity="0.9"
              stroke="var(--iso-stroke)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />

            <polygon
              points={dEmitter.top}
              fill="var(--iso-obj-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={dEmitter.left}
              fill="var(--iso-obj-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={dEmitter.right}
              fill="var(--iso-obj-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {/* Deflected PII Spur & Local Retention Tray */}
            <polygon
              points={piiTray.top}
              fill="var(--iso-sunken-top)"
              stroke="var(--iso-stroke-soft)"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <polygon
              points={piiTray.left}
              fill="var(--iso-sunken-wall)"
              stroke="var(--iso-stroke-soft)"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <polygon
              points={piiTray.right}
              fill="var(--iso-sunken-wall)"
              stroke="var(--iso-stroke-soft)"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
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

            <g transform={`translate(${dBadgePos.x}, ${dBadgePos.y})`}>
              <rect
                x="-58"
                y="-10"
                width="116"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'diode'
                    ? stageAccent('diode')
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
            aria-label="Stage 1: Department Database and file storage. Click to inspect private off-chain record storage."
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

            <polygon
              points={vPlinth.top}
              fill="var(--iso-plinth-top)"
              stroke={
                activeStage === 'vault' || status === 'OFFLINE' || status === 'NOT_FOUND'
                  ? stageAccent('vault')
                  : 'var(--iso-stroke)'
              }
              strokeWidth={activeStage === 'vault' ? '1.8' : '1.35'}
              strokeLinejoin="round"
            />
            <polygon
              points={vPlinth.left}
              fill="var(--iso-plinth-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <polygon
              points={vPlinth.right}
              fill="var(--iso-plinth-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            {[vRack1, vRack2, vRack3].map((rack, idx) => (
              <g key={idx}>
                <polygon
                  points={rack.top}
                  fill={
                    idx === 2 && activeStage === 'vault'
                      ? 'var(--iso-obj-top)'
                      : 'var(--iso-ink-top)'
                  }
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <polygon
                  points={rack.left}
                  fill="var(--iso-ink-left)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <polygon
                  points={rack.right}
                  fill="var(--iso-ink-right)"
                  stroke="var(--iso-stroke)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {[21, 37, 53].map((zLed, idx) => {
              const led = isoPoint(-112, 92, zLed, ox, oy);
              return (
                <circle
                  key={idx}
                  cx={led.x}
                  cy={led.y}
                  r="2.1"
                  fill={
                    status === 'OFFLINE'
                      ? 'var(--iso-amber)'
                      : idx === 2
                        ? 'var(--iso-vermilion)'
                        : 'var(--iso-emerald)'
                  }
                />
              );
            })}

            <polygon
              points={vShieldPlate.top}
              fill="var(--iso-obj-top)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={vShieldPlate.left}
              fill="var(--iso-obj-left)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={vShieldPlate.right}
              fill="var(--iso-obj-right)"
              stroke="var(--iso-stroke)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points={vShieldCrest}
              fill={
                status === 'OFFLINE'
                  ? 'var(--iso-amber)'
                  : activeStage === 'vault'
                    ? 'var(--iso-vermilion)'
                    : 'var(--iso-emerald)'
              }
              fillOpacity="0.85"
              stroke="var(--iso-stroke)"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />

            <g transform={`translate(${vBadgePos.x - 14}, ${vBadgePos.y + 18})`}>
              <rect
                x="-60"
                y="-10"
                width="120"
                height="20"
                rx="6"
                fill="var(--iso-label-bg)"
                stroke={
                  activeStage === 'vault'
                    ? stageAccent('vault')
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
                01 DEPT DATABASE
              </text>
            </g>
          </g>

          {/* Top Callout Layer */}
          <g aria-hidden="true">
            <g
              transform={`translate(${boundaryLabelAnchor.x}, ${boundaryLabelAnchor.y})`}
            >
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
                stroke={
                  conduit2Highlighted ? conduit2Accent : 'var(--iso-stroke-soft)'
                }
                strokeWidth="1.1"
                strokeDasharray="2 2"
              />
              <rect
                x="-54"
                y="-10"
                width="108"
                height="18"
                rx="5"
                fill="var(--iso-label-bg)"
                stroke={
                  conduit2Highlighted ? conduit2Accent : 'var(--iso-stroke-soft)'
                }
                strokeWidth="1.15"
              />
              <text
                x="0"
                y="2"
                textAnchor="middle"
                fontSize="8.2"
                fontFamily="var(--font-mono, monospace)"
                fontWeight="700"
                fill={
                  effectiveMatchState !== 'neutral'
                    ? conduit2Accent
                    : 'var(--iso-label-ink)'
                }
              >
                {conduit2CalloutLabel}
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Interactive Layer Selector + Tabular Specification Strip */}
      <div
        className={cx(
          'border-t border-border bg-[var(--iso-canvas-bg)] space-y-4',
          compact ? 'p-3.5' : 'p-4 sm:p-5',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Notary Pipeline Stages"
          >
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
                    'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums',
                    'transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                    isSelected
                      ? 'text-white shadow-xs'
                      : 'border-border bg-secondary/60 text-muted-foreground hover-fine:hover:text-foreground',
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
          <div className="md:col-span-7">
            <div className="text-base font-bold text-foreground mb-0.5">
              {activeSpec.title}
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {activeSpec.boundaryNote}
            </p>
          </div>

          <div className="md:col-span-5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mb-1">
              <span>SCHEMA / DIGEST</span>
              <span style={{ color: statusAccent }} className="font-semibold">
                {status}
              </span>
            </div>
            {hasLiveExternalHashes ? (
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">DB SHA-256:</span>
                  <span className="font-semibold text-foreground">
                    {formatShortDigest(expectedHash, '--')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Amoy check:</span>
                  <span className="font-semibold text-foreground">
                    {status === 'LOADING'
                      ? 'fetching…'
                      : formatShortDigest(
                          onChainHash,
                          '0x00000000…0000',
                        )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[11px] font-semibold text-foreground truncate">
                {activeSpec.payloadLabel}
              </div>
            )}
          </div>
        </div>

        {/* Built-In Interactive WebCrypto SHA-256 Avalanche Simulator */}
        {isSimulatorOpen && (
          <div className="rounded-2xl border border-border bg-background/75 p-4 space-y-3.5 select-text">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5400]">
                  Interactive SHA-256 Hash Demo
                </span>
                <p className="text-sm text-muted-foreground">
                  Edit a single letter or point value in the sample record to watch the browser recompute the SHA-256 hash against the locked Polygon Amoy anchor.
                </p>
              </div>

              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold tabular-nums"
                style={{
                  borderColor: isSimMatch
                    ? 'color-mix(in srgb, var(--iso-emerald) 35%, transparent)'
                    : 'color-mix(in srgb, var(--iso-rose) 35%, transparent)',
                  backgroundColor: isSimMatch
                    ? 'color-mix(in srgb, var(--iso-emerald) 12%, transparent)'
                    : 'color-mix(in srgb, var(--iso-rose) 12%, transparent)',
                  color: isSimMatch ? 'var(--iso-emerald)' : 'var(--iso-rose)',
                }}
              >
                {isSimMatch
                  ? '✓ MATCH · ACCEPTED BY AMOY CONTRACT'
                  : `✗ HASH MISMATCH (${mutatedHexCount}/64 HEX CHARS ALTERED)`}
              </span>
            </div>

            {/* Preset Mutation Pills + Editable Inputs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'authentic',
                    label: 'Authentic record (250 pts)',
                  },
                  {
                    id: 'tamper-points',
                    label: 'Tamper points (+1000 pts)',
                  },
                  {
                    id: 'tamper-title',
                    label: 'Tamper title (1 char)',
                  },
                ] as const
              ).map((btn) => {
                const active = simPreset === btn.id;
                const isTamperBtn = btn.id !== 'authentic';
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => applyPreset(btn.id)}
                    className={cx(
                      'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-semibold transition-[transform,background-color,color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                      active
                        ? isTamperBtn
                          ? 'border-[var(--house-red)] bg-[var(--house-red)] text-white'
                          : 'border-[var(--house-green)] bg-[var(--house-green)] text-white'
                        : 'border-border bg-card text-foreground hover-fine:hover:border-foreground/25',
                    )}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {/* Live Editable Record Fields */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-5 space-y-1">
                <label
                  htmlFor="notary-sim-title"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Record title (editable)
                </label>
                <input
                  id="notary-sim-title"
                  type="text"
                  value={simTitle}
                  onChange={(e) => {
                    setSimPreset('custom');
                    setSimTitle(e.target.value);
                  }}
                  className="h-9 w-full rounded-xl border border-border bg-card px-3 font-mono text-xs text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label
                  htmlFor="notary-sim-points"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Points
                </label>
                <input
                  id="notary-sim-points"
                  type="number"
                  inputMode="numeric"
                  value={simPoints}
                  onChange={(e) => {
                    setSimPreset('custom');
                    setSimPoints(Number(e.target.value) || 0);
                  }}
                  className="h-9 w-full rounded-xl border border-border bg-card px-3 font-mono text-xs text-foreground tabular-nums outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20"
                />
              </div>

              <div className="sm:col-span-4 flex flex-col justify-end">
                <div className="h-9 flex items-center justify-between rounded-xl border border-border bg-secondary/50 px-3 font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>Roll: {CANONICAL_SAMPLE_RECORD.student}</span>
                  <span className="text-[var(--house-red)] font-semibold">
                    Off-Chain
                  </span>
                </div>
              </div>
            </div>

            {/* Side-by-Side Live Computed Digest vs Locked Polygon Amoy Digest */}
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 font-mono text-[11px] tabular-nums">
              <div
                className="rounded-xl border p-3 space-y-1"
                style={{
                  borderColor: isSimMatch
                    ? 'color-mix(in srgb, var(--iso-emerald) 32%, transparent)'
                    : 'color-mix(in srgb, var(--iso-rose) 38%, transparent)',
                  backgroundColor: isSimMatch
                    ? 'color-mix(in srgb, var(--iso-emerald) 6%, var(--card))'
                    : 'color-mix(in srgb, var(--iso-rose) 6%, var(--card))',
                }}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span
                    style={{
                      color: isSimMatch ? 'var(--iso-emerald)' : 'var(--iso-rose)',
                    }}
                  >
                    Stage 02 · Recomputed SHA-256 Hash
                  </span>
                  <span className="text-muted-foreground">WebCrypto Live</span>
                </div>
                <p className="break-all text-foreground font-medium">
                  {liveSampleHash || 'computing…'}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-3 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-foreground">
                    Stage 03 · Locked Polygon Amoy Hash
                  </span>
                  <span className="text-[var(--iso-emerald)]">Locked</span>
                </div>
                <p className="break-all text-foreground font-medium">
                  {onChainSampleHash || 'computing…'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
