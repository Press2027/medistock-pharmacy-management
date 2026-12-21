export type FefoBatch = {
  id: string;
  quantityAvailable: number;
};

export type FefoAllocation = {
  batchId: string;
  quantity: number;
};

export type FefoAllocationResult = {
  available: number;
  allocations: FefoAllocation[];
  remaining: number;
};

export function allocateFefoStock(
  batches: readonly FefoBatch[],
  requestedQuantity: number
): FefoAllocationResult {
  const available = batches.reduce(
    (sum, batch) => sum + batch.quantityAvailable,
    0
  );

  let remaining = requestedQuantity;
  const allocations: FefoAllocation[] = [];

  for (const batch of batches) {
    if (remaining <= 0) break;

    const quantity = Math.min(
      remaining,
      batch.quantityAvailable
    );

    if (quantity <= 0) continue;

    allocations.push({
      batchId: batch.id,
      quantity,
    });

    remaining -= quantity;
  }

  return {
    available,
    allocations,
    remaining,
  };
}