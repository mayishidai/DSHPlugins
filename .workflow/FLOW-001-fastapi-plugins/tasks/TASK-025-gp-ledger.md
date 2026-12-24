---
id: TASK-025
flow: FLOW-001-fastapi-plugins
name: '[P4 最后阶段] gp-ledger 插件主体 + 路由 + 快照调度'
depends: [TASK-024]
parallel_group: G17
phase: P4 最后阶段
status: done
owner: prog-t25
created: 2026-12-19
updated: 2026-12-19
---

# TASK-025：**[P4 最后阶段]** `gp-ledger` 插件主体 + `/api/gp/*` 路由 + `gpLedger.snapshot` 调度

> **阶段约束（用户指示 / AC-39）**：P4 最后阶段；依赖 TASK-024（链式依赖 TASK-023=P3 完成）。gp 全部行情复用既有 `market-quote`，不建股票表/不抓数据源/不写实盘持仓。

## 目标（做什么、做到什么程度）

按设计 §3.9 实现 `plugins/gp-ledger/index.mjs`（`name:'gp-ledger'`、`deps:['market-quote']`；configSchema：`dataFile` 默认 `data/gp/ledger.json`、`initialBalance` 100000[1000,100000000]、`feeRate` 0.0003[0,0.01]、`minFee` 5[0,100]、`lotSize` 100[1,1000]、`maxPositionPct` 30[0,100]、`maxPositions` 20[1,100]、`maxTradesStored` 2000[100,20000]、`snapshotEveryMs` 21600000[300000,86400000]；方法 `account/order/trades/performance/reset/snapshot/status`；账本 version 1 原子写 + 备份；报价只调 `market-quote.quotes([symbol])`（无价 → 下单 409 `QUOTE_UNAVAILABLE`；account 缺价 `priced:false` 用 `avgCost` 估值；snapshot 缺价抛错让 scheduler 退避）；`scheduler.register({id:'gpLedger.snapshot', every:snapshotEveryMs, tier:'low', timeout:30000, jitter:0.1})`；`teardown` 注销；串行/BUSY 防并发；`reset` 必须 `confirm:true` 并写前备份）；在 `server.mjs` 追加 `/api/gp/{account,order,trades,performance,reset,status}` 6 条路由（按 §3.9 表）**及 DECISION-006 增补的只读 `GET /api/gp/quote?code=`（共 7 条）**；不触碰既有 `/api/portfolio`、`/api/alerts`、`config.json`、`data/alerts.json`。

## 验收标准（逐条自测并留证据）

- [ ] AC-41（联网）：初始 `GET /api/gp/account` → `cash===100000,positions==[],totalAssets===100000,pnl===0`；`POST /api/gp/order` 买/卖后 `cash/fee/trades/positions` 正确；`GET trades/performance` 分页与快照点；`POST /api/gp/reset {confirm:true}` 重置并备份；非法输入对应 400/409 错误码 ｜证据: 命令输出（**离线直调 + HTTP 沙箱覆盖除「真实联网报价下单/卖出」外的全部子项**；联网分支按派发词不访问真实外网，留 QA 联网环境执行）
- [x] AC-42：gp 流程后 `config.json`、`data/alerts.json` 哈希未变；`GET /api/portfolio` 结果不变；源码无 `smtp`/`qyapi`/`webhook`/写 `portfolio` 路径；不调用 `price-alert` 或写 `data/alerts.json` ｜证据: 哈希/grep 输出
- [x] AC-39：`GET /api/plugins` 中 `gp-ledger.deps` 含 `market-quote`（并核对无重复数据源/通知/AI 直连）；`gpLedger.snapshot` 在 scheduler 中（tier low/timeout 30000）｜证据: 输出
- [x] DECISION-006 增补：`GET /api/gp/quote?code=` 合法 code → 200 `{ok:true,code,name?,price:number|null,changePct:number|null,at}`（复用 `market-quote.quotes([symbol])`，缺价 `price:null/changePct:null` 不报 409）；非法 code → 400 `CODE_INVALID`；不写账本/`config.json`/`data/alerts.json`；响应/日志无敏感值 ｜证据: 输出
- [x] 通用：`pluginConfig` 合并默认；缺 `market-quote` 时因 deps 被 blocked、路由 503 `PLUGIN_UNAVAILABLE`；无 console/setInterval/监听端口；错误信封统一、敏感值不入日志（AC-4/AC-5/AC-50/AC-55）｜证据: 输出/源码

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/gp-ledger/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/gp/*` 6 条路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.9、§5、§6、DECISION-004（以现有为基板；不迁旧库/JWT/用户体系）。
- 写入 `data/gp/ledger.json` 用 `lib/store.mjs` `withFileLock`+`writeJsonAtomic`（backup true, backupDir）且 `data/gp/` 不加入 `.gitignore`（无密钥，随仓库版本化）。
- `account()` 现价刷新不落盘（除非 snapshot）；`positions` 仅来源于本账本，不影响 `config.market.portfolio`。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词不自行提交；交主控/自动提交流程） | `plugins/gp-ledger/index.mjs`（新增，655 行） | 插件主体：`name:'gp-ledger'` / `description`（68 字）/ `version:'1.0.0'` / `deps:['market-quote']` / `configSchema` 9 字段；`setup(ctx)` 返回 `{account,order,trades,performance,reset,snapshot,status,quote}`；`teardown()` 注销 `gpLedger.snapshot`；调度 `scheduler.register({id:'gpLedger.snapshot', every:snapshotEveryMs, tier:'low', timeout:30000, jitter:0.1})`；写账本走 `withFileLock` + `writeJsonAtomic(..., {backup:true, backupDir:ctx.backupDir})`；单飞互斥 BUSY；仅经 `market-quote.quotes()` 取价；日志仅 `ctx.log` |
| 同上 | `server.mjs`（仅追加 `/api/gp/*` 段，+102 行 / -0 行；本卡改动前基线 607 行新增，`git diff --numstat -- server.mjs` → `709 0`） | 在 `/api/stock-analysis/*` 段之后、`/api/` 404 兜底之前追加 `/api/gp/*` 7 条路由：`GET /api/gp/account`、`POST /api/gp/order`、`GET /api/gp/trades`、`GET /api/gp/performance`、`POST /api/gp/reset`、`GET /api/gp/status`、`GET /api/gp/quote`（DECISION-006）；缺插件 503 `PLUGIN_UNAVAILABLE`；错误码→HTTP：`VALIDATION/CODE_INVALID/INSUFFICIENT_CASH/INSUFFICIENT_POSITION/POSITION_LIMIT/MAX_POSITIONS`→400、`QUOTE_UNAVAILABLE/BUSY`→409、`DATA_CORRUPT` GET→500 / POST→409、其它→500；不改既有段/其它路由 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-025-gp-ledger.md`（本卡回填） | 自测证据/发现/状态日志；未改其它卡/设计/任务板/`config.json`/`data/`/`lib/`/其它插件 |

> 未改 `plugins/gp-ledger/apply.mjs`（TASK-024 产物，仅 import 其导出）、未改 `lib/*`/`plugins/*`/`plugins-ui/*`/`public/*`/`docs/*`/`README.md`/`scripts/check.mjs`/`config.json`/`.env`/`data/*`；`.tmp/session-2026-12-19/task-025/` 临时测试脚本与沙箱已清理；真实 `data/gp/` 未创建（无运行数据写入）。

### 方法/路由契约（实现摘要）

- `account()` → `{ok:true,account:{initialBalance,cash,marketValue,totalAssets,pnl,pnlPct,positions:[{code,name,qty,avgCost,lastPrice,priced,value,pnl,pnlPct}],updatedAt}}`（`apply.mjs` `markToMarket`；**无持仓不调用 `market-quote`**；缺价 `priced:false,lastPrice=avgCost`；现价刷新不落盘）。
- `order({side,code,qty})` → 成功 `{ok:true,trade,account:{cash,totalAssets}}`；先同步校验 `side`/`toSymbol(code)`/`qty % lotSize`（不通过不发行情请求），再取 `market-quote.quotes([symbol])` 首条有效价（无价 → `QUOTE_UNAVAILABLE`），调 `applyOrder(ledger,{price,quote:row},{side,code:symbol,name,qty},resolveOptions(cfg))`，成功后原子写账本再算 `totalAssets`（本标的用本次报价，其它持仓补取报价，缺价回退 avgCost）。
- 单飞互斥：`busy` 在首个 `await` 之前同步置位，并发第二单/并发 reset → `{ok:false,error:{code:'BUSY'}}`（409）；`snapshot()` 遇 busy 抛 `Error('busy')`。
- `trades({limit=20,offset=0})` → `{ok:true,total,trades,truncated}`；**最新在前**（`[...trades].reverse()`，`offset` 从最近记录起取，配合 UI「加载更多」）；limit 1–200 / offset ≥0 整数否则 `VALIDATION`。
- `performance({days=30})` → `{ok:true,points,summary}`；`days` 1–365 整数；有持仓时取报价传 `quotes`，无持仓不取行情（`apply.performance` 用现金值）；`trades` 为账本已存成交条数。
- `reset({confirm,initialBalance?})` → 需 `confirm===true`（否则 400 `VALIDATION`）；`initialBalance` 若给定须为 1000–100000000 数字；`readLedger` 校验（损坏则不覆盖）→ `createLedger({initialBalance: 给定 ?? cfg.initialBalance, resetCount: 旧+1, now})` → 原子写（`backup:true`，旧文件存在则备份到 `ctx.backupDir/ledger.json.bak`）→ `{ok:true,account}`（完整账户形状）。
- `snapshot()` → 无持仓不取行情按现金记；有持仓取报价后 `makeSnapshot`；成功原子写并返回 `{ok:true,snapshot}`；缺价抛 `new Error('quote unavailable')`（不写文件，供 scheduler 记 failures 退避）；损坏/读写失败抛错。
- `quote(code)` → `toSymbol` 非法 → `CODE_INVALID`；合法调 `market-quote.quotes([symbol])`：`{ok:true,code,name?,price:number|null,changePct:number|null,at}`（缺价 null 不报 409；`at` 按报价行 `time/at` 归一本地 `YYYY-MM-DD HH:MM:SS`，缺值 null）；不读/写账本、不写配置。
- `status()` → `{ok:true,available:true,updatedAt,positions:<持仓标的数>,lastSnapshotAt}`（`lastSnapshotAt` 取最近快照 `date` 字符串，无快照 null）。
- 数据文件解析：相对路径按 `ctx.ROOT`、`data/` 开头按 `ctx.dataDir`（沙箱 `WORKBENCH_DATA`）、支持 `~`/绝对路径/`resolveCompatPath`、拒绝 `..` 逃逸；首次读文件不存在按 `cfg.initialBalance` 内存起账不预写文件；`version!==1` 或核心字段非法 → `DATA_CORRUPT`（消息带路径不含内容）。
- HTTP：`GET /api/gp/quote?code=` 等 7 条；`trades`/`performance` 查询串非数字/负数在路由层 400 `VALIDATION`，范围由插件校验；请求体非对象/畸形 JSON 按既有 `readJson` 行为（畸形 JSON 无 code，见 DECISION-006 §5 豁免）。

## 自测证据

**环境**：Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；Windows UNC 工作目录（`process.cwd()` 为 UNC 路径）；按派发词不运行 `npm run check:offline`（UNC 不可用）、不访问真实外网、不读写真实 `.env`；临时脚本/沙箱全部位于 `.tmp/session-2026-12-19/task-025/`（验证后已清理）。

1. **语法/静态检查**
   - `node --check plugins/gp-ledger/index.mjs` → `PLUGIN_CHECK_OK`；`node --check server.mjs` → `SERVER_CHECK_OK`。
   - 禁用项 grep（`console\.|setInterval\(|\.listen\(|smtp|qyapi|webhook`）→ `NO_FORBIDDEN_HITS`；import 仅 `node:fs`/`node:os`/`node:path`、`../../lib/plugin-config.mjs`、`../../lib/compat-paths.mjs`、`../../lib/store.mjs`、`./apply.mjs`（无网络/第三方/其它插件 import）。
   - 写入目标 grep：仅 `writeJsonAtomic(file, ledger, { backup: true, backupDir })`（`file` 为解析后的账本路径），无写 `config.json`/`data/alerts.json`/`portfolio` 路径的代码。
   - `git diff --numstat -- server.mjs` → `709 0`（`git diff -- server.mjs | grep -E "^-[^-]"` 无输出：**纯新增、零删除**；其中本卡改动 +102 行）。

2. **离线直调（fake ctx + 桩 `market-quote.quotes()`，脚本 `.tmp/.../direct-test.mjs`）** → **`TOTAL 30 passed, 0 failed`**：
   - 元数据/configSchema 9 字段默认值与区间；`setup` 返回 8 个方法；`scheduler.register` 收到 `{id:'gpLedger.snapshot', every:21600000, tier:'low', timeout:30000, jitter:0.1}`；`teardown()` 调 `scheduler.unregister('gpLedger.snapshot')`。
   - 初始 `account()`：`cash===100000, totalAssets===100000, pnl===0, positions:[]`；**行情桩调用次数 0**；不创建账本文件。
   - 买 100@100：`trade={side:'buy',code:'sh600519',name:'贵州茅台',qty:100,price:100,amount:10000,fee:5,cashAfter:89995}`、`account.cash=89995`、`totalAssets=99995`；落盘文件为合法 JSON：`version:1`、`positions.sh600519.qty=100`、`avgCost=100.05`、`trades.length=1`。
   - `account()` 现价刷新不落盘（账本文件 sha256 前后一致），估值字段与 `apply.markToMarket` 结果一致；桩返回 `[]` 时 `priced:false, lastPrice=100.05, value=10005, marketValue=10005, totalAssets=100000`（缺价不当 0）。
   - 卖全部 100@110：`amount=11000, fee=5, cash=100990, totalAssets=100990`，持仓清空；第二次写入生成 `backups/ledger.json.bak`。
   - 错误码逐项命中：`VALIDATION`（side 非 buy/sell、qty 150 非整手、qty 0、qty 字符串、qty 小数）、`CODE_INVALID`（abc）、`INSUFFICIENT_POSITION`（无持仓卖出）、`INSUFFICIENT_CASH`（200@1000 超出）、`POSITION_LIMIT`（100@400 占比 40%>30%）、`QUOTE_UNAVAILABLE`（桩返回 `[]`）、`MAX_POSITIONS`（`maxPositions=1` 第二只标的）——失败单不修改账本（文件仍 `cash=100000, trades=[], positions={}`）。
   - 并发：桩 80ms 延迟下同时发两笔 `order` → 第一笔 `ok:true`、第二笔 `BUSY`，文件仅 1 笔成交、`cash=89995`、qty=100（无丢更新/文件合法）；`order` 挂起期间并发 `reset({confirm:true})` → `BUSY`，随后第一笔正常完成（`cash=99990`，仓位清空）。
   - `trades`：3 笔成交（buy/sell/buy）→ `limit=2&offset=0` 返回最新 2 笔（buy,sell）、`offset=2` 返回最早 1 笔（buy）、默认返回 3 笔、`total=3,truncated=false`；`limit 0/201/1.5/'5'` 与 `offset -1/1.5` → `VALIDATION`；`limit=200` 合法。
   - `performance`：快照后 `points>=2`（快照点 + 当前点，末点日期=快照日期）、`summary` 含 `totalAssets/pnl/pnlPct/trades=1`；`days=0/366/1.5/'30'` → `VALIDATION`；默认 days=30 合法。
   - `snapshot()`：空仓快照不调行情桩（`totalAssets=100000, cash=100000, marketValue=0`），落盘 `snapshots.length=1`；持仓后快照刷新 `positions.sh600519.lastPrice=120`、同日覆盖仍 1 条；缺价时抛 `Error('quote unavailable')` 且账本文件 sha256 不变。
   - `reset`：`{}`/`{confirm:false}`/`initialBalance=999/100000001/'x'` → `VALIDATION`；`{confirm:true,initialBalance:200000}` → `ok:true, account.initialBalance=200000, cash=200000`、文件 `resetCount=1`、positions/trades/snapshots 清空、`backups/ledger.json.bak` 保留重置前持仓；`{confirm:true}` 用配置值 100000、`resetCount=2`；新实例指向同一文件 `account()` 恢复持久化状态。
   - `quote()`：`600519` → `{ok:true,code:'sh600519',name:'贵州茅台',price:100,changePct:1.5,at:'2026-12-19 15:00:00'}`；`abc` → `CODE_INVALID`；桩缺价 → `{ok:true,price:null,changePct:null,at:null}` 且不创建账本文件。
   - `status()`：`{ok:true,available:true,updatedAt:<ISO>,positions:1,lastSnapshotAt:'YYYY-MM-DD'}`；无持仓/无快照 → `positions:0,lastSnapshotAt:null`。
   - 默认路径解析：`dataFile` 缺省/空 → 落 `ctx.dataDir/gp/ledger.json`（不写 `ctx.ROOT/data` 真实路径）。
   - `DATA_CORRUPT`：写坏 JSON 后 `account/trades/performance/status/order/reset` 均返回 `DATA_CORRUPT`、`snapshot()` 抛错，坏文件内容与 sha256 未被覆盖。
   - `pluginConfig` 默认合并/钳制（`defaults-test.mjs`）：空配置 `plugins['gp-ledger']={}` → `initialBalance=100000`、`scheduler.every=21600000`；越界配置 `{initialBalance:50, feeRate:5, ... snapshotEveryMs:1}` → `initialBalance=1000`、`every=300000` → 输出 `DEFAULTS_CLAMP_OK`。
   - 日志 meta 无 `Bearer`/`authorization`/`masterPassword` 等敏感值；仅记录 `side/code/qty/ms` 等非敏感字段。

3. **HTTP 沙箱（`WORKBENCH_CONFIG`/`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME` 指向 `.tmp/.../sandbox`，`WORKBENCH_NO_AUTO_COMMIT=1`，随机端口，3 个实例：正常 / `gp-ledger.enabled=false` / `market-quote.enabled=false`，脚本 `.tmp/.../http-test.mjs`）** → **`TOTAL 18 passed, 0 failed`**：
   - 正常实例（配置 `plugins['gp-ledger'].dataFile` 指向沙箱绝对路径；启动前对 `config.json`、`data/alerts.json` 取 sha256）：`GET /api/gp/status` 200 形状正确；`GET /api/gp/account` 200（`cash=100000,totalAssets=100000,pnl=0,positions=[]`，**未联网、未创建账本文件**）；`GET /api/gp/trades?limit=20&offset=0` 200 空列表；`limit=0/201/abc`、`offset=-1` → 400 `VALIDATION`；`GET /api/gp/performance?days=30` 200（`points>=1, summary.trades=0`），`days=0/366/abc` → 400 `VALIDATION`；`GET /api/gp/quote?code=abc` 与无 code → 400 `CODE_INVALID`；`POST /api/gp/order` 非法 body（side 非法/`code:'abc'`/qty 150/qty 0/数组/空对象）→ 400 `VALIDATION`/`CODE_INVALID`（均在校验阶段短路，**未触发真实行情请求**、未创建账本文件）；畸形 JSON → 400（既有 `readJson` 无 code 信封）；`POST /api/gp/reset` `{}`/`{confirm:false}`/`initialBalance=999/100000001` → 400 `VALIDATION`；`{confirm:true,initialBalance:200000}` 200 → 再次 `{confirm:true}` 200：沙箱 `data/gp/ledger.json` 为合法 JSON `version===1, resetCount===2, initialBalance===100000, positions/trades/snapshots 空`，沙箱 `tmp/backups/data/ledger.json.bak` 存在且保留前次 `initialBalance=200000`；`/api/gp/account` 反映重置后状态；未知 `/api/gp/not-a-route` → 404 `NOT_FOUND`；真实 `data/gp/ledger.json` 未创建。
   - 停用实例（`plugins['gp-ledger'].enabled=false`）：`GET /api/gp/status`、`GET /api/gp/account`、`POST /api/gp/order` 均 503 `{ok:false,error:{code:'PLUGIN_UNAVAILABLE',message:'gp-ledger 插件未装载'}}`。
   - 缺依赖实例（`plugins['market-quote'].enabled=false`，`gp-ledger` 启用）：`GET /api/gp/status` → 503 `PLUGIN_UNAVAILABLE`；`GET /api/plugins` 中 `gp-ledger.deps` 含 `market-quote` 且 `status==='blocked'`（AC-39）。
   - **AC-42 哈希核对**：流程前后真实 `config.json` sha256 一致；`data/alerts.json` 原本不存在（前后均 `null`，未被创建）；真实 `data/gp/` 未创建。源码 grep（`smtp|qyapi|webhook|openai|deepseek|tushare|akshare|baostock|login|jwt`）无命中；`register` 仅在 `scheduler.register/unregister`（设计强制，见「发现与建议」）。
   - **未覆盖（留 QA 联网环境）**：`GET /api/gp/quote?code=600519` 真实取价 200、`POST /api/gp/order` 真实行情买入/卖出、`GET /api/portfolio` 结果比对（避免联网/避免触发真实行情，按派发词离线测试不访问真实外网）；对应逻辑已由 fake ctx 直调全量覆盖。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 0.5d（单次子代理会话：实现 + 离线直调 30 项 + HTTP 沙箱 3 实例 18 项）

## 发现与建议（卡外问题登记处，不顺手修）

- **AC-42 grep 关键词 `register` 与设计强制 `scheduler.register` 冲突**：`plugins/gp-ledger/index.mjs` 有 2 处 `scheduler.register/unregister`（设计 §3.9 明文要求的调度 API，非用户注册/鉴权）；AC-42 的 `grep ... register ...` 若按字面会命中。建议 TASK-030 断言用代码行模式排除 `scheduler\.(un)?register`（AC 已注明「注释/说明除外，断言用代码行模式」），不视为违规；未自行改 AC/任务卡。
- **`trades` 排序设计未明示**：§3.9 只定义分页参数与 `truncated`，未写顺序。本实现按「最新在前」（`offset=0` 取最近 limit 条，「加载更多」追加更早记录），符合 03-art-design UI 行为；如 QA/前端预期账本原序（最旧在前）请主控明确。
- **`status.lastSnapshotAt` 语义**：账本 snapshot 结构（apply.mjs `makeSnapshot`）只有 `date`（`YYYY-MM-DD`）无 `at` 字段；本实现返回最近快照的 `date` 字符串（无快照 `null`）。若要求 ISO 时间戳需在数据模型增加字段（本卡未改 `apply.mjs`，且卡外不可改 TASK-024 产物）。
- **`GET /api/gp/quote` 的 `at`**：DECISION-006 未定格式；本实现把报价行 `time/at` 归一为本地 `YYYY-MM-DD HH:MM:SS`（数字时间戳转本地），无则 `null`，与 `stock-analysis` 的 quote 形状一致；`name` 仅在报价行有非空且不等于代码时返回。
- **`DATA_CORRUPT`/`IO_ERROR` 状态码**：§3.9 表未列这两码；按 §6「畸形 JSON：GET 500 `DATA_CORRUPT`、写操作 409 `DATA_CORRUPT`」实现路由映射（`order`/`reset` 为写 409，`account`/`trades`/`performance`/`status` 为读 500）；`IO_ERROR` 未在设计中定义，路由按 500 处理；`snapshot()` 不走 HTTP，失败抛错由 scheduler 记失败退避。
- **`snapshot()` 与写操作共享互斥**：`order`/`reset` 期间 `snapshot()` 抛 `Error('busy')`（scheduler 记 failures 退避）；反向 `snapshot` 期间 `order`/`reset` 返回 409 `BUSY`。设计 §6 仅写「下单与策略执行单飞」，本实现将账本写操作统一单飞，防止文件级别竞争丢更新。
- **`reset` 文件不存在时无备份**：首次 reset（此前从未写入）会创建账本文件并 `resetCount=1`，因无旧文件故 `writeJsonAtomic(backup:true)` 不产生 `.bak`；AC-41 的备份检查在已有账本（先下单再 reset）场景成立（HTTP 沙箱用连续两次 reset 验证 `.bak` 生成）。
- **未改 `apply.mjs`**：TASK-024 已登记的 `avgCost` 公式口径（105.05 vs AC-40 文案 105.5）沿用其实现，不在本卡范围。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（**P4 最后阶段**；依赖 TASK-024） |
| 2026-12-19 | doing（实现完成，待主控/联网验收） | prog-t25：新增 `plugins/gp-ledger/index.mjs`、`server.mjs` 追加 `/api/gp/*` 7 条路由；离线直调 30 passed / HTTP 沙箱 18 passed；AC-41 联网分支（真实行情下单/卖出/quote 200）留 QA 联网环境复核；任务卡已回填 |
