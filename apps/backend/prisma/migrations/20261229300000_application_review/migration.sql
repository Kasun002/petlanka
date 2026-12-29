-- AlterEnum
ALTER TYPE "ApplicationStatus" ADD VALUE 'CLOSED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentKind" ADD VALUE 'MICROCHIP_CERTIFICATE';
ALTER TYPE "DocumentKind" ADD VALUE 'STERILISATION_PROOF';
ALTER TYPE "DocumentKind" ADD VALUE 'ADDRESS_PROOF';
ALTER TYPE "DocumentKind" ADD VALUE 'PET_PHOTO';

-- DropIndex
DROP INDEX "ApplicationDocument_applicationId_kind_key";

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "decidedAt" TIMESTAMP(3),
ADD COLUMN     "decidedById" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "respondBy" TIMESTAMP(3),
ADD COLUMN     "reviewNotes" TEXT;

-- AlterTable
ALTER TABLE "ApplicationDocument" ADD COLUMN     "infoRequestId" TEXT;

-- CreateTable
CREATE TABLE "InfoRequest" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "documents" "DocumentKind"[],
    "questions" TEXT[],
    "answers" TEXT[],
    "respondBy" TIMESTAMP(3) NOT NULL,
    "respondedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InfoRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InfoRequest_applicationId_idx" ON "InfoRequest"("applicationId");

-- CreateIndex
CREATE INDEX "InfoRequest_createdById_idx" ON "InfoRequest"("createdById");

-- CreateIndex
CREATE INDEX "Application_decidedById_idx" ON "Application"("decidedById");

-- CreateIndex
CREATE INDEX "ApplicationDocument_infoRequestId_idx" ON "ApplicationDocument"("infoRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationDocument_applicationId_kind_infoRequestId_key" ON "ApplicationDocument"("applicationId", "kind", "infoRequestId");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationDocument" ADD CONSTRAINT "ApplicationDocument_infoRequestId_fkey" FOREIGN KEY ("infoRequestId") REFERENCES "InfoRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InfoRequest" ADD CONSTRAINT "InfoRequest_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InfoRequest" ADD CONSTRAINT "InfoRequest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

