---
id: TASK-021
flow: FLOW-001-fastapi-plugins
name: stock-analysis 纯函数（indicators + prompt）
depends: [TASK-020]
parallel_group: G13
phase: P3
status: done
owner: prog-t21
created: 2026-12-19
updated: 2026-12-19
---

# TASK-021：`stock-analysis` 纯函数（`indicators.mjs` + `prompt.mjs`）

## 目标（做什么、做到什么程度）

按设计 §3.8 实现纯函数（无 IO/网络/无第三方依赖）：
- `plugins/stock-analysis/indicators.mjs`：`toSymbol(input)`（与 `server.mjs:1169-1215 normalizeAssetCode` 一致；6 位规则/前缀/非法约定）、`calcIndicators(rows)`（MA5/MA10/MA20、EMA12/EMA26、MACD(12,26,9) DIF/DEA/HIST、RSI14 Wilder、BOLL(20,2)；保留位数按 §3.8；不足 30 根返回 `INSUFFICIENT_DATA`）、`calcScore(indicators, closes, options)`（4 项各 25 分确定性规则、评级 bull/neutral/bear、阈值校验 `sell < buy`）；
- `plugins/stock-analysis/prompt.mjs`：`analyze/compare/sentiment` 提示词构造，摘要/截断规则（总长 ≤4000 字符、`aiMaxRows` 上限、compare ≤3 代码），不读任何 AI key、不直连供应商。

## 验收标准（逐条自测并留证据）

- [x] AC-36：喂 30 根固定 K 线 fixture 断言 `ma5/ma10/ma20`、`ema12/ema26`、`macd {dif,dea,hist}`、`rsi14`、`boll {upper,mid,lower}` 数值与独立手算/参考一致（保留位数正确）；29 根 → `INSUFFICIENT_DATA` ｜证据: node 单测输出
- [x] AC-38①：`calcScore` 阈值命中/边界/越界合计 0–100 整数、`rating` 三档正确；`sell >= buy` 校验报错；`toSymbol` 合法/非法样例断言 ｜证据: 单测输出
- [x] prompt：`analyze/compare/sentiment` 构造不超 4000 字符、`compareWith >3` 报 `VALIDATION`、摘要含必要字段且无密钥/无真实 `.env` 读取 ｜证据: 单测输出
- [x] 源码无 `console.*`/`setInterval`/监听端口/第三方 import/网络调用/OpenAI 等 SDK；`node --check` 通过（AC-5/AC-50） ｜证据: 命令输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/stock-analysis/indicators.mjs`（新增）
- `plugins/stock-analysis/prompt.mjs`（新增）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.8（指标口径/评分规则/字段）、§5（K 线根数/缓存/阈值/AI 提示词上限）、§2.3 借鉴与对齐：评分规则为本设计自定义，**不得照抄** `stock-scanner-mcp`/开源 `lzhihong6/stock-scanner` 评分算法（ESSENCE-009 对齐要求）。
- 纯函数可离线单测；不依赖 `market-*`（数据获取在 TASK-022）。
- 契约（DECISION-006 / P-3）：`calcScore` 返回结构固定 `{total, parts:{trend,rsi,macd,momentum}, rating:'bullish'|'neutral'|'bearish'}`；`thresholds` 由 TASK-022 的 `/score` 响应返回。

### 导出契约（TASK-021 定稿，供 TASK-022/023 对接）

**`plugins/stock-analysis/indicators.mjs`**（零 import、无 IO/随机/环境变量；不抛异常）

- `MIN_BARS = 30`
- `toSymbol(input)` → 归一化 symbol 字符串（小写 `sh/sz/bj` + 6 位数字）或 `null`（非法）。
  - `^(sh|sz|bj)\d{6}$`（忽略大小写）→ 转小写；
  - 6 位数字：`920→bj`（优先于 9）；`6/9→sh`；`0/2/3→sz`；`4/8→bj`；`5→sh`；`1[5-8]→sz`；`11→sh`；`12→sz`；
  - 其余（空/长度≠6/带前缀非 6 位/无法识别号段/非字符串数字对象）→ `null`；TASK-022 据 `null` 返回 400 `CODE_INVALID`。
- `calcIndicators(rows, { minBars = 30 } = {})`：
  - 成功：`{ok:true, bars, asOf, indicators:{ma5,ma10,ma20,ema12,ema26,rsi14,macd:{dif,dea,hist},boll:{upper,mid,lower}}}`；`bars = rows.length`；`asOf` = 末根 `date`（缺失为 `null`）；
  - 失败：`{ok:false, error:{code:'INSUFFICIENT_DATA', message}}`（rows 非数组/为空/不足 `max(30, minBars)` 根/存在非数字 `close`）；`minBars < 30` 不降低设计下限（有效下限恒 ≥ 30）；
  - 精度：MA/EMA/MACD/BOLL 保留 4 位、RSI14 保留 2 位（设计未单列 EMA/MACD 位数，沿用价格指标 4 位）；中间值全程不取整，仅输出 `Math.round(x*10^d)/10^d`；`boll.mid` 与 `ma20` 同值同口径（`MID=MA20` 原值，STD 为最近 20 根总体标准差除以 20）。
- `calcScore(indicators, closes, options = {})`：
  - 成功：`{ok:true, score:{total, parts:{trend,rsi,macd,momentum}, rating}}`（`total` 0–100 整数；parts ∈ {0,12,25}；rating ∈ `'bullish'|'neutral'|'bearish'`）；不内嵌 `thresholds`（DECISION-006 固定三键，`thresholds:{buy,sell}` 由 TASK-022 响应拼）；
  - `options` 阈值键：`buyThreshold` / `sellThreshold`（同时识别别名 `buy` / `sell`、`scoreBuyThreshold` / `scoreSellThreshold`；键存在且非 `undefined` 即生效，显式 `null` 视为非法），缺省 70 / 40；须为 0–100 有限数字且 `sell < buy`，否则 `{ok:false, error:{code:'VALIDATION', message}}`；
  - `closes` 非数组 / 不足 21 根 / 末值或倒数第 21 根非有限数 → `{ok:false, error:{code:'INSUFFICIENT_DATA', message}}`；
  - `indicators` 缺 `ma5/ma10/ma20/rsi14/macd.dif/dea/hist` 或非数字 → `{ok:false, error:{code:'VALIDATION', message}}`；
  - 动量 `pct20` 先按 6 位小数取整再判档（避免 `30.000000000000004` 掉档）；基期 `base <= 0` → 动量 0 分；评级边界含等号（`total >= buy` → bullish，`total <= sell` → bearish）。
  - TASK-022 调用示例：`symbol = toSymbol(code)`；`tech = calcIndicators(rows)`；`sc = calcScore(tech.indicators, rows.map(r => r.close), { buyThreshold: cfg.scoreBuyThreshold, sellThreshold: cfg.scoreSellThreshold })`。

**`plugins/stock-analysis/prompt.mjs`**（零 import、无 IO/网络/密钥；不抛异常）

- 导出常量：`MAX_PROMPT_CHARS = 4000`、`TRUNCATED_SUFFIX = '…(已截断)'`、`MAX_COMPARE_CODES = 3`、`MAX_NEWS_TITLES = 10`；辅助 `truncatePrompt(text, limit = MAX_PROMPT_CHARS) → {text, truncated}`。
- 所有构造器返回统一信封：成功 `{ok:true, mode, prompt, chars, truncated}`（`chars === prompt.length` 恒 ≤ 4000；超出时 `truncated:true` 且 `prompt` 以 `…(已截断)` 结尾）；失败 `{ok:false, error:{code, message}}`。
- `buildAnalyzePrompt({ code, symbol?, name?, quote?, indicators?, score?, news?, rows?, thresholds?, aiMaxRows = 30 })`
  - 传 `indicators` = `calcIndicators` 的 `indicators`、`score` = `calcScore` 的 `score`、`rows` 升序日 K、`news` 为 `[{title,time?}]`（也容错字符串/`{name,date,at}`）；
  - `rows` 取末尾 `aiMaxRows` 根：缺省/非数字 → 30，向下取整后钳到 `[1,120]`（配置层按 schema 先钳到 5–120）；news 最多 10 条标题（不放 url）；K 线只放日期+开高低收摘要；不塞整份 JSON。
- `buildComparePrompt({ items = [], aiMaxRows? })`
  - `items[0]` 为主代码，其余为 `compareWith` 对比代码（项可为对象或代码字符串）；**校验：归一化后 `< 2` 项 → `VALIDATION`；`items.length - 1 > 3`（对比代码 > 3 个，即 `compareWith.length > 3`）→ `VALIDATION`**；TASK-022 可直接把返回 `VALIDATION` 映射 400，或先自行校验 `compareWith.length > 3`；
  - 每项只放标的/报价/指标/评分摘要（不放 K 线明细，保证 4000 字符内各标的摘要不被截掉）；`aiMaxRows` 仅规范化保留。
- `buildSentimentPrompt({ code, symbol?, name?, news = [], indicators?, score?, thresholds? })`：news 标题（≤10）+ 指标/评分摘要，不放 K 线明细。
- `buildPrompt(mode, input = {})`：`mode ∈ 'analyze'|'compare'|'sentiment'`（两侧空白忽略；大小写敏感）；其他/缺失/非字符串 → `{ok:false, error:{code:'MODE_INVALID', message}}`（TASK-022 映射 400 `MODE_INVALID`）。
- TASK-022 调用示例：`const built = buildPrompt(mode, payload); if (!built.ok) 按 built.error.code 映射（MODE_INVALID→400 MODE_INVALID；VALIDATION→400 VALIDATION）；prompt = built.prompt` → `lib/ai.mjs runHeadless(prompt, config)`。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词不自行提交；交主控/自动提交流程） | `plugins/stock-analysis/indicators.mjs`（新增，278 行） | `toSymbol` / `calcIndicators` / `calcScore` + `MIN_BARS` 等常量；零 import |
| 同上 | `plugins/stock-analysis/prompt.mjs`（新增，267 行） | `buildAnalyzePrompt` / `buildComparePrompt` / `buildSentimentPrompt` / `buildPrompt` / `truncatePrompt` + `MAX_PROMPT_CHARS` 等常量；零 import |

> 未改任务卡外任何文件（未改 `server.mjs`/`lib/`/`scripts/check.mjs`/`config.json`/`README.md` 等）；`.tmp/session-2026-12-19/task-021/` 临时单测已清理。

## 自测证据

- 环境：Node v22.23.2（`/c/Install/node-portable/node`，`export PATH="/c/Install/node-portable/node:$PATH"`）；UNC 下不跑 `npm run check:offline`（按派发词，独立沙箱构建由 TASK-023/QA 负责）；临时单测位于 `.tmp/session-2026-12-19/task-021/`（已清理）。
- 语法：`node --check plugins/stock-analysis/indicators.mjs`、`node --check plugins/stock-analysis/prompt.mjs` → 均通过（输出 `NODE_CHECK_OK`）。
- 禁用项 grep（对 `plugins/stock-analysis/` 两文件）：`console\.|setInterval\(|listen\(|fetch\(|http|openai|deepseek|api\.openai|api\.deepseek|api_key|import |require\(|process\.|setTimeout|createServer` → **无命中**（两文件零 import、零 IO、无网络/定时器/console/密钥字样）。
- 离线单测（临时脚本 `.tmp/session-2026-12-19/task-021/test.mjs`，含**独立参考实现** refIndicators/refRound 与模块逐项核对）：`TOTAL 27 passed, 0 failed`。
  - `toSymbol`：前缀大小写（`SH600519→sh600519`、`Bj920001→bj920001`、` sh501046 →sh501046`）；6 位号段：`600519→sh`、`900901→sh`、`920001→bj`（920 优先）、`000001/200011/300750→sz`、`430047/830799→bj`、`510300/501046→sh`、`159915/160105/180101/170001→sz`、`110053→sh`、`123456→sz`；非法（`''`/`abc`/`60051`/`6005190`/`sh60051`/`hk600519`/`700001`/`130001`/`140001`/`190001`/`null` 等）→ `null`。
  - `calcIndicators`（30 根 fixture：closes=100,101.2,…,120.5，升序日期）：
    - 输出 `{"ma5":118.6,"ma10":117.14,"ma20":113.76,"ema12":116.3917,"ema26":112.4885,"rsi14":78.28,"macd":{"dif":3.9032,"dea":3.5908,"hist":0.6249},"boll":{"upper":121.4937,"mid":113.76,"lower":106.0263}}`，`asOf`=末根日期、`bars=30`，不修改入参；
    - 与独立参考实现逐项**严格相等**（保留位数正确；与未取整参考值误差 ≤ 半个末位）；MA/EMA/MACD/BOLL ≤4 位小数、RSI ≤2 位；`boll.mid===ma20`；
    - 手算核对：closes=1..30 连升 → `ma5=28`/`ma10=25.5`/`ma20=20.5`/`rsi14=100`/`boll.upper=32.0326`/`boll.lower=8.9674`；全平 100×30 → 三均线/EMA=100、`rsi14=50`（avgGain=avgLoss=0）、`macd={0,0,0}`、BOLL 三轨 100；
    - 29 根 → `{ok:false,error:{code:'INSUFFICIENT_DATA'}}`；空数组/非数组/含非数字 close → `INSUFFICIENT_DATA`；`minBars:20` 仍按 30 下限通过、`minBars:31` 报不足。
  - `calcScore`（AC-38①）：
    - 4 项满分 → `{"total":100,"parts":{"trend":25,"rsi":25,"macd":25,"momentum":25},"rating":"bullish"}`；全 0 → `total:0, rating:'bearish'`；`total` 为 0–100 整数；
    - 分项边界：趋势 25/12/0；RSI 50→25、49.99→12、40→12、39.99→0、70→25、70.01→12、80→12、80.01→0、100→0；MACD `dif>dea&hist>0`→25、`dif>dea&hist<=0`→12、`dif<=dea`→0；动量 0%→25、+15%→25、+15.01%→12、+30%→12（浮点 30.000000000000004 经 6 位取整归 30）、+30.01%→0、-0.01%→12、-5%→12、-5.01%→0、+40%→0，基期 ≤0 → 0；
    - 评级（total=50 fixture）：默认 `{70,40}` → `neutral`；`{buy:50,sell:30}` → `bullish`（`total===buy` 含等号）；`{buy:80,sell:50}` → `bearish`（`total===sell` 含等号）；`{buyThreshold,sellThreshold}` 与 `{scoreBuyThreshold,scoreSellThreshold}` 别名结果一致；total=74：默认 bullish、`{buy:75}` neutral、`{buy:74}` bullish、`{buy:80,sell:74}` bearish；
    - 校验：`{buy:40,sell:40}`、`{buy:30,sell:40}`、`{buyThreshold:50,sellThreshold:60}`、`{buy:101}`、`{sell:-1}`、`{buy:'70'}`、NaN、Infinity、`sell:null` → `{ok:false,error:{code:'VALIDATION'}}`；
    - `closes` `[]`/20 根/非数组/含 NaN → `INSUFFICIENT_DATA`；`indicators` 缺失/非数字/macd 缺 hist → `VALIDATION`；
    - 与 `calcIndicators` 联调 fixture：`{"total":87,"parts":{"trend":25,"rsi":12,"macd":25,"momentum":25},"rating":"bullish"}`（pct20=13.14554）。
  - `prompt`：
    - 三模式成功且 `chars<=4000`（analyze 小样例 1851 字符、compare 2 项 922 字符、sentiment 695 字符），`chars===prompt.length`；
    - analyze 超长输入（200 根 K 线 + 30 条长新闻 + aiMaxRows=120）→ `truncated:true`、长度恰 4000、以 `…(已截断)` 结尾；`truncatePrompt` 代理对安全（高代理项落切点不产生半个字符）；
    - `aiMaxRows` 限制：10 → 仅末 10 根（`最近 10 根日 K`，第 190 根在、第 189 根不在）；30 默认同理；`0→1`；`999→120`；
    - news 30 条只取前 10（第 10 条在、第 11 条不在），且不放 url（`example.com` 不在提示词）；
    - compare：items 2 项 / 4 项（主代码 + 3 对比代码）成功；5 项（主 + 4 对比，即 `compareWith` 4 个）→ `{ok:false,error:{code:'VALIDATION'}}`；`items:[]`/单主代码/非数组/全非法项 → `VALIDATION`；items 为代码字符串容错；
    - `buildPrompt`：`analyze`/`compare`/`sentiment` 分发正确；`'bad'`/`''`/`'ANALYZE'`/`'analyze2'`/`null`/`undefined`/`42`/`{}` → `MODE_INVALID`；`' analyze '` 容忍；
    - 缺字段容错：`buildAnalyzePrompt()`/`null`/`{}`、`buildSentimentPrompt()` 均 `ok:true` 且长度合规不抛错；
    - 输出文本不含 `openai`/`deepseek`/`api_key`/`.env` 等字样；为中文纯文本摘要而非 JSON（`"close"` 等 JSON 片段不出现）。
- 抽样输出（analyze 节选）：`【标的】sh600519 · 代码 600519 · 贵州茅台`；`【最新报价】价格 1720.5，涨跌幅 +1.25%，时间 2026-12-19 15:00`；`- 均线：MA5 118.6000 / MA10 117.1400 / MA20 113.7600`；`- MACD(12,26,9)：DIF 3.9032 / DEA 3.5908 / HIST 0.6249`；`- RSI14：78.28`；`- BOLL(20,2)：上轨 121.4937 / 中轨 113.7600 / 下轨 106.0263`；`【确定性评分】87/100（看多）；分项：趋势 25 / RSI 12 / MACD 25 / 动量 25；评级阈值：看多 ≥ 70 / 看空 ≤ 40`；`【最近 5 根日 K（按日期升序；日期 开 高 低 收）】2026-11-26 116.5 117.9 115.8 116.9 …`。
- `git status --short -- plugins/stock-analysis .tmp .workflow/FLOW-001-fastapi-plugins/tasks/TASK-021-stock-analysis-pure.md` → 仅 `?? plugins/stock-analysis/` 与 `?? .workflow/FLOW-001-fastapi-plugins/tasks/TASK-021-stock-analysis-pure.md`（`.tmp` 被忽略；无其它文件改动）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 0.5 小时（单轮：读设计/卡/既有代码 → 实现两文件 → 独立参考单测 27 项 → 抽样核对）。

## 发现与建议（卡外问题登记处，不顺手修）

- **口径登记（RSI 极端超买）**：设计 §3.8 的 RSI 分档只给 `[50,70]`→25、`[40,50)/(70,80]`→12、「其余」→0；按字面实现后 `RSI14 > 80`（含 `avgLoss=0 → 100`）得 0 分，即极端超买会拉低总分。本卡按设计口径实现未擅改；若设计/QA 期望「超买仅降档而非 0 分」，需主控裁定后另开卡调整（影响 `calcScore` RSI 规则与 TASK-023 断言）。
- **精度口径（EMA/MACD 位数）**：设计 §3.8 只单列 MA 4 位、RSI 2 位、BOLL 4 位，未写 EMA12/EMA26/DIF/DEA/HIST 位数；本卡沿用价格指标 **4 位小数** 并在模块头注/契约写明（AC-36 文案「4/2 位小数」亦支持此口径）。若 QA 期望其它位数需统一后再改。
- **compare 限值口径**：设计 §3.8/§5 写「compare 最多 3 个代码」；本卡按任务卡/派发词字面 `compareWith > 3 → VALIDATION` 落为「对比代码（`compareWith`/`items[1..]`）≤ 3，主代码另计（提示词最多 4 个标的摘要）」。若主控意图是「主代码 + 对比代码合计 ≤ 3」，需调整 `MAX_COMPARE_CODES` 语义并同步 TASK-022 校验与 QA 用例。
- **元数据/提示词取舍**：`compare`/`sentiment` 提示词不渲染 K 线明细（仅 `analyze` 渲染末尾 `aiMaxRows` 根），依据 §5 4000 字符上限与「各标的摘要不被截断」；`news` 只放标题不放 `url`（避免超长与外部链接）；`buildAnalyzePrompt` 额外支持可选 `thresholds` 展示评级阈值。
- **`toSymbol` 号段并集**：`server.mjs normalizeAssetCode` 按 group 分股票/ETF/可转债各自号段；`toSymbol` 无 group 参数，按设计 §3.8 枚举把 5→sh、1[5-8]→sz、11→sh、12→sz 与股票号段取并集（920 优先于 9），与设计一致；如需按 group 细分需在 TASK-022 另行传参。
- **契约别名**：`calcScore` 阈值同时识别 `buyThreshold/sellThreshold`、`buy/sell`、`scoreBuyThreshold/scoreSellThreshold`（AC-38① 文案用 `{buy:70, sell:40}` 简写，兼容之）；显式 `null` 视为非法（`VALIDATION`），仅缺省/`undefined` 回退默认 70/40。
- 未发现既有 `server.mjs`/`lib/`/`scripts/check.mjs` 有与本卡相关的既有断言需同步；`scripts/check.mjs` 尚未含 stock-analysis 断言（由 TASK-023 追加，按本卡「导出契约」与 AC-36/AC-38① 编写）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-020） |
| 2026-12-19 | doing（实现完成，待主控验收/提交） | prog-t21：新增 `plugins/stock-analysis/indicators.mjs`、`plugins/stock-analysis/prompt.mjs`；导出契约写入本卡「实现要点」；离线单测 27/27 通过（独立参考实现核对 AC-36/AC-38① + prompt 截断/边界/模式）；`node --check` 通过、禁用项 grep 无命中；临时目录 `.tmp/session-2026-12-19/task-021/` 已清理；未自行 commit。 |
