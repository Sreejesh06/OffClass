import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import { CryptidLogo } from "@/components/CryptidLogo";
import { AestheticBackground } from "@/components/AestheticBackground";
import { CryptidStrobeSpinner } from "@/components/opensourceui";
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
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setStatus("error");
      setMessage("Enter your @sece.ac.in email.");
      document.getElementById("email")?.focus();
      return;
    }

    if (!cleanEmail.includes("@")) {
      setStatus("error");
      setMessage("Enter a valid @sece.ac.in college email address.");
      document.getElementById("email")?.focus();
      return;
    }

    setStatus("loading");
    setMessage("");
    try {
      const res = await api.post("/auth/forgot-password", {
        email: cleanEmail,
      });
      setSubmittedEmail(cleanEmail);
      setStatus("success");
      setMessage(
        res.data.message || "Reset link sent. Check your @sece.ac.in inbox.",
      );
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      setStatus("error");
      setMessage(
        apiErr.response?.data?.error ||
          "Could not send reset link. Check your connection and try again.",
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

                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setMessage("");
                    setSubmittedEmail(null);
                  }}
                  className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-full border border-border bg-secondary/70 px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary"
                >
                  Try a different email
                </button>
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
                      setEmail(e.target.value);
                      if (status === "error") {
                        setStatus("idle");
                        setMessage("");
                      }
                    }}
                    aria-invalid={status === "error" || undefined}
                    placeholder="student@sece.ac.in"
                    className={`w-full rounded-xl border bg-background px-4 py-3 font-mono text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] placeholder:text-muted-foreground focus:ring-2 motion-reduce:transition-none ${
                      status === "error"
                        ? "border-[var(--house-red)] focus:border-[var(--house-red)] focus:ring-[var(--house-red)]/20"
                        : "border-border focus:border-[#FF5400] focus:ring-[#FF5400]/20"
                    }`}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    We&apos;ll normalize spaces and capitalization automatically.
                  </p>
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
    </div>
  );
}
