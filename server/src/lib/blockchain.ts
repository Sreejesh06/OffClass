import { ethers } from "ethers";
import { createHash } from "crypto";
import CryptidRegistryABI from "./CryptidRegistry.json" with { type: "json" };

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const ZERO_PRIVKEY =
  "0x0000000000000000000000000000000000000000000000000000000000000000";
const POLYGON_AMOY_CHAIN_ID = 80002;

const ACHIEVEMENT_ANCHOR_ABI = [
  "function anchorHash(bytes32 achievementId, bytes32 dataHash) external",
  "function achievementHashes(bytes32) external view returns (bytes32)",
];

export function getConfiguredRpcUrl(): string {
  return (
    process.env.POLYGON_AMOY_RPC_URL ||
    process.env.POLYGON_RPC_URL ||
    "https://rpc-amoy.polygon.technology"
  ).trim();
}

function resolvePrivateKey(): string | null {
  const raw = (
    process.env.BLOCKCHAIN_PRIVATE_KEY ||
    process.env.ANCHOR_WALLET_PRIVATE_KEY ||
    ""
  ).trim();
  if (!raw) return null;
  const normalized = raw.startsWith("0x") ? raw : `0x${raw}`;
  if (
    !/^0x[0-9a-fA-F]{64}$/.test(normalized) ||
    normalized.toLowerCase() === ZERO_PRIVKEY
  ) {
    return null;
  }
  return normalized;
}

export function getConfiguredContractAddress(): string | null {
  const raw = (
    process.env.CRYPTID_REGISTRY_ADDRESS ||
    process.env.ANCHOR_CONTRACT_ADDRESS ||
    ""
  ).trim();
  if (!raw || raw.toLowerCase() === ZERO_ADDRESS) return null;
  return ethers.isAddress(raw) ? raw : null;
}

export const blockchainEnabled = (): boolean => {
  return Boolean(resolvePrivateKey() && getConfiguredContractAddress());
};

let cachedProvider: ethers.JsonRpcProvider | null = null;
let cachedWallet: ethers.Wallet | null = null;

function getProvider(timeoutMs = 10_000): ethers.JsonRpcProvider {
  if (cachedProvider && timeoutMs === 10_000) return cachedProvider;
  const fetchReq = new ethers.FetchRequest(getConfiguredRpcUrl());
  fetchReq.timeout = timeoutMs;
  const network = ethers.Network.from(POLYGON_AMOY_CHAIN_ID);
  const provider = new ethers.JsonRpcProvider(fetchReq, network, {
    staticNetwork: network,
  });
  if (timeoutMs === 10_000) {
    cachedProvider = provider;
  }
  return provider;
}

function getSigner(): ethers.Wallet | null {
  const pk = resolvePrivateKey();
  if (!pk) return null;
  if (cachedWallet) return cachedWallet;
  try {
    cachedWallet = new ethers.Wallet(pk, getProvider());
    return cachedWallet;
  } catch (err) {
    console.warn("[blockchain] Invalid private key configuration:", err);
    return null;
  }
}

export function uuidToBytes32(id: string): string {
  const stripped = id.replace(/-/g, "").toLowerCase().slice(0, 64);
  return "0x" + stripped.padEnd(64, "0");
}

function normalizeAddressOrZero(wallet?: string | null): string {
  if (!wallet) return ZERO_ADDRESS;
  const trimmed = wallet.trim();
  return ethers.isAddress(trimmed) ? trimmed : ZERO_ADDRESS;
}

/**
 * Anchors a deterministic 64-char SHA-256 hex digest on-chain.
 * Supports CryptidRegistry.anchorHash(string,address) and falls back to AchievementAnchor.anchorHash(bytes32,bytes32)
 * when recordId is provided and ANCHOR_CONTRACT_ADDRESS is used.
 * Never throws when blockchain is unconfigured; logs and returns null on RPC failure so approvals never fail.
 */
export async function anchorCertificateHash(
  hash: string,
  studentWallet?: string | null,
  recordId?: string
): Promise<string | null> {
  const contractAddr = getConfiguredContractAddress();
  const signer = getSigner();
  if (!contractAddr || !signer) return null;

  const cleanHex = hash.trim().replace(/^0x/i, "").toLowerCase();
  const safeStudentAddr = normalizeAddressOrZero(studentWallet);

  try {
    // If explicitly configured with ANCHOR_CONTRACT_ADDRESS (and not CRYPTID_REGISTRY_ADDRESS) and recordId exists, use bytes32 ABI
    const useBytes32Contract =
      Boolean(process.env.ANCHOR_CONTRACT_ADDRESS) &&
      !process.env.CRYPTID_REGISTRY_ADDRESS &&
      Boolean(recordId);

    if (useBytes32Contract && recordId) {
      const anchorContract = new ethers.Contract(
        contractAddr,
        ACHIEVEMENT_ANCHOR_ABI,
        signer
      );
      const tx = await (anchorContract as any).anchorHash(
        uuidToBytes32(recordId),
        `0x${cleanHex}`
      );
      const receipt = await tx.wait();
      return receipt?.hash ?? tx?.hash ?? null;
    }

    const registry = new ethers.Contract(
      contractAddr,
      CryptidRegistryABI.abi,
      signer
    );
    const tx = await (registry as any).anchorHash(cleanHex, safeStudentAddr);
    const receipt = await tx.wait();
    return receipt?.hash ?? tx?.hash ?? null;
  } catch (error) {
    console.warn("[blockchain] Non-fatal error anchoring hash to Polygon Amoy:", error);
    return null;
  }
}

/**
 * Mints a Soulbound ERC-1155 achievement token to a student's valid EVM wallet.
 * Returns null if blockchain is disabled, wallet is invalid, or RPC fails.
 */
export async function mintAchievementSBT(
  to: string,
  achievementId: number
): Promise<string | null> {
  const contractAddr = getConfiguredContractAddress();
  const signer = getSigner();
  if (!contractAddr || !signer || !ethers.isAddress(to)) return null;

  try {
    const registry = new ethers.Contract(
      contractAddr,
      CryptidRegistryABI.abi,
      signer
    );
    const tx = await (registry as any).mintAchievement(to, achievementId, 1, "0x");
    const receipt = await tx.wait();
    return receipt?.hash ?? tx?.hash ?? null;
  } catch (error) {
    console.warn("[blockchain] Non-fatal error minting SBT:", error);
    return null;
  }
}

/**
 * Performs a fast read-only on-chain verification against CryptidRegistry or AchievementAnchor.
 * Returns null if no contract is configured or RPC times out / fails.
 */
export async function verifyHashOnChain(
  expectedHex: string,
  recordId?: string
): Promise<boolean | null> {
  if (process.env.NODE_ENV === "test") return null;
  const contractAddr = getConfiguredContractAddress();
  if (!contractAddr) return null;

  const cleanHex = expectedHex.trim().replace(/^0x/i, "").toLowerCase();
  const RPC_TIMEOUT_MS = 4000;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const checkPromise = (async (): Promise<boolean | null> => {
    try {
      const provider = getProvider(RPC_TIMEOUT_MS);
      const registry = new ethers.Contract(
        contractAddr,
        [
          "function verifyHash(string certificateHash) external view returns (bool, address)",
          "function achievementHashes(bytes32) external view returns (bytes32)",
        ],
        provider
      );

      let hadContractResponse = false;

      try {
        const [anchoredPlain] = await (registry as any).verifyHash(cleanHex);
        hadContractResponse = true;
        if (anchoredPlain === true) return true;
        const [anchoredPrefixed] = await (registry as any).verifyHash(`0x${cleanHex}`);
        if (anchoredPrefixed === true) return true;
      } catch (err: any) {
        const code = err?.code;
        if (code === "TIMEOUT" || code === "NETWORK_ERROR" || code === "SERVER_ERROR") {
          return null;
        }
        // Contract may be AchievementAnchor (bytes32 mapping only)
      }

      if (recordId) {
        try {
          const onChainBytes32: string = await (registry as any).achievementHashes(
            uuidToBytes32(recordId)
          );
          hadContractResponse = true;
          if (
            onChainBytes32 &&
            onChainBytes32 !== ethers.ZeroHash &&
            onChainBytes32.toLowerCase() === `0x${cleanHex}`
          ) {
            return true;
          }
          if (onChainBytes32 && onChainBytes32 !== ethers.ZeroHash) {
            return false;
          }
        } catch {
          // Ignore if method unsupported or RPC failed
        }
      }

      return hadContractResponse ? false : null;
    } catch {
      return null;
    }
  })();

  const timeoutPromise = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), RPC_TIMEOUT_MS);
  });

  try {
    return await Promise.race([checkPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function computeAchievementHash(achievement: {
  id: string;
  userId: string;
  title: string;
  pointsAwarded?: number | null;
  points?: number | null;
}): string {
  const data = `${achievement.id}:${achievement.userId}:${achievement.title}:${achievement.pointsAwarded || achievement.points || 0}`;
  return createHash("sha256").update(data).digest("hex");
}

export function computeCertificateHash(certificate: {
  fileKey: string;
}): string {
  return createHash("sha256").update(certificate.fileKey).digest("hex");
}

export function computeProfileSummaryHash(profile: {
  id: string;
  house: string;
  points: number;
  approvedIds: string[];
}): string {
  const sortedIds = [...profile.approvedIds].sort();
  const data = `${profile.id}:${profile.house}:${profile.points}:${sortedIds.join(",")}`;
  return createHash("sha256").update(data).digest("hex");
}
