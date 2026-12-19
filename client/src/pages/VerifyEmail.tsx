import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import {
  DEFAULT_EMAIL_COOLDOWN_SECONDS,
  formatCooldown,
  getSeceEmailError,
  hasTypedEmailDomain,
  normalizeSeceEmail,
  parseEmailActionError,
} from "../lib/seceEmail";
import { CryptidLogo } from "@/components/CryptidLogo";
import { AestheticBackground } from "@/components/AestheticBackground";
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
  Two26ActionPill,
} from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  IdVerifiedIcon,
} from "@/components/icons/huge";

interface ApiErrorShape {
  response?: {
    data?: {
      error?: string;
    };
  };
}

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">(() =>
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState(() =>
    token
      ? "Verifying your @sece.ac.in email…"
      : "This verification link is incomplete. Request a new link below.",
  );

  const [resendEmail, setResendEmail] = useState("");
  const [resendTouched, setResendTouched] = useState(false);
  const [resendEmailError, setResendEmailError] = useState<string | null>(null);
  const [resendState, setResendState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [resendMsg, setResendMsg] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    const verify = async () => {
      try {
        await api.post("/auth/verify-email", { token });
        if (!cancelled) {
          setStatus("success");
          setMessage("Your email is verified. You can sign in now.");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const apiErr = err as ApiErrorShape;
          setStatus("error");
          setMessage(
            apiErr.response?.data?.error ||
              "Could not verify your email. Request a new link below.",
          );
        }
      }
    };
    void verify();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (e?: FormEvent) => {
    e?.preventDefault();
    if (resendState === "sending" || resendCooldown > 0) {
      return;
    }

    const validationError = getSeceEmailError(resendEmail);
    if (validationError) {
      setResendTouched(true);
      setResendEmailError(validationError);
      setResendState("idle");
      setResendMsg("");
      document.getElementById("verify-resend-email")?.focus();
      return;
    }

    const cleaned = normalizeSeceEmail(resendEmail);
    setResendEmailError(null);
    setResendState("sending");
    setResendMsg("");
    try {
      const res = await api.post("/auth/resend-verification", {
        email: cleaned,
      });
      setResendState("sent");
      setResendCooldown(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      setResendMsg(
        res.data?.message ||
          "New verification link sent to your @sece.ac.in inbox.",
      );
    } catch (err: unknown) {
      const parsed = parseEmailActionError(
        err,
        "Could not send a new link. Check your connection and try again.",
        "verification",
      );
      setResendState("error");
      setResendMsg(parsed.message);
      if (parsed.retryAfterSeconds) {
        setResendCooldown(parsed.retryAfterSeconds);
      } else if (parsed.isRateLimited && !parsed.isDailyLimit) {
        setResendCooldown(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      }
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B0A09] font-sans text-[#F4EFEA]">
      <AestheticBackground variant="hero" />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Auth Top Bar */}
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 sm:px-6 pt-6 pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#141312]/80 px-4 py-2 text-xs font-semibold text-[#F4EFEA] backdrop-blur-md transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-white/35 hover-fine:hover:bg-[#1C1A19]/90 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/60"
          >
            <ArrowLeft size={14} strokeWidth={2.2} aria-hidden />
            <span>Back to Cryptid</span>
          </Link>

          <Link
            to="/"
            aria-label="Cryptid Home"
            className="dark inline-flex items-center rounded-full border border-white/15 bg-[#141312]/80 px-3.5 py-1.5 backdrop-blur-md transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-[1px] hover-fine:hover:border-white/35 active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/60"
          >
            <CryptidLogo size="sm" multicolor />
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 sm:px-6 py-8">
          <div className="w-full rounded-3xl border border-white/12 bg-card p-7 sm:p-9 text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div
                  style={
                    status === "success"
                      ? {
                          borderColor:
                            "color-mix(in srgb, var(--house-green) 35%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, var(--house-green) 12%, transparent)",
                          color: "var(--house-green)",
                        }
                      : status === "error"
                        ? {
                            borderColor:
                              "color-mix(in srgb, var(--house-red) 35%, transparent)",
                            backgroundColor:
                              "color-mix(in srgb, var(--house-red) 12%, transparent)",
                            color: "var(--house-red)",
                          }
                        : undefined
                  }
                  className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]"
                >
                  {status === "loading" ? (
                    <CryptidStrobeSpinner size={18} aria-hidden />
                  ) : status === "error" ? (
                    <Alert02Icon size={22} />
                  ) : (
                    <IdVerifiedIcon size={22} />
                  )}
                </div>
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Email Verification
                </span>
              </div>

              <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                Email <span className="italic text-[#FF5400]">verification</span>.
              </h1>
              <p className="text-sm text-muted-foreground">
                {status === "loading" &&
                  "Verifying your @sece.ac.in email…"}
                {status === "success" &&
                  "Your email is verified. You can sign in now."}
                {status === "error" &&
                  "This verification link is invalid or expired."}
              </p>
            </div>

            {status === "loading" ? (
              <div className="flex justify-center rounded-xl border border-border bg-secondary/45 py-6">
                <CryptidCipherLoader
                  size="sm"
                  label="Email Verification"
                  phrases={[
                    "Verifying email…",
                    "Checking your link…",
                  ]}
                />
              </div>
            ) : (
              <div
                role="status"
                aria-live="polite"
                style={
                  status === "success"
                    ? {
                        borderColor:
                          "color-mix(in srgb, var(--house-green) 35%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--house-green) 10%, var(--card))",
                      }
                    : {
                        borderColor:
                          "color-mix(in srgb, var(--house-red) 35%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--house-red) 10%, var(--card))",
                        color: "var(--house-red)",
                      }
                }
                className="flex items-start gap-3 rounded-xl border p-4 text-sm font-medium text-foreground"
              >
                {status === "success" ? (
                  <CheckIcon
                    size={18}
                    className="mt-0.5 shrink-0 text-[var(--house-green)]"
                  />
                ) : (
                  <Alert02Icon size={18} className="mt-0.5 shrink-0" />
                )}
                <span>{message}</span>
              </div>
            )}

            {status === "error" ? (
              <form
                onSubmit={(e) => void handleResend(e)}
                noValidate
                className="space-y-2.5 rounded-xl border border-border bg-secondary/45 p-4"
              >
                <p className="text-xs font-semibold text-foreground">
                  Send a new verification link
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="verify-resend-email"
                    type="email"
                    autoComplete="email"
                    value={resendEmail}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setResendEmail(nextVal);
                      if (resendState === "error") {
                        setResendState("idle");
                        setResendMsg("");
                      }
                      if (
                        resendTouched ||
                        resendEmailError ||
                        hasTypedEmailDomain(nextVal)
                      ) {
                        setResendEmailError(
                          getSeceEmailError(nextVal, { allowEmpty: true }),
                        );
                      } else {
                        setResendEmailError(null);
                      }
                    }}
                    onBlur={() => {
                      setResendTouched(true);
                      if (resendEmail.trim()) {
                        setResendEmailError(getSeceEmailError(resendEmail));
                      }
                    }}
                    aria-invalid={Boolean(resendEmailError) || undefined}
                    aria-describedby={
                      resendEmailError
                        ? "verify-resend-error verify-resend-hint"
                        : "verify-resend-hint"
                    }
                    placeholder="student@sece.ac.in"
                    aria-label="College email address"
                    className={`flex-1 rounded-xl border bg-background px-3.5 py-2 font-mono text-xs text-foreground outline-none ${
                      resendEmailError
                        ? "border-[var(--house-red)] focus:border-[var(--house-red)]"
                        : "border-border focus:border-[#FF5400]"
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={resendState === "sending" || resendCooldown > 0}
                    className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FF5400] px-4 py-2 text-xs font-semibold text-white tabular-nums transition-[transform,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {resendState === "sending" ? (
                      <>
                        <CryptidStrobeSpinner size={12} aria-hidden />
                        <span>Sending…</span>
                      </>
                    ) : resendCooldown > 0 ? (
                      <span>Wait {formatCooldown(resendCooldown)}</span>
                    ) : (
                      <span>Send link</span>
                    )}
                  </button>
                </div>
                {resendEmailError ? (
                  <p
                    id="verify-resend-error"
                    role="alert"
                    className="text-xs font-medium text-[var(--house-red)]"
                  >
                    {resendEmailError}
                  </p>
                ) : null}
                <p
                  id="verify-resend-hint"
                  className="text-[11px] text-muted-foreground"
                >
                  Use your official @sece.ac.in email. Personal emails are
                  blocked.
                </p>
                {resendMsg ? (
                  <p
                    role={resendState === "error" ? "alert" : "status"}
                    className={`text-xs font-medium ${
                      resendState === "sent"
                        ? "text-[var(--house-green)]"
                        : "text-[var(--house-red)]"
                    }`}
                  >
                    {resendMsg}
                  </p>
                ) : null}
              </form>
            ) : null}

            {status !== "loading" ? (
              <div className="pt-1">
                <Two26ActionPill
                  to="/login"
                  variant="ink"
                  size="md"
                  className="w-full justify-between"
                >
                  Go to sign in
                </Two26ActionPill>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
