import { describe, expect, it } from "vitest";
import {
  moneyToCents,
  formatMoney,
  calculateLineTotal,
} from "./sales-calculations";

describe("Sales calculations", () => {
  it("converts currency to cents", () => {
    expect(moneyToCents(10)).toBe(1000);
    expect(moneyToCents(12.50)).toBe(1250);
    expect(moneyToCents(0.99)).toBe(99);
  });

  it("formats cents as currency", () => {
    expect(formatMoney(1000)).toBe("10.00");
    expect(formatMoney(1250)).toBe("12.50");
    expect(formatMoney(99)).toBe("0.99");
  });

  it("calculates a line total from one batch", () => {
    expect(
      calculateLineTotal({
        quantity: 3,
        batches: [
          { quantityAvailable: 10, sellingPrice: 5 },
        ],
      })
    ).toBe(1500);
  });

  it("calculates a line total across multiple batches", () => {
    expect(
      calculateLineTotal({
        quantity: 5,
        batches: [
          { quantityAvailable: 2, sellingPrice: 5 },
          { quantityAvailable: 3, sellingPrice: 7 },
        ],
      })
    ).toBe(3100);
  });

  it("stops when the requested quantity is fulfilled", () => {
    expect(
      calculateLineTotal({
        quantity: 2,
        batches: [
          { quantityAvailable: 2, sellingPrice: 5 },
          { quantityAvailable: 10, sellingPrice: 9 },
        ],
      })
    ).toBe(1000);
  });

  it("does not charge for unavailable quantities", () => {
    expect(
      calculateLineTotal({
        quantity: 5,
        batches: [
          { quantityAvailable: 2, sellingPrice: 5 },
        ],
      })
    ).toBe(1000);
  });
  it("returns zero for a zero-quantity item", () => {
    expect(
      calculateLineTotal({
        quantity: 0,
        batches: [
          { quantityAvailable: 10, sellingPrice: 5 },
        ],
      })
    ).toBe(0);
  });

  it("returns zero when no batches are available", () => {
    expect(
      calculateLineTotal({
        quantity: 3,
        batches: [],
      })
    ).toBe(0);
  });

  it("uses only the required quantity from the final batch", () => {
    expect(
      calculateLineTotal({
        quantity: 4,
        batches: [
          { quantityAvailable: 2, sellingPrice: 5 },
          { quantityAvailable: 5, sellingPrice: 7 },
        ],
      })
    ).toBe(2400);
  });

  it("rounds currency values to the nearest cent", () => {
    expect(moneyToCents(12.345)).toBe(1235);
  });
});