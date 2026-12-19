import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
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
import { CryptidStrobeSpinner } from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  LockKeyholeIcon,
} from "@/components/icons/huge";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const sendResetLink = async (rawTargetEmail: string) => {
    const cleanEmail = normalizeSeceEmail(rawTargetEmail);
    const validationError = getSeceEmailError(rawTargetEmail);
    if (validationError) {
      setEmailTouched(true);
      setEmailError(validationError);
      setStatus("idle");
      setMessage("");
      document.getElementById("email")?.focus();
      return;
    }

    if (cooldownSeconds > 0) {
      return;
    }

    setEmailError(null);
    setStatus("loading");
    setMessage("");
    try {
      const res = await api.post("/auth/forgot-password", {
        email: cleanEmail,
      });
      setSubmittedEmail(cleanEmail);
      setStatus("success");
      setCooldownSeconds(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      setMessage(
        res.data?.message ||
          "Reset link sent. Check your @sece.ac.in inbox.",
      );
    } catch (err: unknown) {
      const parsed = parseEmailActionError(
        err,
        "Could not send reset link. Check your connection and try again.",
        "reset",
      );
      setStatus("error");
      setMessage(parsed.message);
      if (parsed.retryAfterSeconds) {
        setCooldownSeconds(parsed.retryAfterSeconds);
      } else if (parsed.isRateLimited && !parsed.isDailyLimit) {
        setCooldownSeconds(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await sendResetLink(email);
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
                <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                  <LockKeyholeIcon size={20} />
                </div>
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Password Recovery
                </span>
              </div>
              <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                Reset your{" "}
                <span className="italic text-[#FF5400]">password</span>.
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Enter your{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                  @sece.ac.in
                </code>{" "}
                email and we&apos;ll send you a password reset link.
              </p>
            </div>

            {status === "success" ? (
              <div className="space-y-4">
                <div
                  role="status"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--house-green) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--house-green) 10%, var(--card))",
                  }}
                  className="flex items-start gap-3 rounded-xl border p-4 text-sm text-foreground"
                >
                  <CheckIcon
                    size={18}
                    className="mt-0.5 shrink-0 text-[var(--house-green)]"
                  />
                  <div className="space-y-1">
                    <p className="font-medium leading-relaxed">{message}</p>
                    {submittedEmail ? (
                      <p className="font-mono text-xs text-muted-foreground">
                        Sent to {submittedEmail}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={cooldownSeconds > 0}
                    onClick={() => {
                      if (submittedEmail) {
                        void sendResetLink(submittedEmail);
                      }
                    }}
                    className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center rounded-full bg-[#0A0A0A] px-4 text-xs font-semibold text-white tabular-nums transition-[transform,opacity] duration-150 hover-fine:hover:opacity-92 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                  >
                    {cooldownSeconds > 0
                      ? `Resend in ${formatCooldown(cooldownSeconds)}`
                      : "Resend reset link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStatus("idle");
                      setMessage("");
                      setSubmittedEmail(null);
                      setEmailError(null);
                    }}
                    className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center rounded-full border border-border bg-secondary/70 px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary"
                  >
                    Try a different email
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                  >
                    College email (@sece.ac.in)
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setEmail(nextVal);
                      if (status === "error") {
                        setStatus("idle");
                        setMessage("");
                      }
                      if (
                        emailTouched ||
                        emailError ||
                        hasTypedEmailDomain(nextVal)
                      ) {
                        setEmailError(
                          getSeceEmailError(nextVal, { allowEmpty: true }),
                        );
                      } else {
                        setEmailError(null);
                      }
                    }}
                    onBlur={() => {
                      setEmailTouched(true);
                      if (email.trim()) {
                        setEmailError(getSeceEmailError(email));
                      }
                    }}
                    aria-invalid={
                      Boolean(emailError || status === "error") || undefined
                    }
                    aria-describedby={
                      emailError
                        ? "forgot-email-error forgot-email-hint"
                        : "forgot-email-hint"
                    }
                    placeholder="student@sece.ac.in"
                    className={`w-full rounded-xl border bg-background px-4 py-3 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                      emailError || status === "error"
                        ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                        : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                    }`}
                  />
                  {emailError ? (
                    <p
                      id="forgot-email-error"
                      role="alert"
                      className="text-xs font-medium text-[var(--house-red)]"
                    >
                      {emailError}
                    </p>
                  ) : null}
                  <p
                    id="forgot-email-hint"
                    className="text-[11px] text-muted-foreground"
                  >
                    Only official @sece.ac.in emails are accepted for students
                    and teachers. Personal emails are blocked.
                  </p>
                </div>

                {status === "error" && message ? (
                  <div
                    role="alert"
                    style={{
                      borderColor:
                        "color-mix(in srgb, var(--house-red) 35%, transparent)",
                      backgroundColor:
                        "color-mix(in srgb, var(--house-red) 10%, var(--card))",
                      color: "var(--house-red)",
                    }}
                    className="flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-semibold"
                  >
                    <Alert02Icon size={16} className="mt-0.5 shrink-0" />
                    <span>{message}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "loading" || cooldownSeconds > 0}
                  aria-busy={status === "loading" || undefined}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white tabular-nums transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  {status === "loading" ? (
                    <>
                      <CryptidStrobeSpinner size={15} aria-hidden />
                      <span>Sending link…</span>
                    </>
                  ) : cooldownSeconds > 0 ? (
                    <span>Wait {formatCooldown(cooldownSeconds)}</span>
                  ) : (
                    <span>Send reset link</span>
                  )}
                </button>
              </form>
            )}

            <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
              Remembered your password?{" "}
              <Link
                to="/login"
                className="font-semibold text-foreground underline decoration-[#FF5400] decoration-2 underline-offset-4 transition-colors duration-150 hover-fine:hover:text-[#FF5400]"
              >
                Back to sign in
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
