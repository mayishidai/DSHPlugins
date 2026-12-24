---
id: 01-design
flow: FLOW-001-fastapi-plugins
status: reviewed
owner: 策划
created: 2026-12-18
updated: 2026-12-19
---

# 设计文档：fnOS fastapi 模块迁移为工作台 Node 原生插件（FLOW-001-fastapi-plugins）

## 1. 概述

- **一句话**：把 fnOS `/vol2/1000/Docker/fastapi`（本地映射 `V:\fastapi`）里除明确不迁项以外的全部功能模块，按工作台插件规范以 Node.js 原生 ESM 插件（`plugins/<name>/index.mjs` + `plugins-ui/<page>/index.js`）重写并接入 `server.mjs` 统一路由，不再依赖原 FastAPI 服务、不新增第三方依赖与监听端口；**gp（股票模拟器）排在最后阶段，以工作台现有投资/通知/AI 插件与 `lib/` 能力为基板复用**。
- **目标**：
  1. 9 个后端插件 + 5 个页面插件落地并装载成功（`GET /api/plugins` 无 `failed`）：`port-manager`、`port-panel`、`music-playlist`、`net-tunnel`、`password-manager`、`password-mcp`、`stock-analysis`、`gp-ledger`、`gp-strategy`；
  2. 每个模块给出「能力范围 / 接口边界 / 依赖关系 / 插件注册方式」四要素（见 §3 各节）；
  3. 兼容既有数据：`port_datas.json` 结构、`vault.db` 加密格式逐字节兼容、歌单 JSON 结构；
  4. 既有功能不回归：`npm run check:offline` 通过、`/api/health` 正常、现有 18 个插件与 `market.feed` 调度不变；
  5. 迁移完成后所有对应功能不依赖原 FastAPI 服务即可运行（停容器后可验证）。
- **非目标**（明确不做的事，括号内为替代路径与消费入口）：
  1. 不引入任何第三方 npm 包、Node 原生以外的运行时（替代：全部用 Node 内置 `node:fs`/`node:crypto`/`node:http`/`node:child_process`/`node:sqlite`，由 `npm run check:offline` 守住）；
  2. 不新起独立进程、不新增监听端口、不使用 `setInterval`/APScheduler/watchdog 守护进程（替代：`ctx.scheduler.register`，状态看 `GET /api/health` 的 `scheduler` 段）；
  3. 不迁 ESSENCE-011（`timer` APScheduler 框架与 4 个演示插件）（替代：`lib/scheduler.mjs`；演示插件均为 `time.sleep` 模拟无真实业务）；
  4. 不迁 ESSENCE-012（`workbench.py` 自包含首页）（替代：现有 `plugins-ui/` 页面插件与系统 → 集成/插件页导航）；
  5. 不迁 ESSENCE-013（`tools/ConfigUtil` + 分级 ini 配置层）（替代：`config.json` 的 `updateConfig`、`plugins.<name>` 配置键与根 `.env`，日志走 `lib/log.mjs`）；
  6. 不迁 ESSENCE-014（`MusicFreePlugins` 第三方插件清单与 QQ 插件脚本）（替代：无；歌单由 `music-playlist` 生成 JSON 给 XiaoMusic 播放器消费）；
  7. 不迁 ESSENCE-015（`app/gp/main.py` 旧单体入口、`stock_trading.db`、硬编码 `SECRET_KEY`）（替代：只迁模块化 `app/gp/app` 的能力语义，收敛为 `gp-ledger` + `gp-strategy`）；
  8. 不迁原 `config/*.ini` 与 `.env` 中的任何明文凭据、不在设计或痕迹中摘录（替代：只登记 `.env` 键名，值由项目负责人本机填写）；**［更正 2026-12-19］** 值的去向按 §13.1 未决 2：由主控/实现方按旧 fastapi 旧值迁入根 `.env`（私有仓库允许提交），**「只登记键名、不在设计与痕迹中摘录值」的边界不变**；
  9. 不迁 `mcp/mcp.py` 启动器、`password-manager-mcp` 独立 FastAPI 进程、`stock-scanner-mcp` 服务、`xueqiu_mcp` 独立进程（替代：能力分别由 `password-mcp` 插件路由与 `stock-analysis` 插件路由暴露，见 §3.7、§3.8）；
  10. 不迁 `xueqiu_mcp` 的约 45 个 pysnowball 工具（替代：既有 `lib/sources.mjs` 的 `xueqiuGet()`/`xueqiuStatus()` 与 `GET /api/market/xueqiu/probe`，需要新雪球端点时另开 FLOW 扩 `lib/sources.mjs`）；
  11. 不迁 gp 的用户注册/登录/JWT（`users` 表、`SECRET_KEY`、`app/api/auth.py`）（替代：工作台单用户模型；标的检索用 `GET /api/market/search`，鉴权边界见 DECISION-005）；
  12. 不迁 gp 的 `stocks` 表与 `data_provider.py`（Tushare/AKShare/BaoStock）（替代：`market-quote` 插件报价、`market-kline` 插件 K 线、`lib/sources.mjs` 既有降级链）；
  13. 不迁 gp 的 AI provider 直连（openai/deepseek/custom、`OPENAI_API_KEY` 等）与 `utils/notify.py`（SMTP/企微 webhook）（替代：`lib/ai.mjs` 的 DSH headless 与 `notify` 插件，配置在 `config.json dsh.ask` 与 `plugins.notify`）；
  14. 不照搬 `app/gp/app/services/rule.py` 随机抽样与 `services/ai.py` 随机评分、`services/flowchart.py` 硬编码 3 只模拟股票（替代：`gp-strategy` 用真实候选池 `config.market` 自选 + 报价/指标；AI 分析走 `lib/ai.mjs`（DSH headless），gp 页面「分析」切页经 `stock-analysis`）；
  15. 不迁 gp 旧库 `stock_simulator.db`/`stock_trading.db` 的历史数据（替代：新账本从 `initialBalance` 起账，明细见 DECISION-004）；
  16. 不新增第二套登录门禁 `auth_gate`（替代：敏感插件自带 bearer 鉴权；全局鉴权触发条件见 DECISION-005）；
  17. 本 FLOW 不做 AI 流式输出（原 `analyze_stock` NDJSON 流）（替代：`/api/stock-analysis/ai` 非流式 JSON；流式问答沿用既有 `/api/ask/stream`、`/api/advice/stream`）；
  18. 不改 `config.json` 的 `categories.fnos` 占位条目与 `server.mjs` 既有 `/api/projects/ports*` 行为（替代：`categories` 由主控另裁；项目端口归属继续用 `/api/projects/ports`，全量端口占用看新页 `端口占用`）；
  19. 不对工作台做全局访问控制改造（框架能力，属另一 FLOW，见 DECISION-005）。
- **来源**：`.workflow/FLOW-001-fastapi-plugins/00-intake.md`；STUDY-001-fnos-fastapi（`01-analysis/SOURCE-01-fnos-fastapi.md`、`02-comparison.md`、`03-essence.md`）；`.workflow/ESSENCE.md`（ESSENCE-001~010 引用、011~015 不借）；用户澄清（全量接入、Node 原生、`V:\fastapi` 可读、本周内）；用户本轮追加指示「注意gp最后做，以当前项目中已有的为基板」；决策 `DECISION-001`~`DECISION-005`。

## 2. 现状与约束（调研结论）

> 本节结论均为本次直接读码/读文件核实（工作台本仓库与 `V:\fastapi` 只读核对），未凭记忆推断。

### 2.1 工作台架构现状与可复用基板

**插件装载（`lib/plugins.mjs`、`server.mjs:123-141`）**
- 插件对象：`plugins/<dir>/index.mjs` 默认导出 `{ name, description, version, deps, configSchema, ui, setup(ctx), ready(ctx), teardown() }`；`scanPlugins` 读取 `description`（截 120 字符）、`ui`、`schema`（`lib/plugins.mjs:60-102`），`loadPlugins` 按 `deps` 拓扑排序、缺依赖标 `blocked` 不 setup、`setup` 抛错进 `failed`（`lib/plugins.mjs:163-251`），全部 setup 后调 `ready`（`lib/plugins.mjs:253-262`）。
- 启停：`config.plugins.<name>.enabled === false` 不装载（`lib/plugins.mjs:108-116`）；`checkToggle` 做依赖联动校验（`lib/plugins.mjs:122-139`）；切换接口 `POST /api/plugins/toggle`（`server.mjs:5315`）。
- 注入给插件的 `ctx`（`server.mjs:125-137`）：`config`（启动快照）、`getConfig()`、`log(level,msg,meta)`、`scheduler`、`bus`（事件总线）、`ROOT`、`dataDir`、`tmpDir`、`backupDir`（= `.tmp/backups/data`，`server.mjs:57`）、`invalidate()`；`plugins.get(name)`/`list()`/`catalog()`/`checkToggle()` 由装载器追加（`lib/plugins.mjs:188-239`）。
- 插件配置：`configSchema` 字段 `{key,label,type,min,max,step,default,hint,hidden,rows,maxLength}`，`type` 支持 `number/text/textarea/boolean/channels`；保存走 `POST /api/plugins/config`（`server.mjs:4569-4674`），只收 schema 声明字段、按类型校验、写 `config.plugins.<name>`，返回 `restartRequired: true`。**注意：`default` 只在 `catalog().values` 里用于插件页表单展示（`lib/plugins.mjs:206-216`），装载器不会把它注入 `ctx.config`/`ctx.getConfig()`；插件读取自身配置时必须显式合并默认值（§3.2 第 10 条）。**

**统一调度（`lib/scheduler.mjs`、`docs/02-scheduler.md`）**
- `register({ id, every, tier, timeout, jitter, run })`（`lib/scheduler.mjs:87-112`）：`every` 最小钳到 250ms；`tier` ∈ `high|normal|low`；防重入（`running` 时跳过 `skipped++`，`lib/scheduler.mjs:51-56`）；超时用 `Promise.race`（`lib/scheduler.mjs:61-67`）；连续失败指数退避每轮 +1s 最多 +60s（`lib/scheduler.mjs:30-37`）；全部 timer `unref()`（`lib/scheduler.mjs:46`）；`list()` 返回 runs/skipped/failures/running/lastMs/lastOkAt/nextInMs/lastError（`lib/scheduler.mjs:155-170`）。
- 既有 job：`market.feed`（`server.mjs`，timeout 60000，`scripts/check.mjs` 有断言）、`gold.authWatch`（`plugins/gold-watch/index.mjs:86-93`，every 3600000，tier low，timeout 30000）、`gold.autoRenew`（`plugins/gold/index.mjs:668-676`）、`priceAlert.check`（`plugins/price-alert/index.mjs:220-227`，tier normal，timeout 45000）。命名惯例：`<模块>.<用途>` 点分驼峰。

**存储与配置（`lib/store.mjs`、`server.mjs`）**
- `withFileLock(file, fn)`：O_EXCL 建 `<file>.lock`，3s 等待、10s 残留接管（`lib/store.mjs:19-42`）；`writeJsonAtomic(file, data, {backup, backupDir})`：序列化→回读校验→唯一 tmp→rename，可带一代 `.bak`（`lib/store.mjs:49-62`）。
- `updateConfig(mutate)`：`withFileLock(CONFIG_PATH)` → 读最新 → `mutate` → 备份 `config.json.bak` + 历史快照（留 40 份）→ 原子写（`server.mjs:370-406`）；`config.json` 解析失败时只读回退备份并禁止写入（`server.mjs:85-99`）。
- `config.json` 顶层键：`site / dsh / market / categories / projects / plugins / autoCommit`；`plugins` 现含 `notify / gold-watch / gold / instabox / price-alert`；`market` 含 `refreshMs / defaultSymbol / goldScriptDir / indices / gold / funds / stocks / etfs / bonds / crypto / pnl / portfolio / discipline`；`projects` 含 `ignorePorts`（3090）等；`categories` 里 `fnos` 分类两条 `state:"todo"` 占位（`config.json:783-799`）。
- `data/` 现状：扁平 `*.json`（`conversations/fund-estimates/learn-progress/life-clock/notes/pnl-daily/skills/stories/todos`）+ 子目录 `gold-intraday/`、`sector-flow/`、`sector-flow-intraday/`；尚无 `port-manager/`、`password-manager/`、`music-playlist/`、`net-tunnel/`、`gp/` 目录。
- `.gitignore` 现状：第 2 行 `!/.env` 让根 `.env` 随私有仓库版本管理（已 `git ls-files` 确认 tracked），`data/**` 版本化、仅忽略 `*.lock`/`*.tmp`。

**日志 / 事件总线 / AI / 数据源**
- `lib/log.mjs`：内存环形 300 条，一行 JSON 写 stdout/stderr；只给 `/api/logs` 与健康面板用。
- `lib/bus.mjs`：`emit` 同步不抛错、`emitAsync`、`on` 返回取消函数、无通配符订阅、历史 50 条（`lib/bus.mjs:1-60`）；`notify` 只订阅 `gold.auth.*` 四个事件（`plugins/notify/index.mjs:324-352`）；`server.mjs:145-152` 订阅 `alert.triggered` 转发 `notifier.send`。
- `lib/ai.mjs`：`runHeadless/streamHeadless/runHeadlessRaw`、`aiLimits(cfg)`（`concurrency` 默认 1、`minIntervalMs` 默认 1500、`maxQueue` 默认 6、`retries` 默认 2，`lib/ai.mjs:50-58`）；AI 开关 `config.dsh.ask.enabled`（`server.mjs:5616-5618` 等）；超时取 `config.dsh.ask.timeoutMs`（现 150000）。
- `lib/sources.mjs` 导出：`fetchQuotes / fetchCrypto / fetchFuturesMark / fetchKline / fetchMinuteKline / fetchCryptoKline / fetchSinaGlobalKline / xueqiuGet / xueqiuStatus / viaSource / tryChain / isTripped / getText(url, headers, timeout=8000) / klineCache` 等（`lib/sources.mjs:21,1432`）；日 K 行结构 `{date, open, close, high, low}`（`lib/sources.mjs:1126-1142`），**无成交量字段**；报价行含 `code/name/price/price/prevClose/open/high/low/change/changePct`（`lib/sources.mjs:124-140,649-661`）；雪球走 `.env` 的 `XQ_TOKEN`（`lib/sources.mjs:371-452`）。
- `server.mjs` 的 `quoteOf(kind,...)` / `klineOf(kind,...)` 是「插件优先 + 底层 fallback」的既有模式（`server.mjs:1867-1910`）；`normalizeAssetCode(group, raw)` 做 6 位代码→`sh/sz/bj` 归一（`server.mjs:1169-1215`）。
- 现有可复用插件（读各 `plugins/<name>/index.mjs` 的 `setup` 返回）：
  - `market-quote`：`quotes(codes)`、`crypto(rows)`、`futuresMark(symbol)`（失败返回 `[]`/`null`，不抛错）；
  - `market-kline`：`daily(code, limit)`、`minute(...)`、`crypto(...)`、`global(...)`；
  - `portfolio`：`summarizeDay(usableRows)`（只做持仓日汇总，不含模拟账本）；
  - `fund-estimate`：`record/stats/statsAll/backfill`；`gold`：`status/startAuth/finishAuth/quote`；`gold-watch`：`check({force})`；
  - `price-alert`：`list/add/remove/reset/markRead`，数据 `data/alerts.json`，`POST /api/alerts/tick` 手动触发；
  - `notify`：`send({level,title,body,tags,data})`、`list()`、`reload()`；渠道白名单 `wecom|feishu|email|weixin|serverchan|pushplus`（`server.mjs:4596`）；
  - `news`：`telegraph(limit)`、`stock(code, limit)`（缓存 TTL 可配）；
  - `s805`：演示了插件读写项目根 `.env`（`plugins/s805/index.mjs:43-58`）；`box/instabox/instacloud/teleagent` 演示了 `ui` 元数据 + `/api/<name>/status`、`/api/<name>/token` 的集成卡片模式；`weixin`、`xiaozhi`、`learn`、`story`。

**HTTP 路由与前端页面机制（`server.mjs`、`public/`、`plugins-ui/`）**
- 路由集中在单个 `createServer` 回调 → `handleRequest`（`server.mjs:3802-3825, 3863`），按 `url.pathname` 顺序 `if` 分发，插件统一用 `pluginHost.get(name)` 取接口（如 `server.mjs:4519, 4678, 5306-5343`），未装载时既有做法是 `503 {ok:false,error:{message}}`（`server.mjs:4679`）；未知 `/api/*` 返回 404（`server.mjs:6664-6666`）。
- 约定响应信封 `{ok:true,...}` / `{ok:false,error:{message}}`（多数路由；新路由按此扩展 `error.code`）；`json(res,status,data)`、`readJson(req,res,limit=256KB)`（413/400 已处理，`server.mjs:3849-3861`）。
- `/ui/*` 静态映射 `plugins-ui/`，带路径穿越防护（`server.mjs:3774-3793`，`UI_PLUGINS` 见 `server.mjs:49`）。
- 页面插件契约（`public/ui-plugins.js:1-60`）：`manifest.json` 列 `{path}` → 动态 `import('/ui/<path>/index.js')` → 校验 `id`/`mount` → `mount(root, ctx)` 返回 `{destroy}`；`ctx = uiCtx()` 字段 `config/status/xiaozhi/query/sub/pages/allPages/openAsk/openDsh/focusLater`（`public/app.js:494-507`）；页面可用性 `available(state)`（`public/app.js:293-300`）；隐藏入口用 `{ id, title, navTitle, hint, order, parent, mount }`（`plugins-ui/nas/index.js:226` 为样例）。
- 导航：`HUBS` 六入口（`public/app.js:41-76`，`system` 含 `integrations/nas/skills/plugins/settings`），`LEGACY_ROUTES` 旧路由映射（`public/app.js:79-92`），未归入 hub 的页面插件自动落到侧栏兜底项（`public/app.js:324-328`）。
- 前端提示/确认既有工具：`.pl-msg`/`tone-ok`/`tone-warn`（`public/styles.css:2076-2078`）、`.flash`（`public/styles.css:390-400`）、`window.workbenchConfirm({title,message,okText})`（`public/app.js:2862`）。
- 既有端口能力：`scanListeningPorts()` 用 `spawn('ss',['-tlnp'])` + `/proc/<pid>/cwd` 归属项目（`server.mjs:601-637`），服务 `/api/projects/ports` 与 `/api/projects/ports/all`（`server.mjs:5635-5674`）。与 `port_panel` 语义不同（项目归属 vs 全量占用），本 FLOW 不改它。

**访问控制与暴露边界（DECISION-005 依据）**
- `server.mjs` 无任何 cookie/session/401 鉴权分支（全文件检索 `cookie|Authorization|Bearer|401` 仅命中 DSH 探活与 AI 开关 403）；`docs/06-ops.md:97` 明示 `WORKBENCH_TOKEN | 预留：接口鉴权（尚未启用）`；`HOST` 默认 `127.0.0.1`（`server.mjs:65`），但 `package.json` 的 `npm start` 与 `docs/06-ops.md:7` 用 `--host 0.0.0.0`。

**测试与自检（`scripts/check.mjs`、`docs/06-ops.md:17-26`）**
- 冒烟脚本零依赖；`--offline` 只跑不依赖外网用例；沙箱方式：把 `config.json` 拷到临时目录，用 `WORKBENCH_CONFIG` / `WORKBENCH_DATA` / `WORKBENCH_TMP` 指向沙箱，随机端口（3900~3989）起独立实例（`scripts/check.mjs:8-16, 81-83`）；最后一条断言真实 `config.json` 未被改动（`scripts/check.mjs:1780`）。
- 语法检查自动覆盖 `plugins/*/index.mjs`（`scripts/check.mjs:106-118`）与 `lib/*.mjs` 可导入（`scripts/check.mjs:120-125`）；业务断言大量用 `serverCode.includes(...)` 与 `readFileSync(...).includes(...)`（如 `scripts/check.mjs:516-570`）。
- **横切面合规结论（LESSON-031）**：check.mjs 无 `setInterval` 禁令断言、无 `localStorage` 禁令断言、无「禁止新路由」断言；会被新插件触发的既有断言是：(a) 所有 `plugins/*/index.mjs` 必须过 `node --check`；(b) `lib/*.mjs` 可导入；(c) `/api/health` 需 `ok && ai && Array.isArray(sources)`（`scripts/check.mjs:221`）；(d) 既有插件存在性与 `server.mjs` 关键字断言（`scripts/check.mjs:516-570`）；(e) 末条真实配置未污染。本设计的新增持久化（`lib/store.mjs` 原子写 + `.tmp/backups/data` 备份）、日志（一律走 `ctx.log`/`log()`，不 `console.*`）、轮询（一律 `ctx.scheduler.register`，新插件源码禁止 `setInterval`）、远程调用（`fetch` + `AbortSignal.timeout`，统一超时与错误码）均不触发现有断言；另在 `scripts/check.mjs` 增补「新插件不含 `setInterval(`」「新插件不含 `console.`」「新路由走 `pluginHost.get`」三条断言（见 AC-28、AC-55）。

**运行环境约束**
- Node ≥ 20 纯 ESM、零第三方依赖、无构建链（`.workflow/CONFIG.md`、`package.json`）；本设计会话所在 Windows 共享盘 shell 内 `node` 不在 PATH，未实测运行时版本（见 §13 未决-1）；`node:sqlite` 仅在 Node ≥ 22.5（带 `--experimental-sqlite`）或 ≥ 22.13（无需 flag）可用。
- 工作台服务端实际部署在 Linux（`docs/06-ops.md:7-12`，路径 `/root/Work`），开发取证在 Windows 共享盘；所有路径均须走配置 + `lib/compat-paths.mjs`（`resolveCompatPath/applyConfigCompat`），不得硬编码 `/data/...` 或 `/vol2/...`。
- 密钥只进根 `.env`（现状键：`S805_SSH_PASSWORD`、`XQ_TOKEN`；`.gitignore` 未忽略根 `.env`）；`data/` 随仓库版本化，敏感数据文件需显式加入 `.gitignore`（见 §7）。

### 2.2 原 fastapi 模块现状摘要（核对结果，引用 STUDY 源文档，不重复全文）

- `SOURCE-01-fnos-fastapi.md` §2.2 给出 19 行模块清单（能力范围/接口边界/依赖/数据）；§2.3 给出联动链；§4 列出局限。本次为设计细化的只读核对结果：
  1. **port_manager**：`PortDatabase` 整文件读写无锁非原子（`V:/fastapi/app/port_manager/database.py:14-30, 42-48, 79-101`）；默认结构 `{common:{}, proxies:{tcp,udp,http,https,stcp,xtcp,sudp,tcpmux}, metadata:{total_proxies,type_counts,analysis_time,source_file}, other_sections:{}}`（同文件 `37-48`）；真实 `config/production/portmanager/port_datas.json` 核对：`proxies` 78 条（tcp 8 / http 46 / https 24），`other_sections` 含键 `serverAddr`、`serverPort`、`auth.method`、`auth.token`、`transport.proxyURL`——**`auth.token` 为明文凭据，`other_sections` 整体不得进 API 响应、日志、UI、痕迹**；`metadata.source_file` 为 `./cache/frpc.toml`。数据模型 `BaseProxy{name,type,localIP,localPort,remotePort,customDomains,plugin,active}`（`models.py:15-24`）。健康检查：http/https 依次探测 `/` `/health` `/api/health` `/status`，单次超时 5s，`<500` 视为 healthy；tcp 建连 5s（`main.py:143-186`）。冲突校验三类：同类型远程端口（仅 tcp）、任意类型同 `localIP:localPort`、http/https `customDomains` 重叠（`main.py:46-118`）。
  2. **port_panel**：解析 `/proc/net/{tcp,tcp6,udp,udp6}`（小端十六进制 IP、状态码映射到 LISTEN 等）、`/proc/<pid>/fd` inode→pid、`/proc/<pid>/comm|status` 取进程名/uid，可选 `/host/proc` 合并去重，`/etc/services` 反查 `service`（`V:/fastapi/app/port_panel/port_scan.py:40-120, 205-240, 368-436`）；记录字段 `protocol/family/port/address/state/pid/process/uid/inode/service`；返回 `{success,count,ports,sources}`。
  3. **net tunnel 链路**：`watchdogs/watchdogs.py:16-29` 文件变更 → `api_reset_rathole_by_code()` 依次 `PortsConvert.run_port_json_to_frp → Rathole.run_frp_to_rathole → LuckyAPI.run_batch_configure_reverse_proxies → OnePanel.save_and_restart_rathole → fnos.restart_docker_container`；`PortsConvert` 展开 `auth.*`/`transport.*` 点号键、为 `requestHeaders` 补 `requestHeaders.set.x-from-where=frp`、过滤 `active=false`（`PortsConvert.py:224-265`）；`Rathole` 只取 tcp/udp、跳过 https/https2http、中文→`_zh_`、空格→`_space_`、token 占位 `your_secret_token_<name>`、默认 bind 起始 65000（`Rathole.py:13-185`）；`LuckyAPI` 每条 `time.sleep` 限速（`LuckyAPI.py:107-141`），`run_batch_configure_reverse_proxies` 遍历 `Lucky.OperationLucky`，每实例 `BaseUrl/OpenToken/WebPanelListenPort/WebPanelEnableTLS/WebPanelRuleName/WebPanelNetwork/WebPanelDefaultProxy`（`LuckyAPI.py:603-620`），源码内 `:606` 有硬编码默认地址，不照搬；`OnePanel` 签名头 `1Panel-Token=md5('1panel'+apiKey+timestamp)`、`1Panel-Timestamp`、`EntranceCode`（`OnePanel.py:19-29`），保存 `files/save` 后对每个容器 `containers/compose/operate` 依次 `up/stop/start`（`OnePanel.py:120-148`）；`fnos` 用 Docker SDK `containers.get(name).restart()`，Windows 跳过，容器名列表来自 `FnOS.DockerRestart_FrpOrRatholeChange`（`fnos.py:22-47`）。
  4. **musics**：遍历 `music_root` 每个子目录生成 `{name:"<dir>歌单", musics:[{name: 去扩展名, url}]}`，url=硬编码前缀+相对路径（`V:/fastapi/app/musics/musics.py:16-44`）；`/download/{path}` 做 realpath 前缀校验（`app/main.py:113-134`）。
  5. **password_manager**：`schema.sql` 三表：`groups(id,name,description,created_at,updated_at)`、`vault_items(id,group_id,name,value_cipher,metrica,created_at,updated_at)`（索引 `idx_items_group_name` 唯一）、`meta(key,value)`；注释写明与 Node 参考实现字节互通。`crypto.py`：scrypt `N=2^17,r=8,p=1,dklen=32,maxmem=256MiB`、AES-256-GCM `12B IV / 16B tag`、AAD `item:<itemId>`、信封 `v1:<iv>.<ct>.<tag>`（无填充 base64url）；`auth_service.py`：`meta` 键 `kdf_salt` / `master_verifier_challenge` / `master_verifier`；`setup` 生成盐 + 随机 challenge（32B base64url）用主密钥加密存 `master_verifier`，立即解锁并发 session；`unlock` 解密 verifier 验密码；主密码最小 8 字符（`WEAK_PASSWORD`）；默认 TTL 12h（`DEFAULT_SESSION_TTL_MS`）；`db.py` `PRAGMA journal_mode=WAL / foreign_keys=ON / busy_timeout=5000`，进程级 `DB_LOCK` 串行。错误结构 `{"error":{code,message}}`；code：`UNAUTHORIZED`(401)、`BAD_PASSWORD`(401)、`VAULT_LOCKED`(428)、`NOT_CONFIGURED`(409)、`ALREADY_CONFIGURED`(409)、`WEAK_PASSWORD`(400)、`VALIDATION`(400)、`FORBIDDEN`(403)、`NOT_FOUND`(404)、`GROUP_NOT_FOUND`(404)、`GROUP_NAME_CONFLICT`(409)、`ITEM_NAME_CONFLICT`(409)、`CRYPTO_AUTH_FAILED`(500)、`CRYPTO_MALFORMED`(500)。`meta`/`groups`/`vault_items` 真实数据核对：现有 1 个分组、1 个条目、`value_cipher` 以 `v1:` 开头（只读探测，未读明文/密文全文）。**`vault.db` 旁有未 checkpoint 的 `vault.db-wal`（131872B）与 `vault.db-shm`，迁移必须三个文件一起拷或先 checkpoint。**
  6. **password-manager-mcp**：只读代理工具 `list_groups / list_items（不含 value）/ get_token`，`MCP_DISABLE_GET_TOKEN` 可禁用明文工具（`V:/fastapi/mcp/password-manager-mcp/main.py:1-225`）；不读 DB、不解密。
  7. **gp 模块化入口（`app/gp/app`）**：路由前缀 `/api/v1`：`auth/register|login`（JWT）；`stocks`（列表/详情/搜索/klines/financials/news）；`trading/execute|history|portfolio|performance`；`rules` CRUD + `toggle-active` + `execute` + `execute-filter` + `nodes` + `connections`；`ai/analyze/{code}|config|recommendations|comparison|analyze-stock|sentiment-analysis`；`portfolios`（列表/summary/{stock_id}/detail）；`flowcharts` CRUD + `toggle-active` + `execute` + `sample` + `node-types` + `sample-config`；`pages`（`/`、`/flowchart`）。实体（`models/stock_models.py`、`models/flowchart.py`、`models/user.py`）：`users / stocks / portfolios / transactions / rules / rule_nodes / rule_node_connections / stock_analyses / flowcharts / flowchart_nodes / node_connections / flowchart_executions / node_executions`。`core/config.py` 默认：`INITIAL_BALANCE=100000`、`TRANSACTION_FEE_RATE=0.0003`、`MIN_TRADE_UNIT=100`、`MAX_POSITION_PERCENTAGE=0.3`、`ACCESS_TOKEN_EXPIRE_MINUTES=10080`、`DATA_SOURCE=tushare`、`AI_PROVIDER=openai`、`SECRET_KEY` 硬编码默认值（不迁）。`services/trade.py`：买入加权 `avg_cost = round((avg_cost*qty + amount)/(qty+交易量), 2)`、卖出校验持仓不足、成交额 `round(price*qty,2)`（`trade.py:11-79`）。`services/flowchart.py`：节点类型 `data_source/filter/custom_rule/ai_analysis/output/sequence/parallel/condition`（`schemas/flowchart.py:138-147`），`data_source` 返回硬编码 3 只模拟股票、`custom_rule`/`ai_analysis` 为模拟、`output` 支持 `notification` 走 `utils/notify.py` 的 SMTP/企微 webhook（`flowchart.py:270-436`）。`services/rule.py`：`random.sample` 抽样与 `random.randint` 生成节点/连线 id；`services/ai.py`：全部 `random.choice/uniform/randint` 评分（不照搬）。gp 旧库 `app/gp/stock_simulator.db`(131072B)、`stock_trading.db`(57344B) 存在但不迁（DECISION-004）。
  8. **stock-scanner-mcp / xueqiu_mcp**：`main.py` 工具 `analyze_stock`（NDJSON 流）/`get_stock_price`/`get_technical_analysis`/`get_stock_score`/`get_ai_analysis`；服务层 `technical_indicator.py`（EMA/RSI/MACD/BOLL）、`stock_scorer.py`（`calculate_score`）、`stock_data_provider.py`（tushare/akshare/baostock）、`us_stock_service_async.py`、`fund_service_async.py`、`ai_analyzer.py`；README 声明基于开源 `lanzhihong6/stock-scanner` 二次开发——**其评分算法属外部开源代码，未登记 ESSENCE 不得吸收**，本设计自定义确定性评分（见 §3.8）。`xueqiu_mcp/main.py` 全部是对 `pysnowball` 的薄封装（92 个 `def`），Node 零依赖无法复用（非目标 10）。
  9. **auth_gate**：中间件保护 `/`、`/port_manager/`、`/port_panel/`、`/password_manager/`，未登录 GET/HEAD 302 → `/login`，其它 401 JSON；`POST /login` 校验 `WEB_ACCESS_PASSWORD`（默认 `change-me`）下发 HMAC-SHA256 签名 cookie `dsh_web_session`（`<expires>.<rand>.<sig>`，httponly、samesite=lax，默认 12h）；`/logout`、`/healthz`（`V:/fastapi/app/auth_gate.py:1-106,146-240,256-306`）。工作台无对应中间件（见 §2.1 访问控制）→ 不新增，理由与触发条件见 DECISION-005。
  10. **不迁项**：`timer/`（独立 APScheduler + 4 个 `time.sleep` 演示插件）、`workbench.py`、`tools/ConfigUtil` + `config/*.ini`、`MusicFreePlugins`、`.agent-teams`、gp 旧单体入口、`app/pm_mcp_main.py` 副本 —— 理由见 ESSENCE-011~015 与 DECISION-005。

### 2.3 借鉴与对齐（ESSENCE 两步校准，LESSON-022）

| ESSENCE | 借什么（做法） | 风格翻译做了什么 | 规范对齐结论 | 来源 |
|---|---|---|---|---|
| ESSENCE-001 | 规则按 `proxies.type` 分桶 + `metadata.total/type_counts`；写前三类冲突校验（编辑跳过自身）；按类型分流健康检查；元数据独立查询 | 原 `/port_manager/api/*` 改 `/api/port-manager/*`；响应统一 `{ok:true,...}`，错误 `{ok:false,error:{code,message}}`（原 `HTTPException detail` 归一为 code+message）；页面改写为 `plugins-ui/port-manager/index.js` 原生无构建，视觉取 `public/styles.css` `.card/.btn/.table`；字段语义保留 `name/type/localIP/localPort/remotePort/customDomains/plugin/active`（camelCase 与原文件一致以保数据兼容） | 插件 `plugins/port-manager/index.mjs`，`name/description/version/deps/setup/teardown` 齐全；数据 `data/port-manager/port_datas.json` 走 `withFileLock` + `writeJsonAtomic`（带 `backupDir`），不写 `config.json`；不照搬无锁整文件写与同步字典；数值三件套见 §5；`other_sections` 不回显 | STUDY-001 SOURCE-01 §2.2#1、§3#1 |
| ESSENCE-002 | `/proc/net/*` 十六进制小端解析、TCP 状态映射、inode→pid、`/etc/services` 反查、`/host/proc` 双视角合并去重、按端口排序 | 返回字段沿用 `protocol/family/port/address/state/pid/process/uid/inode/service`，外层用 `{ok, available, reason?, count, ports, sources, truncated}`；页面 `plugins-ui/port-panel/index.js` 原生实现，深色主题取 `styles.css` 变量 | 纯 Node `node:fs/promises` 实现、零依赖、纯只读无持久化；Windows/无 `/proc`/权限不足返回 `ok:true, available:false, reason`，不抛 500；不写 `setInterval`（页面手动刷新）；`procPath/hostProcPath/cacheMs/maxRows` 可配 | STUDY-001 SOURCE-01 §2.2#2、§3#2 |
| ESSENCE-003 | scrypt(N=2^17,r=8,p=1)+AES-256-GCM(12B IV/16B tag, AAD `item:<itemId>`) 信封 `v1:<iv>.<ct>.<tag>`；`meta.kdf_salt/master_verifier`；内存主密钥 + 带 TTL 的 session token；常时比较；列表不返明文、显式 reveal；统一错误码 | 路由改 `/api/password-manager/*`（auth/setup|unlock|lock、healthz、readyz、groups、items），响应信封统一为 `{ok:true,...}`/`{ok:false,error:{code,message}}`，**错误 code 沿用原表**（§2.2#5）；DELETE 从 204 改 200 `{ok:true}`；页面改写为原生 `plugins-ui/password-manager/index.js`（不做 React 构建） | 逐字节兼容参数与信封（`node:crypto` scrypt `maxmem=256MiB`、`createCipheriv('aes-256-gcm')` `setAAD`、`setAuthTag`）；`node:sqlite` 不可用时优雅降级（详见 DECISION-003）；主密码与 MCP token 只进 `.env`、日志不打印、`Authorization` 不写日志；主密钥只在内存，重启即锁；单写互斥 | STUDY-001 SOURCE-01 §2.2#10、§3#3、§3#10 |
| ESSENCE-004 | MCP/工具层与密钥域隔离：`list_groups/list_items` 无明文、`get_token` 按需 reveal 且可整体关停 | 不另起 FastAPI 进程：独立插件 `password-mcp`（`deps:['password-manager']`）暴露 `/api/password-mcp/list_groups|list_items|get_token|health`，用 `Authorization: Bearer <PASSWORD_MANAGER_MCP_TOKEN>` 鉴权；错误结构沿用 `{ok:false,error:{code,message}}` | `get_token` 由 `plugins.<password-mcp>.getTokenEnabled` 开关（对应原 `MCP_DISABLE_GET_TOKEN`，默认 true）；`password-mcp` 不接触主密钥，只调用 `password-manager.revealItem(id)` 且后者先验解锁态；默认每分钟限流；token 只进 `.env`；不打印明文 | STUDY-001 SOURCE-01 §2.2#11、§3#4 |
| ESSENCE-005 | `port_datas.json` 单一数据源 → `frpc.toml` → rathole → Lucky → 1Panel → 本机容器重启的链式步骤；每步可单独触发 | 每步为 `net-tunnel` 插件方法 + 独立路由 `POST /api/net-tunnel/steps/:step`；返回每步 `{step, ok, ms, dryRun, error?{code,message}, summary}`；无页面（反馈走接口返回 + `/api/health.scheduler` + 日志） | 不新起 watchdog 进程、不写 `setInterval`：`ctx.scheduler.register({id:'netTunnel.watch', ...})` 轮询 `mtime+size+sha256`（开关 `enabledWatch` 默认 false）；远程调用用 `fetch`+`AbortSignal.timeout` 异步、串行、超时可控；零依赖自写 TOML 子集序列化/解析（DECISION-002）；Docker 走 Unix socket HTTP（`node:http`）；地址/token/容器名/路径全部进 `config.json` + `.env`，不硬编码；失败逐步上报不崩 | STUDY-001 SOURCE-01 §2.2#3~8、§3#5、§3#6 |
| ESSENCE-006 | 目录即歌单、相对路径转 URL、只读生成、下载与歌单同源 | 路由 `/api/music-playlist/playlists|download|status`；保留 `{name:"<dir>歌单", musics:[{name,url}]}` 结构；下载 url 改 `downloadBaseUrl + '?path=' + encodeURIComponent(相对路径)`（可配置，不再硬编码） | 目录与基址配置化（`musicRoot`/`downloadBaseUrl` 无默认值，未配置返回 409 码）；`fs/promises` + `realpath` 白名单根校验防穿越；扩展名过滤与扫描上限可配；页面 `plugins-ui/music-playlist/index.js` 展示歌单与下载链接 | STUDY-001 SOURCE-01 §2.2#9、§3 | 
| ESSENCE-007 | 签名 session cookie + 页面/API 分流、统一未授权响应、自包含登录页 | **本 FLOW 不落地**（工作台无中间件层，引入属框架级改动；见 DECISION-005），仅在设计保留其语义作为将来全局鉴权的参考 | 核对结论：`server.mjs` 无访问控制、`WORKBENCH_TOKEN` 预留未启用；敏感数据的保护由 `password-manager`/`password-mcp` 自带 bearer + `PASSWORD_MANAGER_MASTER_PASSWORD` 门禁承担；触发条件（0.0.0.0 暴露到不可信网络）写明在 DECISION-005 | STUDY-001 SOURCE-01 §2.2#16、§3#7 |
| ESSENCE-008 | gp 的功能域划分（交易/持仓/规则/流程图/AI）与「节点+连线」数据模型；交易/持仓/绩效计算模型；配置化数据源与 AI 的切换思路 | 收敛为两个插件：`gp-ledger`（账户/交易/持仓/绩效）与 `gp-strategy`（规则+流程图统一为策略图执行）；页面 `plugins-ui/gp/index.js` 单页三切页（账户/策略/分析）原生实现，图表不引构建链（复用既有 `/api/market/kline` 数据自行画 SVG 折线）；数据模型改 JSON 账本（`data/gp/ledger.json`、`data/gp/strategies.json`），字段命名沿用 gp 语义（`quantity/avgCost/amount/fee/transactionType`）但 camelCase 化 | 与既有能力去重：报价走 `market-quote`、K 线走 `market-kline`、标的检索走 `/api/market/search`、新闻走 `news`、通知走 `notify`、AI 走 `lib/ai.mjs`（DSH headless）——gp 页面「分析」切页经 `stock-analysis`，策略 `ai_analysis` 节点直调 `lib/ai.mjs`；不直连任何 AI 厂商、不自建 SMTP/企微；不迁 JWT；随机模拟不照搬；`gp` 阶段排最后且 `deps:['market-quote']` | STUDY-001 SOURCE-01 §2.2#12、§3#9、§3#12 |
| ESSENCE-009 | 技术指标/评分维度与多市场参数；流式分析输出结构；雪球数据覆盖面 | 只落「一个独立插件 `stock-analysis`」：技术指标（MA/EMA/RSI/MACD/BOLL）+ 确定性评分 + AI 分析（DSH）三能力，纯函数模块 `plugins/stock-analysis/indicators.mjs` 可单测；不落 NDJSON 流（非目标 17）；不照抄上游评分算法（外部代码未登记） | **复用既有而非新数据源**：K 线取 `market-kline.daily`（60s 缓存）、报价取 `market-quote.quotes`、新闻取 `news.stock`、雪球继续用 `lib/sources.mjs xueqiuGet`（`.env` `XQ_TOKEN`）；不引 akshare/pysnowball；不新增独立服务；不引第三方 npm | STUDY-001 SOURCE-01 §2.2#13、#14 |
| ESSENCE-010 | 声明式 schedule 语义（声明调度参数）、前置/后置/错误钩子、取消与超时检查 | 调度参数进 `configSchema`（`checkEveryMs` 一类键），任务注册 `ctx.scheduler.register({id:'<模块>.<用途>', every, tier, timeout, jitter, run})`；错误/超时由 scheduler 的 `failures/lastError/timeout` 承担，不另造钩子 API；`teardown` 里 `scheduler.unregister` | 只借语义不借 APScheduler；不新起进程；job 命名与 tier 合规（可等延迟的放 `low`）；`config.plugins.<name>` 对应原 `[plugin.X]`；`timer` 4 个演示插件不迁 | STUDY-001 SOURCE-01 §2.2#15、§3#8 |
| ESSENCE-011~015 | **不借**（rejected）：APScheduler 进程与演示插件 / `workbench.py` / ConfigUtil+ini / MusicFreePlugins / gp 旧单体入口 | — | 理由见 `.workflow/ESSENCE.md` 对应条目与 DECISION-005；替代路径列在 §1 非目标 3~7 | ESSENCE.md 索引 33~37 行 |

> 校准结论：以上 10 条均为「做法级」借鉴，未整段照抄任何原文件；所有依赖第三方生态（tomlkit、requests、psutil、docker SDK、FastAPI、pydantic、akshare、pysnowball）的做法都已替换为 Node 内置能力并列入 DECISION-002/003/004。

## 3. 功能设计

### 3.1 插件与页面总览（含阶段顺序，**gp 最后**）

| # | 插件名 | 阶段 | 职责 | `deps` | 页面 | 数据落点 | `.env` 键（只列键名） |
|---|---|---|---|---|---|---|---|
| 1 | `port-manager` | P0 基础 | FRP 转发规则 CRUD、冲突校验、健康检查、元数据 | `[]` | `plugins-ui/port-manager/` | `data/port-manager/port_datas.json` | 无 |
| 2 | `port-panel` | P0 基础 | 本机（可选宿主机）端口占用扫描（只读） | `[]` | `plugins-ui/port-panel/` | 无 | 无 |
| 3 | `music-playlist` | P0 基础 | 目录扫描生成 XiaoMusic 歌单 + 受控下载 | `[]` | `plugins-ui/music-playlist/` | 无持久化（`data/music-playlist/` 不创建） | 无 |
| 4 | `net-tunnel` | P1 联动 | 端口规则→frpc→rathole→Lucky→1Panel→本机容器 链式步骤 + 文件变更轮询 | `[]`（运行时读取 `port-manager` 的数据文件，非强依赖） | 无 | `data/net-tunnel/state.json`、`data/net-tunnel/*.toml` | `NET_TUNNEL_LUCKY_<ID>_TOKEN`（每实例一个）、`NET_TUNNEL_ONEPANEL_API_KEY` |
| 5 | `password-manager` | P2 密码库 | 加密密码仓库（兼容 `vault.db`）+ 页面 | `[]` | `plugins-ui/password-manager/` | `data/password-manager/vault.db`（+`-wal`/`-shm`） | `PASSWORD_MANAGER_MASTER_PASSWORD` |
| 6 | `password-mcp` | P2 密码库 | 密码库只读 MCP 代理能力（list_groups/list_items/get_token） | `['password-manager']` | 无 | 无 | `PASSWORD_MANAGER_MCP_TOKEN` |
| 7 | `stock-analysis` | P3 分析 | 技术指标 + 确定性评分 + AI 分析（DSH） | `['market-kline','market-quote']` | 无 | 无持久化（内存缓存） | 无（复用 `XQ_TOKEN` 不新增） |
| 8 | `gp-ledger` | **P4 最后阶段** | 模拟交易账本（单账户：下单/持仓/绩效/快照） | `['market-quote']` | `plugins-ui/gp/`（与 gp-strategy 共用） | `data/gp/ledger.json` | 无 |
| 9 | `gp-strategy` | **P4 最后阶段** | 规则 + 流程图统一为策略图：CRUD / 校验 / 执行 / 自动执行 | `['market-quote']` | `plugins-ui/gp/`（同上） | `data/gp/strategies.json` | 无 |

阶段与顺序（**gp 必须最后**，对应原始需求「注意gp最后做，以当前项目中已有的为基板」）：
- **P0 基础（8 卡量级）**：公共助手（`lib/envfile.mjs` + `server.mjs` 插件路由小工具）→ `port-manager`（后端+页面）→ `port-panel`（后端+页面）→ `music-playlist`（后端+页面）。P0 无跨模块依赖，三模块互不相干可并行。
- **P1 联动**：`net-tunnel`（依赖 P0 的 `port-manager` 数据格式定稿；无强 `deps`）→ 页面导航整合（`app.js` HUBS/LEGACY_ROUTES + `manifest.json`）。
- **P2 密码库**：`password-manager`（后端 `node:sqlite` 适配 + 页面）→ `password-mcp`（依赖 `password-manager` 的方法契约）。
- **P3 分析**：`stock-analysis`（指标/评分纯函数 → HTTP 路由 → AI 走 DSH）。
- **P4 最后阶段 gp**：先 `gp-ledger` 后端+纯函数单测，再 `gp-strategy` 后端+引擎，再 `plugins-ui/gp/` 页面（账户/策略/分析三切页），最后 gp 自检断言。**gp 之前不得开工**；P4 的一切行情/通知/AI/检索都必须调用 P0~P3 与既有插件/接口，不新造（见 §3.9、§3.10、DECISION-004）。
- 阶段间依赖：P1 需要 P0 的 `port-manager` 数据文件结构；P3 需要既有 `market-kline`/`market-quote`（已存在）；P4 需要既有 `market-quote`/`market-kline`/`news`/`notify`（已存在）与 P3 的 `stock-analysis`（仅供 gp 页面「分析」切页调用，运行时 `ctx.plugins.get('stock-analysis')` 判空降级，非 `deps`；策略 `ai_analysis` 节点不依赖它，直调 `lib/ai.mjs`）。

### 3.2 通用约定（所有新模块必须遵守）

1. **插件注册方式**：`plugins/<name>/index.mjs` 默认导出 `{ name, description, version:'1.0.0', deps, configSchema, setup(ctx), ready(ctx)?, teardown() }`；`description` 一句话（≤120 字符）；`deps` 只写强依赖（缺了 setup 会失败才写，`docs/08-lifecycle.md` §六）；跨插件调用放 `ready` 或用 `ctx.plugins.get(name)` 判空降级；`setup` 不得因外部依赖缺失而抛错（应返回 `{ available:false, reason }` 形态并让路由 503/降级）；`teardown` 调 `ctx.scheduler.unregister(id)`。
2. **HTTP 路由**：全部由 `server.mjs` 集中分发，在 `handleRequest` 末尾 `if (url.pathname.startsWith('/api/')) return 404`（`server.mjs:6664-6666`）之前插入；每条路由 `const plugin = pluginHost.get('<name>'); if (!plugin) return json(res, 503, { ok:false, error:{ code:'PLUGIN_UNAVAILABLE', message:'<name> 插件未装载' } })`；请求体一律 `await readJson(req, res, <limit>)`；响应一律 `{ ok:true, ... }` 或 `{ ok:false, error:{ code, message } }`；错误 message 中文 ≤ 300 字符，不得包含密钥、明文密码、完整 Authorization、`other_sections` 值。
3. **调度**：所有周期任务 `ctx.scheduler.register`，`id` 为 `<模块>.<用途>`（如 `netTunnel.watch`、`passwordManager.sessionSweep`、`gpLedger.snapshot`、`gpStrategy.autoRun`）；`every` 最小钳 250ms，实际值不低于 5000ms；可等延迟的 `tier:'low'`；`timeout` 按 §5；插件源码禁止 `setInterval(`/`setTimeout` 自循环（scheduler 内部已 `unref`）。
4. **持久化**：JSON 数据放 `ctx.dataDir` 下的 `<模块>/` 子目录；写前 `mkdirSync(..., {recursive:true})`，写用 `withFileLock(file, () => writeJsonAtomic(file, data, { backup:true, backupDir: ctx.backupDir }))`（`lib/store.mjs`）；读失败区分「文件不存在」（按空结构初始化）与「JSON 损坏」（保留原文件、拒绝写入、返回 `DATA_CORRUPT`）；SQLite 仅 `password-manager` 使用（DECISION-003 豁免）；不写 `config.json`（插件配置只由 `/api/plugins/config` 写入）。
5. **根 `.env` 读写**：新增 `lib/envfile.mjs`（框架助手）：`readEnvKey(root, key)`、`readEnv(root)`、`writeEnvKey(root, key, value)`（写时 0600、保留注释行），与 `plugins/s805/index.mjs:43-58` 行为一致但集中一份；插件只读自己声明的键，值不进日志/响应/痕迹。
6. **日志**：只用 `ctx.log(level, msg, meta)`；meta 中禁止出现 `password/masterPassword/token/authorization/secret/value` 等字段的原始值；字符串 meta 由插件侧截断到 ≤500 字符；不 `console.*`。
7. **远程调用**：只用原生 `fetch(url, { signal: AbortSignal.timeout(ms) })`（Node ≥20 内置）或 `node:http`（Docker Unix socket）；每个远程调用必须带超时与错误归类（`TIMEOUT` / `UPSTREAM_UNREACHABLE` / `UPSTREAM_HTTP_<status>` / `UPSTREAM_BAD_JSON`）；不在请求处理里同步阻塞（无 `sleepSync`、无固定 `time.sleep`）。
8. **前端页面**：`plugins-ui/<page>/index.js` 默认导出 `{ id, title, navTitle?, hint?, order, mount(root, ctx) }`，`mount` 返回 `{ destroy }`；页面内部状态自管、单文件可再拆同目录模块（如 `plugins-ui/gp/flowchart.js`）；只用原生 DOM + `public/styles.css` 既有类/变量（不引外链、不引构建链、不写 `localStorage`；需要持久化的偏好暂不提供）；确认弹窗用 `window.workbenchConfirm`；消息条用 `.pl-msg tone-ok/tone-warn`；页面操作反馈见 §4。
9. **`configSchema` 类型限制**：只支持 `number/text/textarea/boolean/channels`；数组/对象型配置一律用 `textarea` 存 JSON 文本、插件读取时按第 10 条校验并回退默认（`net-tunnel` 的 `luckiesJson`/`onePanelJson`）。
10. **配置读取（默认值必须由插件显式合并）**：`configSchema.default` 只用于插件页 `catalog().values` 的 UI 展示（`lib/plugins.mjs:206-214`），**装载器不会把默认值注入 `ctx.config` / `ctx.getConfig()`**；用户未在插件页保存过参数时，`ctx.getConfig().plugins.<name>` 可能整体缺省或只含部分键。因此每个插件 `setup`/`ready` 及运行期读取自身配置时，必须显式合并 `configSchema` 默认值：新增共享小助手 `lib/plugin-config.mjs`，导出 `pluginConfig(ctx, name, schema)` → 按 schema 逐字段取值（`raw[key]` 为 `undefined`/`null`/类型不符/非有限数时回退 `field.default`；`number` 型按 `min`/`max` 钳制并遵循 §5 的极端值行为；`boolean` 只认 `true`/`false`/`'true'`；`text`/`textarea` 转字符串；`channels` 原样返回），返回冻结对象。每次取最新配置都调用 `pluginConfig(ctx, '<name>', configSchema)`（`getConfig()` 读磁盘最新值，不缓存启动快照）；插件不得假设 `ctx.config.plugins.<name>` 已有值，也不得在 schema 之外另设隐式默认（`ctx.scheduler`/`ctx.backupDir` 等框架字段仍按 `server.mjs:125-137` 传入）。
11. **不新增监听端口**：新插件不得调用 `listen/createServer`；所有对外能力走 `server.mjs` 的 3090 端口。
12. **导航整合**：`plugins-ui/manifest.json` 追加 5 个 page path；`public/app.js` 仅在 `HUBS` 的 `system.tabs` 追加 4 个 `kind:'page'` 切页（`port-manager` 端口转发 / `port-panel` 端口占用 / `music-playlist` 歌单 / `password-manager` 密码库），`LEGACY_ROUTES` 追加 4 条旧路由映射；`gp` 不进 HUBS，依赖侧栏兜底（`public/app.js:324-328`）作为独立一级入口（`order: 20`）。

### 3.3 `port-manager`（P0，ESSENCE-001）

- **能力范围**：FRP 代理规则 8 类型（`tcp/udp/http/https/stcp/xtcp/sudp/tcpmux`）CRUD；三类冲突校验（同类型远程端口仅 tcp、任意类型同 `localIP:localPort`、http/https `customDomains` 重叠），编辑跳过自身；HTTP/TCP 健康检查（单条与全量）；类型列表与元数据（不含 `other_sections`）；页面。
- **插件注册方式**：`plugins/port-manager/index.mjs`，`name:'port-manager'`，`deps:[]`，`teardown` 空（无常驻资源）；`ui` 元数据不声明（走独立页面，不进集成卡片）。**注意**：与既有 `market-quote` 等命名一致的 kebab-case。
- **`configSchema`（写 `config.plugins['port-manager']`）**：
  - `dataFile` text default `data/port-manager/port_datas.json`（相对 `ctx.ROOT`；`~` 与相对路径按 `lib/compat-paths.mjs` 解析）；
  - `healthTimeoutMs` number default 5000, min 1000, max 30000, step 500；
  - `healthConcurrency` number default 6, min 1, max 20, step 1；
  - `maxProxies` number default 500, min 1, max 5000, step 1（新建时总条数上限）；
  - `healthPaths` text default `/ , /health , /api/health , /status`——**改为固定常量**（不进 schema，避免逗号歧义），探测顺序 `/`、`/health`、`/api/health`、`/status`。
- **对外方法（`setup` 返回）**：`listProxies({type}?)`、`getProxy(type,name)`、`createProxy(input)`、`updateProxy(type,name,input)`、`deleteProxy(type,name)`、`checkConflicts(input,{existingName}?)`、`healthCheck(type,name)`、`healthCheckAll({type}?)`、`getTypes()`、`getMetadata()`。方法返回 `{ok:true,...}` / `{ok:false,error:{code,message}}`，不抛异常给路由。
- **HTTP 接口边界**（`server.mjs` 分发；路由前缀 `/api/port-manager/`）：

| 方法/路径 | 请求 | 成功响应 | 错误码（HTTP） |
|---|---|---|---|
| GET `/api/port-manager/proxies?type=` | query `type` 可选 | 200 `{ok:true,total,proxies:[...],typeCounts:{...}}`（`type` 非法 → 空数组） | 400 `TYPE_UNSUPPORTED`（显式 `type` 不在 8 类）、500 `DATA_CORRUPT` |
| GET `/api/port-manager/proxies/types` | — | 200 `{ok:true,types:[...]}` | — |
| GET `/api/port-manager/proxies/:type/:name` | — | 200 `{ok:true,proxy:{...}}` | 400 `TYPE_UNSUPPORTED`、404 `NOT_FOUND` |
| POST `/api/port-manager/proxies` | JSON `{name,type,localIP?,localPort?,remotePort?,customDomains?,plugin?,active?}` | 201 `{ok:true,proxy}` | 400 `VALIDATION`、400 `CONFLICT`（`conflicts:[{type,port,existing,message}]`）、409 `DUPLICATE`、400 `LIMIT_EXCEEDED` |
| PUT `/api/port-manager/proxies/:type/:name` | 同上（`name` 不可改，改了 400） | 200 `{ok:true,proxy}` | 400 `VALIDATION`/`CONFLICT`/`NAME_IMMUTABLE`、404 `NOT_FOUND` |
| DELETE `/api/port-manager/proxies/:type/:name` | — | 200 `{ok:true}` | 404 `NOT_FOUND` |
| POST `/api/port-manager/check-ports` | JSON `{proxy:{...}, existingName?}` | 200 `{ok:true,hasConflicts,conflicts:[...]}` | 400 `VALIDATION` |
| POST `/api/port-manager/health-check/:type/:name` | — | 200 `{ok:true,data:{name,type,status,target,checkedAt,ms,httpStatus?,error?}}` | 404 `NOT_FOUND` |
| POST `/api/port-manager/health-check-all?type=` | query `type` 可选 | 200 `{ok:true,data:[...], truncated}` | 400 `TYPE_UNSUPPORTED` |
| GET `/api/port-manager/metadata` | — | 200 `{ok:true,metadata:{totalProxies,typeCounts,analysisTime,sourceFile}}` | 500 `DATA_CORRUPT` |

- **数据与格式兼容**：文件结构 `{common, proxies:{tcp:[],udp:[],http:[],https:[],stcp:[],xtcp:[],sudp:[],tcpmux:[]}, metadata:{total_proxies,type_counts,analysis_time,source_file}, other_sections:{}}` 原样保留；启动装载时补齐缺失类型桶、为缺 `active` 的代理补 `true`（与原 `PortDatabase._load_data` 一致，`database.py:16-30`）；每次写前 `_update_metadata` 语义（重算 `total_proxies`/`type_counts`/`analysis_time`，`source_file` 保留原值）；`common`/`other_sections` 只读保留原样、不参与校验、**不回显**；`dataFile` 不存在时 `setup` 用默认结构建文件（`writeJsonAtomic` 无 backup）；解析失败不覆盖、GET 报 `DATA_CORRUPT`、写操作 409（防覆盖损坏数据）。
- **字段校验（`VALIDATION`）**：`name` 1–64 字符、不含空白 `/` 与 `..` 与控制字符；`type` ∈ 8 类；`localIP` IPv4/IPv6/主机名 ≤45 字符（校验用 `new URL('http://'+ip)` 不可行 → 用正则 `^[A-Za-z0-9.:\-]{1,45}$` 且不含空格）；`localPort`/`remotePort` 1–65535 整数（`tcp/udp` 要求 `remotePort` 必填，`http/https` 要求 `customDomains` ≥1 条）；`customDomains` 数组 ≤20 项、每项 ≤253 字符且匹配 `^[A-Za-z0-9*._-]+$`；`plugin` 对象 JSON 序列化 ≤8192 字节；`active` 布尔；非法直接 400 不截断。
- **健康检查语义**：http/https 对 `localIP:localPort` 依 `healthPaths` 依次 GET（`redirect:'manual'`），任一返回 `status < 500` 即 `healthy`；tcp/udp 用 `node:net` `createConnection` 建连成功即 `healthy`（udp 因无连接语义 → 跳过探测返回 `unknown`，理由写入 `error`）；单次超时 `healthTimeoutMs`；结果字段 `status ∈ healthy|unhealthy|timeout|unknown|error`；全量检查按 `type` 过滤后取前 200 条（超出 `truncated:true`）、并发度 `healthConcurrency`、序号稳定（类型顺序 tcp→udp→http→https→stcp→xtcp→sudp→tcpmux，桶内保持文件顺序）。
- **页面**：`plugins-ui/port-manager/index.js`，`id:'port-manager'`、`title:'端口转发'`、`navTitle:'端口'`、`order:74`。
- **依赖关系**：无 `deps`；不被任何插件强依赖（`net-tunnel` 只读其数据文件）。

### 3.4 `port-panel`（P0，ESSENCE-002）

- **能力范围**：解析 `procPath` 下 `net/{tcp,tcp6,udp,udp6}`（IPv4 小端十六进制、IPv6 四字小端、状态码映射、inode），遍历 `<procPath>/<pid>/fd` 建 inode→pid、读 `comm`（回退 `/proc/<pid>/status` 的 `Name`）与 `status` 的 `Uid` 首字段；`includeHostProc` 且 `hostProcPath` 可读时合并宿主机视角按 `(protocol,family,address,port,pid,state)` 去重；`/etc/services` 反查 `service`；按 `port` 升序。
- **插件注册方式**：`plugins/port-panel/index.mjs`，`name:'port-panel'`，`deps:[]`，纯只读，无 `teardown` 资源。
- **`configSchema`**：`includeHostProc` boolean default `true`；`procPath` text default `/proc`；`hostProcPath` text default `/host/proc`；`servicesFile` text default `/etc/services`；`cacheMs` number default 3000, min 0, max 60000, step 500；`maxRows` number default 2000, min 100, max 10000, step 100；`maxPids` number default 2000, min 100, max 20000, step 100（`/proc/<pid>/fd` 遍历上限，超出按 pid 升序取前 `maxPids` 并在响应 `truncated:true`）。
- **对外方法**：`scan({force}?)` → `{ok:true, available, reason?, count, ports, sources, truncated, at}`；`available()`。`scan` 永不抛错；单飞（in-flight Promise 共享）+ `cacheMs` 内直接返回上次结果（同一 `at`）。
- **HTTP 接口**：`GET /api/port-panel/ports?refresh=1` → 200 `{ok:true, available, reason?, count, ports:[{protocol,family,port,address,state,pid,process,uid,inode,service,source}], sources:['/proc'|'/host/proc'|...], truncated, at}`；`refresh=1` 跳过缓存。无错误码（任何环境问题都落 200 + `available:false` + `reason`）。
- **降级（`reason` 枚举）**：`NO_PROC`（`procPath` 不存在/不是目录，Windows 走此分支）；`PROC_UNREADABLE`（`EACCES`/`EPERM` 读 `net/*` 全失败）；`EMPTY`（可读但 0 行，`available:true`）；`UNSUPPORTED`（`promises` 模块不可用等未知错误）。宿主视角读不到只记 `sources` 不含 `/host/proc`，不影响 `available`。
- **与既有能力边界**：不修改 `server.mjs:601-637` 的 `scanListeningPorts` 与 `/api/projects/ports*`；本插件不返回 `urls`/项目归属（那属项目页）。
- **页面**：`plugins-ui/port-panel/index.js`，`id:'port-panel'`、`title:'端口占用'`、`navTitle:'端口占用'`、`order:75`。
- **依赖**：`deps:[]`。

### 3.5 `music-playlist`（P0，ESSENCE-006）

- **能力范围**：扫描 `musicRoot` 下每个一级子目录 → 歌单 `{name:"<dir><playlistSuffix>", musics:[{name,url}]}`（`name` 为去扩展名文件名）；`musics` 只收扩展名命中 `audioExtensions` 的文件；`url = downloadBaseUrl + '?path=' + encodeURIComponent(相对 musicRoot 的 posix 路径)`；受控下载路由；状态查询。
- **插件注册方式**：`plugins/music-playlist/index.mjs`，`name:'music-playlist'`，`deps:[]`。**无持久化**（不写 `data/`），歌单实时生成（内存缓存 `cacheTtlMs`，默认 30000）。
- **`configSchema`**：`musicRoot` text default `""`（空=未配置）；`downloadBaseUrl` text default `""`（空=未配置；示例形态 `http://<host>:<port>/api/music-playlist/download`）；`playlistSuffix` text default `歌单`；`audioExtensions` text default `.mp3,.flac,.wav,.m4a,.aac,.ogg,.ape`（逗号分隔、大小写不敏感、空=收全部普通文件）；`maxDirs` number default 200, min 1, max 2000, step 1；`maxFilesPerDir` number default 1000, min 1, max 10000, step 1；`scanTimeoutMs` number default 10000, min 1000, max 60000, step 1000；`cacheTtlMs` number default 30000, min 0, max 600000, step 5000。
- **对外方法**：`listPlaylists({force}?)`、`status()`、`resolveDownload(relPath)` → `{ok:true, file, size, name}` | `{ok:false,error:{code}}`。
- **模块拆分（可单测，无测试后门）**：`plugins/music-playlist/scan.mjs` 导出纯异步函数 `scanPlaylists({ root, options, deadline })`：
  - `deadline` 为绝对毫秒时间戳，由调用方以 `Date.now() + scanTimeoutMs` 传入；`options = { playlistSuffix, audioExtensions, maxDirs, maxFilesPerDir, downloadBaseUrl }`；
  - 返回 `{ok:true, playlists, totals, truncated}` 或 `{ok:false, error:{code:'MUSIC_ROOT_UNSET'|'MUSIC_ROOT_NOT_FOUND'|'SCAN_TIMEOUT'}}`（`SCAN_TIMEOUT` 时不带 `playlists` 半成品）；
  - 在读取目录前、每处理一个子目录后、每个文件 `stat` 前检查 `Date.now() > deadline`，过期立即返回 `SCAN_TIMEOUT`；目录遍历用 `fs/promises` 并在每个子目录之间 `await setImmediate()` 让出事件循环；
  - 插件 `listPlaylists` 只负责：`pluginConfig` 合并默认（§3.2 第 10 条）→ 取缓存 → 调 `scanPlaylists({root, options, deadline: Date.now() + scanTimeoutMs})` → 映射 HTTP 状态码（`SCAN_TIMEOUT`→504、`MUSIC_ROOT_UNSET`/`MUSIC_ROOT_NOT_FOUND`→409）；HTTP 层不暴露 deadline/clock 参数（不做测试后门），超时行为由直接 import `scan.mjs` 的离线单测验证（AC-19）。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码（HTTP） |
|---|---|---|---|
| GET `/api/music-playlist/playlists?refresh=1` | — | 200 `{ok:true, playlists:[{name,musics:[{name,url}], truncated}], totals:{playlists,tracks}, truncated, scannedAt}` | 409 `MUSIC_ROOT_UNSET`、409 `MUSIC_ROOT_NOT_FOUND`、504 `SCAN_TIMEOUT`（整次扫描超 `scanTimeoutMs`，不返回半成品） |
| GET `/api/music-playlist/download?path=<相对路径>` | path 必填（相对 `musicRoot` 的 posix 或带 `\` 归一化） | 200 文件流（`Content-Type` 按扩展名，`Cache-Control: no-store`） | 400 `PATH_INVALID`（空/绝对路径/含 `..` 段/含 NUL）、400 `MUSIC_ROOT_UNSET`、403 `PATH_OUTSIDE`（`realpath` 不在 `musicRoot` 内，含符号链接）、404 `NOT_FOUND` |
| GET `/api/music-playlist/status` | — | 200 `{ok:true, configured, root, exists, downloadBaseUrlSet, playlists?（不扫描，仅 false）}` | — |

- **排序与截断规则**：目录名按 `localeCompare('zh-CN')` 升序后取前 `maxDirs`；目录内文件名同规则取前 `maxFilesPerDir`；任一截断置对应歌单 `truncated:true` 与顶层 `truncated:true`；空子目录不生成歌单（与原实现一致）；`totals.tracks` = 所有歌单曲目数之和。
- **安全边界**：`path` 先 `decodeURIComponent` → 拒绝绝对路径、盘符、含 `..` 段 → `path.resolve(musicRoot, rel)` → `realpath` 比较必须 `startsWith(realpath(musicRoot) + sep)`（`realpath` 对不存在文件返回 `NOT_FOUND` 前先判存在）；只允许 `GET`。
- **页面**：`plugins-ui/music-playlist/index.js`，`id:'music-playlist'`、`title:'歌单'`、`navTitle:'歌单'`、`order:76`。
- **依赖**：`deps:[]`。

### 3.6 `net-tunnel`（P1，ESSENCE-005 + ESSENCE-010）

- **能力范围**：五个可单独/组合执行的步骤：
  - `ports`：`portFile`（`port_datas.json`）→ 生成 `frpc.toml` 文本 + 写 `frpFile`；
  - `rathole`：`frpc.toml` → `rathole.toml` 文本 + 写 `ratholeFile`；
  - `lucky`：从 `rathole.toml`（含 `# url:` 注释约定）构造反代子规则并调用每个 Lucky 实例的开放 API 创建/更新主规则；
  - `onePanel`：把 `ratholeFile` 内容 `files/save` 到 `savePath`，再按容器列表 `containers/compose/operate` 依次 `up → stop → start`；
  - `fnos`：按容器名列表重启本机 Docker 容器（Unix socket HTTP `POST /containers/{name}/restart`）。
  - 另加「变更轮询」：`enabledWatch` 为真时由 `ctx.scheduler` 轮询 `portFile` 的 `mtimeMs+size+sha256`，变化则触发 `['ports','rathole','lucky','onePanel','fnos']` 全链（带冷却）。
- **零依赖 TOML 方案（DECISION-002）**：
  - **写**：`plugins/net-tunnel/toml.mjs` 提供 `stringifyToml(value)`，支持：顶层与嵌套表 `[a.b]`、数组表 `[[a.b]]`、点号键、字符串（双引号转义与其内 `#` 不转义）、数字、布尔、字符串/数字内联数组、注释行（生成时按模板加入 `# url:` 等约定注释）。输出确定（键顺序固定为 schema 顺序）。
  - **读**：`parseToml(text)` 只支持本模块生成子集：`#` 注释、`[table]`、`[[array.table]]`、`key = "str"|number|true|false|["a","b"]`；遇到其他语法（内联表 `{...}`、多行字符串、日期、数组表内联对象）返回 `{ok:false, error:{code:'TOML_UNSUPPORTED', line, message}}`。`rathole`/`lucky` 步骤读取上游文件时用它；读取外部手改的、含不支持语法的 TOML 时应明确报错（不静默丢配置）。
- **`configSchema`**：
  - `enabledWatch` boolean default `false`（变更轮询开关，默认关）；
  - `watchEveryMs` number default 30000, min 5000, max 3600000, step 5000；
  - `minChainIntervalMs` number default 60000, min 10000, max 3600000, step 10000（链冷却）；
  - `portFile` text default `data/port-manager/port_datas.json`；
  - `frpFile` text default `data/net-tunnel/frpc.toml`；
  - `ratholeFile` text default `data/net-tunnel/rathole.toml`；
  - `defaultBindStartPort` number default 65000, min 1024, max 65535, step 1；
  - `stepTimeoutMs` number default 15000, min 1000, max 120000, step 1000；
  - `luckyIntervalMs` number default 2000, min 0, max 30000, step 500（原实现固定 8s，可配）；
  - `luckiesJson` textarea default `[]`：JSON 数组，元素 `{id, baseUrl, ruleName, listenPort, enableTls, network, defaultProxy}`（`id` 用于拼 `.env` 键 `NET_TUNNEL_LUCKY_<ID>_TOKEN`：大写、非 `[A-Z0-9]` 转 `_`；`listenPort` 默认 80，`network` 默认 `tcp`，`defaultProxy` 默认 `127.0.0.1:5666`）；
  - `onePanelJson` textarea default `{}`：`{baseUrl, savePath, composeFile, containers:[]}`；
  - `dockerContainers` text default `""`（逗号分隔的本地容器名，`fnos` 步用）；
  - `dockerSocket` text default `/var/run/docker.sock`。
- **`.env` 键**：`NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`（只读键名，值由负责人填）；`EntranceCode` 固定 `base64('1panel')` 非密钥。**［更正 2026-12-19］** 值来源改为旧 fastapi 旧值、由主控/实现方不晚于 P1 开工迁入根 `.env`（键名可写痕迹，值只进根 `.env`，见 §13.1 未决 2）；`luckiesJson`/`onePanelJson`/`dockerContainers` 等非密钥参数由主控从旧 ini 转录进 `config.json`（见 §13.1 未决 3）。
- **对外方法**：`status()`、`runChain({steps?, dryRun?, trigger})`、`runStep(step,{dryRun})`、`resetWatchBaseline()`。`runStep` 返回 `{ok, step, dryRun, ms, error?:{code,message}, summary:{...}, preview?}`；`runChain` 串行执行（默认全 5 步），失败即停并把后续步骤标 `skipped:true`。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码 |
|---|---|---|---|
| GET `/api/net-tunnel/status` | — | 200 `{ok:true, available:true, config:{enabledWatch, watchEveryMs, ...（不含 token 值）}, watch:{lastMtimeMs,lastSize,lastHash8,lastCheckedAt,pendingChange,lastTriggeredAt,lastTriggerReason}, lastRun:{at,ok,dryRun,trigger,steps:[...]}}` | — |
| POST `/api/net-tunnel/run` | JSON `{steps?:['ports'|'rathole'|'lucky'|'onePanel'|'fnos'], dryRun?:boolean}` | 200 `{ok, run:{at, dryRun, trigger:'manual', ok, steps:[{step,ok,ms,skipped?,error?,summary,preview?}]}}`（步骤业务失败也 200，看 `ok` 与每步 `error.code`） | 400 `UNKNOWN_STEP`、400 `VALIDATION`、400 `MISSING_CONFIG`（`luckiesJson`/`onePanelJson` 解析失败或格式错）、409 `FILE_MISSING`（输入文件不存在）、409 `FILE_CORRUPT`（TOML 解析失败，`error.line`）、409 `BUSY`（同进程已有链在跑） |
| POST `/api/net-tunnel/steps/:step` | JSON `{dryRun?:boolean}` | 200 `{ok, result:{...}}` | 400 `UNKNOWN_STEP`、409 `FILE_MISSING/FILE_CORRUPT/BUSY` |
| POST `/api/net-tunnel/watch/reset` | — | 200 `{ok:true, watch}` | — |

  步骤级 `error.code` 枚举：`MISSING_CREDENTIAL`（缺 `.env` 键）、`MISSING_CONFIG`（实例配置不全）、`TIMEOUT`、`UPSTREAM_UNREACHABLE`、`UPSTREAM_HTTP_<status>`、`UPSTREAM_BAD_JSON`、`DOCKER_UNAVAILABLE`、`DOCKER_HTTP_<status>`、`UNSUPPORTED_PLATFORM`（Windows 上 `fnos` 步 `ok:true, skipped:true, summary.reason:'UNSUPPORTED_PLATFORM'`）、`TOML_UNSUPPORTED`。
- **步骤语义**：
  - `ports`：读 `portFile`（损坏 → 409 `FILE_CORRUPT`）；取 `proxies` 全部类型，过滤 `active === false`；展开 `other_sections` 的 `auth.*`/`transport.*` 为 `frp` 顶层点号键（保持原 `PortsConvert` 语义）；每个代理输出 `[[proxies]]` 表：`name/type/localIP/localPort/remotePort/customDomains/requestHeaders`；`requestHeaders` 非空时追加 `requestHeaders.set.x-from-where = "frp"`；`auth.token` 在 **dryRun 预览**里替换为 `"***"`（写文件时用真实值，不写 `common`/`metadata` 的 `analysis_time` 等运行字段）；`summary:{proxies: 生成条数, skipped: active=false 条数, bytes}`。
  - `rathole`：读 `frpFile`（TOML 子集）；只转 `tcp`/`udp`，跳过 `http/https/https2http`（计数 `skipped`）；服务名按原规则把中文块/标点转 `_zh_`、空格转 `_space_`；token 生成占位 `your_secret_token_<service_name>`；同 `local_addr` 的 http/tcp 合并规则沿用原实现（以 `local_addr`+`type` 去重，重复只留第一条并计数 `merged`）；服务端 bind 端口从 `defaultBindStartPort` 递增分配；输出文件头注释与 `noise` 模板注释按原模板结构生成（文本以本设计为准，不逐字复制原文件）；`summary:{services, skipped, merged, preview}`。
  - `lucky`：读 `ratholeFile`；每个 `luckiesJson` 实例读取 `NET_TUNNEL_LUCKY_<ID>_TOKEN`（缺 → `MISSING_CREDENTIAL`）；请求 `baseUrl` 携带 `openToken`（header 若配置则优先，否则 query，与原客户端二选一保持一致）；把 `# url:` 注释挂到对应服务的反代子规则；创建/更新主规则 `ruleName`；每次请求之间 `await` 可中止定时器 `luckyIntervalMs`；`dryRun` 不发请求，只返回将创建的子规则数；`summary:{instances: N, rulesCreated: N, subrules: N, requests: N}`。
  - `onePanel`：`onePanelJson` 校验（`baseUrl` 必填 → 缺 `MISSING_CONFIG`；缺 `savePath` → `MISSING_CONFIG`）；`token = md5("1panel"+apiKey+String(nowSec))`、头 `1Panel-Token/1Panel-Timestamp/EntranceCode`（`node:crypto` md5）；`files/save` 上传 `rathole` 文本；成功后按 `containers` 依次对每个容器调 `up/stop/start`（`containers/compose/operate`，`composeFile` 缺省 `savePath` 所在 compose 路径由配置给出，未给则只做 `files/save` 并在 summary 记 `restartSkipped:true`）；`summary:{saved, containers:[{name, ops:['up','stop','start']}]}`。
  - `fnos`：`process.platform === 'win32'` → `ok:true, skipped:true, reason:'UNSUPPORTED_PLATFORM'`；`dockerContainers` 为空 → `ok:true, skipped:true, reason:'NO_CONTAINERS'`；socket 不存在/不可连 → `DOCKER_UNAVAILABLE`；逐个 `POST /containers/{encodeURIComponent(name)}/restart`（Unix socket HTTP，无 body，期望 204；404 → `DOCKER_HTTP_404` 但继续下一个；`summary:{restarted:[] , failed:[{name,status}]}`）；不因单容器失败中断其它容器。
- **变更轮询**：`scheduler.register({id:'netTunnel.watch', every: watchEveryMs, tier:'low', timeout: 10000, jitter: 0.05, enabled: enabledWatch, run})`；`run` 计算 `stat.size` + `mtimeMs`；`size ≤ 2MB` 时算 `sha256`（同步读在小文件上可接受，>2MB 仅用 `mtimeMs+size`），与上次不同 → 若距上次触发 < `minChainIntervalMs` 则置 `pendingChange:true`（不触发）；否则置 `lastTriggeredAt` 并异步启动 `runChain({trigger:'watch'})`（不 await 整链，链自身有 `BUSY` 互斥）；每次观察结果写 `data/net-tunnel/state.json`（走 store 原子写，`backup:false`，最多每 `watchEveryMs` 一次写入，文件大小 ≤ 4KB）。冷却结束后下一轮若 `pendingChange` 为真补跑一次。`resetWatchBaseline` 重新记录当前指纹，不触发链。
- **数据**：`data/net-tunnel/state.json` `{version:1, watch:{lastMtimeMs,lastSize,lastHash,lastCheckedAt,pendingChange,lastTriggeredAt}, lastRun:{at,dryRun,trigger,ok,steps:[{step,ok,ms,error?,summary}]}}`（`steps` 不含 `preview` 全文，仅保留前 500 字符）；生成的 `frpFile`/`ratholeFile` 含 `auth.token`/token 占位，需加入 `.gitignore`（§7）。
- **反馈（无页面）**：`POST /api/net-tunnel/run` 响应、`GET /api/net-tunnel/status`、`GET /api/health.scheduler` 中 `netTunnel.watch` 的 `runs/failures/lastError`、`GET /api/logs`（`netTunnel` 日志 meta 只含步骤名、耗时、错误码，不含 token）。
- **依赖**：`deps:[]`；配置提示中注明 `portFile` 应与 `config.plugins['port-manager'].dataFile` 保持一致（默认值已一致）。

### 3.7 `password-manager`（P2，ESSENCE-003）与 `password-mcp`（P2，ESSENCE-004）

**`password-manager`**
- **能力范围**：vault setup/unlock/lock（主密钥仅驻内存、session token 带 TTL）、分组 CRUD、条目 CRUD + reveal、健康/就绪检查、页面；数据兼容既有 `vault.db`（字节级）。
- **插件注册方式**：`plugins/password-manager/index.mjs`，`name:'password-manager'`，`deps:[]`；`setup(ctx)` 不抛错：探测 `await import('node:sqlite')` 成功且 `dbFile` 可打开 → `available:true`；否则 `available:false, reason:'NODE_SQLITE_UNAVAILABLE'|'DB_OPEN_FAILED'`（`setup` 返回 API 对象，路由按 `available` 决定 503）；`teardown` 清空内存主密钥与会话、关闭 DB。
- **加密兼容（DECISION-003，逐字节）**：
  - `crypto.scrypt(passwordUtf8, base64urlDecode(kdf_salt), 32, { N: 131072, r: 8, p: 1, maxmem: 256*1024*1024 })`；
  - `createCipheriv('aes-256-gcm', key, iv12)`，`iv = randomBytes(12)`，`cipher.setAAD(Buffer.from('item:'+itemId, 'utf8'))`，密文与 16B tag 取 `cipher.getAuthTag()`；
  - 信封 `v1:<iv_b64url>.<ct_b64url>.<tag_b64url>`（无填充 base64url = `Buffer.toString('base64url')`）；
  - `meta` 键 `kdf_salt`（16B base64url）、`master_verifier_challenge`（32B base64url 随机 challenge）、`master_verifier`（`encrypt(challenge, key, 无 AAD)`）；`unlock` 用 verifier 解密验密码，GCM 验签失败 → 401 `BAD_PASSWORD`；
  - 表结构严格按 `V:/fastapi/app/password_manager/schema.sql`（列名含拼写 `metrica`；时间字段 `strftime('%Y-%m-%dT%H:%M:%fZ','now')` 对应 JS 生成同格式 ISO 字符串 `new Date().toISOString()`（毫秒 3 位）写入）；
  - 连接参数：`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;` 并执行 `schema.sql` 的幂等 `CREATE TABLE/INDEX IF NOT EXISTS`；
  - 写入用进程内互斥队列（同 `DB_LOCK` 语义，一次只跑一个写事务；读也在同一队列内串行，保证与 WAL 下单连接行为一致）；主密钥不会写到磁盘或日志；`lock` 时把内存里的 key Buffer `fill(0)` 并清会话表；
  - 会话：`token = randomBytes(32).toString('base64url')`，`expiresAt = now + sessionTtlSeconds*1000`，内存 `Map<token, expiresAt>`，校验用 `crypto.timingSafeEqual`（长度不等直接 false），过期即 401。会话逻辑拆为独立模块 `plugins/password-manager/session.mjs`：导出工厂 `createSessionStore({ ttlMs, now = () => Date.now() })` → `{ mint(), verify(token), revoke(token), refresh(token), sweep(), clear() }`；`mint()` 返回 `{token, expiresAt(ISO 字符串), ttlMs}`；`verify` 判定 `now() >= expiresAtMs` 即过期返回 false；`refresh` 把该 token 的 `expiresAtMs` 置为 `now() + ttlMs` 并返回新 `{expiresAt, ttlMs}`；`sweep()` 删除全部过期会话；`clear()` 清空。生产代码使用默认 `now`，单测注入可控 `now`（AC-33）；`auth/lock` 与 `teardown` 调 `clear()`；`sessionSweep` job 调 `sweep()`。
- **`configSchema`**：`dbFile` text default `data/password-manager/vault.db`；`sessionTtlSeconds` number default 43200, min 300, max 604800, step 60。
- **`.env` 键**：`PASSWORD_MANAGER_MASTER_PASSWORD`（setup 门禁；未设置时 `POST auth/setup` 返回 403 `SETUP_LOCKED`；已设置时请求体 `masterPassword` 必须与之常时比较相等，否则 403 `FORBIDDEN`）。**［更正 2026-12-19］** 值由主控/实现方按旧 fastapi 同名键的旧值迁入根 `.env`（P2 开工前，§13.1 未决 2）；键名可写进痕迹，值只进根 `.env`，不写进 `.workflow/` 痕迹与 README/docs。
- **对外方法**：`status()` → `{available, reason?, configured, unlocked, runtime:{sqlite:boolean}}`；`setup(password)`、`unlock(password)`、`lock()`；`listGroups()`、`createGroup({name,description})`、`updateGroup(id,{name?,description?})`、`deleteGroup(id)`；`listItems({groupId}?)`、`getItem(id,{reveal})`、`createItem({groupId,name,value,metrica})`、`updateItem(id,{groupId?,name?,value?,metrica?})`、`deleteItem(id)`；供 `password-mcp` 用：`listItemsForMcp()`、`revealItemForMcp(id)`（内部先查 `unlocked`，未解锁返回 `VAULT_LOCKED`）。所有方法返回结果对象不抛异常。
- **HTTP 接口边界**（前缀 `/api/password-manager/`；响应信封 `{ok:true,...}` / `{ok:false,error:{code,message}}`；除 `auth/*` 与 `healthz/readyz` 外都要 `Authorization: Bearer <sessionToken>`）。**鉴权顺序固定**：① `available:false` → 503 `RUNTIME_UNAVAILABLE`；② Bearer 会话缺失/无效/过期 → 401 `UNAUTHORIZED`；③ 主密钥不在内存（未解锁）→ 428 `VAULT_LOCKED`。`auth/lock` 同时清空全部会话并把主密钥清零，因此 `lock` 之后携带旧 token 的任何受保护路由必为 401；428 只出现在「会话/令牌仍有效但主密钥不在内存」的情形（本插件 HTTP 侧仅残留在 `lock` 与请求并发的竞态窗口；对外稳定可测的 428 通路是 `password-mcp` 用 MCP token 调 `get_token`，见 AC-34）：

| 方法/路径 | 请求 | 成功响应 | 错误码（HTTP） |
|---|---|---|---|
| POST `/api/password-manager/auth/setup` | `{masterPassword}` | 201 `{ok:true,configured:true,session:{token,expiresAt,ttlMs}}` | 503 `RUNTIME_UNAVAILABLE`、403 `SETUP_LOCKED`、403 `FORBIDDEN`、409 `ALREADY_CONFIGURED`、400 `WEAK_PASSWORD`（<8）/`VALIDATION` |
| POST `/api/password-manager/auth/unlock` | `{password}` | 200 `{ok:true,unlocked:true,session:{token,expiresAt,ttlMs}}` | 503 `RUNTIME_UNAVAILABLE`、409 `NOT_CONFIGURED`、401 `BAD_PASSWORD`、400 `WEAK_PASSWORD`/`VALIDATION` |
| POST `/api/password-manager/auth/lock` | 可带 Bearer（撤销该 token） | 200 `{ok:true,locked:true}` | 503 `RUNTIME_UNAVAILABLE` |
| GET `/api/password-manager/healthz` | — | 200 `{ok:true,status:'ok'}` | — |
| GET `/api/password-manager/readyz` | — | 200 `{ok:true,ready:true,configured,unlocked,runtime:{sqlite:true}}` | 503 `{ok:false,error:{code:'NOT_READY',message}, ready:false, configured, unlocked, runtime:{sqlite:boolean}, reason?}` |
| GET `/api/password-manager/groups` | Bearer | 200 `{ok:true,groups:[{id,name,description,itemCount,createdAt,updatedAt}]}` | 401 `UNAUTHORIZED`、503 `RUNTIME_UNAVAILABLE` |
| POST `/api/password-manager/groups` | Bearer + `{name,description?}` | 201 `{ok:true,group}` | 400 `VALIDATION`、409 `GROUP_NAME_CONFLICT` |
| PUT `/api/password-manager/groups/:id` | Bearer + `{name?,description?}` | 200 `{ok:true,group}` | 400 `VALIDATION`、404 `GROUP_NOT_FOUND`、409 `GROUP_NAME_CONFLICT` |
| DELETE `/api/password-manager/groups/:id` | Bearer | 200 `{ok:true}`（级联删条目） | 404 `GROUP_NOT_FOUND` |
| GET `/api/password-manager/groups/:id/items` | Bearer | 200 `{ok:true,items:[...]}` | 404 `GROUP_NOT_FOUND` |
| POST `/api/password-manager/groups/:id/items` | Bearer + `{name,value,metrica?}` | 201 `{ok:true,item}`（view 不含 value） | 400 `VALIDATION`、404 `GROUP_NOT_FOUND`、409 `ITEM_NAME_CONFLICT` |
| GET `/api/password-manager/items` | Bearer，query `groupId` 可选 | 200 `{ok:true,items:[{id,groupId,name,metrica,hasValue:true,createdAt,updatedAt}]}` | 401 `UNAUTHORIZED` |
| GET `/api/password-manager/items/:id?reveal=true\|1` | Bearer | 200 `{ok:true,item}`（`reveal` 时含 `value`） | 404 `NOT_FOUND`、428 `VAULT_LOCKED`、500 `CRYPTO_AUTH_FAILED`/`CRYPTO_MALFORMED` |
| GET `/api/password-manager/items/:id/value` | Bearer | 200 `{ok:true,id,value}` | 同 GET item revealed |
| PUT `/api/password-manager/items/:id` | Bearer + `{groupId?,name?,value?,metrica?}`（未知键 → 400） | 200 `{ok:true,item}` | 400 `VALIDATION`、404 `NOT_FOUND`/`GROUP_NOT_FOUND`、409 `ITEM_NAME_CONFLICT`、428 `VAULT_LOCKED` |
| DELETE `/api/password-manager/items/:id` | Bearer | 200 `{ok:true}` | 404 `NOT_FOUND` |
| POST `/api/password-manager/session/refresh`（新增便利端点） | Bearer | 200 `{ok:true,session:{expiresAt,ttlMs}}`（当前 token 续期） | 401 `UNAUTHORIZED` |

- **字段限制（`VALIDATION`，不截断）**：`masterPassword` 长度 8–256；分组 `name` 1–64、`description` ≤500；条目 `name` 1–100、`value` UTF-8 字节 ≤8192（>8192 → 400 且不落库）、`metrica` 为字符串或 `null`、序列化后 ≤2048 字节；`groupId`/条目 id 为 UUIDv4 字符串格式（非 UUID → 404/400）。限制只作用于写入，读旧数据不校验（不破坏存量）。
- **数据**：`data/password-manager/vault.db`（+ `-wal`/`-shm`，由 SQLite 自管）；备份策略：写入前把 `vault.db` 三件套复制到 `.tmp/backups/data/vault-<yyyymmdd-hhmmss>.db`（仅当文件存在且距上次备份 ≥ 300s，最多留 10 份；SQLite 热备份用 `VACUUM INTO` 到临时路径后 `rename`，避免直接 `copyFileSync` 拷到不一致快照）；备份路径不含明文（密文库本就加密）。
- **调度**：`scheduler.register({ id:'passwordManager.sessionSweep', every: 300000, tier:'low', timeout: 5000, run: () => 清理过期会话 })`。
- **页面**：`plugins-ui/password-manager/index.js`，`id:'password-manager'`、`title:'密码库'`、`navTitle:'密码'`、`order:77`。
- **依赖**：`deps:[]`。

**`password-mcp`（只读 MCP 能力暴露，DECISION-003）**
- **插件注册方式**：`plugins/password-mcp/index.mjs`，`name:'password-mcp'`，`deps:['password-manager']`；`setup` 不抛错；`ready(ctx)` 里记录 `pm = ctx.plugins.get('password-manager')`（不在 setup 取非 deps 插件，符合 `docs/08-lifecycle.md`）；`getTokenEnabled` 默认 true。
- **不接触主密钥**：`password-mcp` 自身不 `import` `node:crypto` 做任何加解密、不打开 DB；`listGroups`/`listItems` 只调 `pm.listGroups()/pm.listItemsForMcp()`（无 value 字段）；`getToken` 只调 `pm.revealItemForMcp(id)`。
- **`.env` 键**：`PASSWORD_MANAGER_MCP_TOKEN`（未设置 → 所有 `/api/password-mcp/*` 请求 503 `MCP_TOKEN_UNSET`，不默认放开）。**［更正 2026-12-19］** 值由主控/实现方按旧 `MCP_BACKEND_TOKEN` 的旧值迁入根 `.env`（P2 开工前，§13.1 未决 2）；键名可写进痕迹，值只进根 `.env`。
- **`configSchema`**：`getTokenEnabled` boolean default `true`；`rateLimitPerMinute` number default 30, min 1, max 600, step 1（仅 `get_token` 计数，进程内固定 1 分钟滑动窗口）。
- **对外方法**：`listGroups({bearer})`? 不——鉴权在 `server.mjs` 路由层完成（把 `Authorization` 头传给 `verifyBearer(header)` 由插件按常时比较校验）；插件方法：`verifyBearer(headerValue)`、`listGroups()`、`listItems()`、`getToken({id?, group?, name?})`、`status()`。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码（HTTP） |
|---|---|---|---|
| GET `/api/password-mcp/health` | 无 | 200 `{ok:true, enabled:getTokenEnabled, unlocked}` | 503 `MCP_TOKEN_UNSET`（未配置 token 时；健康接口也需 token？**否**：`health` 不校验 bearer，只返回 `{ok:true, tokenConfigured:boolean}`） |
| GET `/api/password-mcp/list_groups` | `Authorization: Bearer <PASSWORD_MANAGER_MCP_TOKEN>` | 200 `{ok:true, groups:[{id,name,description,itemCount}]}` | 401 `UNAUTHORIZED`、503 `RUNTIME_UNAVAILABLE`（password-manager 不可用/未装载） |
| GET `/api/password-mcp/list_items` | 同上，query `group` 可选（按分组名或 id 过滤） | 200 `{ok:true, items:[{id,groupId,name,metrica}]}`（**永不含 value**） | 401、404 `GROUP_NOT_FOUND`、503 `RUNTIME_UNAVAILABLE` |
| GET `/api/password-mcp/get_token?id=` 或 `?group=&name=` | 同上 | 200 `{ok:true, id, name, value}` | 400 `VALIDATION`（两种定位方式都缺或多给）、401、403 `GET_TOKEN_DISABLED`、404 `NOT_FOUND`、428 `VAULT_LOCKED`、429 `RATE_LIMITED`、503 `RUNTIME_UNAVAILABLE` |

- **依赖**：`deps:['password-manager']`（停用 `password-manager` 时被 `checkToggle` 挡住，提示先停 `password-mcp`）。

### 3.8 `stock-analysis`（P3，ESSENCE-009）

- **能力范围**：A 股/ETF 代码的技术指标计算（MA5/MA10/MA20、EMA12/EMA26、MACD(12,26,9) 的 DIF/DEA/HIST、RSI14、BOLL(20,2)）、确定性评分（§5 规则）、AI 分析（DSH headless）。数据全部来自既有插件：`market-kline.daily(symbol, days)` 与 `market-quote.quotes([symbol])`、可选 `news.stock(code)`；雪球不新增端点（复用现有 `xueqiuGet`，本插件不直接调，避免新数据源）。**不做**：流式、多市场（HK/US/LOF）分支、akshare/pysnowball、独立数据抓取。
- **插件注册方式**：`plugins/stock-analysis/index.mjs`，`name:'stock-analysis'`，`deps:['market-kline','market-quote']`；纯函数拆分：`plugins/stock-analysis/indicators.mjs`（`toSymbol(code)`、`calcIndicators(rows)`、`calcScore(indicators, closes, options)`）与 `plugins/stock-analysis/prompt.mjs`（AI 提示词构造）；`ready(ctx)` 取 `news`（可选）。
- **代码归一**：`toSymbol(input)`：`^(sh|sz|bj)\d{6}$` 小写直接用；6 位数字按既有规则（920→bj；6/9→sh；0/2/3→sz；4/8→bj；5→sh；1[5-8]→sz；11→sh；12→sz），与 `server.mjs:1169-1215 normalizeAssetCode` 一致；非 6 位/带前缀非 6 位 → 400 `CODE_INVALID`。
- **指标口径（输入 `rows` 为 `{date,open,close,high,low}` 升序序列）**：
  - `MA(n) = 最近 n 根 close 算术平均`，保留 4 位小数；
  - `EMA(n)`：首值取第 1 根 close，`EMA_t = close_t * k + EMA_{t-1} * (1-k)`，`k = 2/(n+1)`；`DIF = EMA12 - EMA26`，`DEA = DEA_{t-1} * 8/10 + DIF_t * 2/10`（DEA 首值取首个 DIF），`HIST = (DIF - DEA) * 2`；
  - `RSI14`：Wilder 平滑，`gain/loss` 初始取前 14 个差值平均，之后 `avg = (avg*13 + cur)/14`，`RSI = 100 - 100/(1+avgGain/avgLoss)`（`avgLoss === 0` → 100；都 0 → 50）；保留 2 位；
  - `BOLL(20,2)`：`MID = MA20`，`STD = 20 根 close 的总体标准差`，`UPPER = MID + 2*STD`，`LOWER = MID - 2*STD`；保留 4 位；
  - 有效数据不足 30 根 → `INSUFFICIENT_DATA`（不返回半成品指标）。
- **评分规则（本设计自定义，非照抄上游）**：4 项各 25 分，总分 0–100 整数：
  1. 趋势（25）：`MA5 > MA20` 得 25；否则 `MA5 > MA10` 得 12；否则 0；
  2. RSI（25）：`RSI14 ∈ [50,70]` 得 25；`[40,50)` 或 `(70,80]` 得 12；其余 0；
  3. MACD（25）：`DIF > DEA 且 HIST > 0` 得 25；`DIF > DEA` 得 12；否则 0；
  4. 动量（25）：近 20 日涨幅 `pct20 = (close_last/close_{-20} - 1)*100`：`[0,15]` 得 25；`(15,30]` 或 `[-5,0)` 得 12；其余 0。
  - 评级：`score ≥ scoreBuyThreshold` → `bullish`；`score ≤ scoreSellThreshold` → `bearish`；否则 `neutral`（阈值可配，保存时要求 `sell < buy`）；
  - 返回 `{total, parts:{trend,rsi,macd,momentum}, rating}`。
- **`configSchema`**：`klineDays` number default 120, min 20, max 500, step 10；`scoreBuyThreshold` number default 70, min 0, max 100, step 1；`scoreSellThreshold` number default 40, min 0, max 100, step 1；`cacheTtlMs` number default 300000, min 0, max 3600000, step 30000（指标结果按 `symbol:klineDays` 缓存）；`aiEnabled` boolean default `true`；`aiMaxRows` number default 30, min 5, max 120, step 5（AI 提示词里最多放最近 N 根 K 线摘要）。
- **对外方法**：`technical(code)`、`score(code)`、`analyze(code,{ai})`、`aiAnalyze({code,mode,compareWith})`、`status()`。单飞：同一 `code` 的 `analyze` 并发共享同一 Promise。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码 |
|---|---|---|---|
| GET `/api/stock-analysis/technical?code=` | `code` 必填 | 200 `{ok:true, code, symbol, name?, asOf, bars, indicators:{ma5,ma10,ma20,ema12,ema26,rsi14,macd:{dif,dea,hist},boll:{upper,mid,lower}}}` | 400 `CODE_INVALID`、200 `{ok:false,error:{code:'INSUFFICIENT_DATA'}}`（不足 30 根）、200 `{ok:false,error:{code:'DATA_UNAVAILABLE'}}`（K 线全空）、400 `PLUGIN_UNAVAILABLE`→由 `market-kline` 缺失时 `setup` 已被 blocked |
| GET `/api/stock-analysis/score?code=` | 同上 | 200 `{ok:true, code, symbol, score, rating, thresholds:{buy,sell}}` | 同 technical |
| GET `/api/stock-analysis/analyze?code=&ai=0\|1` | `ai` 默认 0；`ai=1` 时要求 `config.dsh.ask.enabled !== false` | 200 `{ok:true, code, symbol, quote:{price,changePct,at}, indicators, score, news?:[{title,time,url}], ai?:{ok:true,text,ms}\|{ok:false,error:{code,message}}}` | 400 `CODE_INVALID`、403 `AI_DISABLED`（`ai=1` 且 AI 关闭）、200 `{ok:false,error:{code:'INSUFFICIENT_DATA'\|'DATA_UNAVAILABLE'}}` |
| POST `/api/stock-analysis/ai` | JSON `{code, mode:'analyze'\|'compare'\|'sentiment', compareWith?:string[]}` | 200 `{ok:true, code, mode, text, ms}` | 400 `CODE_INVALID`/`MODE_INVALID`、403 `AI_DISABLED`、502 `AI_FAILED`（DSH 失败/超时，`error.message` 为 `lib/ai.mjs` 的 code 摘要）、429 `AI_BUSY`（AI 队列满 `maxQueue`） |
| GET `/api/stock-analysis/status` | — | 200 `{ok:true, aiEnabled, aiAvailable:config.dsh.ask.enabled!==false, cached:number}` | — |

- **AI 复用**：`aiAnalyze` 调 `lib/ai.mjs` 的 `runHeadless(prompt, config)`（`config.dsh.ask` 决定 profile/patch/timeout）；不碰任何 AI key；prompt 只含指标/评分/新闻标题摘要与最近 `aiMaxRows` 根 K 线（截断到 4000 字符）；`sentiment` 用 `news.stock` 近期新闻标题 + 指标；`compare` 最多 3 个代码（>3 → 400 `VALIDATION`）。
- **无页面**（本 FLOW 不提供 UI，消费入口为 HTTP 与 `gp` 页面「分析」切页、`/api/ask` 技能）。
- **依赖**：`deps:['market-kline','market-quote']`；`news` 通过 `ctx.plugins.get('news')` 可选获取。

### 3.9 `gp-ledger`（**P4 最后阶段**，ESSENCE-008，基板复用）

- **定位**：把 gp 的「模拟账户 + 交易 + 持仓 + 绩效」落成单一插件；**全部行情来自 `market-quote` 基板**，不建股票表、不抓数据源、不做用户系统。
- **能力范围**：单账户账本（初始资金来自配置、现金、持仓、成交明细、每日快照、总资产/盈亏/收益率）；买卖下单（按现价成交，扣手续费，校验手数/现金/持仓/单票占比/持仓数上限）；重置；定时快照。
- **插件注册方式**：`plugins/gp-ledger/index.mjs`，`name:'gp-ledger'`，`deps:['market-quote']`（报价基板）；纯函数拆分 `plugins/gp-ledger/apply.mjs`：`applyOrder(ledger, {price, quote}, {side, code, name, qty}, options)`、`markToMarket(ledger, quotes)`（可离线单测）；`teardown` 注销 `gpLedger.snapshot`。
- **`.env` 键**：无（不引新密钥）。
- **`configSchema`**：`dataFile` text default `data/gp/ledger.json`；`initialBalance` number default 100000, min 1000, max 100000000, step 1000；`feeRate` number default 0.0003, min 0, max 0.01, step 0.0001；`minFee` number default 5, min 0, max 100, step 1；`lotSize` number default 100, min 1, max 1000, step 1；`maxPositionPct` number default 30, min 0, max 100, step 1；`maxPositions` number default 20, min 1, max 100, step 1；`maxTradesStored` number default 2000, min 100, max 20000, step 100；`snapshotEveryMs` number default 21600000（6h），min 300000, max 86400000, step 300000。
- **数据模型**（`data/gp/ledger.json`，`version:1`）：
  ```json
  {
    "version": 1,
    "account": { "initialBalance": 100000, "cash": 100000, "createdAt": "<ISO>", "resetCount": 0 },
    "positions": { "sh600519": { "code": "sh600519", "name": "贵州茅台", "qty": 100, "avgCost": 1500.1234, "lastPrice": 1502.0, "lastPriceAt": "<ISO>" } },
    "trades": [ { "id": "<uuid>", "at": "<ISO>", "side": "buy|sell", "code": "sh600519", "name": "贵州茅台", "qty": 100, "price": 1500.0, "amount": 150000.0, "fee": 45.0, "cashAfter": 84955.0 } ],
    "snapshots": [ { "date": "2026-12-18", "totalAssets": 100000.0, "cash": 100000.0, "marketValue": 0.0 } ],
    "truncated": false,
    "updatedAt": "<ISO>"
  }
  ```
  写入走 `withFileLock` + `writeJsonAtomic(..., {backup:true, backupDir: ctx.backupDir})`。
- **交易规则（确定性）**：`symbol = toSymbol(code)`（同 §3.8 规则）；`qty` 必须为正整数且是 `lotSize` 的整数倍；成交价取 `market-quote.quotes([symbol])[0].price`（无价 → 409 `QUOTE_UNAVAILABLE`）；`amount = round(price*qty, 2)`；`fee = round(max(amount*feeRate, minFee), 2)`；买入：`amount + fee ≤ cash` 否则 400 `INSUFFICIENT_CASH`；买入后该标的市值占比 `(持仓市值 + amount) / 总资产`（总资产 = 变动后现金 + 持仓市值，按成交价估值）> `maxPositionPct%` → 400 `POSITION_LIMIT`；持仓数（新增标的且已有持仓数 ≥ `maxPositions`）→ 400 `MAX_POSITIONS`；买入后 `avgCost = round((旧avgCost*旧qty + amount + fee) / 新qty, 4)`、`qty +=`；卖出：`qty ≤ 持仓.qty` 否则 400 `INSUFFICIENT_POSITION`；`cash += amount - fee`；`qty -= `，清零则删除该持仓；`avgCost` 卖出不变；不做 T+1（与原实现一致）；`trades` 超过 `maxTradesStored` 丢弃最旧并置 `truncated:true`；`positions` 的 `lastPrice` 在每次 `account()` 查询时用最新报价刷新（不落盘，除非 `snapshot` 时落盘）；估值缺价时用 `avgCost` 并标 `priced:false`（不把缺失价当 0）。
- **绩效**：`totalAssets = cash + Σ(qty * lastPrice)`；`pnl = totalAssets - initialBalance`；`pnlPct = pnl / initialBalance * 100`（保留 2 位）；`performance({days})` 返回 `snapshots` 最近 `days` 天 + 当前估值点，空则只有当前点。
- **对外方法**：`account()`、`order({side,code,qty})`、`trades({limit,offset})`、`performance({days})`、`reset({confirm})`、`snapshot()`、`status()`。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码 |
|---|---|---|---|
| GET `/api/gp/account` | — | 200 `{ok:true, account:{initialBalance,cash,marketValue,totalAssets,pnl,pnlPct,positions:[{code,name,qty,avgCost,lastPrice,priced,value,pnl,pnlPct}],updatedAt}}` | —（报价缺失不报错，`priced:false`） |
| POST `/api/gp/order` | JSON `{side:'buy'\|'sell', code, qty}` | 200 `{ok:true, trade, account:{cash,totalAssets}}` | 400 `VALIDATION`、400 `CODE_INVALID`、400 `INSUFFICIENT_CASH`、400 `INSUFFICIENT_POSITION`、400 `POSITION_LIMIT`、400 `MAX_POSITIONS`、409 `QUOTE_UNAVAILABLE`、409 `BUSY` |
| GET `/api/gp/trades?limit=&offset=` | `limit` 1–200 默认 20，`offset` ≥0 | 200 `{ok:true, total, trades:[...], truncated}` | 400 `VALIDATION` |
| GET `/api/gp/performance?days=` | `days` 1–365 默认 30 | 200 `{ok:true, points:[{date,totalAssets,pnlPct}], summary:{totalAssets,pnl,pnlPct,trades}}` | 400 `VALIDATION` |
| POST `/api/gp/reset` | JSON `{confirm:true, initialBalance?}` | 200 `{ok:true, account}`（写前备份；`initialBalance` 缺省用配置值，给定则 1000–100000000） | 400 `VALIDATION`（缺 `confirm:true`）、409 `BUSY` |
| GET `/api/gp/status` | — | 200 `{ok:true, available:true, updatedAt, positions:number, lastSnapshotAt}` | — |

- **调度**：`scheduler.register({ id:'gpLedger.snapshot', every: snapshotEveryMs, tier:'low', timeout: 30000, jitter: 0.1, run: () => snapshot() })`；`snapshot()` 用当前报价算总资产，按自然日（`YYYY-MM-DD`，本地时区）覆盖写当日快照，保留最近 365 天；首次快照在 `ready` 后的首个 job tick（不额外定时器）。
- **退避**：`quote` 缺失时 `snapshot` 跳过并抛 `new Error('quote unavailable')` 让 scheduler 记 failures 并退避，不写错账。
- **依赖**：`deps:['market-quote']`。

### 3.10 `gp-strategy`（**P4 最后阶段**，ESSENCE-008 规则+流程图统一，基板复用）

- **定位**：把 gp 的「规则 CRUD + 节点连线执行」与「流程图 CRUD + 执行 + 样例 + 节点类型」统一为**策略图**（`kind:'rule'` 为只含条件/输出的简陋图，`kind:'flowchart'` 为完整图）；执行只读写自己的工作区数据，行情与 AI 全部走基板插件。**不迁 `random` 模拟**：每个节点类型给出确定性、可测语义（见下表）。
- **插件注册方式**：`plugins/gp-strategy/index.mjs`，`name:'gp-strategy'`，`deps:['market-quote']`（执行引擎需要报价；`notify`、`news`、`market-kline` 在 `ready` 里经 `ctx.plugins.get(name)` 判空可选使用；AI 节点直调 `lib/ai.mjs`，不依赖 `stock-analysis`）；纯函数拆分 `plugins/gp-strategy/engine.mjs`：`validateGraph(graph, limits)`、`executeGraph(graph, input, deps)`（可离线单测）。
- **`.env` 键**：无。
- **`configSchema`**：`dataFile` text default `data/gp/strategies.json`；`maxNodes` number default 30, min 1, max 100, step 1；`maxEdges` number default 60, min 1, max 200, step 1；`maxCandidates` number default 50, min 1, max 200, step 1；`maxExecutionsStored` number default 50, min 5, max 200, step 5；`autoRun` boolean default `false`；`autoRunEveryMs` number default 300000, min 60000, max 86400000, step 60000；`execTimeoutMs` number default 120000, min 5000, max 600000, step 1000。
- **数据模型**（`data/gp/strategies.json`，`version:1`）：
  ```json
  {
    "version": 1,
    "strategies": [
      { "id": "<uuid>", "name": "放量突破筛选", "description": "", "kind": "flowchart", "active": true,
        "graph": { "nodes": [ { "id": "n1", "type": "data_source", "name": "自选池", "order": 1, "config": { "source": "watchlist" } } ],
                   "edges": [ { "id": "e1", "from": "n1", "to": "n2", "condition": "always" } ] },
        "createdAt": "<ISO>", "updatedAt": "<ISO>" } ],
    "executions": [ { "id": "<uuid>", "strategyId": "<uuid>", "at": "<ISO>", "trigger": "manual|auto|dryRun", "status": "ok|partial|failed|skipped", "ms": 123, "steps": [ { "nodeId": "n1", "type": "data_source", "status": "ok", "ms": 50, "summary": "候选 12 只" } ] } ],
    "updatedAt": "<ISO>"
  }
  ```
  `executions` 只留最近 `maxExecutionsStored` 条。
- **节点类型与确定性语义**（原 8 类全部保留，去掉模拟）：

| 节点类型 | config | 输入 | 行为（确定性） | 输出 |
|---|---|---|---|---|
| `data_source` | `{source:'watchlist'\|'codes', codes?:[]}` | 无 | `watchlist`：取 `config.market` 的自选代码（`stocks`+`etfs`+`bonds` 的 `code`，去重，截断到 `maxCandidates`）；`codes`：用户给定代码（≤`maxCandidates`，超出 400 `TOO_LARGE`） | `[{code,name?,price,changePct,prevClose}]`（报价来自 `market-quote.quotes`，无价条目保留但 `price:null`） |
| `filter` | `{field:'price'\|'changePct', min?, max?}`（至少一个边界） | 任意数组 | 保留字段为有限数且落在 `[min,max]` 内的条目（缺价不通过） | 同结构数组 |
| `custom_rule` | `{field, op:'gt'\|'gte'\|'lt'\|'lte', value}` | 数组 | 按 `op` 过滤 | 同结构数组 |
| `condition` | `{field, op, value}` | 数组 | 按条件把输入分到两条出边：`condition:'true'` 边拿通过项、`'false'` 边拿其余项（无对应出边则丢弃该分支） | 两路数组 |
| `ai_analysis` | `{prompt?:string}` | 数组 | 直调 `lib/ai.mjs` 的 `runHeadless(promptText, ctx.getConfig())`：`promptText` = 节点 `prompt` + 输入前 10 条摘要（每项 `code name price changePct`）+ 「仅输出分析文字」指令，总长截断到 4000 字符；`config.dsh.ask.enabled === false` → 节点 `failed`, `error.code='AI_DISABLED'`（不调用 DSH）；DSH 失败/超时 → 节点 `failed`, `error.code='AI_FAILED'`；失败不中断其它分支；节点输出仍为 `{text, items:原数组}`（`text` 为 DSH 返回文本或空串） | `{text, items:原数组}` |
| `output` | `{channel:'notify', level?:'info'\|'warn', title?:string}` | 任意 | 调 `ctx.plugins.get('notify').send({level,title,body})`（body 为输入摘要 ≤1000 字符）；`notify` 未装载 → 节点 `failed`, `NOTIFY_UNAVAILABLE` | 原输入（透传） |
| `sequence` | `{}` | 任意 | 按 `order` 依次执行其出边下游（引擎本身按拓扑顺序执行，`sequence` 仅作为分组壳透传输入） | 输入 |
| `parallel` | `{}` | 任意 | 并行执行全部出边下游（`Promise.allSettled`），输出合并为 `{branches:[...]}` | 合并对象 |

- **图规则与校验（`validateGraph`，400 错误码）**：节点数 > `maxNodes` → `TOO_LARGE`；边数 > `maxEdges` → `TOO_LARGE`；`type` 不在 8 类 → `UNSUPPORTED_NODE`；节点/边 id 重复 → `DUPLICATE_ID`；边引用不存在节点 → `DANGLING_EDGE`；成环（Kahn 拓扑）→ `CYCLE`；`data_source` 缺失或不是至少一条 → `NO_DATA_SOURCE`；`custom_rule`/`condition`/`filter` 的 `field/op/value` 非法 → `VALIDATION`；`ai_analysis` 节点数 > 1 → `VALIDATION`（避免单次执行多次 DSH 调用）。
- **执行语义**：单飞（同进程同时只允许一个执行，否则 409 `BUSY`）；执行顺序为拓扑序 + `order` 升序；总时长受 `execTimeoutMs` 限制（到点停止后续节点，已执行节点结果保留，`status:'partial'`）；`status`：全部节点 ok → `ok`；有 failed 但有 ok → `partial`；有节点 failed 且无任何 ok 节点 → `failed`；`autoRun` 触发时若有活跃中的前一次执行则跳过（`skipped`）。`dryRun:true` 不写 `executions`、不调 `notify`（`output` 改为记录摘要）。
- **对外方法**：`list()`、`get(id)`、`create(input)`、`update(id,input)`、`remove(id)`、`toggle(id)`、`nodeTypes()`、`sample()`、`execute(id,{dryRun})`、`status()`。
- **HTTP 接口**：

| 方法/路径 | 请求 | 成功响应 | 错误码 |
|---|---|---|---|
| GET `/api/gp/strategies` | query `kind` 可选 | 200 `{ok:true, strategies:[{id,name,description,kind,active,nodeCount,edgeCount,updatedAt}], executions?不返回}` | — |
| POST `/api/gp/strategies` | JSON `{name, description?, kind:'rule'\|'flowchart', graph:{nodes,edges}}` | 201 `{ok:true, strategy}`（含完整 `graph`） | 400 `VALIDATION`/`UNSUPPORTED_NODE`/`DUPLICATE_ID`/`DANGLING_EDGE`/`CYCLE`/`NO_DATA_SOURCE`/`TOO_LARGE`、409 `NAME_CONFLICT` |
| GET `/api/gp/strategies/node-types` | — | 200 `{ok:true, nodeTypes:[{type,label,configFields:[...]}]}` | — |
| GET `/api/gp/strategies/sample` | query `kind` 默认 `flowchart` | 200 `{ok:true, sample:{name,kind,graph}}`（不落盘） | — |
| GET `/api/gp/strategies/:id` | — | 200 `{ok:true, strategy}` | 404 `NOT_FOUND` |
| PUT `/api/gp/strategies/:id` | 同 create（可只给部分字段，但 `graph` 给则整体替换） | 200 `{ok:true, strategy}` | 400 同上、404 `NOT_FOUND`、409 `NAME_CONFLICT` |
| DELETE `/api/gp/strategies/:id` | — | 200 `{ok:true}` | 404 `NOT_FOUND` |
| POST `/api/gp/strategies/:id/toggle` | JSON `{active:boolean}` | 200 `{ok:true, strategy}` | 400 `VALIDATION`、404 `NOT_FOUND` |
| POST `/api/gp/strategies/:id/execute` | JSON `{dryRun?:boolean}` | 200 `{ok:true, execution:{...status,steps}}`（执行失败也 200，看 `execution.status`） | 400 `VALIDATION`、404 `NOT_FOUND`、409 `BUSY`、409 `INACTIVE`（策略未激活且非 dryRun） |
| GET `/api/gp/strategies/executions?strategyId=&limit=` | `limit` 1–50 默认 10 | 200 `{ok:true, executions:[...]}` | 404 `NOT_FOUND`（strategyId 不存在） |
| GET `/api/gp/strategies/status` | — | 200 `{ok:true, available:true, autoRun, autoRunEveryMs, busy, lastExecutionAt}` | — |

- **调度**：`scheduler.register({ id:'gpStrategy.autoRun', every: autoRunEveryMs, tier:'low', timeout: 240000, jitter: 0.1, enabled: autoRun, run: () => autoRunTick() })`（默认 `enabled:false`，不跑）；`autoRunTick` 对每个 `active:true` 策略顺序执行，单个失败只记该执行记录不抛给 scheduler；总耗时受 scheduler 240000 超时保护。
- **通知**：只用 `notify.send`（`output` 节点），消息 `body` 为输入摘要（每项 `code name price changePct`，≤10 项，总长 ≤1000 字符），不拼 HTML，不直接发 HTTP。
- **AI**：策略 `ai_analysis` 节点只直调 `lib/ai.mjs runHeadless(prompt, ctx.getConfig())`（与 `stock-analysis` 同一个 DSH 入口；不 import 供应商 SDK、不读任何 AI key）；`config.dsh.ask.enabled === false` → `AI_DISABLED`，DSH 失败 → `AI_FAILED`。
- **页面**：与 `gp-ledger` 共用 `plugins-ui/gp/index.js`（`id:'gp'`、`title:'模拟交易'`、`navTitle:'模拟交易'`、`order:20`，三切页见 §4）。
- **依赖**：`deps:['market-quote']`；可选插件 `notify`、`news`、`market-kline`（`ready` 判空）；`stock-analysis` 不在 gp-strategy 的依赖面内（由 gp 页面调用）。

### 3.11 `auth-gate`（不新增，DECISION-005）

- **结论**：本 FLOW 不引入 `auth_gate` 插件、不新增登录页、不新增 cookie 中间件。理由与触发条件见 `DECISION-005`。
- **替代保护**：`password-manager`/`password-mcp` 自带 bearer + `PASSWORD_MANAGER_MASTER_PASSWORD` 门禁；其余新路由无敏感明文输出（`port-manager` 元数据不回显 `other_sections`；`net-tunnel` 响应与日志不含 token；`gp` 为模拟数据）。
- **对默认配置/既有 API/测试的影响**：无（未引入任何拦截逻辑）。

### 3.12 新增 HTTP 路由汇总（`server.mjs` 新增分发段，全部在 404 兜底之前）

| 前缀 | 路由数 | 来源插件 | 鉴权 |
|---|---|---|---|
| `/api/port-manager/*` | 10 | `port-manager` | 无（与工作台一致，无全局鉴权） |
| `/api/port-panel/*` | 1 | `port-panel` | 无 |
| `/api/music-playlist/*` | 3 | `music-playlist` | 无 |
| `/api/net-tunnel/*` | 4 | `net-tunnel` | 无（写操作仅内网） |
| `/api/password-manager/*` | 17 | `password-manager` | 自有 bearer（`auth/*`、`healthz`、`readyz` 豁免） |
| `/api/password-mcp/*` | 4 | `password-mcp` | `Authorization: Bearer <PASSWORD_MANAGER_MCP_TOKEN>` |
| `/api/stock-analysis/*` | 5 | `stock-analysis` | 无 |
| `/api/gp/*`（ledger） | 6 | `gp-ledger` | 无 |
| `/api/gp/strategies*` | 11 | `gp-strategy` | 无 |
| 合计 | 61 | — | — |

## 4. 交互流程

### 4.1 页面跳转清单

- 系统 hub → 切页（`renderHub`，`public/app.js:509`）：`端口转发`（`#/system/port-manager`）、`端口占用`（`#/system/port-panel`）、`歌单`（`#/system/music-playlist`）、`密码库`（`#/system/password-manager`）。
- 侧栏独立入口：`模拟交易`（`#/gp`，兜底导航项，`public/app.js:324-328`）。
- 旧路由兼容：`#/port-manager`、`#/port-panel`、`#/music-playlist`、`#/password-manager` → 经 `LEGACY_ROUTES` 重定向到 `system/<id>`（`history.replaceState` 同既有做法 `public/app.js:386-400`）。

### 4.2 操作 → 可感知反馈对照

| 页面 | 操作 | 可感知反馈（成功/失败/进行中） |
|---|---|---|
| 端口转发 | 进入页面 | 顶部类型切页（全部/tcp/udp/http/https/stcp/xtcp/sudp/tcpmux）+ 统计徽标（总数、各类型数）；加载中显示 `.skeleton` 行；空态 `.empty`「还没有转发规则，点右上角新建」；错误条 `.pl-msg tone-warn`「读取规则失败：<message>」 |
| 端口转发 | 点「新建规则」 | 弹窗（`.dialog` 壳 + 名称/类型/本地IP/本地端口/远程端口/域名/启用 复选）；保存中按钮 `disabled` 文案「保存中…」；成功关闭弹窗 + `.pl-msg tone-ok`「已创建规则 <name>」+ 列表刷新；冲突 400 → 弹窗内错误行列出 `conflicts[].message`；重名 409 → 「同名规则已存在」 |
| 端口转发 | 编辑/删除 | 编辑复用弹窗（预填）；删除前 `window.workbenchConfirm({title:'删除规则',message:'删除 <name>？',okText:'删除'})`；成功 `.pl-msg tone-ok`「已删除规则 <name>」，失败 warn 条 |
| 端口转发 | 单条「健康检查」/「全部检查」 | 按钮进入 spinning（文案「检查中…」+ disabled）；返回后行内状态胶囊更新为 健康(ok)/不可用(warn)/超时(warn)/未知(muted)，并显示 `ms`；全量时顶部 `.pl-msg`「已检查 N 条：健康 a / 不可用 b / 超时 c / 未知 d」（截断时追加「（已截断至 200 条）」） |
| 端口占用 | 进入页面/点「刷新」 | 加载 skeleton；成功后表格渲染 + 右上「更新于 HH:mm:ss」+ `sources` 标签（`/proc`、`/host/proc`）；空态「当前没有解析到端口占用」；降级（`available:false`）显示 `.empty` 文案「当前环境读不到 /proc（<reason>），端口占用不可用」；筛选框输入即时过滤（端口/进程/地址），无命中显示「没有匹配的端口」 |
| 歌单 | 未配置 `musicRoot` 进入 | `.empty` 文案「还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）」，按钮「生成歌单」置灰 |
| 歌单 | 点「生成歌单」 | 按钮 disabled「扫描中…」；成功渲染歌单卡片列表（名称、曲目数、曲目行「名称」+ 右侧「下载」链接）；空目录 → `.empty`「目录里没有歌曲」；超时 504 → `.pl-msg tone-warn`「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」；未配置/不存在 409 → 对应文案；截断时卡片右上胶囊「已截断」 |
| 密码库 | 未设置（`configured:false`） | 居中卡片「首次使用：设置主密码」+ 密码框（type=password）+「设置并解锁」按钮；按钮 disabled 当长度 <8 或两次输入不一致（二次确认框）；成功进入已解锁视图；失败错误行（`WEAK_PASSWORD` → 「主密码至少 8 位」；503 → 「当前 Node 运行时缺少 node:sqlite，密码库不可用」） |
| 密码库 | 已设置未解锁 | 卡片「输入主密码解锁」+ 密码框 + 「解锁」；loading 文案「解锁中…」（scrypt 约 0.1–1s）；错误 `BAD_PASSWORD` → 输入框震动一次 + 错误行「主密码不对」；`NOT_CONFIGURED` → 切换为设置态 |
| 密码库 | 已解锁浏览/新增/编辑/删除 | 左分组栏（选中高亮）、右条目表（名称、metrica、创建时间、操作）；「新增分组/新增条目」弹窗；条目默认显示 `value` 为 `••••••••`，点「显示」调用 `?reveal=true` 显示明文并把按钮变「隐藏」（再次点击隐藏，不落 localStorage）；「复制」按钮用 `navigator.clipboard.writeText` 成功 `.pl-msg tone-ok`「已复制」失败 warn；删除前 `workbenchConfirm`；`401`/`428` 一律切回解锁视图并提示「会话已锁定，请重新解锁」；页头显示「会话剩余 mm:ss」（按 `expiresAt` 计算） |
| 密码库 | 点「锁定」 | 按钮 disabled「锁定中…」→ 成功清空条目列表、切到解锁视图、`.pl-msg tone-ok`「已锁定」 |
| 模拟交易 · 账户 | 进入切页 | 顶部四张汇总卡（总资产/现金/持仓市值/总盈亏，盈亏正绿负红中性灰，数字带 `+/-` 与 `%`）；持仓表（代码/名称/数量/成本/现价/市值/盈亏/操作「卖出」）；加载 skeleton；空态「还没有持仓，先在右侧下单」；缺价行现价显示「—」+ 胶囊「缺价」 |
| 模拟交易 · 账户 | 下单（买/卖） | 右侧表单：方向切换（买/卖选中高亮）、代码输入（带搜索下拉，调 `GET /api/market/search?q=`）、数量输入（步进 `lotSize`，下方提示「100 的整数倍」）、预估金额/手续费实时显示、「提交买入/卖出」；提交中 disabled「提交中…」；成功 `.pl-msg tone-ok`「买入 100 股 sh600519 @1500.00，手续费 45.00」+ 汇总卡与持仓表刷新 + 成交明细追加；失败：`INSUFFICIENT_CASH`→「现金不足」、`POSITION_LIMIT`→「超过单票持仓上限 30%」、`QUOTE_UNAVAILABLE`→「拿不到最新报价，稍后重试」、`VALIDATION`→原样展示 `error.message` |
| 模拟交易 · 账户 | 查看成交/绩效/重置 | 成交明细表（时间/方向/代码/名称/数量/价格/金额/手续费，分页「加载更多」）；绩效折线（SVG，近 30 日总资产）空态「还没有快照」；「重置账本」弹 `workbenchConfirm({title:'重置模拟账本',message:'会清空当前持仓与成交并恢复到初始资金 100000，继续？',okText:'重置'})`；成功 `.pl-msg tone-ok`「账本已重置」 |
| 模拟交易 · 策略 | 列表/新建/编辑 | 左侧策略列表（名称、类型徽标 规则/流程图、启用开关）；空态「还没有策略，点「新建策略」或「填入样例」」；「填入样例」调 `GET /api/gp/strategies/sample` 填入编辑器；编辑器：节点列表（拖动排序/上下按钮调整 `order`、类型下拉、config 表单按 `nodeTypes()` 动态出字段）、连线表（from/to/condition 下拉）；保存成功 `.pl-msg tone-ok`「策略已保存」；校验失败 `CYCLE`→「连线成环了：<路径>」、`UNSUPPORTED_NODE`→「不支持的节点类型：<type>」、`DANGLING_EDGE`→「连线引用了不存在的节点」 |
| 模拟交易 · 策略 | 执行 | 「执行」按钮 disabled「执行中…」；`dryRun` 复选「只试算不通知」；返回后展示执行结果卡：状态胶囊（ok 绿/partial 黄/failed 红）、每节点一行（类型、状态、耗时、摘要）；`BUSY` → warn「上一次执行还没结束」；`ai_analysis` 失败行显示「AI 不可用/失败：<message>」；最近执行记录列表可展开 |
| 模拟交易 · 分析 | 输入代码点「分析」 | 先渲染报价+指标网格（MA/EMA/RSI/MACD/BOLL）+ 评分环（数字 + 评级胶囊 看多/中性/看空）；K 线小图走 `GET /api/market/kline?symbol=<symbol>&days=60`；「AI 解读」按钮（`aiEnabled` 且 AI 可用才可点）→ 按钮 disabled「AI 分析中…」→ 文本区显示结果与耗时；`AI_DISABLED` → 「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」；`INSUFFICIENT_DATA` → 「日 K 不足 30 根，无法计算」 |
| （无页面）`net-tunnel` | 调 `POST /api/net-tunnel/run` | 响应 `{ok, run.steps[]}` 每步 `ok/ms/error.code/summary`；`GET /api/health.scheduler` 看 `netTunnel.watch` 的 `runs/failures/lastError`；`GET /api/logs` 看 `netTunnel` 日志行 |
| （无页面）`stock-analysis` | 调 `/api/stock-analysis/*` | JSON 响应 `ok/indicators/score/ai`；AI 调用后 `/api/health.ai.running` 与 `.ai.stats` 变化 |
| （无页面）`password-mcp` | 调 `/api/password-mcp/*` | JSON 响应；`GET /api/password-mcp/health` 可见 `enabled/tokenConfigured/unlocked` |
| 插件页（既有） | 在 `系统 → 插件` 停用/启用新插件 | 既有卡片状态变化（运行中/未启用/依赖未满足/装载失败）；`password-mcp` 在 `password-manager` 停用时被 `checkToggle` 阻止并提示依赖方名称；改参数弹窗走既有 `configSchema` 渲染，保存提示「重启工作台后生效」 |

## 5. 数值设计（三件套：默认值 / 合理区间 / 极端值行为）

| 数值（归属） | 默认值 | 合理区间 | 极端值行为 |
|---|---|---|---|
| 健康检查单次超时 `healthTimeoutMs`（port-manager） | 5000ms | 1000–30000ms | <1000 按 1000；>30000 按 30000；到点记 `status:'timeout'` 不抛错 |
| 健康检查并发 `healthConcurrency`（port-manager） | 6 | 1–20 | 越界钳到边界；全量检查最多 200 条，超出 `truncated:true` 只查前 200 |
| 规则总数上限 `maxProxies`（port-manager） | 500 | 1–5000 | 达到上限新建返回 400 `LIMIT_EXCEEDED`；不发散 |
| 规则字段长度（port-manager） | name ≤64 / domain ≤253×20 / plugin JSON ≤8192B / IP ≤45 | 固定 | 超长 400 `VALIDATION`，不截断 |
| 端口范围（port-manager） | 1–65535 | 固定 | 非整数/越界 400 `VALIDATION` |
| 端口扫描缓存 `cacheMs`（port-panel） | 3000ms | 0–60000ms | 0 = 不缓存；并发请求共享 in-flight Promise；`refresh=1` 强制跳过 |
| 端口行上限 `maxRows`（port-panel） | 2000 | 100–10000 | 超出按端口升序截断，`truncated:true` |
| pid 遍历上限 `maxPids`（port-panel） | 2000 | 100–20000 | 超出按 pid 升序取前 N，`truncated:true` |
| 歌单扫描超时 `scanTimeoutMs`（music-playlist） | 10000ms | 1000–60000ms | 到点 504 `SCAN_TIMEOUT`，不返回半成品 |
| 歌单目录上限 `maxDirs`（music-playlist） | 200 | 1–2000 | 按目录名 zh-CN 升序截断，`truncated:true` |
| 歌单单目录曲目上限 `maxFilesPerDir`（music-playlist） | 1000 | 1–10000 | 按文件名 zh-CN 升序截断，该歌单 `truncated:true` |
| 歌单缓存 `cacheTtlMs`（music-playlist） | 30000ms | 0–600000ms | 0 = 每次重扫；`refresh=1` 强刷 |
| 歌单文件名/目录名长度 | 目录名 ≤255 字节、文件名 ≤255 字节 | 固定 | 超出跳过该目录/文件并计数 `skipped`（不进歌单） |
| 下载路径长度 | ≤1024 字符 | 固定 | 超出 400 `PATH_INVALID` |
| 变更轮询 `watchEveryMs`（net-tunnel） | 30000ms | 5000–3600000ms | <5000 按 5000；>3600000 按 3600000；scheduler 自身保底 250ms 不生效 |
| 链冷却 `minChainIntervalMs`（net-tunnel） | 60000ms | 10000–3600000ms | 冷却内多次变更合并为 1 次（`pendingChange`），冷却结束补跑 1 次 |
| 单步远程超时 `stepTimeoutMs`（net-tunnel） | 15000ms | 1000–120000ms | 到点 `TIMEOUT`；整链最坏 5×stepTimeout=75s（`fnos` 跳过时不占） |
| Lucky 请求间隔 `luckyIntervalMs`（net-tunnel） | 2000ms | 0–30000ms | 0 = 不等待（仅测试）；请求间用可中止定时器，不阻塞事件循环 |
| bind 起始端口 `defaultBindStartPort`（net-tunnel） | 65000 | 1024–65535 | 连续分配超出 65535 时回绕检测冲突，仍冲突该服务 `error.code='PORT_EXHAUSTED'` |
| TOML 解析支持行数/大小 | ≤1MB（超 `FILE_CORRUPT`）、行号报错 | 固定 | 超 1MB → 409 `FILE_CORRUPT`；不支持语法 → 局部分段 `TOML_UNSUPPORTED`（行号） |
| 变更指纹大文件阈值 | 2MB | 固定 | >2MB 只比 `mtimeMs+size`（不算 sha256） |
| 会话 TTL `sessionTtlSeconds`（password-manager） | 43200s（12h） | 300–604800s | 越界钳到边界；到期 401 `UNAUTHORIZED`；重启进程内存清空即全部失效 |
| 主密码长度（password-manager） | 8–256 字符 | 固定 | <8 → 400 `WEAK_PASSWORD`；>256 → 400 `VALIDATION` |
| 分组名 / 描述（password-manager） | 1–64 / ≤500 字符 | 固定 | 空或超长 400 `VALIDATION`（不截断） |
| 条目名 / 值 / metrica（password-manager） | 1–100 字符 / ≤8192 字节 / ≤2048 字节 | 固定 | 超限 400 `VALIDATION`，不落库不截断；读取旧数据不校验 |
| reveal 限流 `rateLimitPerMinute`（password-mcp） | 30 次/分 | 1–600 | 超出 429 `RATE_LIMITED`；窗口进程内内存，重启重置 |
| SQLite `busy_timeout`（password-manager） | 5000ms | 固定 | 超时返回 503 `RUNTIME_UNAVAILABLE` 并记日志 |
| 密码库热备份间隔/份数 | ≥300s 一次 / 最多 10 份 | 固定 | 超份数删最旧；备份失败不阻断写入但记 warn |
| 指标最少 K 线根数（stock-analysis） | 30 根 | 固定 | <30 → `INSUFFICIENT_DATA`（200 信封 `ok:false`） |
| K 线取数 `klineDays`（stock-analysis） | 120 | 20–500 | 配置越界钳到边界；>500 上游不取（`market-kline` 上游上限 500） |
| 指标缓存 TTL `cacheTtlMs`（stock-analysis） | 300000ms | 0–3600000ms | 0 = 不缓存；按 `symbol:klineDays` 键，最多保留 200 个键（LRU 淘汰最旧） |
| 评分阈值 `scoreBuyThreshold`/`scoreSellThreshold` | 70 / 40 | 0–100 | 保存时 `sell >= buy` → 400 `VALIDATION`；评分总分为 0–100 整数 |
| AI 提示词上限（stock-analysis / gp-strategy） | 4000 字符 / 最多 10 条候选 | 固定（`aiMaxRows` 5–120） | 超出截断并附「…(已截断)」；不把整份 JSON 塞给模型 |
| AI 对比代码数（stock-analysis compare） | 最多 3 个 | 固定 | 超出 400 `VALIDATION` |
| 账本初始资金 `initialBalance`（gp-ledger） | 100000 | 1000–100000000 | 越界钳到边界；`reset` 给定值同样校验 |
| 费率 `feeRate` / 最低手续费 `minFee`（gp-ledger） | 0.0003 / 5 元 | 0–0.01 / 0–100 | 越界钳到边界；`fee = round(max(amount*feeRate, minFee), 2)` |
| 最小交易单位 `lotSize`（gp-ledger） | 100 股 | 1–1000 | 越界钳到边界；`qty % lotSize !== 0` → 400 `VALIDATION` |
| 单票最大持仓占比 `maxPositionPct`（gp-ledger） | 30% | 0–100 | 0 = 不允许开新仓；100 = 不限；超出 400 `POSITION_LIMIT` |
| 持仓数上限 `maxPositions`（gp-ledger） | 20 | 1–100 | 超出 400 `MAX_POSITIONS` |
| 成交明细保留 `maxTradesStored`（gp-ledger） | 2000 | 100–20000 | 超限丢最旧并 `truncated:true`（只影响展示，账本数值不变） |
| 快照周期 / 保留（gp-ledger） | 6h / 365 天 | 5min–24h | 同日覆盖；超 365 天删最旧 |
| 交易请求体上限（`readJson`） | 32KB | 固定 | 超限 413（既有 `readJson` 行为） |
| 策略图上限 `maxNodes`/`maxEdges`（gp-strategy） | 30 / 60 | 1–100 / 1–200 | 超出 400 `TOO_LARGE`；校验先于写盘 |
| 候选池上限 `maxCandidates`（gp-strategy） | 50 | 1–200 | 自选超出截断到前 N 并 summary 标注；`codes` 节点超出 400 `TOO_LARGE` |
| 执行记录保留 `maxExecutionsStored`（gp-strategy） | 50 | 5–200 | 超出丢最旧 |
| 执行超时 `execTimeoutMs`（gp-strategy） | 120000ms | 5000–600000ms | 到点停后续节点，`status:'partial'` |
| 自动执行 `autoRunEveryMs`（gp-strategy） | 300000ms | 60000–86400000ms | `autoRun:false` 时 job `enabled:false` 不跑；>上限钳到上限 |
| 响应体错误文案截断 | ≤300 字符 | 固定 | 超出截断加 `…`；不含密钥/明文 |
| 日志 meta 字符串截断 | ≤500 字符 | 固定 | 超出截断 |
| dryRun 预览截断 | ≤2000 字符 | 固定 | 超出截断加 `…(已截断)`；`auth.token` 显示 `***` |
| 调度任务超时（新增 job） | `netTunnel.watch` 10000ms；`passwordManager.sessionSweep` 5000ms；`gpLedger.snapshot` 30000ms；`gpStrategy.autoRun` 240000ms | 固定（见 §3 各节） | 到点 scheduler 记 `failures++` 与 `lastError`，按既有退避（每轮 +1s 最多 +60s）继续下一轮 |

## 6. 边界与异常

| 场景 | 处理方式 |
|---|---|
| 新插件未装载（被停用/`setup` 失败/依赖 `blocked`） | 所有其路由返回 503 `{ok:false,error:{code:'PLUGIN_UNAVAILABLE',message:'<name> 插件未装载'}}`；页面显示 `.pl-msg tone-warn`「插件未启用或装载失败，去 系统 → 插件 查看」；不影响其它路由与页面 |
| `config.json` 损坏（既有机制） | 沿用 `server.mjs:85-99` 只读回退 + 禁止写入；新插件读 `ctx.getConfig()` 时拿到的仍是可用配置或抛错由路由捕获成 500 `CONFIG_BROKEN` |
| 缺 `.env` 键（`PASSWORD_MANAGER_MASTER_PASSWORD` 缺失） | `POST auth/setup` → 403 `SETUP_LOCKED`「请先在 .env 配置 PASSWORD_MANAGER_MASTER_PASSWORD」；不自动生成、不默认口令 |
| 缺 `.env` 键（`PASSWORD_MANAGER_MCP_TOKEN` 缺失） | `password-mcp` 的 `list_groups/list_items/get_token` → 503 `MCP_TOKEN_UNSET`；`health` 返回 `tokenConfigured:false`；不放开匿名访问 |
| 缺 `.env` 键（Lucky/1Panel 凭据缺失） | `lucky` 步 → `MISSING_CREDENTIAL`（不发起请求）；`onePanel` 步 → `MISSING_CREDENTIAL`；其余步骤照常；`dryRun` 不要求凭据（不发请求） |
| 上游不可达 / 超时（Lucky、1Panel） | 单步 `TIMEOUT`（`AbortSignal.timeout`）或 `UPSTREAM_UNREACHABLE`；失败步之后标 `skipped:true`；整链 200 `{ok:false, run}`；不重试、不阻塞事件循环 |
| 上游返回非 JSON / 4xx / 5xx | `UPSTREAM_BAD_JSON` / `UPSTREAM_HTTP_<status>`；`message` 只带状态码与 ≤200 字符摘要，不带请求头/token |
| 畸形 JSON（`port_datas.json`、`ledger.json`、`strategies.json`、`state.json`、`luckiesJson`、`onePanelJson`） | 数据文件读坏 → 不覆盖、GET 500 `DATA_CORRUPT`（注明文件路径，不含内容）、写操作 409 `DATA_CORRUPT`；`luckiesJson`/`onePanelJson` 非法 → 400/步级 `MISSING_CONFIG`（注明第几个元素） |
| 畸形 TOML（`frpFile`/`ratholeFile`） | `TOML_UNSUPPORTED` 附行号；`rathole`/`lucky` 步失败，后续 `skipped`；不覆盖原文件 |
| 输入文件不存在 | `ports` 步读 `portFile` 缺失 → 409 `FILE_MISSING`（路径不泄密）；`runChain`/`POST /api/net-tunnel/run` 中 `rathole` 步若 `frpFile` 不存在则自动先执行 `ports` 步（非 dryRun 写文件、dryRun 用该步生成的文本预览继续）；`POST /api/net-tunnel/steps/rathole` 单步调用且 `frpFile` 不存在 → 409 `FILE_MISSING`（单步调用不隐式运行其它步骤）；`lucky` 单步缺 `ratholeFile` → 409 `FILE_MISSING` |
| 文件并发写（`port_datas.json` 同时被 net-tunnel 读、port-manager 写） | 写方 `withFileLock` + 原子 rename，读方永远看到完整旧版或完整新版；`net-tunnel` 读到旧版只影响本次转换，下次轮询再触发；锁等待 >3s → 写方 409 `BUSY` |
| 目录不存在 / 空（`musicRoot`、`data/<模块>`、`procPath`、`hostProcPath`） | `musicRoot` 未配 → 409 `MUSIC_ROOT_UNSET`；不存在 → 409 `MUSIC_ROOT_NOT_FOUND`；空 → 200 `playlists:[]`；`data/<模块>` 首次写时 `mkdir recursive`；`procPath` 不存在 → `available:false, reason:'NO_PROC'`；`hostProcPath` 不存在 → 只少宿主机视角，`sources` 不含 `/host/proc` |
| 路径穿越（下载、数据文件路径、TOML 输出路径） | 下载：拒绝对路径/`..` 段 → 400 `PATH_INVALID`，`realpath` 不在 `musicRoot` 内 → 403 `PATH_OUTSIDE`；配置里的输出路径 `frpFile`/`ratholeFile`/`dataFile` 解析后必须位于 `ctx.ROOT` 或绝对路径允许清单内（不允许 `..` 逃出 `ROOT`，违规 → `MISSING_CONFIG`/`VALIDATION`） |
| Windows 无 `/proc` 或非 Linux 运行 | `port-panel`：`ok:true, available:false, reason:'NO_PROC'`；`net-tunnel` 的 `fnos` 步：`ok:true, skipped:true, reason:'UNSUPPORTED_PLATFORM'`；`password-manager` 只依赖 `node:sqlite` 与文件路径（Windows 路径可用）；其余模块路径全走配置 |
| `/host/proc` 缺失或无权限 | 合并阶段跳过该来源，不报错，`sources` 仅列成功来源；`/proc` 自身不可读 → `available:false, reason:'PROC_UNREADABLE'` |
| 无 Docker socket / 权限不足 | `fnos` 步：socket 文件不存在或连接返回 ENOENT/EACCES → `DOCKER_UNAVAILABLE`；Docker API 返回 HTTP 403 → `DOCKER_HTTP_403`（其余非 204 状态 → `DOCKER_HTTP_<status>`）；不抛错、不崩溃、不重复重试 |
| Docker 单容器失败 | 继续重启其余容器，`summary.failed` 列出 `{name,status}`；整体 `ok` 仍为 true，但 `summary.failed` 非空时响应附 `warning:'部分容器重启失败'` |
| Lucky / 1Panel 认证失败 | HTTP 401/403 → `UPSTREAM_HTTP_401`/`UPSTREAM_HTTP_403`，message 提示「凭据可能已过期（检查 .env 键名）」；不把 token 回显 |
| vault 未 setup 就 unlock / 列表 | `409 NOT_CONFIGURED`；页面切到设置态 |
| vault 已锁（进程重启后 / `auth/lock` / 会话过期） | 密码库 HTTP：`lock` 与进程重启后会话已清 → 旧 token 一律 `401 UNAUTHORIZED`（按 §3.7 鉴权顺序）；会话过期 → `401 UNAUTHORIZED`；`GET readyz` 返回 `unlocked:false`；`password-mcp` 的 `get_token`（MCP token 有效但主密钥不在内存）→ `428 VAULT_LOCKED`；页面收到 401/428 均切回解锁视图 |
| 主密码错误 | `401 BAD_PASSWORD`；不区分「密码错误」与「verifier 篡改」（同为 401/500 由 GCM 验签失败路径决定：verifier 解密失败 → `BAD_PASSWORD`；条目解密失败 → `500 CRYPTO_AUTH_FAILED`）；错误 message 不回显任何密文/明文 |
| 重复 setup / 已配置再次 setup | `409 ALREADY_CONFIGURED`；不覆盖 `meta`；页面隐藏设置态 |
| 条目密文被篡改 / AAD 不匹配（itemId 被换绑） | GCM 验签失败 → `500 CRYPTO_AUTH_FAILED`「条目值解密失败（数据被改动或不属于该条目）」；不返回半截明文；列表/元数据仍可读 |
| vault 文件被外部改动 / WAL 未合并 | 打开时 `PRAGMA journal_mode=WAL` + `busy_timeout`；三件套存在即正常读取；`SQLITE_CORRUPT`/`SQLITE_NOTADB` → `available:false, reason:'DB_OPEN_FAILED'`，readyz 503，不写、不删、不改名（交人工处理） |
| 分组/条目名称冲突 | 分组 `409 GROUP_NAME_CONFLICT`；同分组同名条目 `409 ITEM_NAME_CONFLICT`；跨分组同名允许 |
| 超限数据（条目值 >8192B、歌曲超上限、规则超上限、图超上限） | 一律显式 400/409 或 `truncated:true` 标记，不静默截断写入；写操作超限不落库 |
| 快速连点 / 并发触发（下单、执行策略、全链运行、全量健康检查、解锁、扫描） | 下单与策略执行：单飞互斥，第二个并发请求 409 `BUSY`；`net-tunnel.runChain` 并发 409 `BUSY`；`port-manager` 全量健康检查：进行中时新请求直接复用在跑的 Promise；`port-panel.scan` 单飞共享；`password-manager.unlock` 串行排队（同一时刻只算一次 scrypt）；前端按钮在请求期间 `disabled`（§4） |
| 调度任务重入/卡死 | 依赖 `lib/scheduler.mjs` 防重入与超时（`running` 未释放时下一轮 `skipped`）；`netTunnel.watch` 不 await 整链；链自身 `BUSY` 防堆叠 |
| gp 基板插件被停用（`market-quote` 停用） | `gp-ledger`、`gp-strategy` 因 `deps:['market-quote']` 被装载器标 `blocked` 不 setup（`lib/plugins.mjs:175-180`），路由 503 `PLUGIN_UNAVAILABLE`；`stock-analysis` 同理因 `deps:['market-kline','market-quote']`；`gp-strategy` 运行中 `notify` 被停用不打崩——`output` 节点记 `failed`（`NOTIFY_UNAVAILABLE`），执行状态 `partial`；`ai_analysis` 节点不依赖 `stock-analysis`，只受 `config.dsh.ask.enabled` 影响（关 → `AI_DISABLED`）；gp 页面「分析」切页在 `stock-analysis` 停用或 AI 关闭时禁用「AI 解读」按钮并显示原因 |
| gp-ledger 估值缺价 | 该标的 `priced:false`、`lastPrice` 用 `avgCost` 估值并标注；下单缺价直接 409 `QUOTE_UNAVAILABLE`（不能用旧价成交） |
| gp-strategy 候选池为空 / 自选未配 | `data_source` 输出 `[]`，后续节点得到空数组：`filter`/`custom_rule`/`condition` 输出 `[]`，`output` 不发通知（记录 `summary:'无匹配，未通知'`），执行 `status:'ok'` |
| 策略图含环路 / 未知节点 / 悬空边 | 创建/更新即拒：400 `CYCLE`/`UNSUPPORTED_NODE`/`DANGLING_EDGE`；不写盘；不执行 |
| 执行超时 / AI 超时 | `execTimeoutMs` 到点 → 停后续节点，`status:'partial'`；AI 节点内部 `lib/ai.mjs` 的 `config.dsh.ask.timeoutMs` 到点 → 节点 `failed` `error.code='AI_FAILED'` |
| 旧数据迁移失败回退（`port_datas.json`、`vault.db`、`gp` 旧库） | `port_datas.json`：拷入前 `.tmp/backups/data/port_datas.json.bak` 留原件，损坏即回退保留；`vault.db`：三件套整体拷贝（`vault.db`+`-wal`+`-shm`），打开失败不改文件不删文件，人工换回原文件即可；每次写入前 `VACUUM INTO` 热备份到 `.tmp/backups/data/`（留 10 份）可回滚；gp 旧库不迁（DECISION-004） |
| 密钥/敏感值泄漏 | `other_sections` 永不进响应/日志/UI；dryRun 预览替换 `auth.token` 为 `***`；响应与日志无 `Authorization`/`masterPassword`/`password`/`value` 原值；错误 message 只含 code 与中文文案；`secrets` 相关文件加入 `.gitignore`（§7） |
| 前端页面加载失败 / 插件未启用 | `public/ui-plugins.js` 既有机制：缺 `id/mount` 或 import 失败只 `console.warn` 跳过，不影响其它页面（`public/ui-plugins.js:33-47`）；页面内 fetch 失败显示 `.pl-msg tone-warn` 与错误 message |
| `.env` 写入失败（`writeEnvKey`） | 本 FLOW 新插件不写 `.env`（仅读）；`lib/envfile.mjs` 的 `writeEnvKey` 供将来使用，失败抛错由调用方处理 |

## 7. 依赖系统与影响面

| 系统 / 文件 | 动作 | 影响面 | 已确认 |
|---|---|---|---|
| `server.mjs` | 追加 61 条新路由分发（§3.12，全部在 `url.pathname.startsWith('/api/')` 404 兜底之前、`server.mjs:6664` 之前）；不改既有路由、`updateConfig`、`pluginHost` 装载、`/api/health` 结构（`plugins`/`scheduler` 自动带出新插件与新 job） | 只增不改；未装载插件时 503；`/api/health` 变大但字段向后兼容 | 是（读 `server.mjs:3802-3825, 3863-3980, 5306-5352, 6664-6666`） |
| `lib/envfile.mjs`（新增） | 根 `.env` 读/写助手（只读为主） | 新框架助手；`scripts/check.mjs` 的 `lib/*.mjs 可导入` 自动覆盖 | 是（`scripts/check.mjs:120-125`） |
| `lib/plugin-config.mjs`（新增） | `pluginConfig(ctx, name, schema)`：按插件 `configSchema` 读 `ctx.getConfig().plugins.<name>` 并显式合并各字段 `default`、按 `min`/`max` 钳制、类型不符回退默认（§3.2 第 10 条） | 新框架助手；9 个新插件的配置读取统一走它；`scripts/check.mjs` 的 `lib/*.mjs 可导入` 自动覆盖 | 是（`lib/plugins.mjs:206-214` 只用于展示，不注入 config） |
| `plugins/port-manager/`、`plugins/port-panel/`、`plugins/music-playlist/`、`plugins/net-tunnel/`、`plugins/password-manager/`、`plugins/password-mcp/`、`plugins/stock-analysis/`、`plugins/gp-ledger/`、`plugins/gp-strategy/`（新增 9 目录） | 新建插件（含可单测子模块：`music-playlist/scan.mjs`、`net-tunnel/toml.mjs`、`password-manager/session.mjs`、`stock-analysis/indicators.mjs`、`stock-analysis/prompt.mjs`、`gp-ledger/apply.mjs`、`gp-strategy/engine.mjs`） | 每次启动多 9 个插件装载；`plugins/*/index.mjs` 自动进 `scripts/check.mjs` 语法检查 | 是（`lib/plugins.mjs:60-102`、`scripts/check.mjs:106-118`） |
| `plugins-ui/port-manager/`、`plugins-ui/port-panel/`、`plugins-ui/music-playlist/`、`plugins-ui/password-manager/`、`plugins-ui/gp/`（新增 5 目录） | 新建页面插件（`index.js`，gp 可再拆 `flowchart.js`/`analysis.js`） | 新增 5 个前端入口；`/ui/*` 静态服务自动可访问 | 是（`server.mjs:3774-3793`、`public/ui-plugins.js:33-47`） |
| `plugins-ui/manifest.json` | 追加 5 个 `{ "path": "<name>" }` | 页面加载顺序按 `order` 排序，既有 11 页不变 | 是（`plugins-ui/manifest.json`） |
| `public/app.js` | `HUBS` 的 `system.tabs` 追加 4 个 `kind:'page'` 切页；`LEGACY_ROUTES` 追加 4 条 | 导航只多 4 个切页 + 1 个兜底入口；不影响既有 6 个 hub 与路由 | 是（`public/app.js:41-92, 302-329`） |
| `config.json` | **不改**；缺省配置由插件读取时显式合并 `configSchema.default`（§3.2 第 10 条 + `lib/plugin-config.mjs`）——`lib/plugins.mjs:206-214` 的 `default` 只用于插件页 `catalog().values` 展示，装载器不把它注入 `ctx.config`/`ctx.getConfig()`；保存时才由 `POST /api/plugins/config` 写入 `plugins.<name>`。**［更正 2026-12-19］** 按 §13.1 未决 3：`plugins['net-tunnel']` 的一批非密钥参数（`luckiesJson`/`onePanelJson`/`dockerContainers`/`dockerSocket`/`portFile`/`frpFile`/`ratholeFile` 等）由主控在 P1 开工前从旧 ini 转录后**写入**（以 fnOS 原值为准，写入后由用户确认）——属一次性迁移写入，非插件运行期写 config；其余新键仍缺省走 schema 默认；插件运行期仍不写 `config.json` | 旧配置无需迁移；`plugins.<name>.enabled` 默认启用（`lib/plugins.mjs:108-116`）；`ctx.getConfig().plugins.<name>` 缺省时插件读到 schema 默认值；**［更正 2026-12-19］** `config.json` 因上述转录新增 `plugins['net-tunnel']` 非密钥参数（值不写进痕迹/docs） | 是（读 `lib/plugins.mjs:206-216`） |
| 根 `.env` | 追加键名由文档/README 说明，值由项目负责人填：`PASSWORD_MANAGER_MASTER_PASSWORD`、`PASSWORD_MANAGER_MCP_TOKEN`、`NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`；实现者不得代填真实值。**［更正 2026-12-19］** 按 §13.1 未决 2：新增键改用旧 fastapi 对应旧值（`PASSWORD_MANAGER_MASTER_PASSWORD`←旧同名键、`PASSWORD_MANAGER_MCP_TOKEN`←旧 `MCP_BACKEND_TOKEN`、`NET_TUNNEL_LUCKY_<ID>_TOKEN`←旧 `OpenToken`、`NET_TUNNEL_ONEPANEL_API_KEY`←旧 `AliOnePanel.ApiKey`），由主控/实现方在 P2 开工前（`NET_TUNNEL_*` 不晚于 P1 开工）迁入，不再等待项目负责人手填；值为密钥类仍**只进根 `.env`**，不写进 `.workflow/` 痕迹、README/docs、日志、对话 | 根 `.env` 随私有仓库跟踪（`.gitignore:2` `!/.env`）——**［更正 2026-12-19］私有仓库允许写入与提交（§13.1 未决 2）**；README/docs 仍只记键名 | 是（`git ls-files` 确认 tracked） |
| `.gitignore` | 追加忽略：`data/password-manager/vault.db*`、`data/port-manager/port_datas.json`、`data/net-tunnel/`（生成物含 `auth.token`）、`data/gp/`（可选：账本随仓库版本化 → **不忽略**，账本无密钥）；新增版本化模板 `data/port-manager/port_datas.example.json`（空结构，无 token） | 防敏感/生成物进仓库；`scripts/check.mjs:1080` 的 `.gitignore` 断言只查 `.venv/` 行，不受影响 | 是（`.gitignore` 全文、`scripts/check.mjs:1080`） |
| `data/` 新目录（运行时生成） | `data/port-manager/`、`data/password-manager/`、`data/net-tunnel/`、`data/gp/` | 首次写入 `mkdir recursive`；不预置伪造数据 | 是 |
| `scripts/check.mjs` | 新增检查分组「FLOW-001」（§12 的离线 AC 子集：插件装载、路由存在、fixture 行为、`setInterval`/`console.` 禁令断言、`PluginUnavailable` 503、敏感哨兵不入日志、TOML round-trip、纯函数评分、gp `applyOrder`/`validateGraph` 纯函数） | 只在末尾追加，不改既有断言；离线模式新断言全部不联网（fixture 文件建在沙箱 `WORKBENCH_DATA`） | 是（`scripts/check.mjs:54-58, 1780`） |
| `docs/`（`01-plugin-api.md`、`06-ops.md`、新增 `10-fnos-plugins.md`） | 插件表补 9 行；环境变量表补 4+ 键名；新增文档列 9 插件路由、配置键、数据文件、`.env` 键、迁移步骤（vault 三件套拷贝、port_datas 拷贝、`.env` 键填写） | 纯文档 | 是 |
| `README.md` | 追加「fnOS 插件」一节（怎么配、端口仍 3090、怎么验证、无新依赖） | 满足根 `AGENTS.md` §5 交付要求 | 是 |
| 运行中服务 / 端口 | 工作台默认 3090；**不新增监听端口**；后端改动需重启工作台（`docs/06-ops.md:15`）；前端静态文件改动无需重启 | 重启窗口：按现有运维流程（先 `ss -ltnp` 找 PID → kill → 启动）；回退：`git revert` 对应提交 + 恢复 `.tmp/backups/` 下数据/配置 | 是 |
| 既有插件 | 不改 `market-quote/market-kline/portfolio/fund-estimate/gold/gold-watch/price-alert/notify/news` 等 18 个插件任何文件 | 新模块只调用它们的既有方法；`portfolio.summarizeDay` 不被 gp 复用（语义不同：实盘汇总 vs 模拟账本） | 是 |
| 原 FastAPI 服务 | 本 FLOW 不停止、不修改、不依赖原容器；迁移后由项目负责人决定下线时机 | 下线前两份服务可并存（数据不自动双向同步；端口规则与 vault 以拷贝时点为准） | 是（用户澄清：不依赖原 FastAPI） |
| 第三方依赖 | **不新增**：`package.json` 不变、无 `node_modules`、不引任何 npm 包 | 零依赖约束保持 | 是 |

> **[更正 2026-12-19]** 对本表两行的口径更正（用户答复，详见 §13.1）：① 根 `.env` 行——新增 4 类键改用旧 fastapi 对应旧值，由主控/实现方迁入根 `.env`（`NET_TUNNEL_*` 不晚于 P1 开工、其余 P2 开工前），不再等待项目负责人手填；私有仓库允许写入与提交；值仍**只进根 `.env`**，不写进 `.workflow/` 痕迹、README/docs、日志、对话。② `config.json` 行——除插件读取时合并 `configSchema.default` 外，`plugins['net-tunnel']` 的非密钥运行参数由主控从旧 ini 转录写入（以 fnOS 原值为准、写入后用户确认），配置值只写 `config.json`、不写进痕迹与公开 docs。

**兼容性与回退**：所有变更只增不改既有字段/路由/断言；新插件可按 `plugins.<name>.enabled=false` 单独停用（`password-mcp` 依赖 `password-manager` 的停用顺序由既有 `checkToggle` 拦截并提示）；整体回退 = `git revert` 新增文件与 `server.mjs`/`app.js`/`manifest.json`/`docs` 的追加段 + 删除新增 `data/<模块>/`；`vault.db`/`port_datas.json` 迁移前原件留在源目录不动（只读拷贝），必要时直接重新拷贝覆盖。

## 8. 文案

- **端口转发（port-manager）**：标题「端口转发规则」；副标题「FRP 代理规则，改完记得跑一次自动同步链」；空态「还没有转发规则，点右上角新建」；新建按钮「新建规则」；弹窗标题「新建规则 / 编辑规则」；字段标签「名称」「类型」「本地 IP」「本地端口」「远程端口（tcp/udp 必填）」「自定义域名（http/https，一行一个）」「启用」；校验「名称要 1–64 个字符，不能含空格或斜杠」「远程端口要在 1–65535 之间」「http/https 至少要填一个域名」；冲突「远程端口 8080 已被规则 sh-port 使用」「本地 127.0.0.1:8080 已被规则 web 使用」「域名 a.example.com 已被规则 web 使用」；重名「同名规则已存在」；删除确认标题「删除规则」正文「删除 <name>？删除后自动同步链会重新生成 frpc/rathole 配置。」按钮「删除」；toast「已创建规则 <name>」「已删除规则 <name>」；健康检查文案「检查中…」「健康」「不可用」「超时」「未知」；全量摘要「已检查 N 条：健康 a / 不可用 b / 超时 c / 未知 d」。
- **端口占用（port-panel）**：标题「端口占用」；副标题「本机（容器内与宿主机）正在监听的端口」；「刷新」；「更新于 HH:mm:ss」；筛选占位「按端口、进程、地址过滤」；空态「当前没有解析到端口占用」；无命中「没有匹配的端口」；降级文案「当前环境读不到 /proc（{reason}），端口占用不可用」；截断提示「超过上限，只显示前 {maxRows} 条」；表头「协议 / 地址 / 端口 / 状态 / 进程 / PID / 服务」。
- **歌单（music-playlist）**：标题「歌单」；「生成歌单」；「扫描中…」；未配置「还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）」；目录不存在「歌单根目录不存在：{root}」；扫描超时「扫描超时（>{scanTimeoutMs}ms），可调大 scanTimeoutMs 或减少目录」；空态「目录里没有歌曲」；截断胶囊「已截断」；曲目下载链接「下载」；摘要「{n} 个歌单 · {m} 首」；`downloadBaseUrl` 未配置时生成按钮 disabled 并提示「先在插件配置里填 downloadBaseUrl」（TBD-文案：提示语最终版由美术按视觉稿微调，负责人：策划）。
- **密码库（password-manager）**：标题「密码库」；未设置「首次使用：设置主密码」+ 说明「主密码只用来在内存里派生密钥，忘了只能重来。至少 8 位。」；「设置并解锁」；「主密码至少 8 位」「两次输入不一致」；未解锁「输入主密码解锁」；「解锁」「解锁中…」「主密码不对」；已解锁页头「会话剩余 mm:ss」；「新增分组」「新增条目」「显示」「隐藏」「复制」「已复制」「锁定」「已锁定」；删除分组确认「删除分组 <name>？分组下的条目会一起删掉。」；删除条目确认「删除条目 <name>？删了就找不回来了。」；错误「会话已锁定，请重新解锁」「当前 Node 运行时缺少 node:sqlite，密码库不可用」「条目值解密失败（数据被改动或不属于该条目）」「插件的 MCP 令牌还没配（PASSWORD_MANAGER_MCP_TOKEN）」。
- **模拟交易（gp）**：标题「模拟交易」；说明「模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH」；切页「账户」「策略」「分析」；账户卡「总资产」「现金」「持仓市值」「总盈亏」；空态「还没有持仓，先在右侧下单」；下单「买入」「卖出」「代码」「数量」「预估金额」「预估手续费」「提交买入」「提交卖出」「提交中…」；错误「现金不足」「持仓不够卖」「超过单票持仓上限 {maxPositionPct}%」「持仓数量已达上限 {maxPositions}」「拿不到最新报价，稍后重试」「数量要是 {lotSize} 的整数倍」「代码认不出，请输入 6 位代码或带 sh/sz/bj 前缀」；成交明细「时间」「方向」「代码」「名称」「数量」「价格」「金额」「手续费」「加载更多」；绩效「近 {days} 日总资产」「还没有快照」；「重置账本」确认标题「重置模拟账本」正文「会清空当前持仓与成交并恢复到初始资金 {initialBalance}，继续？」「重置」「账本已重置」；策略「新建策略」「填入样例」「保存策略」「执行」「只试算不通知」「执行中…」「策略已保存」「还没有策略，点「新建策略」或「填入样例」」「连线成环了：{path}」「不支持的节点类型：{type}」「连线引用了不存在的节点」「上一次执行还没结束」；节点类型中文名「数据源」「筛选器」「自定义规则」「条件分支」「AI 分析」「输出」「序列」「并行」；执行状态「成功」「部分失败」「失败」「跳过」；分析「输入代码点「分析」」「AI 解读」「AI 分析中…」「日 K 不足 30 根，无法计算」「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」「看多」「中性」「看空」。
- **通用**：「插件未启用或装载失败，去 系统 → 插件 查看」「读取失败：{message}」「保存失败：{message}」；`notify` 模板沿用现有（不改）。
- 占位标记：`TBD-文案` 仅歌单页 `downloadBaseUrl` 未配置提示语一处，负责人：策划，节点：美术评审（G2'）前定稿。

## 9. UI 需求点表（美术 S2B 的唯一输入接口）

> 视觉约束：全部沿用 `public/styles.css` 既有变量（`--bg/--panel/--panel-2/--line/--brand/--muted/--text`，`public/styles.css:1-40`）与既有类（`.card`、`.btn/.btn.primary/.btn.ghost/.btn.sm/.btn.danger`、`.pl-msg tone-ok|tone-warn`、`.pl-field-input`、`.empty`、`.skeleton`、`.dialog/.dialog-head/.dialog-inner/.dialog-actions`、`.mk-table`、`.mk-tabs`、`.ln-tabs`）；新增页面自有前缀类（`pm-` 端口转发、`pp-` 端口占用、`mp-` 歌单、`pw-` 密码库、`gp-` 模拟交易）；无外链资源、无构建链、无动效依赖库；所有动效用 CSS transition（≤150ms）实现，不提供"跳过"开关（非阻塞、可瞬时完成，等价可跳过）。

| # | 界面 | 元素与状态 | 动效意图 | 备注 |
|---|---|---|---|---|
| U1 | 端口转发 · 页头与类型切页 | 类型切页按钮（全部/tcp/udp/http/https/stcp/xtcp/sudp/tcpmux）：普通=透明+`--muted` 文字；悬停=背景 `--panel-2`；选中=`--brand` 底+白字；禁用（加载中）opacity .55；计数徽标 `.tags` 样式 | 选中切换过渡 120ms ease-out | 与 `.mk-tabs` 视觉一致 |
| U2 | 端口转发 · 规则表 | 行内列：名称/类型/本地地址/远程端口/域名/启用胶囊/健康胶囊/操作（检查、编辑、删除 `.btn.sm`）；行悬停=背景 `--panel-2`；健康胶囊 5 态：健康(绿)/不可用(橙)/超时(橙)/未知(灰)/未检查(灰)；空态 `.empty`；加载态 `.skeleton` 6 行；错误态 `.pl-msg tone-warn` | 行悬停 120ms；健康胶囊状态替换 150ms color | 表格容器 `overflow-x:auto` 且不撑破页面宽度（AC-52） |
| U3 | 端口转发 · 新建/编辑弹窗 | 壳 `.dialog`（标题/关闭/取消/保存/错误行/loading）；输入 `.pl-field-input` 普通/聚焦（品牌描边）/禁用；域名 textarea；启用 checkbox 普通/选中；保存按钮 `.btn.primary` 普通/悬停/按下/禁用（保存中 opacity .55 文案「保存中…」）；错误行红色 ≤2 行可滚 | 开启 150ms 淡入 + 1px 上移；关闭立即 | 复用既有弹窗视觉；焦点顺序：名称→类型→本地IP→本地端口→远程端口→域名→启用→保存 |
| U4 | 端口占用 · 工具条与表 | 「刷新」按钮（普通/悬停/按下/禁用=刷新中）；`更新于` 文本；`sources` 标签（既有 `.tag`）；筛选输入 `.pl-field-input`；表列 协议/地址/端口/状态/进程/PID/服务；状态列 LISTEN=绿、其他=灰；空态/降级态/无命中三文案；加载态 skeleton；截断提示条 | 刷新按钮按下 80ms | 表格同样 `overflow-x:auto`；地址列 `white-space:nowrap` |
| U5 | 歌单 · 状态条与卡片 | 顶部状态条（根目录、下载基址：已配置=绿点、未配置=灰点+提示文案 `.pl-msg tone-warn`）；「生成歌单」`.btn.primary`（普通/悬停/按下/禁用=扫描中）；歌单卡片 `.card`（标题、曲目数徽标、截断胶囊、「展开曲目」折叠按钮普通/悬停/选中=展开）；曲目行（名称省略号 + 「下载」链接普通蓝/悬停下划线）；空态 `.empty`；错误条；加载态 3 张 skeleton 卡片 | 卡片展开 150ms ease-out；生成按钮 spinner 文本切换 | 卡片网格沿用 `.card` 宽度策略，窄屏单列 |
| U6 | 密码库 · 锁定/设置卡片 | 居中卡片（max-width 420px）：标题、说明、密码输入（type=password，普通/聚焦/错误=红色描边+错误行）、确认密码输入（仅设置态）、主按钮 `.btn.primary`（普通/悬停/禁用=长度不足或提交中）、加载态按钮文案「解锁中…」 | 错误输入框左右 3px 抖动 1 次 180ms；卡片淡入 150ms | 不显示任何明文；密码框 `autocomplete="current-password"` / 设置态 `new-password` |
| U7 | 密码库 · 已解锁双栏 | 左栏分组列表（项：普通/悬停 `--panel-2`/选中 `--brand` 左描边+加粗；「新增分组」按钮；itemCount 徽标）；右栏条目表（名称、metrica、时间、操作：显示/隐藏、复制、编辑、删除 `.btn.sm`；`value` 隐藏态显示 `••••••••`，显示态等宽字体允许横向滚动）；页头会话倒计时胶囊（>5 分钟 正常色，≤5 分钟 橙色）；「锁定」`.btn.danger`；空态（无分组「先建一个分组」、无条目「这个分组还没有条目」）；错误条 | 分组选中高亮 120ms；显示/隐藏切换 100ms | 窄屏（<900px）分组栏折叠为顶部下拉 |
| U8 | 模拟交易 · 切页与账户卡 | 三切页「账户」「策略」「分析」（样式同 U1）；四张汇总卡 `.card`（标签小字 `--muted`、数值 20px 加粗、盈亏正绿 `#1d9f5f` / 负红 `#d9534f` / 中性 `--text`）；持仓表（列见 §8；盈亏同色规则；缺价胶囊灰）；操作列「卖出」`.btn.sm`；空态「还没有持仓…」；加载 skeleton 卡片+表；错误条 | 切页 120ms；数值刷新 150ms 颜色过渡 | 汇总卡 4 列网格，窄屏 2×2 |
| U9 | 模拟交易 · 下单表单与成交明细 | 方向分段按钮「买入/卖出」（普通/悬停/选中=买绿底白字、卖红底白字）；代码输入带下拉候选（普通/聚焦/选中项 `--panel-2`）；数量输入 + `-/+` 步进按钮（`.btn.sm` 普通/悬停/按下/禁用）；预估行（金额、手续费）；提交按钮（普通/悬停/按下/禁用=「提交中…」）；成交明细表 + 「加载更多」`.btn.ghost`；绩效 SVG 折线（线 `--brand`、面积 8% 透明、无数据占位文字） | 分段按钮滑块 120ms；提交成功汇总卡数字闪一次 200ms | 预估在输入变化后 100ms 防抖计算 |
| U10 | 模拟交易 · 策略列表与编辑器 | 左列表（项 普通/悬停/选中；类型徽标 规则/流程图；启用开关 普通/开/关/禁用）；「新建策略」「填入样例」「保存策略」「执行」「只试算不通知」复选；节点卡（序号、类型下拉、名称输入、config 字段按类型渲染 `.pl-field-input`、上移/下移 `.btn.sm`、删除）；连线行（from→to 下拉、condition 下拉、删除）；校验错误条；执行结果卡（状态胶囊 绿/橙/红、节点行 类型/状态/耗时/摘要）；最近执行折叠列表 | 节点增删 120ms 淡入；执行结果卡展开 150ms | 不做拖拽画布（用有序节点列表 + 连线表，零依赖、可键盘操作）；流程图可视化仅做「层级缩进概览」静态列表 |
| U11 | 模拟交易 · 分析切页 | 代码输入 + 「分析」按钮（普通/悬停/禁用=分析中）；指标网格（MA5/MA10/MA20/EMA12/EMA26/RSI14/MACD(DIF/DEA/HIST)/BOLL 上下轨，每格小标签+数值）；评分环（SVG 圆环 0–100，颜色 看多绿/中性灰/看空红）+ 评级胶囊；K 线小图（SVG，读 `/api/market/kline`）；「AI 解读」按钮与文本区（普通/加载中（逐字数显？否：一次性显示）/错误条）；空态「输入 6 位代码开始分析」 | 评分环 300ms ease-out 填充；文本区淡入 150ms | 不引任何图表库；SVG 由页面内工具函数生成 |
| U12 | 通用：消息条 / 确认弹窗 / 局部刷新 | `.pl-msg tone-ok|tone-warn`（成功 3s 后自动消失，警告停留到下次操作）；`window.workbenchConfirm` 既有弹窗；所有请求按钮「进行中」态：`disabled` + 文案切换、高度不变 | 消息条淡入 150ms；确认弹窗沿用既有 | 每个操作必有反馈（§4.2） |

**无 UI 的模块**：`net-tunnel`（无页面，仅有 API 与 scheduler 状态，无 UI 需求点）、`password-mcp`（无页面）、`stock-analysis`（无页面，仅 API；其指标在 `gp` 分析切页展示，属 U11）。

## 10. 性能预算

| 项 | 预算 |
|---|---|
| `GET /api/port-manager/proxies`（≤500 条） | P95 ≤ 80ms（服务端；文件同步读 ≤ 2MB） |
| `POST /api/port-manager/health-check-all` | ≤ `min(n,200)/healthConcurrency × healthTimeoutMs + 2000ms`；默认 200 条 6 并发 ≈ ≤ 170s 最坏；不阻塞其它请求（异步 `fetch`/`net`） |
| `GET /api/port-panel/ports`（/proc 2000 行上限） | P95 ≤ 1500ms 冷扫；缓存命中 ≤ 20ms；并发合并为 1 次扫描 |
| `GET /api/music-playlist/playlists` | 典型（20 目录/1000 文件）≤ 500ms；硬上限 `scanTimeoutMs` 10000ms；缓存命中 ≤ 20ms |
| `GET /api/music-playlist/download` | 流式，无整文件读入内存；单请求内存 ≤ 64KB 缓冲 |
| `POST /api/net-tunnel/run`（dryRun） | 每步 ≤ 300ms（仅读文件/序列化）；整链 dryRun ≤ 1.5s |
| `POST /api/net-tunnel/run`（真实） | 每步 ≤ `stepTimeoutMs`（默认 15s）；`lucky` 步 ≤ N_rules × `luckyIntervalMs` + 单请求超时；整链最坏 ≤ 5×15s + N_rules×2s |
| `netTunnel.watch` 调度 | 默认关闭；开启时每 `watchEveryMs`（默认 30s）一次 stat+sha256（≤2MB），单次 ≤ 50ms |
| `password-manager` unlock/setup（scrypt N=2^17） | ≤ 2000ms（参考机 CPU）；内存峰值 ≤ 256MiB（scrypt maxmem 128MiB 实际占用 + 进程其余）；期间其它 HTTP 请求不被阻塞（异步 `crypto.scrypt` 回调版） |
| `password-manager` 列表/条目读写 | P95 ≤ 100ms（≤1000 条目） |
| `password-mcp` get_token | P95 ≤ 120ms；限流 30 次/分 |
| `GET /api/stock-analysis/analyze`（不含 AI） | P95 ≤ 2500ms（含一次上游 K 线；缓存命中 ≤ 100ms） |
| `POST /api/stock-analysis/ai` | ≤ `config.dsh.ask.timeoutMs`（现 150s）；受 `aiLimits.concurrency=1 / maxQueue=6` 约束，队列满 429 |
| `GET /api/gp/account` | P95 ≤ 1500ms（一次 `quotes` 批量，持仓 ≤ 20 只）；写操作 ≤ 500ms |
| `POST /api/gp/strategies/:id/execute`（50 候选，无 AI） | ≤ 3000ms；含 1 个 `ai_analysis` 节点时 ≤ `config.dsh.ask.timeoutMs`；硬上限 `execTimeoutMs` 120s |
| 数据文件大小上限 | `port_datas.json` ≤ 2MB（`maxProxies=500` 远小于此）；`ledger.json` ≤ 2MB（2000 笔成交）；`strategies.json` ≤ 1MB（50 次执行记录）；`net-tunnel/state.json` ≤ 4KB |
| 内存占用（稳态增量） | 9 个新插件常驻 ≤ 30MB（含 SQLite 连接与 scrypt 期间峰值另计 ≤ 200MB 瞬时）；stock-analysis 指标缓存 ≤ 200 键；port-panel 不缓存超过 1 份结果 |
| 日志量 | 空闲时新插件 ≤ 20 行/天；`netTunnel.watch` 每次观察不写日志（仅状态写文件，变化时才 1 行 info）；错误行 ≤ 每次失败 1 行；`meta` ≤ 500 字符 |
| 外部请求频次 | `port-panel`/`password-manager`/`music-playlist`：0 次外部请求；`port-manager` 健康检查：仅手动触发，每次 ≤ 200 条 × ≤4 路径；`net-tunnel`：仅手动/变更触发，Lucky 请求间隔 ≥ `luckyIntervalMs`（默认 2s，0 仅测试）；`stock-analysis`：`analyze` 每代码 300s 缓存内不重复取 K 线，K 线自身 60s 缓存；`gp-ledger`：`account` 每次 1 次 `quotes`（≤20 代码）；`gp-strategy`：每次执行 ≤ 1 次 `quotes` + 1 次 DSH（AI 节点）；AI 总计受 `aiLimits`（并发 1、最小间隔 1500ms、队列 6） |
| 前端渲染 | 单页面首屏 ≤ 150ms（表 ≤ 500 行）；无第三方资源请求；动效仅 CSS transition ≤ 150ms；SVG 折线 ≤ 200 点 |

## 11. 风险清单

| 风险 | 类型 | 缓解方案 |
|---|---|---|
| 目标机 Node 版本 < 22.13 导致 `node:sqlite` 不可用，`password-manager` 只能降级不可用 | 依赖 | 未决-1 在 G1 前由主控核实 `node -v`；若不可用，主控决定升级 Node（推荐）或本 FLOW 接受该插件 `available:false` 并在 README 写明启动参数；解密/兼容逻辑仍可单测（纯函数）。**［更正 2026-12-19］已关闭：目标机支持 `node:sqlite`、可连接真实 `vault.db`（§13.1 未决 1）——按 DECISION-003 主方案落地，降级分支仅作防御性保留** |
| `vault.db` WAL 未 checkpoint 就拷贝导致丢最近写入 | 技术 | 迁移步骤固定：先 `PRAGMA wal_checkpoint(TRUNCATE)`（若可得）或三件套 `vault.db`+`-wal`+`-shm` 一起拷；AC-31b 手工验证条目数与名称一致 |
| 加密参数不一致（scrypt maxmem 默认 32MiB 会抛错 / tag 拼装顺序 / AAD 文本）导致解不开既有库 | 技术 | DECISION-003 写死每个参数；AC-31 断言信封格式 + 真实库手工解锁验证；纯函数向量测试（同一主密码+盐+IV 比对已知密文） |
| `node:sqlite` 为实验性 API，不同 Node 小版本行为差异（`DatabaseSync` 选项、WAL） | 依赖 | 只用最小 API 面（`DatabaseSync`、`exec`、`prepare`、`run/get/all`）；错误统一转 `DB_OPEN_FAILED`；AC-29/AC-30 在目标机跑 |
| 敏感文件进 git（根 `.env` 已 tracked、`port_datas.json` 含明文 token、生成 TOML 含 token） | 安全 | `.gitignore` 追加忽略（§7）；`data/port-manager/` 仅留 `port_datas.example.json`；文档只写键名；AC-55 grep 哨兵值；`other_sections` 永不回显 |
| 工作台无全局访问控制（现状），新页面/接口在同一局域网可达 | 安全 | `password-manager`/`password-mcp` 自带 bearer + 主密码门禁（setup 需 `.env` 主密码）；不引入明文回显；DECISION-005 写明触发条件与后续归口；文档提醒只在可信网络运行 |
| `net-tunnel` 误触发远端重启（生产 rathole/1Panel/容器） | 技术 | `enabledWatch` 默认 false；`luckiesJson`/`onePanelJson` 默认空；`dryRun` 先验后跑；链冷却；`BUSY` 互斥；写操作只在显式 POST；README/文档警示 |
| `fnos` 步重启容器影响其它服务 | 技术 | 容器名列表由配置精确列出、默认空（`NO_CONTAINERS` 跳过）；`DOCKER_HTTP_404` 不中断；单容器失败上报 `summary.failed`；不尝试猜测容器名 |
| 原 port_manager 的无锁整文件写并发丢规则 | 技术 | 全部写入走 `withFileLock`+`writeJsonAtomic`；AC-8 并发 5 写断言无丢失；锁超时 409 `BUSY` |
| 报价/K线上游被限流或不可用导致 gp / stock-analysis 功能不可用 | 依赖 | 复用既有降级链与缓存（`lib/sources.mjs`、8s/60s 缓存）；缺价时明确标记（`priced:false`）不伪造；`snapshot` 失败退避不写错账；`analyze` 返回 `DATA_UNAVAILABLE` |
| DSH 排队/超时拖慢 gp 策略执行与 AI 分析 | 依赖 | 复用 `aiLimits`（并发 1、队列 6）；队列满 429 `AI_BUSY`；`execTimeoutMs` 截断；`autoRun` 默认关 |
| 工程量超 M（9 插件 + 5 页面 + 61 路由），本周内交付风险 | 设计 | §阶段拆分 P0→P4 可分批交付；建议主控将 scale 升 L 或明确「本周交付 P0~P2，P3/P4 顺延」；gp 排最后不阻塞其它模块；每插件独立可停用回退 |
| 页面插件改动 `public/app.js` 与多人并发冲突（LESSON-009） | 设计 | `app.js` 改动集中为两处小段（HUBS 追加 tabs、LEGACY_ROUTES 追加 4 行），拆单时单卡独占 `app.js`，其它卡不动该文件 |
| 新增 check.mjs 断言误伤既有基线（项数/顺序） | 设计 | 只追加新分组与独立 fixture，不改既有断言；离线子集放 `--offline` 分支；基线项数记入任务卡 |
| `net-tunnel` 自写 TOML 子集遇到外部手改配置（如内联表） | 技术 | 解析器显式报 `TOML_UNSUPPORTED`+行号；文档写明支持子集；`dryRun` 可先验；不静默丢弃配置 |
| 原 gp 模拟语义被当成真实信号（用户误用） | 设计 | 页面显著标注「模拟盘」；不接真钱通道；评分规则文档化；风险揭示文案见 §8 |

> **[更正 2026-12-19]** §11 首行「目标机 Node 版本 < 22.13 导致 `node:sqlite` 不可用…」已关闭（用户答复：目标机支持 `node:sqlite`、可连接真实 `vault.db`，见 §13.1 未决 1）：目标机按 DECISION-003 主方案直连真实 SQLite，`available:false` 分支仅作防御性兼容保留；该风险降级为「Node 升级导致 `node:sqlite` 实验性 API 变更」，缓解仍按 DECISION-003 将 sqlite 访问隔离在 `plugins/password-manager/db.mjs` 并在目标机跑 AC-28/AC-29/AC-30/AC-31。

## 12. 验收标准（AC-n，QA 用例推导的唯一来源）

| 编号 | 标准（可执行验证） |
|---|---|
| AC-1 | **插件装载**：`node server.mjs` 启动（沙箱或 3090 端口）后 `GET /api/plugins` 返回 `failed` 为空数组，`plugins` 含 `port-manager/port-panel/music-playlist/net-tunnel/password-manager/password-mcp/stock-analysis/gp-ledger/gp-strategy` 9 个 `name`（`status` 为 `running`，`password-manager` 在无 `node:sqlite` 运行时允许 `running` 且 `readyz` 503），且既有 18 个插件仍在；`GET /api/health` 的 `scheduler` 含 `market.feed` 与 `netTunnel.watch/passwordManager.sessionSweep/gpLedger.snapshot/gpStrategy.autoRun` |
| AC-2 | **回归门禁**：`npm run check:offline` 退出码 0；既有断言项数 ≥ 基线（任务卡记录基线），新增「FLOW-001」组断言全部通过 |
| AC-3 | **零依赖 / 无新端口**：`git diff --exit-code package.json` 为空；仓库无 `node_modules/`；`grep -rn "\.listen(" server.mjs plugins/ lib/` 只命中 `server.mjs` 原有的 `server.listen(PORT, HOST, ...)` 一处 |
| AC-4 | **插件缺位降级**：在 `config.json plugins.port-manager.enabled=false` 的沙箱启动后，`GET /api/port-manager/proxies` → HTTP 503 且 `error.code === 'PLUGIN_UNAVAILABLE'`；停用 `password-manager` 后再停 `password-mcp` 被 `POST /api/plugins/toggle` 拒绝（`blocking` 含 `password-mcp`） |
| AC-5 | **新插件无定时器/无 console**：`grep -rn "setInterval(\|console\." plugins/port-manager plugins/port-panel plugins/music-playlist plugins/net-tunnel plugins/password-manager plugins/password-mcp plugins/stock-analysis plugins/gp-ledger plugins/gp-strategy` 无命中（check.mjs 断言） |
| AC-6 | **port-manager 数据兼容**：沙箱 `WORKBENCH_DATA` 放入 `V:\fastapi\config\production\portmanager\port_datas.json` 的副本 → `GET /api/port-manager/proxies` 返回 `total` 与 `typeCounts` 与文件 `metadata` 一致（tcp 8/http 46/https 24，总 78），每条规则字段与文件一致；`GET /api/port-manager/proxies/types` 返回 8 类 |
| AC-7 | **port-manager CRUD 与冲突**：对 fixture 文件新建 `tcp` 规则（`localIP/localPort/remotePort` 唯一、`name` 新）→ 201，文件 `metadata.total_proxies` +1；再用相同 `remotePort` 新建另一条 → 400 `CONFLICT` 且 `error.conflicts[0].type === 'remote'`；同名新建 → 409 `DUPLICATE`；同 `localIP:localPort` 跨类型 → 400 `CONFLICT` 且 `type === 'local'`；http 重复域名 → 400 `CONFLICT` 且 `type === 'domain'`；编辑自身（端口不变）不报冲突；PUT 改 `name` → 400 `NAME_IMMUTABLE`；DELETE → 200 且文件里规则消失 |
| AC-8 | **port-manager 并发与原子写**：并发 5 个 `POST /api/port-manager/proxies`（不同 name/port）全部 201 后，读 `port_datas.json` 为合法 JSON 且 5 条都在、`metadata.total_proxies` 等于原值 +5；文件无残留 `.tmp`；`.tmp/backups/data/port_datas.json.bak` 存在 |
| AC-9 | **port-manager 敏感遮罩**：fixture 中 `other_sections.auth.token` 设为哨兵 `SENTINEL_TOKEN_FLOW001`；`GET /api/port-manager/metadata`、`GET /api/port-manager/proxies` 响应体与 `LOG_RING`（`GET /api/logs?limit=300`）均不含 `SENTINEL_TOKEN_FLOW001`；`GET /api/config` 不含该值 |
| AC-10 | **port-manager 健康检查**：沙箱内启一个本地 HTTP 服务（返回 200）并在规则中指向它 → `POST .../health-check/tcp/<name>` 返回 `status:'healthy'`（http 同理，探测 `/` 命中）；指向 127.0.0.1 未监听端口 → `unhealthy`；把 `healthTimeoutMs` 设 1000 且指向不可达 IP（如 `10.255.255.1`）→ 在 ≤ 2.5s 内返回 `timeout`（不 500）；`health-check-all` 返回数组且 `truncated:false`（≤200 条） |
| AC-11 | **port-manager 校验**：`name` 含空格、`name` 含 `/`、`remotePort=70000`、`localPort=0`、tcp 缺 `remotePort`、http 缺 `customDomains` → 各自 400 `VALIDATION`；`type='ftp'` → 400 `TYPE_UNSUPPORTED`；损坏 JSON 的文件（沙箱手写 `{bad`）→ `GET /api/port-manager/proxies` 500 `DATA_CORRUPT` 且 `POST` 返回 409 `DATA_CORRUPT` 且文件内容未被改写 |
| AC-12 | **port-panel 正常扫描**：Linux 沙箱启动后 `GET /api/port-panel/ports` → 200、`ok:true`、`available:true`、`sources` 含 `"/proc"`、`count === ports.length`、`ports` 包含工作台自身的随机测试端口且该条含 `protocol/port/address/state/pid/process/inode/service` 字段、`ports` 按 `port` 升序；`GET /api/port-panel/ports?refresh=1` 产生新的 `at` |
| AC-13 | **port-panel 降级**：`config.plugins['port-panel'].procPath` 设为不存在目录的沙箱 → 返回 HTTP 200 `{ok:true, available:false, reason:'NO_PROC', count:0, ports:[]}`；不出现 500；日志无 error 行 |
| AC-14 | **port-panel 缓存与单飞**：`cacheMs=3000` 时连续两次 `GET /api/port-panel/ports`（无 refresh）返回相同 `at`；`Promise.all` 并发 5 次 `GET /api/port-panel/ports` → 5 个响应的 `at` 与 `count` 完全一致（单飞共享同一结果）；随后 `GET /api/port-panel/ports?refresh=1` 的 `at` 严格大于该值 |
| AC-15 | **port-panel 截断**：`maxRows=100`（小于本机实际端口行数时）→ `count === 100` 且 `truncated === true`；`maxRows` 恢复 2000 → `truncated === false` |
| AC-16 | **music-playlist 未配置/不存在**：`musicRoot` 为空 → `GET /api/music-playlist/playlists` 409 `MUSIC_ROOT_UNSET`；指向不存在目录 → 409 `MUSIC_ROOT_NOT_FOUND`；`GET /api/music-playlist/status` 返回 `configured:false, exists:false` |
| AC-17 | **music-playlist 生成与结构兼容**：沙箱建 `musicRoot/{B目录/a.mp3, b.flac, note.txt}, {A目录/c.mp3}, {空目录/}`，`downloadBaseUrl=http://127.0.0.1:9/download`，`audioExtensions` 默认 → 200 `playlists` 为 2 个（顺序 A目录、B目录）、`name` 为 `"A目录歌单"`/`"B目录歌单"`、`musics` 的 `name` 为去扩展名文件名、B 目录只含 a/b（不含 note.txt）、`url` 形如 `http://127.0.0.1:9/download?path=` + `encodeURIComponent('B目录/a.mp3')`；`totals` = `{playlists:2, tracks:3}`；空目录不产生歌单 |
| AC-18 | **music-playlist 下载安全**：`GET .../download?path=` + `encodeURIComponent('B目录/a.mp3')` → 200、`Content-Type` 匹配扩展名、字节与文件一致；`path=../../.env`、`path=/etc/passwd`、空 `path` → 400 `PATH_INVALID`；`musicRoot` 外建符号链接指向外部文件并以链接名请求 → 403 `PATH_OUTSIDE`；不存在的相对路径 → 404 `NOT_FOUND` |
| AC-19 | **music-playlist 截断与超时**：① 截断（HTTP）：`maxDirs=1` → 200 且 `playlists.length===1`、顶层 `truncated===true`；`maxFilesPerDir=1`（fixture 中至少 1 个目录含 ≥2 首音频）→ 该歌单 `musics.length===1`、歌单 `truncated===true`、`totals.tracks` 按截断后计数。② 超时（离线单测，确定性，不依赖文件数量/磁盘速度）：check.mjs 直接 import `plugins/music-playlist/scan.mjs` 的 `scanPlaylists`，传 `{root: <fixture 目录>, options: {playlistSuffix:'歌单', audioExtensions:'.mp3,.flac,.wav,.m4a,.aac,.ogg,.ape', maxDirs:200, maxFilesPerDir:1000, downloadBaseUrl:'http://127.0.0.1:9/download'}, deadline: Date.now() - 1}`（已过期）→ 返回 `{ok:false, error:{code:'SCAN_TIMEOUT'}}` 且无 `playlists` 键；同一函数传 `deadline: Date.now() + 60000` → 返回 `{ok:true, playlists:[...]}`。③ 路由映射断言：`scripts/check.mjs` 读取 `server.mjs` 源码含 `SCAN_TIMEOUT` 且其分支为 `json(res, 504` |
| AC-20 | **net-tunnel dryRun ports**：fixture `port_datas.json`（含 1 条 `active:true` tcp、1 条 `active:false` tcp、`other_sections.auth.token='SENTINEL...'`）→ `POST /api/net-tunnel/steps/ports {dryRun:true}` 200，`result.preview` 含 `[[proxies]]`、含 `name = "<active 规则名>"`、不含 `active:false` 的规则名、含 `requestHeaders.set.x-from-where = "frp"`（若该规则有 requestHeaders）、`auth.token` 显示 `***` 不含哨兵；`frpFile` 未创建/未改动 |
| AC-21 | **net-tunnel 转换链**：`POST /api/net-tunnel/run {steps:['ports','rathole'], dryRun:false}` → 200 `ok:true` 且两步 `ok:true`；生成 `frpFile`/`ratholeFile`；`ratholeFile` 含 `_zh_`（中文服务名）、`_space_`（含空格服务名）、`your_secret_token_<service>` 占位、不含 http/https 服务、`bind` 端口从 `defaultBindStartPort`(65000) 起；`lucky` 步在 `luckiesJson:[]` 时 `ok:true`（`instances:0`）不报错；`fnos` 步在 `dockerContainers:''` 时 `ok:true, skipped:true, reason:'NO_CONTAINERS'` |
| AC-22 | **net-tunnel 变更轮询**：默认配置（`enabledWatch:false`）下改 `portFile` → 60s 内 `GET /api/net-tunnel/status` 的 `lastRun.at` 不变、无 `netTunnel.watch` 触发记录；沙箱设 `enabledWatch:true, watchEveryMs:5000, minChainIntervalMs:15000, dockerContainers:''` 重启 → 改 `portFile` → ≤15s 内 `watch.lastTriggeredAt` 更新且 `lastRun.trigger==='watch'`；15s 内再改一次 → 只触发 1 次且 `watch.pendingChange===true`，冷却后补跑 1 次；`scheduler` 列表里 `netTunnel.watch` 的 `runs` 递增 |
| AC-23 | **net-tunnel 远程失败处理**：`luckiesJson` 配 1 个 `baseUrl=http://127.0.0.1:1` 的实例、`.env` 沙箱提供该实例 token → `POST /api/net-tunnel/run {steps:['lucky','onePanel','fnos']}` 返回 200 且 `ok:false`，`steps[0].ok===false` 且 `error.code ∈ {'UPSTREAM_UNREACHABLE','TIMEOUT'}`，`steps[1].skipped===true`、`steps[2].skipped===true`；整次响应耗时 ≤ `stepTimeoutMs + 3000`（证明无 sleep 8 阻塞）；`stepTimeoutMs` 设 1000 时 `error.code==='TIMEOUT'` |
| AC-24 | **net-tunnel 凭据门禁与敏感值**：缺 `NET_TUNNEL_LUCKY_<ID>_TOKEN` → `lucky` 步 `ok:false, error.code==='MISSING_CREDENTIAL'`；响应的所有 JSON 与 `GET /api/logs` 不含 `.env` 中的 token 值、不含 `other_sections.auth.token` 值；`GET /api/net-tunnel/status` 不含任何 token 字段 |
| AC-25 | **net-tunnel TOML 子集**：`parseToml` 纯函数单测：支持 `#` 注释/`[table]`/`[[array.table]]`/字符串/数字/布尔/字符串数组；含内联表 `x = { a = 1 }` 或多行字符串 → `{ok:false, error:{code:'TOML_UNSUPPORTED', line:<正确行号>}}`；`stringifyToml(parseToml(text).value)` 对支持的示例往返等价（check.mjs 断言） |
| AC-26 | **net-tunnel Docker 步**：`dockerSocket` 指向不存在路径 → `POST /api/net-tunnel/steps/fnos {dryRun:false}` 200 `ok:false, error.code==='DOCKER_UNAVAILABLE'`（`dockerContainers` 非空时）；Windows 平台运行时 → `ok:true, skipped:true, reason:'UNSUPPORTED_PLATFORM'`（人工在 Windows 验证）；**手工验证（主控/QA，fnOS 或可连 docker.sock 的 Linux）**：配真实容器名 → `POST .../steps/fnos` 返回 `ok:true, summary.restarted` 含该容器名，`docker ps` 的 `Status` 显示重启时间更新（证据写入 QA 报告） |
| AC-27 | **net-tunnel BUSY**：连续两个 `POST /api/net-tunnel/run`（lucky 步配慢响应/超时 1000ms）并发 → 第二个 409 `BUSY` |
| AC-28 | **password-manager 运行时就绪**：在目标机 `GET /api/password-manager/readyz`：若 `node:sqlite` 可用 → 200 `{ok:true, ready:true, runtime:{sqlite:true}}`；不可用 → 503 且 `error.code==='NOT_READY'`、`reason==='NODE_SQLITE_UNAVAILABLE'`，同时 `GET /api/password-manager/healthz` 200、`GET /api/password-manager/groups` 503 `RUNTIME_UNAVAILABLE`、`plugins/password-manager.catalog.status==='running'`（不崩溃） |
| AC-29 | **password-manager 全流程（`node:sqlite` 可用时）**：沙箱 `.env` 设 `PASSWORD_MANAGER_MASTER_PASSWORD=TestMaster#123`（测试值）；`POST auth/setup {masterPassword:'TestMaster#123'}` → 201 且 `session.token` 非空；再次 setup → 409 `ALREADY_CONFIGURED`；`POST auth/unlock {password:'wrong-pass'}` → 401 `BAD_PASSWORD`；`POST auth/unlock` 正确 → 200 新 token；用 token `POST groups` → 201、`POST groups/:id/items {name,value}` → 201 且响应 `item` 无 `value` 字段、`hasValue:true`；`GET items` 无 `value`；`GET items/:id?reveal=true` 的 `item.value` 等于写入值；`GET items/:id/value` 返回 `{id,value}`；`PUT items/:id {name}` 保持 value 不变；`POST auth/lock` → 200，随后用旧 token 调 `GET items` → 401 `UNAUTHORIZED`、用同一旧 token 调 `GET items/:id?reveal=true` → 401 `UNAUTHORIZED`（`lock` 同时清空全部会话与主密钥，见 §3.7 鉴权顺序）；无 Bearer 访问 `GET groups` → 401 `UNAUTHORIZED`；`DELETE items/:id` → 200 |
| AC-30 | **password-manager 加密格式字节兼容**：写入后由测试用 `node:sqlite` 直接读 `vault.db`（与 AC-29 同条件：运行时无 `node:sqlite` 时本 AC 记 N/A 并写明原因）：`meta` 键集合包含 `kdf_salt/master_verifier/master_verifier_challenge`；`vault_items.value_cipher` 匹配 `^v1:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$` 且三段 base64url 解码后长度 12/≥0/16；`pragma table_info(vault_items)` 列名含 `metrica`；用 Python 参考实现（`V:\fastapi\app\password_manager\crypto.py`，本地脚本只读副本运行）对同一条目 `decrypt(cipher, derive_master_key(password, salt), 'item:<id>')` 成功还原明文（check.mjs 离线用固定测试向量：同一 password/salt/明文在 Node 实现加密→Python 解密 = 明文，证据留存 QA 报告） |
| AC-31 | **password-manager 真实库兼容（手工，QA/主控，G5 前）**：把 `V:\fastapi\data\password_manager\vault.db`、`vault.db-wal`、`vault.db-shm` 三件套拷入目标机 `data/password-manager/`；`.env` 填原 `PASSWORD_MANAGER_MASTER_PASSWORD`；启动后 `readyz` 200、`POST auth/unlock` 200、`GET groups` 条目数与分组数与原库一致（原库：1 分组 1 条目）、`GET items/:id?reveal=true` 值与原 FastAPI 服务返回一致（比对不打印明文）；证据：QA 报告记录「一致/不一致」结论与命令输出（脱敏） |
| AC-32 | **password-manager 门禁与校验**：`.env` 无 `PASSWORD_MANAGER_MASTER_PASSWORD` → `POST auth/setup` 403 `SETUP_LOCKED`；设了但请求体不一致 → 403 `FORBIDDEN`；主密码 7 位 → 400 `WEAK_PASSWORD`；分组名重复 → 409 `GROUP_NAME_CONFLICT`；同分组条目名重复 → 409 `ITEM_NAME_CONFLICT`；`value` 8193 字节 → 400 `VALIDATION` 且 `GET items` 里无该条目；`metrica` 超 2048 字节 → 400 `VALIDATION` |
| AC-33 | **password-manager 会话 TTL 与重启**：① 会话模块单测（确定性）：check.mjs 直接 import `plugins/password-manager/session.mjs`，`const now = { t: 1_000_000 }; const store = createSessionStore({ ttlMs: 60000, now: () => now.t })`；`mint()` 得 `token`、`expiresAt`（ISO，解析后 === `1_060_000`）；`now.t = 1_059_999` 时 `verify(token) === true`；`now.t = 1_060_000` 时 `verify(token) === false`（边界含等号）；重新 `mint()` 后 `now.t = 1_030_000` 调 `refresh(token)` → 新 `expiresAt` 解析后 === `1_090_000`，`now.t = 1_089_999` 时 `verify===true`、`now.t = 1_090_000` 时 `verify===false`；`revoke(token)` 后 `verify===false`；`clear()` 后所有 token `verify===false`。② HTTP 层（`node:sqlite` 可用时）：unlock 后记 `expiresAt0`，`POST /api/password-manager/session/refresh` → 200 且 `Date.parse(session.expiresAt) > Date.parse(expiresAt0)`；重启沙箱进程后用旧 token 请求 `GET /api/password-manager/groups` → 401 `UNAUTHORIZED`；`GET /api/password-manager/readyz` 的 `unlocked === false` |
| AC-34 | **password-mcp 只读接口**：沙箱 `.env` 设 `PASSWORD_MANAGER_MCP_TOKEN=TestMcpToken`；`GET /api/password-mcp/health` → 200 `{ok:true, tokenConfigured:true}`；无 Bearer 或错 Bearer 访问 `list_groups` → 401 `UNAUTHORIZED`；正确 Bearer：`list_groups` 200 含分组；`list_items` 每项无 `value` 键（`JSON.stringify` 不含 `"value"`）；未解锁时 `get_token?id=<id>` → 428 `VAULT_LOCKED`；解锁后 `get_token?id=<id>` → 200 `{ok:true,id,name,value}` 且值等于写入明文；`get_token?group=<g>&name=<n>` 同样命中；两种定位都不给 → 400 `VALIDATION`；`getTokenEnabled=false` → 403 `GET_TOKEN_DISABLED`；1 分钟内请求超 `rateLimitPerMinute`（设 2 测）→ 第 3 次 429 `RATE_LIMITED`；缺 `PASSWORD_MANAGER_MCP_TOKEN` → `list_groups` 503 `MCP_TOKEN_UNSET` |
| AC-35 | **密码域不泄漏**：全流程测试用明文值 `SENTINEL_SECRET_VALUE` 与测试主密码 `TestMaster#123`：`GET /api/logs?limit=300`、测试捕获的 stdout/stderr、所有错误响应 `error.message`、`GET /api/password-manager/groups` 与 `list_items` 响应、`GET /api/password-mcp/list_items` 响应均不含这两个字符串（唯一允许出现明文的位置是 `reveal`/`get_token` 的成功响应 `value` 字段） |
| AC-36 | **stock-analysis 指标与评分纯函数（离线）**：check.mjs 直接 import `plugins/stock-analysis/indicators.mjs`，喂 30 根固定 K 线 fixture：断言 `ma5/ma10/ma20`、`ema12/ema26`、`rsi14`、`macd.dif/dea/hist`、`boll.upper/mid/lower` 与手算/快照值一致（4/2 位小数）；`calcScore` 对 3 组构造数据分别得 `bullish/neutral/bearish` 与对应 `parts`；29 根输入 → `{ok:false,error:{code:'INSUFFICIENT_DATA'}}`；`toSymbol('600519')==='sh600519'`、`toSymbol('000001')==='sz000001'`、`toSymbol('920001')==='bj920001'`、`toSymbol('abc')` 非法 |
| AC-37 | **stock-analysis HTTP（联网，非 offline）**：`GET /api/stock-analysis/analyze?code=600519&ai=0` → 200 且含 `quote.price`（数值）、`indicators.rsi14`（数值）、`score.total`（0–100 整数）、`score.rating`；`code=abc` → 400 `CODE_INVALID`；`config.dsh.ask.enabled=false` 时 `ai=1` → 403 `AI_DISABLED`；`POST /api/stock-analysis/ai {code:'600519',mode:'sentiment'}` 在 AI 关闭时 → 403 `AI_DISABLED`，开启时 → 200 且 `text` 非空、`/api/health.ai.stats` 计数增加 |
| AC-38 | **stock-analysis 阈值配置与不直连**：① 阈值判定（离线纯函数）：check.mjs import `plugins/stock-analysis/indicators.mjs` 的 `calcScore(indicators, closes, options)`，对构造出 `total === 50` 的 fixture：`{buy:70, sell:40}` → `rating === 'neutral'`；`{buy:50, sell:30}` → `rating === 'bullish'`（边界含等号：`score >= buy`）；`{buy:80, sell:50}` → `rating === 'bearish'`（边界含等号：`score <= sell`）。② 配置持久化（HTTP，联网）：`POST /api/plugins/config {name:'stock-analysis', values:{scoreBuyThreshold:50, scoreSellThreshold:30}}` → 200 且 `restartRequired === true`；重启沙箱后 `GET /api/stock-analysis/score?code=600519` 的 `thresholds` 等于 `{buy:50, sell:30}`；保存 `{scoreBuyThreshold:50, scoreSellThreshold:60}` → 400。③ 不直连：`grep -rn "openai\|deepseek\|api\.openai\.com\|api\.deepseek\.com" plugins/stock-analysis plugins/gp-ledger plugins/gp-strategy` 无命中；`plugins/stock-analysis/index.mjs` 与 `plugins/gp-strategy/index.mjs` 源码均含 `lib/ai.mjs`（DSH 入口）且不含直连 AI 域名的 `fetch(` |
| AC-39 | **gp 阶段顺序与基板依赖**：`02-task-board.md` 中 gp 相关任务全部位于 P4/最后波次且 `blockedBy` 指向 P0~P3 完成（主控在拆单阶段核对，证据：任务板）；`GET /api/plugins` 里 `gp-ledger.deps` 含 `market-quote`、`gp-strategy.deps` 含 `market-quote`、`stock-analysis.deps` 含 `market-kline` 与 `market-quote`；停用 `market-quote` 重启后这两个插件状态为 `blocked` 且路由 503 |
| AC-40 | **gp-ledger 纯函数（离线）**：import `plugins/gp-ledger/apply.mjs`：`applyOrder` 初始账本买 100 股 @100（feeRate 0.0003, minFee 5）→ `fee=5`（`max(3,5)`）、`cash=100000-10005=89995`、`qty=100`、`avgCost=(10000+5)/100=100.05`；再买 100 股 @110 → `fee=5`、`avgCost=(100.05*100+11000+5)/200=105.5`、现金再减 11005；卖 50 股 @120 → `cash += 6000-5=5995`、`qty=50`、`avgCost` 仍 105.5；超出 `maxPositionPct`、`maxPositions`、`INSUFFICIENT_CASH`、`INSUFFICIENT_POSITION`、非 `lotSize` 倍数分别返回对应 error.code；`markToMarket` 缺价条目 `priced:false` 且用 `avgCost` 估值 |
| AC-41 | **gp-ledger HTTP（联网）**：沙箱初始 `GET /api/gp/account` → `cash===100000, positions==[], totalAssets===100000, pnl===0`；`POST /api/gp/order {side:'buy', code:'600519', qty:100}` → 200，`trade.fee === round(max(price*100*0.0003, 5), 2)`，`account.cash === 100000 - amount - fee`；`GET /api/gp/trades` 含该笔；`POST /api/gp/order {side:'buy', code:'600519', qty:150}` → 400 `VALIDATION`；`side:'sell', qty:100` → 200 且持仓清空；`POST /api/gp/reset {confirm:false}` → 400 `VALIDATION`，`{confirm:true}` → 200 且 `.tmp/backups/data/ledger.json.bak` 存在；`data/gp/ledger.json` 为合法 JSON 且 `version===1`；重启沙箱后 `account` 恢复 |
| AC-42 | **gp-ledger 不双写**：整个 gp 流程后 `config.json` 与 `data/alerts.json` 未被修改（沙箱比对哈希）；`GET /api/portfolio` 结果不变（实盘持仓独立于模拟账本）；`grep -rn "smtp\|qyapi\|openai\|deepseek\|tushare\|akshare\|baostock\|register\|login\|jwt" plugins/gp-ledger plugins/gp-strategy` 无命中（注释/说明除外，断言用代码行模式） |
| AC-43 | **gp-strategy 图校验**：`POST /api/gp/strategies` 创建 `data_source→filter→output`（3 节点 2 边）→ 201；未知类型 → 400 `UNSUPPORTED_NODE`；A→B→A 成环 → 400 `CYCLE`；边指向不存在节点 → 400 `DANGLING_EDGE`；节点 id 重复 → 400 `DUPLICATE_ID`；无 `data_source` → 400 `NO_DATA_SOURCE`；31 个节点（`maxNodes=30`）→ 400 `TOO_LARGE`；同名 → 409 `NAME_CONFLICT`；`GET /api/gp/strategies/node-types` 返回 8 类且每类含 `configFields` |
| AC-44 | **gp-strategy 执行**：`POST /api/gp/strategies/sample` 返回示例（不落盘）；用示例保存后 `POST /:id/execute {dryRun:true}` → 200 `ok:true, execution.status==='ok'`，`steps` 长度 = 节点数且每步含 `nodeId/type/status/ms/summary`，本次不写 `executions`；`dryRun:false` 时写 `executions` 且 `strategies.json` 更新；`output` 节点在 `notify` 停用时 `status:'failed'`、`error.code==='NOTIFY_UNAVAILABLE'`、整体 `status:'partial'`（不 500）；`ai_analysis` 节点：`config.dsh.ask.enabled=false` 时 `status:'failed'`、`error.code==='AI_DISABLED'` 且 `/api/health.ai.stats` 计数不增加，开启时 `status:'ok'` 且 `text` 非空；并发两次 execute → 第二次 409 `BUSY`；`toggle {active:false}` 后 execute 非 dryRun → 409 `INACTIVE` |
| AC-45 | **gp-strategy 自动执行默认关闭**：`GET /api/plugins` 或 `GET /api/gp/strategies/status` 显示 `autoRun:false`；`scheduler` 列表里 `gpStrategy.autoRun` 的 `enabled === false` 且 `runs === 0`；`autoRun=true, autoRunEveryMs=60000`（测试值，重启沙箱）→ 每 5s 轮询 `GET /api/health.scheduler`，至多等待 90s，断言 `gpStrategy.autoRun.runs ≥ 1`（超时即判失败）；该 job 在 `scheduler` 快照中 `timeout === 240000` |
| AC-46 | **页面插件与导航**：`plugins-ui/manifest.json` 含 5 个新 `path`；`GET /ui/port-manager/index.js`、`/ui/port-panel/index.js`、`/ui/music-playlist/index.js`、`/ui/password-manager/index.js`、`/ui/gp/index.js` 均 200；`GET /ui/../server.mjs` 仍 404；`public/app.js` 的 `HUBS` 中 `system.tabs` 含 4 个新 id 且 `LEGACY_ROUTES` 含 4 条映射；浏览器打开 `#/port-manager` 重定向到 `#/system/port-manager` 且导航高亮；`#/gp` 为独立入口 |
| AC-47 | **页面操作反馈走查（QA，浏览器）**：按 §4.2 表逐页面逐操作执行，每条操作均有可见反馈（成功/失败/进行中），空态/错误态/加载态/禁用态可见；危险操作（删除规则、删除分组/条目、锁定、重置账本）弹 `window.workbenchConfirm` 或页面确认；消息条使用 `.pl-msg tone-ok|tone-warn`；证据：截图存 `.tmp/session-<日期>/`（不提交），QA 报告逐项打勾 |
| AC-48 | **布局断言（getBoundingClientRect）**：在 1280×800 与 1920×1080 视口，5 个新页面在常规与「长名称/500 行/长值」数据下：`document.documentElement.scrollWidth <= document.documentElement.clientWidth`（页面无横向溢出）；表格容器 `clientWidth >= scrollWidth` 或容器自身 `overflow-x:auto` 且不撑破父级；弹窗（`.dialog`/`pw-card`）`top >= 0 && bottom <= innerHeight`、`height <= 0.9*innerHeight` 且可滚动；按钮在 `disabled` 时高度与启用态差 ≤ 1px；密码库输入框错误态边框可见；截断胶囊不换行（`white-space:nowrap`） |
| AC-49 | **敏感文件与痕迹**：`git check-ignore -v data/password-manager/vault.db data/password-manager/vault.db-wal data/port-manager/port_datas.json data/net-tunnel/state.json` 均有命中规则；`git status --porcelain` 不出现哨兵值相关文件；`grep -rn "PASSWORD_MANAGER_MASTER_PASSWORD=\S\|PASSWORD_MANAGER_MCP_TOKEN=\S\|NET_TUNNEL_" README.md docs/ .workflow/FLOW-001-fastapi-plugins/01-design.md` 只余键名与占位（无真实值） |
| AC-50 | **新插件不含 console / setInterval / 监听端口**（与 AC-3/AC-5 合并执行）：`node --check` 全部新文件通过；`scripts/check.mjs` 语法组包含 9 个新插件与 5 个新页面脚本（页面脚本在 `public/*.js` 之外，check.mjs 可另加 `node --check plugins-ui/*/index.js` 断言）；新增断言全绿 |
| AC-51 | **不依赖原 FastAPI**：`grep -rn "18081\|127\.0\.0\.1:8008\|63000\|64001\|64002\|/port_manager/api\|/password_manager/api" plugins/ plugins-ui/ lib/ server.mjs` 新增段无命中（只允许注释/文档说明迁移来源）；在停止原 FastAPI 容器（或目标机从未运行它）情况下，AC-6~AC-48 的离线子集全部通过（QA/主控手工） |
| AC-52 | **迁移步骤文档可执行**：`docs/10-fnos-plugins.md` 含：`.env` 新键清单、`vault.db` 三件套拷贝命令（Linux）、`port_datas.json` 拷贝命令、`.tmp/backups/data/` 位置、`npm run check:offline` 验证命令、重启命令；按文档在空环境走一遍能到 `readyz` 200 且 `GET /api/plugins` 无 failed（QA 手工走查） |
| AC-53 | **`net-tunnel` 不阻塞事件循环**：`POST /api/net-tunnel/run`（真实模式，lucky 指向慢地址超时 1000ms）执行期间并发 `GET /api/health` 在 200ms 内返回（事件循环未被同步等待卡住） |
| AC-54 | **文档与清单同步**：`docs/01-plugin-api.md` 现有插件表补 9 行（名称/版本/依赖/对外接口）；`docs/06-ops.md` 环境变量表补 4 类键名；`docs/00-architecture.md` 与 `README.md` 提及新插件目录与端口不变（3090）；`scripts/check.mjs` 新增的「文档存在」断言通过 |
| AC-55 | **无密钥泄漏与错误信封一致**：随机挑 10 条新路由在未配置/错误输入/插件停用三种情况下的响应，均满足 `{ok:false, error:{code, message}}` 且 `message` 为中文、≤300 字符、不含 `SENTINEL` 测试哨兵、不含 `Bearer`；`GET /api/logs?limit=300` 无 `authorization` 字段原始值 |

## 13. 未决问题（≤3 项且各有负责人与节点）

| # | 问题 | 负责人 | 节点 |
|---|---|---|---|
| 1 | 目标运行机的 Node 版本与 `node:sqlite` 可用性（决定 `password-manager` 落到真实 SQLite 还是降级不可用）：在目标机执行 `node -v`，若 ≥ 22.13（或 ≥ 22.5 且启动带 `--experimental-sqlite`）则按 DECISION-003 主方案落地；若为 20.x，由主控决策「升级 Node（推荐）」或「本 FLOW 接受 `password-manager` 降级并在 README 写明」，并登记 DECISION 补充 | 主控 | G1 评审前（design → breakdown 之间） |
| 2 | 根 `.env` 新增键的真实值由谁填、是否随私有仓库提交：`PASSWORD_MANAGER_MASTER_PASSWORD`（须与 fnOS 原 `PASSWORD_MANAGER_MASTER_PASSWORD` 一致才能解锁既有 `vault.db`）、`PASSWORD_MANAGER_MCP_TOKEN`（建议随机 32B base64url）、`NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`。现状 `.gitignore` 让根 `.env` 随私有仓库跟踪，提交策略由项目负责人拍板；实现者只写键名不写值 | 项目负责人 | P2 开工前（P1 对 `NET_TUNNEL_*` 同理，不晚于 P1 开工） |
| 3 | 原 `config/*.ini` 中的非密钥运行参数（Lucky 各实例 `baseUrl/ruleName/listenPort/enableTls/network/defaultProxy`、1Panel `baseUrl/savePath/composeFile/containers`、`FnOS` 容器名列表、frp/rathole 输出路径）由谁转录进 `config.json plugins['net-tunnel']`：设计只给键名与默认值，不摘录 ini 内容；需要项目负责人或主控在 P1 开工前按 fnOS 实际值填好（如涉及外网地址由负责人自己掌握，不写入痕迹） | 项目负责人 / 主控 | P1 开工前（net-tunnel 开发前） |

> **[更新 2026-12-19]** 未决 1~3 已由用户答复关闭，关闭结论见 §13.1。

### 13.1 未决关闭记录（2026-12-19，用户答复）

> 本节为追加记录：原 §13 表内三行保留不改写；以下为用户 2026-12-19 的答复摘要与据此确定的执行口径。值类信息（密钥、外网地址、容器名实值）**一律不写进本文档与 `.workflow/` 痕迹**，只写键名与去向。

**未决 1（`node:sqlite` / 目标机运行时）——关闭**
- 用户答复（原话摘要）：「目标机支持，可连接真实db」。
- 结论：目标运行机支持 `node:sqlite`、可连接真实 `vault.db`；`password-manager` 按 **DECISION-003 主方案**落地（`node:sqlite` 直接读写 `vault.db`，不再把「可能降级不可用」当主路径）。
- 运行时探测与 `available:false`（`NODE_SQLITE_UNAVAILABLE` / `DB_OPEN_FAILED`）分支**仅作为防御性兼容保留**（不删、不弱化；`readyz` 503 语义不变）。
- 验收口径：AC-28、AC-29、AC-30、AC-31 中「`node:sqlite` 可用时」的条件仍成立且**目标机应满足**；QA 在目标机执行 AC-29/AC-30/AC-31（AC-31 真实 `vault.db` 三件套拷贝解锁为必测项，不再按「是否可用」跳过）。
- 未决原负责人/节点（主控 / G1 前）随之解除；§11 风险表「目标机 Node 版本 < 22.13…」一行已追加更正说明（风险降级为「Node 升级导致实验性 API 变更」，缓解仍按 DECISION-003 将 sqlite 访问隔离在 `plugins/password-manager/db.mjs`）。

**未决 2（根 `.env` 新增键的值与提交）——关闭**
- 用户答复（原话摘要）：「env新增的值可以先用旧值，当前项目也是我的私有项目，可以直接记录」。
- 结论：新增 `.env` 键的值**采用旧 fastapi 环境对应旧值**，由主控/实现者在 P2 开工前（`NET_TUNNEL_*` 不晚于 P1 开工）迁入根 `.env`；本项目为私有仓库、根 `.env` 随仓库版本管理，**允许写入与提交**；新增键不再等待项目负责人手填。
- 对应关系（只写键名，不写值）：

| 新键（根 `.env`） | 来源（旧 fastapi 侧键名） | 约束 |
|---|---|---|
| `PASSWORD_MANAGER_MASTER_PASSWORD` | 旧 `PASSWORD_MANAGER_MASTER_PASSWORD` | 必须与既有 `vault.db` setup 时使用的主密码一致才能解锁（AC-31） |
| `PASSWORD_MANAGER_MCP_TOKEN` | 旧 `MCP_BACKEND_TOKEN`（旧值） | `password-mcp` 的 bearer；未设仍 503 `MCP_TOKEN_UNSET` |
| `NET_TUNNEL_LUCKY_<ID>_TOKEN` | 旧 Lucky 各实例的 `OpenToken` | `<ID>` 拼写规则见 §3.6（大写、非 `[A-Z0-9]` 转 `_`） |
| `NET_TUNNEL_ONEPANEL_API_KEY` | 旧 `AliOnePanel.ApiKey` | 签名 `md5("1panel"+key+ts)` 用 |

- **边界（不因本答复放宽）**：值为密钥类，**只进根 `.env`**；`.workflow/` 全部痕迹（含本设计、决策、任务卡、timeline）、`README.md`、`docs/`、日志、对话一律**只写键名不写值**；AC-49 的断言（痕迹/文档不得含真实值、日志无哨兵/密钥）保持不变；`GET /api/logs`、错误 message、`GET /api/config` 不得出现这些值。
- 未决原负责人/节点（项目负责人 / P2 前）改为：主控/实现者按旧值迁入（P1 对 `NET_TUNNEL_*` 不晚于 P1 开工，其余 P2 开工前）。

**未决 3（旧 `config/*.ini` 非密钥参数转录）——关闭**
- 用户答复（原话摘要）：「转录参数」。
- 结论：由**主控（实现方）**在 P1 开工前完成转录：只读旧 `config/platform_linux_global_config.ini` 的非密钥运行参数，写入 `config.json` 的 `plugins['net-tunnel']` 对应配置键（键名以 §3.6 为准）：
  - Lucky 各实例 → `luckiesJson`（JSON 数组元素 `{id, baseUrl, ruleName, listenPort, enableTls, network, defaultProxy}`）；
  - 1Panel → `onePanelJson`（`{baseUrl, savePath, composeFile, containers}`）；
  - FnOS 本机容器重启列表 → `dockerContainers`（逗号分隔容器名，设计实际键名；另有 `dockerSocket` 默认 `/var/run/docker.sock` 如需改一并写入）；
  - 输出路径 → `portFile`、`frpFile`、`ratholeFile`（以及 `defaultBindStartPort` 如旧值非默认）。
- 以 fnOS 原值为准；写入完成后由用户确认。原中文注释/示例里的硬编码外网地址按旧配置**实际值**转录进 `config.json`（不照抄源码默认值）。
- **边界**：这些配置值只写 `config.json`（私有仓库，随仓库版本管理）；**不得写进 `.workflow/` 痕迹文档与公开 `docs/`/`README.md`**（包括外网地址、容器名实值）；`01-design.md` 只保留键名与默认值描述。
- 未决原负责人/节点（项目负责人 / 主控 / P1 前）收敛为：主控转录 → 用户确认（不晚于 P1 开工）。

> 本记录**不表示 G1 已通过**：§14 第 1 条（规模升 L / 分批交付）仍待用户裁决，G1 评审与规模决定由主控另行推进。

## 14. 发现与建议（卡外发现，报主控，不在本 FLOW 顺手修）

1. **规模建议升级 L**：本设计落地为 9 后端插件 + 5 页面 + 61 条路由 + check.mjs 新分组 + 5 份 DECISION，按拆单粒度保守估计 25–35 张卡（2 人日/卡以内），远超 intake 的 `scale: M`（≤1 周）阈值；建议主控在 INDEX/STATUS 将其升级为 L，或书面确认「本周只交付 P0~P2，P3/P4 顺延」。gp 已按要求排最后，天然可顺延。
2. **AGENTS.md §4 与 `.gitignore` 不一致**：AGENTS.md 写「密钥、口令放本目录 `.env`（已在 `.gitignore` 里）」，实际 `.gitignore` 第 2 行 `!/.env` 让根 `.env` 被 git 跟踪（已 `git ls-files` 确认），且工作台 `autoCommit` 默认开启（`config.json autoCommit.enabled=true`）。新密钥一旦写入根 `.env` 会被自动提交进私有仓库。本设计按现状处理（只在文档写键名、并要求忽略 `vault.db*`/`port_datas.json`/`net-tunnel` 生成物）；建议主控评估是否修 AGENTS.md 表述或改 `.gitignore`（属规则/仓库策略，不在本 FLOW 动）。
3. **`port_datas.json` 的 `other_sections` 含明文凭据**：真实文件 `V:\fastapi\config\production\portmanager\port_datas.json` 的 `other_sections` 有 `auth.token` 等键（值未读取）。除本设计已做的「不回显、不落日志、`.gitignore` 忽略」外，建议长期把 token 迁到 `.env` 再生成 TOML（会改变既有数据格式，属另一 FLOW，本设计不做以保兼容）。
4. **既有 `scanListeningPorts` 依赖 `ss` 命令**：`server.mjs:601-637` 在无 `ss` 的环境（部分精简容器/Windows）返回空 Map，项目端口归属功能静默为空。`port-panel` 用纯 `/proc` 解析不依赖 `ss`，但其结果不经项目归属；是否让 `/api/projects/ports` 改走 `port-panel` 属既有功能改造，建议另开 FLOW 评估（本设计不动既有路由）。
5. **`lib/log.mjs` 无字段裁剪能力**：它把 `fields` 原样 JSON 化（`lib/log.mjs:12-20`），因此敏感值必须由调用方（插件）自己不入 meta。建议将来给 `log()` 增加键名黑名单（`password/token/authorization/secret`），属框架增强，另开 FLOW。
6. **`node:sqlite` 为实验性 API**：即使版本满足，也应关注 Node 升级带来的 API 变更；建议把「password-manager 的 sqlite 访问层」隔离在 `plugins/password-manager/db.mjs` 一个文件内，便于替换（已在设计的分文件建议中体现，拆单时落实）。
7. **原实现硬编码的外部地址**：`V:/fastapi/app/automatic/lucky/LuckyAPI.py:606`（默认 baseUrl）与 `OnePanel.py:123,149`（打印出的面板地址）含硬编码外网 IP，设计不摘录、不照搬，配置全部走 `luckiesJson`/`onePanelJson`，由负责人填写。**［更正 2026-12-19］** 按 §13.1 未决 3：非密钥参数由主控从旧 `config/platform_linux_global_config.ini` 转录进 `config.json plugins['net-tunnel']`（键：`luckiesJson`/`onePanelJson`/`dockerContainers`/`dockerSocket`/`portFile`/`frpFile`/`ratholeFile` 等），以 fnOS 实际值为准并写入后由用户确认；配置值只写 `config.json`，仍不写进 `.workflow/` 痕迹与 public docs/README。
