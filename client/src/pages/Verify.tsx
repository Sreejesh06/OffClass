import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ethers } from "ethers";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import {
  CopyButton,
  CryptidStrobeSpinner,
  SpotlightBar,
  TerminalLogCard,
  ThermalReceipt,
  type TerminalLogLine,
  type ThermalReceiptRow,
} from "@/components/opensourceui";
import {
  IsometricNotaryPipeline,
  type NotaryPipelineStatus,
} from "@/components/isometric";
import {
  Alert02Icon,
  CheckIcon,
  FileCheckIcon,
  IdVerifiedIcon,
  QrCodeScanIcon,
  ShieldCheckIcon,
} from "@/components/icons/huge";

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

interface VerificationData {
  recordType?: "ACHIEVEMENT" | "CERTIFICATE";
  achievement: {
    title: string;
    category: string;
    student: string;
    date: string;
  };
  expectedHash: string;
  txHash: string | null;
  isAnchored?: boolean;
  contractAddress?: string | null;
  rpcUrl?: string | null;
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
  return trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
}

export function Verify() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [draftSearch, setDraftSearch] = useState<{
    forId: string | undefined;
    value: string;
  }>({ forId: id, value: id || "" });

  const searchId = draftSearch.forId === id ? draftSearch.value : (id || "");

  const setSearchId = (nextValue: string) => {
    setDraftSearch({ forId: id, value: nextValue });
  };

  const {
    data,
    error,
    isLoading,
    isFetching: isVerifyFetching,
    refetch: refetchVerify,
  } = useQuery<
    VerificationData | null,
    VerifyLookupError
  >({
    queryKey: ["verify", id],
    queryFn: async () => {
      if (!id) return null;

      let res: Response;
      try {
        res = await fetch(
          `/api/integrations/verify/${encodeURIComponent(id)}`,
        );
      } catch {
        throw new VerifyLookupError(
          "OFFLINE",
          "Verification service is unreachable. Try again shortly, or test the SHA-256 demo below.",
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
            body.error ||
              (res.status === 404
                ? "No approved credential matches this ID. Check the ID and try again."
                : "This credential is waiting for faculty approval. Check back after review."),
            res.status,
          );
        }

        throw new VerifyLookupError(
          "OFFLINE",
          "Verification service is temporarily unavailable. Try again shortly, or test the SHA-256 demo below.",
          res.status,
        );
      }

      if (!contentType.includes("application/json")) {
        throw new VerifyLookupError(
          "OFFLINE",
          "Verification service returned an unexpected response. Try again shortly, or test the SHA-256 demo below.",
        );
      }

      return body as unknown as VerificationData;
    },
    enabled: Boolean(id),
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

  const {
    data: currentChainResult,
    isFetching: isChainFetching,
    refetch: refetchChain,
  } = useQuery<{
    status: "VERIFIED" | "FAILED" | "OFFLINE";
    onChainHash: string | null;
    contractMethod?: string;
    rpcNote?: string;
  }>({
    queryKey: [
      "verify-chain",
      id,
      expectedHex,
      resolvedContractAddress,
      resolvedRpcUrl,
      data?.txHash ?? null,
      data?.isAnchored ?? null,
    ],
    queryFn: async () => {
      if (!id || !expectedHex) {
        return { status: "OFFLINE", onChainHash: null };
      }

      const hasAnchorEvidence = Boolean(data?.txHash || data?.isAnchored);

      if (resolvedContractAddress.toLowerCase() === ZERO_ADDRESS) {
        return {
          status: "OFFLINE",
          onChainHash: null,
          rpcNote:
            "Polygon Amoy registry contract is not configured here. Check back later.",
        };
      }

      const rawDigest = expectedHex.replace(/^0x/i, "").toLowerCase();
      const idBytes = `0x${id.replace(/-/g, "").padEnd(64, "0").slice(0, 64)}`;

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

          if (!hasAnchorEvidence) {
            return {
              status: "OFFLINE",
              onChainHash: null,
              contractMethod: "CryptidRegistry.verifyHash(string)",
              rpcNote:
                "Approved in department database. Waiting to be anchored on Polygon Amoy.",
            };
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
              rpcNote: "Empty response from Polygon Amoy RPC node.",
            };
          }

          if (
            fetchedHex.toLowerCase() === ZERO_BYTES32 &&
            !hasAnchorEvidence
          ) {
            return {
              status: "OFFLINE",
              onChainHash: null,
              contractMethod: "AchievementAnchor.achievementHashes(bytes32)",
              rpcNote:
                "Approved in department database. Waiting to be anchored on Polygon Amoy.",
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
        console.error("Blockchain verification RPC unreachable:", err);
        return {
          status: "OFFLINE",
          onChainHash: null,
          rpcNote:
            "Polygon Amoy network is temporarily unreachable. Retry check in a moment.",
        };
      }
    },
    enabled: Boolean(id && expectedHex),
    retry: false,
  });

  const onChainHash = currentChainResult?.onChainHash ?? null;

  const triggerVerifyNavigation = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    if (trimmed === id) {
      void refetchVerify();
      return;
    }
    navigate(`/verify/${trimmed}`);
  };

  // Strict distinction:
  // - OFFLINE: network / 5xx / RPC failure
  // - NOT_FOUND: HTTP 404 / unapproved 400
  // - FAILED: ONLY genuine cryptographic digest mismatch (expectedHex !== onChainHash)
  // - VERIFIED: exact cryptographic digest match
  const pipelineStatus: NotaryPipelineStatus = useMemo(() => {
    if (!id) return "IDLE";
    if (isLoading) return "LOADING";
    if (error) {
      return error instanceof VerifyLookupError ? error.kind : "OFFLINE";
    }
    if (!expectedHex || isChainFetching || !currentChainResult) {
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
    return currentChainResult.status;
  }, [
    id,
    isLoading,
    error,
    expectedHex,
    isChainFetching,
    currentChainResult,
    onChainHash,
  ]);

  const formattedDate = useMemo(() => {
    if (!data?.achievement.date) return "--";
    const parsed = new Date(data.achievement.date);
    if (Number.isNaN(parsed.getTime())) return data.achievement.date;
    return parsed.toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  }, [data]);

  const terminalLines: readonly TerminalLogLine[] = useMemo(() => {
    if (!id) {
      return [
        {
          type: "cmd",
          text: "cryptid notary verify <credential-uuid> --network polygon-amoy",
        },
        {
          type: "info",
          text: `RPC endpoint ready: ${resolvedRpcUrl}`,
        },
        {
          type: "out",
          text: "Paste a credential ID above to verify it, or try the interactive SHA-256 hash demo above.",
        },
      ];
    }

    const lines: TerminalLogLine[] = [
      {
        type: "cmd",
        text: `cryptid notary verify ${id} --network polygon-amoy`,
      },
    ];

    if (isLoading) {
      lines.push({
        type: "info",
        text: "Checking department database and computing SHA-256 hash…",
      });
      return lines;
    }

    if (error) {
      lines.push({
        type: error.kind === "OFFLINE" ? "info" : "err",
        text:
          error.kind === "OFFLINE"
            ? `Service offline: ${error.message}`
            : `Not found: ${error.message}`,
      });
      return lines;
    }

    if (data && expectedHex) {
      const rawDigest = expectedHex.replace(/^0x/i, "").toLowerCase();
      lines.push(
        {
          type: "ok",
          text: `Located department record: "${data.achievement.title}" (${data.achievement.student})`,
        },
        {
          type: "out",
          text: `Expected SHA-256: ${expectedHex}`,
        },
        {
          type: "cmd",
          text: `eth_call contract=${resolvedContractAddress.slice(0, 10)}…${resolvedContractAddress.slice(-6)} verifyHash("${rawDigest.slice(0, 12)}…")`,
        },
      );

      if (pipelineStatus === "LOADING") {
        lines.push({
          type: "info",
          text: `Querying Polygon Amoy JSON-RPC (${resolvedRpcUrl})…`,
        });
      } else if (pipelineStatus === "VERIFIED") {
        lines.push(
          {
            type: "out",
            text: `Anchored SHA-256:  ${onChainHash}`,
          },
          {
            type: "ok",
            text: "✓ Hash matches CryptidRegistry on Polygon Amoy · Zero PII on-chain.",
          },
        );
      } else if (pipelineStatus === "FAILED") {
        lines.push(
          {
            type: "out",
            text: `On-chain state:    ${onChainHash}`,
          },
          {
            type: "err",
            text: "✕ SHA-256 hash does not match the Polygon Amoy record.",
          },
        );
      } else if (pipelineStatus === "OFFLINE") {
        lines.push({
          type: "info",
          text:
            currentChainResult?.rpcNote ||
            "Polygon Amoy network unreachable · no hash mismatch reported.",
        });
      }
    }

    return lines;
  }, [
    id,
    isLoading,
    error,
    data,
    expectedHex,
    resolvedContractAddress,
    resolvedRpcUrl,
    pipelineStatus,
    onChainHash,
    currentChainResult,
  ]);

  const receiptRows: readonly ThermalReceiptRow[] = useMemo(() => {
    if (!data || !id) return [];
    return [
      { label: "Student", value: data.achievement.student, tone: "default" },
      { label: "Credential", value: data.achievement.title, tone: "default" },
      { label: "Category", value: data.achievement.category, tone: "muted" },
      { label: "Approved", value: formattedDate, tone: "muted" },
      { label: "Network", value: "Polygon Amoy Testnet", tone: "muted" },
      { label: "PII Exposure", value: "Zero PII On-Chain", tone: "ok" },
      {
        label: "Contract Match",
        value:
          pipelineStatus === "VERIFIED"
            ? "VERIFIED MATCH"
            : pipelineStatus === "LOADING"
              ? "CHECKING…"
              : pipelineStatus === "OFFLINE"
                ? "NETWORK OFFLINE"
                : "HASH MISMATCH",
        tone:
          pipelineStatus === "VERIFIED"
            ? "ok"
            : pipelineStatus === "LOADING" || pipelineStatus === "OFFLINE"
              ? "muted"
              : "accent",
      },
    ];
  }, [data, id, formattedDate, pipelineStatus]);

  const shareUrl =
    typeof window !== "undefined" && id
      ? `${window.location.origin}/verify/${id}`
      : id || "";

  const isBusy = Boolean(
    id && (isLoading || isVerifyFetching || pipelineStatus === "LOADING"),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Dark Obsidian Architectural Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B0A09] px-6 py-9 text-[#F4EFEA] sm:px-10 md:py-12">
        <img
          src="/assets/bg/hero-bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[72%_58%] opacity-58"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/96 via-[#0B0A09]/82 to-[#0B0A09]/48"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/36 to-[#0B0A09]/68"
        />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
              Verify Credential &middot; Polygon Amoy
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6DB898]/35 bg-[#6DB898]/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#6DB898]">
              <CheckIcon size={12} />
              Zero PII On-Chain
            </span>
          </div>

          <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
            Verify{" "}
            <span className="italic text-[#F4EFEA]/85">Credential.</span>
          </h1>
          <p className="max-w-[60ch] font-sans text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
            Recruiters and partners can confirm that a SECE Cybersecurity
            credential was approved by faculty and has not been altered,
            checked directly against Polygon Amoy.
          </p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/12 pt-4 font-mono text-[11px] text-[#D6CFC7] tabular-nums">
            <span>Direct Polygon Amoy check</span>
            <span>SHA-256 hash match</span>
            <span>Department database</span>
          </div>
        </div>
      </header>

      {/* UUID Search / Jump Bar */}
      <section
        aria-label="Verify credential by ID"
        className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5"
      >
        <div className="space-y-0.5">
          <label
            htmlFor="verify-credential-id"
            className="block font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
          >
            Credential ID
          </label>
          <p className="text-xs text-muted-foreground">
            Paste the UUID from a student&apos;s verified badge, certificate card, or shared verification URL.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SpotlightBar
            className="flex-1"
            inputId="verify-credential-id"
            value={searchId}
            onValueChange={setSearchId}
            onSubmit={triggerVerifyNavigation}
            placeholder="Enter Credential ID (e.g. 550e8400-e29b-41d4-a716-446655440000)"
            leadingIcon={<QrCodeScanIcon size={16} />}
            inputClassName="font-mono text-xs sm:text-sm tabular-nums"
            clearable
          />
          <button
            type="button"
            disabled={isBusy || !searchId.trim()}
            aria-busy={isBusy || undefined}
            onClick={() => triggerVerifyNavigation(searchId)}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 font-sans text-sm font-semibold text-ink-foreground transition-[opacity,transform] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none sm:w-auto"
          >
            {isBusy ? (
              <>
                <CryptidStrobeSpinner size={14} aria-hidden />
                <span>Verifying…</span>
              </>
            ) : (
              <>
                <span>Verify credential</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </section>

      {/* Interactive Isometric Notary Pipeline Schematic */}
      <section aria-label="How credential verification works">
        <IsometricNotaryPipeline
          status={pipelineStatus}
          expectedHash={expectedHex ?? undefined}
          onChainHash={onChainHash ?? undefined}
        />
      </section>

      {/* Accurate Lookup Status Banner (OFFLINE vs NOT_FOUND) */}
      {id && error ? (
        <section
          role="alert"
          style={
            error.kind === "OFFLINE"
              ? {
                  borderColor:
                    "color-mix(in srgb, var(--accent-amber) 38%, transparent)",
                  backgroundColor:
                    "color-mix(in srgb, var(--accent-amber) 9%, var(--card))",
                }
              : {
                  borderColor: "var(--border)",
                  backgroundColor: "var(--card)",
                }
          }
          className="flex flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6"
        >
          <div className="flex items-start gap-3.5">
            <Alert02Icon
              size={22}
              className="mt-0.5 shrink-0"
              style={{
                color:
                  error.kind === "OFFLINE"
                    ? "var(--accent-amber)"
                    : "var(--muted-foreground)",
              }}
            />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">
                {error.kind === "OFFLINE"
                  ? "Verification service temporarily offline"
                  : "No approved credential found for this ID"}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {error.message}
              </p>
              <p className="font-mono text-xs text-muted-foreground tabular-nums">
                Credential ID: {id}
              </p>
            </div>
          </div>

          {error.kind === "OFFLINE" ? (
            <button
              type="button"
              disabled={isVerifyFetching}
              aria-busy={isVerifyFetching || undefined}
              onClick={() => void refetchVerify()}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary disabled:opacity-50"
            >
              {isVerifyFetching ? (
                <CryptidStrobeSpinner size={13} aria-hidden />
              ) : (
                <RefreshCw size={13} aria-hidden />
              )}
              <span>{isVerifyFetching ? "Retrying…" : "Retry verification"}</span>
            </button>
          ) : null}
        </section>
      ) : null}

      {/* 3-Stage Plain-English Recruiter Checklist */}
      <section
        aria-label="Three-stage cryptographic verification checklist"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display-condensed text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Three-stage <span className="italic">verification</span> checklist.
          </h2>
          {id ? (
            <span
              style={
                pipelineStatus === "VERIFIED"
                  ? {
                      borderColor:
                        "color-mix(in srgb, var(--house-green) 35%, transparent)",
                      backgroundColor:
                        "color-mix(in srgb, var(--house-green) 12%, transparent)",
                      color: "var(--house-green)",
                    }
                  : pipelineStatus === "FAILED"
                    ? {
                        borderColor:
                          "color-mix(in srgb, var(--house-red) 35%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--house-red) 12%, transparent)",
                        color: "var(--house-red)",
                      }
                    : pipelineStatus === "OFFLINE"
                      ? {
                          borderColor:
                            "color-mix(in srgb, var(--accent-amber) 38%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, var(--accent-amber) 12%, transparent)",
                          color: "var(--accent-amber)",
                        }
                      : undefined
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs font-bold uppercase tabular-nums text-muted-foreground"
            >
              {pipelineStatus === "VERIFIED" ? (
                "✓ All 3 Stages Verified"
              ) : pipelineStatus === "LOADING" ? (
                <>
                  <CryptidStrobeSpinner size={12} aria-hidden />
                  <span>Checking credential…</span>
                </>
              ) : pipelineStatus === "OFFLINE" ? (
                "Offline · Demo Ready"
              ) : pipelineStatus === "NOT_FOUND" ? (
                "ID Not Found"
              ) : (
                "✕ Stage 3 Hash Mismatch"
              )}
            </span>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">
              Enter a credential ID above
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4">
          {/* Stage 1: Department Record Located */}
          <article className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  style={
                    data
                      ? {
                          borderColor:
                            "color-mix(in srgb, var(--house-green) 35%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, var(--house-green) 12%, transparent)",
                          color: "var(--house-green)",
                        }
                      : undefined
                  }
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border border-border bg-secondary font-mono text-xs font-bold tabular-nums text-muted-foreground"
                >
                  {data ? <IdVerifiedIcon size={18} /> : "01"}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 01 · Department Database
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Department Record Located
                  </h3>
                </div>
              </div>

              <span
                style={
                  data
                    ? {
                        borderColor:
                          "color-mix(in srgb, var(--house-green) 30%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--house-green) 10%, transparent)",
                        color: "var(--house-green)",
                      }
                    : isLoading
                      ? {
                          borderColor: "rgba(255, 84, 0, 0.3)",
                          backgroundColor: "rgba(255, 84, 0, 0.1)",
                          color: "#FF5400",
                        }
                      : error?.kind === "OFFLINE"
                        ? {
                            borderColor:
                              "color-mix(in srgb, var(--accent-amber) 35%, transparent)",
                            backgroundColor:
                              "color-mix(in srgb, var(--accent-amber) 12%, transparent)",
                            color: "var(--accent-amber)",
                          }
                        : undefined
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-muted-foreground"
              >
                {data ? (
                  "Located"
                ) : isLoading ? (
                  <>
                    <CryptidStrobeSpinner size={11} aria-hidden />
                    <span>Querying…</span>
                  </>
                ) : error?.kind === "OFFLINE" ? (
                  "Offline"
                ) : error?.kind === "NOT_FOUND" ? (
                  "Not found"
                ) : (
                  "Standby"
                )}
              </span>
            </div>

            {data ? (
              <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-border bg-background/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Student name
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-foreground">
                    {data.achievement.student}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Category
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-foreground uppercase">
                    {data.achievement.category}
                  </p>
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Approved date
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                    {formattedDate}
                  </p>
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Achievement title
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-foreground">
                    {data.achievement.title}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Loads the faculty-approved record from the department database
                while keeping roll numbers and uploaded files private.
              </p>
            )}
          </article>

          {/* Stage 2: Deterministic SHA-256 Digest Computed */}
          <article className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  style={
                    expectedHex
                      ? {
                          borderColor:
                            "color-mix(in srgb, var(--house-green) 35%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, var(--house-green) 12%, transparent)",
                          color: "var(--house-green)",
                        }
                      : undefined
                  }
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border border-border bg-secondary font-mono text-xs font-bold tabular-nums text-muted-foreground"
                >
                  {expectedHex ? <FileCheckIcon size={18} /> : "02"}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 02 · SHA-256 Fingerprint
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    SHA-256 Hash Computed
                  </h3>
                </div>
              </div>

              {expectedHex ? (
                <CopyButton
                  size="sm"
                  variant="default"
                  value={expectedHex}
                  label="Copy hash"
                  copiedLabel="Hash copied"
                />
              ) : null}
            </div>

            {expectedHex ? (
              <div className="mt-4 space-y-2.5">
                <div className="rounded-2xl border border-border bg-background/80 px-4 py-3 font-mono text-xs sm:text-sm font-medium break-all text-foreground tabular-nums select-all">
                  {expectedHex}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Changing even one character in the database alters this
                  64-character hash.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Builds a 256-bit SHA-256 hash of the record. Changing even one
                character changes the entire 64-character hash.
              </p>
            )}
          </article>

          {/* Stage 3: Polygon Amoy Smart Contract Match */}
          <article
            style={
              id && data && pipelineStatus === "VERIFIED"
                ? {
                    borderColor:
                      "color-mix(in srgb, var(--house-green) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--house-green) 6%, var(--card))",
                  }
                : id && data && pipelineStatus === "FAILED"
                  ? {
                      borderColor:
                        "color-mix(in srgb, var(--house-red) 35%, transparent)",
                      backgroundColor:
                        "color-mix(in srgb, var(--house-red) 6%, var(--card))",
                    }
                  : id && data && pipelineStatus === "OFFLINE"
                    ? {
                        borderColor:
                          "color-mix(in srgb, var(--accent-amber) 35%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--accent-amber) 6%, var(--card))",
                      }
                    : undefined
            }
            className="rounded-3xl border border-border bg-card p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  style={
                    id && data && pipelineStatus === "VERIFIED"
                      ? {
                          borderColor:
                            "color-mix(in srgb, var(--house-green) 35%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, var(--house-green) 15%, transparent)",
                          color: "var(--house-green)",
                        }
                      : id && data && pipelineStatus === "FAILED"
                        ? {
                            borderColor:
                              "color-mix(in srgb, var(--house-red) 35%, transparent)",
                            backgroundColor:
                              "color-mix(in srgb, var(--house-red) 15%, transparent)",
                            color: "var(--house-red)",
                          }
                        : id && data && pipelineStatus === "OFFLINE"
                          ? {
                              borderColor:
                                "color-mix(in srgb, var(--accent-amber) 35%, transparent)",
                              backgroundColor:
                                "color-mix(in srgb, var(--accent-amber) 15%, transparent)",
                              color: "var(--accent-amber)",
                            }
                          : undefined
                  }
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border border-border bg-secondary font-mono text-xs font-bold tabular-nums text-muted-foreground"
                >
                  {id && data && pipelineStatus === "VERIFIED" ? (
                    <ShieldCheckIcon size={18} />
                  ) : id &&
                    data &&
                    (pipelineStatus === "FAILED" ||
                      pipelineStatus === "OFFLINE") ? (
                    <Alert02Icon size={18} />
                  ) : (
                    "03"
                  )}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 03 · Polygon Amoy Check
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Polygon Amoy Smart Contract Match
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground">
                  Zero PII On-Chain
                </span>
                {id && data ? (
                  <button
                    type="button"
                    disabled={pipelineStatus === "LOADING"}
                    aria-busy={pipelineStatus === "LOADING" || undefined}
                    onClick={() => {
                      void refetchChain();
                    }}
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 py-1.5 text-xs font-semibold text-foreground transition-[transform,border-color,background-color,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {pipelineStatus === "LOADING" ? (
                      <CryptidStrobeSpinner size={12} aria-hidden />
                    ) : (
                      <RefreshCw size={12} aria-hidden />
                    )}
                    Retry check
                  </button>
                ) : null}
              </div>
            </div>

            {id && data ? (
              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      On-chain{" "}
                      <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                        {currentChainResult?.contractMethod ||
                          "CryptidRegistry.verifyHash(string)"}
                      </code>{" "}
                      verification result
                    </span>
                    {onChainHash ? (
                      <CopyButton
                        size="sm"
                        variant="ghost"
                        value={onChainHash}
                        label="Copy on-chain hash"
                        copiedLabel="Copied"
                      />
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-border bg-background/85 px-4 py-3 font-mono text-xs sm:text-sm font-medium break-all text-foreground tabular-nums select-all">
                    {pipelineStatus === "LOADING"
                      ? "Checking Polygon Amoy…"
                      : pipelineStatus === "OFFLINE"
                        ? currentChainResult?.rpcNote ||
                          "Polygon Amoy network temporarily unreachable"
                        : onChainHash || ZERO_BYTES32}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="space-y-0.5">
                    {pipelineStatus === "VERIFIED" ? (
                      <p className="text-sm font-bold text-[var(--house-green)]">
                        Verified · Department database hash matches the Polygon
                        Amoy record.
                      </p>
                    ) : pipelineStatus === "FAILED" ? (
                      <p className="text-sm font-bold text-[var(--house-red)]">
                        Hash mismatch · On-chain record does not match the
                        expected SHA-256 hash.
                      </p>
                    ) : pipelineStatus === "OFFLINE" ? (
                      <p className="text-sm font-bold text-[var(--accent-amber)]">
                        {currentChainResult?.rpcNote ||
                          "Polygon Amoy RPC currently unreachable · off-chain hash located, awaiting contract check."}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-muted-foreground">
                        Checking credential hash on Polygon Amoy…
                      </p>
                    )}
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      Contract: {resolvedContractAddress}
                    </p>
                  </div>

                  {data.txHash ? (
                    <a
                      href={`https://amoy.polygonscan.com/tx/${data.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-[transform,border-color,color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:text-[#FF5400] active:scale-[0.97] motion-reduce:transition-none"
                    >
                      <span>View transaction on PolygonScan</span>
                      <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Your browser connects directly to Polygon Amoy via{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">
                  ethers.JsonRpcProvider
                </code>{" "}
                and queries{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">
                  CryptidRegistry.verifyHash(sha256)
                </code>{" "}
                without trusting our server.
              </p>
            )}
          </article>
        </div>
      </section>

      {/* Live RPC Log + Thermal Audit Receipt */}
      <section
        aria-label="RPC telemetry and downloadable verification receipt"
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
      >
        <div
          className={
            id && data ? "lg:col-span-7 space-y-4" : "lg:col-span-12 space-y-4"
          }
        >
          <TerminalLogCard
            title="cryptid-notary-rpc · polygon-amoy"
            lines={terminalLines}
            isRunning={isBusy}
            status={
              !id
                ? "IDLE · READY"
                : isBusy
                  ? "CHECKING POLYGON AMOY"
                  : pipelineStatus === "VERIFIED"
                    ? "MATCH CONFIRMED (0 PII)"
                    : pipelineStatus === "OFFLINE"
                      ? "OFFLINE · DEMO ACTIVE"
                      : pipelineStatus === "NOT_FOUND"
                        ? "RECORD NOT FOUND"
                        : "HASH MISMATCH DETECTED"
            }
            footerSlot={
              <span className="font-mono text-[10px] text-[#D6CFC7] tabular-nums">
                {resolvedRpcUrl}
              </span>
            }
          />
        </div>

        {id && data && expectedHex ? (
          <div className="flex justify-center lg:col-span-5">
            <ThermalReceipt
              title="CRYPTID NOTARY RECEIPT"
              subtitle="SECE Cybersecurity • Polygon Amoy"
              receiptId={`ID ${id.slice(0, 8).toUpperCase()}`}
              timestamp={formattedDate}
              badgeText={
                pipelineStatus === "VERIFIED"
                  ? "CRYPTOGRAPHICALLY VERIFIED"
                  : pipelineStatus === "LOADING"
                    ? "CHECKING NETWORK"
                    : pipelineStatus === "OFFLINE"
                      ? "NETWORK OFFLINE"
                      : "HASH MISMATCH"
              }
              highlightLabel="EXPECTED SHA-256 HASH"
              highlightValue={expectedHex}
              rows={receiptRows}
              copyValue={shareUrl}
              copyLabel="Copy verify link"
              downloadFileName={`cryptid-verify-${id.slice(0, 8)}.txt`}
              showActions
              showQr
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
