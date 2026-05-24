# request-utils 需求文档

## 概述

基于 axios 封装的同构 HTTP 请求工具，同时支持浏览器和 Node.js 环境。

---

## 核心能力

### 1. 简化 API 调用

- 统一单参数调用：`request({ url, method, data, headers, ... })`，所有信息收拢在一个配置对象中，`method` 默认为 `get`
- 同时支持快捷方法：`request.get({ url, ... })`、`request.post({ url, data, ... })` 等
- 支持泛型返回值：`request<User>({ url: '/user/1' })`
- 自动拼接 `baseURL`

### 2. 钩子回调

提供 4 个生命周期钩子，全部由调用方自行处理逻辑：

| 钩子 | 触发时机 | 典型用途 |
|------|---------|---------|
| `onRequest(config)` | 请求发送前 | 注入 token、添加通用 header、触发 loading |
| `onResponse(data)` | 响应成功后 | 判断业务状态码，决定放行或抛错 |
| `onError(error)` | 请求异常时 | 统一处理 HTTP 错误 + 业务错误（toast、日志等） |
| `onFinally()` | 请求完成（成功/失败均触发） | 关闭 loading、清理状态 |

### 3. 取消请求

- `request.createCancelKey()` — 生成唯一的取消 key
- `request.cancel(key)` — 按 key 取消单个请求
- `request.cancelAll()` — 取消所有进行中的请求（如路由跳转时）

### 4. 并发控制

- `maxConcurrency` 配置最大并发数
- 超出并发上限的请求自动排队，按 FIFO 顺序执行

### 5. 自定义 Header

- 创建实例时可配置默认 headers
- 每次调用时可通过 `config.headers` 传入，覆盖或补充默认值

---

## API 草案

```ts
// 创建实例
const request = createRequest({
  baseURL: '/api',
  timeout: 10000,
  maxConcurrency: 3,
  headers: { 'X-Custom': 'default' },
  onRequest(config) { /* 请求前 */ },
  onResponse(data) { /* 响应后 */ },
  onError(error) { /* 错误处理 */ },
  onFinally() { /* 请求完成 */ },
});

// 调用方式一：直接调用，method 默认 get
request<T>({
  url: '/user/1',
  method: 'post',
  data: { name: 'foo' },
  headers: { 'X-Id': '123' },
  cancelKey: request.createCancelKey(),
})

// 调用方式二：快捷方法
request.get<T>({ url: '/user/1', params: { id: 1 } })
request.post<T>({ url: '/user', data: { name: 'foo' } })
request.put<T>({ url: '/user/1', data: { name: 'bar' } })
request.patch<T>({ url: '/user/1', data: { age: 18 } })
request.delete<T>({ url: '/user/1' })

// 取消
request.createCancelKey(): string
request.cancel(key): void
request.cancelAll(): void
```

---

## 环境

- 浏览器（SPA、SSR 客户端）
- Node.js（服务端调用、SSR 服务端）
