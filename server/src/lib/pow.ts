import { redis } from "./redis.js";
import crypto from "crypto";

// PoW difficulty in production: sha256(seed + nonce) hex digest must start with 4 zeros ("0000").
// In test mode: reduced to 1 zero ("0") for fast test runs.
// IMPORTANT: Use POW_TEST_MODE=true to lower difficulty, NOT MOCK_MINIO.
const isTestMode =
  process.env.NODE_ENV === "test" || process.env.POW_TEST_MODE === "true";

// Format: 8-char tsHex + "." + 16-char randHex + "." + 32-char macHex (58 chars total).
const SEED_FORMAT_REGEX = /^[0-9a-f]{8}\.[0-9a-f]{16}\.[0-9a-f]{32}$/i;
const MAX_CHALLENGE_AGE_SEC = 300;
const MAX_CLOCK_SKEW_SEC = 5;
const SPENT_KEY_TTL_SEC = 310;

const getPowSecret = (): string =>
  process.env.JWT_SECRET || "cryptid-dev-pow-secret";

const computeSeedMac = (
  tsHex: string,
  randHex: string,
  difficulty: number
): string =>
  crypto
    .createHmac("sha256", getPowSecret())
    .update(`${tsHex}.${randHex}.${difficulty}`)
    .digest("hex")
    .slice(0, 32);

export const getChallengeDifficulty = (): number => (isTestMode ? 1 : 4);

export const generateChallenge = async (): Promise<string> => {
  const difficulty = getChallengeDifficulty();
  const tsHex = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0");
  const randHex = crypto.randomBytes(8).toString("hex");
  const macHex = computeSeedMac(tsHex, randHex, difficulty);
  return `${tsHex}.${randHex}.${macHex}`;
};

export const verifyChallenge = async (
  seed: string,
  nonce: string
): Promise<boolean> => {
  // 1. Validate format strictly to prevent Redis key injection and bound nonce size.
  if (
    typeof seed !== "string" ||
    !SEED_FORMAT_REGEX.test(seed) ||
    typeof nonce !== "string" ||
    nonce.length < 1 ||
    nonce.length > 64
  ) {
    return false;
  }

  const normalizedSeed = seed.toLowerCase();
  const [tsHex, randHex, macHex] = normalizedSeed.split(".") as [
    string,
    string,
    string,
  ];

  // 2. Check timestamp age locally before any cryptographic work or Redis I/O.
  const nowSec = Math.floor(Date.now() / 1000);
  const tsSec = parseInt(tsHex, 16);
  const ageSec = nowSec - tsSec;
  if (
    !Number.isFinite(tsSec) ||
    ageSec < -MAX_CLOCK_SKEW_SEC ||
    ageSec > MAX_CHALLENGE_AGE_SEC
  ) {
    return false;
  }

  // 3. Verify HMAC signature with constant-time comparison (zero Redis I/O on forged seeds).
  const difficulty = getChallengeDifficulty();
  const expectedMacHex = computeSeedMac(tsHex, randHex, difficulty);
  const providedMac = Buffer.from(macHex, "hex");
  const expectedMac = Buffer.from(expectedMacHex, "hex");
  if (
    providedMac.length !== expectedMac.length ||
    !crypto.timingSafeEqual(providedMac, expectedMac)
  ) {
    return false;
  }

  // 4. Verify SHA-256 Proof-of-Work locally before Redis I/O.
  const hash = crypto
    .createHash("sha256")
    .update(seed + nonce)
    .digest("hex");
  const requiredZeros = "0".repeat(difficulty);
  if (!hash.startsWith(requiredZeros)) {
    return false;
  }

  // 5. Atomically mark the seed spent in Redis so concurrent replays allow strictly 1 winner.
  const claimed = await redis.set(
    `pow:used:${normalizedSeed}`,
    "1",
    "EX",
    SPENT_KEY_TTL_SEC,
    "NX"
  );
  return claimed === "OK";
};
