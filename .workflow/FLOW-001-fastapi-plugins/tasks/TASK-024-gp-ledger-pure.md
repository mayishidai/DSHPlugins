---
id: TASK-024
flow: FLOW-001-fastapi-plugins
name: '[P4 最后阶段] gp-ledger 纯函数（apply.mjs）'
depends: [TASK-023]
parallel_group: G16
phase: P4 最后阶段
status: done
owner: prog-t24
created: 2026-12-19
updated: 2026-12-19
---

# TASK-024：**[P4 最后阶段]** `gp-ledger` 纯函数（`apply.mjs`）

> **阶段约束（用户指示 / AC-39）**：本卡属于 P4 最后阶段（gp），必须在 P0~P3 全部完成（TASK-023 完成）后派发；不得提前开工。gp 以工作台现有投资/通知/AI 能力为基板（DECISION-004）。

## 目标（做什么、做到什么程度）

按设计 §3.9 实现纯函数模块 `plugins/gp-ledger/apply.mjs`（无 IO/网络/第三方依赖）：`toSymbol(code)` 归一化（同 §3.8 规则）、`applyOrder(ledger, {price,quote}, {side,code,name,qty}, options)`、`markToMarket(ledger, quotes)`、绩效/快照计算辅助；确定性规则：数量为正整数且 `lotSize` 整倍、`amount=round(price*qty,2)`、`fee=round(max(amount*feeRate,minFee),2)`、买入现金/单票占比 `maxPositionPct`/持仓数 `maxPositions` 校验、`avgCost` 公式（卖出不变）、不清零现金错账、卖出 `qty <= 持仓`、不做 T+1、`trades` 超 `maxTradesStored` 丢最旧并 `truncated:true`、缺价用 `avgCost` 且 `priced:false`、快照按自然日覆盖保留 365 天。

## 验收标准（逐条自测并留证据）

- [x] AC-40：固定 fixture 单测：初始账本买 100 股 @100（feeRate 0.0003/minFee 5）→ `fee=5`、`cash`/`avgCost` 正确；卖出一半/全部、现金不足、持仓不足、手数非整倍、持仓数/单票占比超限分别返回对应错误码且账本不变；`trades` 截断语义；缺价 `priced:false` ｜证据: node 单测输出
- [x] 源码无 `console.*`/`setInterval`/监听端口/第三方 import/网络/文件 IO（纯函数）；`node --check` 通过（AC-5/AC-50） ｜证据: 命令输出
- [x] 不照搬原 gp 模拟随机逻辑；不依赖 `stock-analysis`/`market-quote` 模块（仅纯函数，取价由 TASK-025 注入） ｜证据: 源码检查

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/gp-ledger/apply.mjs`（新增）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.9（账本数据模型/交易规则/绩效/估值）、§5（`initialBalance`/`feeRate`/`minFee`/`lotSize`/`maxPositionPct`/`maxPositions`/`maxTradesStored`）、§6（gp-ledger 估值缺价 / 畸形 JSON）、§12 AC-40/AC-42/AC-39；DECISION-004（gp 以现有为基板，不迁模拟随机/用户体系/股票表/数据源直连）。
- 纯函数不写文件；写入/调度/路由在 TASK-025。取价由 TASK-025 注入（`market-quote.quotes([symbol])` 的结果行传入），本模块内不 import 任何插件、不拉行情。
- `toSymbol` 为 `apply.mjs` 内等价纯函数（与 `plugins/stock-analysis/indicators.mjs` / `server.mjs normalizeAssetCode` 股票+ETF+可转债号段并集一致），未跨插件 import；单测与 `indicators.mjs` 的 `toSymbol` 做了 41 个样例逐一等值核对。
- 唯一 import：`node:crypto` 的 `randomUUID`（成交 `id`，可用 `options.id` 注入以便确定性测试）；无 `console`/定时器/监听/文件 IO/网络/随机数。

### 导出契约（API 契约，TASK-024 定稿，供 TASK-025/026 对接）

**模块**：`plugins/gp-ledger/apply.mjs`（纯 ESM；零 IO/网络/定时器/console；仅 `import { randomUUID } from 'node:crypto'`；不修改传入的 `ledger/order/options/quotes`，成功路径返回新对象；不抛异常）。

**导出常量**：`LEDGER_VERSION = 1`、`DEFAULT_INITIAL_BALANCE = 100000`、`MIN_INITIAL_BALANCE = 1000`、`MAX_INITIAL_BALANCE = 100000000`、`MAX_SNAPSHOT_DAYS = 365`、`DEFAULT_OPTIONS`（`{feeRate:0.0003, minFee:5, lotSize:100, maxPositionPct:30, maxPositions:20, maxTradesStored:2000}`）、`OPTION_LIMITS`（各字段 `{min,max}`，见下）。

1. **`toSymbol(input)` → `'sh600519' | 'sz000001' | 'bj920001' | null`**
   - 与 §3.8 / `indicators.mjs` 一致：`^(sh|sz|bj)\d{6}$`（忽略大小写）→ 小写；6 位数字 `920→bj`（优先于 9）、`6/9→sh`、`0/2/3→sz`、`4/8→bj`、`5→sh`、`1[5-8]→sz`、`11→sh`、`12→sz`；其余（空/长度≠6/带前缀非 6 位/无法识别号段/非字符串数字对象）→ `null`。TASK-025 据 `null` 返回 400 `CODE_INVALID`。

2. **`createLedger(options?)` → ledger**
   - `options`：`{ initialBalance?, now?, resetCount? }`（`now`：`Date`/毫秒数/ISO 字符串，缺省当前时间；`resetCount` 非负整数缺省 0）。
   - `initialBalance`：非数字 → 100000；越界钳 `[1000, 100000000]`；保留 2 位小数。
   - 返回：`{ version:1, account:{ initialBalance, cash:initialBalance, createdAt:<ISO>, resetCount }, positions:{}, trades:[], snapshots:[], truncated:false, updatedAt:<ISO> }`。
   - TASK-025 `reset`：`createLedger({ initialBalance, resetCount: old.account.resetCount + 1, now })`（给定 `initialBalance` 合法性由路由校验 1000–100000000 或交给本函数钳制）。

3. **`resolveOptions(options?)` → `{ feeRate, minFee, lotSize, maxPositionPct, maxPositions, maxTradesStored }`**
   - 默认：`0.0003 / 5 / 100 / 30 / 20 / 2000`；越界钳到 §5：`feeRate [0, 0.01]`、`minFee [0, 100]`、`lotSize [1, 1000]`（四舍五入整数）、`maxPositionPct [0, 100]`、`maxPositions [1, 100]`（整数）、`maxTradesStored [1, 20000]`（整数；**插件配置层按 §3.9 configSchema 再钳 `[100, 20000]`**，纯函数层允许 ≥1 以便小样本单测截断）；非数字/NaN/Infinity → 默认值。
   - 可直接把插件 config/values 对象整体传入（多余键忽略，如 `initialBalance`、`snapshotEveryMs`、`dataFile`）。

4. **`applyOrder(ledger, quoteInput, order, options?)` → `{ ok:true, ledger, trade } | { ok:false, error:{ code, message } }`**
   - 签名按设计 §3.9：`applyOrder(ledger, {price, quote}, {side, code, name, qty}, options)`。
   - `quoteInput`：成交价（数字）或 `{ price?, quote? }`（`quote` 可为报价行/数字）；形如 `market-quote.quotes()` 返回行 `{code, name, price, ...}` 也可直接传（读其 `price`）。无有效价（缺失/非有限数/≤0）→ `QUOTE_UNAVAILABLE`。
   - `order`：`{ side:'buy'|'sell', code, name?, qty }`（`side` 仅接受小写 `buy`/`sell`）。
   - `options`：`resolveOptions` 字段 + `{ id?, now? }`（`id` 注入成交 id；`now` 注入时钟便于确定性测试）。
   - **校验顺序**（决定多错并存时返回哪个码）：账本结构（`VALIDATION`）→ `side`（`VALIDATION`）→ `code`（`CODE_INVALID`）→ `qty` 正整数且 `% lotSize === 0`（`VALIDATION`）→ 报价（`QUOTE_UNAVAILABLE`）→ 买入：`INSUFFICIENT_CASH` → `POSITION_LIMIT` → `MAX_POSITIONS`；卖出：`INSUFFICIENT_POSITION`。
   - 金额：`amount = round2(price*qty)`；`fee = round2(max(amount*feeRate, minFee))`；金额非有限数 → `VALIDATION`。
   - 买入：`amount + fee <= cash`（容差 1e-9）否则 `INSUFFICIENT_CASH`；占比 `ratio = (旧持仓市值 + amount) / (变动后现金 + 全部持仓市值) * 100`，其中本标的按成交价估值（`旧持仓市值 = 旧qty*price`）、其它持仓用 `lastPrice`（有效正数则用）否则 `avgCost`，`ratio > maxPositionPct`（容差 1e-9）→ `POSITION_LIMIT`（`maxPositionPct=0` 不允许开新仓；`100` 不限）；新增标的且 `Object.keys(positions).length >= maxPositions` → `MAX_POSITIONS`（已有标的加仓不受持仓数限制）；`avgCost = round4((旧avgCost*旧qty + amount + fee) / 新qty)`；`qty +=`；`cash = round2(cash - amount - fee)`；持仓 `{ code, name, qty, avgCost, lastPrice: price, lastPriceAt: at }`。
   - 卖出：无持仓或 `qty > 持仓.qty` → `INSUFFICIENT_POSITION`；`cash = round2(cash + amount - fee)`；`qty -=`（清零删除该持仓 key）；`avgCost` 不变；`lastPrice/lastPriceAt` 刷新为成交价/成交时刻；不做 T+1。
   - 成交记录 `trade = { id, at, side, code, name, qty, price, amount, fee, cashAfter }`：`id` = `options.id`（非空字符串）否则 `randomUUID()`；`at` = `toISOString()`（ISO 毫秒 3 位）；`code` 为归一化 symbol；`name`：买入 `order.name` 非空优先（并更新持仓名）→ 否则已有持仓名 → 否则 symbol；卖出沿用持仓名。
   - `trades` 追加后若 `length > maxTradesStored` → 丢最旧保留最新 `maxTradesStored` 条；`truncated = Boolean(旧truncated) || 是否发生截断`（一旦为 true 保持）；`updatedAt = at`；`version`/`snapshots`/`account.createdAt`/`resetCount`/`initialBalance` 原样保留。
   - 失败时输入账本不变，返回对象只有 `{ ok:false, error:{ code, message } }`（不含 `ledger`）。
   - 错误码 → HTTP（TASK-025）：`VALIDATION`/`CODE_INVALID`/`INSUFFICIENT_CASH`/`INSUFFICIENT_POSITION`/`POSITION_LIMIT`/`MAX_POSITIONS` → 400；`QUOTE_UNAVAILABLE` → 409。
   - TASK-025 调用示例：
     ```js
     const symbol = toSymbol(code)
     const [row] = symbol ? await quote.quotes([symbol]) : []
     const res = applyOrder(ledger, { price: row?.price, quote: row }, { side, code, name: row?.name, qty }, { ...cfg })
     if (!res.ok) return 映射(res.error.code, res.error.message)
     await writeJsonAtomic(dataFile, res.ledger, { backup: true, backupDir: ctx.backupDir })
     ```

5. **`markToMarket(ledger, quotes)` → 估值结果（不修改 ledger；不落盘）**
   - `quotes` 支持：数组 `[{ code|symbol, price }]`（`market-quote.quotes()` 返回行）、`Map<symbol, price|{price}>`、对象 `{ [symbol|6位代码]: price | {price} }`；键按 `toSymbol` 归一化；`price` 须为正有限数。
   - 返回 `{ positions:[{ code, name, qty, avgCost, lastPrice, priced, value, pnl, pnlPct }], cash, marketValue, totalAssets, initialBalance, pnl, pnlPct, pricedCount, unpricedCount }`。
   - 有价：`lastPrice = 报价价`、`priced:true`、`value = round2(qty*lastPrice)`；缺价：`lastPrice = avgCost`、`priced:false`、`value = round2(qty*avgCost)`（不把缺价当 0）。
   - `position.pnl = round2(value - qty*avgCost)`；`position.pnlPct = round2(pnl/(qty*avgCost)*100)`（成本 ≤0 → 0）。
   - `totalAssets = round2(cash + marketValue)`；`pnl = round2(totalAssets - initialBalance)`；`pnlPct = round2(pnl/initialBalance*100)`。
   - 账本结构非法 → 返回全 0 空估值（不抛异常；`DATA_CORRUPT` 校验由 TASK-025 读盘时做）。`positions` 顺序 = 账本 `positions` 的插入顺序（code → 估值字段同 `/api/gp/account` 响应项）。
   - TASK-025 `account()`：`const val = markToMarket(ledger, rows)` → 响应 `account: { initialBalance: val.initialBalance, cash: val.cash, marketValue: val.marketValue, totalAssets: val.totalAssets, pnl: val.pnl, pnlPct: val.pnlPct, positions: val.positions, updatedAt: ledger.updatedAt }`（**不落盘**）。

6. **`calcTotalAssets(ledger, quotes)` → number**（= `markToMarket(ledger, quotes).totalAssets`）。

7. **`refreshMarkPrices(ledger, quotes, options?)` → 新账本副本 | `null`**
   - `options`：`{ now? }`；只对有效报价的持仓刷新 `lastPrice`、`lastPriceAt = now ISO`（无报价持仓保持原值）；`updatedAt = now ISO`；不改现金/数量/成交；非法账本返回 `null`。

8. **`makeSnapshot(ledger, quotes, options?)` → `{ ok:true, snapshot, ledger } | { ok:false, error:{ code, message } }`**
   - `options`：`{ date?, now? }`；`date` 缺省 = `now` 的本地自然日 `YYYY-MM-DD`；给了但非合法日期 → `VALIDATION`。
   - 任一持仓缺有效报价（`unpricedCount > 0`）→ `{ ok:false, error:{ code:'QUOTE_UNAVAILABLE' } }`（**不写错账**；无持仓时无需报价可写快照，`totalAssets = cash`）。
   - `snapshot = { date, totalAssets, cash, marketValue }`（均 2 位小数）；同日覆盖、按 `date` 升序、最多保留最新 365 条（超限删最旧）。
   - 成功返回的新账本：`snapshots` 已更新，且 `positions[].lastPrice/lastPriceAt` 已按报价刷新（设计「除非 snapshot 时落盘」）、`updatedAt = now ISO`。
   - TASK-025 `snapshot()`：`const res = makeSnapshot(ledger, rows)`；若 `!res.ok && res.error.code === 'QUOTE_UNAVAILABLE'` → `throw new Error('quote unavailable')`（按 §3.9 让 scheduler 记 failures 并退避）；成功 → 原子写 `res.ledger`。

9. **`performance(ledger, options?)` → `{ ok:true, points, summary } | { ok:false, error:{ code, message } }`**
   - `options`：`{ days = 30, quotes?, now? }`；`days` 须为 1–365 整数（缺省 30），否则 `{ ok:false, error:{ code:'VALIDATION' } }`（TASK-025 可直接映射 400 `VALIDATION`；路由层仍需先校验 query 参数非数字/越界）；非法账本同样 `VALIDATION`。
   - `points`：`snapshots` 中 `date ∈ [today-(days-1), today]`（本地自然日）且 `date` 合法的快照点（按 date 升序）`{ date, totalAssets, pnlPct }`，末尾追加当前估值点 `{ date: today, totalAssets, pnlPct }`（与今日快照同日并存，按 §3.9「snapshots 最近 days 天 + 当前估值点」字面与 03-art-design「30 天 ≈31 点」实现）。
   - 当前估值：传 `quotes` → `markToMarket`（缺价 avgCost + `priced:false`）；未传 `quotes` → 用持仓已记录 `lastPrice`（有效正数则用），否则 `avgCost`。
   - `summary = { totalAssets, pnl, pnlPct, trades }`（`trades` = 账本已存成交条数 `ledger.trades.length`）。
   - TASK-025 路由：`const p = performance(ledger, { days, quotes: rows }); if (!p.ok) → 400 VALIDATION; else → 200 { ok:true, points: p.points, summary: p.summary }`。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词不自行提交；交主控/自动提交流程） | `plugins/gp-ledger/apply.mjs`（新增，590 行） | `toSymbol` / `createLedger` / `resolveOptions` / `applyOrder` / `markToMarket` / `calcTotalAssets` / `refreshMarkPrices` / `makeSnapshot` / `performance` + 常量；仅 import `node:crypto` 的 `randomUUID` |

> 未改任务卡外任何其它文件（未改 `server.mjs`/`lib/`/`plugins/*`/`plugins-ui/`/`public/`/`data/`/`docs/`/`README.md`/`scripts/check.mjs`/`config.json`）；`.tmp/session-2026-12-19/task-024/` 临时单测已清理。

## 自测证据

- 环境：Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；UNC 下不跑 `npm run check:offline`（按派发词，独立沙箱构建由 TASK-025/QA 负责）；单测临时文件位于 `.tmp/session-2026-12-19/task-024/test.mjs`（已清理）。
- 语法：`node --check plugins/gp-ledger/apply.mjs` → `NODE_CHECK_OK`。
- 禁用项 grep（`console\.|setInterval\(|setTimeout\(|listen\(|createServer|require\(|process\.|fetch\(|http|node:fs|from 'fs'|Math\.random`）→ **无命中**（输出 `NO_FORBIDDEN_HITS`）。
- import 检查：`grep -n "^import \|from '" plugins/gp-ledger/apply.mjs` → 仅 `86:import { randomUUID } from 'node:crypto'`；对其它插件模块（`stock-analysis|market-quote|market-kline|news|notify`）的 import → `NO_PLUGIN_IMPORTS`。
- 离线单测（`node .tmp/session-2026-12-19/task-024/test.mjs`）：**`TOTAL 99 passed, 0 failed`**；另以 `TZ=Asia/Shanghai`、`TZ=America/New_York` 各跑一遍均 `99 passed, 0 failed`（本地自然日逻辑与 TZ 无关）。覆盖：
  - `toSymbol`：与 `plugins/stock-analysis/indicators.mjs` 的 `toSymbol` 在 41 个样例（大小写前缀/6 位号段/920 优先/非法/数字/非字符串）逐一相等；关键样例 `600519→sh600519`、`920001→bj920001`、`510300→sh510300`、`159915→sz159915`、`110053→sh110053`、`123456→sz123456`、`700001→null`。
  - `createLedger`：默认字段与 §3.9 数据模型逐字段 deepEqual（`version:1`、`cash:100000`、`createdAt/updatedAt` ISO、`resetCount:0`、`truncated:false`）；`initialBalance` 钳制 `50→1000`、`999→1000`、`999999999→100000000`、`'x'/NaN/null→100000`、`123456.789→123456.79`；`resetCount` 2.9→2、-1→0；`now` 注入生效；每次返回新对象。
  - `resolveOptions`：默认值；上界 `{feeRate:1,minFee:1000,lotSize:5000,maxPositionPct:150,maxPositions:1000,maxTradesStored:1e9}` → `{0.01,100,1000,100,100,20000}`；下界 → `{0,0,1,0,1,1}`；非数字回退默认；`lotSize:2.6→3`；多余键忽略。
  - **AC-40 主流程**：
    - 初始账本买 100 股 @100：`trade = {id:'t1', at:NOW_ISO, side:'buy', code:'sh600519', name:'贵州茅台', qty:100, price:100, amount:10000, fee:5, cashAfter:89995}`；`cash=89995`、`qty=100`、`avgCost=100.05`（= `round4((10000+5)/100)`）、`lastPrice=100`、`lastPriceAt=NOW_ISO`、`trades.length=1`、`updatedAt=NOW_ISO`；输入账本 JSON 快照前后一致。
    - 再买 100 股 @110：`amount=11000`、`fee=5`、`cash=78990`（再减 11005）、`qty=200`、`avgCost=105.05`（= `round4((100.05*100+11000+5)/200)`；**AC-40 文案 105.5 与公式不一致，见「发现与建议」**）、`lastPrice=110`、未传 name 沿用「贵州茅台」。
    - 卖 50 股 @120（**lotSize=50** 才合法，默认 lotSize=100 时该单 → `VALIDATION`，见「发现与建议」）：`amount=6000`、`fee=5`、`cash=84985`、`qty=150`、`avgCost` 仍 `105.05`、`lastPrice=120`、`trade.cashAfter=84985`。
    - 卖出一半（100 股 @120）：`cash=90985`、`qty=100`、`avgCost=105.05`；再卖全部（100 股 @120）：`cash=102980`、`positions.sh600519 === undefined`（持仓删除）、`trades` 侧序 `['buy','buy','sell','sell']`。
    - name 规则：缺省 → symbol；传新名 → 更新；卖出沿用持仓名。
    - `quoteInput` 形态：数字 / `{price}` / `{quote:{price}}` / `{quote:数字}` / 报价行（含 `price`）均可成交；`{price:null, quote:{price:50}}` 回退取 `quote.price`。
    - `trade.id`：缺省为 UUID（正则断言）；`options.id` 注入生效（trim）。
  - **错误码（每项断言 `ok:false`、`error.code`、`error.message` 非空、返回仅 `{ok,error}` 无 `ledger`、输入账本 JSON 快照前后一致）**：
    - `VALIDATION`：qty 150（非 lotSize 整倍）/0/-100/100.5/'100'/NaN/Infinity/缺失；side hold/BUY/缺失；order null/'buy'；ledger null/{}/缺 positions/trades/initialBalance=0；金额溢出（price 1e308）；lotSize=50 时 qty 125；默认 lotSize=100 卖 50。
    - `CODE_INVALID`：abc/空串/700001/60051/hk600519/缺失/卖出非法 code。
    - `QUOTE_UNAVAILABLE`：quoteInput undefined/null/{}/{price:0}/负/NaN/字符串/Infinity/`{quote:{price:0}}`。
    - `INSUFFICIENT_CASH`：买 1000 股 @100（100000+30 > 100000）；初始 1000、feeRate 0 + minFee 5、买 100@10（1000+5 > 1000）。
    - `INSUFFICIENT_POSITION`：无持仓卖出；持 100 卖 200；卖其它无持仓标的。
    - `POSITION_LIMIT`：买 400 股 @100（≈40.0% > 30%）；`maxPositionPct=10` 买 100@100（10.0005% > 10%）；先 100@100 再 300@100（≈40%）；`maxPositionPct=0` 开新仓。
    - `MAX_POSITIONS`：`maxPositions=1` 买第二只 → `MAX_POSITIONS`；但同标的加仓 100 股成功（qty 200、cash 79990、avgCost 100.05、仍 1 只持仓）；`maxPositions=2` 第三只 → `MAX_POSITIONS`。
  - **边界数值**：`feeRate=0 & minFee=0` → fee 0、cash 90000、avgCost 100；买 2000@100（maxPositionPct=100）→ `fee=60`（0.0003 生效）、`amount=200000`、cash 99940；`feeRate=5`（钳 0.01）→ `fee=100`；`minFee=1000`（钳 100）→ `fee=100`；`lotSize=50` → qty 150 成功 / 125 `VALIDATION`；`lotSize=0`（钳 1）→ qty 1 成功；现金恰好够（initial 1010、feeRate 0、minFee 10、买 100@10）→ cash 0 成功；`maxPositionPct=100` 买 900@100（≈90%）成功；`maxPositionPct=10.01`（10.0005%）通过；深冻结的 ledger/order/options/quoteInput 正常下单（无入参修改）；输入/输出对象引用不同。
  - **trades 截断**：`maxTradesStored=3` 连续 5 笔买（price 10，每次 1005）：3 笔时 `['b1','b2','b3']`、`truncated:false`；第 4 笔 `['b2','b3','b4']`、`truncated:true`；第 5 笔 `['b3','b4','b5']`、`truncated:true`（粘性）；cash=100000-5×1005=94975、qty=500（账本数值不受截断影响）；4 笔 < 默认 2000 时 `truncated:false`；旧账本 `truncated:true` 继续下单保持 true。
  - **markToMarket / calcTotalAssets**（fixture：买 600519 100@100 + 600520 100@20 → cash 87990、avgCost 100.05 / 20.05）：
    - 只给 `sh600519=110`：`positions[0]={code:'sh600519',name:'贵州茅台',qty:100,avgCost:100.05,lastPrice:110,priced:true,value:11000,pnl:995,pnlPct:9.95}`；`positions[1]={...avgCost:20.05,lastPrice:20.05,priced:false,value:2005,pnl:0,pnlPct:0}`；`marketValue=13005`、`totalAssets=100995`、`pnl=995`、`pnlPct=1`（`round2(995/100000*100)`）；`pricedCount=1, unpricedCount=1`；输入账本不变。
    - 对象报价（裸 6 位键 `{600519:110, 600520:25}`）：两只均有价，`marketValue=13500`、`totalAssets=101490`、`pnl=1490`、`pnlPct=1.49`、`positions[1].pnl=495`。
    - Map 报价（值数字或 `{price}`）结果同对象报价；数组项支持 `symbol`；无效价（0/NaN）视为缺价。
    - 全缺价按 avgCost 估值：`marketValue=12010`、`totalAssets=100000`、`pnl=0`、`pnlPct=0`、`unpricedCount=2`。
    - `calcTotalAssets` 与 `markToMarket.totalAssets` 一致（100995 / 100000 / 空账本 100000）；非法账本（null/{}/缺字段）→ 全 0 空估值不抛异常。
  - **performance**（fixture：买 600519 100@100 后加 7 条快照：`2026-12-10:100000`、`2026-12-18:98000`、`2026-12-19:102000`、`2026-11-01:99000`、`2025-01-01:88000`、未来 `2026-12-25:1`、`date:'bad'`；now=本地 2026-12-19）：
    - `days=30, quotes=[{code:'sh600519',price:110}]` → `points=[{2026-12-10,100000,0},{2026-12-18,98000,-2},{2026-12-19,102000,2},{2026-12-19,100995,1}]`（未来/非法/窗口外均剔除；当前点追加）；`summary={totalAssets:100995,pnl:995,pnlPct:1,trades:1}`；输入账本不变。
    - 不传 quotes：用持仓 lastPrice 100 → 当前点 `{2026-12-19,99995,0}`、`summary={totalAssets:99995,pnl:-5,pnlPct:0,trades:1}`。
    - `days=1` → 今日快照 + 当前点 2 点；`days=7` → `['2026-12-18','2026-12-19','2026-12-19']`；`days=365` → `['2026-11-01','2026-12-10','2026-12-18','2026-12-19','2026-12-19']`。
    - 缺省 days=30；空快照 → 仅当前点 `[{2026-12-19,100000,0}]`、`summary={100000,0,0,0}`；`days ∈ {0,366,-1,1.5,'30',null,NaN,Infinity,true,{}}` → `{ok:false,error:{code:'VALIDATION'}}`；非法账本 → `VALIDATION`；本地 00:05 的当前点 date 仍为本地当日 `2026-12-19`。
  - **makeSnapshot**（fixture：买 600519 100@100 后 cash 89995）：
    - `quotes=[{code:'sh600519',price:110}], now=NOW` → `ok:true`、`snapshot={date:'2026-12-19',totalAssets:100995,cash:89995,marketValue:11000}`；新账本 `snapshots.length=1`、`positions.sh600519.lastPrice=110`、`lastPriceAt=NOW_ISO`、`updatedAt=NOW_ISO`；输入账本不变（snapshots 仍 0、lastPrice 仍 100）。
    - 同日再拍（price 120、NOW2）→ 覆盖为 1 条 `{2026-12-19,101995,89995,12000}`；`date` 选项生效并按 date 升序（12-17/12-18/12-19）。
    - 365 条裁剪：预置 2025-01-01..2025-12-31 共 365 条 + 新增 `2026-12-19` → 长度 365、首条 `2025-01-02`、末条 `2026-12-19`、`2025-01-01` 被删；输入账本仍 365 条。
    - 缺价（`[]`/null/undefined/price 0/NaN）→ `{ok:false,error:{code:'QUOTE_UNAVAILABLE'}}`、无 ledger、输入不变；无持仓 + 无报价 → 成功 `snapshot={2026-12-19,100000,100000,0}`。
    - `date` 非法（2026-13-40 / 2026-02-30 / bad / 空串 / 2026-2-3 / 2026/12/19 / 2026-02-29）→ `VALIDATION`；闰日 `2024-02-29` 成功；非法账本 → `VALIDATION`。
  - **refreshMarkPrices**：仅刷新有价持仓（`sh600519` → 111 / NOW2），无报价持仓保持原值，`updatedAt` 更新，cash 不变，输入不变；非法账本 → `null`。
- `git status --short -- plugins/gp-ledger .workflow/FLOW-001-fastapi-plugins/tasks/TASK-024-gp-ledger-pure.md .tmp` → 仅 `?? plugins/gp-ledger/` 与 `?? .workflow/FLOW-001-fastapi-plugins/tasks/TASK-024-gp-ledger-pure.md`（`.tmp` 被忽略；无其它文件改动；未夹带既有 `data/`/`.env`/`config.json` 等脏改动）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 0.5 小时（读设计 §3.9/§5/§6/AC-40/§3.8 + `indicators.mjs`/`server.mjs normalizeAssetCode` → 实现单文件 → 99 项离线单测（三时区）→ 回填卡）。

## 发现与建议（卡外问题登记处，不顺手修）

- **⚠ AC-40 文案三处与 §3.9 公式/规则不一致（请主控/QA 裁定；影响 TASK-025/030/QA 断言预期值）**：
  1. `avgCost`：AC-40 写「`(100.05*100+11000+5)/200=105.5`」，按其自身公式计算实为 **105.05**（`10005+11005=21010`，`/200=105.05`）。本实现按 §3.9 公式（含费用摊入成本）得 **105.05**。
  2. 卖 50 股后的 `qty`：AC-40 写「卖 50 股 @120 → …、`qty=50`」，但前两步已持有 200 股，卖 50 后应为 **150**。本实现得 **150**。
  3. 卖 50 股 @120：默认 `lotSize=100` 时 50 不是 `lotSize` 整数倍，按 §3.9/§5 应返回 **400 `VALIDATION`**；AC-40 该步却期望成交（`cash += 6000-5=5995`）。本实现按 §3.9 要求整数倍：默认 lotSize 下卖 50 → `VALIDATION`；`lotSize=50` 或卖 100 股时可成交。**建议**：主控更正 AC-40 文案（105.05、qty=150，并把该步改为「卖 100 股 @120」或注明 `lotSize=50`），并同步 TASK-025 AC-41 / TASK-030 / QA 用例；本卡未改任何 AC 文本。
- **`performance` 返回信封**：派发词简写为「返回 `{points, summary}`」；本实现返回 `{ ok:true, points, summary }`，`days` 非法/账本非法返回 `{ ok:false, error:{ code:'VALIDATION', message } }`（与 `applyOrder`/`makeSnapshot` 统一，便于 TASK-025 直接映射 400 `VALIDATION`）。TASK-025 请按 `ok` 分支对接（契约已写入上节）。
- **`maxTradesStored` 纯函数层下限 1**：§3.9 configSchema/§5 为 `[100, 20000]`；为满足本卡单测用 `maxTradesStored=3` 验证截断语义，`resolveOptions` 钳制区间取 `[1, 20000]`。**插件配置层（TASK-025）仍须按 schema 钳 `[100, 20000]`**（`pluginConfig` 合并默认后即在此区间），不影响线上行为。
- **`performance` 快照窗口/当前点口径**：窗口取本地自然日 `[today-(days-1), today]`；当前估值点固定追加在末尾，与今日快照同日并存（30 天窗口满时 ≈31 点，与 `03-art-design.md`「30 → 点 ≈31」一致）；未对同日快照做去重（按 §3.9 字面「snapshots 最近 days 天 + 当前估值点」）。若 QA 期望同日合并，需主控裁定后同步 `performance` 与 UI 断言。
- **买入占比校验中「其它持仓」的估值口径**：§3.9 只写「总资产 = 变动后现金 + 持仓市值，按成交价估值」，未明说非本标的持仓的估值价。本实现对当前买入标的按成交价（`旧qty*price + amount`），其它持仓用其 `lastPrice`（有效正数则用）否则 `avgCost`；`POSITION_LIMIT` 先于 `MAX_POSITIONS` 判定（按 §3.9 文本列举顺序），已在契约写明。如需调整顺序请同步 TASK-025/QA 用例。
- **`name` / `trade.id` / `at` 口径**：`order.name` 非空优先（并更新持仓名）→ 已有持仓名 → symbol；`trade.id` 用 `node:crypto randomUUID`（可 `options.id` 注入）；`at`/`updatedAt` 用 `toISOString()`（ISO 毫秒 3 位）。
- **JS 舍入口径**：`roundTo = Math.round(value * 10^d) / 10^d`（与 `indicators.mjs` 一致，`-0` 归一为 `0`）。注意半值边界：`pnlPct` 例 `995/100000*100 = 0.995 → 1`、`-5/100000*100 = -0.005 → 0`（`Math.round(-0.5) = -0`）；AC-40 未涉及此类边界，若 QA 期望「四舍五入远离零」需统一口径（影响全 FLOW `round` 习惯，建议保持现状）。
- **`makeSnapshot` 缺价口径**：任一持仓无有效报价 → `{ ok:false, error:{ code:'QUOTE_UNAVAILABLE' } }`（不写错账）；**无持仓**时无报价也可写快照（`totalAssets=cash`）。TASK-025 需把 `QUOTE_UNAVAILABLE` 映射为 `throw new Error('quote unavailable')` 供 scheduler 退避（§3.9）。
- **快照保留口径**：「保留最近 365 天」本实现为按 `date` 升序去重后保留最新 365 条（同日覆盖）。
- **非法账本容错**：`markToMarket`/`calcTotalAssets` 对非法账本返回全 0 空估值（不抛异常）；`refreshMarkPrices` 返回 `null`；`applyOrder`/`makeSnapshot`/`performance` 返回 `VALIDATION` 错误信封。`DATA_CORRUPT` 的读盘校验由 TASK-025 负责（§6）。
- 未发现既有 `server.mjs`/`lib/`/`scripts/check.mjs` 有与本卡相关的断言需同步（`scripts/check.mjs` 尚未含 gp 断言，由 TASK-025/TASK-030 按本卡「导出契约」与 AC-40/AC-41 编写；注意上述 AC-40 数值歧义）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（**P4 最后阶段**；依赖 TASK-023，P0~P3 完成前不得派发） |
| 2026-12-19 | doing（实现完成，待主控验收/提交） | prog-t24：新增 `plugins/gp-ledger/apply.mjs`（导出契约写入本卡「导出契约」节，供 TASK-025/026 对接）；离线单测 99/99 通过（AC-40 全流程 + 7 个错误码 + 失败账本不变 + 截断 + 估值缺价 `priced:false` + performance/makeSnapshot/refreshMarkPrices + §5 钳制，另在 `TZ=Asia/Shanghai`/`America/New_York` 复跑通过）；`node --check` 通过、禁用项 grep 无命中、仅 import `node:crypto`；临时目录 `.tmp/session-2026-12-19/task-024/` 已清理；未自行 commit。**登记 AC-40 三处文案与 §3.9 公式/规则不一致（105.05 / qty=150 / 卖 50 违反 lotSize=100），已写入「发现与建议」待主控/QA 裁定**。 |
