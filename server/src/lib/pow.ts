import { redis } from "./redis.js";
import crypto from "crypto";

// PoW difficulty in production: sha256(seed + nonce) hex digest must start with 3 zeros ("000").
// In test mode: reduced to 1 zero ("0") for fast test runs.
// IMPORTANT: Use POW_TEST_MODE=true to lower difficulty, NOT MOCK_MINIO.
const isTestMode =
  process.env.NODE_ENV === "test" || process.env.POW_TEST_MODE === "true";

const SEED_HEX_REGEX = /^[0-9a-f]{32}$/i;

export const getChallengeDifficulty = (): number => (isTestMode ? 1 : 3);

export const generateChallenge = async (): Promise<string> => {
  const seed = crypto.randomBytes(16).toString("hex");
  // Store the seed in Redis with a strict 5-minute (300s) TTL.
  await redis.set(`pow:${seed}`, "1", "EX", 300);
  return seed;
};

export const verifyChallenge = async (
  seed: string,
  nonce: string
): Promise<boolean> => {
  // 1. Validate format strictly to prevent Redis key injection
  if (!SEED_HEX_REGEX.test(seed) || typeof nonce !== "string" || nonce.length > 64) {
    return false;
  }

  // 2. Verify SHA-256 Proof-of-Work locally first (zero Redis I/O on bad nonces)
  const hash = crypto
    .createHash("sha256")
    .update(seed + nonce)
    .digest("hex");
  const requiredZeros = "0".repeat(getChallengeDifficulty());
  if (!hash.startsWith(requiredZeros)) {
    return false;
  }

  // 3. Atomically consume the seed via single-command Redis DEL.
  // DEL returns 1 ONLY to the single winner if the key existed and had not expired,
  // eliminating any concurrent TOCTOU replay window.
  const deletedCount = await redis.del(`pow:${seed}`);
  return deletedCount === 1;
};
