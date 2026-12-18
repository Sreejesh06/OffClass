import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  Alert02Icon,
  Award01Icon,
  CheckIcon,
  FileCheckIcon,
  Layers01Icon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserGroupIcon,
} from "@/components/icons/huge";
import {
  CopyButton,
  CryptidCipherLoader,
  HoldToConfirmButton,
  Two26ActionPill,
} from "@/components/opensourceui";
import { getHousePalette } from "@/lib/houses";
import { AestheticBackground } from "@/components/AestheticBackground";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import {
  AdminDisciplineTab,
  type DisciplineRecord,
} from "../components/AdminDisciplineTab";
import {
  AdminRubricTab,
  type RubricItem,
} from "../components/AdminRubricTab";
import { AdminImportTab } from "../components/AdminImportTab";
import { AdminParticipationTab } from "../components/AdminParticipationTab";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";

type AdminTabId =
  | "fulfillment"
  | "approvals"
  | "import"
  | "participation"
  | "discipline"
  | "moderation"
  | "risk"
  | "rubric"
  | "export";

interface RedemptionQueueItem {
  id: string;
  userId?: string;
  ticketCode?: string;
  createdAt: string;
  status?: string;
  user: {
    id?: string;
    name: string;
    house: string;
    email?: string;
    avatar?: string | null;
  };
  perkItem: {
    name: string;
    cost?: number;
  };
}

interface ApprovalQueueItem {
  id: string;
  userId?: string;
  studentId?: string;
  user?: { id?: string };
  type: string;
  studentName: string;
  studentHouse: string;
  targetHouse?: string;
  description: string;
  points?: number;
  pointsAwarded?: number;
  date: string;
  reason?: string;
}

interface ComplaintQueueItem {
  id: string;
  trackingCode: string;
  category: string;
  content: string;
  status: "SUBMITTED" | "UNDER_REVIEW" | "PUBLISHED" | "REJECTED" | string;
  attachments?: string[];
  reportedDay: string;
  adminNotes?: string | null;
}

interface AtRiskStudent {
  id: string;
  name: string;
  email?: string;
  house: string;
  points: number;
  reason?: string;
  lastActive: string | null;
}

interface AttachmentLightboxState {
  trackingCode: string;
  attachments: string[];
  index: number;
}

function HousePill({
  house,
  showDot = false,
}: {
  house?: string | null;
  showDot?: boolean;
}) {
  const palette = getHousePalette(house);
  if (!palette) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        {showDot ? (
          <span aria-hidden className="size-1.5 rounded-full bg-muted-foreground" />
        ) : null}
        <span>Unassigned</span>
      </span>
    );
  }

  return (
    <span
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.color,
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold"
    >
      {showDot ? (
        <span
          aria-hidden
          style={{ backgroundColor: palette.color }}
          className="size-1.5 rounded-full"
        />
      ) : null}
      <span>{palette.shortName}</span>
    </span>
  );
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "Never";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatSubmissionType(type: string): string {
  switch (type.toUpperCase()) {
    case "CERTIFICATE":
      return "Certificate";
    case "ACHIEVEMENT":
      return "Achievement";
    case "HOUSE_TRANSFER":
      return "House transfer";
    default: {
      const clean = type.replace(/_/g, " ").toLowerCase();
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    }
  }
}

function formatApprovalPoints(item: ApprovalQueueItem): string {
  if (typeof item.points === "number") return `+${item.points} pts`;
  if (typeof item.pointsAwarded === "number") return `+${item.pointsAwarded} pts`;
  switch (item.type.toUpperCase()) {
    case "CERTIFICATE":
      return "+100 pts";
    case "ACHIEVEMENT":
      return "+50 pts";
    case "HOUSE_TRANSFER":
      return "0 pts";
    default:
      return "—";
  }
}

function formatComplaintCategory(category: string): string {
  switch (category.toUpperCase()) {
    case "GRADING":
      return "Grading dispute";
    case "HARASSMENT":
      return "Harassment / safety";
    case "PLATFORM_BUG":
      return "Platform issue";
    case "OTHER":
      return "General concern";
    default: {
      const clean = category.replace(/_/g, " ").toLowerCase();
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    }
  }
}

function getComplaintStatusMeta(status: string): {
  label: string;
  classes: string;
} {
  switch (status.toUpperCase()) {
    case "SUBMITTED":
      return {
        label: "Submitted",
        classes: "border-house-red/25 bg-house-red/10 text-house-red",
      };
    case "UNDER_REVIEW":
      return {
        label: "In progress",
        classes: "border-accent-amber/25 bg-accent-amber/10 text-accent-amber",
      };
    case "PUBLISHED":
      return {
        label: "Resolved",
        classes: "border-house-green/25 bg-house-green/10 text-house-green",
      };
    case "REJECTED":
      return {
        label: "Rejected",
        classes: "border-border bg-secondary text-muted-foreground",
      };
    default:
      return {
        label: status.replace(/_/g, " ").toLowerCase(),
        classes: "border-border bg-secondary text-muted-foreground",
      };
  }
}

export function AdminDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTabId>("fulfillment");
  const [termResetName, setTermResetName] = useState("");
  const [isResettingTerm, setIsResettingTerm] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);
  const [resetErrorMsg, setResetErrorMsg] = useState<string | null>(null);
  const [expandedComplaint, setExpandedComplaint] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<AttachmentLightboxState | null>(null);
  const [isExporting, setIsExporting] = useState<"csv" | "json" | null>(null);
  const [exportErrorMsg, setExportErrorMsg] = useState<string | null>(null);

  // Faculty / Admin 2FA Enrollment State
  const [totpSetupData, setTotpSetupData] = useState<{
    secret: string;
    qrCodeUrl: string;
  } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [totpSetupStatus, setTotpSetupStatus] = useState<
    "idle" | "generating" | "verifying" | "enabled" | "error"
  >("idle");
  const [totpSetupMsg, setTotpSetupMsg] = useState<string | null>(null);

  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isAuthorized = user?.role === "ADMIN" || user?.role === "TEACHER";

  // 1. FULFILLMENT QUEUE
  const { data: fulfillments = [], isLoading: loadingFills } = useQuery<
    RedemptionQueueItem[]
  >({
    queryKey: ["admin-fulfillment"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/admin/redemptions");
      return (res.data.redemptions ?? []) as RedemptionQueueItem[];
    },
  });

  const fulfillMutation = useMutation({
    mutationFn: async ({
      redemptionId,
      action,
    }: {
      redemptionId: string;
      action: "fulfill" | "reject";
    }) => {
      await api.patch(`/admin/redemptions/${redemptionId}`, { action });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-fulfillment"] });
    },
  });

  // 2. POINT APPROVALS QUEUE
  const { data: approvalsData, isLoading: loadingApprovals } = useQuery({
    queryKey: ["admin-approvals"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/admin/approvals");
      return res.data;
    },
  });

  const approvals: ApprovalQueueItem[] = Array.isArray(approvalsData?.approvals)
    ? approvalsData.approvals
    : Array.isArray(approvalsData)
      ? approvalsData
      : [];

  // Bulk approval of imported achievements (the endpoint already accepts a list of ids).
  const [selectedApprovalIds, setSelectedApprovalIds] = useState<Set<string>>(new Set());
  const toggleApproval = (id: string) =>
    setSelectedApprovalIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const bulkApproveMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post("/admin/approve", { items: ids, action: "approve" });
    },
    onSuccess: () => {
      setSelectedApprovalIds(new Set());
      queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
    },
  });

  const achievementApprovalIds = approvals
    .filter((a) => a.type.toUpperCase() === "ACHIEVEMENT")
    .map((a) => a.id);

  const approveMutation = useMutation({
    mutationFn: async ({ id, approved }: { id: string; approved: boolean }) => {
      await api.post("/admin/approve", {
        items: [id],
        action: approved ? "approve" : "reject",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
    },
  });

  // 3. ZERO-KNOWLEDGE GRIEVANCES
  const { data: complaintsData, isLoading: loadingComplaints } = useQuery({
    queryKey: ["admin-complaints"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/complaints/admin");
      return res.data;
    },
  });

  const complaints: ComplaintQueueItem[] =
    (complaintsData?.complaints as ComplaintQueueItem[] | undefined) ?? [];

  const unresolvedComplaintsCount = useMemo(
    () =>
      complaints.filter(
        (c) => c.status === "SUBMITTED" || c.status === "UNDER_REVIEW",
      ).length,
    [complaints],
  );

  const complaintMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      adminNotes,
    }: {
      id: string;
      status: string;
      adminNotes: string;
    }) => {
      await api.patch(`/complaints/admin/${id}`, { status, adminNotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-complaints"] });
      setExpandedComplaint(null);
    },
  });

  // 4. AT-RISK STUDENTS
  const { data: riskData, isLoading: loadingRisk } = useQuery({
    queryKey: ["admin-risk"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/admin/students/at-risk");
      return res.data;
    },
  });

  const riskStudents: AtRiskStudent[] =
    (riskData?.students as AtRiskStudent[] | undefined) ?? [];

  // 5. DISCIPLINE & RUBRIC COUNTS (shared queryKeys with child tabs — zero duplicate requests)
  const { data: disciplineRecords = [] } = useQuery<DisciplineRecord[]>({
    queryKey: ["admin", "discipline"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/admin/discipline");
      return (res.data.records ?? []) as DisciplineRecord[];
    },
  });

  const { data: rubricItems = [] } = useQuery<RubricItem[]>({
    queryKey: ["admin", "rubric"],
    enabled: isAuthorized,
    queryFn: async () => {
      const res = await api.get("/admin/rubric");
      return (res.data.rubric ?? []) as RubricItem[];
    },
  });

  const handleApprove = (id: string, approved: boolean) => {
    approveMutation.mutate({ id, approved });
  };

  const handleSaveNotes = (id: string, newStatus: string) => {
    const fallbackNotes =
      complaints.find((item) => item.id === id)?.adminNotes ?? "";
    const adminNotes = editingNotes[id] ?? fallbackNotes;
    complaintMutation.mutate({ id, status: newStatus, adminNotes });
  };

  const handleInspectCertificate = async (certId: string) => {
    try {
      const res = await api.get(`/integrations/certs/${certId}/view`);
      if (res.data?.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Ignore if file was removed or storage is offline
    }
  };

  const escapeCsvCell = (raw: unknown): string => {
    const str = raw === null || raw === undefined ? "" : String(raw);
    const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(safeFormula)) {
      return `"${safeFormula.replace(/"/g, '""')}"`;
    }
    return safeFormula;
  };

  const handleExport = async (format: "csv" | "json") => {
    if (isExporting) return;
    setIsExporting(format);
    setExportErrorMsg(null);
    try {
      const res = await api.get(`/admin/export/students?format=${format}`);
      const dateStamp = new Date().toISOString().slice(0, 10);

      if (typeof res.data === "string" && format === "csv") {
        const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `cryptid-students-${dateStamp}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        return;
      }

      const rawStudents: Array<{
        id?: string;
        name?: string;
        email?: string;
        house?: string;
        points?: number;
        profileLinks?: Array<{
          provider: string;
          externalHandle: string;
          verified?: boolean;
        }>;
      }> = Array.isArray(res.data?.students) ? res.data.students : [];

      if (format === "json") {
        const blob = new Blob([JSON.stringify(rawStudents, null, 2)], {
          type: "application/json;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `cryptid-students-${dateStamp}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        return;
      }

      const headers = [
        "Student ID",
        "Name",
        "Email",
        "House",
        "Points",
        "GitHub",
        "HackTheBox",
        "Codeforces",
        "LeetCode",
        "TryHackMe",
        "GeeksforGeeks",
      ];

      const rows = rawStudents.map((s) => {
        const byProvider = new Map(
          (s.profileLinks ?? []).map((l) => [
            l.provider.toUpperCase(),
            l.externalHandle,
          ]),
        );
        return [
          s.id ?? "",
          s.name ?? "",
          s.email ?? "",
          s.house ?? "",
          s.points ?? 0,
          byProvider.get("GITHUB") ?? "",
          byProvider.get("HTB") ?? "",
          byProvider.get("CODEFORCES") ?? "",
          byProvider.get("LEETCODE") ?? "",
          byProvider.get("THM") ?? "",
          byProvider.get("GFG") ?? "",
        ]
          .map(escapeCsvCell)
          .join(",");
      });

      const csvContent = [headers.join(","), ...rows].join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `cryptid-students-${dateStamp}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setExportErrorMsg(
        maybeAxios?.response?.data?.error ??
          "Failed to generate student export. Please try again.",
      );
    } finally {
      setIsExporting(null);
    }
  };

  const handleStart2faSetup = async () => {
    setTotpSetupStatus("generating");
    setTotpSetupMsg(null);
    try {
      const res = await api.post("/auth/2fa/setup");
      setTotpSetupData(res.data as { secret: string; qrCodeUrl: string });
      setTotpSetupStatus("idle");
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setTotpSetupStatus("error");
      setTotpSetupMsg(
        maybeAxios?.response?.data?.error ?? "Could not start 2FA setup.",
      );
    }
  };

  const handleVerify2faSetup = async () => {
    const cleaned = totpVerifyCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setTotpSetupStatus("error");
      setTotpSetupMsg("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setTotpSetupStatus("verifying");
    setTotpSetupMsg(null);
    try {
      await api.post("/auth/2fa/verify-setup", { code: cleaned });
      setTotpSetupStatus("enabled");
      setTotpSetupData(null);
      setTotpVerifyCode("");
      setTotpSetupMsg("Two-factor authentication is now enabled on your account.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setTotpSetupStatus("error");
      setTotpSetupMsg(
        maybeAxios?.response?.data?.error ?? "Invalid 6-digit verification code.",
      );
    }
  };

  const handleTermReset = async () => {
    const trimmed = termResetName.trim();
    if (!trimmed || isResettingTerm) return;

    setResetErrorMsg(null);
    setResetSuccessMsg(null);
    try {
      setIsResettingTerm(true);
      const res = await api.post("/admin/term/reset", { termName: trimmed });
      setResetSuccessMsg(
        `Snapshot saved under "${res.data.termName}". Live points reset to 0 across ${res.data.affectedStudents} student accounts.`,
      );
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      setTermResetName("");
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setResetErrorMsg(
        maybeAxios.response?.data?.error ??
          "Semester term reset failed. Verify server connectivity and try again.",
      );
    } finally {
      setIsResettingTerm(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="mx-auto my-12 max-w-lg px-4 font-sans">
        <div className="overflow-hidden rounded-[28px] border border-border bg-card text-center shadow-sm">
          <div className="relative overflow-hidden border-b border-white/10 bg-[#0B0A09] px-8 py-8 text-[#F4EFEA]">
            <AestheticBackground variant="hero" />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] text-[#E06B60]">
                <ShieldCheckIcon size={24} />
              </div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6CFC7]">
                Department Command
              </span>
              <h1 className="mt-2 m-0 font-display-condensed text-3xl font-bold tracking-tight text-[#F4EFEA] sm:text-4xl">
                Access <span className="italic text-[#F4EFEA]/85">restricted</span>.
              </h1>
            </div>
          </div>
          <div className="flex flex-col items-center gap-5 p-8">
            <p className="m-0 text-sm text-muted-foreground [text-wrap:pretty]">
              Faculty or administrator credentials are required to open Department Command.
            </p>
            <Two26ActionPill to="/" variant="ink" size="sm">
              Return home
            </Two26ActionPill>
          </div>
        </div>
      </div>
    );
  }

  const tabs: ReadonlyArray<{
    id: AdminTabId;
    label: string;
    count: number;
    urgent: boolean;
    icon: ReactNode;
  }> = [
    {
      id: "fulfillment",
      label: "Fulfillment",
      count: fulfillments.length,
      urgent: fulfillments.length > 0,
      icon: <Award01Icon size={15} />,
    },
    {
      id: "approvals",
      label: "Point approvals",
      count: approvals.length,
      urgent: approvals.length > 0,
      icon: <CheckIcon size={15} />,
    },
    {
      id: "import",
      label: "Import sheet",
      count: 0,
      urgent: false,
      icon: <FileSpreadsheet size={15} />,
    },
    {
      id: "participation",
      label: "Participation",
      count: 0,
      urgent: false,
      icon: <UserGroupIcon size={15} />,
    },
    {
      id: "discipline",
      label: "Discipline",
      count: disciplineRecords.length,
      urgent: false,
      icon: <Alert02Icon size={15} />,
    },
    {
      id: "moderation",
      label: "Grievances",
      count: unresolvedComplaintsCount,
      urgent: unresolvedComplaintsCount > 0,
      icon: <FileCheckIcon size={15} />,
    },
    {
      id: "risk",
      label: "At-risk",
      count: riskStudents.length,
      urgent: riskStudents.length > 0,
      icon: <UserGroupIcon size={15} />,
    },
    {
      id: "rubric",
      label: "Points rubric",
      count: rubricItems.length,
      urgent: false,
      icon: <SlidersHorizontalIcon size={15} />,
    },
    {
      id: "export",
      label: "Export & term",
      count: user?.role === "ADMIN" ? 2 : 1,
      urgent: false,
      icon: <Layers01Icon size={15} />,
    },
  ];

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    let nextIndex = index;
    if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    } else if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    }
    const nextTab = tabs[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.id);
      tabButtonRefs.current[nextIndex]?.focus();
    }
  };

  const kpiCards: ReadonlyArray<{
    id: AdminTabId;
    label: string;
    value: number;
    hint: string;
    highlight: boolean;
  }> = [
    {
      id: "fulfillment",
      label: "Pending redemptions",
      value: fulfillments.length,
      hint: "Perks awaiting sign-off",
      highlight: fulfillments.length > 0,
    },
    {
      id: "approvals",
      label: "Pending point proofs",
      value: approvals.length,
      hint: "Certs, wins & transfers",
      highlight: approvals.length > 0,
    },
    {
      id: "moderation",
      label: "Unresolved grievances",
      value: unresolvedComplaintsCount,
      hint: `${complaints.length} total logged`,
      highlight: unresolvedComplaintsCount > 0,
    },
    {
      id: "risk",
      label: "Inactive / at-risk students",
      value: riskStudents.length,
      hint: "21+ days since last login",
      highlight: riskStudents.length > 0,
    },
  ];

  const currentAttachment =
    lightbox && lightbox.attachments[lightbox.index]
      ? lightbox.attachments[lightbox.index]
      : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 font-sans">
      {/* Architectural Obsidian Command Header */}
      <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0A09] px-6 py-8 text-[#F4EFEA] sm:px-10 sm:py-10">
        <AestheticBackground variant="hero" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0A09]/72 via-[#0B0A09]/38 to-transparent"
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-[#D6CFC7] uppercase">
                <ShieldCheckIcon size={14} className="shrink-0 text-[#FF7A38]" />
                SECE Cybersecurity &middot; Department Command
              </span>
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#F4EFEA]">
                {user?.role === "ADMIN" ? "Admin access" : "Faculty access"}
              </span>
            </div>
            <h1 className="m-0 font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA] sm:text-5xl">
              Faculty <span className="italic text-[#F4EFEA]/85">operations</span>.
            </h1>
            <p className="m-0 max-w-[64ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
              Verify student proof-of-work submissions, fulfill perk redemptions, respond to zero-knowledge grievances, and check in on inactive cohorts.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => void handleExport("csv")}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F4EFEA] px-5 py-2.5 font-sans text-sm font-semibold text-[#100F0E] transition-[opacity,transform] duration-150 hover-fine:hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Download size={14} strokeWidth={2.3} />
              <span>
                {isExporting === "csv" ? "Generating CSV…" : "Export student CSV"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Hairline-Divided KPI Summary Strip */}
      <section
        aria-label="Operational queue summary"
        className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        {kpiCards.map((kpi) => {
          const isSelected = activeTab === kpi.id;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setActiveTab(kpi.id)}
              className={cn(
                "relative flex cursor-pointer flex-col items-start justify-between gap-2.5 p-5 text-left outline-none transition-colors duration-100",
                "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5400]/55",
                isSelected
                  ? "bg-secondary/55"
                  : "hover-fine:hover:bg-secondary/35",
              )}
            >
              {isSelected ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#FF5400]"
                />
              ) : null}
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {kpi.label}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    kpi.highlight ? "bg-[#FF5400]" : "bg-border",
                  )}
                />
              </div>
              <div className="flex w-full items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {kpi.value}
                </span>
                <span className="truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                  {kpi.hint}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* 7 Operational Tabs (100+/day gate: instant state + 100ms color transition only) */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Department command queues"
          className="inline-flex min-w-full items-center gap-1 rounded-2xl border border-border bg-secondary/80 p-1 sm:min-w-0"
        >
          {tabs.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[index] = el;
                }}
                id={`admin-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`admin-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap outline-none transition-colors duration-100 sm:text-sm",
                  "focus-visible:ring-2 focus-visible:ring-[#FF5400]/45",
                  isActive
                    ? "border border-border/80 bg-card text-foreground shadow-matte-sm"
                    : "border border-transparent text-muted-foreground hover-fine:hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "shrink-0",
                    isActive ? "text-[#FF5400]" : "text-muted-foreground",
                  )}
                >
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold tabular-nums",
                    isActive && tab.urgent
                      ? "bg-[#FF5400] text-white"
                      : tab.urgent
                        ? "bg-[#FF5400]/14 text-[#C2410C] dark:text-[#FF7A38]"
                        : "bg-background/80 text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Operational Panel Surface */}
      <section
        id={`admin-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${activeTab}`}
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-matte-sm"
      >
        {/* 1. FULFILLMENT QUEUE */}
        {activeTab === "fulfillment" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Perk fulfillment queue
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Issue approved OD passes, CTF priority slots, or department merch and mark each claim fulfilled.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {fulfillments.length} pending
              </span>
            </div>

            {loadingFills ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Fulfillment Queue"
                  phrases={[
                    "Loading fulfillment queue…",
                    "Checking pending perk claims…",
                  ]}
                />
              </div>
            ) : fulfillments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <Award01Icon size={20} />
                </div>
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  Fulfillment queue is clear
                </h3>
                <p className="m-0 max-w-sm text-xs text-muted-foreground">
                  Every redeemed student perk has been delivered and signed off.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-secondary/30">
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Perk item
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Student
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Ticket code
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Cost
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Requested
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {fulfillments.map((f) => {
                      const studentId = f.userId ?? f.user?.id;
                      const isRowPending =
                        fulfillMutation.isPending &&
                        fulfillMutation.variables?.redemptionId === f.id;
                      const isFulfillingRow =
                        isRowPending &&
                        fulfillMutation.variables?.action === "fulfill";
                      const isRejectingRow =
                        isRowPending &&
                        fulfillMutation.variables?.action === "reject";

                      return (
                        <tr
                          key={f.id}
                          className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/35"
                        >
                          <td className="px-4 py-3.5">
                            <div className="text-sm font-semibold text-foreground">
                              {f.perkItem?.name}
                            </div>
                            <span className="mt-0.5 inline-flex items-center rounded-md border border-border bg-secondary/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                              Catalogue perk
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              {f.user?.avatar ? (
                                <img
                                  src={f.user.avatar}
                                  alt={f.user.name}
                                  className="size-7 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-secondary font-mono text-xs font-semibold text-foreground">
                                  {(f.user?.name ?? "?").charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                {studentId ? (
                                  <Link
                                    to={`/profile/${studentId}`}
                                    className="inline-flex items-center gap-1 text-sm font-medium text-foreground transition-colors duration-100 hover-fine:hover:text-[#FF5400] hover-fine:hover:underline"
                                  >
                                    <span>{f.user?.name}</span>
                                    <ArrowUpRight
                                      size={13}
                                      className="text-muted-foreground"
                                    />
                                  </Link>
                                ) : (
                                  <div className="text-sm font-medium text-foreground">
                                    {f.user?.name}
                                  </div>
                                )}
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <HousePill house={f.user?.house} showDot />
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            {f.ticketCode ? (
                              <span className="inline-flex rounded-md border border-border bg-background px-2 py-0.5 font-mono text-xs text-foreground tabular-nums">
                                {f.ticketCode.slice(0, 10).toUpperCase()}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full border border-accent-amber/25 bg-accent-amber/10 px-2 py-0.5 text-xs font-medium text-accent-amber">
                                Awaiting delivery
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 font-mono text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                            {typeof f.perkItem?.cost === "number"
                              ? `${f.perkItem.cost} pts`
                              : "—"}
                          </td>

                          <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatShortDate(f.createdAt)}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                loading={isFulfillingRow}
                                disabled={fulfillMutation.isPending}
                                onClick={() =>
                                  fulfillMutation.mutate({
                                    redemptionId: f.id,
                                    action: "fulfill",
                                  })
                                }
                                className="bg-house-green text-white hover-fine:hover:opacity-92"
                              >
                                <span>
                                  {isFulfillingRow
                                    ? "Fulfilling…"
                                    : "✓ Mark fulfilled"}
                                </span>
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                loading={isRejectingRow}
                                disabled={fulfillMutation.isPending}
                                onClick={() =>
                                  fulfillMutation.mutate({
                                    redemptionId: f.id,
                                    action: "reject",
                                  })
                                }
                              >
                                <span>
                                  {isRejectingRow ? "Refunding…" : "✕ Reject"}
                                </span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* 2. POINT APPROVALS QUEUE */}
        {activeTab === "approvals" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Point proof approvals
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Verify uploaded certificates, competition placements, and house transfer petitions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {achievementApprovalIds.length > 0 ? (
                  <>
                    <label className="flex items-center gap-1.5 text-xs text-foreground">
                      <input
                        type="checkbox"
                        aria-label="Select all achievements"
                        checked={
                          achievementApprovalIds.length > 0 &&
                          achievementApprovalIds.every((id) => selectedApprovalIds.has(id))
                        }
                        onChange={(e) =>
                          setSelectedApprovalIds(
                            e.target.checked ? new Set(achievementApprovalIds) : new Set(),
                          )
                        }
                      />
                      Select all achievements
                    </label>
                    <button
                      type="button"
                      disabled={selectedApprovalIds.size === 0 || bulkApproveMutation.isPending}
                      onClick={() => bulkApproveMutation.mutate([...selectedApprovalIds])}
                      className="inline-flex cursor-pointer items-center rounded-lg bg-[#FF5400] px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {bulkApproveMutation.isPending
                        ? "Approving…"
                        : `Approve selected (${selectedApprovalIds.size})`}
                    </button>
                  </>
                ) : null}
                <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                  {approvals.length} awaiting review
                </span>
              </div>
            </div>

            {loadingApprovals ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Approvals Queue"
                  phrases={[
                    "Loading point submissions…",
                    "Verifying pending proofs…",
                  ]}
                />
              </div>
            ) : approvals.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <CheckIcon size={20} />
                </div>
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  All submissions reviewed
                </h3>
                <p className="m-0 max-w-sm text-xs text-muted-foreground">
                  No pending certificates, CTF wins, or house transfer requests require sign-off.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-secondary/30">
                      <th className="w-8 px-4 py-3">
                        <span className="sr-only">Select</span>
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Student
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Submission
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Type
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Points
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Submitted
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvals.map((a) => {
                      const studentId = a.userId ?? a.studentId ?? a.user?.id;
                      const isRowMutating =
                        approveMutation.isPending &&
                        approveMutation.variables?.id === a.id;

                      return (
                        <tr
                          key={a.id}
                          className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/35"
                        >
                          <td className="px-4 py-3.5">
                            {a.type.toUpperCase() === "ACHIEVEMENT" ? (
                              <input
                                type="checkbox"
                                aria-label={`Select ${a.studentName}: ${a.description}`}
                                checked={selectedApprovalIds.has(a.id)}
                                onChange={() => toggleApproval(a.id)}
                              />
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col gap-1">
                              {studentId ? (
                                <Link
                                  to={`/profile/${studentId}`}
                                  className="inline-flex w-fit items-center gap-1 text-sm font-medium text-foreground transition-colors duration-100 hover-fine:hover:text-[#FF5400] hover-fine:hover:underline"
                                >
                                  <span>{a.studentName}</span>
                                  <ArrowUpRight
                                    size={13}
                                    className="text-muted-foreground"
                                  />
                                </Link>
                              ) : (
                                <span className="text-sm font-medium text-foreground">
                                  {a.studentName}
                                </span>
                              )}

                              <div className="flex flex-wrap items-center gap-1">
                                <HousePill house={a.studentHouse} showDot />
                                {a.targetHouse ? (
                                  <>
                                    <span className="text-xs text-muted-foreground">
                                      →
                                    </span>
                                    <HousePill house={a.targetHouse} />
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="m-0 max-w-md text-sm text-foreground [text-wrap:pretty]">
                              {a.description}
                            </p>
                            {a.type.toUpperCase() === "CERTIFICATE" ? (
                              <button
                                type="button"
                                onClick={() => void handleInspectCertificate(a.id)}
                                className="mt-1 inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#C2410C] dark:text-[#FF7A38] hover-fine:hover:underline"
                              >
                                <span>Inspect uploaded file</span>
                                <ExternalLink size={11} />
                              </button>
                            ) : null}
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-foreground">
                              {formatSubmissionType(a.type)}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 font-mono text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                            {formatApprovalPoints(a)}
                          </td>

                          <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatShortDate(a.date)}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                loading={
                                  isRowMutating &&
                                  Boolean(approveMutation.variables?.approved)
                                }
                                disabled={approveMutation.isPending}
                                onClick={() => handleApprove(a.id, true)}
                                className="border-house-green/30 bg-house-green/12 text-house-green hover-fine:hover:bg-house-green hover-fine:hover:text-white"
                              >
                                {isRowMutating &&
                                approveMutation.variables?.approved
                                  ? "Approving…"
                                  : "✓ Approve"}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                loading={
                                  isRowMutating &&
                                  !approveMutation.variables?.approved
                                }
                                disabled={approveMutation.isPending}
                                onClick={() => handleApprove(a.id, false)}
                              >
                                {isRowMutating &&
                                !approveMutation.variables?.approved
                                  ? "Rejecting…"
                                  : "✕ Reject"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* 3. DISCIPLINE TAB */}
        {activeTab === "discipline" ? (
          <div className="p-5 sm:p-6">
            <AdminDisciplineTab />
          </div>
        ) : null}

        {/* 4. ZERO-KNOWLEDGE GRIEVANCES MODERATION */}
        {activeTab === "moderation" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Zero-knowledge grievances
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Identity-free student reports bucketed by day. Response notes publish strictly to the anonymous tracking key.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {unresolvedComplaintsCount} open · {complaints.length} total
              </span>
            </div>

            {loadingComplaints ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Zero-Knowledge Vault"
                  phrases={[
                    "Loading anonymous grievances…",
                    "Reading day-bucketed queue…",
                  ]}
                />
              </div>
            ) : complaints.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <FileCheckIcon size={20} />
                </div>
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  No grievances filed
                </h3>
                <p className="m-0 max-w-sm text-xs text-muted-foreground">
                  Zero anonymous complaints are currently awaiting faculty review.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {complaints.map((c) => {
                  const isExpanded = expandedComplaint === c.id;
                  const statusMeta = getComplaintStatusMeta(c.status);
                  const attachments = Array.isArray(c.attachments)
                    ? c.attachments.filter(
                        (src): src is string =>
                          typeof src === "string" && src.trim().length > 0,
                      )
                    : [];
                  const noteValue = editingNotes[c.id] ?? c.adminNotes ?? "";

                  return (
                    <div key={c.id} className="flex flex-col">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          if (isExpanded) {
                            setExpandedComplaint(null);
                          } else {
                            setExpandedComplaint(c.id);
                            if (editingNotes[c.id] === undefined) {
                              setEditingNotes((prev) => ({
                                ...prev,
                                [c.id]: c.adminNotes ?? "",
                              }));
                            }
                          }
                        }}
                        className={cn(
                          "flex w-full cursor-pointer flex-wrap items-center gap-3 px-5 py-3.5 text-left outline-none transition-colors duration-100",
                          "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5400]/45",
                          isExpanded
                            ? "bg-secondary/65"
                            : "hover-fine:hover:bg-secondary/35",
                        )}
                      >
                        <span className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                          {c.trackingCode}
                        </span>

                        <span className="inline-flex items-center rounded-full border border-[#FF5400]/25 bg-[#FF5400]/10 px-2.5 py-0.5 text-xs font-medium text-[#C2410C] dark:text-[#FF7A38]">
                          {formatComplaintCategory(c.category)}
                        </span>

                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {formatShortDate(c.reportedDay)}
                        </span>

                        {attachments.length > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                            <ImageIcon size={12} />
                            <span>{attachments.length}</span>
                          </span>
                        ) : null}

                        <span className="hidden max-w-md truncate text-xs text-muted-foreground lg:inline">
                          {c.content}
                        </span>

                        <div className="ml-auto flex items-center gap-2.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                              statusMeta.classes,
                            )}
                          >
                            {statusMeta.label}
                          </span>
                          <ChevronDown
                            size={16}
                            className={cn(
                              "text-muted-foreground",
                              isExpanded && "rotate-180 text-foreground",
                            )}
                          />
                        </div>
                      </button>

                      {isExpanded ? (
                        <div className="flex flex-col gap-5 border-t border-border bg-secondary/25 p-5 sm:p-6">
                          {/* Submitted statement */}
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-muted-foreground">
                                Submitted statement
                              </span>
                              <CopyButton
                                value={c.trackingCode}
                                label="Copy tracking key"
                                size="sm"
                                variant="default"
                              />
                            </div>
                            <div className="rounded-xl border border-border bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                              {c.content}
                            </div>
                          </div>

                          {/* Evidence attachments with click-to-expand preview */}
                          {attachments.length > 0 ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-muted-foreground">
                                  Attached evidence
                                </span>
                                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                  {attachments.length}{" "}
                                  {attachments.length === 1 ? "image" : "images"} · click to expand
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                                {attachments.map((src, idx) => (
                                  <button
                                    key={`${c.id}-att-${idx}`}
                                    type="button"
                                    onClick={() =>
                                      setLightbox({
                                        trackingCode: c.trackingCode,
                                        attachments,
                                        index: idx,
                                      })
                                    }
                                    className="group relative aspect-video cursor-pointer overflow-hidden rounded-xl border border-border bg-card text-left outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-[#FF5400]/45 hover-fine:hover:border-[#FF5400]/60"
                                  >
                                    <img
                                      src={src}
                                      alt={`Grievance ${c.trackingCode} attachment ${idx + 1}`}
                                      loading="lazy"
                                      className="size-full object-cover"
                                    />
                                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2 py-0.5 font-mono text-[10px] font-medium text-ink-foreground tabular-nums">
                                      <span>#{idx + 1}</span>
                                      <span>Expand</span>
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          {/* Admin response notes */}
                          <div className="space-y-2">
                            <Label htmlFor={`complaint-notes-${c.id}`}>
                              Faculty response notes (visible via student tracking key)
                            </Label>
                            <Textarea
                              id={`complaint-notes-${c.id}`}
                              rows={3}
                              value={noteValue}
                              onChange={(e) =>
                                setEditingNotes({
                                  ...editingNotes,
                                  [c.id]: e.target.value,
                                })
                              }
                              placeholder="Document action taken, investigation status, or resolution steps…"
                              className="min-h-24 bg-card"
                            />
                          </div>

                          {/* Moderation action bar */}
                          <div className="flex flex-wrap items-center justify-end gap-2.5">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              loading={
                                complaintMutation.isPending &&
                                complaintMutation.variables?.id === c.id &&
                                complaintMutation.variables?.status === "REJECTED"
                              }
                              disabled={complaintMutation.isPending}
                              onClick={() => handleSaveNotes(c.id, "REJECTED")}
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={
                                complaintMutation.isPending &&
                                complaintMutation.variables?.id === c.id &&
                                complaintMutation.variables?.status === "UNDER_REVIEW"
                              }
                              disabled={complaintMutation.isPending}
                              onClick={() =>
                                handleSaveNotes(c.id, "UNDER_REVIEW")
                              }
                            >
                              Save in progress
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              loading={
                                complaintMutation.isPending &&
                                complaintMutation.variables?.id === c.id &&
                                complaintMutation.variables?.status === "PUBLISHED"
                              }
                              disabled={complaintMutation.isPending}
                              onClick={() => handleSaveNotes(c.id, "PUBLISHED")}
                              className="bg-house-green text-white hover-fine:hover:opacity-92"
                            >
                              Publish resolution
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* 5. AT-RISK STUDENTS */}
        {activeTab === "risk" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  At-risk student check-in
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Students with 21+ days since last login. Open their dossier or copy their email to check in early.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {riskStudents.length} inactive
              </span>
            </div>

            {loadingRisk ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Cohort Telemetry"
                  phrases={[
                    "Checking cohort sign-in activity…",
                    "Flagging 21+ day inactive accounts…",
                  ]}
                />
              </div>
            ) : riskStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <UserGroupIcon size={20} />
                </div>
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  No inactive students flagged
                </h3>
                <p className="m-0 max-w-sm text-xs text-muted-foreground">
                  Every student account has signed in within the past 21 days.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-secondary/30">
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Student
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        House
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Points
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Inactivity signal
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Last active
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {riskStudents.map((student) => (
                      <tr
                        key={student.id}
                        className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/35"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col">
                            <Link
                              to={`/profile/${student.id}`}
                              className="w-fit text-sm font-medium text-foreground transition-colors duration-100 hover-fine:hover:text-[#FF5400] hover-fine:hover:underline"
                            >
                              {student.name}
                            </Link>
                            {student.email ? (
                              <span className="font-mono text-xs text-muted-foreground">
                                {student.email}
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <HousePill house={student.house} showDot />
                        </td>

                        <td className="px-4 py-3.5 font-mono text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                          {student.points} pts
                        </td>

                        <td className="px-4 py-3.5 text-xs text-muted-foreground tabular-nums">
                          {student.reason ?? "Inactive 21+ days"}
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatShortDate(student.lastActive)}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {student.email ? (
                              <CopyButton
                                value={student.email}
                                label="Copy email"
                                size="sm"
                                variant="default"
                              />
                            ) : null}
                            <Link
                              to={`/profile/${student.id}`}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors duration-100 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary"
                            >
                              <span>View dossier ↗</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* IMPORT PARTICIPATION SHEET */}
        {activeTab === "import" ? (
          <div className="p-5 sm:p-6">
            <AdminImportTab />
          </div>
        ) : null}

        {/* PARTICIPATION TRACKER */}
        {activeTab === "participation" ? (
          <div className="p-5 sm:p-6">
            <AdminParticipationTab />
          </div>
        ) : null}

        {/* 6. POINTS RUBRIC TAB */}
        {activeTab === "rubric" ? (
          <div className="p-5 sm:p-6">
            <AdminRubricTab />
          </div>
        ) : null}

        {/* 7. EXPORT & SEMESTER TERM RESET */}
        {activeTab === "export" ? (
          <div className="flex flex-col gap-6 p-5 sm:p-8">
            {/* Accreditation Records Export */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-secondary/35 p-6 lg:flex-row lg:items-center">
              <div className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold tracking-widest text-[#C2410C] dark:text-[#FF7A38] uppercase">
                  Accreditation & audit export
                </span>
                <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
                  Department student standings report
                </h2>
                <p className="m-0 max-w-[60ch] text-sm text-muted-foreground [text-wrap:pretty]">
                  Download current student point totals, house assignments, and verified GitHub, HackTheBox, and Codeforces handles for department accreditation review. Every export is recorded in the forensic audit log.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  loading={isExporting === "json"}
                  disabled={isExporting !== null}
                  onClick={() => void handleExport("json")}
                >
                  <Download size={15} />
                  <span>
                    {isExporting === "json" ? "Exporting…" : "Export JSON"}
                  </span>
                </Button>
                <Two26ActionPill
                  variant="ink"
                  size="md"
                  loading={isExporting === "csv"}
                  disabled={isExporting !== null}
                  icon={<Download size={14} strokeWidth={2.3} />}
                  onClick={() => void handleExport("csv")}
                >
                  {isExporting === "csv"
                    ? "Generating CSV…"
                    : "Download CSV report"}
                </Two26ActionPill>
              </div>
            </div>

            {exportErrorMsg ? (
              <div
                role="alert"
                className="rounded-xl border border-house-red/30 bg-house-red/10 px-4 py-2.5 text-xs font-medium text-house-red"
              >
                {exportErrorMsg}
              </div>
            ) : null}

            {/* Faculty & Admin Two-Factor Authentication (TOTP) Security */}
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-secondary/25 p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-base font-semibold text-foreground">
                      Authenticator two-factor security (TOTP)
                    </h3>
                    {user?.isTotpEnabled || totpSetupStatus === "enabled" ? (
                      <span className="inline-flex rounded-full border border-house-green/30 bg-house-green/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-house-green uppercase">
                        ✓ Active
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground uppercase">
                        Recommended for staff
                      </span>
                    )}
                  </div>
                  <p className="m-0 max-w-[62ch] text-sm text-muted-foreground [text-wrap:pretty]">
                    Protect point approvals, perk fulfillments, and grievance moderation with a 6-digit authenticator code at sign-in.
                  </p>
                </div>

                {!user?.isTotpEnabled &&
                totpSetupStatus !== "enabled" &&
                !totpSetupData ? (
                  <Button
                    type="button"
                    variant="outline"
                    loading={totpSetupStatus === "generating"}
                    disabled={totpSetupStatus === "generating"}
                    onClick={() => void handleStart2faSetup()}
                    className="w-fit shrink-0"
                  >
                    <span>
                      {totpSetupStatus === "generating"
                        ? "Generating QR…"
                        : "Set up authenticator 2FA"}
                    </span>
                  </Button>
                ) : null}
              </div>

              {totpSetupData ? (
                <div className="grid grid-cols-1 items-center gap-5 border-t border-border pt-4 md:grid-cols-12">
                  <div className="flex justify-center md:col-span-4">
                    <div className="rounded-2xl border border-border bg-white p-3">
                      <img
                        src={totpSetupData.qrCodeUrl}
                        alt="Scan this QR code in Google Authenticator, Authy, or 1Password"
                        className="size-40 object-contain"
                      />
                    </div>
                  </div>
                  <div className="space-y-3 md:col-span-8">
                    <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                      Scan the QR code in any TOTP authenticator app (or enter the manual setup key below), then confirm the 6-digit code to activate 2FA.
                    </p>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 font-mono text-xs">
                      <code className="truncate text-foreground select-all">
                        {totpSetupData.secret}
                      </code>
                      <CopyButton
                        value={totpSetupData.secret}
                        size="sm"
                        label="Copy key"
                        copiedLabel="Copied"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={totpVerifyCode}
                        onChange={(e) =>
                          setTotpVerifyCode(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="6-digit code"
                        aria-label="6-digit authenticator verification code"
                        className="w-36 bg-card font-mono text-sm tracking-widest tabular-nums"
                      />
                      <Button
                        type="button"
                        loading={totpSetupStatus === "verifying"}
                        disabled={
                          totpSetupStatus === "verifying" ||
                          totpVerifyCode.length !== 6
                        }
                        onClick={() => void handleVerify2faSetup()}
                        className="bg-house-green text-white hover-fine:hover:opacity-92"
                      >
                        <span>
                          {totpSetupStatus === "verifying"
                            ? "Verifying…"
                            : "Enable 2FA"}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setTotpSetupData(null);
                          setTotpVerifyCode("");
                          setTotpSetupMsg(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              {totpSetupMsg ? (
                <div
                  role={totpSetupStatus === "error" ? "alert" : "status"}
                  className={cn(
                    "rounded-xl border px-4 py-2.5 text-xs font-medium",
                    totpSetupStatus === "error"
                      ? "border-house-red/30 bg-house-red/10 text-house-red"
                      : "border-house-green/30 bg-house-green/10 text-house-green",
                  )}
                >
                  {totpSetupMsg}
                </div>
              ) : null}
            </div>

            {/* Semester Term Reset (ADMIN only) */}
            {user?.role === "ADMIN" ? (
              <div className="flex flex-col gap-5 rounded-2xl border border-house-red/25 bg-house-red/[0.04] p-6">
                <div className="flex items-start gap-3.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-house-red/25 bg-house-red/10 text-house-red">
                    <RotateCcw size={18} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="m-0 text-base font-semibold text-foreground">
                        Semester term reset
                      </h3>
                      <span className="inline-flex rounded-full border border-house-red/25 bg-house-red/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-house-red uppercase">
                        Admin only · Deliberate hold
                      </span>
                    </div>
                    <p className="m-0 max-w-[65ch] text-sm text-muted-foreground [text-wrap:pretty]">
                      Archives overall and per-house standings into a permanent snapshot, resets live term points to 0 for incoming cohorts, and clears Redis leaderboard sets. Anchored certificates and verified achievements remain permanently on student dossiers.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 border-t border-border/70 pt-4 md:flex-row md:items-end md:justify-between">
                  <div className="w-full max-w-sm space-y-1.5">
                    <Label htmlFor="semester-reset-label">
                      Archive snapshot label
                    </Label>
                    <Input
                      id="semester-reset-label"
                      type="text"
                      placeholder="e.g. Spring 2026"
                      value={termResetName}
                      onChange={(e) => {
                        setTermResetName(e.target.value);
                        if (resetErrorMsg) setResetErrorMsg(null);
                      }}
                      className="bg-card"
                    />
                  </div>

                  <div className="flex flex-col items-start gap-1.5 md:items-end">
                    <HoldToConfirmButton
                      variant="destructive"
                      holdDurationMs={1500}
                      disabled={
                        isResettingTerm || termResetName.trim().length === 0
                      }
                      label={
                        isResettingTerm
                          ? "Resetting semester…"
                          : "Hold 1.5s to reset semester"
                      }
                      holdingLabel="Keep holding to snapshot & reset…"
                      confirmedLabel="Semester reset complete"
                      onConfirm={() => {
                        void handleTermReset();
                      }}
                    />
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {termResetName.trim().length === 0
                        ? "Enter a snapshot label above to unlock"
                        : `Ready to snapshot "${termResetName.trim()}" · 1.5s hold required`}
                    </span>
                  </div>
                </div>

                {resetSuccessMsg ? (
                  <div
                    role="status"
                    className="rounded-xl border border-house-green/30 bg-house-green/10 px-4 py-2.5 text-xs font-medium text-house-green tabular-nums"
                  >
                    {resetSuccessMsg}
                  </div>
                ) : null}

                {resetErrorMsg ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-house-red/30 bg-house-red/10 px-4 py-2.5 text-xs font-medium text-house-red"
                  >
                    {resetErrorMsg}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Grievance Attachment Lightbox Dialog */}
      <Dialog
        open={Boolean(lightbox)}
        onOpenChange={(open) => {
          if (!open) setLightbox(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl border-border bg-popover text-popover-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-sans text-base">
              <span>Evidence attachment</span>
              {lightbox ? (
                <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                  {lightbox.trackingCode} · {lightbox.index + 1} /{" "}
                  {lightbox.attachments.length}
                </span>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              Submitted anonymously with zero metadata correlation.
            </DialogDescription>
          </DialogHeader>

          {currentAttachment ? (
            <div className="flex max-h-[68vh] items-center justify-center overflow-hidden rounded-xl border border-border bg-background p-2">
              <img
                src={currentAttachment}
                alt={`Evidence ${lightbox ? lightbox.index + 1 : 1}`}
                className="max-h-[64vh] w-auto rounded-lg object-contain"
              />
            </div>
          ) : null}

          <DialogFooter className="sm:justify-between">
            <div className="flex items-center gap-2">
              {lightbox && lightbox.attachments.length > 1 ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={lightbox.index === 0}
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? { ...prev, index: Math.max(0, prev.index - 1) }
                          : null,
                      )
                    }
                  >
                    <ChevronLeft size={14} />
                    <span>Previous</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      lightbox.index >= lightbox.attachments.length - 1
                    }
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: Math.min(
                                prev.attachments.length - 1,
                                prev.index + 1,
                              ),
                            }
                          : null,
                      )
                    }
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </Button>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {currentAttachment ? (
                <a
                  href={currentAttachment}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors duration-100 hover-fine:hover:bg-secondary"
                >
                  <span>Open raw</span>
                  <ExternalLink size={12} />
                </a>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLightbox(null)}
              >
                Close
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminDashboard;
