import { describe, it, expect, vi } from "vitest";
import { ConcurrencyQueue } from "../src/queue";

describe("ConcurrencyQueue", () => {
  it("runs tasks immediately when under limit", async () => {
    const q = new ConcurrencyQueue(3);
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await q.enqueue(fn);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("queues tasks when at limit", async () => {
    const q = new ConcurrencyQueue(1);
    const order: number[] = [];

    const t1 = q.enqueue(async () => {
      order.push(1);
      return 1;
    });
    const t2 = q.enqueue(async () => {
      order.push(2);
      return 2;
    });

    const results = await Promise.all([t1, t2]);
    expect(results).toEqual([1, 2]);
    expect(order).toEqual([1, 2]); // FIFO
  });

  it("releases slot even on error", async () => {
    const q = new ConcurrencyQueue(1);
    try {
      await q.enqueue(async () => {
        throw new Error("fail");
      });
    } catch {
      // expected
    }

    // should be able to run another task
    const result = await q.enqueue(async () => "recovered");
    expect(result).toBe("recovered");
  });

  it("preserves FIFO order under concurrency limit", async () => {
    const q = new ConcurrencyQueue(2);
    const order: number[] = [];

    const tasks = [1, 2, 3, 4].map((n) =>
      q.enqueue(async () => {
        order.push(n);
        return n;
      }),
    );

    await Promise.all(tasks);
    // with concurrency 2: 1,2 start first; when one finishes, 3 starts; when another finishes, 4 starts
    // So order should be 1,2,3,4 (assuming instant execution)
    expect(order).toEqual([1, 2, 3, 4]);
  });
});
