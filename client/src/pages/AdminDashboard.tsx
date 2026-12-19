import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  Image as ImageIcon,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  deriveStudentBatch,
  formatBatchBadge,
  YEAR_OF_STUDY_OPTIONS,
  type YearOfStudyFilter,
} from "shared";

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
import { AdminRubricTab } from "../components/AdminRubricTab";
import { AdminImportTab } from "../components/AdminImportTab";
import { AdminParticipationTab } from "../components/AdminParticipationTab";
import { AdminIamTab } from "../components/AdminIamTab";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";

type AdminTabId =
  | "iam"
  | "fulfillment"
  | "approvals"
  | "directory"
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
  rollNo?: string | null;
  house: string;
  points: number;
  reason?: string;
  lastActive: string | null;
  yearOfStudy?: number | null;
  yearLabel?: string | null;
  batchLabel?: string | null;
}

interface DirectoryStudent {
  id: string;
  name: string;
  email: string;
  rollNo: string | null;
  house: string;
  points: number;
  avatar: string | null;
  lastActive: string | null;
  createdAt: string;
  admissionYear: number | null;
  yearOfStudy: number | null;
  yearLabel: string | null;
  batchLabel: string | null;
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
      return "-";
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

type AdminTabGroupId = "triage" | "tracking" | "setup";

const HOUSE_FILTER_OPTIONS = [
  { id: "ALL", label: "All houses" },
  { id: "RED", label: "Red" },
  { id: "BLUE", label: "Blue" },
  { id: "GREEN", label: "Green" },
  { id: "PURPLE", label: "Purple" },
] as const;

const APPROVAL_TYPE_FILTERS = [
  { id: "ALL", label: "All types" },
  { id: "CERTIFICATE", label: "Certificates" },
  { id: "ACHIEVEMENT", label: "Achievements" },
  { id: "HOUSE_TRANSFER", label: "House transfers" },
] as const;

const COMPLAINT_STATUS_FILTERS = [
  { id: "OPEN", label: "Open" },
  { id: "PUBLISHED", label: "Resolved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "ALL", label: "All" },
] as const;

const COMPLAINT_CATEGORY_FILTERS = [
  { id: "ALL", label: "All categories" },
  { id: "GRADING", label: "Grading" },
  { id: "HARASSMENT", label: "Harassment" },
  { id: "PLATFORM_BUG", label: "Platform" },
  { id: "OTHER", label: "General" },
] as const;

const TERM_LABEL_PRESETS = ["Odd Sem 2026", "Even Sem 2026"] as const;

function extractApiError(err: unknown, fallback: string): string {
  const maybeAxios = err as { response?: { data?: { error?: string } } };
  return maybeAxios?.response?.data?.error || fallback;
}

function cleanApprovalDescription(description: string): string {
  return description
    .replace(/^Certificate uploaded:\s*/i, "")
    .replace(/^Achievement:\s*/i, "")
    .trim();
}

export function AdminDashboard() {
  const { user, hasPermission, canAccessAdminConsole } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTabId>("approvals");
  const hasManualTabPick = useRef(false);
  const hasAutoPickedTab = useRef(false);

  const [queueFeedback, setQueueFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [inspectingCertId, setInspectingCertId] = useState<string | null>(null);

  // Inline 2-step confirmation state for destructive/reject actions
  const [confirmingFulfillId, setConfirmingFulfillId] = useState<string | null>(null);
  const [confirmingApprovalId, setConfirmingApprovalId] = useState<string | null>(null);
  const [confirmingComplaintId, setConfirmingComplaintId] = useState<string | null>(null);

  // Triage queue search & filter facets
  const [fulfillSearch, setFulfillSearch] = useState("");
  const [fulfillHouse, setFulfillHouse] = useState<string>("ALL");
  const [approvalSearch, setApprovalSearch] = useState("");
  const [approvalType, setApprovalType] = useState<string>("ALL");
  const [approvalHouse, setApprovalHouse] = useState<string>("ALL");
  const [complaintSearch, setComplaintSearch] = useState("");
  const [complaintStatus, setComplaintStatus] = useState<string>("OPEN");
  const [complaintCategory, setComplaintCategory] = useState<string>("ALL");
  const [riskSearch, setRiskSearch] = useState("");
  const [riskHouse, setRiskHouse] = useState<string>("ALL");
  const [riskYear, setRiskYear] = useState<YearOfStudyFilter | "ALL">("ALL");
  const [copiedRiskEmails, setCopiedRiskEmails] = useState(false);

  // Student directory search & filter facets
  const [directorySearch, setDirectorySearch] = useState("");
  const [directoryHouse, setDirectoryHouse] = useState<string>("ALL");
  const [directoryYear, setDirectoryYear] = useState<YearOfStudyFilter | "ALL">(
    "ALL",
  );

  const [termResetName, setTermResetName] = useState("");
  const [isResettingTerm, setIsResettingTerm] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);
  const [resetErrorMsg, setResetErrorMsg] = useState<string | null>(null);
  const [expandedComplaint, setExpandedComplaint] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<AttachmentLightboxState | null>(null);
  const [isExporting, setIsExporting] = useState<"csv" | "json" | null>(null);
  const [exportErrorMsg, setExportErrorMsg] = useState<string | null>(null);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  const selectTab = (id: AdminTabId) => {
    hasManualTabPick.current = true;
    setActiveTab(id);
  };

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

  const isAuthorized = canAccessAdminConsole;
  const canFulfill = hasPermission("redemptions:fulfill");
  const canReviewApprovals = hasPermission("approvals:review");
  const canImportSheets = hasPermission("import:sheets");
  const canViewParticipation = hasPermission("participation:view");
  const canManageDiscipline = hasPermission("discipline:manage");
  const canModerateComplaints = hasPermission("complaints:moderate");
  const canViewRubric =
    hasPermission("rubric:edit") ||
    canReviewApprovals ||
    canImportSheets ||
    canViewParticipation;
  const canExportReports = hasPermission("reports:export");
  const canResetTerm = hasPermission("term:reset");
  const canManageIam = hasPermission("iam:manage");

  // 1. FULFILLMENT QUEUE
  const { data: fulfillments = [], isLoading: loadingFills } = useQuery<
    RedemptionQueueItem[]
  >({
    queryKey: ["admin-fulfillment"],
    enabled: isAuthorized && canFulfill,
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
      perkName?: string;
      studentName?: string;
    }) => {
      await api.patch(`/admin/redemptions/${redemptionId}`, { action });
    },
    onSuccess: (_res, vars) => {
      setConfirmingFulfillId(null);
      const perkLabel = vars.perkName || "perk";
      const studentLabel = vars.studentName ? ` for ${vars.studentName}` : "";
      setQueueFeedback({
        type: "success",
        text:
          vars.action === "fulfill"
            ? `Marked ${perkLabel} fulfilled${studentLabel}.`
            : `Rejected ${perkLabel} and refunded points${studentLabel}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-fulfillment"] });
    },
    onError: (err) => {
      setConfirmingFulfillId(null);
      setQueueFeedback({
        type: "error",
        text: extractApiError(
          err,
          "Could not update perk request. Check your connection and try again.",
        ),
      });
    },
  });

  // 2. POINT APPROVALS QUEUE
  const { data: approvalsData, isLoading: loadingApprovals } = useQuery({
    queryKey: ["admin-approvals"],
    enabled: isAuthorized && canReviewApprovals,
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

  // Bulk approval across any pending submissions (certificates, achievements, house transfers).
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
    onSuccess: (_res, ids) => {
      setSelectedApprovalIds(new Set());
      setConfirmingApprovalId(null);
      setQueueFeedback({
        type: "success",
        text: `Approved ${ids.length} ${ids.length === 1 ? "submission" : "submissions"}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
    },
    onError: (err) => {
      setQueueFeedback({
        type: "error",
        text: extractApiError(
          err,
          "Could not approve selected submissions. Refresh and try again.",
        ),
      });
    },
  });

  const achievementApprovalIds = approvals
    .filter((a) => a.type.toUpperCase() === "ACHIEVEMENT")
    .map((a) => a.id);

  const approveMutation = useMutation({
    mutationFn: async ({
      id,
      approved,
    }: {
      id: string;
      approved: boolean;
      studentName?: string;
    }) => {
      await api.post("/admin/approve", {
        items: [id],
        action: approved ? "approve" : "reject",
      });
    },
    onSuccess: (_res, vars) => {
      setConfirmingApprovalId(null);
      setSelectedApprovalIds((prev) => {
        if (!prev.has(vars.id)) return prev;
        const next = new Set(prev);
        next.delete(vars.id);
        return next;
      });
      const who = vars.studentName ? ` for ${vars.studentName}` : "";
      setQueueFeedback({
        type: "success",
        text: vars.approved
          ? `Approved point submission${who}.`
          : `Rejected point submission${who}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-approvals"] });
    },
    onError: (err) => {
      setConfirmingApprovalId(null);
      setQueueFeedback({
        type: "error",
        text: extractApiError(
          err,
          "Could not update point submission. Refresh and try again.",
        ),
      });
    },
  });

  // 3. ZERO-KNOWLEDGE GRIEVANCES
  const { data: complaintsData, isLoading: loadingComplaints } = useQuery({
    queryKey: ["admin-complaints"],
    enabled: isAuthorized && canModerateComplaints,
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
      trackingCode?: string;
    }) => {
      await api.patch(`/complaints/admin/${id}`, { status, adminNotes });
    },
    onSuccess: (_res, vars) => {
      setConfirmingComplaintId(null);
      setExpandedComplaint(null);
      const statusLabel = getComplaintStatusMeta(vars.status).label;
      const code = vars.trackingCode ? ` ${vars.trackingCode}` : "";
      setQueueFeedback({
        type: "success",
        text: `Updated complaint${code} to ${statusLabel}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-complaints"] });
    },
    onError: (err) => {
      setConfirmingComplaintId(null);
      setQueueFeedback({
        type: "error",
        text: extractApiError(
          err,
          "Could not update complaint status. Check your connection and try again.",
        ),
      });
    },
  });

  // 4. AT-RISK STUDENTS & FULL STUDENT DIRECTORY
  const { data: riskData, isLoading: loadingRisk } = useQuery({
    queryKey: ["admin-risk"],
    enabled: isAuthorized && canViewParticipation,
    queryFn: async () => {
      const res = await api.get("/admin/students/at-risk");
      return res.data;
    },
  });

  const { data: directoryData, isLoading: loadingDirectory } = useQuery({
    queryKey: ["admin-student-directory"],
    enabled: isAuthorized && canViewParticipation,
    queryFn: async () => {
      const res = await api.get("/users/students");
      return res.data;
    },
  });

  const directoryStudents: DirectoryStudent[] = useMemo(
    () => (directoryData?.students as DirectoryStudent[] | undefined) ?? [],
    [directoryData?.students],
  );

  const directoryById = useMemo(
    () => new Map(directoryStudents.map((s) => [s.id, s])),
    [directoryStudents],
  );

  const riskStudents: AtRiskStudent[] = useMemo(() => {
    const raw = (riskData?.students as AtRiskStudent[] | undefined) ?? [];
    return raw.map((s) => {
      const dir = directoryById.get(s.id);
      const email = s.email ?? dir?.email;
      const rollNo = s.rollNo ?? dir?.rollNo ?? null;
      const derived =
        dir && (dir.yearLabel || dir.batchLabel)
          ? {
              yearOfStudy: dir.yearOfStudy,
              yearLabel: dir.yearLabel,
              batchLabel: dir.batchLabel,
            }
          : deriveStudentBatch({ rollNo, email, role: "STUDENT" });
      return {
        ...s,
        email,
        rollNo,
        yearOfStudy: s.yearOfStudy ?? derived.yearOfStudy,
        yearLabel: s.yearLabel ?? derived.yearLabel,
        batchLabel: s.batchLabel ?? derived.batchLabel,
      };
    });
  }, [riskData?.students, directoryById]);

  // 5. DISCIPLINE COUNT (shared queryKey with child tab — zero duplicate requests)
  const { data: disciplineRecords = [] } = useQuery<DisciplineRecord[]>({
    queryKey: ["admin", "discipline"],
    enabled: isAuthorized && canManageDiscipline,
    queryFn: async () => {
      const res = await api.get("/admin/discipline");
      return (res.data.records ?? []) as DisciplineRecord[];
    },
  });

  const handleApprove = (id: string, approved: boolean, studentName?: string) => {
    approveMutation.mutate({ id, approved, studentName });
  };

  const handleSaveNotes = (id: string, newStatus: string, trackingCode?: string) => {
    const fallbackNotes =
      complaints.find((item) => item.id === id)?.adminNotes ?? "";
    const adminNotes = editingNotes[id] ?? fallbackNotes;
    complaintMutation.mutate({ id, status: newStatus, adminNotes, trackingCode });
  };

  const handleInspectCertificate = async (certId: string) => {
    if (inspectingCertId) return;
    setInspectingCertId(certId);
    try {
      const res = await api.get(`/integrations/certs/${certId}/view`);
      if (res.data?.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      } else {
        setQueueFeedback({
          type: "error",
          text: "No certificate file URL was returned. The upload may no longer exist.",
        });
      }
    } catch (err: unknown) {
      setQueueFeedback({
        type: "error",
        text: extractApiError(
          err,
          "Could not open certificate file. The upload may have been removed or storage is offline.",
        ),
      });
    } finally {
      setInspectingCertId(null);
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
    setExportSuccessMsg(null);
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
        const msg = `Downloaded CSV student report (cryptid-students-${dateStamp}.csv).`;
        setExportSuccessMsg(msg);
        setQueueFeedback({ type: "success", text: msg });
        return;
      }

      const rawStudents: Array<{
        id?: string;
        name?: string;
        email?: string;
        rollNo?: string | null;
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
        const msg = `Downloaded JSON student report (${rawStudents.length} records).`;
        setExportSuccessMsg(msg);
        setQueueFeedback({ type: "success", text: msg });
        return;
      }

      const headers = [
        "Student ID",
        "Roll No",
        "Name",
        "Year",
        "Batch",
        "Email",
        "House",
        "Points",
        "GitHub",
        "HackTheBox",
        "Codeforces",
        "LeetCode",
        "GeeksforGeeks",
      ];

      const rows = rawStudents.map((s) => {
        const byProvider = new Map(
          (s.profileLinks ?? []).map((l) => [
            l.provider.toUpperCase(),
            l.externalHandle,
          ]),
        );
        const batch = deriveStudentBatch({
          rollNo: s.rollNo,
          email: s.email,
          role: "STUDENT",
        });
        return [
          s.id ?? "",
          s.rollNo ?? "",
          s.name ?? "",
          batch.yearLabel ?? "",
          batch.batchLabel ?? "",
          s.email ?? "",
          s.house ?? "",
          s.points ?? 0,
          byProvider.get("GITHUB") ?? "",
          byProvider.get("HTB") ?? "",
          byProvider.get("CODEFORCES") ?? "",
          byProvider.get("LEETCODE") ?? "",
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
      const msg = `Downloaded CSV student report (${rawStudents.length} records).`;
      setExportSuccessMsg(msg);
      setQueueFeedback({ type: "success", text: msg });
    } catch (err: unknown) {
      const errText = extractApiError(
        err,
        "Could not export student list. Wait a moment and try again.",
      );
      setExportErrorMsg(errText);
      setQueueFeedback({ type: "error", text: errText });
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
        maybeAxios?.response?.data?.error ?? "Could not start 2FA setup. Refresh the page and try again.",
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
      setTotpSetupMsg("Two-factor authentication is enabled.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setTotpSetupStatus("error");
      setTotpSetupMsg(
        maybeAxios?.response?.data?.error ?? "Invalid 6-digit code. Check your authenticator app and try again.",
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
        `Saved snapshot "${res.data.termName}". Term points reset to 0 for ${res.data.affectedStudents} students.`,
      );
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      setTermResetName("");
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { error?: string } } };
      setResetErrorMsg(
        maybeAxios.response?.data?.error ??
          "Term reset failed. Check server connection and try again.",
      );
    } finally {
      setIsResettingTerm(false);
    }
  };

  // Filtered triage queues (100% client-side over existing payloads)
  const filteredFulfillments = useMemo(() => {
    const q = fulfillSearch.trim().toLowerCase();
    return fulfillments.filter((f) => {
      if (
        fulfillHouse !== "ALL" &&
        (f.user?.house ?? "").toUpperCase() !== fulfillHouse
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (f.user?.name ?? "").toLowerCase().includes(q) ||
        (f.user?.email ?? "").toLowerCase().includes(q) ||
        (f.perkItem?.name ?? "").toLowerCase().includes(q) ||
        (f.ticketCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [fulfillments, fulfillSearch, fulfillHouse]);

  const filteredApprovals = useMemo(() => {
    const q = approvalSearch.trim().toLowerCase();
    return approvals.filter((a) => {
      if (approvalType !== "ALL" && a.type.toUpperCase() !== approvalType) {
        return false;
      }
      if (
        approvalHouse !== "ALL" &&
        (a.studentHouse ?? "").toUpperCase() !== approvalHouse
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.studentName.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        formatSubmissionType(a.type).toLowerCase().includes(q)
      );
    });
  }, [approvals, approvalSearch, approvalType, approvalHouse]);

  const filteredComplaints = useMemo(() => {
    const q = complaintSearch.trim().toLowerCase();
    return complaints.filter((c) => {
      const statusUpper = c.status.toUpperCase();
      if (complaintStatus === "OPEN") {
        if (statusUpper !== "SUBMITTED" && statusUpper !== "UNDER_REVIEW") {
          return false;
        }
      } else if (complaintStatus !== "ALL" && statusUpper !== complaintStatus) {
        return false;
      }
      if (
        complaintCategory !== "ALL" &&
        c.category.toUpperCase() !== complaintCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.trackingCode.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q) ||
        formatComplaintCategory(c.category).toLowerCase().includes(q)
      );
    });
  }, [complaints, complaintSearch, complaintStatus, complaintCategory]);

  const filteredRiskStudents = useMemo(() => {
    const q = riskSearch.trim().toLowerCase();
    return riskStudents.filter((s) => {
      if (riskHouse !== "ALL" && (s.house ?? "").toUpperCase() !== riskHouse) {
        return false;
      }
      if (riskYear !== "ALL" && s.yearOfStudy !== riskYear) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q) ||
        (s.rollNo ?? "").toLowerCase().includes(q) ||
        (s.batchLabel ?? "").toLowerCase().includes(q)
      );
    });
  }, [riskStudents, riskSearch, riskHouse, riskYear]);

  const filteredDirectoryStudents = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return directoryStudents.filter((s) => {
      if (
        directoryHouse !== "ALL" &&
        (s.house ?? "").toUpperCase() !== directoryHouse
      ) {
        return false;
      }
      if (directoryYear !== "ALL" && s.yearOfStudy !== directoryYear) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.rollNo ?? "").toLowerCase().includes(q) ||
        (s.yearLabel ?? "").toLowerCase().includes(q) ||
        (s.batchLabel ?? "").toLowerCase().includes(q)
      );
    });
  }, [directoryStudents, directorySearch, directoryHouse, directoryYear]);

  // Auto-select the first visible urgent queue with pending work once initial queries resolve
  const urgentQueriesLoading =
    (canReviewApprovals && loadingApprovals) ||
    (canFulfill && loadingFills) ||
    (canModerateComplaints && loadingComplaints) ||
    (canViewParticipation && loadingRisk);

  useEffect(() => {
    if (!isAuthorized || hasManualTabPick.current || hasAutoPickedTab.current) {
      return;
    }
    if (user?.role === "IAM" && canManageIam) {
      setActiveTab("iam");
      hasAutoPickedTab.current = true;
      return;
    }
    if (urgentQueriesLoading) return;

    const priorityCandidates: Array<{ id: AdminTabId; visible: boolean; count: number }> = [
      { id: "approvals", visible: canReviewApprovals, count: approvals.length },
      { id: "fulfillment", visible: canFulfill, count: fulfillments.length },
      {
        id: "moderation",
        visible: canModerateComplaints,
        count: unresolvedComplaintsCount,
      },
      { id: "risk", visible: canViewParticipation, count: riskStudents.length },
    ];

    const firstWithWork = priorityCandidates.find((c) => c.visible && c.count > 0);
    if (firstWithWork) {
      setActiveTab(firstWithWork.id);
    } else {
      const firstVisible = priorityCandidates.find((c) => c.visible);
      if (firstVisible) {
        setActiveTab(firstVisible.id);
      }
    }
    hasAutoPickedTab.current = true;
  }, [
    isAuthorized,
    user?.role,
    canManageIam,
    urgentQueriesLoading,
    canReviewApprovals,
    canFulfill,
    canModerateComplaints,
    canViewParticipation,
    approvals.length,
    fulfillments.length,
    unresolvedComplaintsCount,
    riskStudents.length,
  ]);

  const handleCopyVisibleRiskEmails = async () => {
    const emails = filteredRiskStudents
      .map((s) => s.email?.trim())
      .filter((e): e is string => Boolean(e));
    if (emails.length === 0) return;
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      setCopiedRiskEmails(true);
      setQueueFeedback({
        type: "success",
        text: `Copied ${emails.length} student ${emails.length === 1 ? "email" : "emails"} to clipboard.`,
      });
      globalThis.setTimeout(() => setCopiedRiskEmails(false), 2000);
    } catch {
      setQueueFeedback({
        type: "error",
        text: "Could not copy emails to clipboard. Check browser clipboard permissions.",
      });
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
                Faculty &amp; Admin
              </span>
              <h1 className="mt-2 m-0 font-display-condensed text-3xl font-bold tracking-tight text-[#F4EFEA] sm:text-4xl">
                Access <span className="italic text-[#F4EFEA]/85">restricted</span>.
              </h1>
            </div>
          </div>
          <div className="flex flex-col items-center gap-5 p-8">
            <p className="m-0 text-sm text-muted-foreground [text-wrap:pretty]">
              Faculty, IAM, or delegated management access is required to open this console.
            </p>
            <Two26ActionPill to="/" variant="ink" size="sm">
              Return home
            </Two26ActionPill>
          </div>
        </div>
      </div>
    );
  }

  const allTabs: ReadonlyArray<{
    id: AdminTabId;
    group: AdminTabGroupId;
    label: string;
    count?: number;
    urgent: boolean;
    icon: ReactNode;
    visible: boolean;
  }> = [
    {
      id: "approvals",
      group: "triage",
      label: "Point approvals",
      count: approvals.length,
      urgent: approvals.length > 0,
      icon: <CheckIcon size={15} />,
      visible: canReviewApprovals,
    },
    {
      id: "fulfillment",
      group: "triage",
      label: "Fulfillment",
      count: fulfillments.length,
      urgent: fulfillments.length > 0,
      icon: <Award01Icon size={15} />,
      visible: canFulfill,
    },
    {
      id: "moderation",
      group: "triage",
      label: "Complaints",
      count: unresolvedComplaintsCount,
      urgent: unresolvedComplaintsCount > 0,
      icon: <FileCheckIcon size={15} />,
      visible: canModerateComplaints,
    },
    {
      id: "risk",
      group: "triage",
      label: "Inactive",
      count: riskStudents.length,
      urgent: riskStudents.length > 0,
      icon: <UserGroupIcon size={15} />,
      visible: canViewParticipation,
    },
    {
      id: "directory",
      group: "tracking",
      label: "Students",
      count: directoryStudents.length > 0 ? directoryStudents.length : undefined,
      urgent: false,
      icon: <GraduationCap size={15} />,
      visible: canViewParticipation,
    },
    {
      id: "participation",
      group: "tracking",
      label: "Participation",
      urgent: false,
      icon: <UserGroupIcon size={15} />,
      visible: canViewParticipation,
    },
    {
      id: "import",
      group: "tracking",
      label: "Import sheet",
      urgent: false,
      icon: <FileSpreadsheet size={15} />,
      visible: canImportSheets,
    },
    {
      id: "discipline",
      group: "tracking",
      label: "Discipline",
      count: disciplineRecords.length > 0 ? disciplineRecords.length : undefined,
      urgent: false,
      icon: <Alert02Icon size={15} />,
      visible: canManageDiscipline,
    },
    {
      id: "rubric",
      group: "setup",
      label: "Points Rubric",
      urgent: false,
      icon: <SlidersHorizontalIcon size={15} />,
      visible: canViewRubric,
    },
    {
      id: "export",
      group: "setup",
      label: "Export & term",
      urgent: false,
      icon: <Layers01Icon size={15} />,
      visible: canExportReports || canResetTerm,
    },
    {
      id: "iam",
      group: "setup",
      label: "IAM & Access",
      urgent: false,
      icon: <ShieldCheckIcon size={15} />,
      visible: canManageIam,
    },
  ];

  const tabs = allTabs.filter((t) => t.visible);
  const currentTab: AdminTabId = tabs.some((t) => t.id === activeTab)
    ? activeTab
    : (tabs[0]?.id ?? "approvals");

  const tabGroups: ReadonlyArray<{
    id: AdminTabGroupId;
    label: string;
    items: typeof tabs;
  }> = (
    [
      { id: "triage" as const, label: "Daily triage" },
      { id: "tracking" as const, label: "Student tracking" },
      { id: "setup" as const, label: "Department setup" },
    ]
  )
    .map((g) => ({
      ...g,
      items: tabs.filter((t) => t.group === g.id),
    }))
    .filter((g) => g.items.length > 0);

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
      selectTab(nextTab.id);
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
      id: "approvals",
      label: "Pending point proofs",
      value: approvals.length,
      hint: "Certs, results & transfers",
      highlight: approvals.length > 0,
    },
    {
      id: "fulfillment",
      label: "Pending redemptions",
      value: fulfillments.length,
      hint: "Waiting for delivery",
      highlight: fulfillments.length > 0,
    },
    {
      id: "moderation",
      label: "Open complaints",
      value: unresolvedComplaintsCount,
      hint: `${complaints.length} total`,
      highlight: unresolvedComplaintsCount > 0,
    },
    {
      id: "risk",
      label: "Inactive students",
      value: riskStudents.length,
      hint: "No login in 21+ days",
      highlight: riskStudents.length > 0,
    },
  ];

  const visibleKpis = kpiCards.filter((kpi) =>
    tabs.some((t) => t.id === kpi.id),
  );

  const kpiGridColsClass =
    visibleKpis.length === 1
      ? "grid-cols-1"
      : visibleKpis.length === 2
        ? "grid-cols-1 sm:grid-cols-2 sm:divide-x"
        : visibleKpis.length === 3
          ? "grid-cols-1 sm:grid-cols-3 sm:divide-x"
          : "grid-cols-2 lg:grid-cols-4 lg:divide-x";

  // Next urgent queue with pending work for actionable empty-state CTAs
  const nextPendingQueue = (
    [
      {
        id: "approvals" as const,
        count: approvals.length,
        cta: `Review ${approvals.length} pending point ${approvals.length === 1 ? "proof" : "proofs"}`,
      },
      {
        id: "fulfillment" as const,
        count: fulfillments.length,
        cta: `Fulfill ${fulfillments.length} pending perk ${fulfillments.length === 1 ? "request" : "requests"}`,
      },
      {
        id: "moderation" as const,
        count: unresolvedComplaintsCount,
        cta: `Review ${unresolvedComplaintsCount} open ${unresolvedComplaintsCount === 1 ? "complaint" : "complaints"}`,
      },
      {
        id: "risk" as const,
        count: riskStudents.length,
        cta: `Check ${riskStudents.length} inactive ${riskStudents.length === 1 ? "student" : "students"}`,
      },
    ] as const
  ).find(
    (q) =>
      q.id !== currentTab &&
      q.count > 0 &&
      tabs.some((t) => t.id === q.id),
  );

  const isTeacherFrame = !canManageIam && user?.role === "TEACHER";
  const isDelegatedFrame = !canManageIam && user?.role !== "TEACHER";

  const visibleApprovalIds = filteredApprovals.map((a) => a.id);
  const selectedVisibleApprovalIds = visibleApprovalIds.filter((id) =>
    selectedApprovalIds.has(id),
  );
  const allVisibleApprovalsSelected =
    visibleApprovalIds.length > 0 &&
    selectedVisibleApprovalIds.length === visibleApprovalIds.length;

  const hasFulfillFilters =
    fulfillSearch.trim().length > 0 || fulfillHouse !== "ALL";
  const hasApprovalFilters =
    approvalSearch.trim().length > 0 ||
    approvalType !== "ALL" ||
    approvalHouse !== "ALL";
  const hasComplaintFilters =
    complaintSearch.trim().length > 0 ||
    complaintStatus !== "OPEN" ||
    complaintCategory !== "ALL";
  const hasRiskFilters =
    riskSearch.trim().length > 0 || riskHouse !== "ALL" || riskYear !== "ALL";
  const hasDirectoryFilters =
    directorySearch.trim().length > 0 ||
    directoryHouse !== "ALL" ||
    directoryYear !== "ALL";
  const visibleRiskEmailCount = filteredRiskStudents.filter((s) =>
    Boolean(s.email?.trim()),
  ).length;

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
                {canManageIam
                  ? "SECE Cybersecurity · Faculty & IAM"
                  : isTeacherFrame
                    ? "SECE Cybersecurity · Faculty Desk"
                    : "SECE Cybersecurity · Department Console"}
              </span>
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#F4EFEA]">
                {user?.role === "IAM"
                  ? "IAM access"
                  : user?.role === "TEACHER"
                    ? "Faculty access"
                    : "Delegated access"}
              </span>
            </div>
            <h1 className="m-0 font-display-condensed text-4xl font-bold leading-[1.0] tracking-[-0.024em] text-[#F4EFEA] sm:text-5xl">
              {canManageIam ? (
                <>
                  Faculty &amp; <span className="italic text-[#F4EFEA]/85">IAM</span>.
                </>
              ) : isTeacherFrame ? (
                <>
                  Faculty <span className="italic text-[#F4EFEA]/85">Desk</span>.
                </>
              ) : (
                <>
                  Department <span className="italic text-[#F4EFEA]/85">Console</span>.
                </>
              )}
            </h1>
            <p className="m-0 max-w-[64ch] text-sm leading-relaxed text-[#D6CFC7] sm:text-base [text-wrap:pretty]">
              {canManageIam
                ? "Manage identities, roles, and access policies, review point submissions, fulfill perk requests, handle anonymous complaints, and check on inactive students."
                : isDelegatedFrame
                  ? "Review your assigned department queues, track batch participation, and keep house standings accurate."
                  : "Review student point proofs, fulfill perk requests, respond to anonymous complaints, and check in on inactive students."}
            </p>
          </div>

          {canExportReports ? (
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
          ) : null}
        </div>
      </header>

      {/* Permission-Filtered KPI Summary Strip */}
      {visibleKpis.length > 0 ? (
        <section
          aria-label="Operational queue summary"
          className={cn(
            "grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:divide-y-0",
            kpiGridColsClass,
          )}
        >
          {visibleKpis.map((kpi) => {
            const isSelected = currentTab === kpi.id;
            return (
              <button
                key={kpi.id}
                type="button"
                onClick={() => selectTab(kpi.id)}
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
      ) : null}

      {/* 3 Grouped Tab Sections (zero hidden horizontal overflow clipping) */}
      <div
        role="tablist"
        aria-label="Faculty and admin workspace sections"
        className="flex flex-col gap-2.5 rounded-2xl border border-border bg-secondary/45 p-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-4"
      >
        {tabGroups.map((group, groupIdx) => (
          <div
            key={group.id}
            className={cn(
              "flex flex-wrap items-center gap-1.5",
              groupIdx > 0 && "border-t border-border/70 pt-2.5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4",
            )}
          >
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {group.label}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {group.items.map((tab) => {
                const flatIndex = tabs.findIndex((t) => t.id === tab.id);
                const isActive = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabButtonRefs.current[flatIndex] = el;
                    }}
                    id={`admin-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`admin-panel-${tab.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, flatIndex)}
                    className={cn(
                      "inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap outline-none transition-colors duration-100 sm:text-sm",
                      "focus-visible:ring-2 focus-visible:ring-[#FF5400]/45",
                      isActive
                        ? "border border-border/80 bg-card text-foreground shadow-matte-sm"
                        : "border border-transparent text-muted-foreground hover-fine:hover:bg-card/60 hover-fine:hover:text-foreground",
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
                    {tab.count !== undefined ? (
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
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Dismissible Queue Feedback Banner */}
      {queueFeedback ? (
        <div
          role={queueFeedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium",
            queueFeedback.type === "error"
              ? "border-house-red/30 bg-house-red/10 text-house-red"
              : "border-house-green/30 bg-house-green/10 text-house-green",
          )}
        >
          <span>{queueFeedback.text}</span>
          <button
            type="button"
            onClick={() => setQueueFeedback(null)}
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-75 transition-opacity hover:opacity-100"
            aria-label="Dismiss status message"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}

      {/* Operational Panel Surface */}
      <section
        id={`admin-panel-${currentTab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${currentTab}`}
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-matte-sm"
      >
        {/* 1. FULFILLMENT QUEUE */}
        {currentTab === "fulfillment" ? (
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
                {hasFulfillFilters
                  ? `Showing ${filteredFulfillments.length} of ${fulfillments.length}`
                  : `${fulfillments.length} pending`}
              </span>
            </div>

            {fulfillments.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-secondary/15 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <Search
                      size={14}
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={fulfillSearch}
                      onChange={(e) => setFulfillSearch(e.target.value)}
                      placeholder="Search student, perk, or ticket…"
                      aria-label="Search perk fulfillments"
                      className="h-9 bg-card pl-8 text-sm"
                    />
                  </div>
                  <div
                    role="group"
                    aria-label="Filter fulfillments by house"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                  >
                    {HOUSE_FILTER_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-pressed={fulfillHouse === h.id}
                        onClick={() => setFulfillHouse(h.id)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          fulfillHouse === h.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
                {hasFulfillFilters ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setFulfillSearch("");
                      setFulfillHouse("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>
            ) : null}

            {loadingFills ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Fulfillment"
                  phrases={[
                    "Loading perk requests…",
                  ]}
                />
              </div>
            ) : fulfillments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <Award01Icon size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="m-0 text-sm font-semibold text-foreground">
                    No pending perk requests
                  </h3>
                  <p className="m-0 max-w-sm text-xs text-muted-foreground">
                    New student redemptions will appear here for sign-off.
                  </p>
                </div>
                {nextPendingQueue ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => selectTab(nextPendingQueue.id)}
                  >
                    <span>{nextPendingQueue.cta}</span>
                    <ArrowRight size={14} />
                  </Button>
                ) : null}
              </div>
            ) : filteredFulfillments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  No perk requests match your filters
                </p>
                <p className="m-0 text-xs text-muted-foreground">
                  Clear the search or house filter to view all {fulfillments.length} pending claims.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setFulfillSearch("");
                    setFulfillHouse("ALL");
                  }}
                >
                  Clear filters
                </Button>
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
                    {filteredFulfillments.map((f) => {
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
                      const isConfirmingReject = confirmingFulfillId === f.id;

                      return (
                        <tr
                          key={f.id}
                          className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/35"
                        >
                          <td className="px-4 py-3.5">
                            <div className="text-sm font-semibold text-foreground">
                              {f.perkItem?.name}
                            </div>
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
                              : "-"}
                          </td>

                          <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatShortDate(f.createdAt)}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {isConfirmingReject ? (
                                <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                                  <span className="text-xs font-medium text-house-red">
                                    Reject &amp; refund?
                                  </span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    disabled={isRowPending}
                                    onClick={() => setConfirmingFulfillId(null)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="xs"
                                    loading={isRejectingRow}
                                    disabled={isRowPending}
                                    onClick={() =>
                                      fulfillMutation.mutate({
                                        redemptionId: f.id,
                                        action: "reject",
                                        perkName: f.perkItem?.name,
                                        studentName: f.user?.name,
                                      })
                                    }
                                  >
                                    {isRejectingRow ? "Refunding…" : "Confirm"}
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    loading={isFulfillingRow}
                                    disabled={isRowPending}
                                    onClick={() =>
                                      fulfillMutation.mutate({
                                        redemptionId: f.id,
                                        action: "fulfill",
                                        perkName: f.perkItem?.name,
                                        studentName: f.user?.name,
                                      })
                                    }
                                    className="bg-house-green text-white hover-fine:hover:opacity-92"
                                  >
                                    <span>
                                      {isFulfillingRow
                                        ? "Fulfilling…"
                                        : "Mark fulfilled"}
                                    </span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isRowPending}
                                    onClick={() => setConfirmingFulfillId(f.id)}
                                  >
                                    <span>Reject &amp; refund</span>
                                  </Button>
                                </>
                              )}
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
        {currentTab === "approvals" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Point approvals
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Review uploaded certificates, achievements, and house transfer requests.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {filteredApprovals.length > 0 ? (
                  <>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-foreground">
                      <input
                        type="checkbox"
                        aria-label="Select all visible submissions"
                        checked={allVisibleApprovalsSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedApprovalIds((prev) => {
                              const next = new Set(prev);
                              for (const id of visibleApprovalIds) next.add(id);
                              return next;
                            });
                          } else {
                            setSelectedApprovalIds((prev) => {
                              const next = new Set(prev);
                              for (const id of visibleApprovalIds) next.delete(id);
                              return next;
                            });
                          }
                        }}
                      />
                      Select all visible
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      loading={bulkApproveMutation.isPending}
                      disabled={
                        selectedVisibleApprovalIds.length === 0 ||
                        bulkApproveMutation.isPending
                      }
                      onClick={() =>
                        bulkApproveMutation.mutate(selectedVisibleApprovalIds)
                      }
                      className="bg-[#FF5400] text-white hover-fine:hover:opacity-92"
                    >
                      {bulkApproveMutation.isPending
                        ? "Approving…"
                        : `Approve selected (${selectedVisibleApprovalIds.length})`}
                    </Button>
                  </>
                ) : null}
                <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                  {hasApprovalFilters
                    ? `Showing ${filteredApprovals.length} of ${approvals.length}`
                    : `${approvals.length} awaiting review`}
                </span>
              </div>
            </div>

            {approvals.length > 0 ? (
              <div className="flex flex-col gap-2.5 border-b border-border bg-secondary/15 px-5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative w-full sm:w-64">
                      <Search
                        size={14}
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        value={approvalSearch}
                        onChange={(e) => setApprovalSearch(e.target.value)}
                        placeholder="Search student or submission…"
                        aria-label="Search point approvals"
                        className="h-9 bg-card pl-8 text-sm"
                      />
                    </div>
                    <div
                      role="group"
                      aria-label="Filter approvals by type"
                      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                    >
                      {APPROVAL_TYPE_FILTERS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={approvalType === opt.id}
                          onClick={() => setApprovalType(opt.id)}
                          className={cn(
                            "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                            approvalType === opt.id
                              ? "bg-foreground text-background shadow-xs"
                              : "text-muted-foreground hover-fine:hover:text-foreground",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {hasApprovalFilters ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setApprovalSearch("");
                        setApprovalType("ALL");
                        setApprovalHouse("ALL");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter approvals by house">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    House
                  </span>
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                    {HOUSE_FILTER_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-pressed={approvalHouse === h.id}
                        onClick={() => setApprovalHouse(h.id)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          approvalHouse === h.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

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
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <CheckIcon size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="m-0 text-sm font-semibold text-foreground">
                    All submissions reviewed
                  </h3>
                  <p className="m-0 max-w-sm text-xs text-muted-foreground">
                    No pending certificates, CTF wins, or house transfer requests require sign-off.
                  </p>
                </div>
                {nextPendingQueue ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => selectTab(nextPendingQueue.id)}
                  >
                    <span>{nextPendingQueue.cta}</span>
                    <ArrowRight size={14} />
                  </Button>
                ) : null}
              </div>
            ) : filteredApprovals.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  No submissions match your filters
                </p>
                <p className="m-0 text-xs text-muted-foreground">
                  Clear the search, type, or house filter to see all {approvals.length} pending items.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setApprovalSearch("");
                    setApprovalType("ALL");
                    setApprovalHouse("ALL");
                  }}
                >
                  Clear filters
                </Button>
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
                    {filteredApprovals.map((a) => {
                      const studentId = a.userId ?? a.studentId ?? a.user?.id;
                      const isRowMutating =
                        approveMutation.isPending &&
                        approveMutation.variables?.id === a.id;
                      const isConfirmingReject = confirmingApprovalId === a.id;
                      const isInspectingCert = inspectingCertId === a.id;

                      return (
                        <tr
                          key={a.id}
                          className="border-b border-border last:border-b-0 transition-colors duration-100 hover-fine:hover:bg-secondary/35"
                        >
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              aria-label={`Select ${a.studentName}: ${cleanApprovalDescription(a.description)}`}
                              checked={selectedApprovalIds.has(a.id)}
                              onChange={() => toggleApproval(a.id)}
                            />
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
                              {cleanApprovalDescription(a.description)}
                            </p>
                            {a.type.toUpperCase() === "CERTIFICATE" ? (
                              <button
                                type="button"
                                disabled={isInspectingCert}
                                onClick={() => void handleInspectCertificate(a.id)}
                                className="mt-1 inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#C2410C] disabled:cursor-wait disabled:opacity-60 dark:text-[#FF7A38] hover-fine:hover:underline"
                              >
                                <span>
                                  {isInspectingCert
                                    ? "Opening file…"
                                    : "Inspect uploaded file"}
                                </span>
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
                              {isConfirmingReject ? (
                                <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                                  <span className="text-xs font-medium text-house-red">
                                    Reject?
                                  </span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    disabled={isRowMutating}
                                    onClick={() => setConfirmingApprovalId(null)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="xs"
                                    loading={
                                      isRowMutating &&
                                      !approveMutation.variables?.approved
                                    }
                                    disabled={isRowMutating}
                                    onClick={() =>
                                      handleApprove(a.id, false, a.studentName)
                                    }
                                  >
                                    {isRowMutating &&
                                    !approveMutation.variables?.approved
                                      ? "Rejecting…"
                                      : "Confirm"}
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    loading={
                                      isRowMutating &&
                                      Boolean(approveMutation.variables?.approved)
                                    }
                                    disabled={isRowMutating || bulkApproveMutation.isPending}
                                    onClick={() =>
                                      handleApprove(a.id, true, a.studentName)
                                    }
                                    className="border-house-green/30 bg-house-green/12 text-house-green hover-fine:hover:bg-house-green hover-fine:hover:text-white"
                                  >
                                    {isRowMutating &&
                                    approveMutation.variables?.approved
                                      ? "Approving…"
                                      : "Approve"}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isRowMutating || bulkApproveMutation.isPending}
                                    onClick={() => setConfirmingApprovalId(a.id)}
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}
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
        {currentTab === "discipline" ? (
          <div className="p-5 sm:p-6">
            <AdminDisciplineTab />
          </div>
        ) : null}

        {/* 4. ZERO-KNOWLEDGE GRIEVANCES MODERATION */}
        {currentTab === "moderation" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Anonymous complaints
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Reports grouped by day with no student identity or metadata. Notes are visible only via the tracking code.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                Showing {filteredComplaints.length} · {unresolvedComplaintsCount} open · {complaints.length} total
              </span>
            </div>

            {complaints.length > 0 ? (
              <div className="flex flex-col gap-2.5 border-b border-border bg-secondary/15 px-5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative w-full sm:w-64">
                      <Search
                        size={14}
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        value={complaintSearch}
                        onChange={(e) => setComplaintSearch(e.target.value)}
                        placeholder="Search tracking code or text…"
                        aria-label="Search anonymous complaints"
                        className="h-9 bg-card pl-8 text-sm"
                      />
                    </div>
                    <div
                      role="group"
                      aria-label="Filter complaints by status"
                      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                    >
                      {COMPLAINT_STATUS_FILTERS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={complaintStatus === opt.id}
                          onClick={() => setComplaintStatus(opt.id)}
                          className={cn(
                            "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                            complaintStatus === opt.id
                              ? "bg-foreground text-background shadow-xs"
                              : "text-muted-foreground hover-fine:hover:text-foreground",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {hasComplaintFilters ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setComplaintSearch("");
                        setComplaintStatus("OPEN");
                        setComplaintCategory("ALL");
                      }}
                    >
                      Reset filters
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter complaints by category">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Category
                  </span>
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                    {COMPLAINT_CATEGORY_FILTERS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={complaintCategory === opt.id}
                        onClick={() => setComplaintCategory(opt.id)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          complaintCategory === opt.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {loadingComplaints ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Complaints"
                  phrases={[
                    "Loading complaints…",
                  ]}
                />
              </div>
            ) : complaints.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <FileCheckIcon size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="m-0 text-sm font-semibold text-foreground">
                    No anonymous complaints
                  </h3>
                  <p className="m-0 max-w-sm text-xs text-muted-foreground">
                    New reports will appear here when students submit them.
                  </p>
                </div>
                {nextPendingQueue ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => selectTab(nextPendingQueue.id)}
                  >
                    <span>{nextPendingQueue.cta}</span>
                    <ArrowRight size={14} />
                  </Button>
                ) : null}
              </div>
            ) : filteredComplaints.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  {complaintStatus === "OPEN" && !complaintSearch.trim() && complaintCategory === "ALL"
                    ? "No open complaints"
                    : "No complaints match your filters"}
                </p>
                <p className="m-0 text-xs text-muted-foreground">
                  Switch status to All or clear filters to browse all {complaints.length} reports.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setComplaintSearch("");
                      setComplaintStatus("ALL");
                      setComplaintCategory("ALL");
                    }}
                  >
                    Show all complaints
                  </Button>
                  {complaintStatus === "OPEN" && nextPendingQueue ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => selectTab(nextPendingQueue.id)}
                    >
                      <span>{nextPendingQueue.cta}</span>
                      <ArrowRight size={14} />
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredComplaints.map((c) => {
                  const isExpanded = expandedComplaint === c.id;
                  const statusMeta = getComplaintStatusMeta(c.status);
                  const attachments = Array.isArray(c.attachments)
                    ? c.attachments.filter(
                        (src): src is string =>
                          typeof src === "string" && src.trim().length > 0,
                      )
                    : [];
                  const noteValue = editingNotes[c.id] ?? c.adminNotes ?? "";
                  const isComplaintMutating =
                    complaintMutation.isPending &&
                    complaintMutation.variables?.id === c.id;
                  const isConfirmingDismiss = confirmingComplaintId === c.id;

                  return (
                    <div key={c.id} className="flex flex-col">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setConfirmingComplaintId(null);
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
                                label="Copy tracking code"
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
                                      alt={`Complaint ${c.trackingCode} attachment ${idx + 1}`}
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
                              Faculty response notes (visible via tracking code)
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
                            {isConfirmingDismiss ? (
                              <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                                <span className="text-xs font-medium text-house-red">
                                  Dismiss report?
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  disabled={isComplaintMutating}
                                  onClick={() => setConfirmingComplaintId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="xs"
                                  loading={
                                    isComplaintMutating &&
                                    complaintMutation.variables?.status === "REJECTED"
                                  }
                                  disabled={isComplaintMutating}
                                  onClick={() =>
                                    handleSaveNotes(c.id, "REJECTED", c.trackingCode)
                                  }
                                >
                                  Confirm
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={isComplaintMutating}
                                onClick={() => setConfirmingComplaintId(c.id)}
                              >
                                Dismiss report
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={
                                isComplaintMutating &&
                                complaintMutation.variables?.status === "UNDER_REVIEW"
                              }
                              disabled={isComplaintMutating}
                              onClick={() =>
                                handleSaveNotes(c.id, "UNDER_REVIEW", c.trackingCode)
                              }
                            >
                              Mark in progress
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              loading={
                                isComplaintMutating &&
                                complaintMutation.variables?.status === "PUBLISHED"
                              }
                              disabled={isComplaintMutating}
                              onClick={() =>
                                handleSaveNotes(c.id, "PUBLISHED", c.trackingCode)
                              }
                              className="bg-house-green text-white hover-fine:hover:opacity-92"
                            >
                              Resolve &amp; reply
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
        {currentTab === "risk" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Inactive Students
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Students with no login in 21+ days. Open their profile or copy their email to check in.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {visibleRiskEmailCount > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopyVisibleRiskEmails()}
                  >
                    {copiedRiskEmails ? (
                      <>
                        <Check size={13} className="text-house-green" />
                        <span>Copied {visibleRiskEmailCount} emails</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy all visible emails ({visibleRiskEmailCount})</span>
                      </>
                    )}
                  </Button>
                ) : null}
                <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                  {hasRiskFilters
                    ? `Showing ${filteredRiskStudents.length} of ${riskStudents.length}`
                    : `${riskStudents.length} inactive`}
                </span>
              </div>
            </div>

            {riskStudents.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-secondary/15 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <Search
                      size={14}
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={riskSearch}
                      onChange={(e) => setRiskSearch(e.target.value)}
                      placeholder="Search student or email…"
                      aria-label="Search inactive students"
                      className="h-9 bg-card pl-8 text-sm"
                    />
                  </div>
                  <div
                    role="group"
                    aria-label="Filter inactive students by house"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                  >
                    {HOUSE_FILTER_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-pressed={riskHouse === h.id}
                        onClick={() => setRiskHouse(h.id)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          riskHouse === h.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                  <div
                    role="group"
                    aria-label="Filter inactive students by year of study"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={riskYear === "ALL"}
                      onClick={() => setRiskYear("ALL")}
                      className={cn(
                        "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                        riskYear === "ALL"
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover-fine:hover:text-foreground",
                      )}
                    >
                      All Years
                    </button>
                    {YEAR_OF_STUDY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={riskYear === opt.value}
                        onClick={() => setRiskYear(opt.value)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          riskYear === opt.value
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {hasRiskFilters ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setRiskSearch("");
                      setRiskHouse("ALL");
                      setRiskYear("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>
            ) : null}

            {loadingRisk ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Inactive Students"
                  phrases={[
                    "Checking student activity…",
                  ]}
                />
              </div>
            ) : riskStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <UserGroupIcon size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="m-0 text-sm font-semibold text-foreground">
                    No inactive students
                  </h3>
                  <p className="m-0 max-w-sm text-xs text-muted-foreground">
                    Every student has signed in within the last 21 days.
                  </p>
                </div>
                {nextPendingQueue ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => selectTab(nextPendingQueue.id)}
                  >
                    <span>{nextPendingQueue.cta}</span>
                    <ArrowRight size={14} />
                  </Button>
                ) : null}
              </div>
            ) : filteredRiskStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  No inactive students match your filters
                </p>
                <p className="m-0 text-xs text-muted-foreground">
                  Clear the search or house filter to see all {riskStudents.length} inactive students.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRiskSearch("");
                    setRiskHouse("ALL");
                    setRiskYear("ALL");
                  }}
                >
                  Clear filters
                </Button>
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
                        Year &amp; Batch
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
                    {filteredRiskStudents.map((student) => {
                      const batchBadge = formatBatchBadge({
                        yearLabel: student.yearLabel,
                        batchLabel: student.batchLabel,
                      });
                      return (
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

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {batchBadge ? (
                            <span className="inline-flex items-center rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground tabular-nums">
                              {batchBadge}
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-muted-foreground">
                              Unlisted
                            </span>
                          )}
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
                              <span>View profile ↗</span>
                            </Link>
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

        {/* STUDENT DIRECTORY */}
        {currentTab === "directory" ? (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/45 px-5 py-3.5">
              <div>
                <h2 className="m-0 text-sm font-semibold text-foreground">
                  Student Directory
                </h2>
                <p className="m-0 text-xs text-muted-foreground">
                  Browse department students by year of study, batch, and house.
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {hasDirectoryFilters
                  ? `Showing ${filteredDirectoryStudents.length} of ${directoryStudents.length}`
                  : `${directoryStudents.length} students`}
              </span>
            </div>

            {directoryStudents.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-secondary/15 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <Search
                      size={14}
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={directorySearch}
                      onChange={(e) => setDirectorySearch(e.target.value)}
                      placeholder="Search name, roll no, email, batch…"
                      aria-label="Search student directory"
                      className="h-9 bg-card pl-8 text-sm"
                    />
                  </div>
                  <div
                    role="group"
                    aria-label="Filter student directory by year of study"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={directoryYear === "ALL"}
                      onClick={() => setDirectoryYear("ALL")}
                      className={cn(
                        "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                        directoryYear === "ALL"
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover-fine:hover:text-foreground",
                      )}
                    >
                      All
                    </button>
                    {YEAR_OF_STUDY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={directoryYear === opt.value}
                        onClick={() => setDirectoryYear(opt.value)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          directoryYear === opt.value
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div
                    role="group"
                    aria-label="Filter student directory by house"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"
                  >
                    {HOUSE_FILTER_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-pressed={directoryHouse === h.id}
                        onClick={() => setDirectoryHouse(h.id)}
                        className={cn(
                          "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors duration-100",
                          directoryHouse === h.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover-fine:hover:text-foreground",
                        )}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
                {hasDirectoryFilters ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setDirectorySearch("");
                      setDirectoryHouse("ALL");
                      setDirectoryYear("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>
            ) : null}

            {loadingDirectory ? (
              <div className="flex justify-center px-6 py-14">
                <CryptidCipherLoader
                  size="sm"
                  label="Student Directory"
                  phrases={["Loading department roster…"]}
                />
              </div>
            ) : directoryStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-16 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  No students enrolled yet
                </p>
                <p className="m-0 max-w-sm text-xs text-muted-foreground">
                  Student profiles will appear here once accounts are registered.
                </p>
              </div>
            ) : filteredDirectoryStudents.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
                <p className="m-0 text-sm font-semibold text-foreground">
                  No students match your filters
                </p>
                <p className="m-0 text-xs text-muted-foreground">
                  Clear the search, year, or house filter to see all {directoryStudents.length} students.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDirectorySearch("");
                    setDirectoryHouse("ALL");
                    setDirectoryYear("ALL");
                  }}
                >
                  Clear filters
                </Button>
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
                        Roll No
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Year &amp; Batch
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        House
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                        Points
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
                    {filteredDirectoryStudents.map((student) => {
                      const batchBadge = formatBatchBadge({
                        yearLabel: student.yearLabel,
                        batchLabel: student.batchLabel,
                      });
                      return (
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
                              <span className="font-mono text-xs text-muted-foreground">
                                {student.email}
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 font-mono text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
                            {student.rollNo ?? "Unlisted"}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {batchBadge ? (
                              <span className="inline-flex items-center rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground tabular-nums">
                                {batchBadge}
                              </span>
                            ) : (
                              <span className="font-mono text-xs text-muted-foreground">
                                Unlisted
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <HousePill house={student.house} showDot />
                          </td>

                          <td className="px-4 py-3.5 font-mono text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                            {student.points.toLocaleString()} pts
                          </td>

                          <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatShortDate(student.lastActive)}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-2">
                              <CopyButton
                                value={student.email}
                                label="Copy email"
                                size="sm"
                                variant="default"
                              />
                              <Link
                                to={`/profile/${student.id}`}
                                className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors duration-100 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:bg-secondary"
                              >
                                <span>View profile ↗</span>
                              </Link>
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

        {/* IAM & ACCESS CONTROL */}
        {currentTab === "iam" && canManageIam ? (
          <div className="p-5 sm:p-6">
            <AdminIamTab />
          </div>
        ) : null}

        {/* IMPORT PARTICIPATION SHEET */}
        {currentTab === "import" ? (
          <div className="p-5 sm:p-6">
            <AdminImportTab onNavigateTab={(tab) => selectTab(tab)} />
          </div>
        ) : null}

        {/* PARTICIPATION TRACKER */}
        {currentTab === "participation" ? (
          <div className="p-5 sm:p-6">
            <AdminParticipationTab />
          </div>
        ) : null}

        {/* 6. POINTS RUBRIC TAB */}
        {currentTab === "rubric" ? (
          <div className="p-5 sm:p-6">
            <AdminRubricTab />
          </div>
        ) : null}

        {/* 7. EXPORT & SEMESTER TERM RESET */}
        {currentTab === "export" ? (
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
                  Download current student point totals, house assignments, and linked GitHub, HackTheBox, and Codeforces handles for department records. Exports are recorded in the audit log.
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

            {exportSuccessMsg ? (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-xl border border-house-green/30 bg-house-green/10 px-4 py-2.5 text-xs font-medium text-house-green"
              >
                <span>{exportSuccessMsg}</span>
                <button
                  type="button"
                  onClick={() => setExportSuccessMsg(null)}
                  className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-75 hover:opacity-100"
                  aria-label="Dismiss export confirmation"
                >
                  <X size={14} />
                </button>
              </div>
            ) : null}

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
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-border bg-card px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground uppercase">
                        Recommended for staff
                      </span>
                    )}
                  </div>
                  <p className="m-0 max-w-[62ch] text-sm text-muted-foreground [text-wrap:pretty]">
                    Protect point approvals, perk fulfillments, and complaint reviews with a 6-digit authenticator code at sign-in.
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
                    <div className="space-y-1.5 pt-1">
                      <Label htmlFor="totp-verify-code">
                        6-digit authenticator code
                      </Label>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Input
                          id="totp-verify-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={totpVerifyCode}
                          onChange={(e) =>
                            setTotpVerifyCode(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="000000"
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

            {/* Semester Term Reset (term:reset permission) */}
            {canResetTerm ? (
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
                        Admin only · Hold 1.5s to confirm
                      </span>
                    </div>
                    <p className="m-0 max-w-[65ch] text-sm text-muted-foreground [text-wrap:pretty]">
                      Archives overall and per-house standings into a permanent snapshot and resets live term points to 0 for the next semester. Verified certificates and achievements remain on student profiles.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 border-t border-border/70 pt-4 md:flex-row md:items-end md:justify-between">
                  <div className="w-full max-w-sm space-y-2">
                    <Label htmlFor="semester-reset-label">
                      Archive snapshot label
                    </Label>
                    <Input
                      id="semester-reset-label"
                      type="text"
                      placeholder="e.g. Odd Sem 2026"
                      value={termResetName}
                      onChange={(e) => {
                        setTermResetName(e.target.value);
                        if (resetErrorMsg) setResetErrorMsg(null);
                      }}
                      className="bg-card"
                    />
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="group"
                      aria-label="Quick term label presets"
                    >
                      {TERM_LABEL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setTermResetName(preset);
                            if (resetErrorMsg) setResetErrorMsg(null);
                          }}
                          className={cn(
                            "min-h-[26px] cursor-pointer rounded-lg border px-2.5 py-0.5 font-mono text-xs font-medium transition-colors duration-100",
                            termResetName.trim() === preset
                              ? "border-house-red/40 bg-house-red/12 text-house-red"
                              : "border-border bg-card text-muted-foreground hover-fine:hover:text-foreground",
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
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
                          ? "Resetting term…"
                          : "Hold to reset term"
                      }
                      holdingLabel="Keep holding to reset…"
                      confirmedLabel="Term reset complete"
                      onConfirm={() => {
                        void handleTermReset();
                      }}
                    />
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {termResetName.trim().length === 0
                        ? "Enter a snapshot label above to enable"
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
              Submitted anonymously with no identifying metadata.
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
