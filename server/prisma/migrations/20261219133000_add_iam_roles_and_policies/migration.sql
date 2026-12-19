-- Rename ADMIN role to IAM atomically without dropping existing user data
ALTER TYPE "Role" RENAME VALUE 'ADMIN' TO 'IAM';

-- Add tokenVersion for instant session revocation on demotion, lockout, or forced logout
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Create PermissionEffect enum for per-user IAM overrides
CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');

-- Create RolePolicy table storing customizable default permission sets per role
CREATE TABLE "RolePolicy" (
    "role" "Role" NOT NULL,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RolePolicy_pkey" PRIMARY KEY ("role")
);

-- Create UserPermissionOverride table storing per-user ALLOW / DENY overrides
CREATE TABLE "UserPermissionOverride" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "effect" "PermissionEffect" NOT NULL,
    "grantedById" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPermissionOverride_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserPermissionOverride_userId_permission_key" ON "UserPermissionOverride"("userId", "permission");
CREATE INDEX "UserPermissionOverride_userId_idx" ON "UserPermissionOverride"("userId");

ALTER TABLE "UserPermissionOverride"
    ADD CONSTRAINT "UserPermissionOverride_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
