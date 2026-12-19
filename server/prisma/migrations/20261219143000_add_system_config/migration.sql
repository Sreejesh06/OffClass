-- Create SystemConfig singleton table for zero-code web-managed platform configuration
CREATE TABLE "SystemConfig" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "allowedEmailDomains" TEXT[] NOT NULL DEFAULT ARRAY['@sece.ac.in']::TEXT[],
    "openSignupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "requireEmailVerification" BOOLEAN NOT NULL DEFAULT false,
    "requireStaffTotp" BOOLEAN NOT NULL DEFAULT false,
    "activeTermName" TEXT NOT NULL DEFAULT 'Current',
    "complaintsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "redemptionsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "houseTransfersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "blockchainAnchoring" BOOLEAN NOT NULL DEFAULT true,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceMessage" TEXT,
    "categoryWeights" JSONB,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemConfig_pkey" PRIMARY KEY ("id")
);
