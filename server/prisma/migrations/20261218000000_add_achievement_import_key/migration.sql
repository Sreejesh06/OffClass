-- AlterTable
ALTER TABLE "Achievement" ADD COLUMN     "importKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Achievement_importKey_key" ON "Achievement"("importKey");

