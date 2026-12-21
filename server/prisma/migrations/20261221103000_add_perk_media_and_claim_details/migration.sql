-- AlterTable (idempotent so db-pushed dev environments and fresh prod deployments both succeed)
ALTER TABLE "PerkItem" ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "PerkItem" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "PerkItem" ADD COLUMN IF NOT EXISTS "requiresSchedule" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Redemption" ADD COLUMN IF NOT EXISTS "requestedDate" TEXT;
ALTER TABLE "Redemption" ADD COLUMN IF NOT EXISTS "sessionSlot" TEXT;
ALTER TABLE "Redemption" ADD COLUMN IF NOT EXISTS "claimNote" TEXT;
ALTER TABLE "Redemption" ADD COLUMN IF NOT EXISTS "reviewedBy" TEXT;
ALTER TABLE "Redemption" ADD COLUMN IF NOT EXISTS "reviewerNote" TEXT;
