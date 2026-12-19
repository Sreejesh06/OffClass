import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import {
  CryptidStrobeSpinner,
  Two26ActionPill,
} from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  IdVerifiedIcon,
  SecurityLockIcon,
} from "@/components/icons/huge";

interface PasswordRule {
  id: string;
  label: string;
  met: boolean;
}

interface SignupFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [signupCooldown, setSignupCooldown] = useState(0);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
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

  useEffect(() => {
    if (signupCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setSignupCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [signupCooldown]);

  const passwordRules: readonly PasswordRule[] = useMemo(
    () => [
      { id: "len", label: "8+ chars", met: password.length >= 8 },
      { id: "upper", label: "Uppercase", met: /[A-Z]/.test(password) },
      { id: "lower", label: "Lowercase", met: /[a-z]/.test(password) },
      { id: "num", label: "Number", met: /[0-9]/.test(password) },
      {
        id: "spec",
        label: "Special char",
        met: /[^A-Za-z0-9]/.test(password),
      },
    ],
    [password],
  );

  const metCount = useMemo(
    () => passwordRules.filter((r) => r.met).length,
    [passwordRules],
  );

  const hasConfirmInput = confirmPassword.length > 0;
  const passwordsMatch = hasConfirmInput && password === confirmPassword;

  const clearFieldError = (field: keyof SignupFieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
    if (formError) setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanEmail = normalizeSeceEmail(email);
    const nextErrors: SignupFieldErrors = {};

    if (!cleanName) {
      nextErrors.name = "Enter your full name.";
    }

    const emailValidationError = getSeceEmailError(email);
    if (emailValidationError) {
      nextErrors.email = emailValidationError;
      setEmailTouched(true);
    }

    if (!password) {
      nextErrors.password = "Create a password.";
    } else if (password.length < 8) {
      nextErrors.password = "Password is too short. Use at least 8 characters.";
    } else if (!/[A-Z]/.test(password)) {
      nextErrors.password =
        "Password needs an uppercase letter. Add A through Z.";
    } else if (!/[a-z]/.test(password)) {
      nextErrors.password =
        "Password needs a lowercase letter. Add a through z.";
    } else if (!/[0-9]/.test(password)) {
      nextErrors.password = "Password needs a number. Add a digit from 0 to 9.";
    } else if (!/[^A-Za-z0-9]/.test(password)) {
      nextErrors.password =
        "Password needs a symbol. Add a character like ! or @.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirm your password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword =
        "Passwords do not match. Retype both fields to match.";
    }

    setFieldErrors(nextErrors);

    const firstInvalidId = nextErrors.name
      ? "name"
      : nextErrors.email
        ? "email"
        : nextErrors.password
          ? "password"
          : nextErrors.confirmPassword
            ? "confirmPassword"
            : null;

    if (firstInvalidId) {
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    if (signupCooldown > 0) {
      return;
    }

    setIsLoading(true);
    try {
      await api.post("/auth/signup", {
        name: cleanName,
        email: cleanEmail,
        password,
      });
      setRegisteredEmail(cleanEmail);
      setResendCooldown(DEFAULT_EMAIL_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      const parsed = parseEmailActionError(
        err,
        "Could not create your account. Check your details and try again.",
        "signup",
      );
      setFormError(parsed.message);
      if (parsed.isRateLimited && !parsed.isDailyLimit && parsed.retryAfterSeconds) {
        setSignupCooldown(parsed.retryAfterSeconds);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!registeredEmail || resendStatus === "sending" || resendCooldown > 0) {
      return;
    }
    const validationError = getSeceEmailError(registeredEmail);
    if (validationError) {
      setResendStatus("error");
      setResendFeedback(validationError);
      return;
    }
    setResendStatus("sending");
    setResendFeedback("");
    try {
      const res = await api.post("/auth/resend-verification", {
        email: normalizeSeceEmail(registeredEmail),
      });
      setResendStatus("sent");
      setResendCooldown(DEFAULT_EMAIL_COOLDOWN_SECONDS);
      setResendFeedback(
        res.data?.message ||
          "Verification link resent. Check your @sece.ac.in inbox.",
      );
    } catch (err: unknown) {
      const parsed = parseEmailActionError(
        err,
        "Could not resend the verification link. Wait a moment and try again.",
        "verification",
      );
      setResendStatus("error");
      setResendFeedback(parsed.message);
      if (parsed.retryAfterSeconds) {
        setResendCooldown(parsed.retryAfterSeconds);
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

        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 py-6 md:py-10">
          {registeredEmail ? (
            <div
              role="status"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--house-green) 40%, transparent)",
              }}
              className="w-full max-w-lg rounded-3xl border bg-card p-8 sm:p-10 text-center text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] space-y-5"
            >
              <div
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--house-green) 35%, transparent)",
                  backgroundColor:
                    "color-mix(in srgb, var(--house-green) 12%, transparent)",
                  color: "var(--house-green)",
                }}
                className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl border"
              >
                <IdVerifiedIcon size={28} />
              </div>

              <div className="space-y-2">
                <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                  Account <span className="italic text-[#FF5400]">created</span>.
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Check your{" "}
                  <strong className="font-mono font-semibold text-foreground">
                    {registeredEmail}
                  </strong>{" "}
                  inbox and open the verification link before signing in. Your
                  house is assigned automatically once verified.
                </p>
              </div>

              {resendFeedback ? (
                <p
                  className={`text-xs font-medium ${
                    resendStatus === "sent"
                      ? "text-[var(--house-green)]"
                      : "text-[var(--house-red)]"
                  }`}
                >
                  {resendFeedback}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Two26ActionPill to="/login" variant="ink" size="md">
                  Go to sign in
                </Two26ActionPill>
                <button
                  type="button"
                  disabled={resendStatus === "sending" || resendCooldown > 0}
                  onClick={() => void handleResendVerification()}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary px-4 text-xs font-semibold text-foreground tabular-nums transition-colors duration-150 hover-fine:hover:bg-secondary/80 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resendStatus === "sending" ? (
                    <>
                      <CryptidStrobeSpinner size={12} aria-hidden />
                      <span>Sending…</span>
                    </>
                  ) : resendCooldown > 0 ? (
                    <span>Resend in {formatCooldown(resendCooldown)}</span>
                  ) : (
                    <span>Resend link</span>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid w-full overflow-hidden rounded-3xl border border-white/12 bg-card text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] md:grid-cols-12">
              {/* Left Obsidian Context Panel */}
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
                    <span>SECE Student Sign Up</span>
                  </div>

                  <h2 className="font-display-condensed text-4xl lg:text-5xl font-bold tracking-tight text-[#F4EFEA]">
                    Claim your
                    <span className="mt-1 block">
                      <span className="italic text-[#FF5400]">proof</span> of
                      work.
                    </span>
                  </h2>

                  <p className="text-sm leading-relaxed text-[#D8D1C9] text-pretty">
                    Every SECE Cybersecurity student gets a profile, automatic
                    house assignment, and verifiable credential hashes on
                    Polygon Amoy.
                  </p>
                </div>

                <div className="relative z-10 space-y-3 border-t border-white/10 pt-6 text-xs text-[#D8D1C9]">
                  <div className="flex items-start gap-2.5">
                    <CheckIcon
                      size={15}
                      className="mt-0.5 shrink-0 text-[#FF5400]"
                    />
                    <span>
                      Only official{" "}
                      <code className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[#F4EFEA]">
                        @sece.ac.in
                      </code>{" "}
                      emails can register. Personal emails are blocked for both
                      students and teachers.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckIcon
                      size={15}
                      className="mt-0.5 shrink-0 text-[#FF5400]"
                    />
                    <span>
                      Link GitHub, HackTheBox, and Codeforces after verifying
                      your email.
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Signup Form */}
              <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12 md:col-span-7">
                <div className="mx-auto w-full max-w-md space-y-6">
                  <div className="space-y-1.5">
                    <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                      <SecurityLockIcon size={20} />
                    </div>
                    <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                      Create student{" "}
                      <span className="italic text-[#FF5400]">account</span>.
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Use your college email to set up your profile and receive
                      a verification link.
                    </p>
                    <p className="text-xs text-muted-foreground md:hidden">
                      Your house is assigned automatically after email verification.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="name"
                        className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                      >
                        Full name
                      </label>
                      <input
                        id="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          clearFieldError("name");
                        }}
                        aria-invalid={Boolean(fieldErrors.name) || undefined}
                        placeholder="e.g. Ananya Krishnan"
                        className={`w-full rounded-xl border bg-background px-4 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                          fieldErrors.name
                            ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                            : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                        }`}
                      />
                      {fieldErrors.name ? (
                        <p className="text-xs font-medium text-[var(--house-red)]">
                          {fieldErrors.name}
                        </p>
                      ) : null}
                    </div>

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
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setEmail(nextVal);
                          if (formError) setFormError(null);
                          if (
                            emailTouched ||
                            fieldErrors.email ||
                            hasTypedEmailDomain(nextVal)
                          ) {
                            const liveErr = getSeceEmailError(nextVal, {
                              allowEmpty: true,
                            });
                            setFieldErrors((prev) => ({
                              ...prev,
                              email: liveErr ?? undefined,
                            }));
                          } else {
                            clearFieldError("email");
                          }
                        }}
                        onBlur={() => {
                          setEmailTouched(true);
                          if (email.trim()) {
                            const blurErr = getSeceEmailError(email);
                            setFieldErrors((prev) => ({
                              ...prev,
                              email: blurErr ?? undefined,
                            }));
                          }
                        }}
                        aria-invalid={Boolean(fieldErrors.email) || undefined}
                        aria-describedby={
                          fieldErrors.email
                            ? "signup-email-error signup-email-hint"
                            : "signup-email-hint"
                        }
                        placeholder="student@sece.ac.in"
                        className={`w-full rounded-xl border bg-background px-4 py-2.5 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                          fieldErrors.email
                            ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                            : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                        }`}
                      />
                      {fieldErrors.email ? (
                        <p
                          id="signup-email-error"
                          role="alert"
                          className="text-xs font-medium text-[var(--house-red)]"
                        >
                          {fieldErrors.email}
                        </p>
                      ) : null}
                      <p
                        id="signup-email-hint"
                        className="text-[11px] text-muted-foreground"
                      >
                        Personal emails (Gmail, Yahoo, Outlook) are blocked for
                        both students and teachers. Use your official{" "}
                        <span className="font-mono text-foreground">
                          @sece.ac.in
                        </span>{" "}
                        address.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="password"
                          className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                        >
                          Password
                        </label>
                        <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                          {metCount}/5 rules met
                        </span>
                      </div>

                      <div className="relative">
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                            if (fieldErrors.confirmPassword) {
                              clearFieldError("confirmPassword");
                            }
                          }}
                          aria-invalid={
                            Boolean(fieldErrors.password) || undefined
                          }
                          placeholder="••••••••"
                          className={`w-full rounded-xl border bg-background py-2.5 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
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

                      {/* Live 5-Rule Password Strength Checklist */}
                      <div className="space-y-2 rounded-xl border border-border bg-secondary/45 p-3">
                        <div className="grid grid-cols-5 gap-1">
                          {passwordRules.map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1 rounded-full transition-colors duration-150 ${
                                idx < metCount
                                  ? metCount === 5
                                    ? "bg-[var(--house-green)]"
                                    : "bg-[#FF5400]"
                                  : "bg-border"
                              }`}
                            />
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {passwordRules.map((rule) => (
                            <span
                              key={rule.id}
                              style={
                                rule.met
                                  ? {
                                      borderColor:
                                        "color-mix(in srgb, var(--house-green) 35%, transparent)",
                                      backgroundColor:
                                        "color-mix(in srgb, var(--house-green) 12%, transparent)",
                                      color: "var(--house-green)",
                                    }
                                  : undefined
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-background/70 px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums transition-colors duration-150"
                            >
                              {rule.met ? (
                                <CheckIcon size={11} />
                              ) : (
                                <span
                                  aria-hidden
                                  className="size-1.5 rounded-full bg-muted-foreground/50"
                                />
                              )}
                              {rule.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="confirmPassword"
                          className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                        >
                          Confirm password
                        </label>
                        {hasConfirmInput ? (
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              passwordsMatch
                                ? "text-[var(--house-green)]"
                                : "text-[var(--house-red)]"
                            }`}
                          >
                            {passwordsMatch
                              ? "Passwords match"
                              : "Doesn't match yet"}
                          </span>
                        ) : null}
                      </div>
                      <div className="relative">
                        <input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            clearFieldError("confirmPassword");
                          }}
                          aria-invalid={
                            Boolean(fieldErrors.confirmPassword) || undefined
                          }
                          placeholder="••••••••"
                          className={`w-full rounded-xl border bg-background py-2.5 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                            fieldErrors.confirmPassword
                              ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                              : passwordsMatch
                                ? "border-[var(--house-green)] focus:border-[var(--house-green)] focus:ring-[var(--house-green)]/20"
                                : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                          }`}
                        />
                        <button
                          type="button"
                          aria-label={
                            showConfirmPassword
                              ? "Hide confirm password"
                              : "Show confirm password"
                          }
                          onClick={() =>
                            setShowConfirmPassword((prev) => !prev)
                          }
                          className="absolute top-1/2 right-3 -translate-y-1/2 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground"
                        >
                          {showConfirmPassword ? (
                            <EyeOffIcon size={18} />
                          ) : (
                            <EyeIcon size={18} />
                          )}
                        </button>
                      </div>
                      {fieldErrors.confirmPassword ? (
                        <p className="text-xs font-medium text-[var(--house-red)]">
                          {fieldErrors.confirmPassword}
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
                      disabled={isLoading || signupCooldown > 0}
                      aria-busy={isLoading || undefined}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white tabular-nums transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                    >
                      {isLoading ? (
                        <>
                          <CryptidStrobeSpinner size={15} aria-hidden />
                          <span>Creating account…</span>
                        </>
                      ) : signupCooldown > 0 ? (
                        <span>Try again in {formatCooldown(signupCooldown)}</span>
                      ) : (
                        <span>Create account</span>
                      )}
                    </button>
                  </form>

                  <p className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
                    Already registered?{" "}
                    <Link
                      to="/login"
                      className="font-semibold text-foreground underline decoration-[#FF5400] decoration-2 underline-offset-4 transition-colors duration-150 hover-fine:hover:text-[#FF5400]"
                    >
                      Sign in
                    </Link>
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
