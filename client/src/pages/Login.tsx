import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import {
  DEFAULT_EMAIL_COOLDOWN_SECONDS,
  formatCooldown,
  getLoginIdentifierError,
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
  EyeIcon,
  EyeOffIcon,
  LockKeyholeIcon,
  SecurityLockIcon,
} from "@/components/icons/huge";

interface ApiErrorShape {
  response?: {
    status?: number;
    data?: {
      error?: string;
    };
  };
}

interface LocationStateShape {
  from?: {
    pathname?: string;
  };
}

interface LoginFieldErrors {
  identifier?: string;
  password?: string;
  totp?: string;
}

const HOUSE_ITEMS = [
  { label: "Red · Offense", color: "var(--house-red)" },
  { label: "Blue · Defense", color: "var(--house-blue)" },
  { label: "Green · Build", color: "var(--house-green)" },
  { label: "Purple · Strategy", color: "var(--house-purple)" },
] as const;

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyTotp, isLoading } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [identifierTouched, setIdentifierTouched] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Faculty / Admin TOTP 2FA Challenge State
  const [totpTempToken, setTotpTempToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");

  // Unverified Email (HTTP 403) Inline Resend State
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resendTouched, setResendTouched] = useState(false);
  const [resendEmailError, setResendEmailError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [resendFeedback, setResendFeedback] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const state = location.state as LocationStateShape | null;
  const requestedFrom = state?.from?.pathname;
  const resolveLandingPath = (role?: string) => {
    if (role === "IAM" || role === "TEACHER") {
      if (requestedFrom && requestedFrom !== "/profile" && requestedFrom !== "/login") {
        return requestedFrom;
      }
      return "/admin";
    }
    return requestedFrom || "/profile";
  };
  const isBusy = isLoading || isSubmitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNeedsEmailVerification(false);
    setResendStatus("idle");
    setResendFeedback("");

    const trimmed = identifier.trim();
    const nextFieldErrors: LoginFieldErrors = {};

    const identifierError = getLoginIdentifierError(trimmed);
    if (identifierError) {
      nextFieldErrors.identifier = identifierError;
      setIdentifierTouched(true);
    }

    if (!password) {
      nextFieldErrors.password = "Enter your password.";
    }

    setFieldErrors(nextFieldErrors);

    if (nextFieldErrors.identifier) {
      document.getElementById("identifier")?.focus();
      return;
    }
    if (nextFieldErrors.password) {
      document.getElementById("password")?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const normalizedIdentifier = trimmed.includes("@")
        ? trimmed.toLowerCase()
        : trimmed;
      const result = await login(normalizedIdentifier, password);
      if (result.requireTotp && result.tempToken) {
        setTotpTempToken(result.tempToken);
        setTotpCode("");
        setFieldErrors({});
        return;
      }
      navigate(resolveLandingPath(result.user?.role), { replace: true });
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      const errMessage = apiErr?.response?.data?.error || "Invalid credentials.";
      setFormError(errMessage);

      if (
        apiErr?.response?.status === 403 ||
        errMessage.toLowerCase().includes("verify your email")
      ) {
        setNeedsEmailVerification(true);
        if (trimmed.includes("@")) {
          setResendEmail(trimmed.toLowerCase());
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTotpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!totpTempToken) return;
    setFormError(null);

    const cleanedCode = totpCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanedCode)) {
      setFieldErrors({
        totp: "Enter the 6-digit code from your authenticator app.",
      });
      document.getElementById("totp-code")?.focus();
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const verifiedUser = await verifyTotp(totpTempToken, cleanedCode);
      navigate(resolveLandingPath(verifiedUser?.role), { replace: true });
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      const msg =
        apiErr?.response?.data?.error ||
        "Invalid 2FA code. Check your authenticator app for a fresh 6-digit code.";
      setFormError(msg);
      if (msg.toLowerCase().includes("expired")) {
        setTotpTempToken(null);
        setTotpCode("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendStatus === "sending" || resendCooldown > 0) {
      return;
    }

    const validationError = getSeceEmailError(resendEmail, {
      requiredMessage: "Enter your @sece.ac.in email to resend the link.",
    });
    if (validationError) {
      setResendTouched(true);
      setResendEmailError(validationError);
      setResendStatus("idle");
      setResendFeedback("");
      return;
    }

    const targetEmail = normalizeSeceEmail(resendEmail);
    setResendEmailError(null);
    setResendStatus("sending");
    setResendFeedback("");
    try {
      const res = await api.post("/auth/resend-verification", {
        email: targetEmail,
      });
      setResendStatus("sent");
      setResendCooldown(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      setResendFeedback(
        res.data?.message ||
          "Verification link sent. Check your @sece.ac.in inbox.",
      );
    } catch (err: unknown) {
      const parsed = parseEmailActionError(
        err,
        "Could not send the verification link. Check your connection and try again.",
        "verification",
      );
      setResendStatus("error");
      setResendFeedback(parsed.message);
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

        {/* Main Centered Split Auth Card */}
        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 py-6 md:py-10">
          <div className="grid w-full overflow-hidden rounded-3xl border border-white/12 bg-card text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] md:grid-cols-12">
            {/* Left Obsidian Editorial Context Panel */}
            <div className="dark relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-[#100F0E] p-8 text-[#F4EFEA] lg:p-10 md:col-span-5 md:flex">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF5400]/65 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 85% 55% at 15% 10%, rgba(255, 84, 0, 0.10) 0%, transparent 65%)",
                }}
              />

              <div className="relative z-10 space-y-5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#B5AEA7]">
                  <span
                    className="size-1.5 rounded-full bg-[#FF5400]"
                    aria-hidden="true"
                  />
                  <span>Department Sign In</span>
                </div>

                <h2 className="font-display-condensed text-4xl lg:text-5xl font-bold tracking-tight text-[#F4EFEA]">
                  Effort is visible.
                  <span className="mt-1 block">
                    <span className="italic text-[#FF5400]">Skill</span> is
                    verified.
                  </span>
                </h2>

                <p className="text-sm leading-relaxed text-[#D8D1C9] text-pretty">
                  Sign in with your SECE roll number or{" "}
                  <code className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-xs text-[#F4EFEA]">
                    @sece.ac.in
                  </code>{" "}
                  address to sync accounts, log CTF wins, and track your house
                  rank.
                </p>
              </div>

              <div className="relative z-10 space-y-3 border-t border-white/10 pt-6">
                <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#B5AEA7] uppercase">
                  4 Specialization Houses
                </p>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {HOUSE_ITEMS.map((item) => (
                    <span
                      key={item.label}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[#F4EFEA]"
                    >
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1 text-xs text-[#B5AEA7]">
                  <CheckIcon size={14} className="shrink-0 text-[#FF5400]" />
                  <span>Closed to SECE Cybersecurity students &amp; faculty</span>
                </div>
              </div>
            </div>

            {/* Right Sign-In / 2FA Form */}
            <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12 md:col-span-7">
              <div className="mx-auto w-full max-w-sm space-y-7">
                {totpTempToken ? (
                  <>
                    <div className="space-y-2">
                      <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                        <SecurityLockIcon size={20} />
                      </div>
                      <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                        Two-factor{" "}
                        <span className="italic text-[#FF5400]">
                          verification
                        </span>
                        .
                      </h1>
                      <p className="text-sm text-muted-foreground">
                        Enter the 6-digit code from your authenticator app for
                        this faculty or admin account.
                      </p>
                    </div>

                    <form
                      onSubmit={handleTotpSubmit}
                      className="space-y-5"
                      noValidate
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="totp-code"
                          className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                        >
                          6-digit authenticator code
                        </label>
                        <input
                          id="totp-code"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          autoFocus
                          autoComplete="one-time-code"
                          value={totpCode}
                          onChange={(e) => {
                            setTotpCode(e.target.value.replace(/\D/g, ""));
                            if (fieldErrors.totp) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                totp: undefined,
                              }));
                            }
                            if (formError) setFormError(null);
                          }}
                          aria-invalid={
                            Boolean(fieldErrors.totp || formError) || undefined
                          }
                          placeholder="000000"
                          className={`w-full rounded-xl border bg-background px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.32em] text-foreground tabular-nums outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:tracking-normal placeholder:text-muted-foreground/60 focus:ring-2 motion-reduce:transition-none ${
                            fieldErrors.totp || formError
                              ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                              : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                          }`}
                        />
                        {fieldErrors.totp ? (
                          <p className="text-xs font-medium text-[var(--house-red)]">
                            {fieldErrors.totp}
                          </p>
                        ) : null}
                      </div>

                      {formError ? (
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
                          <span>{formError}</span>
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        disabled={isBusy || totpCode.length !== 6}
                        aria-busy={isBusy || undefined}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                      >
                        {isBusy ? (
                          <>
                            <CryptidStrobeSpinner size={15} aria-hidden />
                            <span>Verifying code…</span>
                          </>
                        ) : (
                          <span>Verify code</span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTotpTempToken(null);
                          setTotpCode("");
                          setFieldErrors({});
                          setFormError(null);
                        }}
                        className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                      >
                        <ArrowLeft size={13} />
                        <span>Back to sign in</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                        <LockKeyholeIcon size={20} />
                      </div>
                      <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                        Sign in to{" "}
                        <span className="italic text-[#FF5400]">Cryptid</span>.
                      </h1>
                      <p className="text-sm text-muted-foreground">
                        Enter your roll number or college email to open your
                        profile.
                      </p>
                    </div>

                    <form
                      onSubmit={handleSubmit}
                      className="space-y-5"
                      noValidate
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="identifier"
                          className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                        >
                          Roll number or college email
                        </label>
                        <input
                          id="identifier"
                          type="text"
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setIdentifier(nextVal);
                            if (formError) setFormError(null);

                            if (!nextVal.includes("@")) {
                              if (fieldErrors.identifier) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  identifier: undefined,
                                }));
                              }
                            } else if (
                              identifierTouched ||
                              fieldErrors.identifier ||
                              hasTypedEmailDomain(nextVal)
                            ) {
                              const liveErr = getLoginIdentifierError(nextVal);
                              setFieldErrors((prev) => ({
                                ...prev,
                                identifier: liveErr ?? undefined,
                              }));
                            } else if (fieldErrors.identifier) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                identifier: undefined,
                              }));
                            }
                          }}
                          onBlur={() => {
                            setIdentifierTouched(true);
                            if (identifier.trim().includes("@")) {
                              const blurErr =
                                getLoginIdentifierError(identifier);
                              setFieldErrors((prev) => ({
                                ...prev,
                                identifier: blurErr ?? undefined,
                              }));
                            }
                          }}
                          aria-invalid={
                            Boolean(fieldErrors.identifier) || undefined
                          }
                          aria-describedby={
                            fieldErrors.identifier
                              ? "login-identifier-error login-identifier-hint"
                              : "login-identifier-hint"
                          }
                          placeholder="24SY052 or student@sece.ac.in"
                          className={`w-full rounded-xl border bg-background px-4 py-3 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                            fieldErrors.identifier
                              ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                              : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                          }`}
                        />
                        {fieldErrors.identifier ? (
                          <p
                            id="login-identifier-error"
                            role="alert"
                            className="text-xs font-medium text-[var(--house-red)]"
                          >
                            {fieldErrors.identifier}
                          </p>
                        ) : null}
                        <p
                          id="login-identifier-hint"
                          className="text-[11px] text-muted-foreground"
                        >
                          Use your SECE roll number or official @sece.ac.in
                          email. Personal emails are not supported.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="password"
                            className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                          >
                            Password
                          </label>
                          <Link
                            to="/forgot-password"
                            className="text-xs font-semibold text-[#FF5400] transition-opacity duration-150 hover-fine:hover:opacity-80"
                          >
                            Forgot password?
                          </Link>
                        </div>

                        <div className="relative">
                          <input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              if (fieldErrors.password) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  password: undefined,
                                }));
                              }
                              if (formError) setFormError(null);
                            }}
                            aria-invalid={
                              Boolean(fieldErrors.password) || undefined
                            }
                            placeholder="••••••••"
                            className={`w-full rounded-xl border bg-background py-3 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                              fieldErrors.password
                                ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                                : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                            }`}
                          />
                          <button
                            type="button"
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute top-1/2 right-3 -translate-y-1/2 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                          >
                            {showPassword ? (
                              <EyeOffIcon size={18} />
                            ) : (
                              <EyeIcon size={18} />
                            )}
                          </button>
                        </div>
                        {fieldErrors.password ? (
                          <p className="text-xs font-medium text-[var(--house-red)]">
                            {fieldErrors.password}
                          </p>
                        ) : null}
                      </div>

                      {formError ? (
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
                          <span>{formError}</span>
                        </div>
                      ) : null}

                      {/* Inline Resend Verification Panel when HTTP 403 Unverified */}
                      {needsEmailVerification ? (
                        <div className="space-y-2.5 rounded-xl border border-border bg-secondary/50 p-3.5">
                          <p className="text-xs font-medium text-foreground">
                            Didn&apos;t receive your confirmation email?
                          </p>
                          {!identifier.trim().includes("@") ? (
                            <div className="space-y-1">
                              <input
                                type="email"
                                value={resendEmail}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setResendEmail(nextVal);
                                  if (resendStatus === "error") {
                                    setResendStatus("idle");
                                    setResendFeedback("");
                                  }
                                  if (
                                    resendTouched ||
                                    resendEmailError ||
                                    hasTypedEmailDomain(nextVal)
                                  ) {
                                    setResendEmailError(
                                      getSeceEmailError(nextVal, {
                                        allowEmpty: true,
                                      }),
                                    );
                                  } else {
                                    setResendEmailError(null);
                                  }
                                }}
                                onBlur={() => {
                                  setResendTouched(true);
                                  if (resendEmail.trim()) {
                                    setResendEmailError(
                                      getSeceEmailError(resendEmail),
                                    );
                                  }
                                }}
                                aria-invalid={
                                  Boolean(resendEmailError) || undefined
                                }
                                placeholder="student@sece.ac.in"
                                aria-label="College email for verification resend"
                                className={`w-full rounded-lg border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none ${
                                  resendEmailError
                                    ? "border-[var(--house-red)] focus:border-[var(--house-red)]"
                                    : "border-border focus:border-[#FF5400]"
                                }`}
                              />
                              {resendEmailError ? (
                                <p
                                  role="alert"
                                  className="text-xs font-medium text-[var(--house-red)]"
                                >
                                  {resendEmailError}
                                </p>
                              ) : null}
                            </div>
                          ) : null}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              disabled={
                                resendStatus === "sending" || resendCooldown > 0
                              }
                              onClick={() => void handleResendVerification()}
                              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[#FF5400] px-4 py-1.5 text-xs font-semibold text-white tabular-nums transition-[transform,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {resendStatus === "sending" ? (
                                <>
                                  <CryptidStrobeSpinner size={12} aria-hidden />
                                  <span>Sending link…</span>
                                </>
                              ) : resendCooldown > 0 ? (
                                <span>
                                  Resend in {formatCooldown(resendCooldown)}
                                </span>
                              ) : (
                                <span>Resend link</span>
                              )}
                            </button>
                          </div>
                          {resendFeedback ? (
                            <p
                              role={
                                resendStatus === "error" ? "alert" : "status"
                              }
                              className={`text-xs font-medium ${
                                resendStatus === "sent"
                                  ? "text-[var(--house-green)]"
                                  : "text-[var(--house-red)]"
                              }`}
                            >
                              {resendFeedback}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        disabled={isBusy}
                        aria-busy={isBusy || undefined}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                      >
                        {isBusy ? (
                          <>
                            <CryptidStrobeSpinner size={15} aria-hidden />
                            <span>Signing in…</span>
                          </>
                        ) : (
                          <span>Sign in</span>
                        )}
                      </button>
                    </form>
                  </>
                )}

                <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
                  New to the department?{" "}
                  <Link
                    to="/signup"
                    className="font-semibold text-foreground underline decoration-[#FF5400] decoration-2 underline-offset-4 transition-colors duration-150 hover-fine:hover:text-[#FF5400]"
                  >
                    Create an account
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
