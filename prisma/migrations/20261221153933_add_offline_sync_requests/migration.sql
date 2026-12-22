-- CreateTable
CREATE TABLE "OfflineSyncRequest" (
    "clientRequestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "transactionType" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROCESSING',
    "result" JSONB,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "OfflineSyncRequest_pkey" PRIMARY KEY ("clientRequestId")
);

-- CreateIndex
CREATE INDEX "OfflineSyncRequest_userId_createdAt_idx" ON "OfflineSyncRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "OfflineSyncRequest_status_createdAt_idx" ON "OfflineSyncRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "OfflineSyncRequest" ADD CONSTRAINT "OfflineSyncRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
