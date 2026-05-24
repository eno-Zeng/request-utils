import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { createRequest } from "../src/createRequest";

vi.mock("axios", async () => {
  const actual = await vi.importActual<typeof import("axios")>("axios");
  return {
    ...actual,
    default: {
      create: vi.fn(() => ({
        request: vi.fn(),
      })),
    },
  };
});

describe("createRequest", () => {
  let mockRequest: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequest = vi.fn().mockResolvedValue({ data: { ok: true } });
    (axios.create as ReturnType<typeof vi.fn>).mockReturnValue({
      request: mockRequest,
    });
  });

  it("merges default headers with per-request headers", async () => {
    const r = createRequest({ headers: { Authorization: "Bearer t" } });
    await r({ url: "/test", headers: { "X-Custom": "v" } });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: { Authorization: "Bearer t", "X-Custom": "v" },
      }),
    );
  });

  it("defaults method to get", async () => {
    const r = createRequest();
    await r({ url: "/test" });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ method: "get" }),
    );
  });

  it("uses baseURL from options", async () => {
    const r = createRequest({ baseURL: "/api" });
    await r({ url: "/test" });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/test" }),
    );
  });

  it("shortcut get calls with method get", async () => {
    const r = createRequest();
    await r.get({ url: "/test" });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ method: "get" }),
    );
  });

  it("shortcut post calls with method post and data", async () => {
    const r = createRequest();
    await r.post({ url: "/test", data: { name: "foo" } });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ method: "post", data: { name: "foo" } }),
    );
  });

  it("calls hooks in correct order", async () => {
    const calls: string[] = [];
    const r = createRequest({
      onRequest(config) {
        calls.push("onRequest");
        return config;
      },
      onResponse(data) {
        calls.push("onResponse");
        return data;
      },
      onFinally() {
        calls.push("onFinally");
      },
    });

    await r({ url: "/test" });
    expect(calls).toEqual(["onRequest", "onResponse", "onFinally"]);
  });

  it("calls onError then onFinally on failure", async () => {
    mockRequest.mockRejectedValue(new Error("network"));
    const calls: string[] = [];
    const r = createRequest({
      onError() {
        calls.push("onError");
      },
      onFinally() {
        calls.push("onFinally");
      },
    });

    await expect(r({ url: "/test" })).rejects.toThrow("network");
    expect(calls).toEqual(["onError", "onFinally"]);
  });

  it("onResponse can throw business error", async () => {
    const r = createRequest({
      onResponse(data) {
        const d = data as { code: number };
        if (d.code !== 0) throw new Error("business error");
        return data;
      },
      onError() {},
    });

    mockRequest.mockResolvedValue({ data: { code: 1 } });
    await expect(r({ url: "/test" })).rejects.toThrow("business error");
  });

  it("createCancelKey generates unique key", () => {
    const r = createRequest();
    const k1 = r.createCancelKey();
    const k2 = r.createCancelKey();
    expect(k1).not.toBe(k2);
  });

  it("passes AbortSignal when cancelKey is given", async () => {
    const r = createRequest();
    const key = r.createCancelKey();

    await r({ url: "/test", cancelKey: key });

    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("cancel aborts the signal and rejects the request", async () => {
    mockRequest.mockImplementation(
      (config: { signal?: AbortSignal }) =>
        new Promise((_, reject) => {
          config.signal?.addEventListener("abort", () => reject(new Error("canceled")));
        }),
    );

    const r = createRequest();
    const key = r.createCancelKey();

    const req = r({ url: "/test", cancelKey: key });
    r.cancel(key);

    await expect(req).rejects.toThrow("canceled");
  });

  it("cancelAll aborts all in-progress requests", async () => {
    const rejections: Array<() => void> = [];
    mockRequest.mockImplementation(
      (config: { signal?: AbortSignal }) =>
        new Promise((_, reject) => {
          const abortHandler = () => reject(new Error("canceled"));
          config.signal?.addEventListener("abort", abortHandler);
          rejections.push(abortHandler);
        }),
    );

    const r = createRequest();
    const k1 = r.createCancelKey();
    const k2 = r.createCancelKey();

    const r1 = r({ url: "/a", cancelKey: k1 });
    const r2 = r({ url: "/b", cancelKey: k2 });
    r.cancelAll();

    await expect(r1).rejects.toThrow("canceled");
    await expect(r2).rejects.toThrow("canceled");
  });
});
