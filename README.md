# Grammar Pool Web

Grammar Pool 的前端：按艾宾浩斯遗忘曲线复习英语语法的单页应用。

后端在 <https://github.com/> 的 `grammar-pool` 仓库（同级目录 `../grammar-pool`），接口前缀 `/api/v1`。

## 技术栈

- **框架**：React 19 + TypeScript 7（严格模式）+ Vite 8
- **路由**：React Router 7
- **数据请求**：TanStack Query 5；请求层是自己写的薄封装（`src/lib/api-client.ts`），因为令牌刷新需要自己控制
- **表单**：react-hook-form + zod，校验规则与后端的 Zod schema 一一对应
- **样式**：Tailwind CSS 4 + shadcn/ui（Base UI 版）
- **图表**：Recharts　**Markdown**：react-markdown + remark-gfm
- **测试**：Vitest + Testing Library + MSW
- **代码质量**：oxlint + Prettier + Husky + lint-staged + commitlint

## 功能

| 页面           | 内容                                                                        |
| -------------- | --------------------------------------------------------------------------- |
| 仪表盘 `/`     | 待复习、连续天数、留存率、正确率；到期预测和复习趋势两张图，分类分布表      |
| 复习 `/review` | 正面先看，展开后自评四档；可先答练习题；409 时刷新队列并提示；键盘 1–4 评分 |
| 语法条目       | 列表带筛选和分页；详情渲染 Markdown；新建、编辑、删除；加入或移出复习计划   |
| 错题本         | 未掌握 / 已掌握 / 全部；写备注、标记已掌握、删除                            |
| 设置           | 昵称、时区；每日提醒的开关、收信地址、时间和测试邮件                        |
| 大模型         | 新建条目时让模型写草稿；为条目出题；批改学习者造的句子                      |

导入和导出在语法条目列表页：导出 JSON 或 CSV（带鉴权，所以是请求而不是链接），导入支持 JSON 和 CSV，失败行逐条列出。

## 快速开始

需要 Node.js 22 以上和 pnpm。后端要先跑起来（`../grammar-pool` 目录下 `pnpm db:up && pnpm prisma:deploy && pnpm prisma:seed && pnpm start:dev`）。

```bash
pnpm install
cp .env.example .env
pnpm dev
```

前端在 <http://localhost:5173>。开发时 Vite 把 `/api` 代理到后端的 `http://localhost:3000`，所以不需要在后端配置 `CORS_ORIGINS`。

演示账号：`demo@example.com` / `grammar-pool-demo`。

## 在 VS Code 里启动

`.vscode/` 里配好了任务和调试配置，`Cmd+Shift+P` → `Tasks: Run Task`：

| 任务                                  | 做什么                                                       |
| ------------------------------------- | ------------------------------------------------------------ |
| `dev`                                 | 只启动前端（Vite，:5173）。也是默认的构建任务，`Cmd+Shift+B` |
| `dev: 后端`                           | 在 `../grammar-pool` 起数据库容器、跑迁移、启动 API（:3000） |
| `dev: 全部`                           | 并行起两个，各占一个终端                                     |
| `test` / `test: 监视`                 | 跑测试 / 改动时自动重跑                                      |
| `build` / `lint` / `format` / `check` | 各自对应的命令                                               |

调试（`Cmd+Shift+D`）：

| 配置               | 做什么                                     |
| ------------------ | ------------------------------------------ |
| 调试前端（Chrome） | 起前端并用 Chrome 打开，断点直接落在源码上 |
| 调试后端 API       | 用 Nest 的 watch 模式起后端，断点可用      |
| 调试 Vitest        | 调试当前打开的测试文件                     |
| 调试前后端         | 上面两个的组合，先自动起两个服务           |

三个就绪信号是按真实输出写的（Vite 的 `ready in`、Nest 的 `Nest application successfully started`），所以 `dev: 全部` 会等两边都起来才算就绪。

`.vscode/tasks.json`、`launch.json`、`extensions.json` 在版本库里，个人的 `settings.json` 不在。

## 常用命令

| 命令                     | 作用                    |
| ------------------------ | ----------------------- |
| `pnpm dev`               | 开发模式，改动自动刷新  |
| `pnpm build`             | 生产构建，产物在 `dist` |
| `pnpm preview`           | 预览生产构建            |
| `pnpm typecheck`         | 类型检查                |
| `pnpm lint` / `lint:fix` | 代码规范检查 / 自动修复 |
| `pnpm format`            | 格式化                  |
| `pnpm test` / `test:cov` | 单元与集成测试          |

## 环境变量

| 变量                    | 默认值                  | 说明                                      |
| ----------------------- | ----------------------- | ----------------------------------------- |
| `VITE_API_BASE_URL`     | `/api/v1`               | 接口前缀；生产环境由 Nginx 反向代理到后端 |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | 开发时代理指向的后端地址                  |

## 目录结构

```
src/
├── api/            # 按模块划分的接口函数和手写的类型
├── components/
│   ├── ui/         # shadcn/ui 基础组件
│   └── layout/     # 应用外壳和导航
├── features/       # 按功能划分：auth、grammar、review……
├── lib/            # 请求层、令牌存储、错误文案、时区格式化
├── routes/         # 路由表
└── test/           # 测试环境和公共测试
```

## 几个约定

- **令牌**：访问令牌只放在内存里，刷新令牌放在 localStorage。请求遇到 401 会用刷新令牌换新的再重放一次；并发的 401 只换一次，因为刷新令牌是一次性的。
- **错误**：后端的错误统一是 `{ statusCode, code, message, details? }`，`code` 是稳定的机器可读标识。`src/lib/api-error.ts` 把它翻成中文文案，`src/lib/form-errors.ts` 把字段级错误放到表单上。
- **时区**：所有时间按账号里的时区（`/me` 的 `timezone`）格式化，不用浏览器默认时区。统计接口返回的 `date` 已经是本地日，不要再用 `new Date('YYYY-MM-DD')` 解析，那会差一天。
- **大模型接口**：单次调用可能跑几分钟，超时设得比别的接口长得多，也不会自动重试。
- **代码分割**：路由和重量级依赖（图表、Markdown）各自打包，见 `vite.config.ts`。
- **导入文件**：请求体是手工拼的 multipart（`src/lib/multipart.ts`），不用浏览器的 `FormData`，这样浏览器和测试环境发出去的请求完全一样。

## 开发计划

见 [PLAN.md](./PLAN.md)。
