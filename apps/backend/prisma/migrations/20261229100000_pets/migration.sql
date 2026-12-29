-- CreateEnum
CREATE TYPE "PetSpecies" AS ENUM ('Dog', 'Cat', 'Bird', 'Rabbit', 'Other');

-- CreateEnum
CREATE TYPE "PetSex" AS ENUM ('Male', 'Female');

-- CreateEnum
CREATE TYPE "LicenceType" AS ENUM ('ONE_YEAR', 'THREE_YEAR');

-- CreateTable
CREATE TABLE "Pet" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "species" "PetSpecies" NOT NULL,
    "breed" TEXT NOT NULL,
    "colour" TEXT,
    "sex" "PetSex" NOT NULL,
    "sterilised" BOOLEAN NOT NULL,
    "dob" DATE NOT NULL,
    "microchip" TEXT,
    "city" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "licenceNumber" TEXT,
    "licenceType" "LicenceType",
    "licenceIssuedAt" DATE,
    "licenceExpiresAt" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pet_microchip_key" ON "Pet"("microchip");

-- CreateIndex
CREATE UNIQUE INDEX "Pet_licenceNumber_key" ON "Pet"("licenceNumber");

-- CreateIndex
CREATE INDEX "Pet_ownerId_idx" ON "Pet"("ownerId");

-- CreateIndex
CREATE INDEX "Pet_district_idx" ON "Pet"("district");

-- CreateIndex
CREATE INDEX "Pet_licenceExpiresAt_idx" ON "Pet"("licenceExpiresAt");

-- AddForeignKey
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Licence fields are all set or all null (Prisma cannot express this)
ALTER TABLE "Pet" ADD CONSTRAINT "Pet_licence_complete" CHECK (
  num_nonnulls("licenceNumber", "licenceType", "licenceIssuedAt", "licenceExpiresAt") IN (0, 4)
);
