-- AlterTable
ALTER TABLE "PharmacySettings" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'SSP',
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'SLATE';
