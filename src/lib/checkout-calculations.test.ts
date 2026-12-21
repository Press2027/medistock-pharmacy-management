import { describe, expect, it } from "vitest";
import { calculateCheckoutTotals } from "./checkout-calculations";

describe("calculateCheckoutTotals", () => {
  it("calculates a sale with no discount and full payment", () => {
    expect(calculateCheckoutTotals(5000, "0", "")).toEqual({
      subtotalCents: 5000,
      discountCents: 0,
      estimatedTotalCents: 5000,
      receivedCents: 5000,
      balanceCents: 0,
    });
  });

  it("calculates a discounted sale", () => {
    expect(calculateCheckoutTotals(10000, "15.50", "")).toEqual({
      subtotalCents: 10000,
      discountCents: 1550,
      estimatedTotalCents: 8450,
      receivedCents: 8450,
      balanceCents: 0,
    });
  });

  it("calculates a partial payment and outstanding balance", () => {
    expect(calculateCheckoutTotals(10000, "10", "30")).toEqual({
      subtotalCents: 10000,
      discountCents: 1000,
      estimatedTotalCents: 9000,
      receivedCents: 3000,
      balanceCents: 6000,
    });
  });

  it("defaults an empty received amount to the estimated total", () => {
    const result = calculateCheckoutTotals(7500, "5", "");

    expect(result.receivedCents).toBe(7000);
    expect(result.balanceCents).toBe(0);
  });

  it("calculates an unpaid sale when zero is received", () => {
    const result = calculateCheckoutTotals(7500, "0", "0");

    expect(result.receivedCents).toBe(0);
    expect(result.balanceCents).toBe(7500);
  });

  it("does not allow a negative discount or received amount", () => {
    const result = calculateCheckoutTotals(7500, "-10", "-5");

    expect(result.discountCents).toBe(0);
    expect(result.receivedCents).toBe(0);
    expect(result.balanceCents).toBe(7500);
  });

  it("does not produce a negative estimated total", () => {
    const result = calculateCheckoutTotals(5000, "80", "");

    expect(result.estimatedTotalCents).toBe(0);
    expect(result.receivedCents).toBe(0);
    expect(result.balanceCents).toBe(0);
  });
  it("handles a zero-value subtotal", () => {
    expect(calculateCheckoutTotals(0, "0", "0")).toEqual({
      subtotalCents: 0,
      discountCents: 0,
      estimatedTotalCents: 0,
      receivedCents: 0,
      balanceCents: 0,
    });
  });

  it("handles a discount equal to the subtotal", () => {
    const result = calculateCheckoutTotals(5000, "50", "");

    expect(result.estimatedTotalCents).toBe(0);
    expect(result.receivedCents).toBe(0);
    expect(result.balanceCents).toBe(0);
  });

  it("accepts numeric discount and payment values", () => {
    const result = calculateCheckoutTotals(10000, 10, 25);

    expect(result.discountCents).toBe(1000);
    expect(result.estimatedTotalCents).toBe(9000);
    expect(result.receivedCents).toBe(2500);
    expect(result.balanceCents).toBe(6500);
  });
});
