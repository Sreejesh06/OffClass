import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import {
  GraphPaperBackground,
  Two26ActionPill,
  Two26StickerPill,
} from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  IdVerifiedIcon,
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

export function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name || !email || !password || !confirmPassword) {
      setError("All fields are required.");
      return;
    }

    if (!email.endsWith("@sece.ac.in")) {
      setError("Only @sece.ac.in emails are permitted.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (!/[A-Z]/.test(password)) {
      setError("Password must contain at least one uppercase letter.");
      return;
    }

    if (!/[a-z]/.test(password)) {
      setError("Password must contain at least one lowercase letter.");
      return;
    }

    if (!/[0-9]/.test(password)) {
      setError("Password must contain at least one number.");
      return;
    }

    if (!/[^A-Za-z0-9]/.test(password)) {
      setError("Password must contain at least one special character.");
      return;
    }

    setIsLoading(true);
    try {
      await api.post("/auth/signup", { name, email, password });
      setIsSuccess(true);
      setTimeout(() => {
        navigate("/login");
      }, 3000);
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setError(
        apiErr?.response?.data?.error || "Registration failed. Try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GraphPaperBackground className="min-h-screen bg-background text-foreground font-sans">
      <div className="flex min-h-screen flex-col">
        {/* Studio Auth Top Bar */}
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 sm:px-6 pt-6 pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-2xs transition-[transform,border-color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary/60 active:scale-[0.97] motion-reduce:transition-none"
          >
            <ArrowLeft size={14} strokeWidth={2.2} aria-hidden />
            <span>Back to Cryptid</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5 shadow-2xs transition-[border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/50"
          >
            <span aria-hidden className="size-2.5 rounded-full bg-[#FF5400]" />
            <span className="font-display-condensed text-xl font-extrabold tracking-tight text-[#FF5400]">
              CRYPTID
            </span>
            <span className="hidden font-mono text-[10px] font-semibold tracking-widest text-muted-foreground uppercase sm:inline">
              SECE CYBER
            </span>
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 py-6 md:py-10">
          {isSuccess ? (
            <div className="w-full max-w-lg rounded-3xl border border-emerald-500/35 bg-card p-8 sm:p-10 text-center shadow-[0_18px_44px_-16px_rgba(13,13,13,0.14)] space-y-5">
              <div className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <IdVerifiedIcon size={28} />
              </div>

              <div className="space-y-2">
                <h1 className="font-display-condensed text-4xl font-extrabold tracking-tight text-foreground">
                  DOSSIER CREATED
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Check your{" "}
                  <strong className="font-mono font-semibold text-foreground">
                    {email || "@sece.ac.in"}
                  </strong>{" "}
                  inbox and click the email verification link before signing in.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-secondary/60 px-4 py-3 font-mono text-xs text-muted-foreground">
                Redirecting to sign in shortly…
              </div>

              <div className="flex justify-center pt-1">
                <Two26ActionPill to="/login" variant="ink" size="md">
                  Continue to sign in
                </Two26ActionPill>
              </div>
            </div>
          ) : (
            <div className="grid w-full overflow-hidden rounded-3xl border border-border bg-card shadow-[0_18px_44px_-16px_rgba(13,13,13,0.14)] md:grid-cols-12">
              {/* Left Studio Context Panel */}
              <div className="hidden flex-col justify-between border-r border-border bg-[color-mix(in_srgb,var(--canvas-blush)_55%,var(--card))] p-8 lg:p-10 md:col-span-5 md:flex">
                <div className="space-y-4">
                  <Two26StickerPill
                    tone="vermilion"
                    tilt="left"
                    icon={<IdVerifiedIcon size={13} />}
                  >
                    Verified @sece.ac.in Enrollment
                  </Two26StickerPill>

                  <h2 className="font-display-condensed text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground">
                    CLAIM YOUR
                    <span className="block text-[#FF5400]">PROOF OF WORK.</span>
                  </h2>

                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                    Every SECE Cybersecurity student gets a permanent skill
                    dossier, automatic house assignment, and verifiable Polygon
                    Amoy achievement anchors.
                  </p>
                </div>

                <div className="space-y-3 border-t border-border/80 pt-6 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2.5">
                    <CheckIcon
                      size={15}
                      className="mt-0.5 shrink-0 text-[#FF5400]"
                    />
                    <span>
                      Restricted strictly to official{" "}
                      <code className="font-mono text-foreground">
                        @sece.ac.in
                      </code>{" "}
                      department emails.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckIcon
                      size={15}
                      className="mt-0.5 shrink-0 text-[#FF5400]"
                    />
                    <span>
                      Link GitHub, HackTheBox, and Codeforces right after
                      verifying your email.
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Signup Form */}
              <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12 md:col-span-7">
                <div className="mx-auto w-full max-w-md space-y-6">
                  <div className="space-y-1.5">
                    <div className="inline-flex size-10 items-center justify-center rounded-2xl border border-border bg-secondary text-[#FF5400]">
                      <SecurityLockIcon size={20} />
                    </div>
                    <h1 className="font-display-condensed text-4xl font-extrabold tracking-tight text-foreground">
                      CREATE STUDENT ACCOUNT
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Register with your college email to receive your
                      verification link.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="name"
                        className="block text-xs font-bold tracking-wide text-foreground uppercase"
                      >
                        Full name
                      </label>
                      <input
                        id="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Sreejesh S"
                        className="w-full rounded-2xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="email"
                        className="block text-xs font-bold tracking-wide text-foreground uppercase"
                      >
                        College email (@sece.ac.in)
                      </label>
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@sece.ac.in"
                        className="w-full rounded-2xl border border-border bg-background px-4 py-2.5 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="password"
                          className="block text-xs font-bold tracking-wide text-foreground uppercase"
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
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-2xl border border-border bg-background py-2.5 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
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

                      {/* Live 5-Rule Password Strength Checklist */}
                      <div className="space-y-2 rounded-2xl border border-border bg-secondary/45 p-3">
                        <div className="grid grid-cols-5 gap-1">
                          {passwordRules.map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1 rounded-full transition-colors duration-150 ${
                                idx < metCount
                                  ? metCount === 5
                                    ? "bg-emerald-500"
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
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                                rule.met
                                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                                  : "border-border bg-background/70 text-muted-foreground"
                              }`}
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
                      <label
                        htmlFor="confirmPassword"
                        className="block text-xs font-bold tracking-wide text-foreground uppercase"
                      >
                        Confirm password
                      </label>
                      <div className="relative">
                        <input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-2xl border border-border bg-background py-2.5 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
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
                    </div>

                    {error ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
                      >
                        <Alert02Icon
                          size={16}
                          className="mt-0.5 shrink-0 text-rose-500"
                        />
                        <span>{error}</span>
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          <span>Creating account…</span>
                        </>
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
    </GraphPaperBackground>
  );
}
