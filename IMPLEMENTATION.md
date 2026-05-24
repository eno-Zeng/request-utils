# 实施方案

## 架构概览

```
request-utils/
├── src/
│   ├── index.ts              # barrel export
│   ├── types.ts              # 类型定义
│   ├── cancel.ts             # 取消管理器
│   ├── queue.ts              # 并发队列
│   └── createRequest.ts      # 核心工厂函数
├── test/
│   ├── cancel.test.ts
│   ├── queue.test.ts
│   └── createRequest.test.ts
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── vitest.config.ts
```

## 模块设计

### types.ts — 类型定义

```ts
// 钩子类型
type OnRequest = (config: InternalConfig) => InternalConfig | Promise<InternalConfig>;
type OnResponse = <T>(data: T) => T | Promise<T>;
type OnError = (error: Error) => void | Promise<void>;
type OnFinally = () => void | Promise<void>;

// 用户创建实例的配置
interface CreateRequestOptions {
  baseURL?: string;
  timeout?: number;
  maxConcurrency?: number;
  headers?: Record<string, string>;
  onRequest?: OnRequest;
  onResponse?: OnResponse;
  onError?: OnError;
  onFinally?: OnFinally;
}

// 每次调用时传入的配置
interface RequestConfig<T = unknown> {
  url: string;
  method?: Method;          // 默认 'get'
  data?: T;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  cancelKey?: string;
}

// request 实例的方法签名
type RequestFn = <T>(config: RequestConfig) => Promise<T>;
interface RequestInstance extends RequestFn {
  get: <T>(config: Omit<RequestConfig, 'method' | 'data'>) => Promise<T>;
  post: <T>(config: RequestConfig<T>) => Promise<T>;
  put: <T>(config: RequestConfig<T>) => Promise<T>;
  patch: <T>(config: RequestConfig<T>) => Promise<T>;
  delete: <T>(config: Omit<RequestConfig, 'method' | 'data'>) => Promise<T>;
  createCancelKey: () => string;
  cancel: (key: string) => void;
  cancelAll: () => void;
}
```

### cancel.ts — 取消管理器

- 内部维护 `Map<key, AbortController>`
- `createCancelKey()` 生成唯一 id（自增或 uuid）
- `cancel(key)` 取出对应 AbortController 调用 `.abort()`，完成后清理
- `cancelAll()` 遍历 cancel 所有 + 清空 Map
- 请求完成时自动清理自己的 AbortController

### queue.ts — 并发队列

- `maxConcurrency` 限制同时执行的任务数
- 维护 `running` 计数器和 `pending` 队列
- `enqueue(fn)` 返回 Promise：如果 running < max，立即执行；否则入队等待
- 任务完成后从 pending 取出下一个执行（FIFO）

### createRequest.ts — 核心工厂

```
createRequest(options) 流程:
  1. 创建 axios 实例（baseURL、timeout、headers）
  2. 创建 CancelManager
  3. 创建 ConcurrencyQueue（如果 maxConcurrency > 0）
  4. 构造 request 函数：
     a. 合并默认 headers 和调用级 headers
     b. 创建 AbortController，关联 cancelKey → CancelManager
     c. onRequest 钩子 → 通过队列执行 → axios 发送 → onResponse 钩子 → 返回数据
     d. 异常走 onError → 继续抛出
     e. 最终 onFinally + 清理 AbortController
  5. 挂载 request.get / .post / .put / .patch / .delete 快捷方法
  6. 挂载 .createCancelKey / .cancel / .cancelAll
  7. 返回 request
```

## 实施步骤

### Step 1: 安装 axios
```
pnpm add axios
```

### Step 2: 创建 types.ts
包含 CreateRequestOptions、RequestConfig、RequestInstance 及钩子类型

### Step 3: 创建 cancel.ts
CancelManager 类：createCancelKey、cancel、cancelAll

### Step 4: 创建 queue.ts
ConcurrencyQueue 类：enqueue 方法，FIFO 排队

### Step 5: 创建 createRequest.ts
- 接收 CreateRequestOptions，返回 RequestInstance
- 内部创建 axios 实例
- 串起 CancelManager + ConcurrencyQueue + 四个钩子

### Step 6: 创建 index.ts
export createRequest + 类型

### Step 7: 创建测试
- cancel.test.ts：生成 key、取消单个、取消全部、重复 cancel 无影响
- queue.test.ts：并发限制、FIFO 顺序、任务完成后释放槽位
- createRequest.test.ts：baseURL 拼接、header 合并、method 默认 get、钩子调用顺序、快捷方法

### Step 8: 验证
```
pnpm run build   # ESM + DTS
pnpm test        # 所有测试通过
```

## 关键决策

| 点 | 决定 |
|----|------|
| 取消机制 | 基于 Axios AbortSignal，内部包 CancelManager |
| 并发队列 | 自行实现，不依赖外部库（逻辑简单） |
| 钩子错误 | onError 不吞错误，执行后继续向上抛出，由调用方决定 |
| 快捷方法 | get/delete 的 config 不含 data 字段（语义正确） |
