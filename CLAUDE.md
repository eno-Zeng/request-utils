# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 命令

```bash
pnpm build          # tsup: ESM + 类型声明 → dist/
pnpm test           # vitest 运行全部测试
npx vitest          # watch 模式
```


## 架构

基于 axios 封装，同时支持浏览器和 Node.js。唯一入口 `createRequest()` 串联了以下模块：

### 核心 (`src/createRequest.ts`)

- 内部创建 axios 实例，接收 `baseURL`、`timeout` 等选项。
- 合并实例级 `headers` 和调用级 `headers`（调用级优先）。
- 支持直接调用 `request({ url, method?, ... })`（`method` 默认 `get`）和快捷方法（`get`/`post`/`put`/`patch`/`delete`）。
- 泛型返回 `Promise<T>`。

### 钩子生命周期

4 个可选钩子，成功时执行顺序：`onRequest(config)` → axios 发送 → `onResponse(data)` → `onFinally()`。失败时：`onError(error)` → 继续抛出 → `onFinally()`。

- `onRequest` 必须返回 `AxiosRequestConfig`（可以是修改后的）。
- `onError` 不吞错误 — 执行后继续向上抛出。

### 取消 (`src/cancel.ts`)

- 有 `cancelKey` 的请求会在 `CancelManager` 中注册一个 `AbortController`。
- `cancel(key)` / `cancelAll()` 调用 `.abort()` 并清理。
- 请求完成后在 `finally` 中自动移除 controller。

### 并发队列 (`src/queue.ts`)

- `maxConcurrency` 打开时，超出上限的请求按 FIFO 排队，等槽位释放后依次执行。

### TypeScript 配置

- `tsconfig.json` 只 `include` `src/`，测试文件不走 `tsc`，靠 vitest + IDE 检查。
- `tsup.config.ts` 输出 ESM，`dts: true`，`clean: true`。
