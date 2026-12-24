---
id: TASK-022
flow: FLOW-001-fastapi-plugins
name: stock-analysis 插件主体 + 路由
depends: [TASK-021]
parallel_group: G14
phase: P3
status: done
owner: prog-t22
created: 2026-12-19
updated: 2026-12-19
---

# TASK-022：`stock-analysis` 插件主体 + `/api/stock-analysis/*` 路由

## 目标（做什么、做到什么程度）

按设计 §3.8 实现 `plugins/stock-analysis/index.mjs`（`name:'stock-analysis'`、`deps:['market-kline','market-quote']`、`ready` 取可选 `news`；configSchema：`klineDays` 120[20,500]、`scoreBuyThreshold` 70、`scoreSellThreshold` 40、`cacheTtlMs` 300000[0,3600000]、`aiEnabled` true、`aiMaxRows` 30[5,120]；方法 `technical(code)/score(code)/analyze(code,{ai})/aiAnalyze({code,mode,compareWith})/status()`；行情来自 `market-kline.daily` 与 `market-quote.quotes`，可选 `news.stock`；指标缓存 LRU 200 键；同 code 单飞；AI 仅走 `lib/ai.mjs runHeadless`（`config.dsh.ask.enabled===false`→403 `AI_DISABLED`；失败 502 `AI_FAILED`；队列满 429 `AI_BUSY`；提示词截断到 4000 字符））；在 `server.mjs` 追加 `/api/stock-analysis/{technical,score,analyze,ai,status}` 5 条路由（字段/错误码/信封按 §3.8）。

## 验收标准（逐条自测并留证据）

- [ ] AC-37（联网非 offline）：`GET /api/stock-analysis/analyze?code=600519&ai=0` → 200 含 `quote.price` 数值、`indicators.rsi14` 数值、`score.total` 0–100 整数、`score.rating`；`code=abc` → 400 `CODE_INVALID`；`config.dsh.ask.enabled=false` 时 `ai=1` → 403 `AI_DISABLED`；`POST /api/stock-analysis/ai {code:'600519',mode:'sentiment'}` AI 关闭 403、开启 200 且 `text` 非空、`/api/health.ai.stats` 计数增加 ｜证据: 命令输出（联网项由 QA/执行者在有网环境验证）
- [ ] AC-38②：阈值配置保存后重启沙箱验证 `thresholds` 生效/越界 400 拒绝；源码含 `lib/ai.mjs` 且无 AI 域名直连 `fetch(`/无 OpenAI/DeepSeek SDK；`INSUFFICIENT_DATA`/`DATA_UNAVAILABLE` 返回 200 信封 `ok:false`；缓存/单飞行为断言 ｜证据: 输出 + grep
- [x] 通用：`pluginConfig` 合并默认；插件未装载/依赖停用路由 503 `PLUGIN_UNAVAILABLE`（`deps` 使缺依赖 blocked）；无 console/setInterval/监听端口；统一错误信封；敏感值不入日志（AC-4/AC-5/AC-50/AC-55） ｜证据: 源码/输出（备注：非法 JSON 由共享 `readJson` 回 400 无 `code`，见「发现与建议」#2）
- [x] 不新增数据抓取源、不引第三方依赖；无页面（本卡不动 `plugins-ui/`） ｜证据: diff 检查

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/stock-analysis/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/stock-analysis/*` 5 条路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.8、§5、§6、§10；依赖 TASK-021 纯函数；行情复用既有 `market-kline`/`market-quote`（ESSENCE-009 对齐：不新增源码/只读复用/不直连 AI）。
- AI 失败不写半截缓存；`aiAvailable` 状态只读 `config.dsh.ask.enabled`；不读 AI key。
- 与 `gp` 页面「分析」切页的契约字段按 §3.8 返回，供 P4 TASK-028 调用。
- 契约（DECISION-006 / P-3）：`score` 固定 `{total, parts:{trend,rsi,macd,momentum}, rating:'bullish'|'neutral'|'bearish'}`；`GET /api/stock-analysis/score` 响应另带 `thresholds:{buy,sell}`；`/analyze` 的 `score` 复用同一结构；`aiAnalyze` 的 `mode` 接受 `analyze|compare|sentiment`。

### 交付契约（TASK-022 定稿）

**插件 `plugins/stock-analysis/index.mjs`**（默认导出：`name:'stock-analysis'`、`version:'1.0.0'`、`deps:['market-kline','market-quote']`、`description` 48 字；`setup(ctx)` 返回 `{technical, score, analyze, aiAnalyze, status}`；`ready(ctx)` 取可选 `ctx.plugins.get('news')`；`teardown()` 清缓存/inflight）
- import：`../../lib/plugin-config.mjs`（`pluginConfig`）、`../../lib/ai.mjs`（`runHeadless`）、`./indicators.mjs`（`toSymbol`/`calcIndicators`/`calcScore`）、`./prompt.mjs`（`MAX_PROMPT_CHARS`/`MAX_COMPARE_CODES`/`MAX_NEWS_TITLES`/`truncatePrompt`/`buildAnalyzePrompt`/`buildComparePrompt`/`buildSentimentPrompt`）；无其它 import。
- `configSchema`：`klineDays` number 120[20,500] step 10；`scoreBuyThreshold` number 70[0,100] step 1；`scoreSellThreshold` number 40[0,100] step 1；`cacheTtlMs` number 300000[0,3600000] step 30000；`aiEnabled` boolean true；`aiMaxRows` number 30[5,120] step 5。每次调用现读 `pluginConfig(ctx, 'stock-analysis', configSchema)`（热读 + 默认合并 + 越界钳制）。
- 方法返回（统一信封，不抛异常；error.message 中文 ≤300）：
  - `technical(code)` → `{ok:true, code, symbol, name?, asOf, bars, indicators}`（`code`=请求 trim 原样回显，`symbol`=归一化 sh/sz/bj+6 位；`name` 取 `market-quote.quotes([symbol])` 的 `name`，缺/等于代码则省略；`indicators` 即 `calcIndicators` 输出 `{ma5,ma10,ma20,ema12,ema26,rsi14,macd:{dif,dea,hist},boll:{upper,mid,lower}}`）；错误 `CODE_INVALID` / `INSUFFICIENT_DATA` / `DATA_UNAVAILABLE`。
  - `score(code)` → `{ok:true, code, symbol, score:{total,parts,rating}, rating, thresholds:{buy,sell}}`（`rating` 为顶层冗余，与 `score.rating` 一致；`thresholds` 取当前配置）；错误同上 + `VALIDATION`（阈值 `sell>=buy`）。
  - `analyze(code, {ai=false})` → `{ok:true, code, symbol, quote:{price,changePct,at}, indicators, score:{total,parts,rating}, news?:[{title,time?,url?}], ai?:{ok:true,text,ms}|{ok:false,error:{code,message}}}`；`ai` 为真值时先判 AI 可用再取数（关闭 → 顶层 `AI_DISABLED`，不取行情/不调 DSH）；AI 执行失败嵌在 `ai.ok:false`（`AI_FAILED`/`AI_BUSY`）；`quote` 缺价字段 `null`；`news` 最多 10 条，无则省略字段；错误 `CODE_INVALID` / `VALIDATION` / `AI_DISABLED` / `INSUFFICIENT_DATA` / `DATA_UNAVAILABLE`。
  - `aiAnalyze({code, mode='analyze', compareWith=[]})` → `{ok:true, code, mode, text, ms}`；`mode ∈ analyze|compare|sentiment`（缺省 analyze，其余 `MODE_INVALID`）；`compare`：`compareWith` 必须 1–3 个合法代码（缺/空/非数组/超 3 → `VALIDATION`；代码非法 → `CODE_INVALID`），主代码 + 对比代码各取指标/评分/报价摘要（报价批量一次 `quotes(symbols)`），对比标的取数失败返回其错误码（message 前缀 `对比代码 <symbol>`）；`sentiment` 取 news+指标+评分；`analyze` 取 news+指标+评分+报价+最近 `aiMaxRows` 根 K 线；prompt 经 TASK-021 `build*Prompt`（≤4000，外层再兜底 `truncatePrompt`）→ `runHeadless(prompt, ctx.getConfig())`；错误 `MODE_INVALID` / `CODE_INVALID` / `VALIDATION` / `AI_DISABLED`（`config.dsh.ask.enabled===false` 或配置 `aiEnabled===false`，不调 DSH）/ `AI_FAILED`（DSH 失败/超时/空文本，message 为 `DSH 调用失败（<lib/ai.mjs code>）`）/ `AI_BUSY`（`runHeadless` 返回 `code==='BUSY'`，AI 队列满 `maxQueue`）/ `INSUFFICIENT_DATA` / `DATA_UNAVAILABLE`。
  - `status()` → `{ok:true, aiEnabled, aiAvailable, cached}`（`aiAvailable = config.dsh.ask.enabled !== false`；`cached = cache.size`）。
- 缓存/单飞：键 `symbol:klineDays`（缓存内容 `{rows,closes,bars,asOf,indicators}`，不含报价/新闻）；TTL=`cacheTtlMs`（0=不读不写缓存）；命中刷新 LRU 顺序，超 200 键淘汰最旧（Map 插入序）；失败不缓存；同键并发共享同一 Promise（`inflight` map，settle 后移除）；`teardown` 置 closed、清 cache/inflight、在途结果不回写；`cacheTtlMs=0` 时仍保留单飞但不缓存。
- 阈值交叉校验（`sell<buy`）：`pluginConfig` 钳制到 [0,100] 后若 `sell>=buy`，`score/analyze/aiAnalyze` 返回 `{ok:false,error:{code:'VALIDATION'}}`（不静默放行），`technical` 不依赖阈值仍可用。
- 数据映射：`market-kline.daily(symbol, klineDays)` → rows 空/非数组/异常 → `DATA_UNAVAILABLE`（非数组不交给 calcIndicators），rows 非空则 `calcIndicators(rows)`（不足 30 根 → `INSUFFICIENT_DATA`）；`market-quote.quotes([symbol])` 行 `{code,name,price,changePct,time,...}` → `quote:{price,changePct,at}`，`at` 取 `row.at ?? row.time` 归一到 `YYYY-MM-DD HH:MM:SS`（14 位时间戳/新浪时间串均转；缺失 null），缺价用 null 不伪造；`news.stock(6位代码, 10)` → `{ok,items:[{title,time,content,url,...}]}` 映射 `{title,time?,url?}`（标题/时间/URL 截断，条数 ≤10），插件缺失/异常/`ok:false`/空 → 省略 `news`，不影响主流程。
- AI 日志：`stock-analysis ai ok/failed` 的 meta 仅 `{code, mode, ms, errorCode}`；不记录 prompt/正文/密钥；不读 `.env`。

**`server.mjs` 路由段（`server.mjs:7206-7270`，仅追加在 `/api/password-mcp/*` 段之后、`/api/` 404 兜底之前；不改既有段）**
- 前缀 `/api/stock-analysis` 或 `/api/stock-analysis/*`：`const sa = pluginHost.get('stock-analysis'); if (!sa) → 503 {ok:false,error:{code:'PLUGIN_UNAVAILABLE',message:'stock-analysis 插件未装载'}}`。
- `GET /api/stock-analysis/technical?code=` → `sa.technical(code??'')`；`GET /api/stock-analysis/score?code=` → `sa.score(code??'')`；`GET /api/stock-analysis/analyze?code=&ai=0|1`（`ai=1`/`true` 为真，否则 false）→ `sa.analyze(code??'', {ai})`；`POST /api/stock-analysis/ai`（`readJson(req,res,32KB)`，body 必须为 JSON 对象；`null`/数组/标量 → 400 `VALIDATION`）→ `sa.aiAnalyze(body)`；`GET /api/stock-analysis/status` → `sa.status()`。
- 错误码→HTTP：`PLUGIN_UNAVAILABLE`→503；`CODE_INVALID`/`MODE_INVALID`/`VALIDATION`→400；`AI_DISABLED`→403；`AI_BUSY`→429；`AI_FAILED`→502；`INSUFFICIENT_DATA`/`DATA_UNAVAILABLE`→**200** `{ok:false,error}`；其它→`INTERNAL` 500；`message` 截断 ≤300；成功一律 200。未知子路径/方法 → 404 `{ok:false,error:{code:'NOT_FOUND',...}}`。路由处理异常 `saGuard` 捕获成 500 `INTERNAL` 信封（不裸抛）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词不提交；交主控/自动提交流程） | `plugins/stock-analysis/index.mjs`（新增，699 行） | `stock-analysis` 插件主体：configSchema / setup(ctx) 5 方法 / ready(news) / teardown；缓存+单飞；阈值显式校验；`runHeadless` 复用 |
| 同上 | `server.mjs`（仅追加 `/api/stock-analysis/*` 段，`server.mjs:7206-7270`，65 行） | 5 条路由 + `PLUGIN_UNAVAILABLE` 503 + 错误码→HTTP 映射 + 统一信封；未改既有段 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-022-stock-analysis.md` | 本卡回填（实现契约/证据/发现/状态日志） |

> `git diff --numstat -- server.mjs` = `607 0 server.mjs`（纯新增行，无删改）；其中本卡新增为 `7206-7270` 段（65 行），其余为此前并行卡在同一工作区未提交的既有路由追加（port-manager/port-panel/music-playlist/net-tunnel/password-manager/password-mcp 等），本卡未触碰。临时目录 `.tmp/session-2026-12-19/task-022/` 已清理；未新增依赖、未改 `config.json`/`.env`/`lib/`/`plugins-ui/`/`public/`/`data/`/`docs/`/`README.md`/`scripts/check.mjs`。

## 自测证据

**环境**：Node v22.23.2（`/c/Install/node-portable/node`，`export PATH="/c/Install/node-portable/node:$PATH"`）；离线/沙箱，不联网（沙箱用 `WORKBENCH_BLOCK_SOURCES=tencent.kline,sina.kline,tencent.quote,sina.quote` 拦截行情源、`config.dsh.ask.enabled=false` 关闭 AI、`WORKBENCH_NO_AUTO_COMMIT=1`）；临时脚本全部位于 `.tmp/session-2026-12-19/task-022/`（已清理）。

1. **语法/禁用项/diff**
   - `node --check plugins/stock-analysis/index.mjs`、`node --check server.mjs` → `NODE_CHECK_BOTH_OK`。
   - 插件禁用项 grep：`grep -nE "console\.|setInterval\(|\.listen\(|fetch\(|openai|deepseek|api\.openai|api\.deepseek|api_key|process\.env|require\(" plugins/stock-analysis/index.mjs` → `NO_HITS`（AC-5/AC-38③/AC-50；无第三方 import、无 `.env` 读取、无网络调用）。
   - AC-38③ grep：`grep -rnE "openai|deepseek|api\.openai\.com|api\.deepseek\.com" plugins/stock-analysis` → `NO_AI_VENDOR_HITS`；源码含 `import { runHeadless } from '../../lib/ai.mjs'`。
   - `git diff --numstat -- server.mjs` → `607 0 server.mjs`（只增不删；本卡段 7206-7270）。

2. **离线直调（fake ctx + 桩 market-kline/market-quote/news，不联网、不调真实 DSH）**：`node .tmp/session-2026-12-19/task-022/test-offline.mjs` → **`TOTAL 128 passed, 0 failed`**。覆盖：
   - 元数据：`name/version/deps/description≤120`、`configSchema` 6 字段键/类型/default/min/max/step 全部符合 §3.8；`setup` 返回 5 方法 + `ready/teardown` 存在。
   - `technical('600519')`：`{ok:true, code:'600519', symbol:'sh600519', name:'贵州茅台', asOf:末根日期, bars:60}`；`indicators` 含 `ma5/ma10/ma20/ema12/ema26/rsi14` 数值与 `macd{dif,dea,hist}`/`boll{upper,mid,lower}`；`daily` 实参 `('sh600519',120)`；第二次同参数命中缓存不再调桩、`status().cached>=1`。
   - 错误：`technical/score` 对 `'abc','',undefined,null,'700001','sh6005','6005190',{}` → `CODE_INVALID` 且不取 K 线；kline 返回 `[]`/`null`/抛异常 → `DATA_UNAVAILABLE`；29 根 → `INSUFFICIENT_DATA`（message 含 30）且不入缓存；恢复 60 根后同 code 可重试成功（失败不缓存）。
   - `score`：`{score:{total,parts:{trend,rsi,macd,momentum},rating}, rating, thresholds:{buy:70,sell:40}}`；`score` 与直接 `calcScore(...)` 完全一致；配置改 `{50,30}` 后 `thresholds:{buy:50,sell:30}` 且 rating 随阈值变化；配置 `{50,60}`（sell>=buy）→ `score/analyze/aiAnalyze` 均 `VALIDATION`，`technical` 仍 `ok:true`；恢复默认后 `{70,40}`。
   - `analyze`（ai=0）：`quote:{price:1720.5,changePct:1.25,at:'2026-12-19 15:00:00'}`、`indicators`、`score`、`news:[{title,time,url}]`（`news.stock` 收到 6 位代码 `600519`）；无 `ai` 字段；news 抛错/`ok:false`/空 → 无 `news` 字段且 `ok:true`。
   - `analyze?ai=1`：`dsh.ask.enabled=false` → `AI_DISABLED`（message 含 `dsh.ask.enabled`）且新代码不触发 kline（取数前拦截）；`aiEnabled=false` → `AI_DISABLED`（message 含 `aiEnabled`）；`ai=0` 即使 AI 关闭仍 `ok:true`。
   - `aiAnalyze` 校验：`mode` 为 `'bad','','ANALYZE',123,{}` → `MODE_INVALID`；`code:'abc'` → `CODE_INVALID`；`compareWith` 长度 4 / `[]` / 缺失 / 非数组 → `VALIDATION`；对比代码 `'abc'` → `CODE_INVALID`。
   - `aiAnalyze` AI 关闭：`dsh.ask.enabled=false` 时 `{code:'600519',mode:'sentiment'}` → `AI_DISABLED` 且无任何 AI 日志（未进入 runAi，不调 DSH）；`aiEnabled=false` → `AI_DISABLED`。
   - `aiAnalyze` DSH 失败路径（`dsh.ask.binPath:'no-such-dsh-binary-t22'`，真实调用 `runHeadless`→spawn ENOENT，不联网）：`sentiment`/`analyze`/`compare(compareWith 2 个)`/缺省 mode 均返回 `AI_FAILED`，message 含 `SPAWN_FAILED`（证明三种模式的数据收集 + `build*Prompt` 均成功走到 `runHeadless` 调用）；AI 日志 meta 仅含 `code/mode/ms/errorCode`，全部日志不含 `【任务】`（无 prompt 泄漏）；`analyze('600519',{ai:true})` 在 AI 失败时仍 `ok:true` 且 `ai:{ok:false,error:{code:'AI_FAILED'}}`。
   - 缓存：`cacheTtlMs=60` 命中后过期重取；`cacheTtlMs=0` 连续两次都取数（不缓存）；`klineDays` 120 vs 60 为不同缓存键且 `daily` 第二参对应变化；205 个不同 symbol 后 `status().cached===200`、最旧被淘汰（再次调用触发取数）、最新保留、访问后刷新 LRU（被访问键不因再插新键被淘汰）。
   - 单飞：并发 `technical/analyze/score` 同 code（kline 桩挂起）→ `daily` 仅调用 1 次，三者均 `ok:true`。
   - 提示词：同数据形状下 `buildAnalyzePrompt`（500 根 rows + 30 条 news + aiMaxRows=120）/`buildComparePrompt`（4 标的）/`buildSentimentPrompt` 均 `ok:true && chars<=4000`（截断由 TASK-021 纯函数保证，插件另有兜底截断）。
   - `status()`：`{ok,aiEnabled,aiAvailable,cached}` 4 键；dsh 关闭/aiEnabled false 分别翻转对应字段；`teardown()` 后 `cached===0`，再调用仍返回信封不抛异常。

3. **沙箱 HTTP（随机本机端口，三阶段；不联网；`WORKBENCH_CONFIG/DATA/TMP/SKILLS/HOME/TMPDIR/XDG_CACHE_HOME` 全部指向 `.tmp/session-2026-12-19/task-022/sandbox`）**：`node test-http.mjs <base> <phase>`
   - **Phase 1**（config A：`dsh.ask.enabled=false`，stock-analysis 默认启用，行情源被 `WORKBENCH_BLOCK_SOURCES` 拦截；server 端口 53905）：**`PHASE 1 TOTAL 36 passed, 0 failed`**。断言摘要：
     - `GET status` → 200 `{ok:true, aiEnabled:true, aiAvailable:false, cached:0}`（仅 4 键）；`/api/health` 中 `plugins` 含 `stock-analysis`、catalog `running:true/status:'running'`。
     - `technical/score/analyze?code=abc` 与缺 `code` → 400 `CODE_INVALID`；`analyze?ai=1` → 403 `AI_DISABLED`；`POST /ai {mode:'sentiment'|'analyze'}` → 403 `AI_DISABLED`；`mode:'bad'` → 400 `MODE_INVALID`；`compareWith` 4 个/空 → 400 `VALIDATION`；`code:'abc'` → 400 `CODE_INVALID`；body `[1,2]` / `null` → 400 `VALIDATION`；未知子路径/错方法 → 404 `NOT_FOUND` 信封。
     - 行情源被拦时：`technical?code=600519`、`technical?code=sh600519`、`score?code=600519`、`analyze?code=600519&ai=0` → **HTTP 200 `{ok:false,error:{code:'DATA_UNAVAILABLE',message≤300}}`**（AC-38② 200 信封）；`analyze?code=600519&ai=1` 仍 403 `AI_DISABLED`（取数前判断）。
     - `/api/plugins/config`：`POST {values:{scoreBuyThreshold:50, scoreSellThreshold:60}}` 实测 → **HTTP 200 落盘**（`{"ok":true,"values":{"scoreBuyThreshold":50,"scoreSellThreshold":60},"restartRequired":true}`，共享路由无跨字段校验，见发现 #1）；此时 `GET score?code=600519` → **400 `VALIDATION`**、`GET analyze?code=600519` → 400 `VALIDATION`（插件内显式校验生效）；再 `POST {50,30}` → 200 `restartRequired:true`，随后 `GET score?code=600519` → 200 `DATA_UNAVAILABLE`（阈值热读生效，VALIDATION 解除），`technical` 不受影响。
     - `/api/health` 的 `ai.total` 前后相等（**未调用 DSH**）；`/api/logs?limit=100` 响应文本不含 `【任务】`（无 prompt 泄漏）。
   - **Phase 2**（config B：`plugins['stock-analysis'].enabled=false`；端口 58192；启动日志 `enabled:24, skipped:1`）：**`PHASE 2 TOTAL 5 passed, 0 failed`**：`status/technical/ai/未知子路径` 全部 **503 `{ok:false,error:{code:'PLUGIN_UNAVAILABLE',...}}`**；catalog `status:'disabled', running:false`。
   - **Phase 3**（config C：`plugins['market-kline'].enabled=false` → 依赖停用；端口 58195；启动日志 `plugin skipped (missing deps) name:"stock-analysis" missing:["market-kline"]`、`enabled:23, skipped:2`）：**`PHASE 3 TOTAL 3 passed, 0 failed`**：`status/score` → **503 `PLUGIN_UNAVAILABLE`**；catalog `status:'blocked', running:false`。
   - 沙箱进程均按 PID 停掉（端口复查 `PORT_FREE`）；沙箱目录已删除；`git status` 与开工前一致（仅 `plugins/stock-analysis/` 新文件、`server.mjs` 追加段、本卡；未新增对 `data/`、`skills/`、`config.json` 的改动）。

**AC 对照（未勾选项说明）**
- AC-37：离线已验证 `code=abc`→400 `CODE_INVALID`、`dsh.ask.enabled=false` 时 `ai=1`→403、`POST /ai` AI 关闭→403 `AI_DISABLED`；**联网成功路径**（`analyze?ai=0` 200 含 `quote.price/indicators.rsi14/score.total/score.rating`、`POST /ai` AI 开启 200 且 `text` 非空、`/api/health.ai` 计数增加）未在本地验证（不联网），交 QA 在联网授权环境执行。
- AC-38②：离线/沙箱已验证 —— 源码含 `lib/ai.mjs` 且无 AI 域名/SDK、`INSUFFICIENT_DATA`/`DATA_UNAVAILABLE` 返回 200 信封、缓存/单飞行为断言、阈值热读生效与插件内显式 `VALIDATION`；**未满足项**：`POST /api/plugins/config {buy:50,sell:60}` 保存阶段 400 拒绝（共享路由无跨字段校验，非本卡可改，已登记发现 #1）；`thresholds:{buy,sell}` 在真实数据下的 HTTP 值待联网 QA。
- 未跑 `npm run check:offline`（UNC 环境按派发词不依赖；由 TASK-023/QA 执行）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 1.5 小时（读卡/设计 §3.8/存量插件与 lib → 实现插件与路由 → 离线 128 项 → 沙箱 HTTP 三阶段 44 项 → 清理与回填）。

## 发现与建议（卡外问题登记处，不顺手修）

- **#1（需主控裁决，影响 AC-38② 保存期 400）**：`/api/plugins/config`（`server.mjs:4569-4674`）仅做单字段类型/`min`/`max` 校验，**无跨字段校验钩子**；沙箱实测保存 `{scoreBuyThreshold:50, scoreSellThreshold:60}` → 200 落盘。本卡按派发词在插件方法内显式校验 `sell>=buy` 返回 `VALIDATION`（HTTP 400，不静默放行），但「保存时拒绝」需改共享路由（非本卡 touches-files）。建议主控：另开卡在 `/api/plugins/config` 增加通用交叉校验（如 `configSchema` 可选 `validate(values)` 或约束表），或明确由 QA 把该断言标为跨卡依赖；在此之前 AC-38② 第②条（400 拒绝）不满足。
- **#2（共享 helper，AC-55 细节）**：`POST /api/stock-analysis/ai` 发非法 JSON `{` → 共享 `readJson` 直接回 400 `{ok:false,error:{message:'请求体不是合法 JSON'}}`（**无 `code`**），与其它新插件 POST 路由一致；本卡未改 `readJson`。若 AC-55 要求所有错误输入都带 `code`，需主控在共享 `readJson` 或统一路由层补 `code:'VALIDATION'`（或允许各路由自带 body 解析）。
- **#3（文档 vs 实现形状）**：AC-37/设计提到 `/api/health.ai.stats` 计数增加，实际 `/api/health` 将 `aiQueue.stats` 平铺在 `body.ai`（`body.ai.total/ok/failed/retried/rejected/rateLimited`，无 `stats` 子键，`server.mjs:3925-3932`）。本卡 AI 走 `runHeadless`（会累加 `aiQueue.stats.total/ok/failed`），QA 断言请读 `body.ai.total/ok/failed`。
- **#4（`quote.at` 格式口径）**：设计只列 `quote:{price,changePct,at}` 未定类型；本卡取报价行 `at ?? time`，归一为本地可读 `YYYY-MM-DD HH:MM:SS`（腾讯 14 位时间串/新浪时间串均转换，缺失 `null`），与 `03-art-design.md` U11「`quote.at` 本地时间」一致；若 TASK-028 期望时间戳数字需统一后再改。
- **#5（`code` vs `symbol`）**：`code` 回显请求原始代码（trim），`symbol` 为归一化 `sh/sz/bj+6 位`（如 `600519` → `symbol:'sh600519'`）；供 TASK-028 回填输入框/调用 `/api/market/kline?symbol=`。
- **#6（compare 限值与失败语义）**：`compareWith` ≤3 个对比代码（主代码另计，提示词最多 4 标的摘要，与 TASK-021 `MAX_COMPARE_CODES` 一致）；对比标的取数失败时整单返回该错误码（`message` 带 `对比代码 <symbol>：...`），不静默丢弃对比项。
- **#7（analyze?ai=1 的 AI 失败形态）**：AI 关闭 → 顶层 403 `AI_DISABLED`（取数前判断）；AI 已开启但 DSH 失败/队列满 → 仍在 200 响应内 `ai:{ok:false,error:{code:'AI_FAILED'|'AI_BUSY',...}}`（按设计表 `ai?` 联合类型）；独立 `POST /ai` 才顶层映射 502/429。
- **#8（news 传参/降级）**：`news.stock(code)` 传 6 位数字代码（`symbol` 去交易所前缀）；news 插件缺失、抛错、`ok:false`、空列表均省略 `news` 字段，不使 `analyze/aiAnalyze` 失败；响应 `news` 条数 ≤10（与提示词 `MAX_NEWS_TITLES` 一致）。
- **#9（缓存内容边界）**：缓存只存 `symbol:klineDays` 的指标管线结果（含 rows/closes 供评分与 prompt 复用），不含报价与新闻（保持报价新鲜）；`cacheTtlMs=0` 仍保留单飞；`teardown` 阻止在途回写。
- **#10（未本地验证项）**：AC-37 的联网真实行情 200 成功路径与 AI 开启成功路径、真实数据下的 `thresholds` 值、`POST /ai` 在 AI 开启时的 `text`/`/api/health` 计数，均交 QA 在联网授权环境验证；`npm run check:offline` UNC 不可用未跑（TASK-023/QA）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-021） |
| 2026-12-21 | doing（实现完成，待主控验收/提交） | prog-t22：新增 `plugins/stock-analysis/index.mjs`（699 行，5 方法 + configSchema + ready(news) + teardown + 缓存/单飞 + runHeadless 复用）；`server.mjs:7206-7270` 追加 `/api/stock-analysis/*` 5 条路由（纯新增 65 行，既有段未动）；离线直调 128/128、沙箱 HTTP 36+5+3 全通过；发现：共享 `/api/plugins/config` 无跨字段校验（`sell>=buy` 保存期 400 不可在本卡实现，插件内已显式 `VALIDATION`，报主控裁决）、共享 `readJson` 非法 JSON 400 无 `code`；未自行 commit；临时目录已清理。 |
