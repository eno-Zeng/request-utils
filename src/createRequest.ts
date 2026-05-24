import axios, { type AxiosInstance, type Method } from "axios";
import type {
  CreateRequestOptions,
  RequestConfig,
  RequestInstance,
} from "./types";
import { CancelManager } from "./cancel";
import { ConcurrencyQueue } from "./queue";

export function createRequest(options: CreateRequestOptions = {}): RequestInstance {
  const {
    baseURL,
    timeout,
    maxConcurrency,
    headers: defaultHeaders,
    onRequest,
    onResponse,
    onError,
    onFinally,
  } = options;

  const instance: AxiosInstance = axios.create({ baseURL, timeout });
  const cancelManager = new CancelManager();
  const queue = maxConcurrency ? new ConcurrencyQueue(maxConcurrency) : null;

  async function execute<T>(config: RequestConfig, method: Method): Promise<T> {
    const cancelKey = config.cancelKey;
    let ctrl: AbortController | undefined;

    if (cancelKey) {
      ctrl = new AbortController();
      cancelManager.register(cancelKey, ctrl);
    }

    const run = async (): Promise<T> => {
      const mergedHeaders = { ...defaultHeaders, ...config.headers };

      const axiosConfig = {
        url: config.url,
        method,
        data: config.data,
        params: config.params,
        headers: mergedHeaders,
        signal: ctrl?.signal,
      };

      const finalConfig = onRequest
        ? await onRequest(axiosConfig)
        : axiosConfig;

      const res = await instance.request(finalConfig);
      let data = res.data as T;

      if (onResponse) {
        data = await onResponse(data);
      }

      return data;
    };

    try {
      return queue ? await queue.enqueue(run) : await run();
    } catch (err) {
      if (onError) {
        await onError(err);
      }
      throw err;
    } finally {
      if (cancelKey) {
        cancelManager.remove(cancelKey);
      }
      if (onFinally) {
        await onFinally();
      }
    }
  }

  const request = <T = unknown>(config: RequestConfig): Promise<T> =>
    execute<T>(config, config.method ?? "get");

  const requestInstance = request as RequestInstance;

  requestInstance.get = <T = unknown>(
    config: Omit<RequestConfig, "method" | "data">,
  ): Promise<T> => execute<T>(config, "get");

  requestInstance.post = <T = unknown>(
    config: RequestConfig,
  ): Promise<T> => execute<T>(config, "post");

  requestInstance.put = <T = unknown>(
    config: RequestConfig,
  ): Promise<T> => execute<T>(config, "put");

  requestInstance.patch = <T = unknown>(
    config: RequestConfig,
  ): Promise<T> => execute<T>(config, "patch");

  requestInstance.delete = <T = unknown>(
    config: Omit<RequestConfig, "method" | "data">,
  ): Promise<T> => execute<T>(config, "delete");

  requestInstance.createCancelKey =
    cancelManager.createCancelKey.bind(cancelManager);
  requestInstance.cancel = cancelManager.cancel.bind(cancelManager);
  requestInstance.cancelAll = cancelManager.cancelAll.bind(cancelManager);

  return requestInstance;
}
