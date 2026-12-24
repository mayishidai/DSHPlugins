---
id: DECISION-004
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 项目负责人 / 主控
created: 2026-12-18
updated: 2026-12-18
---

# DECISION-004：gp 排最后阶段、以工作台现有能力为基板

## 背景

用户本轮追加指示：**「注意gp最后做，以当前项目中已有的为基板」**。原 `app/gp/` 是股票模拟交易系统：模块化入口 `app/gp/app`（`/api/v1`，SQLite `stock_simulator.db`，功能域 `auth/stocks/trading/rules/ai/portfolios/flowcharts/pages`）与旧单体入口 `app/gp/main.py`（`/api/*`，`stock_trading.db`，硬编码 `SECRET_KEY`）。原实现依赖 Python 生态（fastapi/sqlalchemy/pydantic/httpx/pandas/akshare/tushare/baostock/openai 等），并含模拟占位：`services/rule.py` 用 `random.sample`/`random.randint`，`services/ai.py` 全部 `random.choice/uniform/randint` 评分，`services/flowchart.py` 的 `data_source` 返回硬编码 3 只模拟股票、`custom_rule`/`ai_analysis` 为模拟、`output` 直发 SMTP/企微 webhook；`utils/notify.py` 自建 SMTP/企微；`core/config.py` 直连 OpenAI/DeepSeek/Custom 且 `SECRET_KEY` 有硬编码默认值。

工作台已有可当基板的能力（读码核实）：
- 行情：`plugins/market-quote`（`quotes/crypto/futuresMark`，失败返 `[]/null` 不抛）、`plugins/market-kline`（`daily/minute/crypto/global`，60s 缓存 + 腾讯→新浪降级链）、`lib/sources.mjs`、`GET /api/market/search`、`GET /api/market/kline`；
- 持仓：`plugins/portfolio.summarizeDay`（实盘日汇总，语义与模拟账本不同）、`config.market.portfolio.positions`；
- 提醒/通知：`plugins/price-alert`（阈值/涨跌幅规则，`data/alerts.json`）、`plugins/notify`（六渠道 `send/list/reload`）、`lib/bus.mjs`；
- 新闻：`plugins/news`（`telegraph/stock`，缓存 TTL 可配）；
- AI：`lib/ai.mjs`（`runHeadless/streamHeadless`、`aiLimits` 并发 1/最小间隔 1500ms/队列 6，DSH headless，开关 `config.dsh.ask.enabled`，超时 `config.dsh.ask.timeoutMs` 现 150000）；
- 页面机制：`plugins-ui/` 页面插件 + `public/app.js` 路由；标的检索/K 线已在前端有原生 SVG 画法；
- 配置：`config.market` 的 `stocks/etfs/bonds/funds` 即用户自选池。

需要决定：gp 拆成什么、怎么搭在基板上、哪些原能力砍掉/收敛、模拟占位怎么处理、旧库数据怎么办、页面形态是什么。

## 候选方案

| 方案 | 优点 | 缺点/代价 |
|---|---|---|
| A 按原 gp 功能域一一对应（auth/stocks/ai 各成插件 + 交易/规则/流程图分开） | 映射直观 | 与既有 `market-*`/`news`/`notify`/`lib/ai.mjs` 大面积重复（双数据源、双通知、双 AI 直连）；用户/股票/持仓/规则/流程图 5+ 插件过碎 |
| B 收敛为两个插件：`gp-ledger`（账本）+ `gp-strategy`（规则+流程图统一为策略图），AI/行情/通知/检索全部复用现有；页面 1 个三切页 | 零重复能力、依赖清晰（只强依赖 `market-quote`）、可分批实现与验收、符合「以已有为基板」 | 原 gp 的 `stocks` 表/用户体系/AI 接口形状需要「翻译」为现有接口（页面与文档要写清映射）；原 8 类节点要去掉模拟语义、重新给确定性定义（工作量在设计里前置） |
| C 整个 gp 不迁（只登记） | 最省事 | 违反「全量分析并接入」；用户明确要 gp 最后做，不是不做 |

## 决定

采用 **方案 B**，**gp 全部排 P4 最后阶段（P0→P3 完成后方可开工）**。具体：

### 1. 拆分与依赖
- `gp-ledger`（`plugins/gp-ledger/index.mjs`，`deps:['market-quote']`，数据 `data/gp/ledger.json`，纯函数 `apply.mjs`）：单账户模拟账本（初始资金/现金/持仓/成交/快照/绩效），下单校验与费用规则（§5 数值），`POST /api/gp/order` 等 6 条路由；job `gpLedger.snapshot`（every `snapshotEveryMs` 默认 6h，tier low，timeout 30000）。
- `gp-strategy`（`plugins/gp-strategy/index.mjs`，`deps:['market-quote']`，数据 `data/gp/strategies.json`，纯函数 `engine.mjs`）：策略 = `kind:'rule'|'flowchart'` 的统一图（`nodes`+`edges`）；8 类节点全部保留但去掉模拟，改为确定性语义（`data_source` 用 `config.market` 自选池 + `market-quote`；`filter/custom_rule/condition` 纯函数过滤；`ai_analysis` 直调 `lib/ai.mjs` 的 `runHeadless`（`dsh.ask.enabled=false` → `AI_DISABLED`，DSH 失败 → `AI_FAILED`）；`output` 调 `notify`；`sequence/parallel` 为执行顺序控制）；图校验（`CYCLE/UNSUPPORTED_NODE/DANGLING_EDGE/DUPLICATE_ID/NO_DATA_SOURCE/TOO_LARGE`）；执行单飞、`execTimeoutMs` 120s、`dryRun`；job `gpStrategy.autoRun`（`enabled: autoRun`，默认关，every `autoRunEveryMs` 默认 300000，timeout 240000）。
- 页面：`plugins-ui/gp/index.js`（`id:'gp'`，`title:'模拟交易'`，`order:20`，侧栏兜底入口），三切页「账户 / 策略 / 分析」；只调既有接口与新 gp 接口。

### 2. 基板复用矩阵（不重复造）

| gp 原能力 | 基板（复用） | 说明 |
|---|---|---|
| 行情/搜索/详情/K 线/基本面/新闻（`stocks` 路由） | `market-quote.quotes`、`market-kline.daily`、`GET /api/market/search`、`GET /api/market/kline`、`news.stock` | 不再建 `stocks` 表，不接 Tushare/AKShare/BaoStock；「基本面」用现有 `news`/K 线/指标替代，不迁 financials 路由 |
| 交易/持仓/绩效（`trading`、`portfolios`） | 新 `gp-ledger` + `market-quote` 估值 | 账本是模拟盘（不动 `config.market.portfolio` 实盘持仓，不调 `/api/portfolio` 写接口）；绩效 = 快照序列 |
| 规则/流程图（`rules`、`flowcharts`） | 新 `gp-strategy` + `config.market` 自选池 + `market-quote` | 统一为策略图；不再有 `random` 抽样/模拟股票 |
| AI 分析（`ai` 六接口） | `stock-analysis`（指标/评分/AI）+ `lib/ai.mjs`（DSH headless） | gp 页面「分析」切页与 `ai` 接口语义映射到 `GET /api/stock-analysis/analyze` / `POST /api/stock-analysis/ai`（`mode: analyze|compare|sentiment`）；`gp-strategy` 的 `ai_analysis` 节点直调 `lib/ai.mjs runHeadless`（不依赖 `stock-analysis`）；不直连 OpenAI/DeepSeek/Custom，不迁 `OPENAI_API_KEY` 等 |
| 通知（SMTP/企微 webhook） | `notify.send({level,title,body})` | `output` 节点用 `ctx.plugins.get('notify')`；未装载 → 节点 `failed` `NOTIFY_UNAVAILABLE`（整体 `partial`），不直发 HTTP |
| 用户体系/JWT | 工作台单用户（无登录） | 不迁 `users` 表、`auth/register|login`、`SECRET_KEY`；「我的账户」即唯一账本 |
| 提醒阈值 | 不重复 `price-alert` | gp 规则图里需要价格阈值时用 `custom_rule`/`condition` 节点表达；不写 `data/alerts.json` |
| 页面 | `plugins-ui/gp/` 按 `public/styles.css` 原生实现；K 线/评分环用页面内 SVG | 不从 Jinja2 模板搬迁、不引图表库 |

### 3. 模拟占位的处置（不照搬）
- `services/rule.py` 的 `random.sample` 抽选与 `random.randint(1000,9999)` 节点 id → 由 `gp-strategy` 自己生成 UUID 与确定性过滤；不存在抽样行为。
- `services/ai.py` 的 `random.choice/uniform/randint` 评分 → 不再使用；AI 输出只经 `lib/ai.mjs`（DSH headless）为文本：策略 `ai_analysis` 节点直调 `runHeadless`，gp 页面分析切页经 `stock-analysis`；「评分」的确定值由 `stock-analysis` 的指标+规则分（§3.8）提供，不由 AI 生成数字。
- `services/flowchart.py` 的硬编码 3 只模拟股票 → 改为 `config.market` 自选池 + `market-quote` 报价；候选上限 `maxCandidates` 默认 50。
- 若后续仍想保留「mock 演示」，须显式登记，不在本设计内提供假数据。

### 4. 认证与单用户映射
- 不迁 JWT/注册/登录；`gp-*` 路由无 bearer（与工作台其它 `/api/*` 一致，边界见 DECISION-005）；模拟账本非敏感真实资产，不含密钥。
- 若将来工作台引入全局鉴权（DECISION-005 触发条件），gp 路由自动受其覆盖，无需插件改动。

### 5. gp 旧库不迁
- `app/gp/stock_simulator.db`、`app/gp/stock_trading.db` 不迁移、不解析（旧库是 JWT 用户体系 + 模拟随机数据驱动；与「不迁用户体系」「不照搬模拟」一致）。
- 新账本从 `initialBalance`（默认 100000）起账，`resetCount` 记录重置次数；源文件保留在 fnOS 只读不动。

### 6. gp 缺失能力如何在基板上补齐与边界
- **模拟交易账本**：`gp-ledger` 新增（原 gp 有，工作台无），以 JSON 账本落 `data/gp/ledger.json`；估值只读 `market-quote`；费用/手数/仓位上限用配置化数值（默认沿用原 `core/config.py`：`INITIAL_BALANCE=100000`、`TRANSACTION_FEE_RATE=0.0003`、`MIN_TRADE_UNIT=100`、`MAX_POSITION_PERCENTAGE=0.3`；另增 `minFee=5`）。
- **规则/流程图执行引擎**：`gp-strategy` 新增；节点语义在 `01-design.md` §3.10 表格中逐类型定义，全部确定性可测；不做 visual 拖拽画布（有序节点列表 + 连线表，零依赖可键盘操作）。
- **AI 分析**：不经 gp 自有 AI 配置。gp 页面「分析」切页调 `stock-analysis`（该插件停用或 `config.dsh.ask.enabled=false` 时禁用「AI 解读」按钮并显示原因）；`gp-strategy` 的 `ai_analysis` 节点直调 `lib/ai.mjs runHeadless`（AI 关闭 → 节点 `failed` `AI_DISABLED`；DSH 失败 → `AI_FAILED`）。
- **单用户 vs JWT**：不做多用户，账本字段不设 `userId`；所有原 `user_id` 过滤等价于「当前唯一账户」。
- **`gp` 页面 `/flowchart` 与 `/` 双入口**：收敛为一个页面三切页；旧 hash（如 `#/gp/flowchart`）由页面内 `sub` 参数切到「策略」切页。

## 理由

1. 用户指示是硬约束：gp 排最后且以现有为基板。方案 A 会再造行情源、通知渠道、AI 直连与登录系统，正是用户要避免的「重复造」。
2. 「模拟占位」不是能力：原规则抽样、随机评分、硬编码模拟股票若照搬，等于把假功能包装成交付；本决定要求每类节点给确定性语义，并让 AI 只走 DSH，验收才可判定（AC-36、AC-40、AC-43、AC-44）。
3. 旧库与新体系不兼容（JWT 用户、随机数据），迁移旧库无业务价值且有密钥/凭据痕迹风险；不迁并写清理由，避免复盘时被误认为漏迁。
4. gp 放最后的风险收益最优：它强依赖 `market-quote`（既有），gp 页面「分析」切页可选使用 `stock-analysis`（P3，本 FLOW 产出，运行时判空降级），策略通知用 `notify`（既有）；如果本 FLOW 周期不足，gp 整体顺延不影响 P0~P3 交付（见 `01-design.md` §14 发现 1）。

## 影响面

- 新增 `plugins/gp-ledger/{index.mjs,apply.mjs}`、`plugins/gp-strategy/{index.mjs,engine.mjs}`、`plugins-ui/gp/index.js`（可拆同目录子模块）；`server.mjs` 新增 `/api/gp/*` 6 条 + `/api/gp/strategies*` 11 条；`plugins-ui/manifest.json` 加 `gp`；`docs/10-fnos-plugins.md` 写映射表。
- 新增 `data/gp/ledger.json`、`data/gp/strategies.json`（运行时生成，随仓库版本化；不含密钥）。
- 不改 `market-quote`/`market-kline`/`news`/`notify`/`price-alert`/`portfolio` 任何文件；不改 `config.json`。
- 拆单要求（写入 02-task-board 时）：gp 全部任务在 P4 且 `blockedBy` P0~P3 全部（gp 页面「分析」切页依赖 P3 的 `stock-analysis` 契约）；gp 卡片不得出现在 P0~P3 波次。
- 验收：`01-design.md` AC-39~AC-45、AC-42（不双写）、AC-47（gp 页面反馈）、AC-48（布局）。

## 关联

- 来源：用户本轮追加指示（派发词引用「注意gp最后做，以当前项目中已有的为基板」）；`STUDY-001-fnos-fastapi/01-analysis/SOURCE-01-fnos-fastapi.md` §2.2#12、§3#9、§3#12、§4；`.workflow/ESSENCE.md` ESSENCE-008、ESSENCE-015（rejected）；只读核对 `V:/fastapi/app/gp/app/{main.py,api/*.py,models/*.py,services/{trade.py,rule.py,ai.py,flowchart.py},core/config.py,utils/notify.py}`。
- 相关决策：DECISION-001（插件映射）、DECISION-005（不迁项）。
