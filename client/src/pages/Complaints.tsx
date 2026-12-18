import {
  useRef,
  useState,
  type ChangeEvent,
  type ComponentType,
  type FormEvent,
} from "react";
import {
  Bug,
  GraduationCap,
  MessageSquare,
  Search,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import {
  CopyButton,
  CryptidStrobeSpinner,
  TerminalLogCard,
  ThermalReceipt,
  type TerminalLogLine,
} from "@/components/opensourceui";
import { IsometricAirgapDiode } from "@/components/isometric";
import {
  Alert02Icon,
  CheckIcon,
  LockKeyholeIcon,
  SecurityLockIcon,
  ShieldCheckIcon,
} from "@/components/icons/huge";

interface LookupComplaintResponse {
  reportedDay: string;
  status: string;
  adminNotes?: string | null;
}

interface ApiErrorShape {
  response?: {
    data?: {
      error?: string;
    };
  };
}

const computePoW = async (seed: string, difficulty: number): Promise<string> => {
  let nonce = 0;
  const targetPrefix = "0".repeat(difficulty);
  const encoder = new TextEncoder();
  while (true) {
    const input = seed + nonce.toString();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (hashHex.startsWith(targetPrefix)) {
      return nonce.toString();
    }
    if (nonce % 500 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
    nonce++;
  }
};

const STRIPPED_ITEMS = [
  "IP Address",
  "Session / JWT",
  "Student ID",
  "Exact Timestamp",
] as const;

const SENT_ITEMS = [
  "Category",
  "Coarsened Day",
  "Report Text",
  "Local Browser SHA-256 PoW",
] as const;

interface CategoryOption {
  id: string;
  title: string;
  desc: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  accentClass: string;
}

const CATEGORY_OPTIONS: readonly CategoryOption[] = [
  {
    id: "GRADING",
    title: "Grading or Points Dispute",
    desc: "Unfair marking, missing house points, or rubric discrepancies",
    icon: GraduationCap,
    accentClass:
      "text-[var(--house-blue)] bg-[color-mix(in_srgb,var(--house-blue)_12%,transparent)]",
  },
  {
    id: "HARASSMENT",
    title: "Harassment or Conduct",
    desc: "Bullying, intimidation, or code-of-conduct violations",
    icon: ShieldAlert,
    accentClass:
      "text-[var(--house-red)] bg-[color-mix(in_srgb,var(--house-red)_12%,transparent)]",
  },
  {
    id: "PLATFORM_BUG",
    title: "Platform or Sync Bug",
    desc: "Broken account syncs, incorrect balances, or UI issues",
    icon: Bug,
    accentClass: "text-[#FF5400] bg-[#FF5400]/12",
  },
  {
    id: "OTHER",
    title: "Other Department Concern",
    desc: "General feedback or confidential escalation for faculty",
    icon: MessageSquare,
    accentClass:
      "text-[var(--house-purple)] bg-[color-mix(in_srgb,var(--house-purple)_12%,transparent)]",
  },
];

const POW_TERMINAL_LINES: readonly TerminalLogLine[] = [
  {
    type: "cmd",
    text: "webcrypto.subtle.digest('SHA-256', challengeSeed + nonce)",
  },
  {
    type: "info",
    text: "Computing local anti-spam Proof-of-Work nonce inside your browser…",
  },
  {
    type: "ok",
    text: "Zero third-party CAPTCHAs, cookies, session tokens, or IP logs attached.",
  },
];

function getStatusBadgeStyle(status: string): {
  borderColor?: string;
  backgroundColor?: string;
  color?: string;
} {
  const normalized = status.toUpperCase();
  if (normalized.includes("RESOLVED")) {
    return {
      borderColor: "color-mix(in srgb, var(--house-green) 35%, transparent)",
      backgroundColor: "color-mix(in srgb, var(--house-green) 12%, transparent)",
      color: "var(--house-green)",
    };
  }
  if (normalized.includes("REJECT")) {
    return {
      borderColor: "color-mix(in srgb, var(--house-red) 35%, transparent)",
      backgroundColor: "color-mix(in srgb, var(--house-red) 12%, transparent)",
      color: "var(--house-red)",
    };
  }
  if (normalized.includes("PROGRESS")) {
    return {
      borderColor: "rgba(255, 84, 0, 0.35)",
      backgroundColor: "rgba(255, 84, 0, 0.12)",
      color: "#FF5400",
    };
  }
  return {};
}

export function Complaints() {
  // Read-only browser session inspection strictly for the Airgap Diode transparency indicator.
  // User / token / credentials are NEVER transmitted in any /complaints request.
  const { user } = useAuth();
  const isLoggedIn = Boolean(user);

  const [activeTab, setActiveTab] = useState<"submit" | "lookup">("submit");

  // Submit State
  const [category, setCategory] = useState("GRADING");
  const [content, setContent] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [trackingCode, setTrackingCode] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Lookup State
  const [lookupCode, setLookupCode] = useState("");
  const [lookupStatus, setLookupStatus] = useState<
    "idle" | "loading" | "found" | "not_found"
  >("idle");
  const [lookupResult, setLookupResult] =
    useState<LookupComplaintResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (content.trim().length < 10) {
      setErrorMsg("Please provide more detail (at least 10 characters).");
      return;
    }

    setSubmitStatus("submitting");
    setHasSavedKey(false);
    setErrorMsg("");

    try {
      const { data: challengeData } = await api.get("/complaints/challenge", {
        withCredentials: false,
      });
      const nonce = await computePoW(
        challengeData.seed,
        challengeData.difficulty,
      );

      const { data: submitData } = await api.post(
        "/complaints/submit",
        {
          seed: challengeData.seed,
          nonce,
          category,
          content,
          attachments,
        },
        { withCredentials: false },
      );

      setTrackingCode(submitData.trackingCode);
      setSubmitStatus("success");
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setSubmitStatus("error");
      setErrorMsg(
        apiErr?.response?.data?.error ||
          "Failed to submit complaint. Please try again.",
      );
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (attachments.length >= 5) {
      setErrorMsg("You can only upload up to 5 attachments.");
      return;
    }

    setIsProcessingImg(true);
    const file = files[0]!;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_DIM = 800;
        let w = img.width;
        let h = img.height;

        if (w > h && w > MAX_DIM) {
          h *= MAX_DIM / w;
          w = MAX_DIM;
        } else if (h > MAX_DIM) {
          w *= MAX_DIM / h;
          h = MAX_DIM;
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const base64 = canvas.toDataURL("image/jpeg", 0.8);
          setAttachments((prev) => [...prev, base64]);
        }
        setIsProcessingImg(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!cleaned) return;

    setLookupStatus("loading");

    try {
      const { data } = await api.get(`/complaints/status/${cleaned}`, {
        withCredentials: false,
      });
      setLookupResult(data as LookupComplaintResponse);
      setLookupStatus("found");
    } catch {
      setLookupResult(null);
      setLookupStatus("not_found");
    }
  };

  const handleResetForNewReport = () => {
    if (!hasSavedKey) return;
    setSubmitStatus("idle");
    setContent("");
    setAttachments([]);
    setTrackingCode("");
    setHasSavedKey(false);
    setErrorMsg("");
  };

  const coarsenedToday = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Dark Obsidian Architectural Grievance Header */}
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

        <div className="relative z-10">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Zero-Knowledge Grievance Channel &middot; Client-Side PoW
              </span>
              {isLoggedIn ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6DB898]/35 bg-[#6DB898]/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#6DB898]">
                  <CheckIcon size={12} />
                  Session stripped from outbound request
                </span>
              ) : null}
            </div>

            <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl md:text-6xl">
              Speak up{" "}
              <span className="italic text-[#F4EFEA]/85">anonymously.</span>
            </h1>

            <p className="max-w-[60ch] font-sans text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
              Raise grading disputes, house fairness issues, conduct concerns,
              or platform bugs. Built to be unlinked from your identity at the
              network and database layers&mdash;not merely hidden in the UI.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-white/12 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Switch between filing a report and checking a tracking key"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "submit"}
                onClick={() => setActiveTab("submit")}
                className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  activeTab === "submit"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                Submit anonymous report
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "lookup"}
                onClick={() => setActiveTab("lookup")}
                className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  activeTab === "lookup"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                Check tracking key
              </button>
            </div>

            <span className="font-mono text-[11px] text-[#D6CFC7]">
              No login required &middot; Unrecoverable 8-char key
            </span>
          </div>
        </div>
      </header>

      <noscript>
        <div
          role="alert"
          style={{
            borderColor: "color-mix(in srgb, var(--house-red) 35%, transparent)",
            backgroundColor:
              "color-mix(in srgb, var(--house-red) 10%, var(--card))",
          }}
          className="rounded-2xl border p-5 text-sm text-foreground"
        >
          <p className="font-bold">JavaScript is required for local Proof-of-Work</p>
          <p className="mt-1 text-muted-foreground">
            Cryptid computes a local SHA-256 anti-spam challenge in your browser
            instead of third-party tracking CAPTCHAs. If JavaScript is disabled,
            you may drop a written note with the SECE Cybersecurity Department
            faculty coordinator office directly.
          </p>
        </div>
      </noscript>

      {/* Interactive Isometric Airgap Diode + Zero-Trace Specification Strip */}
      <section aria-label="Technical proof of anonymity" className="space-y-4">
        <IsometricAirgapDiode
          state={
            submitStatus === "submitting"
              ? "hashing"
              : submitStatus === "success"
                ? "submitted"
                : "idle"
          }
          selectedCategory={category}
          contentLength={content.length}
          attachmentCount={attachments.length}
          isLoggedIn={isLoggedIn}
          powStatusText={
            submitStatus === "submitting"
              ? "HASHING_SHA256_NONCE…"
              : submitStatus === "success"
                ? "VERIFIED_LOCAL_POW"
                : "READY_IN_BROWSER"
          }
        />

        <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold tracking-wider text-[var(--house-red)] uppercase">
                Stripped / Never Stored
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Dropped at Airgap
              </span>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {STRIPPED_ITEMS.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2.5 py-1 font-mono text-xs font-medium text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="text-[var(--house-red)]"
                  >
                    &times;
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold tracking-wider text-[var(--house-green)] uppercase">
                Sent to Faculty Queue
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Zero PII Payload
              </span>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SENT_ITEMS.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2.5 py-1 font-mono text-xs font-medium text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="text-[var(--house-green)]"
                  >
                    &#10003;
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Main Panel: Submit vs Lookup */}
      {activeTab === "submit" ? (
        <section
          aria-label="Submit anonymous report"
          className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-[0_4px_20px_-8px_rgba(13,13,13,0.06)]"
        >
          {submitStatus === "success" ? (
            <div className="mx-auto max-w-2xl space-y-6 py-2">
              <div className="flex flex-col items-center text-center space-y-2">
                <span
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--house-green) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--house-green) 12%, transparent)",
                    color: "var(--house-green)",
                  }}
                  className="inline-flex size-12 items-center justify-center rounded-full border"
                >
                  <ShieldCheckIcon size={24} />
                </span>
                <h2 className="font-display-condensed text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Report <span className="italic">filed</span> &mdash; zero
                  identity stored.
                </h2>
                <p className="max-w-lg text-sm text-muted-foreground">
                  Because Cryptid stores zero account or session metadata with
                  this report,{" "}
                  <strong className="font-semibold text-foreground">
                    neither faculty nor admins can recover your tracking key
                  </strong>{" "}
                  once you leave this screen.
                </p>
              </div>

              {/* Large High-Contrast Tracking Key Banner */}
              <div className="rounded-2xl border border-[#FF5400]/40 bg-[color-mix(in_srgb,#FF5400_6%,var(--background))] p-5 text-center space-y-3">
                <p className="font-mono text-[11px] font-bold tracking-widest text-[#FF5400] uppercase">
                  Unrecoverable 8-Character Tracking Key
                </p>
                <p className="font-mono text-3xl sm:text-4xl font-extrabold tracking-[0.22em] text-foreground tabular-nums select-all">
                  {trackingCode}
                </p>
                <div className="flex justify-center">
                  <CopyButton
                    value={trackingCode}
                    variant="ink"
                    size="md"
                    label="Copy tracking key"
                    copiedLabel="Tracking key copied"
                  />
                </div>
              </div>

              {/* Perforated Thermal Receipt with Copy + .txt Download */}
              <div className="flex justify-center">
                <ThermalReceipt
                  title="SPEAK UP RECEIPT"
                  subtitle="Cryptid • SECE Cybersecurity Department"
                  badgeText="ZERO-TRACE FILED"
                  timestamp={coarsenedToday}
                  highlightLabel="8-CHAR TRACKING KEY"
                  highlightValue={trackingCode}
                  rows={[
                    { label: "Category", value: category, tone: "default" },
                    {
                      label: "Coarsened Day",
                      value: coarsenedToday,
                      tone: "muted",
                    },
                    {
                      label: "Attachments",
                      value: `${attachments.length} file(s)`,
                      tone: "muted",
                    },
                    {
                      label: "Identity Linked",
                      value: "NONE (0 PII)",
                      tone: "ok",
                    },
                  ]}
                  copyValue={trackingCode}
                  copyLabel="Copy key"
                  downloadFileName={`cryptid-tracking-${trackingCode}.txt`}
                  showActions
                />
              </div>

              {/* Explicit Confirmation Gate before allowing reset */}
              <div className="space-y-4 rounded-2xl border border-border bg-secondary/50 p-4 sm:p-5">
                <label className="flex cursor-pointer items-start gap-3 select-none">
                  <input
                    type="checkbox"
                    checked={hasSavedKey}
                    onChange={(e) => setHasSavedKey(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#FF5400]"
                  />
                  <span className="text-sm font-medium text-foreground leading-snug">
                    I have copied or downloaded my tracking key{" "}
                    <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                      Required before clearing this receipt to submit another
                      report or check status.
                    </span>
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!hasSavedKey}
                    onClick={handleResetForNewReport}
                    className="inline-flex cursor-pointer items-center justify-center rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                  >
                    Submit another report
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLookupCode(trackingCode);
                      setActiveTab("lookup");
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.97] motion-reduce:transition-none"
                  >
                    Verify key in status lookup →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-7">
              {/* Category Selection */}
              <fieldset className="space-y-3">
                <legend className="text-sm font-bold text-foreground">
                  1. Route to the right faculty reviewer
                </legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const isSelected = category === opt.id;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategory(opt.id)}
                        className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.99] motion-reduce:transition-none ${
                          isSelected
                            ? "border-[#FF5400] bg-[#FF5400]/[0.06]"
                            : "border-border bg-background/60 hover-fine:hover:border-foreground/25 hover-fine:hover:bg-secondary/50"
                        }`}
                      >
                        <span
                          className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${opt.accentClass}`}
                        >
                          <Icon size={20} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                              {opt.title}
                            </span>
                            {isSelected ? (
                              <CheckIcon
                                size={15}
                                className="shrink-0 text-[#FF5400]"
                              />
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                            {opt.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Report Details */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="complaint-content"
                    className="text-sm font-bold text-foreground"
                  >
                    2. Describe what happened
                  </label>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {content.length} chars (min 10)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Include specific dates, course/event context, or house details
                  so faculty can act—avoid typing your own name or roll number
                  if you want to stay anonymous.
                </p>
                <textarea
                  id="complaint-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={6}
                  placeholder="Write your report clearly here..."
                  className="w-full resize-y min-h-[150px] rounded-2xl border border-border bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
                />
              </div>

              {/* Optional Canvas-Compressed Evidence Attachments */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">
                    3. Evidence screenshots{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional, re-encoded locally via canvas — strips EXIF)
                    </span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                    {attachments.length}/5
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  {attachments.map((img, i) => (
                    <div
                      key={i}
                      className="group relative size-20 overflow-hidden rounded-2xl border border-border bg-background"
                    >
                      <img
                        src={img}
                        alt={`Evidence attachment ${i + 1}`}
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Remove attachment ${i + 1}`}
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((_, idx) => idx !== i),
                          )
                        }
                        className="absolute top-1 right-1 inline-flex size-6 cursor-pointer items-center justify-center rounded-full bg-[#0A0A0A]/80 text-white transition-colors duration-150 hover-fine:hover:bg-[var(--house-red)]"
                      >
                        <X size={13} strokeWidth={2.4} aria-hidden />
                      </button>
                    </div>
                  ))}

                  {attachments.length < 5 ? (
                    <button
                      type="button"
                      disabled={isProcessingImg}
                      aria-busy={isProcessingImg || undefined}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border bg-background/60 text-muted-foreground transition-[transform,border-color,color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400] hover-fine:hover:bg-[#FF5400]/[0.05] hover-fine:hover:text-[#FF5400] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    >
                      {isProcessingImg ? (
                        <CryptidStrobeSpinner
                          size={18}
                          className="text-[#FF5400]"
                          aria-hidden
                        />
                      ) : (
                        <UploadCloud className="size-5" aria-hidden />
                      )}
                      <span className="font-mono text-[10px] font-bold uppercase">
                        Add
                      </span>
                    </button>
                  ) : null}

                  {attachments.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setAttachments([])}
                      className="inline-flex h-20 cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-secondary/50 px-3 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover-fine:hover:text-foreground"
                    >
                      <Trash2 size={14} aria-hidden />
                      Clear all
                    </button>
                  ) : null}

                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Live Local SHA-256 Proof-of-Work Terminal during submission */}
              {submitStatus === "submitting" ? (
                <TerminalLogCard
                  title="cryptid-airgap-pow — webcrypto"
                  lines={POW_TERMINAL_LINES}
                  isRunning
                  status="COMPUTING LOCAL SHA-256 NONCE"
                />
              ) : null}

              {/* Error Alert */}
              {errorMsg ? (
                <div
                  role="alert"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--house-red) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--house-red) 10%, var(--card))",
                    color: "var(--house-red)",
                  }}
                  className="flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm"
                >
                  <Alert02Icon size={18} className="mt-0.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <LockKeyholeIcon size={15} className="shrink-0 text-[#FF5400]" />
                  <span>
                    Protected by client-side WebCrypto Proof-of-Work (zero tracking
                    CAPTCHAs).
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitStatus === "submitting"}
                  aria-busy={submitStatus === "submitting" || undefined}
                  className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-full bg-[#0A0A0A] px-6 py-3 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  {submitStatus === "submitting" ? (
                    <>
                      <CryptidStrobeSpinner size={15} aria-hidden />
                      <span>Hashing local PoW &amp; filing…</span>
                    </>
                  ) : (
                    <>
                      <SecurityLockIcon size={16} className="text-[#FF5400]" />
                      <span>Submit anonymous report</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        /* LOOKUP TAB */
        <section
          aria-label="Check tracking key status"
          className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-[0_4px_20px_-8px_rgba(13,13,13,0.06)] space-y-6"
        >
          <div className="space-y-1.5">
            <h2 className="font-display-condensed text-3xl font-bold tracking-tight text-foreground">
              Check your <span className="italic">tracking</span> key.
            </h2>
            <p className="text-sm text-muted-foreground">
              Enter your 8-character tracking key to view faculty resolution
              status and notes without signing in.
            </p>
          </div>

          <form
            onSubmit={handleLookup}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
              placeholder="Enter 8-character tracking key (e.g. A7F92K1C)"
              aria-label="8-character tracking key"
              className="h-12 flex-1 rounded-2xl border border-border bg-background px-4 font-mono text-base font-bold tracking-[0.18em] text-foreground uppercase tabular-nums outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground placeholder:normal-case focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
            />
            <button
              type="submit"
              disabled={lookupStatus === "loading" || !lookupCode.trim()}
              aria-busy={lookupStatus === "loading" || undefined}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
            >
              {lookupStatus === "loading" ? (
                <>
                  <CryptidStrobeSpinner size={15} aria-hidden />
                  <span>Checking…</span>
                </>
              ) : (
                <>
                  <Search size={15} strokeWidth={2.2} aria-hidden />
                  <span>Check key</span>
                </>
              )}
            </button>
          </form>

          {lookupStatus === "not_found" ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/60 p-5 text-sm text-muted-foreground"
            >
              <Alert02Icon
                size={18}
                className="mt-0.5 shrink-0 text-[#FF5400]"
              />
              <div>
                <p className="font-semibold text-foreground">
                  No report found for tracking key &ldquo;{lookupCode.trim()}&rdquo;
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Double-check all 8 characters from your saved{" "}
                  <code className="rounded bg-background px-1.5 py-0.5 font-mono">
                    .txt
                  </code>{" "}
                  receipt.
                </p>
              </div>
            </div>
          ) : null}

          {lookupStatus === "found" && lookupResult ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-background/75">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-secondary/45 px-5 py-4">
                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Coarsened Filing Day
                  </span>
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                    {lookupResult.reportedDay}
                  </span>
                </div>

                <div className="space-y-0.5 text-right">
                  <span className="block font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Resolution Status
                  </span>
                  <span
                    style={getStatusBadgeStyle(lookupResult.status)}
                    className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-0.5 font-mono text-xs font-bold text-foreground uppercase"
                  >
                    {lookupResult.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-2.5">
                <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  Faculty Reviewer Notes
                </p>
                <div className="min-h-[96px] rounded-xl border border-border bg-card p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                  {lookupResult.adminNotes ? (
                    lookupResult.adminNotes
                  ) : (
                    <span className="text-muted-foreground italic">
                      Your report is in the faculty review queue. Check back
                      using this tracking key for updates.
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
