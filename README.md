# request-utils

基于 axios 封装的同构 HTTP 请求工具，同时支持浏览器和 Node.js。

## 安装

```bash
npm install request-utils
```

## 快速开始

```ts
import { createRequest } from "request-utils";

const request = createRequest({
  baseURL: "/api",
  timeout: 10000,
  maxConcurrency: 3,
  headers: { "X-Custom": "default" },
});

// 直接调用，method 默认 get
const user = await request<User>({ url: "/user/1" });

// 快捷方法
const result = await request.post<User>({
  url: "/user",
  data: { name: "foo" },
});
```

## API

### `createRequest(options)`

创建一个 request 实例。

| 选项 | 类型 | 说明 |
|------|------|------|
| `baseURL` | `string` | 基础 URL，自动拼接到每个请求 |
| `timeout` | `number` | 超时时间（ms） |
| `maxConcurrency` | `number` | 最大并发数，超出排队执行 |
| `headers` | `Record<string, string>` | 实例级默认请求头 |

### 钩子

| 钩子 | 触发时机 | 典型用途 |
|------|---------|---------|
| `onRequest(config)` | 请求发送前 | 注入 token、添加通用 header |
| `onResponse(data)` | 响应成功后 | 判断业务状态码，决定放行或抛错 |
| `onError(error)` | 请求异常时 | 统一错误处理（toast、日志） |
| `onFinally()` | 请求完成 | 关闭 loading、清理状态 |

- `onRequest` 必须返回 `config`（可修改）。
- `onError` 不吞错误，执行后继续向上抛出。

### 取消请求

```ts
const key = request.createCancelKey(); // 生成取消 key
request({ url: "/slow", cancelKey: key });
request.cancel(key);                   // 取消单个
request.cancelAll();                   // 取消全部进行中的请求
```

### 请求配置

每次调用的配置对象：

```ts
interface RequestConfig {
  url: string;
  method?: Method;                    // 默认 'get'
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;   // 与实例级 headers 合并
  cancelKey?: string;
}
```

## 许可证

MIT
