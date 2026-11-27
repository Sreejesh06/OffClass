import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { GraphPaperBackground } from "@/components/opensourceui";
import {
  Alert02Icon,
  CheckIcon,
  LockKeyholeIcon,
} from "@/components/icons/huge";

interface ApiErrorShape {
  response?: {
    data?: {
      error?: string;
    };
  };
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus("loading");
    try {
      const res = await api.post("/auth/forgot-password", { email });
      setStatus("success");
      setMessage(res.data.message || "Check your email for a reset link.");
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setStatus("error");
      setMessage(apiErr.response?.data?.error || "Failed to send reset link.");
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

        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 sm:px-6 py-8">
          <div className="w-full rounded-3xl border border-border bg-card p-7 sm:p-9 shadow-[0_18px_44px_-16px_rgba(13,13,13,0.14)] space-y-6">
            <div className="space-y-2">
              <div className="inline-flex size-10 items-center justify-center rounded-2xl border border-border bg-secondary text-[#FF5400]">
                <LockKeyholeIcon size={20} />
              </div>
              <h1 className="font-display-condensed text-4xl font-extrabold tracking-tight text-foreground">
                RESET PASSWORD
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Enter your{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                  @sece.ac.in
                </code>{" "}
                email address and we&apos;ll send a one-time password reset
                link.
              </p>
            </div>

            {status === "success" ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 p-4 text-sm text-emerald-800 dark:text-emerald-300"
              >
                <CheckIcon
                  size={18}
                  className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                />
                <span className="font-medium leading-relaxed">{message}</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold tracking-wide text-foreground uppercase"
                  >
                    College email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@sece.ac.in"
                    className="w-full rounded-2xl border border-border bg-background px-4 py-3 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 motion-reduce:transition-none"
                  />
                </div>

                {status === "error" ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <Alert02Icon
                      size={16}
                      className="mt-0.5 shrink-0 text-rose-500"
                    />
                    <span>{message}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#F4EFEA] dark:text-[#100F0E]"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      <span>Sending link…</span>
                    </>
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
    </GraphPaperBackground>
  );
}
