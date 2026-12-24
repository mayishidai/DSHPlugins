---
id: TASK-023
flow: FLOW-001-fastapi-plugins
name: scripts/check.mjs 断言补充（P3 stock-analysis）
depends: [TASK-022]
parallel_group: G15
phase: P3
status: done
owner: prog-t23
created: 2026-12-19
updated: 2026-12-19
---

# TASK-023：`scripts/check.mjs` 断言补充（P3 stock-analysis）

## 目标（做什么、做到什么程度）

在 `scripts/check.mjs` 末尾继续追加 FLOW-001 组 P3 离线断言：`indicators.mjs` 固定 30 根 K 线 fixture 指标与评分（AC-36/AC-38①）；`prompt.mjs` 截断/边界断言；`stock-analysis` 路由源码映射（错误码/路径/Dsh 调用断言：含 `lib/ai.mjs`、无 AI 厂商域名 `fetch(`/无 SDK、无 `console.`/`setInterval`）；插件声明 `deps:['market-kline','market-quote']` 与 configSchema 默认值断言；不联网（AC-37 联网项留给 QA）。

## 验收标准（逐条自测并留证据）

- [x] `npm run check:offline` 退出码 0；FLOW-001/P3 新断言全绿，既有断言零改动（仅末尾追加） ｜证据: 本机 UNC 下直接 `node scripts/check.mjs --offline`：改前基线 173/198 → 改后 191/216；`[FLOW-001 P3]` 18/18 PASS；失败清单与基线逐行 diff 一致（既有 25 项环境失败导致进程退出码仍为 1，非本卡引入；退出码 0 需目标机/本地盘复验）；`node --check scripts/check.mjs` 通过；P3 为纯末尾插入（第 3769–4707 行、939 行），P0/P1/P2 段与既有断言未改动
- [x] AC-36、AC-38 离线部分全部覆盖（指标数值/评分阈值/不直连 AI 源码断言）；prompt 边界覆盖 ｜证据: check.mjs 输出 P3 组 18 条全 PASS（指标 fixture 独立参考/手算核对、toSymbol 与 normalizeAssetCode、calcScore 分档/阈值/评级边界、prompt 截断/aiMaxRows/compare/非法 mode、插件声明/源码禁令/路由映射、fake ctx 行为、HTTP 沙箱离线断言）；AC-37 联网项留 QA
- [x] 沙箱隔离、无新依赖、真实配置未污染 ｜证据: 末条断言 PASS（真实 config.json 文本未变、`plugins/stock-analysis/{index,indicators,prompt}.mjs` 文本未变、`.tmp/flow001-p3-*` 无残留）；未改 package.json；未读真实 `.env`、未联网、未触发 DSH

## touches-files（预计修改的文件——并行互斥检查依据）

- `scripts/check.mjs`

## 实现要点（执行者自由记录）

- 接续 TASK-009/013/020 分组；fixture K 线用固定数组常量，不联网。
- 如发现设计指标公式歧义，登记「发现与建议」报主控，不擅自改设计。
- 落盘结构：`p3FixtureCloses`（30 个收盘价）+ `p3FixtureRows`（2026-10-01..10-30 升序）+ `p3ExpectedIndicators`（按 §3.8 口径由测试内独立参考实现 `p3RefIndicators` 预计算并冻结，非回抄模块输出）；断言里用「独立参考」「冻结常量」「手算序列」三方交叉核对。
- 沙箱：`ROOT/.tmp/flow001-p3-*` 单目录、2 个独立 server 实例（enabled 端口 4700+rand60；disabled 端口 +80），`dsh.ask.enabled=false` 且所有 HTTP 用例走参数/开关短路，不取行情、不联网、不触发 DSH；结束 SIGTERM + 删除目录。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词交主控/自动提交流程） | `scripts/check.mjs` | 末尾（P2 段之后、汇总之前）追加 `[FLOW-001 P3]` 独立分组 **18 条**离线断言（第 3769–4707 行，+939 行，纯插入，原「汇总」标记行保留其后）；既有断言与 P0/P1/P2 段逻辑未改动 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-023-check-p3.md` | 本卡回填 |

## 自测证据

- 环境：Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；UNC 下 `npm run check:offline` 不可用，按派发词直接 `node scripts/check.mjs --offline`；临时文件在 `.tmp/session-2026-12-19/task-023/`（已清理；`.tmp` 被 `.gitignore` 忽略）。
- 语法：`node --check scripts/check.mjs` → exit 0（`NODE_CHECK_OK`）。
- **基线（改前）**：`node scripts/check.mjs --offline` → `173/198 通过（离线模式）`（exit 1）：`[FLOW-001 P0]` 24 PASS、`[FLOW-001 P1]` 16 PASS、`[FLOW-001 P2]` 13 PASS；既有环境失败 25 项 = `[模块]` 20（均为 UNC 下 `import(join(ROOT,...))` 非 file URL 报 `Invalid module ... is not a valid package name`）+ `[项目]` 4 + `[基础]` 1；耗时约 83s。
- **改后**：`node scripts/check.mjs --offline` → `191/216 通过（离线模式）`（exit 1，原因同上）：`[FLOW-001 P0]` 24 PASS、`[FLOW-001 P1]` 16 PASS、`[FLOW-001 P2]` 13 PASS、`[FLOW-001 P3]` **18 PASS / 0 FAIL**（新增 18 条断言 → 总数 +18、通过 +18）；失败清单（名称逐行排序后 diff）与基线**完全一致**，零新增失败；耗时约 90s（+约 7s，含 2 个 P3 沙箱实例启动）。
- P3 覆盖明细（18 条）：
  1. `indicators.mjs`（AC-36）：30 根固定 fixture → `ma5=118.28 ma10=116.38 ma20=113.05 ema12=115.8712 ema26=111.9643 rsi14=83.88 macd={3.9069,3.4621,0.8896} boll={120.9831,113.05,105.1169}`、`bars=30`、`asOf=2026-10-30`、字段集/小数位（4/2）正确、`boll.mid===ma20`、入参不被修改；与独立参考实现 + 冻结常量双核对一致；
  2. 手算序列：连升 1..30（`28/25.5/20.5/RSI 100/BOLL 32.0326,20.5,8.9674`）、全平 100×30（RSI 50、MACD 0、BOLL 100）；29 根/非数组（null/undefined/{}/字符串/数字/空数组）/非数字或 NaN close → `INSUFFICIENT_DATA` 且无半成品 `indicators`；`minBars` 20/31/非法回退；缺日期 `asOf=null`；
  3. `toSymbol`：合法 25 例（股票 600519/900901/920001 优先于 9/000001/200011/300750/430047/830799、ETF 510300/501046/159915/160105/180101/170001、转债 110053/123456、前缀大小写 SH/Sz/Bj、空白、数字入参）+ 非法 19 例 → null；`server.mjs normalizeAssetCode` 函数体内 9 条规则逐条存在且 920 排在 6|9 之前；
  4. `calcScore` 分档：满分 100（4×25）/neutral 50（25+25+0+0）/0 分 bearish；24 项单项边界（趋势 12/0、RSI 40/39.99/49.99/50/70/70.01/80/80.01/100、MACD 12/0、动量 0/+15/+15.01/+30/+30.01/-0.01/-5/-5.01/+40%）+ 基期 0/负 → 动量 0；total 为 0–100 整数且=分项和、分项 ∈ {0,12,25}；score 结构固定 `{total,parts:{trend,rsi,macd,momentum},rating}`（DECISION-006/P-3）；与 fixture 联调 75 分 bullish（RSI 83.88>80→0、pct20≈+13.57%→25）；
  5. 评级边界：total=50 → `{70,40}` neutral、`{50,30}` bullish（含等号）、`{80,50}` bearish（含等号）；total=74 → 默认 bullish、`{buy:75}` neutral、`{buy:74}` bullish、`{buy:80,sell:74}` bearish；三组阈值键名（`buyThreshold/sellThreshold`、`buy/sell`、`scoreBuyThreshold/scoreSellThreshold`）结果 JSON 全等；合法边界 100/0 生效；
  6. `calcScore` 校验：阈值非法 10 例（sell≥buy、越界 101/-1/100.5、NaN/Infinity、字符串、显式 null）→ `VALIDATION`；指标缺失/非法 5 例 → `VALIDATION`；closes 空/20 根/非数组/末值或基期 NaN 5 例 → `INSUFFICIENT_DATA`；恰好 21 根可用；
  7. `prompt.mjs`（AC-38 离线）：常量 `4000/'…(已截断)'/3/10`；analyze 977 字符（渲染 fixture 指标数值、评分 75/看多、阈值 70/40、新闻标题行、最近 5 根与不含第 25 根）、compare 926 字符（主代码/对比标的 1/2 只标的/RSI14：45.00）、sentiment 844 字符（news 取前 10 条、不含 url/第 11 条）；生成文本无 `.env`/`api_key`/`sk-`/openai/deepseek/Bearer 等；
  8. 截断与上限：200 根 rows+30 条长新闻+aiMaxRows=120 → `truncated:true`、长度恰 4000、以 `…(已截断)` 结尾；`truncatePrompt` 4000 不截断/4001 与 5000 截到 4000、代理对（😀 落在切点）不切半且长度 ≤4000；aiMaxRows=5 仅末 5 根（含 D100/D096 不含 D095/D001）、缺省 30、0/-5→1、7.9→7、'abc'→30、999 钳到 120（R081..R200）；
  9. compare/模式：主代码+3 对比成功；4 对比/仅主/空数组/非数组/缺 items → `VALIDATION`；9 种非法 mode（bad/''/ANALYZE/analyze2/compare2/null/undefined/42/{}）→ `MODE_INVALID`；`' analyze '` 容忍；三模式分发；空入参容错不抛错；
  10. 插件声明（动态 import `index.mjs`）：`name='stock-analysis'`、`deps=['market-kline','market-quote']`、`configSchema` 6 字段（`klineDays 120/20/500/10`、`scoreBuyThreshold 70/0/100/1`、`scoreSellThreshold 40/0/100/1`、`cacheTtlMs 300000/0/3600000/30000`、`aiEnabled true`、`aiMaxRows 30/5/120/5`）且各有 label/hint；`setup/ready/teardown` 与 `technical/score/analyze/aiAnalyze/status` 齐全；缺省 status `{aiEnabled:true, aiAvailable:false}`；
  11. 源码（AC-38③/AC-50）：`index.mjs` 自 `../../lib/ai.mjs` 导入并调用 `runHeadless(`，复用 `./indicators.mjs`/`./prompt.mjs`，8 个错误码（`CODE_INVALID/INSUFFICIENT_DATA/DATA_UNAVAILABLE/AI_DISABLED/AI_FAILED/AI_BUSY/MODE_INVALID/VALIDATION`）齐全；3 文件无 `openai/deepseek/api.openai.com/api.deepseek.com/api_key/sk-/fetch(/node:http(s)/node:net/console./setInterval(/.listen(/require(`；纯函数零 import；
  12. `server.mjs` 契约：5 条路由路径 + 方法守卫（GET×4、POST ai）+ `pluginHost.get('stock-analysis')` + `!sa → 503 PLUGIN_UNAVAILABLE`；`saStatusOf` 映射核对 `PLUGIN_UNAVAILABLE→503`、`CODE_INVALID/MODE_INVALID/VALIDATION→400`、`AI_DISABLED→403`、`AI_BUSY→429`、`AI_FAILED→502`、`INSUFFICIENT_DATA/DATA_UNAVAILABLE→200`；`saSend` 信封 `{ok:false,error:{code,message}}`；路由段位于 `/api/` 兜底之前且段内未知接口 404；
  13. 插件行为（fake ctx，无网络）：`technical('abc')`/`score('abc')` → `CODE_INVALID`；technical 正常路径（symbol/code/bars/asOf/indicators=冻结常量/name 透传、`market-kline.daily(symbol, 120)`）；score 默认 thresholds 70/40、75 分 bullish；阈值 `sell>=buy` → `VALIDATION` 且 technical 仍可用；自定义 50/30 生效；kline 29 根 → `INSUFFICIENT_DATA`、空/抛错/缺插件 → `DATA_UNAVAILABLE`；`analyze(ai:false)` 正常且无 `ai` 字段；
  14. 插件行为（AI 开关/校验顺序）：`dsh.ask.enabled=false` 与插件 `aiEnabled=false` 下 `aiAnalyze`（sentiment/缺省 analyze）与 `analyze(ai:true|true)` → `AI_DISABLED`；`MODE_INVALID`（含 `COMPARE` 大小写敏感）、`CODE_INVALID`、`compareWith` 缺/空/非数组/4 个 → `VALIDATION`、含非法对比代码 → `CODE_INVALID`；全程 `klineCalls=0`（未取数、未调 DSH）；
  15. 插件行为（缓存/单飞）：同 code 并发两次共享同一 Promise（`calls=1`，结果一致）；TTL=300000 内第三次命中缓存（calls 仍 1、`status.cached=1`、`{aiEnabled:true, aiAvailable:false, cached:1}`）；`cacheTtlMs=0` 时两次调用 calls=3；
  16. HTTP 沙箱（enabled、`dsh.ask.enabled=false`）：`/api/plugins` 中 stock-analysis `running/enabled/deps/schema 6 字段默认值 120/70/40/300000/true/30`；`GET /api/stock-analysis/status` 200 `{ok:true, aiEnabled:true, aiAvailable:false, cached:number}`；11 例非法输入信封（400 CODE_INVALID/MODE_INVALID/VALIDATION、403 AI_DISABLED——`analyze?code=600519&ai=1`、`POST /ai {mode:sentiment|analyze}` 均在取数/调模型前短路）+ body `[1,2]`/`null` → 400 VALIDATION + `GET /api/stock-analysis/nope` 404 NOT_FOUND + `POST /api/stock-analysis/status` 404；每条断言 `{ok:false,error:{code,message}}`、message 中文 1–300、无 Bearer/SENTINEL/`.env`/`API_KEY`；沙箱日志无测试凭据；
  17. HTTP 沙箱（disabled）：`/api/plugins` 中 `enabled=false/running=false`；`GET status`、`GET technical?code=600519`、`POST ai {mode:sentiment}` 均 503 `PLUGIN_UNAVAILABLE`，message 含 `stock-analysis`、信封一致；
  18. 沙箱/清理（末条）：真实 `config.json` 文本未变、`plugins/stock-analysis` 3 文件文本未变、`p3Sandbox` 已删除、`.tmp` 无 `flow001-p3-*` 残留。
- 隔离复核：`ls -l --time-style` 显示 `config.json`/`.env` mtime 仍为 2026-12-19、`data/` 最新 mtime 2026-12-19；本次仅 `scripts/check.mjs` mtime 为 2026-12-21 08:53；未改 `server.mjs`/`plugins/`/`lib/`/`public/`/`package.json`。
- git 自检：`git diff --numstat -- scripts/check.mjs` 为 `2912 0`，原因是 P0/P1/P2 段（TASK-009/013/020）在工作区尚未提交（HEAD 版 scripts/check.mjs 仅 1795 行，diff 单 hunk 从 1793 起为工作区累积插入）；本卡实际新增仅 P3 段（第 3769–4707 行，939 行，纯插入），未夹带 `data/`/`.tmp/` 改动。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/0.75d ；实际：约 75 分钟（含基线/首轮(1 条自测脚本切片 bug)/修正后回归共 3 轮全量离线自检，每轮约 83–90s）

## 发现与建议（卡外问题登记处，不顺手修）

- **基线口径差异（环境记录）**：派发词写「约 172/197」，本机改前实测为 `173/198`（既有环境失败 25 项：`[模块]` 20 条均为 UNC 路径 `import(join(ROOT,...))` 报 `Invalid module ... is not a valid package name`、`[项目]` 4、`[基础]` 1）；P3 全部用 `pathToFileURL(...)` 动态导入（与 P0/P1/P2 一致），未受该环境问题影响。退出码 0 需在目标机（本地盘/Linux）复验。
- **`server.mjs` 为 CRLF**：首轮自测 1 条 FAIL（`normalizeAssetCode 边界定位失败`）因 `indexOf('\n}\n')` 在 CRLF 文件上取不到函数尾，属自测脚本问题非实现缺陷；改为先 `replace(/\r\n/g,'\n')` 再切片后 18/18。建议后续在 check.mjs 做源码函数体切片时统一归一化换行（本卡未改 P0/P1/P2 公共逻辑）。
- **承接 TASK-021 的待裁定口径（本卡按现状锁定断言，未擅改方向）**：① `compare` 按「对比代码 `compareWith` ≤3、主代码另计」断言（主+3 对比成功；主+4 对比 → VALIDATION）；② `RSI14 > 80`（含 100）按设计字面 0 分；③ 阈值键名三种别名结果全等。若主控后续裁定变更，需同步改 P3 对应断言与实现。
- **参数校验优先级（观察，非缺陷）**：`aiAnalyze` 的 `MODE_INVALID`/`CODE_INVALID`/`compareWith` 校验先于 AI 开关，因此 `dsh.ask.enabled=false` 时非法参数仍返回 400（400 `MODE_INVALID`/`VALIDATION`/`CODE_INVALID`），合法参数才 403 `AI_DISABLED`。HTTP 与 fake ctx 断言均按此事实编写；如设计/QA 期望「先 403 再校验」需主控裁定。
- **留给 QA/后续卡**：AC-37 联网项（真实行情 `analyze?code=600519&ai=0` 的 `quote.price/indicators.rsi14/score`、AI 开启时 `POST /ai` 成功与 `/api/health.ai.stats` 计数）、AC-38② HTTP 配置持久化（`POST /api/plugins/config` 保存 50/30 后重启 thresholds、保存 50/60 → 400 的端到端）本卡未覆盖（不联网、不真调 DSH）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-022） |
| 2026-12-21 | doing（实现完成，待主控流转/提交） | prog-t23：`scripts/check.mjs` P2 段之后、汇总之前追加 `[FLOW-001 P3]` 18 条离线断言（第 3769–4707 行，+939 行）；基线 173/198 → 191/216（P3 18/18 PASS，P0/P1/P2 仍 24/16/13 PASS，既有 25 项失败集合与基线一致）；含 2 个 P3 HTTP 沙箱实例并已清理、真实配置/插件文件未污染；未改其它文件；未自行 commit。 |
