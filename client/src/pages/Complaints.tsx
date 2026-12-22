import {
  useRef,
  useState,
  type ChangeEvent,
  type ComponentType,
  type FormEvent,
} from "react";
import {
  Bug,
  ChevronDown,
  Download,
  GraduationCap,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  UploadCloud,
  X,
} from "lucide-react";
import {
  CopyButton,
  CryptidStrobeSpinner,
} from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  LockKeyholeIcon,
  ShieldCheckIcon,
} from "@/components/icons/huge";

interface LookupComplaintResponse {
  reportedDay: string;
  status: string;
  adminNotes?: string | null;
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

// Runs silently in the browser so reports stay spam-free without login or third-party CAPTCHAs.
const computeAntiSpamProof = async (
  seed: string,
  difficulty: number,
): Promise<string> => {
  let nonce = 0;
  const targetPrefix = "0".repeat(difficulty);
  const encoder = new TextEncoder();
  while (true) {
    const data = encoder.encode(seed + nonce.toString());
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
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
    title: "Grading or Points",
    desc: "Unfair marking, missing house points, or score mistakes",
    icon: GraduationCap,
    accentClass:
      "text-[var(--house-blue)] bg-[color-mix(in_srgb,var(--house-blue)_12%,transparent)]",
  },
  {
    id: "HARASSMENT",
    title: "Conduct or Harassment",
    desc: "Bullying, unfair treatment, or safety concerns on campus",
    icon: ShieldAlert,
    accentClass:
      "text-[var(--house-red)] bg-[color-mix(in_srgb,var(--house-red)_12%,transparent)]",
  },
  {
    id: "PLATFORM_BUG",
    title: "Platform Bug",
    desc: "Broken account syncs, wrong points, or page errors",
    icon: Bug,
    accentClass: "text-[#FF5400] bg-[#FF5400]/12",
  },
  {
    id: "OTHER",
    title: "Something Else",
    desc: "General feedback or private notes for faculty",
    icon: MessageSquare,
    accentClass:
      "text-[var(--house-purple)] bg-[color-mix(in_srgb,var(--house-purple)_12%,transparent)]",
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
  const [activeTab, setActiveTab] = useState<"submit" | "lookup">("submit");
  const [showAnonymityInfo, setShowAnonymityInfo] = useState(false);

  // Submit state
  const [category, setCategory] = useState("GRADING");
  const [content, setContent] = useState("");
  const [contentError, setContentError] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [trackingCode, setTrackingCode] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Lookup state
  const [lookupCode, setLookupCode] = useState("");
  const [lookupStatus, setLookupStatus] = useState<
    "idle" | "loading" | "found" | "not_found" | "error"
  >("idle");
  const [lookupResult, setLookupResult] =
    useState<LookupComplaintResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (content.trim().length < 10) {
      setContentError(
        "Please write at least 10 characters so faculty can understand what happened.",
      );
      contentTextareaRef.current?.focus();
      return;
    }

    setContentError("");
    setSubmitStatus("submitting");
    setHasSavedKey(false);
    setErrorMsg("");

    try {
      const challengeRes = await fetch("/api/complaints/challenge", {
        method: "GET",
        credentials: "omit",
      });
      const challengeData = await challengeRes.json().catch(() => ({}));
      if (!challengeRes.ok) {
        throw new Error(
          challengeData?.error ||
            "Could not send your report right now. Check your connection and try again.",
        );
      }
      const nonce = await computeAntiSpamProof(
        challengeData.seed,
        challengeData.difficulty,
      );

      const submitRes = await fetch("/api/complaints/submit", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seed: challengeData.seed,
          nonce,
          category,
          content,
          attachments,
        }),
      });
      const submitData = await submitRes.json().catch(() => ({}));
      if (!submitRes.ok) {
        throw new Error(
          submitData?.error ||
            "Could not send your report right now. Check your connection and try again.",
        );
      }

      setTrackingCode(submitData.trackingCode);
      setSubmitStatus("success");
    } catch (err: unknown) {
      setSubmitStatus("error");
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : "Could not send your report right now. Check your connection and try again.",
      );
    }
  };

  // Re-encodes images through a local canvas so location and camera metadata are removed automatically.
  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    const file = files?.[0];
    e.target.value = "";
    if (!file) return;

    if (attachments.length >= 5) {
      setAttachmentError("You can attach up to 5 screenshots per report.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      setAttachmentError("Please choose an image file (PNG, JPG, or WebP).");
      return;
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError("Each screenshot must be 10 MB or smaller.");
      return;
    }

    setAttachmentError("");
    setIsProcessingImg(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsProcessingImg(false);
      setAttachmentError(
        "Could not read that file. Try a standard PNG or JPG screenshot.",
      );
    };
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        setIsProcessingImg(false);
        setAttachmentError(
          "Could not decode that image. Try a standard PNG or JPG screenshot.",
        );
      };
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
  };

  const handleDownloadCode = () => {
    if (!trackingCode) return;
    const today = new Date().toISOString().slice(0, 10);
    const text = [
      "Cryptid Speak Up Tracking Code",
      `Code: ${trackingCode}`,
      `Date: ${today}`,
      "",
      "Keep this code safe. Use it on the Speak Up page to check for a faculty reply.",
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cryptid-tracking-${trackingCode}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setHasSavedKey(true);
  };

  const runLookup = async (rawCode: string) => {
    const cleaned = rawCode.replace(/[\s-]+/g, "").toUpperCase();
    if (!cleaned) return;

    setLookupStatus("loading");

    try {
      const res = await fetch(
        `/api/complaints/status/${encodeURIComponent(cleaned)}`,
        {
          method: "GET",
          credentials: "omit",
        },
      );
      if (res.status === 404) {
        setLookupResult(null);
        setLookupStatus("not_found");
        return;
      }
      if (!res.ok) {
        setLookupResult(null);
        setLookupStatus("error");
        return;
      }
      const data = await res.json();
      setLookupResult(data as LookupComplaintResponse);
      setLookupStatus("found");
    } catch {
      setLookupResult(null);
      setLookupStatus("error");
    }
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    await runLookup(lookupCode);
  };

  const handleResetForNewReport = () => {
    if (!hasSavedKey) return;
    setSubmitStatus("idle");
    setContent("");
    setContentError("");
    setAttachments([]);
    setAttachmentError("");
    setTrackingCode("");
    setHasSavedKey(false);
    setErrorMsg("");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-4 font-sans sm:px-6 md:py-8">
      {/* Compact Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B0A09] px-6 py-8 text-[#F4EFEA] sm:px-9 md:py-10">
        <img
          src="/assets/bg/hero-bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[72%_58%] opacity-52"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/96 via-[#0B0A09]/84 to-[#0B0A09]/52"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/36 to-[#0B0A09]/68"
        />

        <div className="relative z-10">
          <div className="space-y-3">
            <span className="inline-block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
              Speak Up &middot; Anonymous
            </span>

            <h1 className="font-display-condensed text-4xl font-bold leading-[0.98] tracking-[-0.026em] text-[#F4EFEA] sm:text-5xl">
              Speak up{" "}
              <span className="italic text-[#FF8C4B]">anonymously.</span>
            </h1>

            <p className="max-w-[54ch] font-sans text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
              Report grading issues, conduct concerns, or bugs without sharing
              your name, email, or roll number.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-5">
            <div
              role="tablist"
              aria-label="Switch between filing a report and checking a tracking code"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "submit"}
                onClick={() => setActiveTab("submit")}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  activeTab === "submit"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                Submit a report
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "lookup"}
                onClick={() => setActiveTab("lookup")}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-4 py-2 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 motion-reduce:transition-none ${
                  activeTab === "lookup"
                    ? "bg-[#F4EFEA] text-[#100F0E]"
                    : "border border-white/15 bg-white/[0.04] text-[#D6CFC7] hover-fine:hover:border-white/30 hover-fine:hover:text-[#F4EFEA]"
                }`}
              >
                Check tracking code
              </button>
            </div>

            <span className="font-mono text-[11px] text-[#D6CFC7]">
              No login required
            </span>
          </div>
        </div>
      </header>

      {/* Compact Above-the-Fold Anonymity Trust Strip + Collapsible Disclosure */}
      <div className="rounded-2xl border border-border bg-card px-4 py-2.5 shadow-[0_2px_10px_-6px_rgba(13,13,13,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <ShieldCheckIcon size={15} className="shrink-0 text-house-green" />
            <span>No login &middot; No IP logged &middot; Photo metadata stripped</span>
          </div>
          <button
            type="button"
            aria-expanded={showAnonymityInfo}
            aria-controls="anonymity-disclosure-panel"
            onClick={() => setShowAnonymityInfo((prev) => !prev)}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-3 font-mono text-[11px] font-semibold text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40"
          >
            <span>How anonymity works</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform duration-150 ${showAnonymityInfo ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        {showAnonymityInfo ? (
          <div
            id="anonymity-disclosure-panel"
            className="mt-3 grid grid-cols-1 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2"
          >
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-house-green">
                Never stored or sent
              </p>
              <ul className="space-y-1 text-muted-foreground">
                <li>&bull; Your Cryptid login session or cookies (<code className="font-mono text-[11px]">credentials: &quot;omit&quot;</code>)</li>
                <li>&bull; IP address, roll number, name, or college email</li>
                <li>&bull; Exact submission clock time (only the calendar day)</li>
                <li>&bull; Camera EXIF, GPS location, and file names on photos</li>
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground">
                Saved for faculty review
              </p>
              <ul className="space-y-1 text-muted-foreground">
                <li>&bull; The category you pick and the message you write</li>
                <li>&bull; Re-encoded screenshot JPEGs (metadata stripped locally)</li>
                <li>&bull; A random 8-character tracking code so you can read replies</li>
              </ul>
            </div>
          </div>
        ) : null}
      </div>

      <noscript>
        <div
          role="alert"
          className="rounded-2xl border border-border bg-card p-5 text-sm text-foreground"
        >
          <p className="font-bold">JavaScript is needed to submit online</p>
          <p className="mt-1 text-muted-foreground">
            Turn on JavaScript to send a report here, or leave a written note at
            the Cybersecurity department coordinator office.
          </p>
        </div>
      </noscript>

      {/* Main Card: Submit or Lookup */}
      {activeTab === "submit" ? (
        <section
          aria-label="Submit anonymous report"
          className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-[0_4px_20px_-8px_rgba(13,13,13,0.06)]"
        >
          {submitStatus === "success" ? (
            <div className="mx-auto max-w-lg space-y-6 py-2">
              <div className="flex flex-col items-center space-y-2 text-center">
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
                  Report sent <span className="italic">anonymously.</span>
                </h2>
                <p className="text-sm text-muted-foreground">
                  Save this tracking code now. Because your account is not linked
                  to this report, nobody can recover the code if you lose it.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#FF5400]/35 bg-[color-mix(in_srgb,#FF5400_6%,var(--background))] p-6 text-center">
                <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#FF5400]">
                  Your Tracking Code
                </p>
                <p className="select-all font-mono text-3xl font-extrabold tracking-[0.22em] text-foreground tabular-nums sm:text-4xl">
                  {trackingCode}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <CopyButton
                    value={trackingCode}
                    variant="ink"
                    size="md"
                    label="Copy code"
                    copiedLabel="Code copied"
                    onCopy={() => setHasSavedKey(true)}
                  />
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30 hover-fine:hover:bg-secondary/60"
                  >
                    <Download size={14} aria-hidden />
                    <span>Save .txt</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-border bg-secondary/50 p-4 sm:p-5">
                <label className="flex cursor-pointer items-start gap-3 select-none">
                  <input
                    type="checkbox"
                    checked={hasSavedKey}
                    onChange={(e) => setHasSavedKey(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#FF5400]"
                  />
                  <span className="text-sm font-medium leading-snug text-foreground">
                    I saved my tracking code
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      Check this box before starting a new report.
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
                    Check status →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-7">
              {/* 1. Category */}
              <fieldset className="space-y-3">
                <legend
                  id="complaint-category-legend"
                  className="text-sm font-bold text-foreground"
                >
                  1. What is this about?
                </legend>
                <div
                  role="radiogroup"
                  aria-labelledby="complaint-category-legend"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {CATEGORY_OPTIONS.map((opt) => {
                    const isSelected = category === opt.id;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setCategory(opt.id)}
                        className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left outline-none transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-[#FF5400]/45 motion-reduce:transition-none ${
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

              {/* 2. Details */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="complaint-content"
                    className="text-sm font-bold text-foreground"
                  >
                    2. What happened? <span className="text-[#FF5400]">*</span>
                  </label>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {content.length} chars (min 10)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Share dates, course names, or details that help faculty look
                  into it. Leave out your name and roll number.
                </p>
                <textarea
                  ref={contentTextareaRef}
                  id="complaint-content"
                  name="content"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(contentError) || undefined}
                  aria-describedby={contentError ? "complaint-content-error" : undefined}
                  value={content}
                  onChange={(e) => {
                    const next = e.target.value;
                    setContent(next);
                    if (contentError && next.trim().length >= 10) {
                      setContentError("");
                    }
                  }}
                  onBlur={() => {
                    if (content.trim().length > 0 && content.trim().length < 10) {
                      setContentError(
                        "Please write at least 10 characters so faculty can understand what happened.",
                      );
                    }
                  }}
                  rows={6}
                  placeholder="Write your message here..."
                  className="min-h-[150px] w-full resize-y rounded-2xl border border-border bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 aria-[invalid=true]:border-[var(--house-red)] motion-reduce:transition-none"
                />
                {contentError ? (
                  <p
                    id="complaint-content-error"
                    role="alert"
                    className="text-xs font-medium text-[var(--house-red)]"
                  >
                    {contentError}
                  </p>
                ) : null}
              </div>

              {/* 3. Screenshots */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="complaint-attachments"
                    className="text-sm font-bold text-foreground"
                  >
                    3. Screenshots{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional, location data removed automatically)
                    </span>
                  </label>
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
                        alt={`Screenshot attachment ${i + 1}`}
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
                        className="absolute top-1 right-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-[#0A0A0A]/80 text-white transition-colors duration-150 hover-fine:hover:bg-[var(--house-red)]"
                      >
                        <X size={14} strokeWidth={2.4} aria-hidden />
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

                  <input
                    id="complaint-attachments"
                    type="file"
                    accept="image/*"
                    aria-label="Upload screenshot attachment"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
                {attachmentError ? (
                  <p role="alert" className="text-xs font-medium text-[var(--house-red)]">
                    {attachmentError}
                  </p>
                ) : null}
              </div>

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
                  <LockKeyholeIcon
                    size={15}
                    className="shrink-0 text-[#FF5400]"
                  />
                  <span>Your identity is never attached to this report.</span>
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
                      <span>Sending…</span>
                    </>
                  ) : (
                    <span>Send anonymously</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        /* LOOKUP TAB */
        <section
          aria-label="Check tracking code status"
          className="space-y-6 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-[0_4px_20px_-8px_rgba(13,13,13,0.06)]"
        >
          <div className="space-y-1.5">
            <h2 className="font-display-condensed text-3xl font-bold tracking-tight text-foreground">
              Check your <span className="italic">tracking</span> code.
            </h2>
            <p className="text-sm text-muted-foreground">
              Enter your 8-character code to see the status and any reply from
              faculty.
            </p>
          </div>

          <form onSubmit={handleLookup} className="space-y-2">
            <label
              htmlFor="complaint-lookup-code"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Tracking code
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="complaint-lookup-code"
                name="trackingCode"
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                placeholder="Enter 8-character code (e.g. A7F92K1C)"
                className="h-12 flex-1 rounded-2xl border border-border bg-background px-4 font-mono text-base font-bold uppercase tracking-[0.18em] text-foreground tabular-nums outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
              />
              <button
                type="submit"
                disabled={lookupStatus === "loading" || !lookupCode.replace(/[\s-]+/g, "")}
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
                    <span>Check status</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {lookupStatus === "error" ? (
            <div
              role="alert"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--house-red) 35%, transparent)",
                backgroundColor:
                  "color-mix(in srgb, var(--house-red) 8%, var(--card))",
              }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5 text-sm"
            >
              <div className="flex items-start gap-3">
                <Alert02Icon
                  size={18}
                  className="mt-0.5 shrink-0 text-[var(--house-red)]"
                />
                <div>
                  <p className="font-semibold text-foreground">
                    Could not reach the status service right now.
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Your tracking code may still be valid. Check your connection and retry.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void runLookup(lookupCode)}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover-fine:hover:bg-secondary"
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : null}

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
                  No report found for &ldquo;{lookupCode.replace(/[\s-]+/g, "")}&rdquo;
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Double-check all 8 characters from your saved tracking code.
                </p>
              </div>
            </div>
          ) : null}

          {lookupStatus === "found" && lookupResult ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-background/75">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-secondary/45 px-5 py-4">
                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Date filed
                  </span>
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                    {lookupResult.reportedDay}
                  </span>
                </div>

                <div className="space-y-0.5 text-right">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Status
                  </span>
                  <span
                    style={getStatusBadgeStyle(lookupResult.status)}
                    className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-0.5 font-mono text-xs font-bold uppercase text-foreground"
                  >
                    {lookupResult.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Faculty Reply
                </p>
                <div className="min-h-[96px] whitespace-pre-wrap rounded-xl border border-border bg-card p-4 text-sm leading-relaxed text-foreground">
                  {lookupResult.adminNotes ? (
                    lookupResult.adminNotes
                  ) : (
                    <span className="italic text-muted-foreground">
                      Your report is waiting for faculty review. Check back
                      later with this code for updates.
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
