import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ethers } from "ethers";
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  Lock,
  RefreshCw,
} from "lucide-react";
import {
  CopyButton,
  CryptidStrobeSpinner,
  SpotlightBar,
} from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  QrCodeScanIcon,
  ShieldCheckIcon,
} from "@/components/icons/huge";
import { extractCredentialId } from "@/lib/credentialId";

// Primary contract deployed by `blockchain/contracts/CryptidRegistry.sol` & `server/src/lib/blockchain.ts`
const CRYPTID_REGISTRY_ABI = [
  "function verifyHash(string certificateHash) external view returns (bool isAnchored, address student)",
  "function anchoredHashes(string certificateHash) external view returns (bool)",
  "function hashToStudent(string certificateHash) external view returns (address)",
] as const;

// Legacy fallback contract (`contracts/AchievementAnchor.sol`)
const LEGACY_ANCHOR_ABI = [
  "function achievementHashes(bytes32 achievementId) external view returns (bytes32)",
] as const;

const DEFAULT_POLYGON_RPC_URL =
  import.meta.env.VITE_POLYGON_RPC_URL ||
  import.meta.env.VITE_POLYGON_AMOY_RPC_URL ||
  "https://rpc-amoy.polygon.technology";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const ZERO_BYTES32 = `0x${"0".repeat(64)}`;

type NotaryPipelineStatus =
  | "IDLE"
  | "LOADING"
  | "VERIFIED"
  | "FAILED"
  | "OFFLINE"
  | "NOT_FOUND";

function resolveContractAddress(apiAddress?: string | null): string {
  const candidates = [
    apiAddress,
    import.meta.env.VITE_CRYPTID_REGISTRY_ADDRESS,
    import.meta.env.VITE_ANCHOR_CONTRACT_ADDRESS,
  ];
  for (const raw of candidates) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (
      trimmed &&
      ethers.isAddress(trimmed) &&
      trimmed.toLowerCase() !== ZERO_ADDRESS
    ) {
      return trimmed;
    }
  }
  return ZERO_ADDRESS;
}

interface ProfileSummaryData {
  id: string;
  name: string;
  house: string;
  points: number;
  memberSince: string;
  approvedAchievementsCount: number;
  approvedCertificatesCount: number;
  linkedPlatformsCount: number;
}

interface ProfileCredentialItem {
  id: string;
  recordType: "ACHIEVEMENT" | "CERTIFICATE";
  title: string;
  category: string;
  date: string;
  expectedHash: string;
  txHash: string | null;
  isAnchored: boolean;
}

interface VerificationData {
  recordType?: "ACHIEVEMENT" | "CERTIFICATE" | "PROFILE";
  achievement: {
    id?: string;
    title: string;
    category: string;
    student: string;
    house?: string;
    date: string;
  };
  profile?: ProfileSummaryData;
  credentials?: ProfileCredentialItem[];
  expectedHash: string;
  txHash: string | null;
  isAnchored?: boolean;
  contractAddress?: string | null;
  rpcUrl?: string | null;
  network?: string;
  onChainVerified?: boolean | null;
  verificationMethod?: "DATABASE_HASH" | "DATABASE_AND_ONCHAIN";
}

class VerifyLookupError extends Error {
  readonly kind: "OFFLINE" | "NOT_FOUND";
  readonly httpStatus?: number;

  constructor(
    kind: "OFFLINE" | "NOT_FOUND",
    message: string,
    httpStatus?: number,
  ) {
    super(message);
    this.name = "VerifyLookupError";
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}

function normalizeHexDigest(hash?: string | null): string | null {
  if (!hash) return null;
  const trimmed = hash.trim();
  if (!trimmed) return null;
  const stripped = trimmed.replace(/^0x/i, "");
  if (!/^[0-9a-f]{64}$/i.test(stripped)) return null;
  return `0x${stripped.toLowerCase()}`;
}

function formatRecordDate(rawDate?: string | null): string {
  if (!rawDate) return "Not listed";
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function formatBackendNotFoundMessage(
  rawError: string | undefined,
  status: number,
): string {
  const trimmed = rawError?.trim();
  if (trimmed) {
    if (/uuid/i.test(trimmed)) {
      return "That credential ID format is not recognized. Check the ID and try again.";
    }
    return trimmed;
  }
  return status === 404
    ? "No approved credential matches this ID. Check the ID and try again."
    : "This credential is still waiting for faculty approval. Check back after review.";
}

function formatHouseLabel(house?: string): string | null {
  if (!house) return null;
  const normalized = house.trim().toLowerCase();
  if (!normalized) return null;
  return `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)} House`;
}

export function Verify() {
  const params = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawInputId = params.id || searchParams.get("id") || "";
  const effectiveId = useMemo(() => {
    const extracted = extractCredentialId(rawInputId);
    return extracted || undefined;
  }, [rawInputId]);

  const [draftSearch, setDraftSearch] = useState<string | null>(null);
  const [trackedEffectiveId, setTrackedEffectiveId] = useState<
    string | undefined
  >(effectiveId);

  if (trackedEffectiveId !== effectiveId) {
    setTrackedEffectiveId(effectiveId);
    setDraftSearch(null);
  }

  const searchId = draftSearch ?? (effectiveId || "");

  const setSearchId = (nextValue: string) => {
    setDraftSearch(nextValue);
  };

  const {
    data,
    error,
    isLoading,
    isFetching: isVerifyFetching,
    refetch: refetchVerify,
  } = useQuery<VerificationData | null, VerifyLookupError>({
    queryKey: ["verify", effectiveId],
    queryFn: async () => {
      if (!effectiveId) return null;

      let res: Response;
      try {
        res = await fetch(
          `/api/integrations/verify/${encodeURIComponent(effectiveId)}`,
        );
      } catch {
        throw new VerifyLookupError(
          "OFFLINE",
          "We could not reach the department record service right now. Please try again in a moment.",
        );
      }

      const contentType = res.headers.get("content-type") || "";
      const body = contentType.includes("application/json")
        ? ((await res.json().catch(() => ({}))) as { error?: string })
        : {};

      if (!res.ok) {
        if (res.status === 404 || res.status === 400) {
          throw new VerifyLookupError(
            "NOT_FOUND",
            formatBackendNotFoundMessage(body.error, res.status),
            res.status,
          );
        }

        throw new VerifyLookupError(
          "OFFLINE",
          "The department record service is temporarily unavailable. Please try again in a moment.",
          res.status,
        );
      }

      if (!contentType.includes("application/json")) {
        throw new VerifyLookupError(
          "OFFLINE",
          "The department record service returned an unexpected response. Please try again in a moment.",
        );
      }

      return body as unknown as VerificationData;
    },
    enabled: Boolean(effectiveId),
    retry: false,
  });

  const expectedHex = useMemo(
    () => normalizeHexDigest(data?.expectedHash),
    [data?.expectedHash],
  );

  const resolvedContractAddress = useMemo(
    () => resolveContractAddress(data?.contractAddress),
    [data?.contractAddress],
  );

  const resolvedRpcUrl = useMemo(
    () => data?.rpcUrl?.trim() || DEFAULT_POLYGON_RPC_URL,
    [data?.rpcUrl],
  );

  const isProfileRecord = data?.recordType === "PROFILE";
  const hasAnchorEvidence = Boolean(data?.txHash || data?.isAnchored);
  const isContractConfigured =
    resolvedContractAddress.toLowerCase() !== ZERO_ADDRESS;
  const isChainVerificationActive = Boolean(
    effectiveId &&
      data &&
      !isProfileRecord &&
      expectedHex &&
      isContractConfigured &&
      hasAnchorEvidence,
  );

  const {
    data: currentChainResult,
    isFetching: isChainFetching,
    refetch: refetchChain,
  } = useQuery<{
    status: "VERIFIED" | "FAILED" | "OFFLINE";
    onChainHash: string | null;
    contractMethod?: string;
    rpcNote?: string;
    reason?: "UNCONFIGURED" | "PENDING_ANCHOR" | "NETWORK_ERROR";
  }>({
    queryKey: [
      "verify-chain",
      effectiveId,
      expectedHex,
      resolvedContractAddress,
      resolvedRpcUrl,
      data?.txHash ?? null,
      data?.isAnchored ?? null,
    ],
    queryFn: async () => {
      if (
        !effectiveId ||
        !expectedHex ||
        !isContractConfigured ||
        !hasAnchorEvidence ||
        isProfileRecord
      ) {
        return { status: "OFFLINE", onChainHash: null };
      }

      const rawDigest = expectedHex.replace(/^0x/i, "").toLowerCase();
      const idBytes = `0x${effectiveId.replace(/-/g, "").padEnd(64, "0").slice(0, 64)}`;

      try {
        const provider = new ethers.JsonRpcProvider(resolvedRpcUrl);

        // 1. Primary check: `CryptidRegistry.verifyHash(string)` used by `server/src/lib/blockchain.ts`
        try {
          const registry = new ethers.Contract(
            resolvedContractAddress,
            CRYPTID_REGISTRY_ABI,
            provider,
          );

          const [anchoredRaw] = (await registry.verifyHash(rawDigest)) as [
            boolean,
            string,
          ];
          if (anchoredRaw) {
            return {
              status: "VERIFIED",
              onChainHash: expectedHex,
              contractMethod: "CryptidRegistry.verifyHash(string)",
            };
          }

          const [anchoredPrefixed] = (await registry.verifyHash(
            expectedHex,
          )) as [boolean, string];
          if (anchoredPrefixed) {
            return {
              status: "VERIFIED",
              onChainHash: expectedHex,
              contractMethod: "CryptidRegistry.verifyHash(string)",
            };
          }

          // Also check if legacy `achievementHashes(bytes32)` exists on a dual-interface contract
          try {
            const legacy = new ethers.Contract(
              resolvedContractAddress,
              LEGACY_ANCHOR_ABI,
              provider,
            );
            const legacyRaw: string = await legacy.achievementHashes(idBytes);
            const legacyHex = normalizeHexDigest(legacyRaw);
            if (legacyHex && legacyHex.toLowerCase() !== ZERO_BYTES32) {
              const isMismatch =
                expectedHex.toLowerCase() !== legacyHex.toLowerCase();
              return {
                status: isMismatch ? "FAILED" : "VERIFIED",
                onChainHash: legacyHex,
                contractMethod: "AchievementAnchor.achievementHashes(bytes32)",
              };
            }
          } catch {
            // Contract is pure CryptidRegistry (expected)
          }

          return {
            status: "FAILED",
            onChainHash: ZERO_BYTES32,
            contractMethod: "CryptidRegistry.verifyHash(string)",
          };
        } catch (registryErr: unknown) {
          // If the deployed contract reverted `verifyHash(string)`, fall back to legacy `AchievementAnchor.achievementHashes(bytes32)`
          const isCallException =
            typeof registryErr === "object" &&
            registryErr !== null &&
            "code" in registryErr &&
            (registryErr as { code?: string }).code === "CALL_EXCEPTION";

          if (!isCallException) {
            throw registryErr;
          }

          const legacyContract = new ethers.Contract(
            resolvedContractAddress,
            LEGACY_ANCHOR_ABI,
            provider,
          );
          const fetchedRaw: string =
            await legacyContract.achievementHashes(idBytes);
          const fetchedHex = normalizeHexDigest(fetchedRaw);

          if (!fetchedHex) {
            return {
              status: "OFFLINE",
              onChainHash: null,
              reason: "NETWORK_ERROR",
              rpcNote:
                "The optional public blockchain check returned an empty response.",
            };
          }

          const isMismatch =
            expectedHex.toLowerCase() !== fetchedHex.toLowerCase();

          return {
            status: isMismatch ? "FAILED" : "VERIFIED",
            onChainHash: fetchedHex,
            contractMethod: "AchievementAnchor.achievementHashes(bytes32)",
          };
        }
      } catch (err) {
        console.error("Blockchain verification check unreachable:", err);
        return {
          status: "OFFLINE",
          onChainHash: null,
          reason: "NETWORK_ERROR",
          rpcNote:
            "The optional public blockchain check could not be reached right now.",
        };
      }
    },
    enabled: isChainVerificationActive,
    retry: false,
  });

  const onChainHash = currentChainResult?.onChainHash ?? null;

  const triggerVerifyNavigation = (rawValue: string) => {
    const extracted = extractCredentialId(rawValue);
    if (!extracted) return;
    setDraftSearch(null);
    if (extracted === effectiveId) {
      void refetchVerify();
      return;
    }
    navigate(`/verify/${encodeURIComponent(extracted)}`);
  };

  // Strict state machine:
  // - IDLE: no ID provided
  // - LOADING: API or active Case D chain lookup in flight
  // - NOT_FOUND: HTTP 404 / unapproved 400
  // - OFFLINE: API unreachable / 5xx / missing fingerprint (Case A)
  // - FAILED: genuine fingerprint mismatch (expectedHex !== onChainHash)
  // - VERIFIED: PROFILE, DB+hash verified (Case B/C), or Case D confirmed / non-blocking RPC offline
  const pipelineStatus: NotaryPipelineStatus = useMemo(() => {
    if (!effectiveId) return "IDLE";
    if (isLoading) return "LOADING";
    if (error) {
      return error instanceof VerifyLookupError ? error.kind : "OFFLINE";
    }
    if (!data) {
      return "LOADING";
    }
    if (isProfileRecord) {
      return "VERIFIED";
    }
    if (!expectedHex) {
      return "OFFLINE";
    }
    if (!isContractConfigured || !hasAnchorEvidence) {
      return "VERIFIED";
    }
    if (isChainFetching || !currentChainResult) {
      return "LOADING";
    }
    if (
      expectedHex &&
      onChainHash &&
      expectedHex.toLowerCase() !== onChainHash.toLowerCase()
    ) {
      return "FAILED";
    }
    if (
      expectedHex &&
      onChainHash &&
      expectedHex.toLowerCase() === onChainHash.toLowerCase()
    ) {
      return "VERIFIED";
    }
    if (currentChainResult.status === "FAILED") {
      return "FAILED";
    }
    if (currentChainResult.reason === "NETWORK_ERROR") {
      return "VERIFIED";
    }
    return currentChainResult.status;
  }, [
    effectiveId,
    isLoading,
    error,
    data,
    isProfileRecord,
    expectedHex,
    isContractConfigured,
    hasAnchorEvidence,
    isChainFetching,
    currentChainResult,
    onChainHash,
  ]);

  const formattedDate = useMemo(
    () => formatRecordDate(data?.achievement.date),
    [data],
  );

  const shareUrl =
    typeof window !== "undefined" && effectiveId
      ? `${window.location.origin}/verify/${encodeURIComponent(effectiveId)}`
      : effectiveId || "";

  const isBusy = Boolean(
    effectiveId &&
      (isLoading || isVerifyFetching || pipelineStatus === "LOADING"),
  );

  const houseLabel = formatHouseLabel(data?.achievement.house);
  const recordTypeLabel =
    data?.recordType === "PROFILE"
      ? "Student Profile"
      : data?.recordType === "CERTIFICATE"
        ? "Certificate"
        : data?.recordType === "ACHIEVEMENT"
          ? "Achievement"
          : null;

  const displayContractAddress = isProfileRecord
    ? "Not applicable (profile verification)"
    : !isContractConfigured
      ? "Not configured (database verification)"
      : resolvedContractAddress;

  const displayRpcUrl =
    isProfileRecord || !isContractConfigured ? "Not applicable" : resolvedRpcUrl;

  const statusMeta = useMemo(() => {
    switch (pipelineStatus) {
      case "VERIFIED":
        if (isProfileRecord) {
          return {
            badge: "Verified",
            heading: "Student profile verified.",
            description:
              "This ID matches an active student profile in the department database.",
            colorVar: "var(--house-green)",
            publicRecordLabel: "Not applicable (profile)",
          };
        }
        if (!isContractConfigured) {
          return {
            badge: "Verified",
            heading: "This credential is authentic.",
            description:
              "Department faculty approved this record, and its SHA-256 digital fingerprint is verified against the department database.",
            colorVar: "var(--house-green)",
            publicRecordLabel: "Optional (not configured)",
          };
        }
        if (!hasAnchorEvidence) {
          return {
            badge: "Verified",
            heading: "This credential is authentic.",
            description:
              "Department faculty approved this record and its SHA-256 digital fingerprint is verified in the department database. Public blockchain anchoring is queued for the nightly sync.",
            colorVar: "var(--house-green)",
            publicRecordLabel: "Pending nightly anchor",
          };
        }
        if (currentChainResult?.reason === "NETWORK_ERROR") {
          return {
            badge: "Verified",
            heading: "This credential is authentic.",
            description:
              "Department faculty approved this record and its SHA-256 digital fingerprint is verified in the department database. The optional public blockchain check could not be reached right now.",
            colorVar: "var(--house-green)",
            publicRecordLabel: "Unavailable (RPC offline)",
          };
        }
        return {
          badge: "Verified",
          heading: "This credential is authentic.",
          description:
            "Department faculty approved this record, and its digital fingerprint matches the public record.",
          colorVar: "var(--house-green)",
          publicRecordLabel: "Confirmed",
        };
      case "FAILED":
        return {
          badge: "Mismatch",
          heading: "This record does not match.",
          description:
            "The department record and the public digital fingerprint do not match. Do not rely on this credential without contacting the department.",
          colorVar: "var(--house-red)",
          publicRecordLabel: "Mismatch",
        };
      case "OFFLINE":
        return {
          badge: "Check unavailable",
          heading: "Public record proof unavailable.",
          description:
            "We found the approved department record, but its digital fingerprint is not available yet.",
          colorVar: "var(--accent-amber)",
          publicRecordLabel: "Unavailable",
        };
      default:
        return {
          badge: "Checking",
          heading: "Checking public record…",
          description:
            "Department approval is confirmed. Comparing the digital fingerprint against the public record now.",
          colorVar: "var(--muted-foreground)",
          publicRecordLabel: "Checking…",
        };
    }
  }, [
    pipelineStatus,
    isProfileRecord,
    isContractConfigured,
    hasAnchorEvidence,
    currentChainResult,
  ]);

  const handleDownloadSummary = () => {
    if (!effectiveId || !data) return;
    const lines = [
      "CRYPTID CREDENTIAL VERIFICATION SUMMARY",
      "SECE Cybersecurity Department",
      "----------------------------------------",
      `Status: ${statusMeta.badge} (${statusMeta.heading})`,
      `Student: ${data.achievement.student}`,
      `Credential: ${data.achievement.title}`,
      `Category: ${data.achievement.category}`,
      ...(recordTypeLabel ? [`Record type: ${recordTypeLabel}`] : []),
      ...(houseLabel ? [`House: ${houseLabel}`] : []),
      `${isProfileRecord ? "Member since" : "Approved date"}: ${formattedDate}`,
      `Credential ID: ${effectiveId}`,
      "",
      "VERIFICATION CHECKS",
      isProfileRecord
        ? "Department account: Active"
        : "Faculty approval: Approved",
      `Digital fingerprint: ${expectedHex ? "Computed" : "Pending"}`,
      `Public record: ${statusMeta.publicRecordLabel}`,
      "Privacy: Personal details stay private",
      "",
      "TECHNICAL DETAILS",
      `Expected fingerprint: ${expectedHex ?? "Unavailable"}`,
      `Public record result: ${onChainHash ?? statusMeta.publicRecordLabel}`,
      `Contract address: ${displayContractAddress}`,
      `Network URL: ${displayRpcUrl}`,
      ...(data.txHash
        ? [`PolygonScan: https://amoy.polygonscan.com/tx/${data.txHash}`]
        : []),
      `Verify link: ${shareUrl}`,
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeSlug = effectiveId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12) || "record";
    link.download = `cryptid-verify-${safeSlug}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="verify-page mx-auto max-w-4xl space-y-6 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Warm Obsidian Header + Search Panel */}
      <header className="rounded-3xl border border-white/10 bg-[#0B0A09] px-5 py-6 text-[#F4EFEA] shadow-matte-md sm:px-8 sm:py-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full bg-[#FF5400]"
            />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF5400]">
              SECE Cybersecurity · Credential Verification
            </span>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F4EFEA] sm:text-5xl leading-[1.06]">
            Verify a credential.
          </h1>

          <p className="max-w-[58ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
            Check whether a student achievement or certificate was approved by
            department faculty and remains unaltered.
          </p>
        </div>

        <div className="mt-6 border-t border-white/12 pt-5 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="verify-credential-id"
              className="text-xs font-semibold tracking-wide text-[#F4EFEA]"
            >
              Credential ID
            </label>
            <span className="text-xs text-[#D6CFC7]">
              Found on student profiles and shared links
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SpotlightBar
              className="flex-1 min-w-0"
              inputId="verify-credential-id"
              value={searchId}
              onValueChange={setSearchId}
              onSubmit={triggerVerifyNavigation}
              placeholder="Paste a credential ID"
              leadingIcon={<QrCodeScanIcon size={16} />}
              inputClassName="font-mono text-xs sm:text-sm tabular-nums"
              clearable
            />
            <button
              type="button"
              disabled={isBusy || !searchId.trim()}
              aria-busy={isBusy || undefined}
              onClick={() => triggerVerifyNavigation(searchId)}
              className="inline-flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FF5400] px-6 font-sans text-sm font-semibold text-white transition-[background-color,transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-[#E54B00] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A09] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none sm:w-auto"
            >
              {isBusy ? (
                <>
                  <CryptidStrobeSpinner size={14} aria-hidden />
                  <span>Checking…</span>
                </>
              ) : (
                <>
                  <span>Verify</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* State 1: IDLE (no effectiveId) */}
      {!effectiveId ? (
        <section aria-label="How credential verification works" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              How it works
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-border bg-card p-5 space-y-2">
              <p className="font-mono text-xs font-semibold text-[#FF5400]">
                01
              </p>
              <h3 className="text-base font-semibold text-foreground">
                Faculty approval
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every listed achievement and certificate is reviewed and
                approved by department faculty first.
              </p>
            </article>

            <article className="rounded-2xl border border-border bg-card p-5 space-y-2">
              <p className="font-mono text-xs font-semibold text-[#FF5400]">
                02
              </p>
              <h3 className="text-base font-semibold text-foreground">
                Tamper check
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                A unique digital fingerprint of the record is compared against
                the public record to confirm nothing changed.
              </p>
            </article>

            <article className="rounded-2xl border border-border bg-card p-5 space-y-2">
              <p className="font-mono text-xs font-semibold text-[#FF5400]">
                03
              </p>
              <h3 className="text-base font-semibold text-foreground">
                Private by design
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Only the digital fingerprint is checked publicly. Roll numbers,
                files, and personal details stay private.
              </p>
            </article>
          </div>

          <div className="rounded-2xl border border-border bg-card/70 px-5 py-4">
            <p className="text-sm font-medium text-foreground">
              Where to find a Credential ID
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Open any approved achievement or certificate on a student&apos;s
              Cryptid profile, or follow a verification link shared by a
              student.
            </p>
          </div>
        </section>
      ) : null}

      {/* State 2: INITIAL LOADING (!data && isLoading) */}
      {effectiveId && !data && !error && (isLoading || isVerifyFetching) ? (
        <section
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center"
        >
          <CryptidStrobeSpinner size={22} aria-hidden />
          <p className="text-sm font-medium text-foreground">
            Checking department record…
          </p>
          <p className="max-w-md break-all font-mono text-xs text-muted-foreground tabular-nums">
            Credential ID: {effectiveId}
          </p>
        </section>
      ) : null}

      {/* State 3: NOT_FOUND */}
      {effectiveId && error && error.kind === "NOT_FOUND" ? (
        <section
          role="alert"
          className="rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-start gap-3.5">
            <Alert02Icon
              size={22}
              className="mt-0.5 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0 space-y-2">
              <h2 className="font-display text-xl font-semibold text-foreground">
                No approved credential found
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                We could not match this ID to an approved credential. Double-check
                the ID, or ask the student if it is still awaiting faculty
                approval.
              </p>
              <p className="text-sm font-medium text-foreground">
                {error.message}
              </p>
              <p className="break-all font-mono text-xs text-muted-foreground tabular-nums">
                Credential ID: {effectiveId}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* State 4: API OFFLINE */}
      {effectiveId && error && error.kind === "OFFLINE" ? (
        <section
          role="alert"
          style={{
            borderColor:
              "color-mix(in srgb, var(--accent-amber) 38%, transparent)",
            backgroundColor:
              "color-mix(in srgb, var(--accent-amber) 9%, var(--card))",
          }}
          className="flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6"
        >
          <div className="flex min-w-0 items-start gap-3.5">
            <Alert02Icon
              size={22}
              className="mt-0.5 shrink-0"
              style={{ color: "var(--accent-amber)" }}
            />
            <div className="min-w-0 space-y-1.5">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Verification service offline
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {error.message}
              </p>
              <p className="break-all font-mono text-xs text-muted-foreground tabular-nums">
                Credential ID: {effectiveId}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isVerifyFetching}
            aria-busy={isVerifyFetching || undefined}
            onClick={() => void refetchVerify()}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 disabled:opacity-50"
          >
            {isVerifyFetching ? (
              <CryptidStrobeSpinner size={13} aria-hidden />
            ) : (
              <RefreshCw size={13} aria-hidden />
            )}
            <span>{isVerifyFetching ? "Trying again…" : "Try again"}</span>
          </button>
        </section>
      ) : null}

      {/* State 5: RECORD LOADED */}
      {effectiveId && data && !error ? (
        <div className="space-y-5">
          {/* Status Banner */}
          <section
            aria-live="polite"
            style={{
              borderColor: `color-mix(in srgb, ${statusMeta.colorVar} 35%, transparent)`,
              backgroundColor: `color-mix(in srgb, ${statusMeta.colorVar} 8%, var(--card))`,
            }}
            className="flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6"
          >
            <div className="flex min-w-0 items-start gap-3.5">
              <span
                style={{
                  borderColor: `color-mix(in srgb, ${statusMeta.colorVar} 35%, transparent)`,
                  backgroundColor: `color-mix(in srgb, ${statusMeta.colorVar} 14%, transparent)`,
                  color: statusMeta.colorVar,
                }}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border"
              >
                {pipelineStatus === "VERIFIED" ? (
                  <ShieldCheckIcon size={20} />
                ) : pipelineStatus === "LOADING" ? (
                  <CryptidStrobeSpinner size={18} aria-hidden />
                ) : (
                  <Alert02Icon size={20} />
                )}
              </span>

              <div className="min-w-0 space-y-1">
                <span
                  style={{ color: statusMeta.colorVar }}
                  className="inline-block font-mono text-[11px] font-semibold uppercase tracking-[0.12em]"
                >
                  {statusMeta.badge}
                </span>
                <h2 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  {statusMeta.heading}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {statusMeta.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={
                pipelineStatus === "LOADING" ||
                isChainFetching ||
                isVerifyFetching
              }
              aria-busy={
                pipelineStatus === "LOADING" ||
                isChainFetching ||
                isVerifyFetching ||
                undefined
              }
              onClick={() =>
                void (isChainVerificationActive ? refetchChain() : refetchVerify())
              }
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
            >
              {pipelineStatus === "LOADING" ||
              isChainFetching ||
              isVerifyFetching ? (
                <CryptidStrobeSpinner size={12} aria-hidden />
              ) : (
                <RefreshCw size={12} aria-hidden />
              )}
              <span>Check again</span>
            </button>
          </section>

          {/* Credential Details Card */}
          <section
            aria-label="Credential details"
            className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
              <h3 className="font-display text-lg font-semibold text-foreground">
                Credential details
              </h3>
              {recordTypeLabel ? (
                <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                  {recordTypeLabel}
                </span>
              ) : null}
            </div>

            <dl className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">
                  Student
                </dt>
                <dd className="mt-1 text-base font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                  {data.achievement.student}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">
                  Credential title
                </dt>
                <dd className="mt-1 text-base font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                  {data.achievement.title}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">
                  Category
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold uppercase tracking-wide text-foreground break-words [overflow-wrap:anywhere]">
                  {data.achievement.category}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">
                  {isProfileRecord ? "Member since" : "Approved date"}
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-foreground tabular-nums break-words [overflow-wrap:anywhere]">
                  {formattedDate}
                </dd>
              </div>

              {houseLabel ? (
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">
                    House
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-foreground break-words [overflow-wrap:anywhere]">
                    {houseLabel}
                  </dd>
                </div>
              ) : null}

              <div className="min-w-0 sm:col-span-2">
                <dt className="text-xs font-medium text-muted-foreground">
                  Credential ID
                </dt>
                <dd className="mt-1 break-all [overflow-wrap:anywhere] font-mono text-xs text-muted-foreground tabular-nums">
                  {effectiveId}
                </dd>
              </div>
            </dl>
          </section>

          {/* Student Profile Summary & Approved Credentials (for PROFILE lookups) */}
          {isProfileRecord ? (
            <section
              aria-label="Verified credentials"
              className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Verified Credentials
                  </h3>
                  {data.profile ? (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {data.profile.points.toLocaleString()} term points ·{" "}
                      {data.profile.approvedAchievementsCount} achievements ·{" "}
                      {data.profile.approvedCertificatesCount} certificates ·{" "}
                      {data.profile.linkedPlatformsCount} linked platforms
                    </p>
                  ) : null}
                </div>

                {data.profile?.id ? (
                  <Link
                    to={`/profile/${data.profile.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400]"
                  >
                    <span>Open student profile</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              {data.credentials && data.credentials.length > 0 ? (
                <div className="divide-y divide-border rounded-xl border border-border bg-background/60">
                  {data.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                            {cred.title}
                          </span>
                          <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                            {cred.recordType === "CERTIFICATE"
                              ? "Certificate"
                              : "Achievement"}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground tabular-nums">
                          {cred.category} · {formatRecordDate(cred.date)}
                        </p>
                      </div>

                      <Link
                        to={`/verify/${cred.id}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-house-green/30 bg-house-green/10 px-3 font-mono text-xs font-semibold text-house-green transition-colors duration-150 hover-fine:hover:bg-house-green/20"
                      >
                        <ShieldCheckIcon size={13} />
                        <span>Verify credential</span>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-border bg-secondary/25 px-4 py-5 text-sm leading-relaxed text-muted-foreground">
                  This student has no approved achievements or certificates submitted yet. Their department standing and synced platform stats are shown on their profile.
                </p>
              )}
            </section>
          ) : null}

          {/* Plain-Language Verification Summary & Actions */}
          <section
            aria-label="Verification summary"
            className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-foreground">
                Verification summary
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Lock size={13} aria-hidden="true" />
                <span>Personal details stay private</span>
              </span>
            </div>

            <div className="divide-y divide-border rounded-xl border border-border bg-background/60">
              <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="font-medium text-foreground">
                  {isProfileRecord ? "Department account" : "Faculty approval"}
                </span>
                <span
                  style={{ color: "var(--house-green)" }}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
                >
                  <CheckIcon size={13} />
                  <span>{isProfileRecord ? "Active" : "Approved"}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="font-medium text-foreground">
                  Digital fingerprint
                </span>
                <span
                  style={{
                    color: expectedHex
                      ? "var(--house-green)"
                      : "var(--muted-foreground)",
                  }}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
                >
                  {expectedHex ? <CheckIcon size={13} /> : null}
                  <span>{expectedHex ? "Computed" : "Preparing…"}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="font-medium text-foreground">
                  Public record
                </span>
                <span
                  style={{ color: statusMeta.colorVar }}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
                >
                  {pipelineStatus === "LOADING" ? (
                    <CryptidStrobeSpinner size={12} aria-hidden />
                  ) : pipelineStatus === "VERIFIED" ? (
                    <CheckIcon size={13} />
                  ) : null}
                  <span>{statusMeta.publicRecordLabel}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <CopyButton
                size="md"
                variant="ink"
                value={shareUrl}
                label="Copy verify link"
                copiedLabel="Link copied"
              />

              <button
                type="button"
                onClick={handleDownloadSummary}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 motion-reduce:transition-none"
              >
                <Download size={14} strokeWidth={2} aria-hidden="true" />
                <span>Download summary</span>
              </button>

              {data.txHash ? (
                <a
                  href={`https://amoy.polygonscan.com/tx/${data.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-[border-color,color,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:text-[#FF5400] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 motion-reduce:transition-none"
                >
                  <span>View on PolygonScan</span>
                  <ArrowUpRight size={14} strokeWidth={2.1} aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </section>

          {/* Collapsed-by-Default Technical Details Disclosure */}
          <details className="group rounded-2xl border border-border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-foreground select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40 rounded-2xl [&::-webkit-details-marker]:hidden">
              <span>Technical details</span>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>

            <div className="space-y-4 border-t border-border px-5 py-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Expected fingerprint
                  </span>
                  {expectedHex ? (
                    <CopyButton
                      size="sm"
                      variant="ghost"
                      value={expectedHex}
                      label="Copy fingerprint"
                      copiedLabel="Copied"
                    />
                  ) : null}
                </div>
                <p className="break-all rounded-xl border border-border bg-background/70 px-3.5 py-2.5 font-mono text-xs text-foreground tabular-nums select-all">
                  {expectedHex || "Unavailable"}
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted-foreground">
                  Public record result
                </span>
                <p className="break-all rounded-xl border border-border bg-background/70 px-3.5 py-2.5 font-mono text-xs text-foreground tabular-nums select-all">
                  {pipelineStatus === "LOADING"
                    ? "Checking public record…"
                    : onChainHash ||
                      (isProfileRecord
                        ? "Verified against department student database"
                        : !isContractConfigured
                          ? "Database SHA-256 verification (optional contract not configured)"
                          : !hasAnchorEvidence
                            ? "Database SHA-256 verification (queued for nightly anchor)"
                            : currentChainResult?.rpcNote || "Not recorded yet")}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1">
                  <span className="block text-xs font-medium text-muted-foreground">
                    Contract address
                  </span>
                  <p className="break-all font-mono text-xs text-foreground tabular-nums select-all">
                    {displayContractAddress}
                  </p>
                </div>

                <div className="min-w-0 space-y-1">
                  <span className="block text-xs font-medium text-muted-foreground">
                    Network URL
                  </span>
                  <p className="break-all font-mono text-xs text-foreground tabular-nums">
                    {displayRpcUrl}
                  </p>
                </div>
              </div>
            </div>
          </details>
        </div>
      ) : null}
    </div>
  );
}
