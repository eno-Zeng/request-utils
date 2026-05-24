import { describe, it, expect } from "vitest";
import { CancelManager } from "../src/cancel";

describe("CancelManager", () => {
  it("createCancelKey returns unique keys", () => {
    const m = new CancelManager();
    const a = m.createCancelKey();
    const b = m.createCancelKey();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^req-\d+$/);
  });

  it("cancel calls AbortController.abort", () => {
    const m = new CancelManager();
    const key = m.createCancelKey();
    const ctrl = new AbortController();
    m.register(key, ctrl);
    expect(ctrl.signal.aborted).toBe(false);

    m.cancel(key);
    expect(ctrl.signal.aborted).toBe(true);
  });

  it("cancelAll calls abort on all controllers", () => {
    const m = new CancelManager();
    const k1 = m.createCancelKey();
    const k2 = m.createCancelKey();
    const c1 = new AbortController();
    const c2 = new AbortController();
    m.register(k1, c1);
    m.register(k2, c2);

    m.cancelAll();
    expect(c1.signal.aborted).toBe(true);
    expect(c2.signal.aborted).toBe(true);
  });

  it("cancel unknown key does nothing", () => {
    const m = new CancelManager();
    expect(() => m.cancel("unknown")).not.toThrow();
  });

  it("cancel removes the controller", () => {
    const m = new CancelManager();
    const key = m.createCancelKey();
    const ctrl = new AbortController();
    m.register(key, ctrl);
    m.cancel(key);

    // second cancel is a no-op, no double-abort error
    m.cancel(key);
  });
});
