import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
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
  LockKeyholeIcon,
  SecurityLockIcon,
} from "@/components/icons/huge";

interface ApiErrorShape {
  response?: {
    data?: {
      error?: string;
    };
  };
}

interface PasswordRule {
  id: string;
  label: string;
  met: boolean;
}

interface ResetFieldErrors {
  password?: string;
  confirmPassword?: string;
}

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage("");
    const nextErrors: ResetFieldErrors = {};

    if (!password) {
      nextErrors.password = "Enter a new password.";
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
      nextErrors.confirmPassword = "Confirm your new password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword =
        "Passwords do not match. Retype both fields to match.";
    }

    setFieldErrors(nextErrors);

    if (nextErrors.password) {
      document.getElementById("password")?.focus();
      return;
    }
    if (nextErrors.confirmPassword) {
      document.getElementById("confirmPassword")?.focus();
      return;
    }

    setStatus("loading");
    try {
      await api.post("/auth/reset-password", { token, password });
      setStatus("success");
      setMessage("Password updated.");
      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/login");
      }, 2500);
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setStatus("error");
      setMessage(
        apiErr.response?.data?.error ||
          "Could not reset password. Request a new link and try again.",
      );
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
          {!token ? (
            <div
              style={{
                borderColor:
                  "color-mix(in srgb, var(--house-red) 40%, transparent)",
              }}
              className="w-full rounded-3xl border bg-card p-7 sm:p-9 text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] space-y-5"
            >
              <div
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--house-red) 35%, transparent)",
                  backgroundColor:
                    "color-mix(in srgb, var(--house-red) 12%, transparent)",
                  color: "var(--house-red)",
                }}
                className="inline-flex size-11 items-center justify-center rounded-xl border"
              >
                <Alert02Icon size={22} />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                  Invalid <span className="italic text-[#FF5400]">reset</span>{" "}
                  link.
                </h1>
                <p className="text-sm text-muted-foreground">
                  This reset link is missing or expired. Request a new link
                  below.
                </p>
              </div>
              <div className="pt-1">
                <Two26ActionPill
                  to="/forgot-password"
                  variant="ink"
                  size="md"
                  className="w-full justify-between"
                >
                  Request new link
                </Two26ActionPill>
              </div>
            </div>
          ) : (
            <div className="w-full rounded-3xl border border-white/12 bg-card p-7 sm:p-9 text-card-foreground shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)] space-y-6">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-[#FF5400]">
                    {status === "success" ? (
                      <SecurityLockIcon size={20} />
                    ) : (
                      <LockKeyholeIcon size={20} />
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    Password Reset
                  </span>
                </div>
                <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                  Set a new{" "}
                  <span className="italic text-[#FF5400]">password</span>.
                </h1>
                <p className="text-sm text-muted-foreground">
                  Pick a new password that meets all five rules below.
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
                    <span className="font-medium leading-relaxed">
                      {message} You can sign in now with your new password.
                    </span>
                  </div>
                  <Two26ActionPill
                    to="/login"
                    variant="ink"
                    size="md"
                    className="w-full justify-between"
                  >
                    Go to sign in
                  </Two26ActionPill>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="password"
                        className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                      >
                        New password
                      </label>
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                        {metCount}/5 rules met
                      </span>
                    </div>

                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              password: undefined,
                            }));
                          }
                          if (status === "error") setStatus("idle");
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

                  {/* Confirm New Password */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="confirmPassword"
                        className="block font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase"
                      >
                        Confirm new password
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
                        required
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              confirmPassword: undefined,
                            }));
                          }
                          if (status === "error") setStatus("idle");
                        }}
                        aria-invalid={
                          Boolean(fieldErrors.confirmPassword) || undefined
                        }
                        placeholder="••••••••"
                        className={`w-full rounded-xl border bg-background py-3 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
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
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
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

                  {status === "error" ? (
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
                    disabled={status === "loading"}
                    aria-busy={status === "loading" || undefined}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                  >
                    {status === "loading" ? (
                      <>
                        <CryptidStrobeSpinner size={15} aria-hidden />
                        <span>Updating password…</span>
                      </>
                    ) : (
                      <span>Reset password</span>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
