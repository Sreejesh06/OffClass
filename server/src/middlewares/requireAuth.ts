import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "@prisma/client";
import type { Permission } from "shared";
import { clearAuthCookies } from "../lib/auth.js";
import { resolveUserAccess } from "../lib/iam.js";
import { getSystemConfig } from "../lib/systemConfig.js";

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        role: Role;
        permissions: Permission[];
      };
    }
  }
}

interface AccessTokenPayload {
  userId: string;
  role: Role;
  tokenVersion?: number;
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = req.cookies.access_token;

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as AccessTokenPayload;

    const access = await resolveUserAccess(payload.userId);
    if (!access) {
      clearAuthCookies(res);
      res.status(401).json({ error: "Account not found" });
      return;
    }

    if (
      payload.tokenVersion !== undefined &&
      payload.tokenVersion !== access.tokenVersion
    ) {
      clearAuthCookies(res);
      res.status(401).json({ error: "Session revoked. Please sign in again." });
      return;
    }

    if (access.lockedUntil && access.lockedUntil > new Date()) {
      clearAuthCookies(res);
      res.status(403).json({
        error: "Account is currently locked. Contact an IAM administrator.",
      });
      return;
    }

    if (access.role !== "IAM" && !req.originalUrl.startsWith("/api/auth/logout")) {
      const config = await getSystemConfig();
      if (config.maintenanceMode) {
        res.status(503).json({
          error:
            config.maintenanceMessage ||
            "Cryptid is temporarily in maintenance mode. Please check back shortly.",
          maintenanceMode: true,
        });
        return;
      }
    }

    req.user = {
      userId: access.userId,
      role: access.role,
      permissions: access.permissions,
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const token = req.cookies.access_token;
  if (!token) {
    next();
    return;
  }
  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as AccessTokenPayload;
    const access = await resolveUserAccess(payload.userId);
    if (
      access &&
      (payload.tokenVersion === undefined ||
        payload.tokenVersion === access.tokenVersion) &&
      (!access.lockedUntil || access.lockedUntil <= new Date())
    ) {
      req.user = {
        userId: access.userId,
        role: access.role,
        permissions: access.permissions,
      };
    }
  } catch {}
  next();
};

export const requireRole = (allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden: insufficient permissions" });
      return;
    }

    next();
  };
};

export const requirePermission = (
  required: Permission | readonly Permission[],
  mode: "any" | "all" = "any"
) => {
  const requiredList = Array.isArray(required) ? required : [required];

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (req.user.role === "IAM") {
      next();
      return;
    }

    const granted = req.user.permissions ?? [];
    const allowed =
      mode === "all"
        ? requiredList.every((perm) => granted.includes(perm))
        : requiredList.some((perm) => granted.includes(perm));

    if (!allowed) {
      res.status(403).json({
        error: "Forbidden: missing required IAM permission",
        requiredPermissions: requiredList,
      });
      return;
    }

    next();
  };
};
