-- AlterTable (idempotent so existing db-pushed dev environments and fresh prod deployments both succeed)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "rollNo" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_rollNo_key" ON "User"("rollNo");
