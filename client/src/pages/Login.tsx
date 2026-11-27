import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { CryptidLogo } from "@/components/CryptidLogo";
import {
  CryptidStrobeSpinner,
  GraphPaperBackground,
  Two26StickerPill,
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

interface LocationStateShape {
  from?: {
    pathname?: string;
  };
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as LocationStateShape | null;
  const from = state?.from?.pathname || "/profile";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Roll Number or College Email is required.");
      return;
    }

    if (!password) {
      setError("Password is required.");
      return;
    }

    try {
      await login(trimmed, password);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setError(apiErr?.response?.data?.error || "Invalid credentials.");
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
            aria-label="Cryptid Home"
            className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1.5 shadow-2xs transition-[transform,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-[1px] hover-fine:hover:border-[#FF5400]/50 active:scale-[0.98] motion-reduce:transition-none"
          >
            <CryptidLogo size="sm" multicolor />
          </Link>
        </header>

        {/* Main Centered Split Studio Card */}
        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 py-6 md:py-10">
          <div className="grid w-full overflow-hidden rounded-3xl border border-border bg-card shadow-[0_18px_44px_-16px_rgba(13,13,13,0.14)] md:grid-cols-12">
            {/* Left Studio Editorial Panel */}
            <div className="hidden flex-col justify-between border-r border-border bg-[color-mix(in_srgb,var(--canvas-blush)_55%,var(--card))] p-8 lg:p-10 md:col-span-5 md:flex">
              <div className="space-y-4">
                <Two26StickerPill
                  tone="vermilion"
                  tilt="left"
                  icon={<SecurityLockIcon size={13} />}
                >
                  Department Dossier Access
                </Two26StickerPill>

                <h2 className="font-display-condensed text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
                  Effort is visible.
                  <span className="mt-0.5 block">
                    <span className="italic text-[#FF5400]">Skill</span> is verified.
                  </span>
                </h2>

                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  Sign in with your SECE roll number or{" "}
                  <code className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-xs text-foreground">
                    @sece.ac.in
                  </code>{" "}
                  address to sync platforms, log CTF wins, and track your house
                  standing.
                </p>
              </div>

              <div className="space-y-3 border-t border-border/80 pt-6">
                <p className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                  4 Specialization Houses
                </p>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-2 text-foreground">
                    <span className="size-2 rounded-full bg-[var(--house-red)]" />
                    Red · Offense
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-2 text-foreground">
                    <span className="size-2 rounded-full bg-[var(--house-blue)]" />
                    Blue · Defense
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-2 text-foreground">
                    <span className="size-2 rounded-full bg-[var(--house-green)]" />
                    Green · Build
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-2 text-foreground">
                    <span className="size-2 rounded-full bg-[var(--house-purple)]" />
                    Purple · Strategy
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1">
                  <CheckIcon size={14} className="shrink-0 text-[#FF5400]" />
                  <span>Closed to SECE Cybersecurity students &amp; faculty</span>
                </div>
              </div>
            </div>

            {/* Right Sign-In Form */}
            <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12 md:col-span-7">
              <div className="mx-auto w-full max-w-sm space-y-7">
                <div className="space-y-2">
                  <div className="inline-flex size-10 items-center justify-center rounded-2xl border border-border bg-secondary text-[#FF5400]">
                    <LockKeyholeIcon size={20} />
                  </div>
                  <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                    Sign in to <span className="italic text-[#FF5400]">Cryptid</span>.
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Enter your roll number or college email to open your dossier.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="24SY052 or student@sece.ac.in"
                      className={`w-full rounded-2xl border bg-background px-4 py-3 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                        error
                          ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                          : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                      }`}
                    />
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
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full rounded-2xl border bg-background py-3 pr-11 pl-4 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                          error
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
                  </div>

                  {error ? (
                    <div
                      role="alert"
                      style={{
                        borderColor:
                          "color-mix(in srgb, var(--house-red) 35%, transparent)",
                        backgroundColor:
                          "color-mix(in srgb, var(--house-red) 10%, var(--card))",
                        color: "var(--house-red)",
                      }}
                      className="flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs font-semibold"
                    >
                      <Alert02Icon size={16} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isLoading}
                    aria-busy={isLoading || undefined}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                  >
                    {isLoading ? (
                      <>
                        <CryptidStrobeSpinner size={15} aria-hidden />
                        <span>Authenticating…</span>
                      </>
                    ) : (
                      <span>Sign in</span>
                    )}
                  </button>
                </form>

                <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
                  New to the department?{" "}
                  <Link
                    to="/signup"
                    className="font-semibold text-foreground underline decoration-[#FF5400] decoration-2 underline-offset-4 transition-colors duration-150 hover-fine:hover:text-[#FF5400]"
                  >
                    Create your dossier
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </GraphPaperBackground>
  );
}
