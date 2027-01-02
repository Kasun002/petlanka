-- needed by the substring-search indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- one written form per sign-in identifier; rows that would collide are left for a person to merge
UPDATE "User" u SET "email" = lower(u."email")
WHERE u."email" <> lower(u."email")
  AND NOT EXISTS (SELECT 1 FROM "User" o WHERE o."id" <> u."id" AND lower(o."email") = lower(u."email"));
UPDATE "User" u SET "phone" = regexp_replace(u."phone", '^(0|94)', '+94')
WHERE u."phone" ~ '^(0|94)[0-9]{9}$'
  AND NOT EXISTS (
    SELECT 1 FROM "User" o WHERE o."id" <> u."id"
      AND regexp_replace(o."phone", '^(0|94|\+94)', '') = regexp_replace(u."phone", '^(0|94)', '')
  );

-- DropIndex
DROP INDEX "Application_assigneeId_idx";

-- DropIndex
DROP INDEX "Application_status_idx";

-- DropIndex
DROP INDEX "OtpCode_userId_idx";

-- DropIndex
DROP INDEX "Pet_ownerId_idx";

-- DropIndex
DROP INDEX "User_email_idx";

-- DropIndex
DROP INDEX "User_nic_idx";

-- DropIndex
DROP INDEX "User_phone_idx";

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditLog_adminId_createdAt_idx" ON "AuditLog"("adminId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "Application_status_createdAt_idx" ON "Application"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Application_status_respondBy_idx" ON "Application"("status", "respondBy");

-- CreateIndex
CREATE INDEX "Application_ownerId_createdAt_idx" ON "Application"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Application_createdAt_idx" ON "Application"("createdAt");

-- CreateIndex
CREATE INDEX "Application_paidAt_idx" ON "Application"("paidAt");

-- CreateIndex
CREATE INDEX "Application_assigneeId_status_createdAt_idx" ON "Application"("assigneeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "OtpCode_userId_createdAt_idx" ON "OtpCode"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Pet_ownerId_createdAt_idx" ON "Pet"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Pet_createdAt_idx" ON "Pet"("createdAt");

-- CreateIndex
CREATE INDEX "Pet_name_idx" ON "Pet" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Pet_microchip_idx" ON "Pet" USING GIN ("microchip" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Pet_licenceNumber_idx" ON "Pet" USING GIN ("licenceNumber" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "User_isVerified_createdAt_idx" ON "User"("isVerified", "createdAt");

-- CreateIndex
CREATE INDEX "User_fullName_idx" ON "User" USING GIN ("fullName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "User_nic_idx" ON "User" USING GIN ("nic" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User" USING GIN ("email" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "User_phone_idx" ON "User" USING GIN ("phone" gin_trgm_ops);
