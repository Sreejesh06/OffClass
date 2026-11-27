import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ethers } from "ethers";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import {
  CopyButton,
  SpotlightBar,
  TerminalLogCard,
  ThermalReceipt,
  Two26ActionPill,
  Two26StickerPill,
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

const ABI = [
  "function achievementHashes(bytes32) external view returns (bytes32)",
];

const POLYGON_RPC_URL =
  import.meta.env.VITE_POLYGON_RPC_URL || "https://rpc-amoy.polygon.technology";
const ANCHOR_CONTRACT_ADDRESS =
  import.meta.env.VITE_ANCHOR_CONTRACT_ADDRESS ||
  "0x0000000000000000000000000000000000000000";

interface VerificationData {
  achievement: {
    title: string;
    category: string;
    student: string;
    date: string;
  };
  expectedHash: string;
  txHash: string | null;
}

export function Verify() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [draftSearch, setDraftSearch] = useState<{
    forId: string | undefined;
    value: string;
  }>({ forId: id, value: id || "" });
  const [chainResult, setChainResult] = useState<{
    forKey: string;
    status: "VERIFIED" | "FAILED";
    onChainHash: string | null;
  } | null>(null);

  const searchId =
    draftSearch.forId === id ? draftSearch.value : (id || "");

  const setSearchId = (nextValue: string) => {
    setDraftSearch({ forId: id, value: nextValue });
  };

  const { data, error, isLoading } = useQuery<VerificationData | null>({
    queryKey: ["verify", id],
    queryFn: async () => {
      if (!id) return null;
      const res = await fetch(`/api/integrations/verify/${id}`);
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Failed to fetch verification data");
      }
      return res.json() as Promise<VerificationData>;
    },
    enabled: !!id,
  });

  const activeKey =
    id && data?.expectedHash ? `${id}:${data.expectedHash}` : null;

  const onChainHash =
    activeKey && chainResult?.forKey === activeKey
      ? chainResult.onChainHash
      : null;

  const verifyStatus: NotaryPipelineStatus = !id
    ? "IDLE"
    : !activeKey
      ? isLoading
        ? "LOADING"
        : error
          ? "FAILED"
          : "IDLE"
      : chainResult?.forKey === activeKey
        ? chainResult.status
        : "LOADING";

  const verifyOnChain = useCallback(
    async (expectedHash: string, achievementId: string) => {
      const targetKey = `${achievementId}:${expectedHash}`;
      try {
        const provider = new ethers.JsonRpcProvider(POLYGON_RPC_URL);
        const contract = new ethers.Contract(
          ANCHOR_CONTRACT_ADDRESS,
          ABI,
          provider,
        );

        const idBytes = "0x" + achievementId.replace(/-/g, "").padEnd(64, "0");
        const fetchedHash: string = await contract.achievementHashes(idBytes);

        const isMatch =
          fetchedHash.toLowerCase() === ("0x" + expectedHash).toLowerCase();

        setChainResult({
          forKey: targetKey,
          status: isMatch ? "VERIFIED" : "FAILED",
          onChainHash: fetchedHash,
        });
      } catch (err) {
        console.error("Blockchain verification failed:", err);
        setChainResult({
          forKey: targetKey,
          status: "FAILED",
          onChainHash: null,
        });
      }
    },
    [],
  );

  useEffect(() => {
    if (data?.expectedHash && id) {
      void verifyOnChain(data.expectedHash, id);
    }
  }, [data, id, verifyOnChain]);

  const triggerVerifyNavigation = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed) {
      navigate(`/verify/${trimmed}`);
    }
  };

  const pipelineStatus: NotaryPipelineStatus = useMemo(() => {
    if (!id) return "IDLE";
    if (isLoading) return "LOADING";
    if (error) return "FAILED";
    return verifyStatus;
  }, [id, isLoading, error, verifyStatus]);

  const formattedDate = useMemo(() => {
    if (!data?.achievement.date) return "—";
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
          text: "cryptid notary verify <achievement-uuid> --network polygon-amoy",
        },
        {
          type: "info",
          text: `RPC endpoint ready: ${POLYGON_RPC_URL}`,
        },
        {
          type: "out",
          text: "Paste a credential UUID above to run independent off-chain + on-chain verification.",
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
        text: "Fetching faculty-approved record & canonical SHA-256 digest...",
      });
      return lines;
    }

    if (error) {
      lines.push({
        type: "err",
        text: `Lookup failed: ${error instanceof Error ? error.message : "Record not found"}`,
      });
      return lines;
    }

    if (data) {
      const idBytes = "0x" + id.replace(/-/g, "").padEnd(64, "0");
      lines.push(
        {
          type: "ok",
          text: `Located department record: "${data.achievement.title}" (${data.achievement.student})`,
        },
        {
          type: "out",
          text: `Expected SHA-256: 0x${data.expectedHash}`,
        },
        {
          type: "cmd",
          text: `eth_call contract=${ANCHOR_CONTRACT_ADDRESS.slice(0, 10)}…${ANCHOR_CONTRACT_ADDRESS.slice(-6)} achievementHashes(${idBytes.slice(0, 14)}…)`,
        },
      );

      if (verifyStatus === "LOADING") {
        lines.push({
          type: "info",
          text: `Querying Polygon Amoy JSON-RPC (${POLYGON_RPC_URL})...`,
        });
      } else if (verifyStatus === "VERIFIED") {
        lines.push(
          {
            type: "out",
            text: `On-chain bytes32:  ${onChainHash}`,
          },
          {
            type: "ok",
            text: "✓ Exact cryptographic match confirmed — Zero PII stored on-chain.",
          },
        );
      } else if (verifyStatus === "FAILED") {
        lines.push(
          {
            type: "out",
            text: `On-chain bytes32:  ${onChainHash || "0x" + "0".repeat(64)}`,
          },
          {
            type: "err",
            text: "✕ Digest mismatch or unanchored record on Polygon Amoy.",
          },
        );
      }
    }

    return lines;
  }, [id, isLoading, error, data, verifyStatus, onChainHash]);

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
          verifyStatus === "VERIFIED"
            ? "VERIFIED MATCH"
            : verifyStatus === "LOADING"
              ? "CHECKING RPC…"
              : "MISMATCH / UNANCHORED",
        tone:
          verifyStatus === "VERIFIED"
            ? "ok"
            : verifyStatus === "LOADING"
              ? "muted"
              : "accent",
      },
    ];
  }, [data, id, formattedDate, verifyStatus]);

  const shareUrl =
    typeof window !== "undefined" && id
      ? `${window.location.origin}/verify/${id}`
      : id || "";

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 md:py-10 font-sans space-y-8">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Two26StickerPill
            tone="blush"
            tilt="left"
            icon={<ShieldCheckIcon size={14} className="text-[#FF5400]" />}
          >
            Immutable Notary • Polygon Amoy
          </Two26StickerPill>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckIcon size={13} />
            Zero PII On-Chain
          </span>
        </div>

        <h1 className="font-display-condensed text-5xl font-extrabold tracking-tight text-foreground sm:text-6xl md:text-7xl">
          CREDENTIAL VERIFICATION
        </h1>
        <p className="max-w-[62ch] text-sm sm:text-base leading-relaxed text-muted-foreground text-pretty">
          External recruiters and partner institutions can independently confirm
          that a SECE Cybersecurity achievement was approved by faculty and has
          never been altered—directly against the Polygon Amoy smart contract.
        </p>
      </header>

      {/* UUID Search / Jump Bar */}
      <section
        aria-label="Verify achievement by UUID"
        className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,13,13,0.04)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SpotlightBar
            className="flex-1"
            value={searchId}
            onValueChange={setSearchId}
            onSubmit={triggerVerifyNavigation}
            placeholder="Enter Achievement UUID (e.g. 550e8400-e29b-41d4-a716-446655440000)"
            leadingIcon={<QrCodeScanIcon size={16} />}
            inputClassName="font-mono text-xs sm:text-sm tabular-nums"
            clearable
          />
          <Two26ActionPill
            variant="ink"
            size="md"
            disabled={!searchId.trim()}
            onClick={() => triggerVerifyNavigation(searchId)}
            className="w-full justify-between sm:w-auto"
          >
            Run verification
          </Two26ActionPill>
        </div>
      </section>

      {/* Interactive Isometric Notary Pipeline Schematic */}
      <section aria-label="Vault to Polygon Amoy notary architecture">
        <IsometricNotaryPipeline
          status={pipelineStatus}
          expectedHash={data?.expectedHash}
          onChainHash={onChainHash ?? undefined}
        />
      </section>

      {/* Error State */}
      {id && error ? (
        <section
          role="alert"
          className="flex items-start gap-3.5 rounded-3xl border border-rose-500/30 bg-rose-500/10 p-5 sm:p-6 text-rose-700 dark:text-rose-300"
        >
          <Alert02Icon size={22} className="mt-0.5 shrink-0 text-rose-500" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground">
              Department lookup failed
            </h2>
            <p className="text-sm leading-relaxed">
              {error instanceof Error
                ? error.message
                : "Unable to locate an approved credential with that UUID."}
            </p>
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              Queried ID: {id}
            </p>
          </div>
        </section>
      ) : null}

      {/* 3-Stage Plain-English Recruiter Checklist */}
      <section
        aria-label="Three-stage cryptographic verification checklist"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display-condensed text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            3-STAGE RECRUITER AUDIT CHECKLIST
          </h2>
          {id && data ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tabular-nums ${
                verifyStatus === "VERIFIED"
                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                  : verifyStatus === "LOADING"
                    ? "border-border bg-secondary text-muted-foreground"
                    : "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-400"
              }`}
            >
              {verifyStatus === "VERIFIED"
                ? "✓ All 3 Stages Verified"
                : verifyStatus === "LOADING"
                  ? "Querying Polygon Amoy…"
                  : "✕ Stage 3 Hash Mismatch"}
            </span>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">
              Awaiting credential UUID
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4">
          {/* Stage 1: Department Record Located */}
          <article className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border font-mono text-xs font-bold tabular-nums ${
                    data
                      ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {data ? <IdVerifiedIcon size={18} /> : "01"}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 01 • Off-Chain Source of Truth
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Department Record Located
                  </h3>
                </div>
              </div>

              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                  data
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : isLoading
                      ? "border-[#FF5400]/30 bg-[#FF5400]/10 text-[#FF5400]"
                      : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                {data ? "Located" : isLoading ? "Querying…" : "Standby"}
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
                Retrieves the faculty-approved achievement metadata from the
                campus PostgreSQL vault while keeping roll numbers and raw files
                off-chain.
              </p>
            )}
          </article>

          {/* Stage 2: Deterministic SHA-256 Digest Computed */}
          <article className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border font-mono text-xs font-bold tabular-nums ${
                    data?.expectedHash
                      ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {data?.expectedHash ? <FileCheckIcon size={18} /> : "02"}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 02 • Tamper-Evident Fingerprint
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Deterministic SHA-256 Digest Computed
                  </h3>
                </div>
              </div>

              {data?.expectedHash ? (
                <CopyButton
                  size="sm"
                  variant="default"
                  value={`0x${data.expectedHash}`}
                  label="Copy digest"
                  copiedLabel="Digest copied"
                />
              ) : null}
            </div>

            {data?.expectedHash ? (
              <div className="mt-4 space-y-2.5">
                <div className="rounded-2xl border border-border bg-background/80 px-4 py-3 font-mono text-xs sm:text-sm font-medium break-all text-foreground tabular-nums select-all">
                  0x{data.expectedHash}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Changing even one character in the database alters this
                  64-character hash.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Computes a canonical 256-bit digest of the record. Changing even
                one character in the database alters this 64-character hash.
              </p>
            )}
          </article>

          {/* Stage 3: Polygon Amoy Smart Contract Match */}
          <article
            className={`rounded-3xl border p-5 sm:p-6 ${
              id && data && verifyStatus === "VERIFIED"
                ? "border-emerald-500/35 bg-[color-mix(in_srgb,#10b981_6%,var(--card))]"
                : id && data && verifyStatus === "FAILED"
                  ? "border-rose-500/35 bg-[color-mix(in_srgb,#f43f5e_6%,var(--card))]"
                  : "border-border bg-card"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex size-9 shrink-0 items-center justify-center rounded-2xl border font-mono text-xs font-bold tabular-nums ${
                    id && data && verifyStatus === "VERIFIED"
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : id && data && verifyStatus === "FAILED"
                        ? "border-rose-500/35 bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {id && data && verifyStatus === "VERIFIED" ? (
                    <ShieldCheckIcon size={18} />
                  ) : id && data && verifyStatus === "FAILED" ? (
                    <Alert02Icon size={18} />
                  ) : (
                    "03"
                  )}
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Stage 03 • Direct Browser RPC Call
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
                    disabled={verifyStatus === "LOADING"}
                    onClick={() => {
                      setChainResult(null);
                      void verifyOnChain(data.expectedHash, id);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold text-foreground transition-[transform,border-color,background-color,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                  >
                    <RefreshCw
                      size={12}
                      className={verifyStatus === "LOADING" ? "animate-spin" : ""}
                      aria-hidden
                    />
                    Re-query RPC
                  </button>
                ) : null}
              </div>
            </div>

            {id && data ? (
              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      On-chain `achievementHashes(bytes32)` return value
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
                    {verifyStatus === "LOADING"
                      ? "Querying Polygon Amoy JSON-RPC node…"
                      : onChainHash || "0x" + "0".repeat(64)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="space-y-0.5">
                    {verifyStatus === "VERIFIED" ? (
                      <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        Cryptographically Verified — Database digest matches
                        immutable Polygon Amoy contract state.
                      </p>
                    ) : verifyStatus === "FAILED" ? (
                      <p className="text-sm font-bold text-rose-700 dark:text-rose-400">
                        Verification Failed — On-chain digest does not match the
                        expected SHA-256 record hash.
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-muted-foreground">
                        Verifying cryptographic anchor against Polygon Amoy…
                      </p>
                    )}
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      Contract: {ANCHOR_CONTRACT_ADDRESS}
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
                and compares the anchored{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">
                  bytes32
                </code>{" "}
                hash without trusting our server.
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
            title="cryptid-notary-rpc — polygon-amoy"
            lines={terminalLines}
            isRunning={Boolean(id && (isLoading || verifyStatus === "LOADING"))}
            status={
              !id
                ? "IDLE • READY"
                : isLoading || verifyStatus === "LOADING"
                  ? "QUERYING POLYGON AMOY RPC"
                  : verifyStatus === "VERIFIED"
                    ? "MATCH CONFIRMED (0 PII)"
                    : "VERIFICATION HALTED"
            }
            footerSlot={
              <span className="font-mono text-[10px] text-[#A39B94] tabular-nums">
                {POLYGON_RPC_URL}
              </span>
            }
          />
        </div>

        {id && data ? (
          <div className="flex justify-center lg:col-span-5">
            <ThermalReceipt
              title="CRYPTID NOTARY RECEIPT"
              subtitle="SECE Cybersecurity • Polygon Amoy"
              receiptId={`UUID ${id.slice(0, 8).toUpperCase()}`}
              timestamp={formattedDate}
              badgeText={
                verifyStatus === "VERIFIED"
                  ? "CRYPTOGRAPHICALLY VERIFIED"
                  : verifyStatus === "LOADING"
                    ? "VERIFYING RPC"
                    : "HASH MISMATCH"
              }
              highlightLabel="EXPECTED SHA-256 DIGEST"
              highlightValue={`0x${data.expectedHash}`}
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
