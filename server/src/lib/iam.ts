import type { Prisma, Role } from "@prisma/client";
import {
  DEFAULT_ROLE_PERMISSIONS,
  IAM_PERMISSIONS,
  computeEffectivePermissions,
  isIamExclusivePermission,
  isValidPermission,
  type Permission,
  type PermissionEffect,
} from "shared";
import { prisma } from "./db.js";

const CACHE_TTL_MS = process.env.NODE_ENV === "test" ? 0 : 10_000;

export interface ResolvedUserAccess {
  userId: string;
  role: Role;
  tokenVersion: number;
  lockedUntil: Date | null;
  permissions: Permission[];
}

export interface RolePolicyRecord {
  role: Role;
  permissions: Permission[];
  isCustomized: boolean;
  updatedAt: Date | null;
  updatedById: string | null;
}

interface CachedEntry<T> {
  value: T;
  expiresAt: number;
}

let policyCache: CachedEntry<Record<Role, RolePolicyRecord>> | null = null;
const userAccessCache = new Map<string, CachedEntry<ResolvedUserAccess>>();

export function invalidateIamPolicyCache(): void {
  policyCache = null;
  userAccessCache.clear();
}

export function invalidateIamUserCache(userId: string): void {
  userAccessCache.delete(userId);
}

export function sanitizeRolePermissions(
  role: Role,
  rawPermissions: readonly string[],
): Permission[] {
  if (role === "IAM") {
    return [...IAM_PERMISSIONS];
  }
  const allowed = new Set<Permission>();
  for (const item of rawPermissions) {
    if (isValidPermission(item) && !isIamExclusivePermission(item)) {
      allowed.add(item);
    }
  }
  return IAM_PERMISSIONS.filter((p) => allowed.has(p));
}

export async function getRolePolicies(): Promise<Record<Role, RolePolicyRecord>> {
  const now = Date.now();
  if (CACHE_TTL_MS > 0 && policyCache && policyCache.expiresAt > now) {
    return policyCache.value;
  }

  const rows = await prisma.rolePolicy.findMany();
  const byRole = new Map(rows.map((r) => [r.role, r]));

  const buildRecord = (role: Role): RolePolicyRecord => {
    if (role === "IAM") {
      return {
        role: "IAM",
        permissions: [...IAM_PERMISSIONS],
        isCustomized: false,
        updatedAt: null,
        updatedById: null,
      };
    }

    const row = byRole.get(role);
    if (!row) {
      return {
        role,
        permissions: [...DEFAULT_ROLE_PERMISSIONS[role]],
        isCustomized: false,
        updatedAt: null,
        updatedById: null,
      };
    }

    return {
      role,
      permissions: sanitizeRolePermissions(role, row.permissions),
      isCustomized: true,
      updatedAt: row.updatedAt,
      updatedById: row.updatedById,
    };
  };

  const result: Record<Role, RolePolicyRecord> = {
    STUDENT: buildRecord("STUDENT"),
    TEACHER: buildRecord("TEACHER"),
    IAM: buildRecord("IAM"),
  };

  if (CACHE_TTL_MS > 0) {
    policyCache = { value: result, expiresAt: now + CACHE_TTL_MS };
  }

  return result;
}

export async function resolveUserAccess(
  userId: string,
): Promise<ResolvedUserAccess | null> {
  const now = Date.now();
  if (CACHE_TTL_MS > 0) {
    const cached = userAccessCache.get(userId);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }
  }

  const [user, policies] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        tokenVersion: true,
        lockedUntil: true,
        permissionOverrides: {
          select: {
            permission: true,
            effect: true,
          },
        },
      },
    }),
    getRolePolicies(),
  ]);

  if (!user) {
    return null;
  }

  const validOverrides = user.permissionOverrides
    .filter((o): o is { permission: Permission; effect: PermissionEffect } =>
      isValidPermission(o.permission),
    );

  const permissions = computeEffectivePermissions(
    user.role,
    policies[user.role].permissions,
    validOverrides,
  );

  const resolved: ResolvedUserAccess = {
    userId: user.id,
    role: user.role,
    tokenVersion: user.tokenVersion,
    lockedUntil: user.lockedUntil,
    permissions,
  };

  if (CACHE_TTL_MS > 0) {
    userAccessCache.set(userId, {
      value: resolved,
      expiresAt: now + CACHE_TTL_MS,
    });
  }

  return resolved;
}

export function hasPermission(
  user: { role: Role; permissions?: readonly Permission[] } | undefined,
  permission: Permission,
): boolean {
  if (!user) return false;
  if (user.role === "IAM") return true;
  return Boolean(user.permissions?.includes(permission));
}

export async function revokeUserSessions(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
  await tx.refreshToken.updateMany({
    where: { userId, isRevoked: false },
    data: { isRevoked: true },
  });
}
