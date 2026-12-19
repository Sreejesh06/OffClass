import { Router, type Router as IRouter, type Request, type Response } from "express";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { AchievementCategory, House, Role } from "@prisma/client";
import {
  DEFAULT_ROLE_PERMISSIONS,
  HouseEnum,
  PERMISSION_CATALOG,
  PasswordSchema,
  PermissionEffectEnum,
  PermissionEnum,
  RoleEnum,
  computeEffectivePermissions,
  isIamExclusivePermission,
  isValidPermission,
  type Permission,
} from "shared";
import { prisma } from "../lib/db.js";
import { logAction } from "../lib/audit.js";
import {
  getRolePolicies,
  invalidateIamPolicyCache,
  invalidateIamUserCache,
  revokeUserSessions,
  sanitizeRolePermissions,
} from "../lib/iam.js";
import {
  DEFAULT_CATEGORY_WEIGHTS,
  getSystemConfig,
  invalidateSystemConfigCache,
  normalizeCategoryWeights,
} from "../lib/systemConfig.js";
import { recalculateHouseScores } from "../lib/scoring.js";
import { transferHouseLeaderboard } from "../lib/leaderboard.js";
import { requireAuth, requireRole } from "../middlewares/requireAuth.js";

const router: IRouter = Router();

// Every IAM route requires an authenticated user with the IAM role
router.use(requireAuth, requireRole(["IAM"]));

// Dedicated burst guard for sensitive IAM write operations (skipped in tests)
const iamMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => `iam:${req.user?.userId || "unknown"}`,
  skip: (req) =>
    process.env.NODE_ENV === "test" ||
    req.method === "GET" ||
    req.method === "HEAD",
  message: {
    error: "Too many IAM changes in a short window. Pause briefly and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(iamMutationLimiter);

const CreateUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email address is required").max(200),
  rollNo: z.string().trim().max(40).optional().nullable(),
  house: HouseEnum,
  role: RoleEnum.default("STUDENT"),
  password: PasswordSchema,
  emailVerified: z.boolean().default(true),
});

const ChangeRoleSchema = z.object({
  role: RoleEnum,
  reason: z.string().trim().max(300).optional(),
});

const ChangeHouseSchema = z.object({
  house: HouseEnum,
  reason: z.string().trim().max(300).optional(),
});

const LockUserSchema = z.object({
  locked: z.boolean(),
  hours: z.number().int().min(1).max(24 * 365 * 5).optional(),
  reason: z.string().trim().max(300).optional(),
});

const UserOverridesSchema = z.object({
  overrides: z.array(
    z.object({
      permission: PermissionEnum,
      effect: PermissionEffectEnum,
      reason: z.string().trim().max(240).optional().nullable(),
    })
  ),
});

const UpdateRolePolicySchema = z.object({
  permissions: z.array(PermissionEnum).optional(),
  reset: z.boolean().optional(),
});

const AdminResetPasswordSchema = z.object({
  password: PasswordSchema,
  reason: z.string().trim().max(300).optional(),
});

const DeleteUserSchema = z.object({
  confirmEmail: z.string().trim().email("Confirm the user's exact email address"),
  reason: z.string().trim().max(300).optional(),
});

const UpdateSystemConfigSchema = z.object({
  allowedEmailDomains: z
    .array(z.string().trim().min(2).max(100))
    .min(1, "At least one allowed email domain is required")
    .max(20)
    .optional(),
  openSignupEnabled: z.boolean().optional(),
  requireEmailVerification: z.boolean().optional(),
  requireStaffTotp: z.boolean().optional(),
  activeTermName: z.string().trim().min(1).max(60).optional(),
  complaintsEnabled: z.boolean().optional(),
  redemptionsEnabled: z.boolean().optional(),
  houseTransfersEnabled: z.boolean().optional(),
  blockchainAnchoring: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(280).nullable().optional(),
  categoryWeights: z.record(z.string(), z.number().min(0).max(1)).optional(),
  resetWeights: z.boolean().optional(),
});

const ROLE_RANK: Record<Role, number> = {
  STUDENT: 0,
  TEACHER: 1,
  IAM: 2,
};

function getZodErrorMessage(err: unknown): string {
  const zErr = err as { issues?: Array<{ message?: string }> };
  return zErr?.issues?.[0]?.message || "Invalid request payload";
}

// GET /api/iam/summary — Overview counters for the IAM console
router.get("/summary", async (_req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const [
      totalUsers,
      iamCount,
      teacherCount,
      studentCount,
      lockedCount,
      unverifiedCount,
      usersWithOverrides,
      recentAuditCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "IAM" } }),
      prisma.user.count({ where: { role: "TEACHER" } }),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.user.count({ where: { lockedUntil: { gt: now } } }),
      prisma.user.count({ where: { emailVerified: null } }),
      prisma.user.count({ where: { permissionOverrides: { some: {} } } }),
      prisma.auditLog.count({
        where: {
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    res.json({
      totalUsers,
      iamCount,
      teacherCount,
      studentCount,
      lockedCount,
      unverifiedCount,
      usersWithOverrides,
      recentAuditCount,
    });
  } catch (error) {
    console.error("GET /api/iam/summary error:", error);
    res.status(500).json({ error: "Failed to load IAM summary" });
  }
});

// GET /api/iam/users — Searchable, filterable directory of all identities
router.get("/users", async (req: Request, res: Response): Promise<void> => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const roleParam = typeof req.query.role === "string" ? req.query.role : "";
    const houseParam = typeof req.query.house === "string" ? req.query.house : "";
    const statusParam = typeof req.query.status === "string" ? req.query.status : "";
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const now = new Date();
    const where: Record<string, unknown> = {};

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { rollNo: { contains: q, mode: "insensitive" } },
      ];
    }

    if (roleParam && ["STUDENT", "TEACHER", "IAM"].includes(roleParam)) {
      where.role = roleParam as Role;
    }

    if (houseParam && ["RED", "BLUE", "GREEN", "PURPLE"].includes(houseParam)) {
      where.house = houseParam as House;
    }

    if (statusParam === "locked") {
      where.lockedUntil = { gt: now };
    } else if (statusParam === "unverified") {
      where.emailVerified = null;
    } else if (statusParam === "overrides") {
      where.permissionOverrides = { some: {} };
    }

    const [total, users, policies] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ role: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          name: true,
          email: true,
          rollNo: true,
          role: true,
          house: true,
          points: true,
          avatar: true,
          emailVerified: true,
          isTotpEnabled: true,
          lastLoginAt: true,
          lockedUntil: true,
          failedLoginAttempts: true,
          createdAt: true,
          permissionOverrides: {
            select: {
              id: true,
              permission: true,
              effect: true,
              reason: true,
              updatedAt: true,
            },
            orderBy: { permission: "asc" },
          },
          _count: {
            select: {
              refreshTokens: {
                where: { isRevoked: false, expiresAt: { gt: now } },
              },
            },
          },
        },
      }),
      getRolePolicies(),
    ]);

    const items = users.map((u) => {
      const validOverrides = u.permissionOverrides
        .filter((o) => isValidPermission(o.permission))
        .map((o) => ({
          id: o.id,
          permission: o.permission as Permission,
          effect: o.effect,
          reason: o.reason,
          updatedAt: o.updatedAt,
        }));

      const effectivePermissions = computeEffectivePermissions(
        u.role,
        policies[u.role].permissions,
        validOverrides
      );

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        rollNo: u.rollNo,
        role: u.role,
        house: u.house,
        points: u.points,
        avatar: u.avatar,
        emailVerified: u.emailVerified,
        isTotpEnabled: u.isTotpEnabled,
        lastLoginAt: u.lastLoginAt,
        lockedUntil: u.lockedUntil,
        isLocked: Boolean(u.lockedUntil && u.lockedUntil > now),
        failedLoginAttempts: u.failedLoginAttempts,
        activeSessions: u._count.refreshTokens,
        overrides: validOverrides,
        effectivePermissions,
        createdAt: u.createdAt,
      };
    });

    res.json({
      users: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/iam/users error:", error);
    res.status(500).json({ error: "Failed to load user directory" });
  }
});

// POST /api/iam/users — Provision a user directly from the web portal
router.post("/users", async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const { name, house, role, password, emailVerified } = parsed.data;
    const normalizedEmail = parsed.data.email.toLowerCase();
    const cleanRollNo = parsed.data.rollNo?.trim() || null;

    const existingEmail = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: "insensitive" } },
      select: { id: true },
    });
    if (existingEmail) {
      res.status(409).json({ error: "An account with that email already exists" });
      return;
    }

    if (cleanRollNo) {
      const existingRoll = await prisma.user.findFirst({
        where: { rollNo: { equals: cleanRollNo, mode: "insensitive" } },
        select: { id: true },
      });
      if (existingRoll) {
        res.status(409).json({ error: "An account with that roll number already exists" });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const created = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        rollNo: cleanRollNo,
        house,
        role,
        passwordHash,
        emailVerified: emailVerified ? new Date() : null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        rollNo: true,
        role: true,
        house: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    await logAction(req.user!.userId, "IAM_CREATE_USER", "USER", created.id, {
      email: created.email,
      role: created.role,
      house: created.house,
    });

    res.status(201).json({ user: created });
  } catch (error) {
    console.error("POST /api/iam/users error:", error);
    res.status(500).json({ error: "Failed to provision account" });
  }
});

// PATCH /api/iam/users/:id/role — Raise or lower a user's role
router.patch("/users/:id/role", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const parsed = ChangeRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const { role: nextRole, reason } = parsed.data;
    const actorId = req.user!.userId;

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, email: true, name: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (target.role === nextRole) {
      res.json({ message: "Role unchanged", user: target });
      return;
    }

    // Safety guardrail 1: prevent accidental self-demotion
    if (target.id === actorId && nextRole !== "IAM") {
      res.status(400).json({
        error: "You cannot demote your own IAM account. Ask another IAM administrator.",
      });
      return;
    }

    const isDemotion = ROLE_RANK[nextRole] < ROLE_RANK[target.role];

    const updated = await prisma.$transaction(async (tx) => {
      // Safety guardrail 2: never leave the platform with 0 active IAM accounts
      if (target.role === "IAM" && nextRole !== "IAM") {
        const activeIamCount = await tx.user.count({
          where: {
            role: "IAM",
            OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
          },
        });
        if (activeIamCount <= 1) {
          throw new Error("LAST_IAM_GUARD");
        }
      }

      const nextUser = await tx.user.update({
        where: { id: targetId },
        data: { role: nextRole },
        select: { id: true, name: true, email: true, role: true, house: true },
      });

      // Immediately terminate existing sessions when lowering privilege
      if (isDemotion) {
        await revokeUserSessions(tx, targetId);
      }

      return nextUser;
    });

    invalidateIamUserCache(targetId);

    await logAction(actorId, "IAM_CHANGE_ROLE", "USER", targetId, {
      email: target.email,
      fromRole: target.role,
      toRole: nextRole,
      sessionsRevoked: isDemotion,
      reason: reason || null,
    });

    res.json({
      message: `Updated ${updated.name}'s role from ${target.role} to ${nextRole}`,
      user: updated,
    });
  } catch (error: any) {
    if (error?.message === "LAST_IAM_GUARD") {
      res.status(400).json({
        error: "Cannot demote the last active IAM administrator.",
      });
      return;
    }
    console.error("PATCH /api/iam/users/:id/role error:", error);
    res.status(500).json({ error: "Failed to update user role" });
  }
});

// PATCH /api/iam/users/:id/house — Directly reassign a user's house
router.patch("/users/:id/house", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const parsed = ChangeHouseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const { house: nextHouse, reason } = parsed.data;

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, house: true, points: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (target.house === nextHouse) {
      res.json({ message: "House unchanged", user: target });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: { house: nextHouse },
      select: { id: true, name: true, email: true, role: true, house: true, points: true },
    });

    try {
      await transferHouseLeaderboard(targetId, target.house, nextHouse, target.points);
    } catch (lbError) {
      console.error("Leaderboard transfer warning:", lbError);
    }

    await logAction(req.user!.userId, "IAM_CHANGE_HOUSE", "USER", targetId, {
      email: target.email,
      fromHouse: target.house,
      toHouse: nextHouse,
      reason: reason || null,
    });

    res.json({
      message: `Moved ${updated.name} from ${target.house} to ${nextHouse}`,
      user: updated,
    });
  } catch (error) {
    console.error("PATCH /api/iam/users/:id/house error:", error);
    res.status(500).json({ error: "Failed to reassign house" });
  }
});

// PATCH /api/iam/users/:id/lock — Lock or unlock a user account
router.patch("/users/:id/lock", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const parsed = LockUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const { locked, hours, reason } = parsed.data;
    const actorId = req.user!.userId;

    if (locked && targetId === actorId) {
      res.status(400).json({ error: "You cannot lock your own account." });
      return;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const lockedUntil = locked
      ? new Date(Date.now() + (hours ? hours : 24 * 365 * 5) * 60 * 60 * 1000)
      : null;

    await prisma.$transaction(async (tx) => {
      if (locked && target.role === "IAM") {
        const activeIamCount = await tx.user.count({
          where: {
            role: "IAM",
            OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
          },
        });
        if (activeIamCount <= 1) {
          throw new Error("LAST_IAM_GUARD");
        }
      }

      await tx.user.update({
        where: { id: targetId },
        data: {
          lockedUntil,
          failedLoginAttempts: locked ? undefined : 0,
        },
      });

      if (locked) {
        await revokeUserSessions(tx, targetId);
      }
    });

    invalidateIamUserCache(targetId);

    await logAction(
      actorId,
      locked ? "IAM_LOCK_USER" : "IAM_UNLOCK_USER",
      "USER",
      targetId,
      {
        email: target.email,
        lockedUntil: lockedUntil?.toISOString() ?? null,
        reason: reason || null,
      }
    );

    res.json({
      message: locked ? `Locked ${target.name}'s account` : `Unlocked ${target.name}'s account`,
      lockedUntil,
    });
  } catch (error: any) {
    if (error?.message === "LAST_IAM_GUARD") {
      res.status(400).json({ error: "Cannot lock the last active IAM administrator." });
      return;
    }
    console.error("PATCH /api/iam/users/:id/lock error:", error);
    res.status(500).json({ error: "Failed to update account lock state" });
  }
});

// POST /api/iam/users/:id/verify-email — Force-verify email from IAM portal
router.post("/users/:id/verify-email", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, emailVerified: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const verifiedAt = target.emailVerified ?? new Date();
    if (!target.emailVerified) {
      await prisma.user.update({
        where: { id: targetId },
        data: { emailVerified: verifiedAt },
      });
    }

    await logAction(req.user!.userId, "IAM_VERIFY_EMAIL", "USER", targetId, {
      email: target.email,
    });

    res.json({ message: `Verified ${target.email}`, emailVerified: verifiedAt });
  } catch (error) {
    console.error("POST /api/iam/users/:id/verify-email error:", error);
    res.status(500).json({ error: "Failed to verify user email" });
  }
});

// POST /api/iam/users/:id/revoke-sessions — Force global sign-out for a user
router.post("/users/:id/revoke-sessions", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await revokeUserSessions(tx, targetId);
    });

    invalidateIamUserCache(targetId);

    await logAction(req.user!.userId, "IAM_REVOKE_SESSIONS", "USER", targetId, {
      email: target.email,
    });

    res.json({ message: `Revoked all active sessions for ${target.name}` });
  } catch (error) {
    console.error("POST /api/iam/users/:id/revoke-sessions error:", error);
    res.status(500).json({ error: "Failed to revoke sessions" });
  }
});

// POST /api/iam/users/:id/reset-totp — Disable and reset a user's 2FA authenticator
router.post("/users/:id/reset-totp", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, isTotpEnabled: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    await prisma.user.update({
      where: { id: targetId },
      data: { totpSecret: null, isTotpEnabled: false },
    });

    await logAction(req.user!.userId, "IAM_RESET_TOTP", "USER", targetId, {
      email: target.email,
    });

    res.json({ message: `Reset 2FA for ${target.name}` });
  } catch (error) {
    console.error("POST /api/iam/users/:id/reset-totp error:", error);
    res.status(500).json({ error: "Failed to reset 2FA" });
  }
});

// POST /api/iam/users/:id/reset-password — Set a new temporary password and revoke sessions
router.post("/users/:id/reset-password", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const actorId = req.user!.userId;

    if (targetId === actorId) {
      res.status(400).json({
        error: "Use your normal password reset flow to change your own password.",
      });
      return;
    }

    const parsed = AdminResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
        },
      });
      await revokeUserSessions(tx, targetId);
    });

    invalidateIamUserCache(targetId);

    await logAction(actorId, "IAM_RESET_PASSWORD", "USER", targetId, {
      email: target.email,
      sessionsRevoked: true,
      reason: parsed.data.reason || null,
    });

    res.json({
      message: `Updated password for ${target.name} and signed out all active sessions`,
    });
  } catch (error) {
    console.error("POST /api/iam/users/:id/reset-password error:", error);
    res.status(500).json({ error: "Failed to reset user password" });
  }
});

// DELETE /api/iam/users/:id — Permanently remove an account with typed email confirmation
router.delete("/users/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const actorId = req.user!.userId;

    if (targetId === actorId) {
      res.status(400).json({ error: "You cannot delete your own IAM account." });
      return;
    }

    const parsed = DeleteUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (target.email.toLowerCase() !== parsed.data.confirmEmail.toLowerCase()) {
      res.status(400).json({
        error: "Confirmation email does not match this account.",
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      if (target.role === "IAM") {
        const activeIamCount = await tx.user.count({
          where: {
            role: "IAM",
            OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
          },
        });
        if (activeIamCount <= 1) {
          throw new Error("LAST_IAM_GUARD");
        }
      }

      // Preserve public Hall of Fame & Opportunity listings by reassigning ownership to the acting IAM admin
      await tx.spotlight.updateMany({
        where: { authorId: targetId },
        data: { authorId: actorId },
      });
      await tx.opportunity.updateMany({
        where: { postedById: targetId },
        data: { postedById: actorId },
      });

      await tx.user.delete({ where: { id: targetId } });
    });

    invalidateIamUserCache(targetId);

    await logAction(actorId, "IAM_DELETE_USER", "USER", targetId, {
      email: target.email,
      name: target.name,
      role: target.role,
      reason: parsed.data.reason || null,
    });

    res.json({ message: `Deleted account ${target.email}` });
  } catch (error: any) {
    if (error?.message === "LAST_IAM_GUARD") {
      res.status(400).json({
        error: "Cannot delete the last active IAM administrator.",
      });
      return;
    }
    console.error("DELETE /api/iam/users/:id error:", error);
    res.status(500).json({ error: "Failed to delete user account" });
  }
});

// GET /api/iam/config — Live platform configuration and deployment security posture
router.get("/config", async (_req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const [config, iamCount, iamWithTotpCount, lockedCount, unverifiedCount] =
      await Promise.all([
        getSystemConfig(),
        prisma.user.count({ where: { role: "IAM" } }),
        prisma.user.count({ where: { role: "IAM", isTotpEnabled: true } }),
        prisma.user.count({ where: { lockedUntil: { gt: now } } }),
        prisma.user.count({ where: { emailVerified: null } }),
      ]);

    res.json({
      config,
      defaultWeights: DEFAULT_CATEGORY_WEIGHTS,
      securityPosture: {
        environment: process.env.NODE_ENV || "development",
        secureCookies: process.env.NODE_ENV === "production",
        jwtSecretConfigured: Boolean(process.env.JWT_SECRET),
        iamCount,
        iamWithTotpCount,
        lockedCount,
        unverifiedCount,
      },
    });
  } catch (error) {
    console.error("GET /api/iam/config error:", error);
    res.status(500).json({ error: "Failed to load platform configuration" });
  }
});

// PUT /api/iam/config — Update platform settings live from the web portal
router.put("/config", async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = UpdateSystemConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const current = await getSystemConfig();
    const data = parsed.data;

    let nextDomains = current.allowedEmailDomains;
    if (data.allowedEmailDomains) {
      nextDomains = Array.from(
        new Set(
          data.allowedEmailDomains
            .map((d) => d.trim().toLowerCase())
            .filter(Boolean)
            .map((d) => (d.startsWith("@") ? d : `@${d}`)),
        ),
      );
      if (nextDomains.length === 0) {
        res.status(400).json({ error: "Provide at least one valid email domain (e.g. @sece.ac.in)." });
        return;
      }
      const invalidDomain = nextDomains.find((d) => !/^@[a-z0-9.-]+\.[a-z]{2,}$/i.test(d));
      if (invalidDomain) {
        res.status(400).json({ error: `Invalid email domain format: ${invalidDomain}` });
        return;
      }
    }

    const weightsChanged = Boolean(data.resetWeights || data.categoryWeights);
    let nextWeights = current.categoryWeights;
    if (data.resetWeights) {
      nextWeights = { ...DEFAULT_CATEGORY_WEIGHTS };
    } else if (data.categoryWeights) {
      nextWeights = normalizeCategoryWeights({
        ...current.categoryWeights,
        ...data.categoryWeights,
      });
    }

    const actorId = req.user!.userId;

    await prisma.systemConfig.upsert({
      where: { id: "singleton" },
      create: {
        id: "singleton",
        allowedEmailDomains: nextDomains,
        openSignupEnabled: data.openSignupEnabled ?? current.openSignupEnabled,
        requireEmailVerification:
          data.requireEmailVerification ?? current.requireEmailVerification,
        requireStaffTotp: data.requireStaffTotp ?? current.requireStaffTotp,
        activeTermName: data.activeTermName ?? current.activeTermName,
        complaintsEnabled: data.complaintsEnabled ?? current.complaintsEnabled,
        redemptionsEnabled: data.redemptionsEnabled ?? current.redemptionsEnabled,
        houseTransfersEnabled:
          data.houseTransfersEnabled ?? current.houseTransfersEnabled,
        blockchainAnchoring:
          data.blockchainAnchoring ?? current.blockchainAnchoring,
        maintenanceMode: data.maintenanceMode ?? current.maintenanceMode,
        maintenanceMessage:
          data.maintenanceMessage !== undefined
            ? data.maintenanceMessage || null
            : current.maintenanceMessage,
        categoryWeights: nextWeights as Record<AchievementCategory, number>,
        updatedById: actorId,
      },
      update: {
        allowedEmailDomains: nextDomains,
        openSignupEnabled: data.openSignupEnabled ?? current.openSignupEnabled,
        requireEmailVerification:
          data.requireEmailVerification ?? current.requireEmailVerification,
        requireStaffTotp: data.requireStaffTotp ?? current.requireStaffTotp,
        activeTermName: data.activeTermName ?? current.activeTermName,
        complaintsEnabled: data.complaintsEnabled ?? current.complaintsEnabled,
        redemptionsEnabled: data.redemptionsEnabled ?? current.redemptionsEnabled,
        houseTransfersEnabled:
          data.houseTransfersEnabled ?? current.houseTransfersEnabled,
        blockchainAnchoring:
          data.blockchainAnchoring ?? current.blockchainAnchoring,
        maintenanceMode: data.maintenanceMode ?? current.maintenanceMode,
        maintenanceMessage:
          data.maintenanceMessage !== undefined
            ? data.maintenanceMessage || null
            : current.maintenanceMessage,
        categoryWeights: nextWeights as Record<AchievementCategory, number>,
        updatedById: actorId,
      },
    });

    invalidateSystemConfigCache();

    if (weightsChanged) {
      try {
        await recalculateHouseScores("Current");
      } catch (calcErr) {
        console.error("House score recalculation warning:", calcErr);
      }
    }

    const updated = await getSystemConfig();

    await logAction(actorId, "IAM_UPDATE_SYSTEM_CONFIG", "SYSTEM_CONFIG", "singleton", {
      changedFields: Object.keys(data),
      maintenanceMode: updated.maintenanceMode,
      openSignupEnabled: updated.openSignupEnabled,
      allowedEmailDomains: updated.allowedEmailDomains,
      weightsRecalculated: weightsChanged,
    });

    res.json({
      message: weightsChanged
        ? "Saved platform configuration and recalculated house scores"
        : "Saved platform configuration",
      config: updated,
    });
  } catch (error) {
    console.error("PUT /api/iam/config error:", error);
    res.status(500).json({ error: "Failed to save platform configuration" });
  }
});

// PUT /api/iam/users/:id/permissions — Replace per-user ALLOW / DENY overrides
router.put("/users/:id/permissions", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetId = String(req.params.id);
    const parsed = UserOverridesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: getZodErrorMessage(parsed.error) });
      return;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (target.role === "IAM") {
      res.status(400).json({
        error: "IAM accounts always hold full platform access. Change their role first to apply fine-grained overrides.",
      });
      return;
    }

    for (const ov of parsed.data.overrides) {
      if (isIamExclusivePermission(ov.permission)) {
        res.status(400).json({
          error: `Permission "${ov.permission}" is exclusive to the IAM role and cannot be assigned via override.`,
        });
        return;
      }
    }

    // Deduplicate by permission key (last wins)
    const deduped = new Map<
      Permission,
      { permission: Permission; effect: "ALLOW" | "DENY"; reason: string | null }
    >();
    for (const ov of parsed.data.overrides) {
      deduped.set(ov.permission, {
        permission: ov.permission,
        effect: ov.effect,
        reason: ov.reason?.trim() || null,
      });
    }

    const actorId = req.user!.userId;
    const rowsToCreate = Array.from(deduped.values());

    await prisma.$transaction(async (tx) => {
      await tx.userPermissionOverride.deleteMany({ where: { userId: targetId } });
      if (rowsToCreate.length > 0) {
        await tx.userPermissionOverride.createMany({
          data: rowsToCreate.map((r) => ({
            userId: targetId,
            permission: r.permission,
            effect: r.effect,
            reason: r.reason,
            grantedById: actorId,
          })),
        });
      }
    });

    invalidateIamUserCache(targetId);

    const policies = await getRolePolicies();
    const effectivePermissions = computeEffectivePermissions(
      target.role,
      policies[target.role].permissions,
      rowsToCreate
    );

    await logAction(actorId, "IAM_UPDATE_USER_PERMISSIONS", "USER", targetId, {
      email: target.email,
      overrides: rowsToCreate,
      effectivePermissions,
    });

    res.json({
      message: `Updated permission overrides for ${target.name}`,
      overrides: rowsToCreate,
      effectivePermissions,
    });
  } catch (error) {
    console.error("PUT /api/iam/users/:id/permissions error:", error);
    res.status(500).json({ error: "Failed to update user permission overrides" });
  }
});

// GET /api/iam/policies — Permission catalog and active default policies per role
router.get("/policies", async (_req: Request, res: Response): Promise<void> => {
  try {
    const policies = await getRolePolicies();
    res.json({
      catalog: PERMISSION_CATALOG,
      defaults: DEFAULT_ROLE_PERMISSIONS,
      policies,
    });
  } catch (error) {
    console.error("GET /api/iam/policies error:", error);
    res.status(500).json({ error: "Failed to load IAM policies" });
  }
});

// PUT /api/iam/policies/:role — Edit default permissions for TEACHER or STUDENT
router.put("/policies/:role", async (req: Request, res: Response): Promise<void> => {
  try {
    const roleParsed = RoleEnum.safeParse(req.params.role);
    if (!roleParsed.success) {
      res.status(400).json({ error: "Invalid role. Expected STUDENT, TEACHER, or IAM." });
      return;
    }

    const targetRole = roleParsed.data;
    if (targetRole === "IAM") {
      res.status(400).json({
        error: "The IAM role policy is immutable and always grants full platform access.",
      });
      return;
    }

    const bodyParsed = UpdateRolePolicySchema.safeParse(req.body);
    if (!bodyParsed.success) {
      res.status(400).json({ error: getZodErrorMessage(bodyParsed.error) });
      return;
    }

    const actorId = req.user!.userId;

    if (bodyParsed.data.reset) {
      await prisma.rolePolicy.deleteMany({ where: { role: targetRole } });
      invalidateIamPolicyCache();

      await logAction(actorId, "IAM_RESET_ROLE_POLICY", "ROLE_POLICY", targetRole, {
        role: targetRole,
        permissions: DEFAULT_ROLE_PERMISSIONS[targetRole],
      });

      const policies = await getRolePolicies();
      res.json({
        message: `Reset ${targetRole} policy to system defaults`,
        policy: policies[targetRole],
      });
      return;
    }

    const requested = bodyParsed.data.permissions ?? [];
    for (const perm of requested) {
      if (isIamExclusivePermission(perm)) {
        res.status(400).json({
          error: `Permission "${perm}" cannot be added to ${targetRole}. It is exclusive to IAM.`,
        });
        return;
      }
    }

    const sanitized = sanitizeRolePermissions(targetRole, requested);

    await prisma.rolePolicy.upsert({
      where: { role: targetRole },
      create: {
        role: targetRole,
        permissions: sanitized,
        updatedById: actorId,
      },
      update: {
        permissions: sanitized,
        updatedById: actorId,
      },
    });

    invalidateIamPolicyCache();

    await logAction(actorId, "IAM_UPDATE_ROLE_POLICY", "ROLE_POLICY", targetRole, {
      role: targetRole,
      permissions: sanitized,
    });

    const policies = await getRolePolicies();
    res.json({
      message: `Updated default permissions for ${targetRole}`,
      policy: policies[targetRole],
    });
  } catch (error) {
    console.error("PUT /api/iam/policies/:role error:", error);
    res.status(500).json({ error: "Failed to update role policy" });
  }
});

// GET /api/iam/audit-logs — Searchable, enriched audit log stream
router.get("/audit-logs", async (req: Request, res: Response): Promise<void> => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const actionParam = typeof req.query.action === "string" ? req.query.action.trim() : "";
    const targetTypeParam =
      typeof req.query.targetType === "string" ? req.query.targetType.trim() : "";
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));

    const where: Record<string, unknown> = {};
    if (actionParam) {
      where.action = { contains: actionParam, mode: "insensitive" };
    }
    if (targetTypeParam) {
      where.targetType = targetTypeParam;
    }
    if (q) {
      where.OR = [
        { action: { contains: q, mode: "insensitive" } },
        { targetType: { contains: q, mode: "insensitive" } },
        { targetId: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const actorIds = Array.from(new Set(logs.map((l) => l.actorId).filter(Boolean)));
    const actors = actorIds.length
      ? await prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, email: true, role: true },
        })
      : [];
    const actorMap = new Map(actors.map((a) => [a.id, a]));

    res.json({
      logs: logs.map((l) => ({
        ...l,
        actor: actorMap.get(l.actorId) ?? null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/iam/audit-logs error:", error);
    res.status(500).json({ error: "Failed to load audit logs" });
  }
});

export default router;
