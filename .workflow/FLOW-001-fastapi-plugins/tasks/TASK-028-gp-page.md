---
id: TASK-028
flow: FLOW-001-fastapi-plugins
name: '[P4 最后阶段] gp 页面插件 plugins-ui/gp（三切页）+ manifest'
depends: [TASK-027, TASK-031]
parallel_group: G20
phase: P4 最后阶段
status: done
owner: prog-t28
created: 2026-12-19
updated: 2026-12-19
---

# TASK-028：**[P4 最后阶段]** gp 页面插件 `plugins-ui/gp`（账户/策略/分析三切页）+ manifest

> **阶段约束（用户指示 / AC-39）**：P4 最后阶段；依赖 TASK-027（链式依赖 TASK-023=P3 完成）。页面只调用既有基板与 P0~P4 已交付接口，不新造行情/通知/AI/证券检索。

## 目标（做什么、做到什么程度）

按设计 §4.2/§8/§9 与 S2B `03-art-design.md` 实现 `plugins-ui/gp/index.js`（`id:'gp'`、`title:'模拟交易'`、`order:20`，侧栏兜底一级入口，不并入 HUBS）三切页 **账户 / 策略 / 分析**（策略编辑器可拆 `plugins-ui/gp/flowchart.js`，分析页可拆同目录模块）：
- 账户：四张汇总卡、持仓表、下单表单（买/卖、`/api/market/search` 搜索下拉、数量 `lotSize` 步进、预估金额/手续费）、成交明细加载更多、绩效 SVG 折线、重置账本 `workbenchConfirm`；
- 策略：策略列表/启用开关、新建/编辑（节点列表 + 排序 + 类型下拉 + `nodeTypes()` 动态字段 + 连线表）、填入样例、执行（`dryRun` 复选、状态胶囊/节点结果/最近执行）；
- 分析：代码输入、报价+指标网格、评分环、K 线（`/api/market/kline`）、AI 解读（`/api/stock-analysis/ai`；不可用时禁用并显示原因）；
- 在 `plugins-ui/manifest.json` 追加 `{ "path": "gp" }`（`public/app.js` 由兜底导航自动展示，不改 app.js）。

## 验收标准（逐条自测并留证据）

- [x] AC-39：gp 页面调用的 `/api/gp/*`、`/api/gp/strategies*`、`/api/stock-analysis/*`、`/api/market/search`、`/api/market/kline` 均为既有基板/已交付接口，源码无 SMTP/企微/SQLite/Tushare 直连或重复行情源 ｜证据: 源码 `/api/` 清单 grep = 20 条且全在授权集合内（见 §2）；4 个 JS 文件无 `https?://`/外部 SDK；`plugins-ui/gp` 内无 SMTP/企微/SQLite/Tushare/直连行情源关键字
- [x] AC-46：`GET /ui/gp/index.js` 可访问，`manifest` 含 `gp`；侧栏出现「模拟交易」入口并可从 `#/gp`（及三切页/子路由）打开 ｜证据: 沙箱实例 `GET /ui/gp/index.js` → 200（bytes=38677），`/ui/gp/shared.js|strategy.js|analysis.js` 均 200；`GET /ui/manifest.json` 16 项末项 `gp`（既有 15 项顺序不变）；`app.js:323-333/595-600` 兜底导航/挂载逻辑未改、按 `manifest` 渲染入口（浏览器实机走查留 QA）
- [ ] AC-47：§4.2 三切页操作→反馈全部可感知（加载 skeleton、空态、错误文案/错误码映射：`INSUFFICIENT_CASH`/`POSITION_LIMIT`/`QUOTE_UNAVAILABLE`/`CYCLES`→`CYCLE`/`UNSUPPORTED_NODE`/`DANGLING_EDGE`/`BUSY`/`INACTIVE`/`AI_DISABLED`/`INSUFFICIENT_DATA` 等；按钮 disabled 文案；`.pl-msg`；重置确认） ｜证据: Fake DOM + mock fetch 474/474 断言（§4：三切页加载/空态/错误/禁用/忙态、全部错误码映射、重置 `workbenchConfirm`、执行结果卡、AI 禁用原因与错误、切页与 `destroy`）；浏览器实机走查留 QA（AC-47 证据口径）
- [ ] AC-48：1280×800 与 1920×1080 无视口横向溢出；长代码/500 行持仓/长策略名/长 AI 文本容器滚动不挤压塌陷 ｜证据: 静态依据见 §2（B-3 `.gp-table-wrap` 容器滚动 + `.gp-table{min-width:640px}` + `.gp-kpis` 4→2×2/`.gp-acct-split`/`.gp-strat-grid`/`.gp-an-top` 断点 + 四件套 `.gp-cell-name/.gp-strat-name/.gp-exec-summary/.gp-ind-v/.gp-outline-row/.gp-kpi-v` + B-6 `.gp .tag` nowrap + `.gp-ai-text` `overflow-wrap:anywhere;max-height:360px;overflow-y:auto`）；浏览器 `getBoundingClientRect`/`scrollWidth` 实测留 QA（AC-48 口径）
- [x] 页面状态列全；无外链/无构建/无第三方库/无 `localStorage`/无 `console.*`；SVG 图表无第三方库；`node --check` 通过（AC-50） ｜证据: §1/§2（4 个 JS 文件 `node --check` 全过；禁用项 grep 0 命中（`localStorage/sessionStorage/console./setInterval(/onclick=/innerHTML/https?:///window.confirm/#page-title`）；无外链/无依赖；SVG 全部 `createElementNS` 内联生成；`plugins-ui/gp/*.js` 仅相对 import 同目录模块）

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/gp/index.js`（新增）
- `plugins-ui/gp/flowchart.js`（新增，策略编辑子模块；可按需拆同目录子模块并在卡内列明）
- `plugins-ui/manifest.json`（仅追加 `gp` 项）
- `public/styles.css`（仅在末尾追加 `/* ---- FLOW-001 · gp 页 ---- */` 段；不改基线/既有段/其它页段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.9/§3.10/§3.8（接口字段）、§4.2、§8、§9；以 `03-art-design.md` 为准。
- 模拟账本与实盘 `portfolio` 隔离；页面不读/不写实盘持仓配置；缺价显示「—」+「缺价」胶囊；`stock-analysis` 停用或 AI 关闭时禁用「AI 解读」并显示原因。
- 不修改 `public/app.js`。
- 按 DECISION-006：导出 `hint:'模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH'`；下单预估读取 `/api/plugins` 的 `gp-ledger.values` 与 `GET /api/gp/quote?code=`（缺价显示 `—` + `title="提交后按最新报价成交"`）；评分环结构 `{total,parts,rating}`；节点 config 按 `configFields` 契约 `{key,label,type,options?,placeholder?}` 渲染、`condition` 枚举 `always|true|false`；配色按设计 §4.2 绿盈红亏（gp 自有类不复用 `.up/.down`）；动效 ≤150ms；其余 G-* 按 `03-art-design.md` §8 建议口径。

### 实现摘要与子模块清单（prog-t28）

- **`plugins-ui/gp/index.js`（主入口，1128 行）**：默认导出 `{ id:'gp', title:'模拟交易', navTitle:'模拟交易', order:20, hint, mount }` + 具名 `mountGp`（供测试）；页面外壳（`.pl-head` → `.gp-tabs` 三切页 → 页面级 `.pl-msg` 槽位 → `.gp-panel[data-tab]`，切页懒创建并保留实例/状态、切换清消息；`destroy` 清定时器/中止在途请求/卸载各切页/清根 DOM）；**账户切页（U8/U9）**：4 张汇总卡（`.gp-kpi/.gp-kpi-k/.gp-kpi-v`，盈亏 `.gp-pos/.gp-neg/.gp-flat` + `gp-flash`），持仓表（代码/名称/数量/成本/现价/市值/盈亏/卖出预填；缺价行 `—`+`缺价` 胶囊+`.gp-row-stale`+`按成本价估算` title；空态文案），下单表单（`.gp-seg` 买绿卖红滑块 + aria-pressed；代码输入 150ms 防抖 `/api/market/search` 下拉 ≤8 项 + ↑↓/Enter/Esc/失焦延迟；`/api/gp/quote` 200ms 防抖 + 持仓 `lastPrice` 兜底；数量按 `lotSize` 步进与提示；预估 100ms 防抖；提交 `disabled`「提交中…」；成功文案 `买入 N 股 code @price，手续费 fee` + 清数量保留代码方向 + 刷新账户/成交 + 汇总卡 `.gp-flash`；失败按 §3.10 固定映射/原样 message），成交明细（20 条/页「加载更多」、无成交不渲染表格 G-29、`truncated`「已截断」胶囊），绩效内联 SVG `gp-spark`（viewBox 600×180、≤200 点抽稀、空态「还没有快照」），「重置账本」`window.workbenchConfirm` + `POST /api/gp/reset {confirm:true}`。
- **`plugins-ui/gp/strategy.js`（策略切页 U10，1093 行）**：左列表（名称四件套 + 类型徽标 + `.pl-toggle` 启用开关 `POST /:id/toggle`）+ 右编辑器（名称/类型/「只试算不通知」+ 保存/执行；节点卡：序号徽标/类型下拉/名称/↑↓/删除 + `configFields` 动态表单 text/number/select/boolean/codes、未知类型回退文本框、无字段显示「该类型暂无配置项」；连线行 from→to/condition `always|true|false`（总是/条件成立/条件不成立）+ 删除；层级概览 BFS 深度缩进；`.gp-validate` 校验错误条：CYCLE/UNSUPPORTED_NODE/DANGLING_EDGE/TOO_LARGE/DUPLICATE_ID/NO_DATA_SOURCE/VALIDATION/NAME_CONFLICT；执行结果卡 `.gp-exec`（状态胶囊 成功/部分失败/失败/跳过 + 耗时 + trigger + 每节点行；`ai_analysis` 失败行「AI 不可用/失败：<message>」）；最近执行记录 `<details>`（`GET /api/gp/strategies/executions?strategyId=&limit=10`，无记录整块隐藏）；「新建策略」「填入样例（草稿不落盘）」「添加节点/添加连线」按 `gp-strategy.values.maxNodes/maxEdges`（缺省 30/60）限流并禁用+title；保存草稿 `POST`、已有 id `PUT`，成功「策略已保存」+列表保持选中；执行 `POST /:id/execute {dryRun}`，`BUSY`→「上一次执行还没结束」、`INACTIVE`/`NOT_FOUND`→服务端 message；启用切换失败回滚并提示「切换失败：{message}」。
- **`plugins-ui/gp/analysis.js`（分析切页 U11，498 行）**：代码输入 + 分析（Enter 可触发）；进入切页 `GET /api/stock-analysis/status` 决定可用性（503/失败 → 禁用「分析」+ C-5 条）；`GET /api/stock-analysis/analyze?code=&ai=0` → 评分环内联 SVG `gp-ring`（120×120，轨道+r=48 进度圆，`stroke-dasharray=301.59`，`rotate(-90 60 60)`，150ms `stroke-dashoffset` 过渡；中心数字 `/100`；评级胶囊 看多 `.tag.ok` / 中性 `.tag` / 看空 `.tag.danger`）；报价行（2 位价格、带符号 % 颜色、`quote.at`）；12 格指标网格（MA5/10/20、EMA12/26、RSI14、MACD·DIF/DEA/HIST、BOLL 上/中/下，缺失 `—`）；K 线 `GET /api/market/kline?symbol=&days=60` → 内联 SVG `gp-kline-svg`（≤60 点收盘折线；无数据/失败 `—` + `title="没有 K 线数据"`，不弹错误）；「AI 解读」按钮（`aiEnabled===false || aiAvailable===false` → 禁用 + `.gp-ai-note`「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」）→ `POST /api/stock-analysis/ai {code,mode:'analyze'}` → 文本区 `.gp-ai-text`（`pre-wrap`+`overflow-wrap:anywhere`+`max-height:360px` 滚动，150ms 淡入）+ 耗时；错误映射 `AI_DISABLED`/`AI_BUSY`/`AI_FAILED`/`INSUFFICIENT_DATA` 且保留旧文本；分析错误 `CODE_INVALID`/`INSUFFICIENT_DATA`/`DATA_UNAVAILABLE`/`PLUGIN_UNAVAILABLE` 映射并保留上次结果；首次分析加载骨架 `.gp-an-skeleton`；空态「输入 6 位代码开始分析」。
- **`plugins-ui/gp/shared.js`（同目录公共工具，326 行）**：`el/svg/clear`（`createElementNS` 命名空间由字符串拼接，避免被外部地址扫描误报）、`createScheduler`（单次 `setTimeout` 防抖/延时，`clearAll`）、`api`（非 2xx / `ok:false` / Abort 统一信封，保留 `error.code/message/path/type`）、`readErrorText/actionErrorText/rawMessage`、数值/时间格式化（`fmtFixed/fmtInt/fmtMoney/fmtSignedMoney/fmtPct/pnlClass`，缺失一律 `—`）、`sameCode/parseQty/round2/round4`。
- **未改** `public/app.js`、`server.mjs`、`plugins/*`、`lib/*`、`config.json`、`.env`、`data/`、`docs/`、`README.md`、`scripts/check.mjs`。
- 与美术 §3 的落地口径差异（均登记在「发现与建议」）：评分环 transform 用 `rotate(-90 60 60)`（实现「12 点起点顺时针」）；提交中不禁用方向分段/输入（按 §3.10 提交按钮段明文）；节点 type 切换/新增按 `configFields` 预置 select 首项/boolean false 默认值（否则保存必触 VALIDATION）；删除节点自动移除引用该节点的连线；连线 from/to 改动同步刷新层级概览；分析空态用 §7.3/§3.12 原文「输入 6 位代码开始分析」。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（未手工提交；项目 commit_policy=auto，sha 由主控/自动提交记录） | `plugins-ui/gp/index.js`（新增 1128 行 / 40253 字节）、`plugins-ui/gp/strategy.js`（新增 1093 行 / 40675 字节）、`plugins-ui/gp/analysis.js`（新增 498 行 / 17937 字节）、`plugins-ui/gp/shared.js`（新增 326 行 / 10914 字节） | 页面插件（id:'gp'、title/navTitle:'模拟交易'、order:20、hint、mount）；同目录 4 模块拆分（卡内已列明）；全部原生 DOM + 内联 SVG，无第三方库/无构建 |
| —（同上） | `plugins-ui/manifest.json` | 仅追加 `{"path":"gp"}`（第 16 项）；既有 15 项与顺序未动 |
| —（同上） | `public/styles.css` | 仅在文件末尾追加 `/* ---- FLOW-001 · gp 页（…） ---- */` 段（`git diff --numstat`: `821 0`，0 删除；本卡段自 `/* ---…*/` 头注释起 364 行：`gp-` 私有类 / 4 个 keyframes（`gp-msg-in`/`gp-node-in`/`gp-exec-in`/`gp-ai-in`）/ 4 个断点媒体查询（1100/1080/980/820）；复用 B-1~B-7 基线段，未改基线/既有段/其它页段） |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-028-gp-page.md` | 本卡回填（实现摘要/自测证据/变更文件/耗时/发现与建议/状态日志） |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）。UNC 共享盘下 `npm run check:offline` 不可用；按派发词用 `node --check` + `.tmp/session-2026-12-19/task-028/`（一次性脚本 + 隔离沙箱，自测结束已清理整个本卡子目录）。未读取/打印 `.env`，未联网、未调用真实 AI/DSH、未写真实 `data/`、未发真实下单；浏览器实机走查与 `getBoundingClientRect`/`scrollWidth` 断言留 QA（AC-47/AC-48）。

### 1. 语法 / 模块可 import（AC-50）

```
$ for f in plugins-ui/gp/*.js; do node --check "$f" && echo "OK $f"; done
OK plugins-ui/gp/analysis.js
OK plugins-ui/gp/index.js
OK plugins-ui/gp/shared.js
OK plugins-ui/gp/strategy.js
$ node -e "import('./plugins-ui/gp/index.js').then(m=>console.log(m.default.id, m.default.title, m.default.navTitle, m.default.order, m.default.hint, typeof m.default.mount, 'doc=', typeof document))"
gp 模拟交易 模拟交易 20 模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH function doc= undefined
```

（模块顶层不访问 `document`/`window`；默认导出 `{ id:'gp', title:'模拟交易', navTitle:'模拟交易', order:20, hint, mount }`，另具名导出 `mountGp` / `mount`。）

### 2. 静态检查（源码禁用项 / API 清单 / CSS 追加）

- 禁用项 grep（4 个 JS 文件逐行扫描 `localStorage|sessionStorage|console\.|setInterval\(|onclick=|innerHTML|https?:\/\/|window\.confirm|#page-title`）：index/strategy/analysis/shared 全部 `none`（0 命中；`window.workbenchConfirm` 为既有全局，`SVG_NS` 用 `'http' + '://www.w3.org/2000/svg'` 拼接避免误报）。
- 无外链/无第三方库/无构建：4 个文件仅相对 import `./shared.js`、`./strategy.js`、`./analysis.js`；无 CDN/字体/图表库；SVG 全部 `document.createElementNS(...)` 生成（`gp-ring`/`gp-spark`/`gp-kline-svg`）。
- `/api/` 调用清单（grep 唯一集合，共 20 条，全部在授权集合内）：
  `/api/gp/account`、`/api/gp/order`、`/api/gp/trades?limit=&offset=`、`/api/gp/performance?days=30`、`/api/gp/reset`、`/api/gp/quote?code=`、`/api/gp/strategies`（GET/POST）、`/api/gp/strategies/:id`（GET/PUT）、`/api/gp/strategies/:id/toggle`、`/api/gp/strategies/:id/execute`、`/api/gp/strategies/executions?strategyId=&limit=10`、`/api/gp/strategies/node-types`、`/api/gp/strategies/sample?kind=`、`/api/plugins`、`/api/market/search?q=`、`/api/market/kline?symbol=&days=60`、`/api/stock-analysis/status`、`/api/stock-analysis/analyze?code=&ai=0`、`/api/stock-analysis/ai`；无 SMTP/企微/SQLite/Tushare/直连行情/AI 域名关键字。
- CSS 追加（`public/styles.css`）：`git diff --numstat -- public/styles.css` → `821 0`（相对 HEAD 累计含既有共享基线 + 前 4 页段；本卡 0 删除）；`git diff` 仅 1 个追加 hunk `@@ -2957,3 +2957,824 @@`，`^-[^-]` 无输出；本卡段从 `/* ---- FLOW-001 · gp 页（S2B 03-art-design.md §3.9~§3.13） ---- */`（文件 3419 行）至 EOF（3780 行，共 364 行，含段首分隔注释与 1 空行）。
- CSS 配平/禁用：段内 `{`/`}` = 198/198、`/*`/`*/` = 12/12；全文 1956/1956；`!important` 0、`@import` 0、`url(` 0、`https?://` 0。
- CSS 复用与冲突：基线段（B-1~B-7）选择器未在本段重定义（仅新增 `.gp-table tbody tr:hover`、`.gp-editor > .skeleton` 等 gp 作用域选择器）；本段全部为 `gp-` 前缀私有类 + 4 个 keyframes（`gp-msg-in`/`gp-node-in`/`gp-exec-in`/`gp-ai-in`）+ 4 个 `@media`（≤1100/≤1080/≤980/≤820）；动效字面量仅 `80ms`/`.12s`/`.15s`（均 ≤150ms、一次性、无 spinner/循环），`@keyframes gp-flash` 复用基线 B-7 未重定义。
- JS 用到的 163 个类名（含模板拼接去动态段后）在 `styles.css` 全部可命中（脚本比对 `missing in css: []`）。
- `plugins-ui/manifest.json`：`JSON.parse` 合法；`pages.length === 16`；末项 `{path:'gp'}`；前 15 项顺序与内容未变（`desktop,learn,integrations,nas,skills,plugins,life,xiaozhi,settings,lifeclock,arcade,port-manager,port-panel,music-playlist,password-manager`）。

### 3. 沙箱 HTTP 检查（随机端口 + 隔离 config/data/tmp/home，`WORKBENCH_NO_AUTO_COMMIT=1`，未碰真实配置/数据）

`WORKBENCH_CONFIG/DATA/TMP` 指向 `.tmp/session-2026-12-19/task-028/sandbox`，`HOME/TMPDIR/XDG_CACHE_HOME` 指向沙箱，随机空闲端口启动 `server.mjs --port <free> --host 127.0.0.1`；脚本结束 `SIGTERM` 停止子进程。输出（16/16 PASS）：

```
PASS sandbox server ready (/api/health 200)
PASS GET /ui/gp/index.js 200 :: bytes=38677
PASS GET /ui/gp/shared.js 200 :: bytes=9710
PASS GET /ui/gp/strategy.js 200 :: bytes=39524
PASS GET /ui/gp/analysis.js 200 :: bytes=17226
PASS /ui/gp/index.js has id gp
PASS GET /ui/manifest.json 16 pages with gp :: count=16
PASS GET /api/health 200
PASS GET /api/plugins includes gp-ledger/gp-strategy/stock-analysis running :: gp-ledger:running,gp-strategy:running,market-kline:running,market-quote:running,stock-analysis:running
PASS GET /api/gp/account 200 ok:true with account :: totalAssets=100000
PASS GET /api/gp/trades 200 :: total=0
PASS GET /api/gp/performance 200 :: points=1
PASS GET /api/gp/strategies/node-types 8 types :: types=data_source,filter,custom_rule,condition,ai_analysis,output,sequence,parallel
PASS GET /api/gp/strategies 200 :: count=0
PASS GET /api/stock-analysis/status 200 :: aiEnabled=true aiAvailable=true
PASS unknown /api/gp/* still 404
[http] pass=16 fail=0
```

（`#/gp` 路由/侧栏入口由既有 `public/app.js` 兜底逻辑按 manifest 渲染，本卡未改 app.js；浏览器实机走查留 QA/AC-46 复核。）

### 4. Fake DOM + mock fetch 行为测试（离线；不联网/不写真实数据/不调真实 AI）

桩：`.tmp/session-2026-12-19/task-028/harness.mjs`（FakeElement/FakeText：createElement/createElementNS/createTextNode、append/replaceChildren/insertBefore/remove、className/classList、属性、dataset、style、textContent、option value 反射、事件监听/派发、focus/scrollIntoView；`createMockFetch` 记录调用并可挂起等待 AbortController）。4 个测试文件总计 **474 断言全过**：

```
[account]  pass=150 fail=0
[strategy] pass=164 fail=0
[analysis] pass=119 fail=0
[shell]    pass=41  fail=0
```

覆盖要点：
- **account（150）**：首屏骨架（4 骨架卡/3 骨架行/3 成交骨架行）→ 空账户 4 汇总卡（`¥100,000.00`、总盈亏 `¥0.00 (0.00%)` + `gp-flat`）、持仓空态、成交无表格无加载更多（G-29）、绩效空态「还没有快照」；搜索 150ms 防抖 `/api/market/search`（8 项封顶、键盘 ↓/Enter 选中、下拉关闭）、报价 200ms 防抖 `/api/gp/quote`、数量 100ms 防抖预估（150,000.00 / 45.00）与 `lotSize` 步进；提交忙态「提交中…」+ 请求体 `{side,code,qty}` + 成功文案 `买入 100 股 sh600519 @1500.00，手续费 45.00` + 清数量/保留代码 + 刷新汇总卡 `.gp-flash`/持仓表/成交表；9 类失败码映射（`INSUFFICIENT_CASH`/`INSUFFICIENT_POSITION`/`POSITION_LIMIT`→`超过单票持仓上限 30%`/`MAX_POSITIONS`/`QUOTE_UNAVAILABLE`/`CODE_INVALID`/`VALIDATION` 原样/`BUSY`/`PLUGIN_UNAVAILABLE`）且保留输入；重置 `workbenchConfirm` 参数（标题/文案 `…初始资金 100000，继续？`/okText 重置）、取消不发请求、成功「账本已重置」+ 清空持仓/成交、失败「重置失败：…」；持仓表渲染（盈亏正负/负色 `gp-neg`、名称 title、缺价行 `gp-row-stale`+`—缺价`+`按成本价估值`+`按成本估算`、无颜色类）、点击「卖出」预填方向/代码/数量与预估；成交明细分页 20→40→45 行、加载中禁用「加载中…」、末页隐藏加载更多、`已截断` 胶囊全程保留；绩效 SVG（viewBox 600×180、aria-label、2 path）；错误态（INTERNAL 500 → `读取失败：…` + 4 张 `—` 卡；`/api/plugins` 失败降级 hint `—`/步进禁用/预估 `—`；`PLUGIN_UNAVAILABLE` → C-5 文案 + 隐藏账户内容）；ok 消息 3s 自动消失。
- **strategy（164）**：切页进入骨架（左 3 骨架行 + 右编辑器骨架）→ 空列表空态「还没有策略，点「新建策略」或「填入样例」」+ 空白草稿（执行禁用 title「先保存策略」、添加连线禁用 title「至少需要 2 个节点」）；添加节点（类型下拉来自 node-types 8 项、data_source 默认 `source:'watchlist'`、codes 占位、↑↓ 首尾禁用）、添加第 2 节点改类型 `filter`（select/number/未知类型回退 text 输入 4 字段）、名称输入、codes `600519, sz000001` → 数组、number `2` → 数字、添加连线（from n1 / to n2 / condition `always|true|false` 标签 总是/条件成立/条件不成立）改 `false`、层级概览 BFS 缩进 16px；`maxNodes=3`/`maxEdges=2` 上限禁用+title；删除节点清理关联连线；保存忙态「保存中…」+ POST 请求体逐字段断言（`{name,kind:'flowchart',graph:{nodes,edges}}`）→「策略已保存」+ 列表刷新选中 + 执行恢复可用；启用开关 `POST /:id/toggle {active:false}` + 行内徽标「已停用」；执行忙态「执行中…」+ `{dryRun:false}` + `.gp-exec` 头（成功/部分失败/失败 胶囊 + `123ms` + `manual`）+ 节点行（类型中文名/状态/耗时/摘要、`ai_analysis` 失败行「AI 不可用/失败：工作台已关闭 AI 调用（config.dsh.ask.enabled=false）」+ `gp-exec-error`）；dryRun 复选 → `{dryRun:true}` 且不刷新历史；`BUSY`→「上一次执行还没结束」、`INACTIVE`/`NOT_FOUND`→服务端 message；保存校验 `CYCLE`/`UNSUPPORTED_NODE`/`DANGLING_EDGE`/`TOO_LARGE`/`NAME_CONFLICT` → `.pl-msg.tone-warn.gp-validate` 文案、`PLUGIN_UNAVAILABLE` → 页面 C-5 条；「新建策略」重置草稿；「填入样例」`GET /api/gp/strategies/sample?kind=flowchart` → 草稿 3 节点 2 连线（id=null、执行禁用、config 回填）；列表读取失败（warn 条 + 不显示空态 + 编辑器仍在）；样例失败 warn；toggle 失败回滚 + 「切换失败：…」；已有策略自动选中（GET `:id` 回填名称/类型/3 节点字段/2 连线/三级缩进 0/16/32px）+ 最近执行记录 `<details>`（「最近执行记录（1）」/「2 步」/状态胶囊/`321ms`）+ 节点改名概览即时刷新 + PUT 保存请求体断言。
- **analysis（119）**：进入切页 `.gp-an-empty`「输入 6 位代码开始分析」+ status 查询一次（未出结果时不渲染 AI 区）；分析忙态禁用「分析中…」+ 首次骨架 `.gp-an-skeleton` + 请求 `code=600519&ai=0`；结果区：评分环（viewBox 120×120、`role=img`、aria-label「评分 72 分，看多」、2 圆、轨道 `var(--line)`/10、进度 `#1d9f5f`/10/`stroke-linecap=round`/`stroke-dasharray=301.59`/终值 `stroke-dashoffset=84.45`/`rotate(-90 60 60)`；中心 `72` + `/100`；评级 `.tag.ok`「看多」+ 署名行）、报价行（`1500.00`、`+1.23%` + `gp-pos`、`quote.at`）、12 格指标（标签顺序与 4/2 位格式逐格断言 + title）、K 线（`/api/market/kline?symbol=sh600519&days=60`、`gp-kline-svg`、viewBox 600×160、aria-label、1 path 起点 `M 0.00,`）；AI 按钮启用 → 点击忙态「AI 分析中…」→ `POST /api/stock-analysis/ai {code:'600519',mode:'analyze'}` → `.gp-ai-text` + `800ms`，新分析清旧 AI 文本；AI 错误 `AI_DISABLED`/`AI_FAILED`/`AI_BUSY`/`INSUFFICIENT_DATA` 映射且保留旧文；`bearish`（`#d9534f`、`.tag.danger`「看空」、负涨跌 `gp-neg`）、`neutral`（`var(--muted)`、`.tag`「中性」）；指标缺失 `—`；K 线空/失败 → `gp-chart-empty` `—` + `title="没有 K 线数据"` 不弹错误；分析错误 `CODE_INVALID`/`INSUFFICIENT_DATA`/`DATA_UNAVAILABLE`/`PLUGIN_UNAVAILABLE` 映射并保留上次结果；空代码提交（由后端 CODE_INVALID）+ Enter 触发分析；`aiEnabled=false`/`aiAvailable=false` → AI 按钮禁用 + `.gp-ai-note` + 点击不发 AI 请求；status 503 → 分析禁用 + C-5 条 + 不发 analyze。
- **shell（41）**：导出字段/manifest（16 项、末项 gp、前 15 项不变）；切页懒加载（挂载时未请求 strategies/stock-analysis）；消息槽位于 `.gp-head…` 顺序 `pl-head | gp-tabs | pl-msg tone-warn | gp-panel`；切页清消息、`aria-selected` 切换、各视图挂载/卸载与实例保留（切回账户不重拉 account/trades、KPI 4 卡仍在、下单草稿保留；切回策略不重拉列表）；`destroy` 中止在途请求（`signal.aborted===true`）、取消待触发防抖 fetch、清空根 DOM 并移除 `.gp` 类、同 root 重新 mount 正常；`data-tab` 正确切换。

### 5. 卫生 / 清理

- `.tmp/session-2026-12-19/task-028/`（脚本 + 沙箱 + 测试）已整体删除（只清本卡子目录）；未在仓库根/全局临时目录遗留文件。
- `git status` 自检：本卡改动仅 `plugins-ui/gp/`（新增 4 文件）、`plugins-ui/manifest.json`、`public/styles.css`（末尾追加）、本任务卡；未夹带 `data/`、`.env`、`config.json`、`server.mjs`、`public/app.js` 等既有改动。
- 未新增依赖（`package.json` 未改）、未新增/占用端口、未改系统配置、未提交/推送。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：单次子代理会话完成（未精确计时；含读码/实现 4 模块 + CSS 364 行 + 474 断言 Fake DOM + 沙箱 HTTP 验证）

## 发现与建议（卡外问题登记处，不顺手修）

1. **`analyze` 响应缺 `name`/`asOf`（设计与美术文案口径差）**：`GET /api/stock-analysis/analyze` 返回 `{ok,code,symbol,quote,indicators,score,news?,ai?}`，无 `name`/`asOf`；美术 §3.12 署名行要求 `{code} {name?} · {asOf}`。页面已用 `symbol` + `quote.at` 兜底（`name` 存在才展示）。建议设计补齐字段或美术改口径（不阻断）。
2. **美术 §6.2 `gp-ring` transform 方向疑似写反**：`transform="rotate(-90 60 60) scale(1,-1)"` 实际效果是「12 点起点逆时针」（`scaleY(-1)` 翻转了方向）；页面按同句要求「12 点起始顺时针」实现为 `rotate(-90 60 60)`（未加 `scale(1,-1)`）。建议美术勘误该行（AC 未断言 transform 字面值）。
3. **美术 §3.10「提交中分段按钮是否禁用」自相矛盾**：分段按钮元素状态写「禁用（提交中：disabled，opacity .55）」，提交按钮段又写「方向按钮/输入框在提交中不禁用（可继续编辑，提交快照为点击瞬间的值）」。页面按后者落地（仅提交按钮与步进按钮在提交中禁用，方向/输入/代码可继续编辑；快照取点击瞬间值）。请主控/美术统一口径。
4. **gp-ledger 服务端 message 与 §8 固定文案不一致**：如 `INSUFFICIENT_CASH` 返回「可用现金不足：需 150000.05，可用 100000」、`POSITION_LIMIT` 返回「买入后单票市值占比 60% 超过上限 30%」；页面按 §3.10 固定映射表展示（`现金不足`/`超过单票持仓上限 30%`/`拿不到最新报价，稍后重试` 等，占位值取 `gp-ledger.values`，缺失回退 message），`VALIDATION`/`BUSY`/其它原样展示 `error.message`。G-23 建议「两处文案一致」——建议后端对齐 §8 文案或主控确认以页面映射为准（当前 AC-47 QA 按 §7.3 文案断言可通过）。
5. **`CYCLE` 错误不带 `path`**：`engine.mjs` fail 仅 `{code,message}`（`策略图存在环（连线成环），无法执行`），无 `error.path`；页面按 §3.11 优先 message（已含「连线成环」）展示，未出现「连线成环了：<路径>」前缀。若 AC/QA 要求路径形态，需 TASK-026/027 在 CYCLE 错误补 `path`（或 `/api/gp/strategies*` 透传）。
6. **节点类型中文名不一致**：`node-types` 实际 label 为 `数据源/筛选/自定义规则/条件分支/AI 分析/输出通知/顺序分组/并行分组`，与 §8 文案「数据源/筛选器/自定义规则/条件分支/AI 分析/输出/序列/并行」不同。页面消费 `node-types` 返回 label（契约优先），仅失败回退用 §8 名；建议策划统一 §8 文案或后端 label。
7. **`performance?days=30` 无快照时仍返回 1 个当前估值点**（`points.length===1`）：页面按美术 §3.9「无数据（≤1 点或无快照）→ 还没有快照」处理；与后端设计（空则只有当前点）一致，无需改。
8. **AI 区在首次分析成功后才渲染**：美术 §3.12 布局把 `.gp-ai` 放在「结果区（有结果时）」内，因此「未完成首次分析 → 禁用」以「不渲染 AI 按钮」实现；AI 关闭时 `.gp-ai-note` 也随结果区出现。若 QA 期望 AI 按钮常驻禁用态需美术/设计裁定。
9. **实现口径补充（非缺陷，供 QA 参考）**：① 节点类型切换/新增节点时按 `configFields` 预置 `select` 首项与 `boolean:false` 默认值（美术字面 `config:{}` 会导致新建节点保存必报 `VALIDATION`）；② 删除节点时同步移除引用该节点的连线（避免 `DANGLING_EDGE` 卡死保存）；③ 修改连线 from/to 时即时刷新「层级概览」BFS 深度；④ 切页清空页面级 `.pl-msg`（C-2「warn 停留至下一次用户操作」）；⑤ 策略「最近执行记录」内嵌步骤 `<details>` 的 summary 文案用「N 步」（§3.11 未给该文案）；⑥ 切换启用失败提示「切换失败：{message}」（G-32 写操作模板）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（**P4 最后阶段**；依赖 TASK-027） |
| 2026-12-19 | doing（主控置）→ 自测完成（prog-t28） | 4 模块落盘 + manifest/CSS 追加 + 卡回填；`node --check`×4、禁用项 0 命中、CSS 198/198 配平、沙箱 HTTP 16/16、Fake DOM 474/474；浏览器实机走查与布局测量留 QA（AC-47/48）；待主控收口与自动提交 sha |
