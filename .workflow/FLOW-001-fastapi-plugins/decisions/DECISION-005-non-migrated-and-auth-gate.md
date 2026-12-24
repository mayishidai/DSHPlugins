---
id: DECISION-005
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 项目负责人 / 主控
created: 2026-12-18
updated: 2026-12-18
---

# DECISION-005：不迁移项与替代路径 + `auth_gate` 不新增第二套登录

## 背景

STUDY-001 已把 5 项列为 rejected（ESSENCE-011~015），另有 `mcp/mcp.py` 启动器、独立 MCP 进程、`pm_mcp_main.py` 副本、`.agent-teams` 归档、gp 旧库等未走 ESSENCE 的候选。用户澄清是「全量分析并接入」，同时要求「以当前项目规范与架构要求」为准，因此「不迁什么、凭什么不迁、替代路径在哪」必须显式成文并闭环，避免复盘时当成漏迁。

`auth_gate`（ESSENCE-007）是唯一需要额外裁定的候选：它是「页面登录门禁（HMAC 签名 session cookie + 页面/API 分流）」。工作台现状（读码核实）：
- `server.mjs` 全部路由无 cookie/session/401 鉴权分支（全文检索 `cookie|Authorization|Bearer|401` 只命中 DSH 探活与 AI 开关 403）；
- `docs/06-ops.md:97`：`WORKBENCH_TOKEN | 预留：接口鉴权（尚未启用）`；
- `server.mjs:65` `HOST` 默认 `127.0.0.1`，但 `package.json` 的 `npm start` 与 `docs/06-ops.md:7` 用 `--host 0.0.0.0`；
- 框架没有中间件层：路由都是 `handleRequest` 里的顺序 `if`（`server.mjs:3863-6668`），插件无法「拦截所有请求」，要做门禁必须改 `server.mjs` 入口（框架级改动）。

需要决定：`auth_gate` 纳不纳、怎么纳；其余不迁项与替代路径；新插件的 `configSchema`/`.env` 与现状怎么对齐。

## 候选方案

### auth_gate

| 方案 | 优点 | 缺点/代价 |
|---|---|---|
| A 作为业务插件 `plugins/auth-gate` 加登录页 + cookie 中间件 | 原样迁过来 | 插件机制无法拦截全部请求（`server.mjs` 顺序 `if`），要么改 `server.mjs` 成中间件（框架级），要么只能保护自己前缀（失去「门禁」意义）；会拦到既有 `/api/*`、`/ui/*`、`/xiaozhi` 反代与 `scripts/check.mjs` 全部 17 组断言；属全局安全/权限改动，不应塞进单个业务模块 |
| B 本 FLOW 不新增门禁；敏感能力自带鉴权；写明触发条件，将来以框架能力另开 FLOW 做（复用 ESSENCE-007 的签名 cookie 语义） | 不破坏既有 115+ 断言与所有调用方；`password-manager`/`password-mcp` 的真实风险（明文密码）已单独封住；改动面最小 | 工作台其余新接口（端口规则、歌单、net-tunnel 触发、gp）在局域网内仍匿名可达（与既有全部 `/api/*` 现状一致）；需要文档提醒 |
| C 本 FLOW 把 `server.mjs` 改造成全局鉴权（默认关、`WORKBENCH_TOKEN` 启用时开启） | 一次解决长期问题 | 框架级安全改造 + 对既有所有接口/前端 fetch/check.mjs/微信回调/DSH 集成全量回归，工程量与风险都远超本 FLOW；用户未要求；应走独立 FLOW + 框架级 DECISION |

### 其他不迁项

| 项 | 结论 | 替代路径 / 消费入口 |
|---|---|---|
| ESSENCE-011 `timer/`（独立 APScheduler 进程 + 4 个 `time.sleep` 演示插件） | 不迁 | `lib/scheduler.mjs`（唯一 tick 源）；状态看 `GET /api/health.scheduler`；演示插件无真实业务，不提供 |
| ESSENCE-012 `workbench.py` 自包含首页 | 不迁 | `plugins-ui/` 页面插件 + 系统 hub 导航 + 既有 `plugins-ui/integrations`（读插件 `ui` 元数据出卡片） |
| ESSENCE-013 `tools/ConfigUtil.py` + `config/*.ini` + `LogUtil` | 不迁（且不摘录 ini 任何值） | `config.json`（`updateConfig` 锁 + 备份 + 历史）+ `plugins.<name>` 配置键 + 根 `.env`（`lib/envfile.mjs`）+ `lib/log.mjs` |
| ESSENCE-014 `MusicFreePlugins/` + QQ 插件 JS | 不迁 | 无（第三方播放器插件，不是本服务功能）；歌单由 `music-playlist` 生成给 XiaoMusic |
| ESSENCE-015 `app/gp/main.py` 旧单体入口（`/api/*`、`stock_trading.db`、硬编码 `SECRET_KEY`） | 不迁 | 只迁模块化 `app/gp/app` 的语义，收敛为 `gp-ledger` + `gp-strategy`（DECISION-004） |
| `mcp/mcp.py` 启动器、`password-manager-mcp` 独立 FastAPI 进程（64002）、`pm_mcp_main.py` 副本 | 不迁 | `password-mcp` 插件 + `/api/password-mcp/*`（DECISION-003） |
| `stock-scanner-mcp` 独立服务（64001）、`xueqiu_mcp` 独立进程与约 45 个 pysnowball 工具 | 不迁 | `stock-analysis` 插件（指标/评分/AI，数据走既有 `market-kline`/`market-quote`/`news`）；雪球仍然只有 `lib/sources.mjs` 的 `xueqiuGet/xueqiuStatus` 与 `GET /api/market/xueqiu/probe`（`.env XQ_TOKEN`） |
| `.agent-teams/`、`design/session-*`、`logs/`、`app/fastapi_test.py`、`app/smoke_test.py`、`app/smoke_backend.py` | 不迁 | 历史归档/日志/原项目自测；本 FLOW 的测试进 `scripts/check.mjs` |
| `docker-compose.yml`、`app/prestart.sh`、`app/main.py` 挂载与 CORS | 不迁 | 工作台单进程 `node server.mjs`（3090），路由在 `server.mjs` |
| gp 旧库 `stock_simulator.db`、`stock_trading.db` | 不迁（不解析） | 新账本从 `initialBalance` 起账（DECISION-004） |

## 决定

1. **`auth_gate`：采用方案 B —— 本 FLOW 不新增第二套登录/门禁，不做全局鉴权改造。**
   - 理由：现状无访问控制（`server.mjs` 无鉴权分支、`WORKBENCH_TOKEN` 未启用），但工作台所有既有 `/api/*` 都在同一暴露面下运行；把门禁塞进业务插件既拦不住别人（框架无中间件）又会破坏既有前端/微信/DSH/自检；要做就应作为框架能力用独立 FLOW 做（方案 C），范围与回归成本不属于本次迁移。
   - **替代控制**（本 FLOW 内已落地）：
     - `password-manager`：所有条目/分组端点要求解锁会话 bearer；`POST auth/setup` 需 `.env` 已有 `PASSWORD_MANAGER_MASTER_PASSWORD` 且匹配（防局域网匿名初始化）；主密码只进 `.env`；列表不返明文、reveal 显式；重启即锁。
     - `password-mcp`：独立 bearer `PASSWORD_MANAGER_MCP_TOKEN`（未设即 503）、`get_token` 可整体关闭（`getTokenEnabled`）+ 限流（默认 30 次/分）。
     - `port-manager` / `net-tunnel`：`other_sections` 与 token 不回显、不落日志；`net-tunnel` 只读凭据来自 `.env`；变更轮询默认关闭（`enabledWatch:false`）；写操作仅显式 `POST`。
     - `gp-*`/`stock-analysis`/`music-playlist`：无密钥输出；`music-playlist` 下载做路径白名单与 `realpath` 校验。
     - 文档（`docs/10-fnos-plugins.md` + `README.md`）明示：工作台当前**无全局鉴权**，只应在可信内网使用；不要把 3090 暴露到公网。
   - **后续触发条件（何时必须做全局鉴权）**：出现任一情形 → 必须另开 FLOW 做框架级鉴权（不在本 FLOW 顺手做）：(a) 工作台以 `--host 0.0.0.0` 暴露到不可信网络（公网、共享 Wi-Fi、端口转发到外网）；(b) 新增面向多用户的账号/权限需求；(c) 需要把 `PASSWORD_MANAGER_*`/`NET_TUNNEL_*` 之外的更多写接口开放给第三方。届时参考 ESSENCE-007 的语义（签名 cookie、页面/API 分流、`/api/health` 等白名单豁免、未授权统一 JSON），以 `server.mjs` 入口统一实现并登记框架级 DECISION，同时为 `scripts/check.mjs` 提供豁免配置。
   - **契约残余**：`GET /api/health` 在新鉴权体系下仍须公开（既有 `scripts/check.mjs:219-222` 与探活依赖）；`WORKBENCH_TOKEN` 仍保持「预留未启用」，本 FLOW 不实现它。
2. **其余不迁项按上表闭环**，状态与 ESSENCE.md 索引一致（ESSENCE-011~015 保持 `rejected`；本 FLOW 不修改 ESSENCE.md，收口由主控更新状态/落地指针）。
3. **`configSchema` / `.env` 对齐**：
   - 所有新插件配置键只写 `config.json plugins.<name>.<key>`，通过 `configSchema` 声明（类型只允许 `number/text/textarea/boolean/channels`；数组/对象用 `textarea` 存 JSON 文本并在插件内校验：`net-tunnel.luckiesJson`、`net-tunnel.onePanelJson`）；保存只经 `POST /api/plugins/config`（类型/范围校验，非法 400，不落脏数据）；插件不直接写 `config.json`。
   - 默认值全部写在 `configSchema.default`，但装载器只把它用于插件页 `catalog().values` 展示（`lib/plugins.mjs:206-214`），不注入 `ctx.config`/`ctx.getConfig()`；每个插件读取自身配置时必须经 `lib/plugin-config.mjs` 的 `pluginConfig(ctx, name, schema)` 显式合并默认值（缺省/非法回退 default、越界按 §5 钳制，见 `01-design.md` §3.2 第 10 条）；`config.json` 文件不改；危险开关默认关（`net-tunnel.enabledWatch=false`、`gp-strategy.autoRun=false`）。
   - 密钥只写键名、只进根 `.env`（由 `lib/envfile.mjs` 读），值由项目负责人填，不写进 `config.json`/设计/痕迹/日志。`.env` 键名清单：

| `.env` 键名 | 用途 | 归属插件 | 未设置时行为 |
|---|---|---|---|
| `PASSWORD_MANAGER_MASTER_PASSWORD` | 密码库主密码（setup 门禁；须与 fnOS 原值一致才能解锁既有 `vault.db`） | `password-manager` | `POST auth/setup` 403 `SETUP_LOCKED`；`unlock` 仍可用请求体密码 |
| `PASSWORD_MANAGER_MCP_TOKEN` | 只读 MCP 接口 bearer | `password-mcp` | `list_groups/list_items/get_token` 503 `MCP_TOKEN_UNSET`；`health` 返回 `tokenConfigured:false` |
| `NET_TUNNEL_LUCKY_<ID>_TOKEN` | Lucky 实例 `openToken`（`<ID>` = 配置里实例 `id` 大写、非 `[A-Z0-9]` 转 `_`） | `net-tunnel` | `lucky` 步 `MISSING_CREDENTIAL` |
| `NET_TUNNEL_ONEPANEL_API_KEY` | 1Panel API Key（签名 `md5("1panel"+key+ts)`） | `net-tunnel` | `onePanel` 步 `MISSING_CREDENTIAL` |

   - 不变：`XQ_TOKEN`（既有雪球）、`S805_SSH_PASSWORD`；`PORT`/`HOST`/`WORKBENCH_*` 既有环境变量语义。
   - 敏感数据文件（非 `.env`）：`data/password-manager/vault.db*`、`data/port-manager/port_datas.json`（`other_sections.auth.token`）、`data/net-tunnel/`（生成 TOML 含 token）加入 `.gitignore`，只保留 `data/port-manager/port_datas.example.json` 模板（空结构、无凭据）。

> **[补充 2026-12-19]** 用户答复（见 `01-design.md` §13.1）：① 目标机支持 `node:sqlite`、可连接真实 `vault.db`，`password-manager` 按 DECISION-003 主方案落地（`available:false` 仅防御性保留）；② 上述 4 类 `.env` 键的值改用旧 fastapi 对应旧值（`PASSWORD_MANAGER_MASTER_PASSWORD` ← 旧同名键、`PASSWORD_MANAGER_MCP_TOKEN` ← 旧 `MCP_BACKEND_TOKEN`、`NET_TUNNEL_LUCKY_<ID>_TOKEN` ← 旧 `OpenToken`、`NET_TUNNEL_ONEPANEL_API_KEY` ← 旧 `AliOnePanel.ApiKey`），由主控/实现方迁入根 `.env`（`NET_TUNNEL_*` 不晚于 P1 开工、其余 P2 开工前），不再等待项目负责人手填；本项目为私有仓库、根 `.env` 随仓库版本管理，允许写入与提交；**「值只进根 `.env`、不写进 `.workflow/` 痕迹/README/docs/日志/对话，文档只写键名」的边界不变**（AC-49 仍断言文档/痕迹不含真实值）；③ 旧 ini 的非密钥运行参数由主控在 P1 开工前转录进 `config.json plugins['net-tunnel']`（配置值只写 `config.json`，不写进痕迹与公开 docs；`config.json` 因此新增该组非密钥参数，不再是「完全不改」）；④ 本补充不改变 auth_gate 不新增的结论与触发条件。

## 理由

1. 「能走流程就不绕」与「不动框架」：`auth_gate` 本质是中间件，工作台当前没有中间件层；硬塞进插件会导致「保护不了别人、却拖垮既有 17 组自检与微信/DSH 集成」的双输。把它升级为框架能力时应独立评审、独立回归，而不是这次迁移的附带品。
2. 真实风险集中在密码库，而密码库自带 bearer + 主密码门禁已经封住「匿名读取明文」路径；其余模块无密钥输出或只出内网可见的状态数据，与既有暴露面同级。方案 B 用最小改动封住最高风险，符合「先做正确的事、再做大的事」。
3. 明确触发条件避免「不迁 = 遗忘」：将来一旦把 3090 暴露到不可信网络，条件自动触发独立 FLOW；届时有 ESSENCE-007 的语义可借、有 `01-design.md` 的边界说明可对照。
4. 不迁项逐条给替代路径（G1 检查项「非目标每条注明替代路径与消费入口」），并保持与 `.workflow/ESSENCE.md` 的 rejected 条目一致，防止复盘重复讨论（外部参考纪律第 8 条「不吸收也留痕」）。

## 影响面

- 不新增 `auth_gate` 插件、不加登录页、不改 `server.mjs` 的请求入口逻辑（只在末尾追加新路由段）。
- 对默认配置/现有 API/测试的影响：**无**（`config.json` 不改，既有路由与断言零改动；`scripts/check.mjs` 只追加）。
- 新增 `.env` 键仅 4 类（只写键名，值由负责人填，见 `01-design.md` §13 未决-2/3）；`.gitignore` 追加敏感/生成物忽略；`docs/10-fnos-plugins.md` 与 `README.md` 写明工作台无全局鉴权的边界与触发条件。
- 下游任务卡：`01-design.md` §1 非目标 3~16、§3.11、§7、AC-4、AC-32、AC-49、AC-55；拆单时「文档/README/gitignore」各成独立卡。

## 关联

- 来源：`00-intake.md` 澄清问答；`STUDY-001-fnos-fastapi/01-analysis/SOURCE-01-fnos-fastapi.md` §2.2#16、§4（鉴权覆盖有限、硬编码凭据、双入口）；`.workflow/ESSENCE.md` ESSENCE-007、ESSENCE-011~015；`docs/06-ops.md:97`；`server.mjs:65,3863-6668`；`scripts/check.mjs:219-222`。
- 相关决策：DECISION-001（插件映射与不迁项落地）、DECISION-003（密码库自带鉴权）、DECISION-004（gp 单用户）。
