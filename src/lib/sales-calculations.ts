export type BatchPrice = {
  quantityAvailable: number;
  sellingPrice: number;
};

export type CartCalculationItem = {
  quantity: number;
  batches: BatchPrice[];
};

export function moneyToCents(value: number) {
  return Math.round(value * 100);
}

export function formatMoney(cents: number) {
  return (cents / 100).toFixed(2);
}

export function calculateLineTotal(item: CartCalculationItem) {
  let remaining = item.quantity;
  let totalCents = 0;

  for (const batch of item.batches) {
    if (remaining <= 0) break;

    const quantityFromBatch = Math.min(
      remaining,
      batch.quantityAvailable
    );

    totalCents +=
      quantityFromBatch * moneyToCents(batch.sellingPrice);

    remaining -= quantityFromBatch;
  }

  return totalCents;
}