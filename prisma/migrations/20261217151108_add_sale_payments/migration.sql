-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PAID', 'PARTIAL', 'UNPAID');

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID';

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "reference" TEXT,
    "notes" TEXT,
    "receivedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payment_saleId_createdAt_idx" ON "Payment"("saleId", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_receivedById_createdAt_idx" ON "Payment"("receivedById", "createdAt");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill confirmed historical full payments
UPDATE "Sale"
SET "paymentStatus" = 'PAID'
WHERE
    (
        "receiptNumber" = 'SALE-1797442028015-f7ec6ef0'
        AND "total" = 21000.00
    )
    OR
    (
        "receiptNumber" = 'SALE-1797441842167-771306da'
        AND "total" = 5000.00
    );

INSERT INTO "Payment" (
    "id",
    "saleId",
    "amount",
    "method",
    "notes",
    "receivedById",
    "createdAt"
)
SELECT
    gen_random_uuid()::text,
    s."id",
    s."total",
    s."paymentMethod",
    'Historical full payment confirmed by user',
    s."cashierId",
    s."createdAt"
FROM "Sale" s
WHERE
    (
        s."receiptNumber" = 'SALE-1797442028015-f7ec6ef0'
        AND s."total" = 21000.00
    )
    OR
    (
        s."receiptNumber" = 'SALE-1797441842167-771306da'
        AND s."total" = 5000.00
    );