import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import { CryptidLogo } from "@/components/CryptidLogo";
import {
  CryptidCipherLoader,
  CryptidStrobeSpinner,
  GraphPaperBackground,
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
      : "No verification token provided.",
  );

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
          setMessage("Your email has been verified successfully!");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const apiErr = err as ApiErrorShape;
          setStatus("error");
          setMessage(
            apiErr.response?.data?.error ||
              "Failed to verify email. The link may have expired.",
          );
        }
      }
    };
    void verify();
    return () => {
      cancelled = true;
    };
  }, [token]);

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

        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 sm:px-6 py-8">
          <div className="w-full rounded-3xl border border-border bg-card p-7 sm:p-9 shadow-[0_18px_44px_-16px_rgba(13,13,13,0.14)] space-y-6">
            <div className="space-y-2">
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
                className="inline-flex size-11 items-center justify-center rounded-2xl border border-border bg-secondary text-[#FF5400]"
              >
                {status === "loading" ? (
                  <CryptidStrobeSpinner size={18} aria-hidden />
                ) : status === "error" ? (
                  <Alert02Icon size={22} />
                ) : (
                  <IdVerifiedIcon size={22} />
                )}
              </div>

              <h1 className="font-display-condensed text-4xl font-bold tracking-tight text-foreground">
                Email <span className="italic text-[#FF5400]">verification</span>.
              </h1>
              <p className="text-sm text-muted-foreground">
                {status === "loading" &&
                  "Confirming your SECE Cybersecurity enrollment token…"}
                {status === "success" &&
                  "Your college identity is confirmed and ready."}
                {status === "error" &&
                  "We couldn't verify this email confirmation link."}
              </p>
            </div>

            {status === "loading" ? (
              <div className="flex justify-center rounded-2xl border border-border bg-secondary/45 py-6">
                <CryptidCipherLoader
                  size="sm"
                  label="Enrollment Seal"
                  phrases={[
                    "Verifying @sece.ac.in token…",
                    "Activating student dossier…",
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
                className="flex items-start gap-3 rounded-2xl border p-4 text-sm font-medium text-foreground"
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

            {status !== "loading" ? (
              <div className="pt-1">
                <Two26ActionPill
                  to="/login"
                  variant="ink"
                  size="md"
                  className="w-full justify-between"
                >
                  Continue to sign in
                </Two26ActionPill>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </GraphPaperBackground>
  );
}
