import { moneyToCents } from "./sales-calculations";

export type CheckoutTotals = {
  subtotalCents: number;
  discountCents: number;
  estimatedTotalCents: number;
  receivedCents: number;
  balanceCents: number;
};

export function calculateCheckoutTotals(
  subtotalCents: number,
  discount: string | number,
  amountReceived: string | number
): CheckoutTotals {
  const discountCents = moneyToCents(
    Math.max(0, Number(discount) || 0)
  );

  const estimatedTotalCents = Math.max(
    0,
    subtotalCents - discountCents
  );

  const receivedCents =
    amountReceived === ""
      ? estimatedTotalCents
      : moneyToCents(
          Math.max(0, Number(amountReceived) || 0)
        );

  const balanceCents = Math.max(
    0,
    estimatedTotalCents - receivedCents
  );

  return {
    subtotalCents,
    discountCents,
    estimatedTotalCents,
    receivedCents,
    balanceCents,
  };
}
