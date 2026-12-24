---
id: 05-delivery
flow: FLOW-001-fastapi-plugins
status: draft
owner: 主控
created: 2026-12-21
updated: 2026-12-21
---

# 交付说明：fnOS fastapi 模块迁移为工作台 Node 原生插件

> 面向联调 / 测试 / 运维的交接说明；与 `delivery-ledger.json` 保持一致。详细接口/配置/迁移步骤见 `docs/10-fnos-plugins.md`。

## 1. 对外接口与行为变更

| 项 | 位置 / 名称 | 变更内容 | 调用方需知 |
|---|---|---|---|
| API | 9 个新插件共 62 条路由 | `/api/port-manager/*`(10)、`/api/port-panel/ports`(1)、`/api/music-playlist/*`(3)、`/api/net-tunnel/*`(4)、`/api/password-manager/*`(17)、`/api/password-mcp/*`(4)、`/api/stock-analysis/*`(5)、`/api/gp/*`(7)、`/api/gp/strategies*`(11) | 统一 `{ok:true,...}`/`{ok:false,error:{code,message}}`；插件缺位 503 `PLUGIN_UNAVAILABLE`（异常：port-manager 未知子路径 404 无 code，见 QA） |
| 页面插件 | `plugins-ui/{port-manager,port-panel,music-playlist,password-manager,gp}/` | 5 个页面（gp 三切页账户/策略/分析；gp 独立侧栏入口 `#/gp` 带 `hint`；其余 4 页进系统 hub 切页） | 原生无构建前端；`plugins-ui/manifest.json` 16 项；`public/app.js` 4 切页 + 4 `LEGACY_ROUTES` |
| 配置 | `config.json` `plugins.<name>` | 新增 9 插件的配置键（缺省走 configSchema.default，由 `lib/plugin-config.mjs` 显式合并）；`plugins['net-tunnel']` 已转录非密钥参数 | 插件运行期不写 config；修改经插件页 `/api/plugins/config` 并重启生效 |
| 调度 | `netTunnel.watch` / `passwordManager.sessionSweep` / `gpLedger.snapshot` / `gpStrategy.autoRun` | 全部注册到 `ctx.scheduler`（唯一 tick 源） | 危险任务默认关闭（`enabledWatch`/`autoRun=false`） |
| 框架助手 | `lib/plugin-config.mjs`、`lib/envfile.mjs` | 新增配置合并/根 `.env` 读写助手 | 不新增依赖；`lib/*.mjs` 自动导入断言覆盖 |

## 2. 数据结构、配置与迁移

| 项 | 类型 | 变更 | 兼容 / 迁移说明 |
|---|---|---|---|
| `data/port-manager/port_datas.json` | 业务数据（gitignored） | 已从旧 fastapi 拷贝（78 条规则） | 格式兼容；`other_sections` 只读保留不回显；模板 `port_datas.example.json` |
| `data/password-manager/vault.db*` | 业务数据（gitignored） | 已拷贝三件套 | 加密格式逐字节兼容（scrypt/AES-256-GCM/AAD/信封 `v1:`）；真实库解锁见 TASK-016 证据 |
| `data/net-tunnel/*` | 运行时生成（gitignored） | `state.json`、`frpc.toml`、`rathole.toml` | 默认关闭 watch；生成物含 token 已忽略 |
| `data/gp/{ledger,strategies}.json` | 业务数据（版本化，不忽略） | 首次运行自动创建 | 无密钥；备份走 `.tmp/backups/data/` |
| 根 `.env` | 密钥（私有仓库跟踪） | 新增 4 类键（键名见 docs/10，实际值不记录） | 密钥值不得进入日志/痕迹/公开文档；`lib/envfile.mjs` 读写 |
| `config.json plugins['net-tunnel']` | 配置 | 写入 `luckiesJson`/`onePanelJson`/`dockerContainers` 转录参数 | 实际值不进入痕迹/文档；以 fnOS 原值为准，建议用户复核 |

## 3. Mock / 占位 / 临时测试数据

| 类型 | 位置 / 标识 | 现状 | 替换 / 清理条件 | 责任人 |
|---|---|---|---|---|
| mock | `scripts/check.mjs` FLOW-001 沙箱断言内（测试桩、本地 mock HTTP） | 仅测试期使用，生产插件无 mock | 无需替换；随测试代码维护 | 开发 |
| placeholder | 无 | — | — | — |
| temp_test_data | 无 | 沙箱临时目录均已清理 | — | — |

## 4. 联调与验收要点

- 关键场景：4 个页面（端口转发/端口占用/歌单/密码库）进系统 hub；gp 三切页（`#/gp`）；插件开关/依赖校验；密码库解锁/锁定/reveal；gp 模拟下单/策略执行/分析（AI 走 DSH）。
- 已执行检查：`node scripts/check.mjs --offline` 本机 **216/241**（`[FLOW-001 P0~P4]` 94/94 PASS；25 项为改动前既有 UNC/Windows 环境失败，零新增失败）；`node --check` 全部新 JS 通过；测试细节见各任务卡与 `05-qa/QA-001.md`。
- 未覆盖 / 需人工确认：浏览器实机走查与布局测量（AC-47/48）、联网行情/AI 成功路径（AC-37/AI）、迁移手册空环境走查（AC-52）、真实库明文比对（AC-31）、Linux `/proc`/符号链接/TCP 超时分支（AC-10/12/18）、目标机完整 `npm run check:offline` 退出码 0。

## 5. 待人工确认清单

- [ ] G5 发布验收（人工门禁）：确认 AC-47/48 浏览器走查、AC-37 联网 AI/行情、AC-52 迁移手册走查、AC-31 真实库比对结果；负责人：项目负责人 / QA
- [ ] 目标机（Linux/本地盘）复跑 `npm run check:offline` 期望退出码 0（本机 UNC 既有 25 项环境失败）；负责人：主控 / QA
- [ ] `config.json plugins['net-tunnel']` 转录参数与 `.env` 新键旧值已按用户授权写入，建议用户复核实际值（不在痕迹记录）；负责人：项目负责人
- [ ] 复核 `port-manager` 未知子路径 404 是否补 `error.code:'NOT_FOUND'`（低优先级一致性项）；负责人：主控
