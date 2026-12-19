import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { CryptidCipherLoader } from "@/components/opensourceui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";
import { api } from "../lib/api";

interface LiveSystemConfig {
  allowedEmailDomains: string[];
  openSignupEnabled: boolean;
  requireEmailVerification: boolean;
  requireStaffTotp: boolean;
  activeTermName: string;
  complaintsEnabled: boolean;
  redemptionsEnabled: boolean;
  houseTransfersEnabled: boolean;
  blockchainAnchoring: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  categoryWeights: Record<string, number>;
  updatedAt: string | null;
}

interface SecurityPosture {
  environment: string;
  secureCookies: boolean;
  jwtSecretConfigured: boolean;
  iamCount: number;
  iamWithTotpCount: number;
  lockedCount: number;
  unverifiedCount: number;
}

interface ConfigResponse {
  config: LiveSystemConfig;
  defaultWeights: Record<string, number>;
  securityPosture: SecurityPosture;
}

function formatCategoryLabel(key: string): string {
  const words = key.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  tone = "default",
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  tone?: "default" | "danger";
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <div className="text-xs font-semibold text-foreground">{label}</div>
        <p className="m-0 text-[11px] leading-snug text-muted-foreground">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
          checked
            ? tone === "danger"
              ? "border-house-red/40 bg-house-red"
              : "border-house-green/40 bg-house-green"
            : "border-border bg-secondary",
        )}
      >
        <span
          className={cn(
            "pointer-events-none block size-4 rounded-full bg-white shadow-xs transition-transform",
            checked ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}

export function AdminPlatformConfigView() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showWeights, setShowWeights] = useState(false);

  const { data, isLoading } = useQuery<ConfigResponse>({
    queryKey: ["iam", "config"],
    queryFn: async () => {
      const res = await api.get("/iam/config");
      return res.data as ConfigResponse;
    },
  });

  const [domainsText, setDomainsText] = useState("");
  const [activeTermName, setActiveTermName] = useState("Current");
  const [openSignupEnabled, setOpenSignupEnabled] = useState(true);
  const [requireEmailVerification, setRequireEmailVerification] = useState(false);
  const [complaintsEnabled, setComplaintsEnabled] = useState(true);
  const [redemptionsEnabled, setRedemptionsEnabled] = useState(true);
  const [houseTransfersEnabled, setHouseTransfersEnabled] = useState(true);
  const [blockchainAnchoring, setBlockchainAnchoring] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [weightsDraft, setWeightsDraft] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!data?.config) return;
    const c = data.config;
    setDomainsText(c.allowedEmailDomains.join(", "));
    setActiveTermName(c.activeTermName);
    setOpenSignupEnabled(c.openSignupEnabled);
    setRequireEmailVerification(c.requireEmailVerification);
    setComplaintsEnabled(c.complaintsEnabled);
    setRedemptionsEnabled(c.redemptionsEnabled);
    setHouseTransfersEnabled(c.houseTransfersEnabled);
    setBlockchainAnchoring(c.blockchainAnchoring);
    setMaintenanceMode(c.maintenanceMode);
    setMaintenanceMessage(c.maintenanceMessage ?? "");
    setWeightsDraft(c.categoryWeights ?? {});
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await api.put("/iam/config", payload);
      return res.data as { message: string; config: LiveSystemConfig };
    },
    onSuccess: (res) => {
      setFeedback({ type: "success", text: res.message });
      void queryClient.invalidateQueries({ queryKey: ["iam", "config"] });
      void queryClient.invalidateQueries({ queryKey: ["iam", "audit"] });
    },
    onError: (err: unknown) => {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setFeedback({
        type: "error",
        text:
          maybeAxios?.response?.data?.error ||
          "Could not save platform configuration. Check your inputs and try again.",
      });
    },
  });

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-12">
        <CryptidCipherLoader label="Loading platform configuration…" />
      </div>
    );
  }

  const posture = data.securityPosture;
  const allIamHaveTotp =
    posture.iamCount > 0 && posture.iamWithTotpCount >= posture.iamCount;

  const handleSaveGeneral = () => {
    setFeedback(null);
    const parsedDomains = domainsText
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    saveMutation.mutate({
      allowedEmailDomains: parsedDomains,
      activeTermName: activeTermName.trim() || "Current",
      openSignupEnabled,
      requireEmailVerification,
      complaintsEnabled,
      redemptionsEnabled,
      houseTransfersEnabled,
      blockchainAnchoring,
      maintenanceMode,
      maintenanceMessage: maintenanceMessage.trim() || null,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Deployment Security Posture Card */}
      <div className="rounded-2xl border border-border bg-secondary/20 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#FF5400]" />
            <h3 className="m-0 text-sm font-semibold text-foreground">
              Deployment security posture
            </h3>
          </div>
          <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted-foreground">
            {posture.environment}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">
              IAM 2FA coverage
            </div>
            <div
              className={cn(
                "mt-1 flex items-center gap-1.5 text-xs font-semibold",
                allIamHaveTotp ? "text-house-green" : "text-amber-500",
              )}
            >
              {allIamHaveTotp ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
              <span>
                {posture.iamWithTotpCount} / {posture.iamCount} IAM with 2FA
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">
              JWT signing key
            </div>
            <div
              className={cn(
                "mt-1 flex items-center gap-1.5 text-xs font-semibold",
                posture.jwtSecretConfigured ? "text-house-green" : "text-house-red",
              )}
            >
              {posture.jwtSecretConfigured ? (
                <CheckCircle2 size={13} />
              ) : (
                <AlertTriangle size={13} />
              )}
              <span>
                {posture.jwtSecretConfigured ? "Configured" : "Missing JWT_SECRET"}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">
              Cookie transport
            </div>
            <div className="mt-1 text-xs font-semibold text-foreground">
              {posture.secureCookies
                ? "HTTPS Secure + HttpOnly + Strict"
                : "HttpOnly + Strict (local dev)"}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">
              Platform state
            </div>
            <div
              className={cn(
                "mt-1 text-xs font-semibold",
                maintenanceMode ? "text-house-red" : "text-house-green",
              )}
            >
              {maintenanceMode ? "Maintenance mode active" : "Live and accepting traffic"}
            </div>
          </div>
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "error"
              ? "border-house-red/30 bg-house-red/10 text-house-red"
              : "border-house-green/30 bg-house-green/10 text-house-green",
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* Access, Registration & Feature Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <div>
            <h3 className="m-0 text-sm font-semibold text-foreground">
              Access &amp; registration rules
            </h3>
            <p className="mt-0.5 mb-0 text-xs text-muted-foreground">
              Control who can sign up and how accounts are verified without editing server environment files.
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="iam-cfg-domains" className="text-xs">
                Allowed email domains (comma-separated)
              </Label>
              <Input
                id="iam-cfg-domains"
                value={domainsText}
                onChange={(e) => setDomainsText(e.target.value)}
                placeholder="@sece.ac.in, @faculty.sece.ac.in"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="iam-cfg-term" className="text-xs">
                Active semester / term label
              </Label>
              <Input
                id="iam-cfg-term"
                value={activeTermName}
                onChange={(e) => setActiveTermName(e.target.value)}
                placeholder="Spring 2026"
                className="text-xs"
              />
            </div>
          </div>

          <div className="divide-y divide-border/70 border-t border-border/70">
            <ToggleRow
              label="Allow student self-signup"
              description="Let new students register with an allowed college email address."
              checked={openSignupEnabled}
              onChange={setOpenSignupEnabled}
            />
            <ToggleRow
              label="Require email verification before login"
              description="Block unverified accounts from signing in until they confirm their email or IAM verifies them."
              checked={requireEmailVerification}
              onChange={setRequireEmailVerification}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <div>
            <h3 className="m-0 text-sm font-semibold text-foreground">
              Module switches &amp; maintenance
            </h3>
            <p className="mt-0.5 mb-0 text-xs text-muted-foreground">
              Pause individual student workflows or enable maintenance mode during semester resets.
            </p>
          </div>

          <div className="divide-y divide-border/70">
            <ToggleRow
              label="Anonymous Speak Up complaints"
              description="Allow students to submit anonymous reports."
              checked={complaintsEnabled}
              onChange={setComplaintsEnabled}
            />
            <ToggleRow
              label="Perk store redemptions"
              description="Allow students to spend earned points on perks."
              checked={redemptionsEnabled}
              onChange={setRedemptionsEnabled}
            />
            <ToggleRow
              label="House transfer requests"
              description="Allow students to request switching houses."
              checked={houseTransfersEnabled}
              onChange={setHouseTransfersEnabled}
            />
            <ToggleRow
              label="Blockchain certificate anchoring"
              description="Anchor verified credential hashes to Polygon Amoy when configured."
              checked={blockchainAnchoring}
              onChange={setBlockchainAnchoring}
            />
            <ToggleRow
              label="Maintenance mode"
              description="Pause student and teacher sign-in and API access. IAM accounts always retain full access."
              checked={maintenanceMode}
              onChange={setMaintenanceMode}
              tone="danger"
            />
          </div>

          {maintenanceMode ? (
            <div className="space-y-1.5 rounded-xl border border-house-red/30 bg-house-red/[0.05] p-3">
              <Label htmlFor="iam-cfg-maint-msg" className="text-xs text-house-red">
                Maintenance notice shown to users
              </Label>
              <Input
                id="iam-cfg-maint-msg"
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="Scheduled semester reset in progress. Back online in 15 minutes."
                className="bg-card text-xs"
              />
            </div>
          ) : null}
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          disabled={saveMutation.isPending}
          onClick={handleSaveGeneral}
        >
          <Check size={14} />
          <span>{saveMutation.isPending ? "Saving…" : "Save platform configuration"}</span>
        </Button>
      </div>

      {/* House Scoring Category Weights */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-sm font-semibold text-foreground">
              House scoring category weights
            </h3>
            <p className="mt-0.5 mb-0 text-xs text-muted-foreground">
              Adjust multiplier weights (0.00 to 1.00) used when calculating weighted house standings.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowWeights((prev) => !prev)}
          >
            <Sliders size={13} />
            <span>{showWeights ? "Hide weights" : "Edit category weights"}</span>
          </Button>
        </div>

        {showWeights ? (
          <div className="space-y-4 border-t border-border/70 pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.keys(data.defaultWeights).map((category) => (
                <div
                  key={category}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/20 px-3 py-2"
                >
                  <Label
                    htmlFor={`weight-${category}`}
                    className="truncate text-[11px] font-medium text-foreground"
                  >
                    {formatCategoryLabel(category)}
                  </Label>
                  <Input
                    id={`weight-${category}`}
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={weightsDraft[category] ?? data.defaultWeights[category] ?? 0}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setWeightsDraft((prev) => ({
                        ...prev,
                        [category]: Number.isFinite(num) ? num : 0,
                      }));
                    }}
                    className="h-8 w-20 bg-card text-right font-mono text-xs tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate({ resetWeights: true })}
              >
                <RotateCcw size={13} /> Reset default weights
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saveMutation.isPending}
                onClick={() =>
                  saveMutation.mutate({ categoryWeights: weightsDraft })
                }
              >
                <Check size={13} /> Save &amp; recalculate scores
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
