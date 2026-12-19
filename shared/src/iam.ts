import { z } from "zod";
import type { Role } from "./schemas/user.js";

export const IAM_PERMISSIONS = [
  "approvals:review",
  "redemptions:fulfill",
  "perks:manage",
  "badges:create",
  "badges:award",
  "discipline:manage",
  "complaints:moderate",
  "rubric:edit",
  "import:sheets",
  "participation:view",
  "reports:export",
  "spotlights:manage",
  "opportunities:manage",
  "term:reset",
  "iam:manage",
] as const;

export type Permission = (typeof IAM_PERMISSIONS)[number];

export const PermissionEnum = z.enum(IAM_PERMISSIONS);

export const PermissionEffectEnum = z.enum(["ALLOW", "DENY"]);
export type PermissionEffect = z.infer<typeof PermissionEffectEnum>;

export const IAM_EXCLUSIVE_PERMISSIONS: readonly Permission[] = ["iam:manage"];

export type PermissionGroup =
  | "Operations"
  | "Catalog & Recognition"
  | "Analytics & Sheets"
  | "Governance & IAM";

export interface PermissionDefinition {
  key: Permission;
  label: string;
  description: string;
  group: PermissionGroup;
  iamOnly?: boolean;
}

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  {
    key: "approvals:review",
    label: "Review point proofs",
    description:
      "Approve or reject student certificates, achievement submissions, and house transfer requests.",
    group: "Operations",
  },
  {
    key: "redemptions:fulfill",
    label: "Fulfill redemptions",
    description:
      "View student perk claims and mark redemption tickets as fulfilled or rejected.",
    group: "Operations",
  },
  {
    key: "discipline:manage",
    label: "Manage discipline",
    description:
      "View discipline logs and record point deductions for conduct violations.",
    group: "Operations",
  },
  {
    key: "complaints:moderate",
    label: "Moderate complaints",
    description:
      "Inspect anonymous Speak Up reports, update review status, and publish outcomes.",
    group: "Operations",
  },
  {
    key: "perks:manage",
    label: "Manage perks catalog",
    description:
      "Create, edit, restock, or retire redeemable perks in the department store.",
    group: "Catalog & Recognition",
  },
  {
    key: "badges:award",
    label: "Award badges",
    description: "Grant existing department badges to student profiles.",
    group: "Catalog & Recognition",
  },
  {
    key: "badges:create",
    label: "Create badges",
    description: "Define new badges in the department badge catalog.",
    group: "Catalog & Recognition",
  },
  {
    key: "spotlights:manage",
    label: "Manage Hall of Fame",
    description: "Publish, edit, and remove Hall of Fame spotlight stories.",
    group: "Catalog & Recognition",
  },
  {
    key: "opportunities:manage",
    label: "Manage opportunities",
    description:
      "Post, edit, and close hackathons, CTFs, internships, and workshop listings.",
    group: "Catalog & Recognition",
  },
  {
    key: "import:sheets",
    label: "Import & sync sheets",
    description:
      "Bulk-import participation spreadsheets and configure live Google Sheet links.",
    group: "Analytics & Sheets",
  },
  {
    key: "participation:view",
    label: "View participation & risk",
    description:
      "Inspect department participation matrices, house breakdowns, and inactive student lists.",
    group: "Analytics & Sheets",
  },
  {
    key: "reports:export",
    label: "Export reports",
    description:
      "Download student CSV rosters and accreditation JSON reports.",
    group: "Analytics & Sheets",
  },
  {
    key: "rubric:edit",
    label: "Edit points rubric",
    description:
      "Change activity point values, term caps, and active flags in the scoring rubric.",
    group: "Governance & IAM",
  },
  {
    key: "term:reset",
    label: "Reset semester term",
    description:
      "Archive leaderboard standings and reset student points for a new academic term.",
    group: "Governance & IAM",
  },
  {
    key: "iam:manage",
    label: "IAM & access control",
    description:
      "Raise or lower roles, provision accounts, edit role policies, override user permissions, and view audit logs.",
    group: "Governance & IAM",
    iamOnly: true,
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  STUDENT: [],
  TEACHER: [
    "approvals:review",
    "redemptions:fulfill",
    "perks:manage",
    "badges:award",
    "discipline:manage",
    "complaints:moderate",
    "import:sheets",
    "participation:view",
    "reports:export",
    "spotlights:manage",
    "opportunities:manage",
  ],
  IAM: [...IAM_PERMISSIONS],
};

export const STAFF_DASHBOARD_PERMISSIONS: readonly Permission[] = [
  "approvals:review",
  "redemptions:fulfill",
  "discipline:manage",
  "complaints:moderate",
  "import:sheets",
  "participation:view",
  "reports:export",
  "rubric:edit",
  "term:reset",
  "iam:manage",
];

export interface PermissionOverrideInput {
  permission: Permission;
  effect: PermissionEffect;
}

export function isValidPermission(value: string): value is Permission {
  return (IAM_PERMISSIONS as readonly string[]).includes(value);
}

export function isIamExclusivePermission(permission: Permission): boolean {
  return (IAM_EXCLUSIVE_PERMISSIONS as readonly string[]).includes(permission);
}

/**
 * Evaluates effective permissions using AWS-IAM-style policy resolution:
 * 1. IAM role unconditionally has every permission (prevents self-lockout).
 * 2. Non-IAM roles start from their RolePolicy (or default role policy).
 * 3. Per-user ALLOW overrides add permissions (excluding IAM-only permissions).
 * 4. Per-user DENY overrides always win and strip the permission.
 */
export function computeEffectivePermissions(
  role: Role,
  rolePermissions: readonly Permission[] | null | undefined,
  overrides: readonly PermissionOverrideInput[] = [],
): Permission[] {
  if (role === "IAM") {
    return [...IAM_PERMISSIONS];
  }

  const base = rolePermissions ?? DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  const effective = new Set<Permission>();

  for (const perm of base) {
    if (isValidPermission(perm) && !isIamExclusivePermission(perm)) {
      effective.add(perm);
    }
  }

  for (const ov of overrides) {
    if (
      ov.effect === "ALLOW" &&
      isValidPermission(ov.permission) &&
      !isIamExclusivePermission(ov.permission)
    ) {
      effective.add(ov.permission);
    }
  }

  for (const ov of overrides) {
    if (ov.effect === "DENY" && isValidPermission(ov.permission)) {
      effective.delete(ov.permission);
    }
  }

  return IAM_PERMISSIONS.filter((p) => effective.has(p));
}
