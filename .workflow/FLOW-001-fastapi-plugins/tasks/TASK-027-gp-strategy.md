---
id: TASK-027
flow: FLOW-001-fastapi-plugins
name: '[P4 最后阶段] gp-strategy 插件主体 + 路由 + 自动执行调度'
depends: [TASK-026]
parallel_group: G19
phase: P4 最后阶段
status: done
owner: prog-t27
created: 2026-12-19
updated: 2026-12-19
---

# TASK-027：**[P4 最后阶段]** `gp-strategy` 插件主体 + `/api/gp/strategies*` 路由 + `gpStrategy.autoRun` 调度

> **阶段约束（用户指示 / AC-39）**：P4 最后阶段；依赖 TASK-026（链式依赖 TASK-023=P3 完成）。行情用 `market-quote`；通知用 `notify`；AI 用 `lib/ai.mjs`（DSH）；不得重复造基板。

## 目标（做什么、做到什么程度）

按设计 §3.10 实现 `plugins/gp-strategy/index.mjs`（`name:'gp-strategy'`、`deps:['market-quote']`、`ready` 取可选 `notify/news/market-kline` 判空降级；configSchema：`dataFile` 默认 `data/gp/strategies.json`、`maxNodes` 30[1,100]、`maxEdges` 60[1,200]、`maxCandidates` 50[1,200]、`maxExecutionsStored` 50[5,200]、`autoRun` false、`autoRunEveryMs` 300000[60000,86400000]、`execTimeoutMs` 120000[5000,600000]；方法 `list/get/create/update/remove/toggle/nodeTypes/sample/execute/status`；数据 version 1 原子写+备份；创建/更新校验、`NAME_CONFLICT`、`min`/`max` 限制；执行单飞 `BUSY`、未激活非 dryRun `INACTIVE`、`dryRun` 不写 `executions`/不调 `notify`、`executions` 仅留最近 N 条；`output` 节点调 `notify.send`（无 HTML；缺 notify → `NOTIFY_UNAVAILABLE`）；`ai_analysis` 直调 `lib/ai.mjs runHeadless(prompt, ctx.getConfig())`（`dsh.ask.enabled===false`→`AI_DISABLED`，DSH 失败→`AI_FAILED`）；`scheduler.register({id:'gpStrategy.autoRun', every:autoRunEveryMs, tier:'low', timeout:240000, jitter:0.1, enabled:autoRun})`，默认关；`teardown` 注销）；在 `server.mjs` 追加 `/api/gp/strategies*` 11 条路由（按 §3.10 表）。

## 验收标准（逐条自测并留证据）

- [x] AC-43 HTTP：`POST /api/gp/strategies` 创建 3 节点 2 边 → 201；未知类型 400 `UNSUPPORTED_NODE`；A→B→A 400 `CYCLE`；重复/悬空/无数据源/超限/非法字段/`ai_analysis>1` 400 对应 code；GET/PUT/DELETE/toggle/executions 正常 ｜证据: 命令输出
- [x] AC-44 HTTP：`GET /api/gp/strategies/sample` 不落盘；保存样例后 `execute {dryRun:true}` 200 `execution.status==='ok'`、`steps` 每节点含 `nodeId/type/status/ms/summary`、不写 executions；`dryRun:false` 写 executions；`notify` 停用 → `output` 节点 `failed`/`NOTIFY_UNAVAILABLE`、整体 `partial` 不 500；`ai_analysis` 在 `config.dsh.ask.enabled=false` → `failed`/`AI_DISABLED` 且 AI 计数不增，开启 → `ok` 且 `text` 非空；并发 execute 第二次 409 `BUSY`；`active:false` 非 dryRun → 409 `INACTIVE` ｜证据: 输出
- [x] AC-45：`GET /api/gp/strategies/status` 显示 `autoRun:false`；scheduler 列表 `gpStrategy.autoRun` 存在且 `enabled:false`（定义 timeout 240000）；开启后按 `autoRunEveryMs` 触发且单策略失败不影响其他策略/不抛给 scheduler；teardown 注销 ｜证据: 输出（必要时缩短周期测试）
- [x] 通用：`pluginConfig` 合并默认；缺 `market-quote` 被 blocked → 路由 503；无 console/setInterval/监听端口；错误信封统一、敏感值不入日志（AC-4/AC-5/AC-50/AC-55） ｜证据: 输出/源码

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/gp-strategy/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/gp/strategies*` 11 条路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.10、§4.2（策略页反馈依赖）、§5、§6、§10、DECISION-004。
- `ready` 可选取 `ctx.plugins.get('notify'/'news'/'market-kline')`；`stock-analysis` 不是本插件依赖，策略 AI 节点直调 `lib/ai.mjs`。
- 不写 `data/alerts.json`/`config.json`；不直连 SMTP/企微；`data/gp/strategies.json` 随仓库版本化（gitignore 不忽略 `data/gp/`）。
- 契约（DECISION-006 / P-3 / G-16 / G-18）：`nodeTypes()` 返回 `configFields` 固定 `{key,label,type,options?,placeholder?}`，`type ∈ 'text'|'number'|'select'|'boolean'|'codes'`，`options` 为 `[{value,label}]`；`condition` 枚举 `'always'|'true'|'false'`；供 TASK-028 动态表单渲染。

## 实现契约（执行者记录，供 TASK-028 / TASK-030 对接）

### 插件对象（`plugins/gp-strategy/index.mjs`，新增）
- 默认导出 `{ name:'gp-strategy', description(≤120), version:'1.0.0', deps:['market-quote'], configSchema, setup(ctx), ready(ctx), teardown() }`。
- `configSchema` 8 项：`dataFile` text default `data/gp/strategies.json`；`maxNodes` 30[1,100,1]；`maxEdges` 60[1,200,1]；`maxCandidates` 50[1,200,1]；`maxExecutionsStored` 50[5,200,5]；`autoRun` false；`autoRunEveryMs` 300000[60000,86400000,60000]；`execTimeoutMs` 120000[5000,600000,1000]（number 带 min/max/step）。
- `setup(ctx)` 返回对外方法：`list`、`get`、`create`、`update`、`remove`、`toggle`、`nodeTypes`、`sample`、`execute`、`listExecutions`、`status`（**`listExecutions` 为设计 §3.10 方法清单外新增的只读方法**，供 `GET /api/gp/strategies/executions`；其余 10 个与设计同名）。
- `ready(ctx)`：经 `ctx.plugins.get(name)` 探活可选 `notify`/`news`/`market-kline` 并记 `info` 日志 `gp-strategy ready`（缺失只降级不抛错；`notify` 缺失时 `output` 节点 `NOTIFY_UNAVAILABLE`）。
- `teardown()`：注销 `gpStrategy.autoRun`、清内存 `busy`/`lastExecutionAt`（模块级 activeTeardown/activeReady，沿用 gp-ledger 风格）。
- 数据：文件不存在按空结构 `{version:1, strategies:[], executions:[], updatedAt}` 起（不预写）；首次写 `mkdir recursive`；写走 `withFileLock` + `writeJsonAtomic(..., {backup:true, backupDir:ctx.backupDir})`；损坏 JSON / `version!==1` / 字段结构非法 → `DATA_CORRUPT`（message 带文件路径不含内容，不覆盖）；`dataFile` 相对 `..` 逃出 ROOT 回退到 `ctx.dataDir/gp/strategies.json`；`executions` 追加后只保留最近 `maxExecutionsStored` 条。
- 方法返回统一 `{ok:true,...}` / `{ok:false,error:{code,message(≤300)}}`：
  - `list({kind?})` → `{ok:true, strategies:[{id,name,description,kind,active,nodeCount,edgeCount,updatedAt}]}`（不返回 graph/executions；`kind` 非法 → `VALIDATION`）；
  - `get(id)` → `{ok:true, strategy}`（含完整 `graph`）/ `NOT_FOUND`；
  - `create(input)` → `{ok:true, strategy}`（`name` 1–100 字符、`description` ≤500、`kind` 必填 ∈ `rule|flowchart`、`active` 可选 boolean 默认 true、`graph` 经 `validateGraph(graph,{maxNodes,maxEdges,maxCandidates})` 错误码透传；同名 `NAME_CONFLICT`；uuid id；节点规范化保留 `{id,type,name,order,config}` + 可选输入 `custom_code`(string)/`position`(object)，边 `{id,from,to,condition}`（缺省 `always`））；
  - `update(id,input)` 部分更新 `name/description/kind/active`，`graph` 给则整体替换并重校验；`updatedAt` 更新；404/409/400 同上；
  - `remove(id)` → `{ok:true}`；`toggle(id,{active})` → `{ok:true, strategy}`（`active` 必须 boolean）；
  - `nodeTypes()` → `{ok:true, nodeTypes:[{type,label,configFields}] (8 类), edgeConditions:['always','true','false']}`（`edgeConditions` 为 DECISION-006/G-18 契约的 additive 字段；`configFields` 原样来自 engine `nodeTypes()`）；
  - `sample({kind?}|kind)` → `{ok:true, sample:{name,kind,graph}}`（缺省 `flowchart`；非法 kind → `VALIDATION`；不落盘）；
  - `execute(id,{dryRun?})` → `{ok:true, execution}`（`execution = {id,strategyId,at,trigger:'manual'|'auto'|'dryRun',status:'ok'|'partial'|'failed',ms,steps:[{nodeId,type,status,ms,summary,error?,dryRun?}]}`；`dryRun:true` → `trigger:'dryRun'`、不写 executions、不调 notify；非 dryRun 追加 executions 并截断；`active:false` 且非 dryRun → `INACTIVE`；进行中并发 → `BUSY`（手动与自动共享单飞）；`NOT_FOUND`；`dryRun` 非布尔 → `VALIDATION`）；
  - `listExecutions({strategyId?,limit?})` → `{ok:true, executions:[...]}`（最新在前；`limit` 1–50 默认 10，非整数/越界 → `VALIDATION`；`strategyId` 不在 strategies → `NOT_FOUND`）；
  - `status()` → `{ok:true, available:true, autoRun, autoRunEveryMs, busy, lastExecutionAt:string|null}`。
- `deps` 组装：`getWatchlist()` 现读 `config.market.stocks/etfs/bonds`（元素兼容字符串或 `{code|symbol}` 对象，去重）；`getQuotes(codes)` 只调 `market-quote.quotes(codes)` 并映射 `{code,name,price,changePct,prevClose}`（缺价 null；插件异常抛出 → engine `DATA_UNAVAILABLE`）；`runAi(prompt)` 先判 `config.dsh?.ask?.enabled === false` → `{ok:false,error:{code:'AI_DISABLED'}}`（**不调用 `runHeadless`，AC-44 AI 计数不增**），否则 `runHeadless(prompt, fullConfig)` → `{ok:true,text}` / `{ok:false,error:{code:'AI_FAILED',message≤300(不含 prompt，优先用 res.hint 或 DSH code)}}`，空文本 → `AI_FAILED`；`sendNotify` **仅在 `ctx.plugins.get('notify')` 可用时注入**（`notify.send({level,title,body})`；返回 `ok!==true`/异常 → `{ok:false}` → engine `NOTIFY_FAILED`；**未注入 → `NOTIFY_UNAVAILABLE`**，避免注入后误映射为 `NOTIFY_FAILED`）；`now:()=>Date.now()`。engine `options` 传 `{maxNodes,maxEdges,maxCandidates,execTimeoutMs,dryRun,now}`。
- 调度：`scheduler.register({ id:'gpStrategy.autoRun', every: autoRunEveryMs, tier:'low', timeout:240000, jitter:0.1, enabled: autoRun, run: async () => autoRunTick() })`（`lib/scheduler.mjs` 原生支持 `enabled`，`list()` 返回 `enabled:false` 且不排 timer）；`autoRunTick`：`busy` → 返回 `{ok:true,skipped:true}` 不写记录；读数据失败只记日志不抛；遍历 `active:true` 策略按存储顺序执行 `trigger:'auto'`，单策略失败/异常只记日志与 `failed` 计数，不抛给 scheduler；`teardown` 注销。

### HTTP 路由（`server.mjs`，仅追加 117 行；**插入位置在 gp-ledger `/api/gp/*` 段之前**）
> ⚠ 与派发词「在 gp-ledger 段之后」的偏差及原因见「发现与建议」第 1 条：gp-ledger 段对未匹配的 `/api/gp/*` 直接回 404，放其后会被抢先拦掉；本段只匹配 `/api/gp/strategies` 及其子路径，未改 gp-ledger 任何行。

| 方法/路径 | 插件调用 | 成功 | 失败（状态→code） |
|---|---|---|---|
| GET `/api/gp/strategies`（`?kind=` 透传，空值忽略） | `list({kind?})` | 200 `{ok,strategies}` | 400 `VALIDATION`、500 `DATA_CORRUPT` 等 |
| POST `/api/gp/strategies` | `create(body)` | **201** `{ok,strategy}` | 400 校验类、409 `NAME_CONFLICT`、409 `DATA_CORRUPT` |
| GET `/api/gp/strategies/node-types` | `nodeTypes()` | 200 `{ok,nodeTypes,edgeConditions}` | — |
| GET `/api/gp/strategies/sample`（`?kind=`，缺省 flowchart） | `sample(kind)` | 200 `{ok,sample}` | 400 `VALIDATION` |
| GET `/api/gp/strategies/:id` | `get(id)` | 200 `{ok,strategy}` | 404 `NOT_FOUND`、500 `DATA_CORRUPT` |
| PUT `/api/gp/strategies/:id` | `update(id,body)` | 200 `{ok,strategy}` | 400/404/409（`NAME_CONFLICT`、`DATA_CORRUPT`） |
| DELETE `/api/gp/strategies/:id` | `remove(id)` | 200 `{ok:true}` | 404 `NOT_FOUND`、409 `DATA_CORRUPT` |
| POST `/api/gp/strategies/:id/toggle` | `toggle(id,body)` | 200 `{ok,strategy}` | 400 `VALIDATION`、404、409 `DATA_CORRUPT` |
| POST `/api/gp/strategies/:id/execute` | `execute(id,body)` | 200 `{ok,execution}`（`execution.status` 可 partial/failed 仍 200） | 400 `VALIDATION`、404、409 `BUSY`/`INACTIVE`、409 `DATA_CORRUPT` |
| GET `/api/gp/strategies/executions`（`?strategyId=&limit=`） | `listExecutions({strategyId?,limit?})` | 200 `{ok,executions}` | 400 `VALIDATION`（limit 非数字/越界）、404 `NOT_FOUND`（strategyId 不存在） |
| GET `/api/gp/strategies/status` | `status()` | 200 `{ok,available,autoRun,autoRunEveryMs,busy,lastExecutionAt}` | — |

- 静态段（`node-types`/`sample`/`executions`/`status`）先于动态 `^/api/gp/strategies/([^/]+)(/toggle|/execute)?$` 匹配；插件缺位（未启用/缺 `market-quote` 被 blocked）→ 503 `{ok:false,error:{code:'PLUGIN_UNAVAILABLE',message:'gp-strategy 插件未装载'}}`；未知子路径/方法 → 404 `{ok:false,error:{code:'NOT_FOUND',message:'未知接口: …'}}`；请求体非对象 → 400 `VALIDATION`；畸形 JSON → `readJson` 既有信封（DECISION-006 豁免）。
- 错误码→HTTP：400 = `VALIDATION/UNSUPPORTED_NODE/DUPLICATE_ID/DANGLING_EDGE/CYCLE/NO_DATA_SOURCE/TOO_LARGE`；409 = `NAME_CONFLICT/BUSY/INACTIVE`；404 = `NOT_FOUND`；503 = `PLUGIN_UNAVAILABLE`；`DATA_CORRUPT` 读 500 / 写（POST/PUT/DELETE/toggle/execute）409；其余 500。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit；按派发词/`commit_policy: auto` 交主控/自动提交流程） | `plugins/gp-strategy/index.mjs`（新增） | `gp-strategy` 插件主体：configSchema/setup 方法（list/get/create/update/remove/toggle/nodeTypes/sample/execute/listExecutions/status）/ready/teardown/数据原子写+备份/单飞/`gpStrategy.autoRun` 调度/AI 只走 `lib/ai.mjs`/通知只走 `notify.send`/行情只走 `market-quote.quotes` |
| 同上 | `server.mjs`（仅追加 `/api/gp/strategies*` 段，+117 插入 0 删除） | 11 条路由 + 错误码映射 + 503/404 信封；插入在 gp-ledger 段之前（见发现与建议 1）；未改既有段 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-027-gp-strategy.md`（本卡回填） | 契约/自测证据/耗时/发现/状态日志；frontmatter 留主控 |

> 未改其它卡/设计/任务板/`lib/`/其它 `plugins/*`/`plugins-ui/`/`public/`/`config.json`/`.env`/真实 `data/`；`.tmp/session-2026-12-19/task-027/` 自测临时文件已清理（只删自己的子目录）。

## 自测证据

- 环境：Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；UNC 共享盘，按派发词不跑 `npm run check:offline`；全程**不联网、不调用真实 AI/DSH、不写真实 `data/`/`config.json`/`data/alerts.json`**。
- 语法：`node --check plugins/gp-strategy/index.mjs` → `PLUGIN_CHECK_OK`；`node --check server.mjs` → `SERVER_CHECK_OK`。
- 禁用项 grep（插件）：`console\.|setInterval\(|\.listen\(|Math\.random|smtp|qyapi|webhook|api_key|openai|deepseek|setTimeout\(` → `NO_FORBIDDEN_HITS`；插件 import 仅 `node:crypto/fs/os/path` + `lib/plugin-config.mjs`、`lib/compat-paths.mjs`、`lib/store.mjs`、`lib/ai.mjs`、`./engine.mjs`（零第三方）。
- `server.mjs` 追加行 grep：`git diff -U0 -- server.mjs | grep '^+' | grep -E "console\.|setInterval\(|\.listen\(|Math\.random"` → `NO_FORBIDDEN_IN_ADDED`；`git diff --numstat -- server.mjs` 改动前基线 `709 0` → 改动后 `826 0`（**仅 +117 插入、0 删除**）。
- 离线直调（`.tmp/session-2026-12-19/task-027/test-plugin.mjs`，fake ctx 桩 `market-quote.quotes`/`notify.send`/`scheduler`/`getConfig`，沙箱 `dataFile`/`backupDir`）：**`TOTAL passed=128 failed=0`**。覆盖：
  - `nodeTypes()`：8 类顺序、`configFields` 严格键 `{key,label,type,options?,placeholder?}`、`type ∈ text|number|select|boolean|codes`、select `options:[{value,label}]`、`edgeConditions=['always','true','false']`、返回深拷贝；`sample()` 默认 flowchart / `rule` / 非法 kind `VALIDATION` / 不落盘；
  - CRUD + 校验：空 name / 超 100 / 缺 kind / 非法 kind / 非对象 graph / active 非布尔 / 非法图 8 类错误码（`UNSUPPORTED_NODE`、`CYCLE`、`DUPLICATE_ID`、`DANGLING_EDGE`、`NO_DATA_SOURCE`、`TOO_LARGE`（31 节点、codes 超 maxCandidates）、`VALIDATION`（min>max、非法 condition、`ai_analysis`×2））均不落盘；正常 create 保留 `custom_code`/`position`、边缺省 condition 补 `always`、`version:1` 落盘、同名 `NAME_CONFLICT`；`list` 摘要字段/`kind` 过滤/不返回 graph 与 executions；`get` 完整/`NOT_FOUND`；`update` 部分/重名/非法图/替换 graph/改 kind/`NOT_FOUND`；`toggle` 非法/`NOT_FOUND`/持久化；`remove`/`NOT_FOUND`；多次写入后**备份文件 `backups/strategies.json.bak` 出现**；
  - `execute`：样例 `dryRun:true` → `status:'ok'`、`trigger:'dryRun'`、3 步含 `nodeId/type/status/ms/summary`、steps 顺序 `n1,n2,n3`、不调 notify（0 次）、不写 executions、报价只取 1 次且自选去重为 `['sh600519','sz000001','sh510300']`；`dryRun:false` → `trigger:'manual'`、notify 1 次 `{level:'info',title:'自选涨幅提醒',body(含 code、无 `<`)}`、写 executions；notify 缺失（桩返回 null）→ output 步 `failed`/`NOTIFY_UNAVAILABLE`、整体 `partial`、外层 `ok:true`；notify 返回 `{ok:false}` → `NOTIFY_FAILED`/`partial`；`active:false` 非 dryRun → `INACTIVE`、dryRun 允许；`dryRun` 非布尔 → `VALIDATION`；不存在 → `NOT_FOUND`；pending 报价卡住手动执行时第二次 execute → `BUSY` 且 `status().busy=true`，完成后 `busy=false`；`ai_analysis` 在 `dsh.ask.enabled=false` → 步 `failed`/`AI_DISABLED`/整体 `partial` 且无 DSH 调用日志；循环 7 次后 executions 截断为 5（`maxExecutionsStored=5`）；`listExecutions` 最新在前、`limit` 1–50（0/51/1.5/'5' → `VALIDATION`）、`strategyId` 过滤、不存在 `NOT_FOUND`；`status()` 字段；日志不含 prompt 正文（'分析一下'）与通知正文；
  - 数据损坏：损坏 JSON → list/get/create 均 `DATA_CORRUPT`（message 含路径不含内容）、文件未被覆盖；`version:2` → `DATA_CORRUPT`；嵌套目录首写自动 `mkdir`；`dataFile:'../../../../evil.json'` 逃逸回退到 `dataDir/gp/strategies.json`、未写根外文件；
  - 调度：`scheduler.register` 收到 `id:'gpStrategy.autoRun'`、`every:300000`、`tier:'low'`、`timeout:240000`、`jitter:0.1`、`enabled:false`（默认）且 `run` 为函数；`autoRun:true` 实例 → `enabled:true`；`job.run()` 对 active 策略顺序执行（A 成功），B 的 graph 被弄坏 → 单条失败不抛错、返回 `{ok:true,executed:1,failed:1}`、A 有 `trigger:'auto'` 执行记录、`active:false` 策略不执行；手动执行 pending 时 tick 返回 `{ok:true,skipped:true}`；`teardown` 调 `unregister('gpStrategy.autoRun')` 且 job 移除；
  - AC-42：`config.json`、`data/alerts.json` 哈希前后一致；真实 `data/gp/strategies.json` 未创建。
- HTTP 沙箱（`.tmp/session-2026-12-19/task-027/http-sandbox.mjs`：`WORKBENCH_CONFIG/DATA/TMP/HOME/XDG_CACHE_HOME` 全指沙箱、随机端口起独立 server、`WORKBENCH_NO_AUTO_COMMIT=1`、沙箱 config 清空自选池与 notify 渠道并 `dsh.ask.enabled=false`，不触发真实行情/AI/通知）：**`HTTP TOTAL passed=61 failed=0`**。覆盖：
  - `/api/health` 含 `scheduler` 中 `gpStrategy.autoRun` 且 `enabled:false`；`GET /api/gp/strategies` 200 空列表；`GET /api/gp/strategies/node-types` 200（8 类 + `configFields` + `edgeConditions`，未被 `:id` 抢占）；`GET /api/gp/strategies/sample`（默认 flowchart / `?kind=rule` / `?kind=zzz` → 400 `VALIDATION`）且不落盘；
  - `POST /api/gp/strategies` 样例图 → **201** 且沙箱 `strategies.json` 落盘 `version:1`；未知节点 `UNSUPPORTED_NODE`、成环 `CYCLE`、重复边 `DUPLICATE_ID`、悬空 `DANGLING_EDGE`、缺数据源 `NO_DATA_SOURCE`、31 节点 `TOO_LARGE`、非法字段 `VALIDATION`、数组请求体 400 `VALIDATION`、畸形 JSON 400（readJson 信封）、重名 409 `NAME_CONFLICT`；
  - `GET` 列表/`?kind=` 过滤/非法 kind 400/`:id` 200/不存在 404；`PUT` 200/非法图 400 `CYCLE`/不存在 404；`toggle` 非法 400/`active:false` 200 → 非 dryRun `execute` 409 `INACTIVE`、dryRun 200、`active:true` 恢复；`POST :id/execute {dryRun:true}` 200 `status:'ok'` 3 步且不写 executions；`execute {}`（空自选池 → 不取价、无匹配不通知）200 `trigger:'manual'` 且写 executions；`execute` 不存在 404；
  - `GET executions` 200/`?limit=1&strategyId=` 200/`?limit=0` 400 `VALIDATION`/未知 `strategyId` 404；`GET status` 200 `{available:true,autoRun:false,autoRunEveryMs:300000,busy:false,lastExecutionAt:ISO}`；未知子路径与不支持方法 404 信封；`DELETE` 200 后再删 404；`gp-ledger` 的 `GET /api/gp/status` 仍 200（路由未被抢占）；
  - 第二实例沙箱（`plugins.market-quote.enabled=false` → gp-strategy 被 blocked）：`GET/POST /api/gp/strategies*` → **503 `PLUGIN_UNAVAILABLE`**，且未写其沙箱 dataFile；
  - 沙箱结束：真实 `config.json`/`data/alerts.json` 哈希不变、真实 `data/gp/strategies.json` 未创建。
- 未在本地验证项（留 QA/TASK-030）：真实 `market-quote` 联网取价路径、DSH 成功返回非空文本的 `ai_analysis` 成功分支、真实 `notify` 渠道发送（离线用桩覆盖）；`npm run check:offline`（UNC 不可用）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：本次执行约 2h（读设计/契约 ≈25min、插件实现 ≈35min、server 追加 ≈15min、离线单测 128 断言 + HTTP 沙箱 61 断言迭代 ≈35min、卡回填 ≈10min）

## 发现与建议（卡外问题登记处，不顺手修）

- **【已按实际调整 · 需主控确认】`server.mjs` 路由段放置位置必须在 gp-ledger `/api/gp/*` 段之前**：gp-ledger 段条件为 `url.pathname === '/api/gp' || startsWith('/api/gp/')` 且对未匹配子路径直接回 404（`server.mjs` 原 7370 行），若按派发词「在 gp-ledger 段之后」追加，`/api/gp/strategies*` 会全部被 gp-ledger 抢先 404。本卡未改 gp-ledger 任何行，只在 `stock-analysis` 段之后、gp-ledger 段之前插入新段（纯追加 +117 行）。若主控希望后续统一收敛前缀（如 gp-ledger 段改为排除 `/api/gp/strategies`），可另开卡，不属本卡 touches。
- **`kind` 缺省按必填**：设计 §3.10 表 POST 请求字段 `kind:'rule'|'flowchart'` 未标可选（`description?` 标了可选），且 §6「非法字段 400 VALIDATION」；实现为缺 kind/非法 kind 均 400 `VALIDATION`（不默认 `rule`）。若 TASK-028 页面希望缺省 `rule`，请页面显式传值或主控裁定。
- **`nodeTypes()` 响应追加 `edgeConditions`**：设计表只列 `{ok,nodeTypes}`；为 DECISION-006/G-18 的 `condition` 枚举提供单一来源，在响应顶层 additive 增加 `edgeConditions:['always','true','false']`（`nodeTypes` 形状不变），TASK-028 可直接消费；如 QA 要求严格字段集请告知。
- **`listExecutions` 为对外方法清单外新增**：设计 §3.10 方法清单仅 10 个；`GET /api/gp/strategies/executions` 需要数据来源，故 `setup` 额外返回 `listExecutions`（已写入本卡契约）；执行记录排序为**最新在前**（设计未明说，按页面「最近执行记录」语义）。
- **`sendNotify` 注入条件**：engine 对「未注入 `sendNotify`」→ `NOTIFY_UNAVAILABLE`，对「注入但返回非 ok」→ `NOTIFY_FAILED`；因此插件只在 `notify` 插件可用时才注入 `sendNotify`，`notify` 缺失时不注入（保证 AC-44 的 `NOTIFY_UNAVAILABLE`）。notify 无渠道/发送失败返回 `{ok:false}` → `NOTIFY_FAILED`（非 500），与 engine 契约一致。
- **AI 空文本**：`runHeadless` 返回 `ok:true` 但 `text.trim()` 为空时映射 `AI_FAILED`（与 `stock-analysis` 同口径，保证 AC-44「开启 → ok 且 text 非空」）；错误 message 只取 `res.hint` / DSH code，不回显 prompt/stderr 原文。
- **自动执行 busy 跳过不写 execution record**：设计数据模型含 `status:'skipped'`，但 busy 跳过时无对应策略记录，本实现只记 `ctx.log` 并返回 `{ok:true,skipped:true}`（不伪造 strategyId）；引擎内部的节点 skipped 仍落在该次执行的 `steps[].status`。如 QA 要求显式 `skipped` 记录请裁定格式。
- **执行成功但写 executions 失败**（IO_ERROR/BUSY/DATA_CORRUPT）：`execute` 返回对应错误码（HTTP 409/500），但节点执行（含可能的通知/AI 副作用）已发生——属真实副作用语义，已在卡内说明；写入在文件锁内重读避免覆盖并发 CRUD。
- **`pluginConfig` 越界钳制**：`execTimeoutMs` 等数值由 `pluginConfig` 按 schema min/max 钳制后传入 engine（`maxExecutionsStored` 下限 5；测试设 5 验证截断）；`autoRunEveryMs` 在 setup 时读取一次（改配置需重启，与工作台既有「重启工作台后生效」一致）。
- **未本地验证项**已列在自测证据末尾（真实行情/DSH 成功分支/真实 notify 渠道/`check:offline`），建议 TASK-030/QA 在联网授权环境补 AC-44「AI 开启 → ok 且 text 非空」与 AC-45 真实 scheduler 周期触发（离线用桩已覆盖注册参数、enabled 语义与 `run` 行为）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（**P4 最后阶段**；依赖 TASK-026） |
| 2026-12-19 | doing（实现完成，待主控验收/提交） | prog-t27：新增 `plugins/gp-strategy/index.mjs`；`server.mjs` 仅追加 `/api/gp/strategies*` 11 条路由段（+117 行 0 删除，插入在 gp-ledger 段之前，原因见「发现与建议」）；离线直调 **128/128** 通过、HTTP 沙箱 **61/61** 通过；`node --check` 通过、禁用项 grep 无命中；真实 `config.json`/`data/alerts.json` 哈希未变、未写真实 `data/gp/`；`.tmp/session-2026-12-19/task-027/` 已清理；未自行 commit。遗留：真实行情/DSH 成功分支/真实 notify 联网验证留 QA/TASK-030；`kind` 必填、`edgeConditions` additive、server 段放置顺序待主控确认。 |
