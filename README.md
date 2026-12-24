# 智优学管理后台（Admin）

智优学平台的 Web 管理后台，供运营人员管理用户、认证与报名、订单与财务、课程与文档、题库、活动与竞赛、积分商城和系统配置。后端接口由 `Backend` 提供。

## 技术栈

- React 18 + TypeScript
- Ant Design 5
- Vite 5
- Zustand（状态管理）
- ECharts（数据统计）
- React Router 6
- Vitest + Testing Library（单元/组件测试）
- Playwright（端到端测试）

## 快速开始

环境要求：Node.js 18 及以上、npm；端到端测试需要 Playwright 浏览器。

```bash
# 安装依赖
npm ci

# 开发模式（默认 http://localhost:5173）
npm run dev

# 类型检查
npm run typecheck

# 单元/组件测试
npm test

# 生产构建（tsc -b + vite build，产物在 dist/）
npm run build

# 需要时安装浏览器并运行端到端测试
npx playwright install chromium
npm run test:e2e
```

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `VITE_API_BASE_URL` | 后端 API 基地址 |
| `VITE_APP_TITLE` | 页面标题 |
| `VITE_APP_SUBTITLE` | 页面副标题 |
| `VITE_SENTRY_DSN` | Sentry DSN，可留空 |
| `VITE_USE_MOCK` | 是否启用 Mock 数据（按需开启，生产默认关闭） |

配置位于 `.env.development`、`.env.production`，模板见 `.env.example`。

## 目录结构

```text
Admin/
├── src/                  页面、组件、服务、状态与类型
├── tests/                单元/组件测试（Vitest）
├── e2e/                  Playwright 端到端测试
├── public/               静态资源
├── docs/                 项目文档
├── docker-entrypoint.d/  容器启动时生成 Nginx 配置的脚本
├── Dockerfile            Web 镜像构建
├── nginx.conf / nginx.conf.template  部署用 Nginx 配置
├── playwright.config.ts  E2E 配置
├── vite.config.ts        Vite 构建配置
├── tsconfig.json / tsconfig.node.json
├── package.json
└── .env.example / .env.development / .env.production
```

## 构建与部署

- `npm run build` 先执行 TypeScript 项目构建，再由 Vite 输出到 `dist/`；
- 仓库提供 `Dockerfile` 与 Nginx 配置，可按团队部署流程构建镜像，由 `docker-entrypoint.d/10-generate-realip.sh` 生成实际环境配置；
- 后端接口地址通过 `VITE_API_BASE_URL` 在构建期注入。

## 文档入口

| 文档 | 说明 |
| --- | --- |
| [docs/DEVELOPMENT_STANDARDS.md](docs/DEVELOPMENT_STANDARDS.md) | 管理后台 Web 端开发规范 |
| [docs/openapi.json](docs/openapi.json) | 后端开放接口 OpenAPI 快照 |
| [docs/后台用户管理接口流程.md](docs/后台用户管理接口流程.md) | 用户管理页面接口调用流程 |
| [docs/后台认证管理接口流程.md](docs/后台认证管理接口流程.md) | 认证管理页面接口调用流程 |
| [docs/题库新版接口对接说明.md](docs/题库新版接口对接说明.md) | 题库管理端接口对接、前端约束与运维监控 |
