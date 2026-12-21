-- CreateTable
CREATE TABLE "PharmacySettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "pharmacyName" TEXT NOT NULL DEFAULT 'MediStock Pharmacy',
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PharmacySettings_pkey" PRIMARY KEY ("id")
);
