---
id: DECISION-001
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 项目负责人 / 主控
created: 2026-12-18
updated: 2026-12-18
---

# DECISION-001：插件化总体方案与模块→插件映射

## 背景

用户要求把 fnOS `/vol2/1000/Docker/fastapi`（本地映射 `V:\fastapi`）下全部功能模块按当前项目规范「以插件形式接入」，并明确每个待接入功能的「能力范围 / 接口边界 / 依赖关系 / 插件注册方式」，且澄清结论为：**全量分析并接入、迁移为 Node.js 原生插件（不依赖原 FastAPI 服务）**。工作台现状：Node ≥20 纯 ESM 零第三方依赖；插件装载器 `lib/plugins.mjs`（`plugins/<dir>/index.mjs` 默认导出 `name/description/version/deps/configSchema/setup/ready/teardown`）；HTTP 路由集中在 `server.mjs` 按 `pluginHost.get(name)` 分发；页面插件 `plugins-ui/<page>/index.js` + `manifest.json`；调度唯一源 `lib/scheduler.mjs`；存储 `lib/store.mjs`；配置 `config.json` + `updateConfig` + `.env`。STUDY-001-fnos-fastapi 盘点出 14 个功能/工具模块 + 5 项明确不迁项（ESSENCE-001~010 可借、011~015 已 rejected）。

需要现在决定：拆成几个插件、叫什么、依赖怎么连、路由与页面怎么注册、数据与配置落哪里、与既有插件/框架能力的边界在哪。

## 候选方案

| 方案 | 优点 | 缺点/代价 |
|---|---|---|
| A 单个大插件 `fnos-fastapi` 平移全部模块 | 文件少，一次装载 | 失败面集中（一个模块抛错整包不可用）；无法按模块启停；`port-manager`/`password-manager` 与 `net-tunnel` 耦合；没有独立 `deps` 语义；页面与后端职责混在一起；`checkToggle` 依赖联动无用武之地 |
| B 按模块拆 9 个后端插件 + 5 个页面插件，注册走现有装载器与 `server.mjs` 集中分发 | 按模块启停与独立降级；依赖关系显式（`deps`）；每个模块可单独拆卡与验收；复用既有 `notify`/`market-*`/`lib/ai.mjs`/`lib/sources.mjs`；页面与逻辑分卡（LESSON-003） | 文件数多（9+5 目录）、`server.mjs` 路由段变大（新增 61 条）、文档与 check 断言要多写 |
| C 保留原 FastAPI 进程，工作台只做反向代理/入口 | 迁移量最小 | 用户已明确「迁移为 Node.js 原生插件（不依赖原 FastAPI 服务）」；引入 Python 进程与第三方依赖，违反零依赖与单端口约束 |

## 决定

采用 **方案 B**。映射如下（阶段顺序：P0 基础 → P1 → P2 → P3 → **P4 最后阶段 gp**）：

| 原模块（SOURCE-01） | 落地插件 | 页面 | `deps` | 说明 |
|---|---|---|---|---|
| `app/port_manager/`（ESSENCE-001） | `port-manager` | `plugins-ui/port-manager/` | `[]` | 规则 CRUD、冲突校验、健康检查；数据 `data/port-manager/port_datas.json` |
| `app/port_panel/`（ESSENCE-002） | `port-panel` | `plugins-ui/port-panel/` | `[]` | `/proc` 纯 Node 解析、`/host/proc` 合并；只读 |
| `app/musics/` + `/download`（ESSENCE-006） | `music-playlist` | `plugins-ui/music-playlist/` | `[]` | 歌单生成 + 受控下载；路径与基址配置化 |
| `app/automatic/*` + `watchdogs/`（ESSENCE-005、010） | `net-tunnel` | 无 | `[]`（运行时读 `port-manager` 的数据文件，非强依赖） | 5 步转换链 + `ctx.scheduler` 文件变更轮询（默认关） |
| `app/password_manager/`（ESSENCE-003） | `password-manager` | `plugins-ui/password-manager/` | `[]` | 兼容 `vault.db`（DECISION-003） |
| `mcp/password-manager-mcp/`（ESSENCE-004） | `password-mcp` | 无 | `['password-manager']` | 只读 MCP 能力以插件方法 + `/api/password-mcp/*` 暴露，不另起进程 |
| `mcp/stock-scanner-mcp/` + `xueqiu_mcp/`（ESSENCE-009，有限范围） | `stock-analysis` | 无 | `['market-kline','market-quote']` | 技术指标 + 确定性评分 + DSH AI；雪球复用既有 `xueqiuGet`，45 工具不迁 |
| `app/gp/` 交易/持仓/绩效（ESSENCE-008） | `gp-ledger` | `plugins-ui/gp/`（共用） | `['market-quote']` | **P4 最后阶段**；行情/通知/AI 全部用基板（DECISION-004） |
| `app/gp/` 规则/流程图/AI 分析（ESSENCE-008） | `gp-strategy` | `plugins-ui/gp/`（共用） | `['market-quote']` | **P4 最后阶段**；8 类节点去掉 random 模拟；AI 走 `stock-analysis`/DSH |
| `app/auth_gate.py`（ESSENCE-007） | 不新增插件 | 无 | — | 理由见 DECISION-005 |
| `timer/`、`workbench.py`、`tools/ConfigUtil`+ini、`MusicFreePlugins`、`gp` 旧单体入口（ESSENCE-011~015） | 不迁 | 无 | — | 替代路径见 DECISION-005 |
| `app/main.py` 的挂载与 CORS、`prestart.sh`、`docker-compose.yml` | 不迁 | — | — | 由 `server.mjs` 统一路由与既有启动方式替代 |

**注册方式统一约定**：
- 后端：`plugins/<kebab-case>/index.mjs`，默认导出 `{name, description, version:'1.0.0', deps, configSchema, setup(ctx), ready(ctx)?, teardown()}`；`setup` 不因外部依赖缺失抛错（返回 `available:false, reason` 形态）；`deps` 只写强依赖；跨插件调用放 `ready` 或 `ctx.plugins.get(name)` 判空降级。
- HTTP：`server.mjs` 在 `handleRequest` 的 `/api/*` 404 兜底（`server.mjs:6664-6666`）之前追加 61 条路由（分 9 个前缀），每条先 `pluginHost.get(name)`，缺失返回 503 `{ok:false,error:{code:'PLUGIN_UNAVAILABLE',message}}`；响应信封 `{ok:true,...}` / `{ok:false,error:{code,message}}`。
- 页面：`plugins-ui/<page>/index.js` + `plugins-ui/manifest.json` 追加 5 行；`public/app.js` 的 `HUBS.system.tabs` 追加 4 个切页（端口转发 / 端口占用 / 歌单 / 密码库）、`LEGACY_ROUTES` 追加 4 条；`gp` 走兜底导航作为独立入口（`order:20`）。
- 配置：全部走 `config.json plugins.<name>` 的 `configSchema`；**不修改 `config.json` 文件本身**；`configSchema.default` 只用于插件页 `catalog().values` 展示（`lib/plugins.mjs:206-214`），**不会**注入 `ctx.config`/`ctx.getConfig()`，因此每个插件读取自身配置时必须经共享助手 `lib/plugin-config.mjs` 的 `pluginConfig(ctx, name, schema)` 显式合并默认值（缺省/非法回退 default、越界按 `01-design.md` §5 钳制，见 §3.2 第 10 条）；保存只经 `POST /api/plugins/config`。
- 数据：JSON 落 `data/<模块>/` 并经 `lib/store.mjs` 原子写 + `.tmp/backups/data` 备份；SQLite 仅 `password-manager`（`node:sqlite`，DECISION-003 豁免）；敏感数据文件加入 `.gitignore`。
- 密钥：只进根 `.env`（只写键名，值由负责人填），新增 `lib/envfile.mjs` 统一读取。

> **[补充 2026-12-19]** 用户答复（见 `01-design.md` §13.1）：新增 `.env` 键的值改用旧 fastapi 对应旧值，由主控/实现方迁入根 `.env`（`NET_TUNNEL_*` 不晚于 P1 开工、其余 P2 开工前），不再等待项目负责人手填；本项目为私有仓库、根 `.env` 随仓库版本管理，允许写入与提交。**边界不变**：值只进根 `.env`，不写进 `.workflow/` 痕迹、README/docs、日志、对话（键名可写）；`config/*.ini` 的非密钥运行参数由主控在 P1 开工前转录进 `config.json plugins['net-tunnel']`（`luckiesJson`/`onePanelJson`/`dockerContainers`/`dockerSocket`/`portFile`/`frpFile`/`ratholeFile` 等，以 fnOS 原值为准，写入后由用户确认），配置值只写 `config.json`，不写进 `.workflow/` 痕迹与公开 docs。

## 理由

1. 用户要求「模块级能力范围/接口边界/依赖/注册方式」四要素明确；拆插件后每模块的边界与 `deps` 是机器可校验的（`GET /api/plugins` 直接可见），比文档约定更硬。
2. 工作台已有依赖拓扑、`checkToggle` 拦截、失败隔离、`configSchema` 表单、页面插件加载器——按模块拆是最贴合现有架构的做法，几乎不改框架（只加 `lib/envfile.mjs` 与路由）。
3. `port-manager`/`password-manager`/`gp-*` 的风险等级与依赖环境完全不同（前者零外部依赖，后两者依赖 `node:sqlite`/行情源/DSH），单包会把「可选降级」变成「整体不可用」，与 `docs/08-lifecycle.md`「任何一块缺失只允许少功能」冲突。
4. 9 插件 + 5 页面的文件量可拆 25–35 张卡并行，gp 排最后可按主控安排顺延；单包不可分批。
5. 用户明确不依赖原 FastAPI、零第三方依赖，方案 C 直接排除；方案 A 无法满足「依赖关系与注册方式可验收」。

## 影响面

- 新增：9 个 `plugins/<name>/` 目录、5 个 `plugins-ui/<page>/` 目录、`lib/envfile.mjs`、`lib/plugin-config.mjs`（配置默认值显式合并助手）、`docs/10-fnos-plugins.md`、`data/port-manager/port_datas.example.json`。
- 修改（只增不改）：`server.mjs`（61 条路由段）、`plugins-ui/manifest.json`（5 行）、`public/app.js`（`HUBS.system.tabs` 4 项 + `LEGACY_ROUTES` 4 行）、`scripts/check.mjs`（新增 FLOW-001 组）、`.gitignore`（敏感/生成物忽略）、`docs/01-plugin-api.md`、`docs/06-ops.md`、`README.md`。
- 不变：`config.json`、既有 18 个插件、`lib/plugins.mjs`、`lib/scheduler.mjs`、`lib/store.mjs`、`package.json`（无新依赖）、监听端口（仍 3090）。
- 下游：拆单（02-task-board）需按 §3.1 阶段顺序排卡，gp 全部排 P4；美术按 `01-design.md` §9 UI 需求点表出 `03-art-design.md`。

## 关联

- 来源：`00-intake.md` 澄清问答 #1 #2；`STUDY-001-fnos-fastapi/01-analysis/SOURCE-01-fnos-fastapi.md` §2.2、§5；`.workflow/ESSENCE.md` ESSENCE-001~015；`01-design.md` §1、§3.1、§3.12、§7。
- 相关决策：DECISION-002（net-tunnel 实现）、DECISION-003（password-manager 存储与暴露）、DECISION-004（gp 基板复用）、DECISION-005（不迁项与 auth_gate）。
