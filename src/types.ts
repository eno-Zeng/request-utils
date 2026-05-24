import type { AxiosRequestConfig, Method } from "axios";

/**
 * 请求发送前的钩子回调，可用于注入 token、添加通用 header 或修改配置
 * @param config - axios 请求配置
 * @returns 修改后的配置（支持同步和异步）
 */
export type OnRequest = (
  config: AxiosRequestConfig,
) => AxiosRequestConfig | Promise<AxiosRequestConfig>;

/**
 * 响应成功后的钩子回调，可用于判断业务状态码或转换数据
 * @param data - 接口返回数据
 * @returns 处理后的数据（支持同步和异步）
 */
export type OnResponse = <T>(data: T) => T | Promise<T>;

/**
 * 请求异常时的钩子回调，可用于 toast 提示、日志上报等
 * @param error - 错误对象（HTTP 错误或业务错误）
 */
export type OnError = (error: unknown) => void | Promise<void>;

/**
 * 请求完成后的钩子回调，不论成功或失败都会触发，可用于关闭 loading、清理状态等
 */
export type OnFinally = () => void | Promise<void>;

/**
 * createRequest 的创建选项
 */
export interface CreateRequestOptions {
  /** 基础 URL，会自动拼接到每个请求的 url 前 */
  baseURL?: string;
  /** 超时时间（毫秒） */
  timeout?: number;
  /** 最大并发数，超出上限的请求会排队按 FIFO 顺序执行 */
  maxConcurrency?: number;
  /** 实例级默认请求头，每次调用时可通过 config.headers 覆盖或补充 */
  headers?: Record<string, string>;
  /** 请求发送前的钩子 */
  onRequest?: OnRequest;
  /** 响应成功后的钩子 */
  onResponse?: OnResponse;
  /** 请求异常时的钩子 */
  onError?: OnError;
  /** 请求完成后的钩子 */
  onFinally?: OnFinally;
}

/**
 * 单次请求的配置
 */
export interface RequestConfig {
  /** 请求路径，与 baseURL 拼接 */
  url: string;
  /** HTTP 方法，默认 get */
  method?: Method;
  /** 请求体数据 */
  data?: unknown;
  /** URL 查询参数 */
  params?: Record<string, unknown>;
  /** 调用级请求头，会与实例级 headers 合并（优先级更高） */
  headers?: Record<string, string>;
  /** 取消标识，通过 createCancelKey() 生成 */
  cancelKey?: string;
}

/**
 * request 实例，既是可调用函数，又挂载了快捷方法和取消能力
 */
export interface RequestInstance {
  /**
   * 发起请求，method 默认 get
   * @param config - 请求配置
   * @returns 泛型 Promise
   */
  <T = unknown>(config: RequestConfig): Promise<T>;

  /** GET 请求，不包含 method 和 data 字段 */
  get<T = unknown>(config: Omit<RequestConfig, "method" | "data">): Promise<T>;
  /** POST 请求 */
  post<T = unknown>(config: RequestConfig): Promise<T>;
  /** PUT 请求 */
  put<T = unknown>(config: RequestConfig): Promise<T>;
  /** PATCH 请求 */
  patch<T = unknown>(config: RequestConfig): Promise<T>;
  /** DELETE 请求，不包含 method 和 data 字段 */
  delete<T = unknown>(config: Omit<RequestConfig, "method" | "data">): Promise<T>;

  /** 生成唯一的取消 key */
  createCancelKey: () => string;
  /** 按 key 取消单个请求 */
  cancel: (key: string) => void;
  /** 取消所有进行中的请求 */
  cancelAll: () => void;
}
