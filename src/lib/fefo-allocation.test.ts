import { describe, expect, it } from "vitest";
import { allocateFefoStock } from "./fefo-allocation";

describe("allocateFefoStock", () => {
  it("allocates from the first batch before later batches", () => {
    const result = allocateFefoStock(
      [
        { id: "earliest", quantityAvailable: 5 },
        { id: "later", quantityAvailable: 10 },
      ],
      7
    );

    expect(result.allocations).toEqual([
      { batchId: "earliest", quantity: 5 },
      { batchId: "later", quantity: 2 },
    ]);
    expect(result.remaining).toBe(0);
  });

  it("uses only the required quantity when one batch is sufficient", () => {
    const result = allocateFefoStock(
      [
        { id: "batch-1", quantityAvailable: 12 },
        { id: "batch-2", quantityAvailable: 8 },
      ],
      4
    );

    expect(result.allocations).toEqual([
      { batchId: "batch-1", quantity: 4 },
    ]);
    expect(result.remaining).toBe(0);
  });

  it("handles an exact stock quantity match", () => {
    const result = allocateFefoStock(
      [
        { id: "batch-1", quantityAvailable: 3 },
        { id: "batch-2", quantityAvailable: 7 },
      ],
      10
    );

    expect(result.available).toBe(10);
    expect(result.remaining).toBe(0);
    expect(result.allocations).toEqual([
      { batchId: "batch-1", quantity: 3 },
      { batchId: "batch-2", quantity: 7 },
    ]);
  });

  it("reports insufficient stock without over-allocating", () => {
    const result = allocateFefoStock(
      [
        { id: "batch-1", quantityAvailable: 3 },
        { id: "batch-2", quantityAvailable: 2 },
      ],
      8
    );

    expect(result.available).toBe(5);
    expect(result.remaining).toBe(3);
    expect(result.allocations).toEqual([
      { batchId: "batch-1", quantity: 3 },
      { batchId: "batch-2", quantity: 2 },
    ]);
  });

  it("handles an empty batch list", () => {
    const result = allocateFefoStock([], 5);

    expect(result.available).toBe(0);
    expect(result.allocations).toEqual([]);
    expect(result.remaining).toBe(5);
  });

  it("skips batches with zero available quantity", () => {
    const result = allocateFefoStock(
      [
        { id: "empty", quantityAvailable: 0 },
        { id: "available", quantityAvailable: 6 },
      ],
      4
    );

    expect(result.allocations).toEqual([
      { batchId: "available", quantity: 4 },
    ]);
    expect(result.remaining).toBe(0);
  });

  it("does not allocate anything for a zero quantity request", () => {
    const result = allocateFefoStock(
      [{ id: "batch-1", quantityAvailable: 5 }],
      0
    );

    expect(result.allocations).toEqual([]);
    expect(result.remaining).toBe(0);
  });

  it("uses a partial quantity from the final batch", () => {
    const result = allocateFefoStock(
      [
        { id: "batch-1", quantityAvailable: 4 },
        { id: "batch-2", quantityAvailable: 10 },
      ],
      6
    );

    expect(result.allocations).toEqual([
      { batchId: "batch-1", quantity: 4 },
      { batchId: "batch-2", quantity: 2 },
    ]);
    expect(result.remaining).toBe(0);
  });
});