---
id: STUDY-001-fnos-fastapi
status: done
created: 2026-12-18
updated: 2026-12-18
---

# 归类与对比

## 1. 归类分组

| 组 | 维度 | 成员 |
|---|---|---|
| G1 | 业务功能模块（待迁移为工作台插件的功能） | SOURCE-01（port_manager、port_panel、automatic/{ports,rathole,lucky,one_panel,fnos}+watchdogs、musics、password_manager、gp、stock-scanner-mcp、xueqiu_mcp） |
| G2 | 工程做法与框架能力（参考模式，不整体照搬） | SOURCE-01（auth_gate 页面门禁、timer 定时插件框架、tools/ConfigUtil+LogUtil、workbench 首页、smoke 测试、docker-compose 部署约定） |
| G3 | 非功能/非迁移对象（明确不迁） | SOURCE-01（MusicFreePlugins 第三方插件清单、`.agent-teams` 历史协作归档、gp 旧单体入口 `app/gp/main.py`、定时器演示插件） |

## 2. 横向对比矩阵

单参考，无横向对比。

**与工作台现状的适配性核查（设计输入备查，不构成横向对比）**

| 维度 | SOURCE-01（fnOS fastapi） | 工作台（AIWorkbench） | 对齐结论 |
|---|---|---|---|
| 运行时 | Python 3.11 + FastAPI + uvicorn/gunicorn + venv | Node.js ≥20 纯 ESM，零第三方依赖 | 迁移须 Node 原生重写，不引第三方包 |
| 插件契约 | FastAPI `APIRouter` + `include_router(prefix=...)` + 前端目录/StaticFiles | `plugins/<name>/index.mjs` 默认导出 `{name, description, version, deps, setup(ctx), teardown}`，`plugins-ui/<page>/index.js` + `manifest.json` | 模块迁为后端插件，页面迁为页面插件；HTTP 路由沿用 `server.mjs` 集中分发调用插件方法 |
| 调度 | 各自 `setInterval`/APScheduler/`watchdog` 进程 | `lib/scheduler.mjs` 唯一 tick 源，`ctx.scheduler.register({id,every,tier,run})` | 不得新增独立调度进程或 `setInterval`；watchdogs/timer 的周期语义改注册 scheduler job |
| 配置/密钥 | `config/*.ini` 分级 + `.env`（含明文的 API Key/Token，不摘录） | `config.json`（`updateConfig` 锁+备份+原子写）+ `.env` + `plugins.<name>` + `configSchema` | 配置映射到 `config.json`/`.env`；凭据只进 `.env`，不写日志与痕迹 |
| 持久化 | JSON 文件（port_datas.json）+ SQLite（vault.db、gp 两份 .db） | `data/` 版本化业务数据，`lib/store.mjs` 原子写 + 备份 | 数据落 `data/`；SQLite 兼容问题在 design 定（Node 内置 `node:sqlite` 可用性或迁移格式） |
| 静态/页面 | 原生 HTML/JS/CSS + 预构建 React 静态资源 | `public/` 原生无构建 ESM + `plugins-ui/` 页面插件，视觉沿用 `public/styles.css` | 页面重写为页面插件，不引入构建链 |
| 通知/AI | gp 自带 SMTP/企微 webhook、OpenAI/DeepSeek/custom 直连 | 已有 `notify` 插件（企微/飞书/邮件）、`lib/ai.mjs` 复用 DSH headless | 通知复用 `notify`；AI 复用现有机制，不各插件自建渠道/密钥 |
| 鉴权 | `auth_gate` 仅保护 HTML 页面，JSON API 匿名 | 待设计期核对 `server.mjs` 访问控制；`.env` 存密钥 | 不默认叠加第二套登录；先核对现状再定 |

## 3. 共性（≈行业惯例）

单参考，无跨参考共性可归纳。可识别的通用惯例（属于入场券，不足以构成差异化）：模块前缀隔离、统一错误结构、密钥环境变量化、冒烟测试脚本。

## 4. 关键差异（≈差异化机会）

单参考，无横向差异。参考中值得单独吸收的差异化做法集中在 ESSENCE-001（端口冲突校验+健康检查）、ESSENCE-003（信封加密与 AAD 绑定）、ESSENCE-004（只读 MCP 代理不解密）、ESSENCE-005（JSON 单一源的多工具转换流水线）。

## 5. 各参考优劣小结（一句话/参考）

- SOURCE-01：一个功能完整但高度依赖 Python 生态、硬编码容器路径与散落凭据的 FastAPI 单体工作台；业务功能域清晰可迁，工程做法择优吸收、框架与演示性代码明确不迁。
