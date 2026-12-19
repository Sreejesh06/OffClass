import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

type GameStatus = "idle" | "playing" | "paused" | "victory" | "gameover";
type HouseKey = "RED" | "BLUE" | "GREEN" | "PURPLE";
type PowerKind = "WIDE" | "MULTI" | "PIERCE";

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  points: number;
  alive: boolean;
}

interface TrailDot {
  x: number;
  y: number;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trail: TrailDot[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface BonusCapsule {
  x: number;
  y: number;
  vy: number;
  w: number;
  h: number;
  kind: PowerKind;
  active: boolean;
}

interface ScorePop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface EngineState {
  width: number;
  height: number;
  paddleX: number;
  paddleW: number;
  paddleBaseW: number;
  paddleH: number;
  paddleY: number;
  wideTimer: number;
  pierceTimer: number;
  hitStopTimer: number;
  balls: Ball[];
  baseSpeed: number;
  serveTimer: number;
  bricks: Brick[];
  sparks: Spark[];
  capsules: BonusCapsule[];
  pops: ScorePop[];
  shakeTimer: number;
  score: number;
  best: number;
  wave: number;
  lives: number;
  streak: number;
  brokeSinceBounce: boolean;
  isNewBest: boolean;
  keys: { left: boolean; right: boolean };
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
}

const STORAGE_KEY = "cryptid_firewall_best";
const MUTE_STORAGE_KEY = "cryptid_firewall_muted";
const CANVAS_HEIGHT = 250;
const MAX_BALLS = 4;

const HOUSE_META: Record<HouseKey, { name: string; color: string }> = {
  RED: { name: "Red", color: "#E06B60" },
  BLUE: { name: "Blue", color: "#74A3C8" },
  GREEN: { name: "Green", color: "#6DB898" },
  PURPLE: { name: "Purple", color: "#A78BFA" },
};

const HOUSE_ORDER: readonly HouseKey[] = ["RED", "BLUE", "GREEN", "PURPLE"];

const HOUSE_ROWS = [
  { name: "Purple", color: "#A78BFA", points: 40 },
  { name: "Green", color: "#6DB898", points: 30 },
  { name: "Blue", color: "#74A3C8", points: 20 },
  { name: "Red", color: "#E06B60", points: 10 },
] as const;

const CAPSULE_STYLES: Record<PowerKind, { fill: string; label: string }> = {
  WIDE: { fill: "#FF5400", label: "WIDE" },
  MULTI: { fill: "#74A3C8", label: "MULTI" },
  PIERCE: { fill: "#A78BFA", label: "PIERCE" },
};

const RANK_TIERS = [
  { min: 0, title: "Ping Tester" },
  { min: 200, title: "Packet Catcher" },
  { min: 500, title: "Shell Breacher" },
  { min: 1000, title: "Zero-Day Hunter" },
  { min: 2000, title: "Root Access" },
] as const;

const COMBO_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
const CONFETTI_COLORS = ["#FF5400", "#E06B60", "#74A3C8", "#6DB898", "#A78BFA", "#F4EFEA"];

function resolveHouseKey(value?: string | null): HouseKey {
  const upper = (value || "").toUpperCase();
  if (upper === "BLUE" || upper === "GREEN" || upper === "PURPLE" || upper === "RED") {
    return upper;
  }
  return "RED";
}

function getFirstName(fullName?: string | null): string | null {
  if (!fullName) return null;
  const trimmed = fullName.trim();
  if (!trimmed) return null;
  const first = trimmed.split(/\s+/)[0];
  if (!first) return null;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function getRankProgress(score: number): {
  title: string;
  nextTitle: string | null;
  pointsNeeded: number;
} {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (score >= RANK_TIERS[i].min) {
      idx = i;
    }
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  return {
    title: current.title,
    nextTitle: next ? next.title : null,
    pointsNeeded: next ? Math.max(1, next.min - score) : 0,
  };
}

function readBestScore(): number {
  try {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(value: number): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readMutedPref(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMutedPref(muted: boolean): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Wave 1 is an easy 3x4 (12 wide cyber nodes across all 4 Houses) warm-up so students win fast and see the celebration.
// Wave 2+ steps up to 8x4 (32 nodes).
function getColsForWave(wave: number): number {
  return wave === 1 ? 3 : 8;
}

function buildBrickWall(width: number, wave: number): Brick[] {
  const cols = getColsForWave(wave);
  const padX = Math.max(14, Math.round(width * 0.036));
  const gapX = wave === 1 ? 10 : width < 380 ? 5 : 7;
  const gapY = 7;
  const topY = 18;
  const brickH = 16;
  const usableW = Math.max(160, width - padX * 2 - gapX * (cols - 1));
  const brickW = usableW / cols;

  const bricks: Brick[] = [];
  for (let row = 0; row < HOUSE_ROWS.length; row++) {
    const spec = HOUSE_ROWS[row];
    for (let col = 0; col < cols; col++) {
      bricks.push({
        x: padX + col * (brickW + gapX),
        y: topY + row * (brickH + gapY),
        w: brickW,
        h: brickH,
        color: spec.color,
        points: spec.points,
        alive: true,
      });
    }
  }
  return bricks;
}

function getPaddleBaseWidth(width: number, wave: number): number {
  const ratio = wave === 1 ? 0.25 : 0.18;
  return Math.max(82, Math.min(126, Math.round(width * ratio)));
}

function makeBall(x: number, y: number, vx: number, vy: number): Ball {
  return { x, y, vx, vy, radius: 6, trail: [] };
}

function enforceVerticalFloor(ball: Ball): void {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 1) return;
  const minVy = speed * 0.28;
  if (Math.abs(ball.vy) < minVy) {
    const signY = ball.vy >= 0 ? 1 : -1;
    const signX = ball.vx >= 0 ? 1 : -1;
    ball.vy = signY * minVy;
    ball.vx = signX * Math.sqrt(Math.max(1, speed * speed - minVy * minVy));
  }
}

function createEngineState(width: number, best: number): EngineState {
  const safeW = Math.max(260, width);
  const paddleBaseW = getPaddleBaseWidth(safeW, 1);
  const paddleH = 11;
  const paddleY = CANVAS_HEIGHT - 22;
  const paddleX = (safeW - paddleBaseW) / 2;

  return {
    width: safeW,
    height: CANVAS_HEIGHT,
    paddleX,
    paddleW: paddleBaseW,
    paddleBaseW,
    paddleH,
    paddleY,
    wideTimer: 0,
    pierceTimer: 0,
    hitStopTimer: 0,
    balls: [makeBall(safeW / 2, paddleY - 9, 132, -252)],
    baseSpeed: 285,
    serveTimer: 0,
    bricks: buildBrickWall(safeW, 1),
    sparks: [],
    capsules: [],
    pops: [],
    shakeTimer: 0,
    score: 0,
    best,
    wave: 1,
    lives: 3,
    streak: 0,
    brokeSinceBounce: false,
    isNewBest: false,
    keys: { left: false, right: false },
  };
}

function pickRandomPower(): PowerKind {
  const r = Math.random();
  if (r < 0.36) return "WIDE";
  if (r < 0.72) return "MULTI";
  return "PIERCE";
}

function FullPageConfettiShower({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const pieces: ConfettiPiece[] = Array.from({ length: 135 }, () => ({
      x: Math.random() * width,
      y: -20 - Math.random() * height * 0.7,
      vx: (Math.random() - 0.5) * 140,
      vy: 140 + Math.random() * 210,
      w: 6 + Math.random() * 6,
      h: 3.5 + Math.random() * 4.5,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 8,
    }));

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy = Math.min(340, p.vy + 120 * dt);
        p.angle += p.spin * dt;
        if (p.y > height + 24) {
          p.y = -18;
          p.x = Math.random() * width;
          p.vy = 140 + Math.random() * 180;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[97] h-full w-full"
    />
  );
}

export function FooterMiniGame() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const initialBest = readBestScore();
  const engineRef = useRef<EngineState>(createEngineState(520, initialBest));
  const statusRef = useRef<GameStatus>("idle");
  const reducedMotionRef = useRef<boolean>(readReducedMotion());

  const [selectedHouse, setSelectedHouse] = useState<HouseKey>(() =>
    resolveHouseKey(user?.house),
  );
  const houseRef = useRef<HouseKey>(selectedHouse);
  const [muted, setMuted] = useState<boolean>(readMutedPref);
  const mutedRef = useRef<boolean>(muted);

  const [status, setStatus] = useState<GameStatus>("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(initialBest);
  const [wave, setWave] = useState(1);
  const [clearedWave, setClearedWave] = useState(1);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [wideActive, setWideActive] = useState(false);
  const [pierceActive, setPierceActive] = useState(false);
  const [ballCount, setBallCount] = useState(1);
  const [isNewBest, setIsNewBest] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    "Firewall Breaker ready. Press Play or Space to start.",
  );

  useEffect(() => {
    if (user?.house && statusRef.current === "idle") {
      const next = resolveHouseKey(user.house);
      setSelectedHouse(next);
      houseRef.current = next;
    }
  }, [user?.house]);

  useEffect(() => {
    houseRef.current = selectedHouse;
  }, [selectedHouse]);

  useEffect(() => {
    mutedRef.current = muted;
    writeMutedPref(muted);
  }, [muted]);

  const getAudioContext = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtxRef.current) {
      try {
        audioCtxRef.current = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      durationSec: number,
      type: OscillatorType = "triangle",
      gainPeak = 0.045,
      endFreq?: number,
      delaySec = 0,
    ) => {
      const ctx = getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + durationSec + 0.015);
      } catch {
        // Ignore audio errors on restricted devices
      }
    },
    [getAudioContext],
  );

  const playSound = useCallback(
    (event: "brick" | "paddle" | "power" | "wave" | "miss", streakVal = 1) => {
      if (mutedRef.current) return;
      if (event === "brick") {
        const idx = Math.min(COMBO_FREQS.length - 1, Math.max(0, streakVal - 1));
        playTone(COMBO_FREQS[idx], 0.075, "triangle", 0.048);
      } else if (event === "paddle") {
        playTone(230, 0.055, "sine", 0.04, 300);
      } else if (event === "power") {
        playTone(659.25, 0.08, "triangle", 0.05, undefined, 0);
        playTone(987.77, 0.12, "triangle", 0.055, undefined, 0.065);
      } else if (event === "wave") {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          playTone(f, 0.14, "triangle", 0.05, undefined, i * 0.07);
        });
      } else if (event === "miss") {
        playTone(210, 0.18, "sawtooth", 0.032, 115);
      }
    },
    [playTone],
  );

  const syncHudFromEngine = useCallback(() => {
    const g = engineRef.current;
    setScore(g.score);
    setBest(g.best);
    setWave(g.wave);
    setLives(g.lives);
    setStreak(g.streak);
    setWideActive(g.wideTimer > 0);
    setPierceActive(g.pierceTimer > 0);
    setBallCount(g.balls.length);
    setIsNewBest(g.isNewBest);
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const g = engineRef.current;
    const houseColor = HOUSE_META[houseRef.current].color;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(g.width * dpr);
    const targetH = Math.round(g.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, g.width, g.height);

    ctx.save();
    if (g.shakeTimer > 0 && !reducedMotionRef.current) {
      const mag = 1.6 * (g.shakeTimer / 0.08);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Subtle cyber HUD corner reticles
    ctx.strokeStyle = "rgba(244, 239, 234, 0.16)";
    ctx.lineWidth = 1;
    const corner = 8;
    // Top-left & top-right
    ctx.beginPath();
    ctx.moveTo(6, 6 + corner);
    ctx.lineTo(6, 6);
    ctx.lineTo(6 + corner, 6);
    ctx.moveTo(g.width - 6 - corner, 6);
    ctx.lineTo(g.width - 6, 6);
    ctx.lineTo(g.width - 6, 6 + corner);
    // Bottom-left & bottom-right
    ctx.moveTo(6, g.height - 6 - corner);
    ctx.lineTo(6, g.height - 6);
    ctx.lineTo(6 + corner, g.height - 6);
    ctx.moveTo(g.width - 6 - corner, g.height - 6);
    ctx.lineTo(g.width - 6, g.height - 6);
    ctx.lineTo(g.width - 6, g.height - 6 - corner);
    ctx.stroke();

    // 1. Cyber Firewall Node Bricks
    for (let i = 0; i < g.bricks.length; i++) {
      const b = g.bricks[i];
      if (!b.alive) continue;

      // Dark metallic base plate
      drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 3.5);
      ctx.fillStyle = "rgba(11, 10, 9, 0.84)";
      ctx.fill();

      // Luminous house-colored node fill
      ctx.save();
      ctx.globalAlpha = 0.9;
      drawRoundedRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 2.5);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.restore();

      // Top cyber bevel highlight
      drawRoundedRect(ctx, b.x + 2, b.y + 1.5, b.w - 4, 2.5, 1);
      ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
      ctx.fill();

      // Tiny dark circuit slot + glowing status LED pip on left side
      ctx.fillStyle = "rgba(11, 10, 9, 0.42)";
      ctx.fillRect(b.x + 4, b.y + b.h / 2 - 1.5, Math.min(12, b.w * 0.24), 3);
      ctx.fillStyle = "#F4EFEA";
      ctx.fillRect(b.x + b.w - 6.5, b.y + b.h / 2 - 1.5, 2.5, 3);
    }

    // 2. Falling Power Capsules (WIDE, MULTI, PIERCE)
    for (let i = 0; i < g.capsules.length; i++) {
      const c = g.capsules[i];
      if (!c.active) continue;
      const style = CAPSULE_STYLES[c.kind];
      drawRoundedRect(ctx, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 4);
      ctx.fillStyle = style.fill;
      ctx.fill();
      ctx.strokeStyle = "#F4EFEA";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = "#0B0A09";
      ctx.font = "700 7.5px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.label, c.x, c.y + 0.5);
    }

    // 3. Cyber Deflector Paddle
    ctx.save();
    ctx.globalAlpha = g.wideTimer > 0 ? 0.44 : 0.24;
    drawRoundedRect(ctx, g.paddleX - 3, g.paddleY - 3, g.paddleW + 6, g.paddleH + 6, 7);
    ctx.fillStyle = houseColor;
    ctx.fill();
    ctx.restore();

    // Dark chassis with bright vermilion armor + house energy core + glowing end emitters
    drawRoundedRect(ctx, g.paddleX, g.paddleY, g.paddleW, g.paddleH, 4);
    ctx.fillStyle = "#FF5400";
    ctx.fill();

    ctx.fillStyle = "#F4EFEA";
    ctx.fillRect(g.paddleX + 2, g.paddleY + 2, 3, g.paddleH - 4);
    ctx.fillRect(g.paddleX + g.paddleW - 5, g.paddleY + 2, 3, g.paddleH - 4);

    const coreW = Math.max(24, g.paddleW * 0.46);
    drawRoundedRect(ctx, g.paddleX + (g.paddleW - coreW) / 2, g.paddleY + 3, coreW, 3, 1.5);
    ctx.fillStyle = houseColor;
    ctx.fill();

    // 4. Cyber Signal Orbs & Packet Trails
    const pierceOn = g.pierceTimer > 0;
    for (let bIdx = 0; bIdx < g.balls.length; bIdx++) {
      const ball = g.balls[bIdx];

      if (!reducedMotionRef.current && ball.trail.length > 0) {
        for (let i = 0; i < ball.trail.length; i++) {
          const dot = ball.trail[i];
          const ratio = (i + 1) / ball.trail.length;
          ctx.save();
          ctx.globalAlpha = ratio * 0.44;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, ball.radius * (0.35 + ratio * 0.52), 0, Math.PI * 2);
          ctx.fillStyle = pierceOn ? "#A78BFA" : houseColor;
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + (pierceOn ? 4.5 : 3.2), 0, Math.PI * 2);
      ctx.fillStyle = pierceOn
        ? "rgba(167, 139, 250, 0.4)"
        : "rgba(255, 84, 0, 0.24)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = pierceOn ? "#E9D5FF" : "#F4EFEA";
      ctx.fill();
    }

    // 5. Cyber Hit Sparks
    for (let i = 0; i < g.sparks.length; i++) {
      const s = g.sparks[i];
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // 6. Floating Score Pops
    for (let i = 0; i < g.pops.length; i++) {
      const pop = g.pops[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / 0.55));
      ctx.fillStyle = pop.color;
      ctx.font = "700 10px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }, []);

  const launchOrbFromPaddle = useCallback((g: EngineState, speedMultiplier = 1) => {
    const speed = Math.min(450, g.baseSpeed * speedMultiplier);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const angle = dir * (0.34 + Math.random() * 0.16);
    g.balls = [
      makeBall(
        g.paddleX + g.paddleW / 2,
        g.paddleY - 8,
        Math.sin(angle) * speed,
        -Math.cos(angle) * speed,
      ),
    ];
  }, []);

  const startNewGame = useCallback(() => {
    const width = stageRef.current?.clientWidth || engineRef.current.width || 520;
    const currentBest = Math.max(engineRef.current.best, readBestScore());
    const fresh = createEngineState(width, currentBest);
    launchOrbFromPaddle(fresh, 1);
    engineRef.current = fresh;
    statusRef.current = "playing";
    setStatus("playing");
    syncHudFromEngine();
    playSound("paddle");
    setLiveAnnouncement(
      `Firewall Breaker started for ${HOUSE_META[houseRef.current].name} House. Wave 1, 3 shields remaining.`,
    );
    drawFrame();
  }, [drawFrame, launchOrbFromPaddle, playSound, syncHudFromEngine]);

  const continueToNextWave = useCallback(() => {
    const g = engineRef.current;
    g.wave += 1;
    g.paddleBaseW = getPaddleBaseWidth(g.width, g.wave);
    g.paddleW = g.paddleBaseW;
    g.paddleX = (g.width - g.paddleW) / 2;
    g.wideTimer = 0;
    g.pierceTimer = 0;
    g.capsules = [];
    g.bricks = buildBrickWall(g.width, g.wave);
    const speedBoost = Math.min(1.55, 1 + (g.wave - 1) * 0.1);
    launchOrbFromPaddle(g, speedBoost);
    g.serveTimer = 0.4;
    statusRef.current = "playing";
    setStatus("playing");
    syncHudFromEngine();
    playSound("paddle");
    setLiveAnnouncement(`Wave ${g.wave} started! Score ${g.score}.`);
    drawFrame();
  }, [drawFrame, launchOrbFromPaddle, playSound, syncHudFromEngine]);

  const togglePause = useCallback(() => {
    if (statusRef.current === "playing") {
      statusRef.current = "paused";
      setStatus("paused");
      setLiveAnnouncement("Game paused.");
      drawFrame();
    } else if (statusRef.current === "paused") {
      statusRef.current = "playing";
      setStatus("playing");
      setLiveAnnouncement("Game resumed.");
    }
  }, [drawFrame]);

  const movePaddleToClientX = useCallback(
    (clientX: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const g = engineRef.current;
      const relX = ((clientX - rect.left) / rect.width) * g.width;
      g.paddleX = Math.max(6, Math.min(g.width - g.paddleW - 6, relX - g.paddleW / 2));
      if (g.serveTimer > 0 && g.balls[0]) {
        g.balls[0].x = g.paddleX + g.paddleW / 2;
      }
      if (statusRef.current !== "playing") {
        drawFrame();
      }
    },
    [drawFrame],
  );

  useEffect(() => {
    drawFrame();
  }, [selectedHouse, drawFrame]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      reducedMotionRef.current = mq.matches;
    };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Escape closes the full-page victory modal cleanly
  useEffect(() => {
    if (status !== "victory") return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        continueToNextWave();
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [status, continueToNextWave]);

  // Responsive width handling via ResizeObserver
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const handleResize = () => {
      const nextW = Math.max(260, Math.round(stage.clientWidth));
      const g = engineRef.current;
      if (Math.abs(nextW - g.width) < 2) return;

      const scaleX = nextW / g.width;
      g.width = nextW;
      g.paddleBaseW = getPaddleBaseWidth(nextW, g.wave);
      g.paddleW = g.wideTimer > 0 ? Math.min(nextW * 0.38, g.paddleBaseW * 1.42) : g.paddleBaseW;
      g.paddleX = Math.max(6, Math.min(nextW - g.paddleW - 6, g.paddleX * scaleX));
      for (let i = 0; i < g.balls.length; i++) {
        const ball = g.balls[i];
        ball.x = Math.max(ball.radius + 2, Math.min(nextW - ball.radius - 2, ball.x * scaleX));
      }

      const freshBricks = buildBrickWall(nextW, g.wave);
      for (let i = 0; i < freshBricks.length && i < g.bricks.length; i++) {
        freshBricks[i].alive = g.bricks[i].alive;
      }
      g.bricks = freshBricks;
      drawFrame();
    };

    handleResize();
    drawFrame();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }

    const observer = new ResizeObserver(handleResize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [drawFrame]);

  // Auto-pause when scrolled off-screen or browser tab hides
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const pauseIfPlaying = () => {
      if (statusRef.current === "playing") {
        statusRef.current = "paused";
        setStatus("paused");
      }
    };

    const handleVisibility = () => {
      if (document.hidden) pauseIfPlaying();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && !entry.isIntersecting) {
            pauseIfPlaying();
          }
        },
        { threshold: 0.05 },
      );
      observer.observe(root);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Scoped keyboard controls
  useEffect(() => {
    const isGameFocused = () => {
      const root = rootRef.current;
      return Boolean(root && document.activeElement && root.contains(document.activeElement));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const g = engineRef.current;
      const focused = isGameFocused();
      const active = statusRef.current === "playing";

      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        if (active || focused) {
          if (e.key === "ArrowLeft") e.preventDefault();
          g.keys.left = true;
        }
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        if (active || focused) {
          if (e.key === "ArrowRight") e.preventDefault();
          g.keys.right = true;
        }
      } else if (e.key === " " || e.code === "Space") {
        if (active || focused) {
          e.preventDefault();
          if (statusRef.current === "idle" || statusRef.current === "gameover") {
            startNewGame();
          } else if (statusRef.current === "victory") {
            continueToNextWave();
          } else {
            togglePause();
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const g = engineRef.current;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        g.keys.left = false;
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        g.keys.right = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [continueToNextWave, startNewGame, togglePause]);

  // 60fps Delta-Time Game Loop
  useEffect(() => {
    if (status !== "playing") {
      drawFrame();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      if (statusRef.current !== "playing") return;

      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const g = engineRef.current;
      let hudDirty = false;

      if (g.hitStopTimer > 0) {
        g.hitStopTimer = Math.max(0, g.hitStopTimer - dt);
        drawFrame();
        rafId = window.requestAnimationFrame(step);
        return;
      }

      const paddleSpeed = 550;
      if (g.keys.left && !g.keys.right) {
        g.paddleX = Math.max(6, g.paddleX - paddleSpeed * dt);
      } else if (g.keys.right && !g.keys.left) {
        g.paddleX = Math.min(g.width - g.paddleW - 6, g.paddleX + paddleSpeed * dt);
      }

      if (g.wideTimer > 0) {
        g.wideTimer = Math.max(0, g.wideTimer - dt);
        if (g.wideTimer === 0) {
          const center = g.paddleX + g.paddleW / 2;
          g.paddleW = g.paddleBaseW;
          g.paddleX = Math.max(6, Math.min(g.width - g.paddleW - 6, center - g.paddleW / 2));
          hudDirty = true;
        }
      }

      if (g.pierceTimer > 0) {
        g.pierceTimer = Math.max(0, g.pierceTimer - dt);
        if (g.pierceTimer === 0) {
          hudDirty = true;
        }
      }

      if (g.shakeTimer > 0) {
        g.shakeTimer = Math.max(0, g.shakeTimer - dt);
      }

      for (let i = g.sparks.length - 1; i >= 0; i--) {
        const s = g.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 180 * dt;
        s.life -= dt;
        if (s.life <= 0) g.sparks.splice(i, 1);
      }

      for (let i = g.pops.length - 1; i >= 0; i--) {
        const pop = g.pops[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) g.pops.splice(i, 1);
      }

      for (let i = g.capsules.length - 1; i >= 0; i--) {
        const c = g.capsules[i];
        if (!c.active) {
          g.capsules.splice(i, 1);
          continue;
        }
        c.y += c.vy * dt;

        const hitPaddle =
          c.y + c.h / 2 >= g.paddleY &&
          c.y - c.h / 2 <= g.paddleY + g.paddleH &&
          c.x + c.w / 2 >= g.paddleX - 4 &&
          c.x - c.w / 2 <= g.paddleX + g.paddleW + 4;

        if (hitPaddle) {
          c.active = false;
          playSound("power");

          if (c.kind === "WIDE") {
            const center = g.paddleX + g.paddleW / 2;
            g.paddleW = Math.min(g.width * 0.38, Math.round(g.paddleBaseW * 1.42));
            g.paddleX = Math.max(6, Math.min(g.width - g.paddleW - 6, center - g.paddleW / 2));
            g.wideTimer = 7;
            g.score += 25;
            g.pops.push({ x: c.x, y: g.paddleY - 12, text: "+25 WIDE", color: "#FF5400", life: 0.7 });
          } else if (c.kind === "MULTI") {
            const source = g.balls[0];
            if (source && g.balls.length < MAX_BALLS) {
              const spd = Math.hypot(source.vx, source.vy);
              const baseAngle = Math.atan2(source.vx, -Math.abs(source.vy));
              for (const offset of [-0.32, 0.32]) {
                if (g.balls.length >= MAX_BALLS) break;
                const ang = Math.max(-1.05, Math.min(1.05, baseAngle + offset));
                g.balls.push(
                  makeBall(source.x, source.y, Math.sin(ang) * spd, -Math.cos(ang) * spd),
                );
              }
            }
            g.score += 30;
            g.pops.push({ x: c.x, y: g.paddleY - 12, text: "+30 MULTI", color: "#74A3C8", life: 0.7 });
          } else if (c.kind === "PIERCE") {
            g.pierceTimer = 5;
            g.score += 35;
            g.pops.push({ x: c.x, y: g.paddleY - 12, text: "+35 PIERCE", color: "#A78BFA", life: 0.7 });
          }

          if (g.score > g.best) {
            g.best = g.score;
            g.isNewBest = true;
            writeBestScore(g.best);
          }
          hudDirty = true;
        } else if (c.y - c.h > g.height) {
          g.capsules.splice(i, 1);
        }
      }

      if (g.serveTimer > 0) {
        g.serveTimer = Math.max(0, g.serveTimer - dt);
        if (g.balls[0]) {
          g.balls[0].x = g.paddleX + g.paddleW / 2;
          g.balls[0].y = g.paddleY - g.balls[0].radius - 2;
        }
      } else {
        for (let bIdx = g.balls.length - 1; bIdx >= 0; bIdx--) {
          const ball = g.balls[bIdx];

          if (!reducedMotionRef.current) {
            ball.trail.push({ x: ball.x, y: ball.y });
            if (ball.trail.length > 8) ball.trail.shift();
          }

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x - ball.radius <= 2) {
            ball.x = ball.radius + 2;
            ball.vx = Math.abs(ball.vx);
            enforceVerticalFloor(ball);
          } else if (ball.x + ball.radius >= g.width - 2) {
            ball.x = g.width - ball.radius - 2;
            ball.vx = -Math.abs(ball.vx);
            enforceVerticalFloor(ball);
          }

          if (ball.y - ball.radius <= 2) {
            ball.y = ball.radius + 2;
            ball.vy = Math.abs(ball.vy);
            enforceVerticalFloor(ball);
          }

          // Paddle reflection with 5px coyote edge grace
          if (
            ball.vy > 0 &&
            ball.y + ball.radius >= g.paddleY &&
            ball.y - ball.radius <= g.paddleY + g.paddleH + 5 &&
            ball.x + ball.radius >= g.paddleX - 5 &&
            ball.x - ball.radius <= g.paddleX + g.paddleW + 5
          ) {
            const hitOffset = Math.max(
              -1,
              Math.min(1, (ball.x - (g.paddleX + g.paddleW / 2)) / (g.paddleW / 2)),
            );
            const bounceAngle = hitOffset * 1.04;
            const speed = Math.hypot(ball.vx, ball.vy);
            ball.vx = Math.sin(bounceAngle) * speed;
            ball.vy = -Math.max(speed * 0.45, Math.cos(bounceAngle) * speed);
            ball.y = g.paddleY - ball.radius - 0.5;
            playSound("paddle");

            if (!g.brokeSinceBounce) {
              if (g.streak !== 0) {
                g.streak = 0;
                hudDirty = true;
              }
            } else {
              g.brokeSinceBounce = false;
            }
          }

          // Brick collisions
          for (let i = 0; i < g.bricks.length; i++) {
            const b = g.bricks[i];
            if (!b.alive) continue;

            const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
            const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
            const dx = ball.x - closestX;
            const dy = ball.y - closestY;

            if (dx * dx + dy * dy <= ball.radius * ball.radius) {
              b.alive = false;
              g.brokeSinceBounce = true;

              if (g.pierceTimer <= 0) {
                const overlapX = b.w / 2 + ball.radius - Math.abs(ball.x - (b.x + b.w / 2));
                const overlapY = b.h / 2 + ball.radius - Math.abs(ball.y - (b.y + b.h / 2));
                if (overlapX < overlapY) {
                  ball.vx = -ball.vx;
                } else {
                  ball.vy = -ball.vy;
                }
                enforceVerticalFloor(ball);
              }

              g.streak += 1;
              const multiplier = Math.min(4, g.streak);
              const gained = b.points * multiplier;
              g.score += gained;
              playSound("brick", g.streak);

              if (g.score > g.best) {
                g.best = g.score;
                g.isNewBest = true;
                writeBestScore(g.best);
              }

              if (!reducedMotionRef.current) {
                g.shakeTimer = 0.08;
                if (multiplier >= 3 || g.pierceTimer > 0) {
                  g.hitStopTimer = 0.018;
                }
                for (let k = 0; k < 7; k++) {
                  const ang = (Math.PI * 2 * k) / 7 + Math.random() * 0.4;
                  const spd = 45 + Math.random() * 110;
                  g.sparks.push({
                    x: b.x + b.w / 2,
                    y: b.y + b.h / 2,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 20,
                    color: b.color,
                    life: 0.28 + Math.random() * 0.14,
                    maxLife: 0.42,
                    size: 2.5 + Math.random() * 1.5,
                  });
                }
              }

              g.pops.push({
                x: b.x + b.w / 2,
                y: b.y + b.h / 2,
                text: multiplier > 1 ? `+${gained} x${multiplier}` : `+${gained}`,
                color: b.color,
                life: 0.55,
              });

              // Higher drop rate on Wave 1 (~38%) so students experience fun power-ups quickly
              const dropChance = g.wave === 1 ? 0.38 : 0.18;
              if (Math.random() < dropChance && g.capsules.length < 2) {
                g.capsules.push({
                  x: b.x + b.w / 2,
                  y: b.y + b.h / 2,
                  vy: 115,
                  w: 38,
                  h: 14,
                  kind: pickRandomPower(),
                  active: true,
                });
              }

              hudDirty = true;
              if (g.pierceTimer <= 0) {
                break;
              }
            }
          }

          if (ball.y - ball.radius > g.height + 6) {
            g.balls.splice(bIdx, 1);
            hudDirty = true;
          }
        }

        // Check wave clear -> trigger full-page confetti shower & funny personalized celebration!
        const anyAlive = g.bricks.some((brick) => brick.alive);
        if (!anyAlive) {
          const finishedWave = g.wave;
          g.score += 100;
          if (g.score > g.best) {
            g.best = g.score;
            g.isNewBest = true;
            writeBestScore(g.best);
          }
          playSound("wave");
          setClearedWave(finishedWave);
          statusRef.current = "victory";
          setStatus("victory");
          syncHudFromEngine();
          setLiveAnnouncement(
            `Winner! You cleared Wave ${finishedWave} with ${g.score} points. Now log your real achievements on Cryptid.`,
          );
          drawFrame();
          return;
        }

        if (g.balls.length === 0) {
          g.lives -= 1;
          g.streak = 0;
          g.brokeSinceBounce = false;
          g.pierceTimer = 0;
          playSound("miss");
          hudDirty = true;

          if (g.lives <= 0) {
            statusRef.current = "gameover";
            setStatus("gameover");
            syncHudFromEngine();
            const rank = getRankProgress(g.score);
            setLiveAnnouncement(
              `Game over. ${rank.title}. Final score ${g.score}. Best score ${g.best}.`,
            );
            drawFrame();
            return;
          } else {
            const speedBoost = Math.min(1.55, 1 + (g.wave - 1) * 0.1);
            launchOrbFromPaddle(g, speedBoost);
            g.serveTimer = 0.55;
            setLiveAnnouncement(`Shield lost. ${g.lives} remaining.`);
          }
        }
      }

      if (hudDirty) {
        syncHudFromEngine();
      }

      drawFrame();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawFrame, launchOrbFromPaddle, playSound, status, syncHudFromEngine]);

  const multiplier = Math.min(4, Math.max(1, streak));
  const activeHouse = HOUSE_META[selectedHouse];
  const rankInfo = getRankProgress(score);
  const firstName = getFirstName(user?.name);
  const backdropSrc = wave === 1 ? "/assets/footer/game-bg.jpg" : "/assets/footer/chip-bg.jpg";

  const handleGoToPlatform = () => {
    statusRef.current = "idle";
    setStatus("idle");
    navigate(user ? "/profile" : "/login");
  };

  return (
    <>
      <div
        ref={rootRef}
        tabIndex={0}
        aria-label="Firewall Breaker interactive footer mini-game"
        className="w-full overflow-hidden rounded-2xl border border-[#0A0A0A]/25 bg-[#0B0A09] text-[#F4EFEA] shadow-[0_20px_44px_-16px_rgba(10,10,10,0.45)] outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FF5400]"
      >
        {/* Screen-reader live state updates */}
        <span className="sr-only" aria-live="polite">
          {liveAnnouncement}
        </span>

        {/* Compact Top HUD */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12100F] px-3.5 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: status === "playing" ? activeHouse.color : "#FF5400" }}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F4EFEA]">
              Firewall Breaker
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="text-[#B5AEA7]">SCORE</span>
              <span className="font-bold text-[#F4EFEA]">{score}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[#B5AEA7]">BEST</span>
              <span className="font-bold text-[#FF8C4B]">{best}</span>
            </div>
            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="text-[#B5AEA7]">WAVE</span>
              <span className="font-bold text-[#F4EFEA]">{wave}</span>
            </div>
            <div
              className="flex items-center gap-1"
              aria-label={`${lives} of 3 shields left`}
            >
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    idx < lives ? "bg-[#FF5400]" : "bg-white/15"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label={muted ? "Unmute arcade sound" : "Mute arcade sound"}
              title={muted ? "Sound off" : "Sound on"}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-[#D8D1C9] transition-colors hover-fine:hover:border-white/25 hover-fine:hover:text-[#F4EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]"
            >
              {muted ? (
                <VolumeX className="size-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Playfield Stage */}
        <div
          ref={stageRef}
          className="relative h-[250px] w-full overflow-hidden bg-[#070708]"
        >
          {/* Cyber Server Room (Wave 1) / Microchip Core (Wave 2+) Backdrop */}
          <img
            src={backdropSrc}
            alt=""
            decoding="async"
            loading="lazy"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-[0.58] select-none transition-opacity duration-300"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0A09]/68 via-[#0B0A09]/40 to-[#0B0A09]/80"
          />
          {/* Subtle Cyber Scanline Texture */}
          <div
            aria-hidden="true"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to bottom, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)",
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* 60fps Interactive Canvas */}
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              rootRef.current?.focus({ preventScroll: true });
              movePaddleToClientX(e.clientX);
              if (statusRef.current === "idle") {
                startNewGame();
              }
            }}
            onPointerMove={(e) => {
              if (statusRef.current === "playing" || e.buttons > 0) {
                movePaddleToClientX(e.clientX);
              }
            }}
            className="relative z-10 block h-full w-full touch-none select-none cursor-crosshair"
          />

          {/* Idle Overlay */}
          {status === "idle" && (
            <div
              onClick={() => {
                rootRef.current?.focus({ preventScroll: true });
                startNewGame();
              }}
              className="absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-end bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/54 to-transparent px-4 pb-6 text-center"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  rootRef.current?.focus({ preventScroll: true });
                  startNewGame();
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FF5400] px-6 py-2.5 text-sm font-semibold text-[#0A0A0A] shadow-[0_8px_24px_-6px_rgba(255,84,0,0.6)] transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:bg-[#FF6A1F] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4EFEA]"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                <span>Breach Wave 1 ({activeHouse.name})</span>
              </button>
              <p className="mt-2 max-w-xs text-xs font-medium text-[#D8D1C9]">
                Clear all 12 firewall nodes to win. Catch WIDE, MULTI, and PIERCE drops.
              </p>
            </div>
          )}

          {/* Paused Overlay */}
          {status === "paused" && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0A09]/76 px-4 text-center backdrop-blur-[2px]">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#B5AEA7]">
                Paused
              </p>
              <div className="mt-3 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-5 py-2 text-xs font-semibold text-[#0A0A0A] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4EFEA]"
                >
                  <Play className="size-3.5 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#F4EFEA] transition-colors duration-150 hover-fine:hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4EFEA]"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Restart</span>
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {status === "gameover" && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0A09]/86 px-4 text-center backdrop-blur-[2px]">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F4EFEA]">
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: activeHouse.color }}
                    aria-hidden="true"
                  />
                  {activeHouse.name} House
                </span>
                <span className="font-mono text-xs font-bold text-[#F4EFEA]">
                  {rankInfo.title}
                </span>
                {isNewBest && (
                  <span className="rounded-full bg-[#FF5400] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0A]">
                    New best!
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-baseline gap-4 font-mono tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                    Score
                  </span>
                  <span className="text-2xl font-bold text-[#F4EFEA]">{score}</span>
                </div>
                <div className="h-6 w-px bg-white/15" aria-hidden="true" />
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                    Best
                  </span>
                  <span className="text-2xl font-bold text-[#FF8C4B]">{best}</span>
                </div>
                <div className="h-6 w-px bg-white/15" aria-hidden="true" />
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                    Wave
                  </span>
                  <span className="text-2xl font-bold text-[#F4EFEA]">{wave}</span>
                </div>
              </div>

              <p className="mt-1.5 font-mono text-[11px] text-[#D8D1C9] tabular-nums">
                {rankInfo.nextTitle
                  ? `Only ${rankInfo.pointsNeeded} pts from ${rankInfo.nextTitle}`
                  : "Top rank reached: Root Access!"}
              </p>

              <button
                type="button"
                onClick={() => {
                  rootRef.current?.focus({ preventScroll: true });
                  startNewGame();
                }}
                className="mt-3.5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FF5400] px-5 py-2 text-xs font-semibold text-[#0A0A0A] shadow-[0_8px_22px_-6px_rgba(255,84,0,0.55)] transition-[transform,background-color] duration-150 hover-fine:hover:bg-[#FF6A1F] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4EFEA]"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Play again</span>
              </button>
            </div>
          )}
        </div>

        {/* Slim Bottom Status, House Picker & Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#12100F] px-3.5 py-2 font-mono text-[11px] text-[#B5AEA7] sm:px-4">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            {status === "playing" || status === "paused" || status === "victory" ? (
              <>
                <span className="text-[#F4EFEA]">Wave {wave}</span>
                <span aria-hidden="true">·</span>
                <span className={multiplier > 1 ? "font-semibold text-[#FF8C4B]" : ""}>
                  Combo x{multiplier}
                </span>
                {ballCount > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#74A3C8]">{ballCount}x orbs</span>
                  </>
                )}
                {wideActive && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#6DB898]">Wide</span>
                  </>
                )}
                {pierceActive && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#A78BFA]">Pierce</span>
                  </>
                )}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choose your house">
                {HOUSE_ORDER.map((key) => {
                  const meta = HOUSE_META[key];
                  const isSelected = selectedHouse === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedHouse(key)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        isSelected
                          ? "border border-white/25 bg-white/12 text-[#F4EFEA]"
                          : "border border-transparent text-[#B5AEA7] hover-fine:hover:text-[#F4EFEA]"
                      }`}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      <span>{meta.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {status === "playing" || status === "paused" ? (
              <>
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F4EFEA] transition-colors hover-fine:hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]"
                >
                  {status === "paused" ? (
                    <>
                      <Play className="size-2.5 fill-current" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="size-2.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D8D1C9] transition-colors hover-fine:hover:text-[#F4EFEA] hover-fine:hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]"
                >
                  <RotateCcw className="size-2.5" aria-hidden="true" />
                  <span>Restart</span>
                </button>
              </>
            ) : (
              <span className="text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                Space to play
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Full-Page Confetti Shower & Funny Personalized Winner Modal */}
      {status === "victory" &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <FullPageConfettiShower reducedMotion={reducedMotionRef.current} />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="firewall-winner-title"
              className="fixed inset-0 z-[96] flex items-center justify-center bg-[#0B0A09]/72 px-4 backdrop-blur-sm"
            >
              <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-[#0B0A09] text-[#F4EFEA] shadow-[0_32px_90px_-18px_rgba(0,0,0,0.85)]">
                {/* Microchip Core Backdrop */}
                <img
                  src="/assets/footer/chip-bg.jpg"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0A09]/68 via-[#0B0A09]/82 to-[#0B0A09]/94"
                />
                <div
                  aria-hidden="true"
                  className="relative z-10 h-1 w-full bg-[#FF5400]"
                />

                <button
                  type="button"
                  onClick={continueToNextWave}
                  aria-label="Close celebration and continue"
                  className="absolute top-4 right-4 z-20 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#0B0A09]/70 text-[#D8D1C9] transition-colors hover-fine:hover:border-white/35 hover-fine:hover:text-[#F4EFEA]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>

                <div className="relative z-10 p-6 sm:p-8 text-center">
                  <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#FF5400]/40 bg-[#FF5400]/14 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF8C4B]">
                    <Trophy className="size-3.5" aria-hidden="true" />
                    <span>
                      Wave {clearedWave} Breached · {activeHouse.name} House
                    </span>
                  </div>

                  <h3
                    id="firewall-winner-title"
                    className="mt-4 font-display-condensed text-3xl font-bold leading-tight text-[#F4EFEA] sm:text-4xl"
                  >
                    {firstName
                      ? `Winner, ${firstName}! Now log your real achievements.`
                      : "Winner! Now get in and flex real achievements."}
                  </h3>

                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#D8D1C9]">
                    {firstName
                      ? `Nice aim, ${firstName}. Sadly, smashing footer firewalls will not win ${activeHouse.name} House the semester cup. Open your profile and upload your real CTF wins, GitHub repos, and certificates!`
                      : "Footer bricks are fun, sure, but they will not earn you an On-Duty pass. Sign in to Cryptid, link your accounts, and put your real work on the leaderboard!"}
                  </p>

                  <div className="mx-auto mt-5 inline-flex items-center gap-5 rounded-2xl border border-white/12 bg-white/[0.04] px-5 py-3 font-mono tabular-nums">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                        Score
                      </span>
                      <span className="text-xl font-bold text-[#F4EFEA]">{score}</span>
                    </div>
                    <div className="h-7 w-px bg-white/15" aria-hidden="true" />
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[#B5AEA7]">
                        Rank
                      </span>
                      <span className="text-sm font-bold text-[#FF8C4B]">
                        {rankInfo.title}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleGoToPlatform}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FF5400] px-6 py-3 text-sm font-semibold text-[#0A0A0A] shadow-[0_10px_28px_-8px_rgba(255,84,0,0.65)] transition-[transform,background-color] duration-150 hover-fine:hover:-translate-y-0.5 hover-fine:hover:bg-[#FF6A1F] active:scale-[0.97] sm:w-auto"
                    >
                      <span>{user ? "Log my achievements" : "Sign in & log achievements"}</span>
                      <ArrowUpRight className="size-4 stroke-[2.25]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={continueToNextWave}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-[#F4EFEA] transition-colors hover-fine:hover:border-white/35 hover-fine:hover:bg-white/[0.12] sm:w-auto"
                    >
                      <Play className="size-3.5 fill-current" aria-hidden="true" />
                      <span>Play Wave {clearedWave + 1}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
