import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Settings2,
  Shield,
  Sliders,
  Smartphone,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  computeEffectivePermissions,
  type House,
  type Permission,
  type PermissionDefinition,
  type PermissionEffect,
  type PermissionGroup,
  type Role,
} from "shared";
import { CopyButton, CryptidCipherLoader } from "@/components/opensourceui";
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
import { cn } from "@/lib/cn";
import { getHousePalette } from "@/lib/houses";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import {
  getSeceEmailError,
  hasTypedEmailDomain,
  normalizeSeceEmail,
} from "../lib/seceEmail";
import { AdminPlatformConfigView } from "./AdminPlatformConfigView";

type IamSubView = "users" | "policies" | "config" | "audit";

interface IamSummary {
  totalUsers: number;
  iamCount: number;
  teacherCount: number;
  studentCount: number;
  lockedCount: number;
  unverifiedCount: number;
  usersWithOverrides: number;
  recentAuditCount: number;
}

interface IamUserOverride {
  id?: string;
  permission: Permission;
  effect: PermissionEffect;
  reason?: string | null;
}

interface IamDirectoryUser {
  id: string;
  name: string;
  email: string;
  rollNo: string | null;
  role: Role;
  house: House;
  points: number;
  avatar: string | null;
  emailVerified: string | null;
  isTotpEnabled: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  isLocked: boolean;
  failedLoginAttempts: number;
  activeSessions: number;
  overrides: IamUserOverride[];
  effectivePermissions: Permission[];
  createdAt: string;
}

interface RolePolicyRecord {
  role: Role;
  permissions: Permission[];
  isCustomized: boolean;
  updatedAt: string | null;
  updatedById: string | null;
}

interface IamPoliciesResponse {
  catalog: PermissionDefinition[];
  defaults: Record<Role, Permission[]>;
  policies: Record<Role, RolePolicyRecord>;
}

interface AuditLogItem {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
}

const ALL_HOUSES: readonly House[] = ["RED", "BLUE", "GREEN", "PURPLE"];
const ALL_ROLES: readonly Role[] = ["STUDENT", "TEACHER", "IAM"];

const ROLE_LABELS: Record<Role, string> = {
  STUDENT: "Student",
  TEACHER: "Teacher",
  IAM: "IAM",
};

const HOUSE_FILTER_OPTIONS = [
  { id: "ALL", label: "All" },
  { id: "RED", label: "Red" },
  { id: "BLUE", label: "Blue" },
  { id: "GREEN", label: "Green" },
  { id: "PURPLE", label: "Purple" },
] as const;

const ROLE_FILTER_OPTIONS = [
  { id: "ALL", label: "All roles" },
  { id: "IAM", label: "IAM" },
  { id: "TEACHER", label: "Teachers" },
  { id: "STUDENT", label: "Students" },
] as const;

const STATUS_FILTER_OPTIONS = [
  { id: "ALL", label: "All statuses" },
  { id: "overrides", label: "Custom overrides" },
  { id: "locked", label: "Locked" },
  { id: "unverified", label: "Unverified email" },
] as const;

const AUDIT_TARGET_OPTIONS = [
  { id: "ALL", label: "All" },
  { id: "USER", label: "Users" },
  { id: "ROLE_POLICY", label: "Role policies" },
  { id: "SYSTEM_CONFIG", label: "Platform config" },
  { id: "POINTS_RUBRIC", label: "Points rubric" },
  { id: "TERM", label: "Semester terms" },
] as const;

const AUDIT_ACTION_LABELS: Record<string, string> = {
  IAM_CREATE_USER: "Provisioned account",
  IAM_CHANGE_ROLE: "Changed role",
  IAM_CHANGE_HOUSE: "Reassigned house",
  IAM_LOCK_USER: "Locked account",
  IAM_UNLOCK_USER: "Unlocked account",
  IAM_VERIFY_EMAIL: "Verified email",
  IAM_REVOKE_SESSIONS: "Forced logout",
  IAM_RESET_TOTP: "Reset 2FA",
  IAM_RESET_PASSWORD: "Reset user password",
  IAM_DELETE_USER: "Deleted account",
  IAM_UPDATE_SYSTEM_CONFIG: "Updated platform config",
  IAM_UPDATE_USER_PERMISSIONS: "Updated permission overrides",
  IAM_UPDATE_ROLE_POLICY: "Updated role policy",
  IAM_RESET_ROLE_POLICY: "Reset role policy",
  IAM_UPDATE_OVERRIDES: "Updated permission overrides",
  IAM_UPDATE_PERMISSIONS: "Updated permission overrides",
  IAM_UPDATE_POLICY: "Updated role policy",
  IAM_RESET_POLICY: "Reset role policy",
  RUBRIC_UPDATE: "Updated rubric rule",
  TERM_RESET: "Reset semester term",
  EXPORT_STUDENTS: "Exported student standings",
};

function formatAuditAction(action: string): string {
  const mapped = AUDIT_ACTION_LABELS[action];
  if (mapped) return mapped;
  const cleaned = action
    .replace(/^IAM_/, "")
    .replace(/_/g, " ")
    .toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatAuditTargetType(targetType: string): string {
  switch (targetType) {
    case "USER":
      return "User";
    case "ROLE_POLICY":
      return "Role policy";
    case "SYSTEM_CONFIG":
      return "Platform config";
    case "POINTS_RUBRIC":
      return "Points rubric";
    case "TERM":
      return "Semester term";
    default: {
      const cleaned = targetType.replace(/_/g, " ").toLowerCase();
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
  }
}

function formatMetadataValue(value: unknown): string {
  if (value === null || value === undefined) return "none";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "none";
    if (value.length <= 3 && value.every((v) => typeof v === "string" || typeof v === "number")) {
      return value.join(", ");
    }
    if (
      value.length <= 3 &&
      value.every(
        (v) =>
          typeof v === "object" &&
          v !== null &&
          "permission" in v &&
          "effect" in v,
      )
    ) {
      return (value as Array<{ permission: string; effect: string }>)
        .map((v) => `${v.permission} (${v.effect})`)
        .join(", ");
    }
    return `${value.length} ${value.length === 1 ? "item" : "items"}`;
  }
  return JSON.stringify(value);
}

const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  "Operations",
  "Catalog & Recognition",
  "Analytics & Sheets",
  "Governance & IAM",
];

function extractApiError(err: unknown, fallback: string): string {
  const maybeAxios = err as { response?: { data?: { error?: string } } };
  return maybeAxios?.response?.data?.error || fallback;
}

function RoleBadge({ role }: { role: Role }) {
  const styles: Record<Role, string> = {
    IAM: "border-[#FF5400]/35 bg-[#FF5400]/12 text-[#FF5400]",
    TEACHER: "border-house-blue/35 bg-house-blue/12 text-house-blue",
    STUDENT: "border-border bg-secondary text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
        styles[role],
      )}
    >
      {role === "IAM" ? <Shield size={10} /> : null}
      {role}
    </span>
  );
}

function HouseBadge({ house }: { house: House }) {
  const palette = getHousePalette(house);
  if (!palette) return null;
  return (
    <span
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.color,
      }}
      className="inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase"
    >
      {house}
    </span>
  );
}

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*";
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)]!;
  const seed = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(symbols),
  ];
  while (seed.length < 14) {
    seed.push(pick(all));
  }
  return seed.sort(() => Math.random() - 0.5).join("");
}

export function AdminIamTab() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [subView, setSubView] = useState<IamSubView>("users");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Directory filters
  const [searchQ, setSearchQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [houseFilter, setHouseFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [usersPage, setUsersPage] = useState(1);

  // Audit filters
  const [auditQ, setAuditQ] = useState("");
  const [auditTargetFilter, setAuditTargetFilter] = useState<string>("ALL");
  const [auditPage, setAuditPage] = useState(1);
  const [rawAuditIds, setRawAuditIds] = useState<Set<string>>(new Set());

  // Create user modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [createEmailTouched, setCreateEmailTouched] = useState(false);
  const [createEmailError, setCreateEmailError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    rollNo: "",
    house: "PURPLE" as House,
    role: "TEACHER" as Role,
    password: "",
    emailVerified: true,
  });

  // Manage user modal state
  const [selectedUser, setSelectedUser] = useState<IamDirectoryUser | null>(null);
  const [manageFeedback, setManageFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmManageAction, setConfirmManageAction] = useState<
    "revoke-sessions" | "reset-totp" | "lock" | null
  >(null);
  const [draftRole, setDraftRole] = useState<Role>("STUDENT");
  const [draftRoleReason, setDraftRoleReason] = useState("");
  const [draftHouse, setDraftHouse] = useState<House>("RED");
  const [draftLockHours, setDraftLockHours] = useState<string>("24");
  const [draftLockReason, setDraftLockReason] = useState("");
  const [draftNewPassword, setDraftNewPassword] = useState("");
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState("");
  const [draftOverrides, setDraftOverrides] = useState<
    Record<string, PermissionEffect | "INHERIT">
  >({});

  // Policy drafts & reset confirmation
  const [policyDrafts, setPolicyDrafts] = useState<
    Partial<Record<"TEACHER" | "STUDENT", Set<Permission>>>
  >({});
  const [confirmResetRole, setConfirmResetRole] = useState<"TEACHER" | "STUDENT" | null>(null);

  const invalidateAllIam = () => {
    void queryClient.invalidateQueries({ queryKey: ["iam"] });
    void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  // Queries
  const { data: summary } = useQuery<IamSummary>({
    queryKey: ["iam", "summary"],
    queryFn: async () => {
      const res = await api.get("/iam/summary");
      return res.data as IamSummary;
    },
  });

  const { data: directoryData, isLoading: loadingUsers } = useQuery<{
    users: IamDirectoryUser[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>({
    queryKey: ["iam", "users", searchQ, roleFilter, houseFilter, statusFilter, usersPage],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: usersPage,
        limit: 20,
      };
      if (searchQ.trim()) params.q = searchQ.trim();
      if (roleFilter !== "ALL") params.role = roleFilter;
      if (houseFilter !== "ALL") params.house = houseFilter;
      if (statusFilter !== "ALL") params.status = statusFilter;
      const res = await api.get("/iam/users", { params });
      return res.data;
    },
  });

  const { data: policiesData, isLoading: loadingPolicies } =
    useQuery<IamPoliciesResponse>({
      queryKey: ["iam", "policies"],
      queryFn: async () => {
        const res = await api.get("/iam/policies");
        return res.data as IamPoliciesResponse;
      },
    });

  const { data: auditData, isLoading: loadingAudit, refetch: refetchAudit } = useQuery<{
    logs: AuditLogItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>({
    queryKey: ["iam", "audit", auditQ, auditTargetFilter, auditPage],
    enabled: subView === "audit",
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: auditPage,
        limit: 25,
      };
      if (auditQ.trim()) params.q = auditQ.trim();
      if (auditTargetFilter !== "ALL") params.targetType = auditTargetFilter;
      const res = await api.get("/iam/audit-logs", { params });
      return res.data;
    },
  });

  // Mutations
  const createUserMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/iam/users", {
        name: createForm.name.trim(),
        email: normalizeSeceEmail(createForm.email),
        rollNo: createForm.rollNo.trim() || null,
        house: createForm.house,
        role: createForm.role,
        password: createForm.password,
        emailVerified: createForm.emailVerified,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setCreateFeedback(null);
      setCreateEmailTouched(false);
      setCreateEmailError(null);
      setFeedback({
        type: "success",
        text: `Provisioned ${data.user.role} account for ${data.user.name} (${data.user.email}).`,
      });
      setCreateOpen(false);
      setCreateForm({
        name: "",
        email: "",
        rollNo: "",
        house: "PURPLE",
        role: "TEACHER",
        password: "",
        emailVerified: true,
      });
      invalidateAllIam();
    },
    onError: (err) => {
      setCreateFeedback({
        type: "error",
        text: extractApiError(err, "Could not provision user account."),
      });
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async ({
      userId,
      role,
      reason,
    }: {
      userId: string;
      role: Role;
      reason: string;
    }) => {
      const res = await api.patch(`/iam/users/${userId}/role`, {
        role,
        reason: reason.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser && data.user) {
        setSelectedUser({ ...selectedUser, role: data.user.role });
      }
      setDraftRoleReason("");
      invalidateAllIam();
    },
    onError: (err) => {
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not update user role."),
      });
    },
  });

  const changeHouseMutation = useMutation({
    mutationFn: async ({ userId, house }: { userId: string; house: House }) => {
      const res = await api.patch(`/iam/users/${userId}/house`, { house });
      return res.data;
    },
    onSuccess: (data) => {
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser && data.user) {
        setSelectedUser({ ...selectedUser, house: data.user.house });
      }
      invalidateAllIam();
    },
    onError: (err) => {
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not reassign house."),
      });
    },
  });

  const lockMutation = useMutation({
    mutationFn: async ({
      userId,
      locked,
      hours,
      reason,
    }: {
      userId: string;
      locked: boolean;
      hours?: number;
      reason?: string;
    }) => {
      const res = await api.patch(`/iam/users/${userId}/lock`, {
        locked,
        hours,
        reason: reason?.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data, vars) => {
      setConfirmManageAction(null);
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser) {
        setSelectedUser({
          ...selectedUser,
          isLocked: vars.locked,
          lockedUntil: data.lockedUntil ?? null,
          activeSessions: vars.locked ? 0 : selectedUser.activeSessions,
        });
      }
      setDraftLockReason("");
      invalidateAllIam();
    },
    onError: (err) => {
      setConfirmManageAction(null);
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not update account lock status."),
      });
    },
  });

  const accountActionMutation = useMutation({
    mutationFn: async ({
      userId,
      action,
    }: {
      userId: string;
      action: "verify-email" | "revoke-sessions" | "reset-totp";
    }) => {
      const res = await api.post(`/iam/users/${userId}/${action}`);
      return res.data;
    },
    onSuccess: (data, vars) => {
      setConfirmManageAction(null);
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser) {
        if (vars.action === "verify-email") {
          setSelectedUser({
            ...selectedUser,
            emailVerified: data.emailVerified ?? new Date().toISOString(),
          });
        } else if (vars.action === "revoke-sessions") {
          setSelectedUser({ ...selectedUser, activeSessions: 0 });
        } else if (vars.action === "reset-totp") {
          setSelectedUser({ ...selectedUser, isTotpEnabled: false });
        }
      }
      invalidateAllIam();
    },
    onError: (err) => {
      setConfirmManageAction(null);
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Action failed."),
      });
    },
  });

  const saveOverridesMutation = useMutation({
    mutationFn: async ({
      userId,
      overrides,
    }: {
      userId: string;
      overrides: Array<{ permission: Permission; effect: PermissionEffect }>;
    }) => {
      const res = await api.put(`/iam/users/${userId}/permissions`, { overrides });
      return res.data;
    },
    onSuccess: (data) => {
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser) {
        setSelectedUser({
          ...selectedUser,
          overrides: data.overrides ?? [],
          effectivePermissions: data.effectivePermissions ?? [],
        });
      }
      invalidateAllIam();
    },
    onError: (err) => {
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not save permission overrides."),
      });
    },
  });

  const savePolicyMutation = useMutation({
    mutationFn: async ({
      role,
      permissions,
      reset,
    }: {
      role: "TEACHER" | "STUDENT";
      permissions?: Permission[];
      reset?: boolean;
    }) => {
      const res = await api.put(`/iam/policies/${role}`, reset ? { reset: true } : { permissions });
      return res.data;
    },
    onSuccess: (data, vars) => {
      setConfirmResetRole(null);
      setFeedback({ type: "success", text: data.message });
      setPolicyDrafts((prev) => {
        const next = { ...prev };
        delete next[vars.role];
        return next;
      });
      invalidateAllIam();
    },
    onError: (err) => {
      setConfirmResetRole(null);
      setFeedback({
        type: "error",
        text: extractApiError(err, "Could not update role policy."),
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ userId, password }: { userId: string; password: string }) => {
      const res = await api.post(`/iam/users/${userId}/reset-password`, { password });
      return res.data as { message: string };
    },
    onSuccess: (data) => {
      setManageFeedback({ type: "success", text: data.message });
      if (selectedUser) {
        setSelectedUser({ ...selectedUser, activeSessions: 0 });
      }
      setDraftNewPassword("");
      invalidateAllIam();
    },
    onError: (err) => {
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not reset password."),
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async ({
      userId,
      confirmEmail,
    }: {
      userId: string;
      confirmEmail: string;
    }) => {
      const res = await api.delete(`/iam/users/${userId}`, {
        data: { confirmEmail },
      });
      return res.data as { message: string };
    },
    onSuccess: (data) => {
      setSelectedUser(null);
      setDeleteConfirmEmail("");
      setManageFeedback(null);
      setFeedback({ type: "success", text: data.message });
      invalidateAllIam();
    },
    onError: (err) => {
      setManageFeedback({
        type: "error",
        text: extractApiError(err, "Could not delete account."),
      });
    },
  });

  const openManageDialog = (target: IamDirectoryUser) => {
    setSelectedUser(target);
    setManageFeedback(null);
    setConfirmManageAction(null);
    setDraftRole(target.role);
    setDraftRoleReason("");
    setDraftHouse(target.house);
    setDraftLockHours("24");
    setDraftLockReason("");
    setDraftNewPassword("");
    setDeleteConfirmEmail("");
    const initialOverrides: Record<string, PermissionEffect | "INHERIT"> = {};
    for (const ov of target.overrides) {
      initialOverrides[ov.permission] = ov.effect;
    }
    setDraftOverrides(initialOverrides);
  };

  const catalog = policiesData?.catalog ?? [...PERMISSION_CATALOG];
  const groupedCatalog = useMemo(() => {
    return PERMISSION_GROUPS.map((group) => ({
      group,
      items: catalog.filter((item) => item.group === group),
    }));
  }, [catalog]);

  // Live effective preview inside Manage User dialog
  const previewEffectivePermissions = useMemo(() => {
    if (!selectedUser) return new Set<Permission>();
    const baseRolePerms =
      policiesData?.policies[selectedUser.role]?.permissions ??
      DEFAULT_ROLE_PERMISSIONS[selectedUser.role];
    const overrideList = Object.entries(draftOverrides)
      .filter(([, effect]) => effect === "ALLOW" || effect === "DENY")
      .map(([permission, effect]) => ({
        permission: permission as Permission,
        effect: effect as PermissionEffect,
      }));
    return new Set(
      computeEffectivePermissions(selectedUser.role, baseRolePerms, overrideList),
    );
  }, [selectedUser, policiesData, draftOverrides]);

  const getRoleDraftSet = (role: "TEACHER" | "STUDENT"): Set<Permission> => {
    const draft = policyDrafts[role];
    if (draft) return draft;
    const saved =
      policiesData?.policies[role]?.permissions ?? DEFAULT_ROLE_PERMISSIONS[role];
    return new Set(saved);
  };

  const toggleRolePolicyPerm = (role: "TEACHER" | "STUDENT", perm: Permission) => {
    const current = new Set(getRoleDraftSet(role));
    if (current.has(perm)) current.delete(perm);
    else current.add(perm);
    setPolicyDrafts((prev) => ({ ...prev, [role]: current }));
  };

  const isRoleDraftDirty = (role: "TEACHER" | "STUDENT"): boolean => {
    const draft = policyDrafts[role];
    if (!draft) return false;
    const saved = new Set(
      policiesData?.policies[role]?.permissions ?? DEFAULT_ROLE_PERMISSIONS[role],
    );
    if (draft.size !== saved.size) return true;
    for (const p of draft) {
      if (!saved.has(p)) return true;
    }
    return false;
  };

  const users = directoryData?.users ?? [];
  const pagination = directoryData?.pagination;
  const isEditingSelf = selectedUser?.id === currentUser?.id;

  const hasUserFilters =
    searchQ.trim().length > 0 ||
    roleFilter !== "ALL" ||
    houseFilter !== "ALL" ||
    statusFilter !== "ALL";

  const clearUserFilters = () => {
    setSearchQ("");
    setRoleFilter("ALL");
    setHouseFilter("ALL");
    setStatusFilter("ALL");
    setUsersPage(1);
  };

  const hasAuditFilters = auditQ.trim().length > 0 || auditTargetFilter !== "ALL";

  const clearAuditFilters = () => {
    setAuditQ("");
    setAuditTargetFilter("ALL");
    setAuditPage(1);
  };

  const toggleRawAudit = (id: string) => {
    setRawAuditIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const switchSubView = (next: IamSubView) => {
    setSubView(next);
    setFeedback(null);
    setConfirmResetRole(null);
  };

  const kpiItems = [
    {
      label: "Total identities",
      value: summary?.totalUsers ?? 0,
      tone: "default" as const,
      active: subView === "users" && roleFilter === "ALL" && statusFilter === "ALL",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("ALL");
        setStatusFilter("ALL");
        setHouseFilter("ALL");
        setUsersPage(1);
      },
    },
    {
      label: "IAM admins",
      value: summary?.iamCount ?? 0,
      tone: "accent" as const,
      active: subView === "users" && roleFilter === "IAM" && statusFilter === "ALL",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("IAM");
        setStatusFilter("ALL");
        setUsersPage(1);
      },
    },
    {
      label: "Teachers",
      value: summary?.teacherCount ?? 0,
      tone: "blue" as const,
      active: subView === "users" && roleFilter === "TEACHER" && statusFilter === "ALL",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("TEACHER");
        setStatusFilter("ALL");
        setUsersPage(1);
      },
    },
    {
      label: "Students",
      value: summary?.studentCount ?? 0,
      tone: "default" as const,
      active: subView === "users" && roleFilter === "STUDENT" && statusFilter === "ALL",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("STUDENT");
        setStatusFilter("ALL");
        setUsersPage(1);
      },
    },
    {
      label: "Locked accounts",
      value: summary?.lockedCount ?? 0,
      tone: (summary?.lockedCount ?? 0) > 0 ? ("danger" as const) : ("default" as const),
      active: subView === "users" && statusFilter === "locked",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("ALL");
        setStatusFilter("locked");
        setUsersPage(1);
      },
    },
    {
      label: "Custom overrides",
      value: summary?.usersWithOverrides ?? 0,
      tone: (summary?.usersWithOverrides ?? 0) > 0 ? ("accent" as const) : ("default" as const),
      active: subView === "users" && statusFilter === "overrides",
      onClick: () => {
        switchSubView("users");
        setRoleFilter("ALL");
        setStatusFilter("overrides");
        setUsersPage(1);
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Top IAM Summary Strip (interactive filter cards) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpiItems.map((stat) => (
          <button
            key={stat.label}
            type="button"
            aria-pressed={stat.active}
            onClick={stat.onClick}
            className={cn(
              "flex cursor-pointer flex-col justify-between rounded-2xl border px-4 py-3.5 text-left outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-[#FF5400]/50",
              stat.active
                ? "border-[#FF5400]/45 bg-secondary/55"
                : "border-border bg-secondary/25 hover-fine:hover:bg-secondary/45",
            )}
          >
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {stat.label}
            </span>
            <span
              className={cn(
                "mt-2 font-mono text-2xl font-bold tabular-nums",
                stat.tone === "accent"
                  ? "text-[#FF5400]"
                  : stat.tone === "blue"
                    ? "text-house-blue"
                    : stat.tone === "danger"
                      ? "text-house-red"
                      : "text-foreground",
              )}
            >
              {stat.value}
            </span>
          </button>
        ))}
      </div>

      {/* Sub-navigation + Feedback */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
          {[
            { id: "users" as const, label: "Users & roles", icon: <Users size={14} /> },
            { id: "policies" as const, label: "Role policies", icon: <Sliders size={14} /> },
            { id: "config" as const, label: "Platform config", icon: <Settings2 size={14} /> },
            { id: "audit" as const, label: "Audit trail", icon: <ScrollText size={14} /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchSubView(item.id)}
              className={cn(
                "inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                subView === item.id
                  ? "bg-foreground text-background shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => {
            setCreateFeedback(null);
            setCreateEmailTouched(false);
            setCreateEmailError(null);
            setCreateForm((prev) => ({
              ...prev,
              password: prev.password || generateStrongPassword(),
            }));
            setCreateOpen(true);
          }}
        >
          <UserPlus size={14} />
          <span>Provision account</span>
        </Button>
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
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* SUB-VIEW 1: USERS & ROLES DIRECTORY */}
      {subView === "users" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/20 p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-md">
                <Search
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={searchQ}
                  onChange={(e) => {
                    setSearchQ(e.target.value);
                    setUsersPage(1);
                  }}
                  placeholder="Search name, email, or roll number…"
                  aria-label="Search identity directory"
                  className="bg-card pl-9"
                />
              </div>

              <div className="flex items-center gap-2.5">
                {pagination ? (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {pagination.total} {pagination.total === 1 ? "account" : "accounts"}
                  </span>
                ) : null}
                {hasUserFilters && users.length > 0 ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={clearUserFilters}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by role">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Role
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                  {ROLE_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={roleFilter === opt.id}
                      onClick={() => {
                        setRoleFilter(opt.id);
                        setUsersPage(1);
                      }}
                      className={cn(
                        "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors",
                        roleFilter === opt.id
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover-fine:hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by house">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  House
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                  {HOUSE_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={houseFilter === opt.id}
                      onClick={() => {
                        setHouseFilter(opt.id);
                        setUsersPage(1);
                      }}
                      className={cn(
                        "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors",
                        houseFilter === opt.id
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover-fine:hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                  {STATUS_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={statusFilter === opt.id}
                      onClick={() => {
                        setStatusFilter(opt.id);
                        setUsersPage(1);
                      }}
                      className={cn(
                        "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors",
                        statusFilter === opt.id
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
          </div>

          {loadingUsers ? (
            <div className="flex justify-center py-12">
              <CryptidCipherLoader label="Loading identity directory…" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="m-0 text-sm font-semibold text-foreground">
                No identities match the current filters
              </p>
              <p className="m-0 text-xs text-muted-foreground">
                Try broadening the role, house, status, or search filter.
              </p>
              {hasUserFilters ? (
                <Button type="button" size="sm" variant="outline" onClick={clearUserFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border">
              <div className="divide-y divide-border">
                {users.map((u) => {
                  const allowCount = u.overrides.filter((o) => o.effect === "ALLOW").length;
                  const denyCount = u.overrides.filter((o) => o.effect === "DENY").length;
                  return (
                    <div
                      key={u.id}
                      className="flex flex-col justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/20 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {u.name}
                          </span>
                          {u.id === currentUser?.id ? (
                            <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                              You
                            </span>
                          ) : null}
                          <RoleBadge role={u.role} />
                          {u.role !== "IAM" ? <HouseBadge house={u.house} /> : null}
                          {u.isLocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-house-red/30 bg-house-red/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-house-red">
                              <Lock size={10} /> Locked
                            </span>
                          ) : null}
                          {!u.emailVerified ? (
                            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-500">
                              Unverified
                            </span>
                          ) : null}
                          {u.isTotpEnabled ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-house-green/30 bg-house-green/10 px-2 py-0.5 font-mono text-[10px] font-medium text-house-green">
                              <Smartphone size={10} /> 2FA
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
                          <span className="truncate">{u.email}</span>
                          {u.rollNo ? <span>· {u.rollNo}</span> : null}
                          <span>· {u.effectivePermissions.length} perms</span>
                          {allowCount > 0 ? (
                            <span className="text-house-green">+{allowCount} allow</span>
                          ) : null}
                          {denyCount > 0 ? (
                            <span className="text-house-red">-{denyCount} deny</span>
                          ) : null}
                          <span>· {u.activeSessions} active session{u.activeSessions === 1 ? "" : "s"}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openManageDialog(u)}
                        >
                          <KeyRound size={13} />
                          <span>Manage access</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
              <span className="font-mono">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} users
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pagination.page <= 1}
                  onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} /> Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setUsersPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  Next <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* SUB-VIEW 2: ROLE POLICIES MATRIX */}
      {subView === "policies" ? (
        loadingPolicies ? (
          <div className="flex justify-center py-12">
            <CryptidCipherLoader label="Loading IAM policies…" />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-secondary/20 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  Default role permission policies
                </h3>
                <p className="m-0 max-w-[68ch] text-xs leading-relaxed text-muted-foreground">
                  Changes here take effect immediately across the backend API and web portal for every account in that role. Individual accounts can still receive explicit{" "}
                  <span className="font-mono text-house-green">ALLOW</span> or{" "}
                  <span className="font-mono text-house-red">DENY</span> overrides under Users &amp; roles.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(["TEACHER", "STUDENT"] as const).map((r) => {
                  const roleLabel = ROLE_LABELS[r];
                  const isConfirmingReset = confirmResetRole === r;
                  const affectedCount =
                    r === "TEACHER"
                      ? (summary?.teacherCount ?? 0)
                      : (summary?.studentCount ?? 0);
                  return (
                    <div key={r} className="flex flex-wrap items-center gap-1.5">
                      {isRoleDraftDirty(r) ? (
                        <>
                          <span className="font-mono text-[11px] text-[#C2410C] dark:text-[#FF7A38]">
                            Affects {affectedCount} {affectedCount === 1 ? "account" : "accounts"}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={savePolicyMutation.isPending}
                            onClick={() =>
                              setPolicyDrafts((prev) => {
                                const next = { ...prev };
                                delete next[r];
                                return next;
                              })
                            }
                          >
                            Discard
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={savePolicyMutation.isPending}
                            onClick={() =>
                              savePolicyMutation.mutate({
                                role: r,
                                permissions: Array.from(getRoleDraftSet(r)),
                              })
                            }
                          >
                            <Check size={13} /> Save {roleLabel} policy
                          </Button>
                        </>
                      ) : null}
                      {policiesData?.policies[r]?.isCustomized ? (
                        isConfirmingReset ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                            <span className="text-xs font-medium text-house-red">
                              Reset {roleLabel} defaults?
                            </span>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={savePolicyMutation.isPending}
                              onClick={() => setConfirmResetRole(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="destructive"
                              loading={
                                savePolicyMutation.isPending &&
                                savePolicyMutation.variables?.role === r &&
                                Boolean(savePolicyMutation.variables?.reset)
                              }
                              disabled={savePolicyMutation.isPending}
                              onClick={() =>
                                savePolicyMutation.mutate({ role: r, reset: true })
                              }
                            >
                              Confirm
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={savePolicyMutation.isPending}
                            onClick={() => setConfirmResetRole(r)}
                          >
                            <RotateCcw size={12} /> Reset {roleLabel} defaults
                          </Button>
                        )
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {groupedCatalog.map(({ group, items }) => (
              <div
                key={group}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                <div className="flex items-center justify-between border-b border-border bg-secondary/35 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:grid sm:grid-cols-12 sm:px-5">
                  <div className="sm:col-span-6">{group}</div>
                  <div className="hidden text-center sm:col-span-2 sm:block">Student</div>
                  <div className="hidden text-center sm:col-span-2 sm:block">Teacher</div>
                  <div className="hidden text-center text-[#FF5400] sm:col-span-2 sm:block">IAM</div>
                </div>
                <div className="divide-y divide-border/80">
                  {items.map((perm) => {
                    const studentHas = getRoleDraftSet("STUDENT").has(perm.key);
                    const teacherHas = getRoleDraftSet("TEACHER").has(perm.key);
                    return (
                      <div
                        key={perm.key}
                        className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-secondary/15 sm:grid sm:grid-cols-12 sm:items-center sm:gap-2 sm:px-5"
                      >
                        <div className="min-w-0 sm:col-span-6 sm:pr-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {perm.label}
                            </span>
                            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {perm.key}
                            </code>
                          </div>
                          <p className="mt-0.5 mb-0 text-[11px] leading-snug text-muted-foreground">
                            {perm.description}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-secondary/20 p-2.5 sm:contents sm:border-0 sm:bg-transparent sm:p-0">
                          {(["STUDENT", "TEACHER"] as const).map((r) => {
                            const enabled = r === "STUDENT" ? studentHas : teacherHas;
                            return (
                              <div
                                key={r}
                                className="flex flex-col items-center justify-center gap-1.5 sm:col-span-2 sm:flex-row sm:gap-0"
                              >
                                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:hidden">
                                  {ROLE_LABELS[r]}
                                </span>
                                {perm.iamOnly ? (
                                  <span
                                    title="Exclusive to IAM role"
                                    className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                                  >
                                    <Lock size={9} /> IAM
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={enabled}
                                    aria-label={`${perm.label} for ${ROLE_LABELS[r]}`}
                                    onClick={() => toggleRolePolicyPerm(r, perm.key)}
                                    className={cn(
                                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
                                      enabled
                                        ? "border-house-green/40 bg-house-green"
                                        : "border-border bg-secondary",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "pointer-events-none block size-4 rounded-full bg-white shadow-xs transition-transform",
                                        enabled ? "translate-x-5" : "translate-x-0.5",
                                      )}
                                    />
                                  </button>
                                )}
                              </div>
                            );
                          })}

                          <div className="flex flex-col items-center justify-center gap-1.5 sm:col-span-2 sm:flex-row sm:gap-0">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF5400] sm:hidden">
                              IAM
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF5400]/30 bg-[#FF5400]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF5400]">
                              <Check size={10} /> Always
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* SUB-VIEW 3: PLATFORM CONFIGURATION */}
      {subView === "config" ? <AdminPlatformConfigView /> : null}

      {/* SUB-VIEW 4: AUDIT TRAIL */}
      {subView === "audit" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/20 p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={auditQ}
                  onChange={(e) => {
                    setAuditQ(e.target.value);
                    setAuditPage(1);
                  }}
                  placeholder="Search audit events, actors, or target IDs…"
                  aria-label="Search audit trail"
                  className="bg-card pl-9"
                />
              </div>

              <div className="flex items-center gap-2">
                {hasAuditFilters ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={clearAuditFilters}
                  >
                    Clear filters
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void refetchAudit()}
                >
                  <RefreshCw size={13} /> Refresh
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5" role="group" aria-label="Filter by target type">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Target
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-0.5">
                {AUDIT_TARGET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={auditTargetFilter === opt.id}
                    onClick={() => {
                      setAuditTargetFilter(opt.id);
                      setAuditPage(1);
                    }}
                    className={cn(
                      "min-h-[26px] cursor-pointer rounded-lg px-2.5 py-0.5 text-xs font-medium transition-colors",
                      auditTargetFilter === opt.id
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

          {loadingAudit ? (
            <div className="flex justify-center py-12">
              <CryptidCipherLoader label="Loading audit trail…" />
            </div>
          ) : (auditData?.logs?.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="m-0 text-sm font-semibold text-foreground">
                No audit events recorded for this filter
              </p>
              <p className="m-0 text-xs text-muted-foreground">
                Try clearing the search query or selecting All target types.
              </p>
              {hasAuditFilters ? (
                <Button type="button" size="sm" variant="outline" onClick={clearAuditFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border divide-y divide-border">
              {auditData!.logs.map((log) => {
                const metadataEntries = log.metadata ? Object.entries(log.metadata) : [];
                const targetEmail =
                  log.metadata && typeof log.metadata.email === "string"
                    ? log.metadata.email
                    : null;
                const showRaw = rawAuditIds.has(log.id);
                return (
                  <div key={log.id} className="bg-card px-5 py-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title={log.action}
                          className="rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground"
                        >
                          {formatAuditAction(log.action)}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatAuditTargetType(log.targetType)} ·{" "}
                          {targetEmail ? targetEmail : log.targetId.slice(0, 12)}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Actor:</span>
                        <span className="font-medium text-foreground">
                          {log.actor ? `${log.actor.name} (${log.actor.email})` : log.actorId}
                        </span>
                        {log.actor ? <RoleBadge role={log.actor.role} /> : null}
                      </div>
                      {metadataEntries.length > 0 ? (
                        <button
                          type="button"
                          aria-expanded={showRaw}
                          onClick={() => toggleRawAudit(log.id)}
                          className="min-h-[24px] cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          {showRaw ? "Hide raw JSON" : "Raw JSON"}
                        </button>
                      ) : null}
                    </div>
                    {metadataEntries.length > 0 ? (
                      showRaw ? (
                        <pre className="m-0 overflow-x-auto rounded-lg border border-border/70 bg-secondary/35 px-3 py-2 font-mono text-[11px] text-muted-foreground">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {metadataEntries.map(([key, val]) => (
                            <span
                              key={key}
                              className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-secondary/35 px-2 py-0.5 font-mono text-[11px]"
                            >
                              <span className="text-muted-foreground">{key}:</span>
                              <span className="text-foreground">{formatMetadataValue(val)}</span>
                            </span>
                          ))}
                        </div>
                      )
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {auditData?.pagination && auditData.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
              <span className="font-mono">
                Page {auditData.pagination.page} of {auditData.pagination.totalPages} ·{" "}
                {auditData.pagination.total} events
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={auditData.pagination.page <= 1}
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} /> Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={auditData.pagination.page >= auditData.pagination.totalPages}
                  onClick={() =>
                    setAuditPage((p) =>
                      Math.min(auditData.pagination.totalPages, p + 1),
                    )
                  }
                >
                  Next <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* PROVISION ACCOUNT DIALOG */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) {
            setCreateFeedback(null);
            setCreateEmailTouched(false);
            setCreateEmailError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Provision new account</DialogTitle>
            <DialogDescription>
              Create a Student, Teacher, or IAM account directly from the web portal without database scripts.
            </DialogDescription>
          </DialogHeader>

          {createFeedback ? (
            <div
              role={createFeedback.type === "error" ? "alert" : "status"}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                createFeedback.type === "error"
                  ? "border-house-red/30 bg-house-red/10 text-house-red"
                  : "border-house-green/30 bg-house-green/10 text-house-green",
              )}
            >
              <span>{createFeedback.text}</span>
              <button
                type="button"
                onClick={() => setCreateFeedback(null)}
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          ) : null}

          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setCreateFeedback(null);
              const emailErr = getSeceEmailError(createForm.email);
              if (emailErr) {
                setCreateEmailTouched(true);
                setCreateEmailError(emailErr);
                document.getElementById("iam-create-email")?.focus();
                return;
              }
              if (!createForm.name.trim()) {
                setCreateFeedback({
                  type: "error",
                  text: "Enter the user's full name.",
                });
                document.getElementById("iam-create-name")?.focus();
                return;
              }
              if (!createForm.password) {
                setCreateFeedback({
                  type: "error",
                  text: "Enter or generate a temporary password.",
                });
                document.getElementById("iam-create-password")?.focus();
                return;
              }
              setCreateEmailError(null);
              createUserMutation.mutate();
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="iam-create-name">Full name</Label>
                <Input
                  id="iam-create-name"
                  required
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="Dr. Priya Nair"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="iam-create-roll">Roll / Staff ID (optional)</Label>
                <Input
                  id="iam-create-roll"
                  value={createForm.rollNo}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, rollNo: e.target.value }))
                  }
                  placeholder="FAC-014"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="iam-create-email">College email (@sece.ac.in)</Label>
              <Input
                id="iam-create-email"
                type="email"
                required
                value={createForm.email}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setCreateForm((f) => ({ ...f, email: nextVal }));
                  if (createFeedback?.type === "error") {
                    setCreateFeedback(null);
                  }
                  if (
                    createEmailTouched ||
                    createEmailError ||
                    hasTypedEmailDomain(nextVal)
                  ) {
                    setCreateEmailError(
                      getSeceEmailError(nextVal, { allowEmpty: true }),
                    );
                  } else {
                    setCreateEmailError(null);
                  }
                }}
                onBlur={() => {
                  setCreateEmailTouched(true);
                  if (createForm.email.trim()) {
                    setCreateEmailError(getSeceEmailError(createForm.email));
                  }
                }}
                aria-invalid={Boolean(createEmailError) || undefined}
                aria-describedby={
                  createEmailError
                    ? "iam-create-email-error iam-create-email-hint"
                    : "iam-create-email-hint"
                }
                placeholder="priya.nair@sece.ac.in"
                className={cn(
                  "font-mono text-xs",
                  createEmailError &&
                    "border-house-red focus-visible:ring-house-red/25",
                )}
              />
              {createEmailError ? (
                <p
                  id="iam-create-email-error"
                  role="alert"
                  className="m-0 text-xs font-medium text-house-red"
                >
                  {createEmailError}
                </p>
              ) : null}
              <p
                id="iam-create-email-hint"
                className="m-0 text-[11px] text-muted-foreground"
              >
                Only official @sece.ac.in emails are allowed for students,
                teachers, and IAM accounts. Personal emails are blocked.
              </p>
            </div>

            <div className={cn("grid gap-3", createForm.role === "IAM" ? "grid-cols-1" : "grid-cols-2")}>
              <div className="space-y-1.5">
                <Label htmlFor="iam-create-role">Initial role</Label>
                <select
                  id="iam-create-role"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, role: e.target.value as Role }))
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              {createForm.role !== "IAM" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="iam-create-house">House</Label>
                  <select
                    id="iam-create-house"
                    value={createForm.house}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, house: e.target.value as House }))
                    }
                    className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                  >
                    {ALL_HOUSES.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="iam-create-password">Temporary password</Label>
                <button
                  type="button"
                  onClick={() =>
                    setCreateForm((f) => ({
                      ...f,
                      password: generateStrongPassword(),
                    }))
                  }
                  className="cursor-pointer font-mono text-[11px] text-[#FF5400] hover:underline"
                >
                  Generate strong password
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id="iam-create-password"
                  type="text"
                  required
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, password: e.target.value }))
                  }
                  placeholder="Min 8 chars, upper, lower, number, symbol"
                  className="flex-1 font-mono text-xs"
                />
                <CopyButton
                  value={createForm.password}
                  size="sm"
                  label="Copy"
                  copiedLabel="Copied"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={createForm.emailVerified}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, emailVerified: e.target.checked }))
                }
              />
              Mark email as verified immediately (can log in right away)
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createUserMutation.isPending}>
                {createUserMutation.isPending ? "Creating…" : "Create account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MANAGE USER ACCESS DIALOG */}
      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUser(null);
            setManageFeedback(null);
            setConfirmManageAction(null);
          }
        }}
      >
        <DialogContent className="max-h-[88vh] sm:max-w-3xl overflow-y-auto">
          {selectedUser ? (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle>{selectedUser.name}</DialogTitle>
                  <RoleBadge role={selectedUser.role} />
                  {selectedUser.role !== "IAM" ? (
                    <HouseBadge house={selectedUser.house} />
                  ) : null}
                </div>
                <DialogDescription className="font-mono text-xs">
                  {selectedUser.email}
                  {selectedUser.rollNo ? ` · ${selectedUser.rollNo}` : ""} ·{" "}
                  {selectedUser.activeSessions} active session
                  {selectedUser.activeSessions === 1 ? "" : "s"}
                </DialogDescription>
              </DialogHeader>

              {manageFeedback ? (
                <div
                  role={manageFeedback.type === "error" ? "alert" : "status"}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    manageFeedback.type === "error"
                      ? "border-house-red/30 bg-house-red/10 text-house-red"
                      : "border-house-green/30 bg-house-green/10 text-house-green",
                  )}
                >
                  <span>{manageFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setManageFeedback(null)}
                    className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 hover:opacity-100"
                    aria-label="Dismiss message"
                  >
                    ✕
                  </button>
                </div>
              ) : null}

              <div className="space-y-6 py-2">
                {/* 1. Role Elevation / Demotion */}
                <section className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                      Role assignment
                    </h4>
                    {isEditingSelf ? (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        Self-demotion is blocked for safety
                      </span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor="iam-manage-role" className="text-[11px] text-muted-foreground">
                        Role
                      </Label>
                      <select
                        id="iam-manage-role"
                        disabled={isEditingSelf}
                        value={draftRole}
                        onChange={(e) => setDraftRole(e.target.value as Role)}
                        className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-6">
                      <Label htmlFor="iam-manage-role-reason" className="text-[11px] text-muted-foreground">
                        Audit reason (optional)
                      </Label>
                      <Input
                        id="iam-manage-role-reason"
                        disabled={isEditingSelf}
                        value={draftRoleReason}
                        onChange={(e) => setDraftRoleReason(e.target.value)}
                        placeholder="e.g. Appointed House Faculty Lead"
                        className="text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 sm:col-span-3"
                      disabled={
                        changeRoleMutation.isPending ||
                        draftRole === selectedUser.role ||
                        isEditingSelf
                      }
                      onClick={() =>
                        changeRoleMutation.mutate({
                          userId: selectedUser.id,
                          role: draftRole,
                          reason: draftRoleReason,
                        })
                      }
                    >
                      {changeRoleMutation.isPending ? "Applying…" : "Apply role"}
                    </Button>
                  </div>
                  {isEditingSelf ? (
                    <p className="m-0 text-[11px] text-muted-foreground">
                      Your active IAM session cannot be demoted from itself. Ask another IAM administrator if you need to step down.
                    </p>
                  ) : null}
                  {draftRole === "IAM" && selectedUser.role !== "IAM" ? (
                    <div className="flex items-start gap-2 rounded-lg border border-[#FF5400]/30 bg-[#FF5400]/10 px-3 py-2 text-[11px] text-[#FF5400]">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>
                        Promoting to <strong>IAM</strong> grants unrestricted control over all users, roles, policies, and term resets.
                      </span>
                    </div>
                  ) : null}
                </section>

                {/* 2. House (non-IAM only) + Security Quick Actions */}
                <section
                  className={cn(
                    "grid grid-cols-1 gap-4",
                    selectedUser.role !== "IAM" ? "sm:grid-cols-2" : "",
                  )}
                >
                  {selectedUser.role !== "IAM" ? (
                    <div className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                      <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                        House assignment
                      </h4>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <div className="min-w-0 flex-1 space-y-1">
                          <Label htmlFor="iam-manage-house" className="text-[11px] text-muted-foreground">
                            Assigned house
                          </Label>
                          <select
                            id="iam-manage-house"
                            value={draftHouse}
                            onChange={(e) => setDraftHouse(e.target.value as House)}
                            className="h-9 w-full min-w-[116px] rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                          >
                            {ALL_HOUSES.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 shrink-0 whitespace-nowrap"
                          disabled={
                            changeHouseMutation.isPending ||
                            draftHouse === selectedUser.house
                          }
                          onClick={() =>
                            changeHouseMutation.mutate({
                              userId: selectedUser.id,
                              house: draftHouse,
                            })
                          }
                        >
                          {changeHouseMutation.isPending ? "Moving…" : "Move house"}
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                    <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                      Session &amp; security controls
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      {!selectedUser.emailVerified ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={accountActionMutation.isPending}
                          onClick={() =>
                            accountActionMutation.mutate({
                              userId: selectedUser.id,
                              action: "verify-email",
                            })
                          }
                        >
                          <MailCheck size={13} /> Verify email
                        </Button>
                      ) : null}

                      {confirmManageAction === "revoke-sessions" ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                          <span className="text-xs font-medium text-house-red">
                            Force logout?
                          </span>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={accountActionMutation.isPending}
                            onClick={() => setConfirmManageAction(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            loading={
                              accountActionMutation.isPending &&
                              accountActionMutation.variables?.action === "revoke-sessions"
                            }
                            disabled={accountActionMutation.isPending}
                            onClick={() =>
                              accountActionMutation.mutate({
                                userId: selectedUser.id,
                                action: "revoke-sessions",
                              })
                            }
                          >
                            Confirm
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={accountActionMutation.isPending}
                          onClick={() => setConfirmManageAction("revoke-sessions")}
                        >
                          <LogOut size={13} /> Force logout
                        </Button>
                      )}

                      {selectedUser.isTotpEnabled ? (
                        confirmManageAction === "reset-totp" ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2.5 py-1">
                            <span className="text-xs font-medium text-house-red">
                              Reset 2FA?
                            </span>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={accountActionMutation.isPending}
                              onClick={() => setConfirmManageAction(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="destructive"
                              loading={
                                accountActionMutation.isPending &&
                                accountActionMutation.variables?.action === "reset-totp"
                              }
                              disabled={accountActionMutation.isPending}
                              onClick={() =>
                                accountActionMutation.mutate({
                                  userId: selectedUser.id,
                                  action: "reset-totp",
                                })
                              }
                            >
                              Confirm
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={accountActionMutation.isPending}
                            onClick={() => setConfirmManageAction("reset-totp")}
                          >
                            <Smartphone size={13} /> Reset 2FA
                          </Button>
                        )
                      ) : null}
                    </div>
                  </div>
                </section>

                {/* Reset Password (non-self accounts) */}
                {!isEditingSelf ? (
                  <section className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                          Temporary password reset
                        </h4>
                        <p className="mt-0.5 mb-0 text-[11px] text-muted-foreground">
                          Sets a new password immediately and signs out all active sessions for this user.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDraftNewPassword(generateStrongPassword())}
                        className="cursor-pointer font-mono text-[11px] text-[#FF5400] hover:underline"
                      >
                        Generate strong password
                      </button>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        id="iam-manage-reset-password"
                        type="text"
                        value={draftNewPassword}
                        onChange={(e) => setDraftNewPassword(e.target.value)}
                        placeholder="Min 8 chars, upper, lower, number, symbol"
                        className="flex-1 font-mono text-xs"
                      />
                      {draftNewPassword ? (
                        <CopyButton
                          value={draftNewPassword}
                          size="sm"
                          label="Copy"
                          copiedLabel="Copied"
                        />
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 shrink-0 whitespace-nowrap"
                        disabled={
                          resetPasswordMutation.isPending ||
                          draftNewPassword.trim().length < 8
                        }
                        onClick={() =>
                          resetPasswordMutation.mutate({
                            userId: selectedUser.id,
                            password: draftNewPassword,
                          })
                        }
                      >
                        {resetPasswordMutation.isPending
                          ? "Updating…"
                          : "Set password"}
                      </Button>
                    </div>
                  </section>
                ) : null}

                {/* Account Lockout */}
                <section className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                      Account lockout
                    </h4>
                    {selectedUser.isLocked ? (
                      <span className="font-mono text-[11px] font-semibold text-house-red">
                        Locked until{" "}
                        {selectedUser.lockedUntil
                          ? new Date(selectedUser.lockedUntil).toLocaleString()
                          : "manual unlock"}
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-house-green">
                        Active
                      </span>
                    )}
                  </div>
                  {selectedUser.isLocked ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={lockMutation.isPending}
                      onClick={() =>
                        lockMutation.mutate({
                          userId: selectedUser.id,
                          locked: false,
                        })
                      }
                    >
                      <Unlock size={13} /> Unlock account
                    </Button>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                        <div className="space-y-1 sm:col-span-4">
                          <Label htmlFor="iam-manage-lock-hours" className="text-[11px] text-muted-foreground">
                            Duration
                          </Label>
                          <select
                            id="iam-manage-lock-hours"
                            disabled={isEditingSelf}
                            value={draftLockHours}
                            onChange={(e) => setDraftLockHours(e.target.value)}
                            className="h-9 w-full min-w-[118px] rounded-lg border border-border bg-background px-2.5 text-xs text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <option value="24">24 hours</option>
                            <option value="168">7 days</option>
                            <option value="720">30 days</option>
                            <option value="43800">Indefinite (5y)</option>
                          </select>
                        </div>
                        <div className="space-y-1 sm:col-span-5">
                          <Label htmlFor="iam-manage-lock-reason" className="text-[11px] text-muted-foreground">
                            Lock reason (optional)
                          </Label>
                          <Input
                            id="iam-manage-lock-reason"
                            disabled={isEditingSelf}
                            value={draftLockReason}
                            onChange={(e) => setDraftLockReason(e.target.value)}
                            placeholder="Recorded in audit log"
                            className="text-xs"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          {confirmManageAction === "lock" ? (
                            <div className="flex items-center justify-end gap-1.5 rounded-lg border border-house-red/30 bg-house-red/10 px-2 py-1">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={lockMutation.isPending}
                                onClick={() => setConfirmManageAction(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="destructive"
                                loading={lockMutation.isPending}
                                disabled={lockMutation.isPending}
                                onClick={() =>
                                  lockMutation.mutate({
                                    userId: selectedUser.id,
                                    locked: true,
                                    hours: Number(draftLockHours) || 24,
                                    reason: draftLockReason,
                                  })
                                }
                              >
                                Confirm lock
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={lockMutation.isPending || isEditingSelf}
                              className="h-9 w-full whitespace-nowrap border-house-red/35 text-house-red hover:bg-house-red/10"
                              onClick={() => setConfirmManageAction("lock")}
                            >
                              <Lock size={13} /> Lock account
                            </Button>
                          )}
                        </div>
                      </div>
                      {isEditingSelf ? (
                        <p className="m-0 text-[11px] text-muted-foreground">
                          Self-lockout is blocked so you cannot lock yourself out of the console.
                        </p>
                      ) : null}
                    </div>
                  )}
                </section>

                {/* Per-User Permission Overrides (Student & Teacher only) */}
                {selectedUser.role !== "IAM" ? (
                  <section className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-foreground">
                          Per-user permission overrides
                        </h4>
                        <p className="mt-0.5 mb-0 text-[11px] text-muted-foreground">
                          Grant a specific capability to a student coordinator or restrict a specific teacher without changing their role.
                        </p>
                      </div>
                      <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-[11px] text-foreground">
                        Effective: {previewEffectivePermissions.size} /{" "}
                        {catalog.filter((p) => !p.iamOnly).length} delegatable
                      </span>
                    </div>

                    <div className="space-y-3">
                      {groupedCatalog.map(({ group, items }) => (
                        <div key={group} className="space-y-1.5">
                          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            {group}
                          </div>
                          <div className="divide-y divide-border/70 rounded-xl border border-border bg-card">
                            {items
                              .filter((p) => !p.iamOnly)
                              .map((perm) => {
                                const state = draftOverrides[perm.key] ?? "INHERIT";
                                const effective = previewEffectivePermissions.has(perm.key);
                                return (
                                  <div
                                    key={perm.key}
                                    className="flex flex-col justify-between gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium text-foreground">
                                          {perm.label}
                                        </span>
                                        <span
                                          className={cn(
                                            "rounded-full px-1.5 py-0.2 font-mono text-[9px] font-semibold uppercase",
                                            effective
                                              ? "bg-house-green/15 text-house-green"
                                              : "bg-secondary text-muted-foreground",
                                          )}
                                        >
                                          {effective ? "Active" : "Off"}
                                        </span>
                                      </div>
                                      <code className="font-mono text-[10px] text-muted-foreground">
                                        {perm.key}
                                      </code>
                                    </div>

                                    <div
                                      role="group"
                                      aria-label={`Override for ${perm.label}`}
                                      className="inline-flex shrink-0 rounded-lg border border-border bg-secondary/50 p-0.5 text-[11px] font-medium"
                                    >
                                      {(["INHERIT", "ALLOW", "DENY"] as const).map((opt) => (
                                        <button
                                          key={opt}
                                          type="button"
                                          aria-pressed={state === opt}
                                          onClick={() =>
                                            setDraftOverrides((prev) => ({
                                              ...prev,
                                              [perm.key]: opt,
                                            }))
                                          }
                                          className={cn(
                                            "min-h-[28px] cursor-pointer rounded-md px-2.5 py-1 font-mono text-[10px] transition-colors",
                                            state === opt
                                              ? opt === "ALLOW"
                                                ? "bg-house-green text-white"
                                                : opt === "DENY"
                                                  ? "bg-house-red text-white"
                                                  : "bg-foreground text-background"
                                              : "text-muted-foreground hover:text-foreground",
                                          )}
                                        >
                                          {opt}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDraftOverrides({})}
                      >
                        Clear all overrides
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={saveOverridesMutation.isPending}
                        onClick={() => {
                          const overrides = Object.entries(draftOverrides)
                            .filter(
                              ([, effect]) =>
                                effect === "ALLOW" || effect === "DENY",
                            )
                            .map(([permission, effect]) => ({
                              permission: permission as Permission,
                              effect: effect as PermissionEffect,
                            }));
                          saveOverridesMutation.mutate({
                            userId: selectedUser.id,
                            overrides,
                          });
                        }}
                      >
                        {saveOverridesMutation.isPending
                          ? "Saving…"
                          : "Save permission overrides"}
                      </Button>
                    </div>
                  </section>
                ) : (
                  <div className="rounded-xl border border-[#FF5400]/25 bg-[#FF5400]/10 px-4 py-3 text-xs text-[#FF5400]">
                    <strong>Full IAM access ({catalog.length} / {catalog.length}):</strong>{" "}
                    IAM accounts hold unrestricted platform governance across every module.
                  </div>
                )}

                {/* Danger Zone: Permanent Account Deletion */}
                {!isEditingSelf ? (
                  <section className="space-y-3 rounded-xl border border-house-red/30 bg-house-red/[0.04] p-4">
                    <div>
                      <h4 className="m-0 text-xs font-semibold uppercase tracking-wider text-house-red">
                        Danger zone: delete account
                      </h4>
                      <p className="mt-0.5 mb-0 text-[11px] text-muted-foreground">
                        Permanently removes this account and its private records. Public Hall of Fame spotlights and opportunities remain preserved.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        aria-label="Confirm email to delete account"
                        value={deleteConfirmEmail}
                        onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                        placeholder={`Type ${selectedUser.email} to confirm`}
                        className="flex-1 bg-card font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="h-9 shrink-0 whitespace-nowrap"
                        disabled={
                          deleteUserMutation.isPending ||
                          deleteConfirmEmail.trim().toLowerCase() !==
                            selectedUser.email.toLowerCase()
                        }
                        onClick={() =>
                          deleteUserMutation.mutate({
                            userId: selectedUser.id,
                            confirmEmail: deleteConfirmEmail.trim(),
                          })
                        }
                      >
                        <Trash2 size={13} />
                        <span>
                          {deleteUserMutation.isPending
                            ? "Deleting…"
                            : "Delete account"}
                        </span>
                      </Button>
                    </div>
                  </section>
                ) : null}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedUser(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
