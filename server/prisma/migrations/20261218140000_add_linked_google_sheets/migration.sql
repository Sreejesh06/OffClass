-- CreateTable
CREATE TABLE "LinkedSheet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sheetId" TEXT NOT NULL,
    "gid" TEXT NOT NULL DEFAULT '0',
    "sheetUrl" TEXT NOT NULL,
    "columnMapping" JSONB,
    "fillDown" BOOLEAN NOT NULL DEFAULT true,
    "autoApprove" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "webhookSecret" TEXT NOT NULL,
    "lastSyncedAt" TIMESTAMP(3),
    "lastSyncHash" TEXT,
    "lastRowCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncSummary" JSONB,
    "lastError" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LinkedSheet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LinkedSheet_sheetId_gid_key" ON "LinkedSheet"("sheetId", "gid");
