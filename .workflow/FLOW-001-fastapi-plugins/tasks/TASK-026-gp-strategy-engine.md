---
id: TASK-026
flow: FLOW-001-fastapi-plugins
name: '[P4 最后阶段] gp-strategy 引擎纯函数（engine.mjs）'
depends: [TASK-025]
parallel_group: G18
phase: P4 最后阶段
status: done
owner: prog-t26
created: 2026-12-19
updated: 2026-12-19
---

# TASK-026：**[P4 最后阶段]** `gp-strategy` 引擎纯函数（`engine.mjs`）

> **阶段约束（用户指示 / AC-39）**：P4 最后阶段；依赖 TASK-025（链式依赖 TASK-023=P3 完成）。规则/流程图统一为策略图，全部确定性语义，**不得照搬原 gp 的随机抽样/模拟股票**。

## 目标（做什么、做到什么程度）

按设计 §3.10 实现纯函数 `plugins/gp-strategy/engine.mjs`：`validateGraph(graph, limits)`（`maxNodes/maxEdges`→`TOO_LARGE`；未知节点→`UNSUPPORTED_NODE`；重复 id→`DUPLICATE_ID`；悬空边→`DANGLING_EDGE`；成环→`CYCLE`；缺数据源→`NO_DATA_SOURCE`；字段非法→`VALIDATION`；`ai_analysis > 1`→`VALIDATION`）；`executeGraph(graph, input, deps)` 确定性执行：拓扑序 + `order` 升序、8 类节点语义（`data_source` watchlist/codes、`filter`、`custom_rule`、`condition` 真/假分支、`ai_analysis` 经注入的 DSH/回调、`output` 经注入 notify 回调、`sequence`、`parallel`）、单飞由外层负责、`execTimeoutMs` 超时后已执行保留 `status:'partial'`、`dryRun` 不调 notify、各节点 `status/ms/summary/error.code` 输出约定，所有外部依赖（报价/通知/AI/配置）通过参数注入便于离线单测。

## 验收标准（逐条自测并留证据）

- [ ] AC-43：固定图断言：`data_source→filter→output` 合法；未知类型 `UNSUPPORTED_NODE`；成环 `CYCLE`；重复 id/悬空边/无数据源/超限/非法字段/`ai_analysis>1` 分别返回对应 400 错误码且不执行 ｜证据: node 单测输出
- [ ] AC-44 纯函数部分：各节点类型确定性行为（过滤条件、真/假分支、summary；无随机数）；`dryRun` 不调 notify；`ai_analysis` 关闭/失败映射 `AI_DISABLED`/`AI_FAILED`；`output` 缺 notify 映射 `NOTIFY_UNAVAILABLE` 不中断其他分支；超时语义返回 `partial` 且已执行步骤保留 ｜证据: 单测输出
- [ ] 源码无 `console.*`/`setInterval`/监听端口/第三方 import/网络/文件 IO/随机数（`Math.random` 禁用于业务语义）；`node --check` 通过（AC-5/AC-50） ｜证据: 检查输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/gp-strategy/engine.mjs`（新增）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.10 节点语义表/图规则/执行语义、§5 数值、DECISION-004（模拟占位不照搬）。
- 纯函数仅接收注入回调（`getQuotes`/`sendNotify`/`runAi`/`getWatchlist`），不直接 import 其它插件/不读 `.env`；IO 与路由由 TASK-027 负责。
- 契约（DECISION-006 / P-3 / G-18）：`condition` 枚举固定 `'always'|'true'|'false'`；节点 `config` 字段按 `{key,label,type,options?,placeholder?}`（`type ∈ text|number|select|boolean|codes`）校验；`codes` 可接受数组/逗号分隔字符串归一化为数组。

## 导出契约（API 契约，TASK-026 定稿，供 TASK-027/028 对接）

> 文件：`plugins/gp-strategy/engine.mjs`（纯函数、零依赖、无 IO/网络/定时器/console/随机数，不修改入参）。完整 JSDoc 在文件头。

### 常量与展示数据（TASK-027 的 `nodeTypes()` / `sample()` 直接使用）

- `EDGE_CONDITIONS = ['always','true','false']`（冻结；DECISION-006 固定枚举，边 `condition` 缺省 `'always'`）。
- `NODE_TYPES`：8 类节点冻结定义，每项 `{ type, label, configFields:[{key,label,type,options?,placeholder?}] }`，`type ∈ text|number|select|boolean|codes`，顺序 `data_source/filter/custom_rule/condition/ai_analysis/output/sequence/parallel`；`nodeTypes()` 返回其深拷贝（TASK-027 可直接 `nodeTypes: () => nodeTypes()`）。
- `SAMPLE_FLOWCHART`（3 节点 `data_source(watchlist)→filter(changePct≥2)→output`，kind `'flowchart'`）、`SAMPLE_RULE`（3 节点 `data_source(watchlist)→custom_rule(changePct≥3)→output`，kind `'rule'`），均为 `{name,kind,graph}` 冻结示例；`sampleGraph(kind='flowchart')` → 深拷贝；`kind==='rule'` → rule 示例，`'flowchart'`/空/缺省 → flowchart 示例，其它 → `null`（TASK-027 自行判 400 `VALIDATION`）。
- `DEFAULT_LIMITS = { maxNodes:30, maxEdges:60, maxCandidates:50 }`、`DEFAULT_EXEC_TIMEOUT_MS = 120000`、`MAX_PROMPT_CHARS = 4000`、`MAX_NOTIFY_BODY_CHARS = 1000`、`MAX_SUMMARY_CHARS = 500`、`MAX_ERROR_MESSAGE_CHARS = 300`、`TRUNCATED_SUFFIX = '…(已截断)'`。
- `normalizeCodes(value)` → `string[] | null`（数组/逗号或空白分隔字符串/有限数字 → 去重保序，单 token ≤32 字符，全角逗号/分号/空白均可分隔；类型非法 → `null`）。

### `validateGraph(graph, limits = {})`

- `limits`：`{maxNodes?, maxEdges?, maxCandidates?}`（缺省 30/60/50，非法回退缺省，钳到 `[1,100]/[1,200]/[1,200]`）。
- 成功：`{ ok:true, nodeMap: Map<id, {id,type,name,order,config}>, edges: [{id,from,to,condition}], order: [nodeId...] }`；`order` 为稳定拓扑序（Kahn 就绪集合每次取 `order` 升序、原数组下标升序的最小者）。
- 失败：`{ ok:false, error:{ code, message } }`（message 中文 ≤300）；校验顺序：图结构/空图 `VALIDATION` → 节点数/边数 `TOO_LARGE` → 节点对象/id/config 对象 `VALIDATION` → 节点 id 重复 `DUPLICATE_ID` → 未知节点类型 `UNSUPPORTED_NODE` → 边对象/id `VALIDATION` → 边 id 重复 `DUPLICATE_ID` → 悬空边 `DANGLING_EDGE` → 边 `condition` 枚举非法 `VALIDATION` → 成环 `CYCLE` → 无 `data_source` `NO_DATA_SOURCE` → `ai_analysis>1` `VALIDATION` → 节点 config 校验 `VALIDATION` / `data_source(codes)` 超 `maxCandidates` `TOO_LARGE`。
- config 规则：`data_source` `source ∈ watchlist|codes`（`codes` 归一化非空且 ≤ maxCandidates）；`filter` `field ∈ price|changePct` + 至少一个 min/max 有限数 + min ≤ max；`custom_rule`/`condition` `field` 非空（≤64）+ `op ∈ gt|gte|lt|lte` + `value` 有限数；`ai_analysis.prompt` 字符串缺省 `''`；`output` `channel` 只能 `notify`（缺省 notify）、`level` ∈ `info|warn`（缺省 info）、`title` 字符串缺省 `''`；`sequence`/`parallel` 忽略 config。`nodes:[]` 返回 `VALIDATION`（见发现与建议）。

### `executeGraph(graph, input = null, deps = {}, options = {})`

- 先内部 `validateGraph`（图非法 → `{ ok:false, error }` 不执行）；成功返回
  `{ ok:true, status:'ok'|'partial'|'failed', ms, steps:[{nodeId,type,status:'ok'|'failed'|'skipped',ms,summary,error?:{code,message},dryRun?:true}], output }`。
  `steps` 按拓扑 `order` 排列且长度 = 节点数；`summary` ≤500；`error.message` ≤300；超时时未执行节点记 `status:'skipped'`、summary `'执行超时，停止后续节点'`；`output` 为 topo 最末节点输出（failed/skipped 为 null）。
- `deps`（均可缺省，缺省/异常时对应节点 `failed`）：
  - `getWatchlist(): string[]`（缺省/异常/非数组 → `DATA_UNAVAILABLE`）
  - `getQuotes(codes: string[]): Array<{code|symbol,name?,price?,changePct?,prevClose?}>`（缺省/异常/非数组 → `DATA_UNAVAILABLE`；返回 `[]` 视为无价：条目保留、`price:null`、节点 ok）
  - `runAi(promptText): Promise<{ok, text?, error?:{code?,message?}}>`（缺省 → `AI_UNAVAILABLE`；`error.code==='AI_DISABLED'` → `AI_DISABLED`，其余失败/异常 → `AI_FAILED`）
  - `sendNotify({level,title,body}): Promise<{ok, error?}>`（缺省 → `NOTIFY_UNAVAILABLE`；返回非 ok/抛错 → `NOTIFY_FAILED`）
  - `now(): number`（可选时钟，ms；`options.now` 优先）
- `options`：`{maxNodes?, maxEdges?, maxCandidates?, limits?, execTimeoutMs?, now?, deadline?, dryRun?}`；顶层 `max*` 覆盖 `limits` 同名值；`execTimeoutMs` 缺省/非法/≤0 → 120000（引擎不钳 5000 下限，便于注入时钟单测；TASK-027 配置层按 §5 钳 `[5000,600000]`）；`deadline` 为时钟同单位绝对到期时间；超时判定 `now() >= deadline`（每次节点执行前检查）；超时 → 后续跳过、已执行保留、整体强制 `status:'partial'`。
- 节点输出/路由摘要：
  - `data_source` → `[{code,name:string|null,price:number|null,changePct:number|null,prevClose:number|null}]`（按 codes 顺序；watchlist 去重截断；codes/自选为空不调用 `getQuotes` 直接 `[]`；summary `候选 N 只（有价 M 只）`，截断补「（自选 X 只截断至 N）」）。
  - `filter` / `custom_rule` → 过滤后的新数组（缺价/非有限数不通过；`[min,max]` 闭区间）；summary `保留 X/Y 条`。
  - `condition` → `{ true:[通过项], false:[其余项] }`，按出边 `condition` 路由（`'true'` 通过项、`'false'` 其余项、`'always'` 全部输入；无对应出边该分支丢弃）；summary `条件成立 X 只，不成立 Y 只`。
  - `ai_analysis` → `{text, items:输入数组}`（失败也保留该结构，`text` 为返回文本或 `''`）；prompt = `config.prompt` + 候选前 10 条 `code name price changePct` + 「仅输出分析文字」指令，总长 ≤4000 含「…(已截断)」。
  - `output` → 透传输入；body 摘要（AI 文本优先 + 前 10 条 `code name price changePct`，去 `<`/`>`，≤1000 含「…(已截断)」）；无条目无文本 → 不通知、`summary:'无匹配，未通知'`、节点 ok；`dryRun:true` 不调 `sendNotify`、节点 ok 且 `dryRun:true`；title 取 `config.title || node.name || '策略通知'`（去尖括号 ≤120）。
  - `sequence` → 透传输入；`parallel` → 独占子图分支 `Promise.allSettled` 并行执行，输出 `{branches:[{nodeId,status,output,error?}]}`（按出边顺序；`status` 可为 `ok|failed|skipped|deferred`；共享汇合点/含外部前驱节点留给主拓扑循环）；summary `并行 N 支（成功 X / 失败 Y）`。
- 输入合并：无前驱取 `input`；多前驱取入边值（忽略 null/undefined）：0 个 → null、1 个 → 原值、全数组 → 拼接、全对象 → 浅合并、其它 → 数组；失败节点输出 null（`ai_analysis` 失败除外）不阻断下游（下游按空输入继续）。
- 整体 `status`：超时 → `'partial'`；否则无 failed 无 skipped → `'ok'`；有 failed 且无 ok → `'failed'`；其余（有 failed 有 ok 或有 skipped）→ `'partial'`。

### TASK-027 对接要点

- `create/update` 用 `validateGraph(graph, {maxNodes, maxEdges, maxCandidates})` 映射 400；`nodeTypes()` 用 `nodeTypes()`；`sample({kind})` 用 `sampleGraph(kind)`（`null` → 400 `VALIDATION`）。
- `execute(id,{dryRun})`：外层单飞 `BUSY`/未激活非 dryRun `INACTIVE` 由 TASK-027 负责；组装 `deps`：
  `getWatchlist` 取 `config.market` 的 `stocks/etfs/bonds` 的 `code`；`getQuotes` 调 `market-quote.quotes(codes)`；`runAi(prompt)` 内先判 `ctx.getConfig().dsh?.ask?.enabled === false` → 返回 `{ok:false,error:{code:'AI_DISABLED',message:'工作台已关闭 AI 调用（config.dsh.ask.enabled=false）'}}`，否则 `runHeadless(prompt, ctx.getConfig())` 并映射 `{ok:true,text}` / `{ok:false,error:{code:'AI_FAILED',message: hint||'AI 分析失败'}}`；`sendNotify` 仅在 `ctx.plugins.get('notify')` 可用时注入 `(payload) => notifyApi.send(payload)`（否则不注入 → 节点 `NOTIFY_UNAVAILABLE`）；`now: () => Date.now()`。
- `options` 传 `{maxNodes, maxEdges, maxCandidates, execTimeoutMs, dryRun, now}`；`dryRun` 不写 `executions`、`trigger:'dryRun'`；执行记录 `{id,strategyId,at,trigger,status,ms,steps}` 直接取自返回（去掉 `output`/`ok` 即可）。
- `runAi` 使用注意：AC-44 要求 AI 关闭时不增加 `/api/health.ai.stats` 计数——TASK-027 必须在调用 `runHeadless` 之前判 `dsh.ask.enabled === false`（引擎只按返回值映射）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未自行 commit，按派发词不自行提交；交主控/自动提交流程） | `plugins/gp-strategy/engine.mjs`（新增，1242 行） | 纯函数策略图引擎：`validateGraph` / `executeGraph` / `NODE_TYPES` / `nodeTypes()` / `EDGE_CONDITIONS` / `SAMPLE_FLOWCHART` / `SAMPLE_RULE` / `sampleGraph` / `normalizeCodes` + 常量；零 import、零 IO/网络/fs/定时器/console/随机数 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-026-gp-strategy-engine.md`（本卡回填） | 导出契约/自测证据/耗时/发现/状态日志；未改其它卡/设计/任务板/`server.mjs`/`lib/`/其它插件/`config.json`/`data/`/`.env` |

> 未改任务卡外任何其它文件；`.tmp/session-2026-12-19/task-026/` 临时单测已清理（只删自己的子目录）。

## 自测证据

- 环境：Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；按派发词 UNC 下不跑 `npm run check:offline`（独立沙箱构建/冒烟由 TASK-027/QA/TASK-030 负责）；单测临时文件 `.tmp/session-2026-12-19/task-026/test.mjs`（已清理）。
- 语法：`node --check plugins/gp-strategy/engine.mjs` → `NODE_CHECK_OK`。
- 禁用项 grep（`console\.|setInterval\(|setTimeout\(|listen\(|createServer|require\(|process\.|fetch\(|http|Math\.random|\bfs\b|from '|^import `）→ `NO_FORBIDDEN_HITS`；另单独 `grep -n "fs"` → `NO_FS_SUBSTRING`；全文零 import（无第三方/无其它插件/lib 依赖）。
- 导出清单（`grep -n "^export "`）：`EDGE_CONDITIONS`、`DEFAULT_LIMITS`、`DEFAULT_EXEC_TIMEOUT_MS`、`MAX_PROMPT_CHARS`、`MAX_NOTIFY_BODY_CHARS`、`MAX_SUMMARY_CHARS`、`MAX_ERROR_MESSAGE_CHARS`、`TRUNCATED_SUFFIX`、`normalizeCodes`、`NODE_TYPES`、`nodeTypes`、`SAMPLE_FLOWCHART`、`SAMPLE_RULE`、`sampleGraph`、`validateGraph`、`executeGraph`。
- 离线单测（`node .tmp/session-2026-12-19/task-026/test.mjs`）：**`TOTAL 36 passed, 0 failed`**。覆盖：
  - 契约常量：`EDGE_CONDITIONS` 固定枚举；`NODE_TYPES` 8 类 + 每类 `configFields` 项 `{key,label,type,options?,placeholder?}`、`type ∈ text|number|select|boolean|codes`、select 的 options 为 `[{value,label}]`；`NODE_TYPES` 冻结且 `nodeTypes()` 返回深拷贝（改 clone 不影响常量）；`DEFAULT_LIMITS`/`DEFAULT_EXEC_TIMEOUT_MS`；`normalizeCodes`（数组/逗号/全角逗号分号空白/去重/超 32 字符丢弃/非法类型 null/数组含嵌套忽略）。
  - 示例：`SAMPLE_FLOWCHART`（3 节点 2 边）与 `SAMPLE_RULE` 均通过 `validateGraph`；`sampleGraph()` 缺省→flowchart、`'rule'`→rule、未知→null；返回深拷贝不共享引用。
  - `validateGraph` 正常：3 节点 2 边合法图（返回 `{ok:true,nodeMap,edges,order}`、`order=['n1','n2','n3']`、缺省边 condition→`'always'`、output 缺省 `channel:'notify',level:'info'`）；深冻结入参不修改（前后 JSON 一致）；拓扑序稳定：`src(1)→A(9)→C(1), src→B(3), src→D(3)` 得 `['src','B','D','A','C']`（同层 order 升序 + 同 order 原下标升序），缺 order 按下标+1。
  - `validateGraph` 错误码（每项断言 `ok:false`、code、message 非空 ≤300、返回仅 `{ok,error}`）：`TOO_LARGE`（31 节点 / `maxNodes:2` / `maxEdges:1` / codes 3>maxCandidates 2 / `maxNodes:0` 钳 1）；`UNSUPPORTED_NODE`（未知类型、缺失类型）；`DUPLICATE_ID`（节点/边）；`DANGLING_EDGE`（to 不存在/from 不存在/缺端点）；`CYCLE`（A→B→A 含数据源、无数据源仍先报 CYCLE、自环）；`NO_DATA_SOURCE`（无数据源且 config 非法时仍先报 NO_DATA_SOURCE，按设计列表顺序）；`VALIDATION`（null/空图/非数组/节点缺 id/filter field 非法/无边界/min 非数/NaN/min>max、custom_rule op/value/field 非法、condition 缺 value、data_source source/codes 空或缺失、output channel/level/title 非法、ai_analysis prompt 非字符串、ai_analysis 2 个、边 condition 非法、config 非对象）；边界合法：`min=5,max=5`、仅 `max:0`、`codes:'sh600519，sz000001 sh600519'` 归一化为 `['sh600519','sz000001']`。
  - `executeGraph` 样例 dryRun（AC-44 纯函数面）：`data_source(watchlist)→filter(changePct≥2)→output`，桩 `getWatchlist` 返回 4+重复码、`getQuotes` 固定 items 含缺价项 → `status:'ok'`、`steps.length=3` 且顺序 `n1,n2,n3`、每步含 `nodeId/type/status/ms/summary`（summary 非空 ≤500）、`steps[0].summary='候选 4 只（有价 4 只）'`、`steps[1].summary='保留 2/4 条'`、`steps[2].dryRun=true` 且 summary 以 `dryRun 未通知：` 开头、`calls.notify.length=0`、`getQuotes` 仅 1 次且 codes 去重、`output` 为过滤结果 2 条（sh600519、sz300750）；入参 graph 深冻结且前后 JSON 一致。
  - `executeGraph` 真实通知：`sendNotify` 1 次 `{level:'info',title:'自选涨幅提醒',body}`，body ≤1000、无 `<`/`>`、含 `sh600519 贵州茅台 1500 2.5%`、不含未通过项；output node 透传过滤数组；steps 无 `dryRun`。
  - `data_source`：codes 源不调用 `getWatchlist`；缺价/缺行条目保留且 `price:null`、`name` 缺省 `null`；缺 `getWatchlist`/`getQuotes`、getQuotes 抛错/返回非数组、getWatchlist 返回非数组、getQuotes 返回非数组 → 节点 `failed` `error.code='DATA_UNAVAILABLE'`（整体 partial，下游 output 以空输入继续 `无匹配，未通知`）；watchlist 去重截断 `maxCandidates:2` → summary `候选 2 只（有价 2 只）（自选 4 只截断至 2）`；空候选池不调 `getQuotes`，output `无匹配，未通知`，整体 `status:'ok'`、不通知。
  - `filter`：闭区间边界（price 10/20 通过、20.0001 与 null 不通过）、仅 min/仅 max、changePct 非有限不通过；`custom_rule`：gt/gte/lt/lte 边界（20 阈值下 10/20/30/null 结果分别为 `['c']/['b','c']/['a']/['a','b']`）。
  - `condition`：`{true,false}` 分支各自只含对应项（notify 按 title 校验通过/未通过内容）、无对应出边丢弃该分支（仅 true 出边时只通知通过项）、`always` 出边全部输入透传；`summary='条件成立 1 只，不成立 2 只'`。
  - `ai_analysis`：成功 → `runAi` 被调 1 次、prompt ≤4000 含 config.prompt/前 10 条 `code name price changePct`/「仅输出分析文字」且第 11、12 条未进 prompt、返回 `{text,items:12}`、output 通知包含 AI 文本 + 条目摘要且 body ≤1000；prompt 5000 字截断到恰好 4000 且以 `…(已截断)` 结尾；`AI_DISABLED`（`{ok:false,error:{code:'AI_DISABLED'}}`）→ 节点 failed `AI_DISABLED`、整体 partial、下游 output 仍 ok 并通知（失败不中断后续）；其它 `error.code`/抛错/超长 error.message → `AI_FAILED` 且 message ≤300；缺 `runAi` → `AI_UNAVAILABLE`。
  - `output`：缺 `sendNotify`（AC-44：notify 停用）→ 节点 `failed`、`error.code='NOTIFY_UNAVAILABLE'`、整体 `status:'partial'`、不抛异常；`sendNotify` 返回 `{ok:false}` 或抛错 → `NOTIFY_FAILED`；body 超长（AI 文本 1600 字）截断到恰好 1000 且以 `…(已截断)` 结尾；item name 含 `<b>` 时 body 无 `<`/`>`；title 缺省兜底 `策略通知`、level 缺省 `info`。
  - `sequence`：透传输入（`summary='顺序分组，透传 2 条'`）、下游 output 正常。`parallel`：两条分支（filter→output）`Promise.allSettled` 并行、`maxActive=2`（确实并发）、两分支各自通知对应过滤结果、parallel summary `'并行 2 支（成功 2 / 失败 0）'`、steps 顺序仍为 topo order；无出边 → `output={branches:[]}`；一分支失败一分支成功 → 分支失败反映在对应 output 节点步骤（`NOTIFY_FAILED`）、parallel summary `'并行 2 支（成功 1 / 失败 1）'`、整体 partial；共享汇合点（两分支 filter 汇入 join output）→ 分支并发执行、join 在主循环合并（数组 concat `['b','a']`）。
  - 超时（注入时钟）：`clock` 随 `getQuotes` +150、`execTimeoutMs:100` → `status:'partial'`、`steps[0]` ok（ms=150）、`steps[1]/[2]` `status:'skipped'`、summary `执行超时，停止后续节点`、ms=0、未调 sendNotify、`output=null`、总 ms≥150；`options.deadline:0` 立即到期 → 3 步全 skipped、整体 partial、不调任何 deps；`options.limits`/顶层 `maxNodes` 优先级（`{limits:{maxNodes:2}}` 与顶层覆盖 → TOO_LARGE，反向 → ok）。
  - 其它：图校验失败（CYCLE、空图）→ `{ok:false,error}` 且不调用任何 deps；确定性（同输入/同桩两次 `deepEqual` 一致，无随机）；深冻结入参（graph/input）可正常执行；deps/options 缺省不抛异常（全部节点 failed 且无 ok → `status:'failed'`）；`AI_DISABLED`/`AI_FAILED` 输出保留 `{text,items}` 契约；多前驱数组合并（两个 data_source 汇入 output → `['a','b']`）。
- `git status --short -- plugins/gp-strategy .workflow/FLOW-001-fastapi-plugins/tasks/TASK-026-gp-strategy-engine.md .tmp` → 仅 `?? plugins/gp-strategy/` 与 `?? .workflow/FLOW-001-fastapi-plugins/tasks/TASK-026-gp-strategy-engine.md`（`.tmp` 忽略；未夹带既有 `data/`/`config.json`/`.env`/`server.mjs` 等任何脏改动）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：约 1.2 小时（读 `AGENTS.md`/`CONFIG.md`/`prog.md`/lessons、设计 §3.2/§3.10/§5/§6/AC-43/44/50、DECISION-004/006、`apply.mjs`/`indicators.mjs`/`prompt.mjs` 风格与 `market-quote`/`notify`/`lib/ai.mjs` 返回结构 → 实现 `engine.mjs` → 36 项离线单测 → 回填卡/清理临时目录）。

## 发现与建议（卡外问题登记处，不顺手修）

- **空图/`nodes:[]` 的错误码口径（请主控/QA 确认）**：派发词指示「空图/无节点处理 `VALIDATION`」，而 §3.10 字面「`data_source` 缺失 → `NO_DATA_SOURCE`」。本实现取 `nodes:[]` → `VALIDATION`（视为图结构非法，不进入数据源检查）；有节点但无 `data_source` → `NO_DATA_SOURCE`（config 校验在其后，保证「无数据源」优先于字段非法，按 §3.10 规则列举顺序）。若 QA 期望空图报 `NO_DATA_SOURCE`，需主控裁定后同步。
- **`executeGraph` 签名与时钟**：设计写 `executeGraph(graph, input, deps)`；本实现保留前三参并追加可选第 4 参 `options`（`{maxNodes,maxEdges,maxCandidates,limits,execTimeoutMs,now,deadline,dryRun}`）。时钟优先 `options.now`，其次 `deps.now`，否则 `Date.now()`；超时判定 `now() >= deadline`（每节点执行前检查）。`execTimeoutMs` 引擎层接受任意正数（缺省 120000），**TASK-027 配置层必须按 §3.10/§5 把 `execTimeoutMs` 钳到 `[5000,600000]`**（`pluginConfig` 负责）；`parallel` 分支内每个节点执行前也会检查超时。
- **`output` 通知失败的细分错误码**：设计只定义「`notify` 未装载 → `NOTIFY_UNAVAILABLE`」；本实现缺 `deps.sendNotify` → `NOTIFY_UNAVAILABLE`，`sendNotify` 已注入但返回非 `ok`/抛错 → `NOTIFY_FAILED`（message 中文 ≤300，整体按 step 失败计 partial）。TASK-027 注入约定：`notify` 插件可用才提供 `sendNotify`，否则留空（映射 `NOTIFY_UNAVAILABLE`）；注意 `notify.send` 在无渠道配置时返回 `{ok:false,...}`，会映射 `NOTIFY_FAILED`（非 500）。
- **`parallel` 语义与 `branches` 结构（设计未细化，本卡契约已写死）**：`parallel` 对其出边下游的**独占子图**（从出边目标可达、非多分支共享、且全部前驱在集合/parallel 节点/已执行节点内）用 `Promise.allSettled` 并行执行（分支内按 topo+order 顺序）；共享汇合点/含外部前驱的节点留给主拓扑循环（输入按多前驱合并规则）。输出 `{branches:[{nodeId,status,output,error?}]}`（按出边顺序；status `ok|failed|skipped|deferred`）。`branches` 元素形状为 TASK-026 自定，如 TASK-028 页面或 QA 需要其他形状请在此契约层统一后同步。
- **多前驱/前驱失败合并规则**：入边值忽略 null/undefined；0 个→null、1 个→原值、全数组→顺序拼接新数组、全对象→浅合并、其它→数组；普通节点失败输出 null（不阻断下游，下游按空输入继续：filter/custom_rule/condition 输出 `[]`/空分支、output `无匹配，未通知`）；`ai_analysis` 失败按 §3.10 表仍输出 `{text,items:原数组}`（`text` 为返回文本或 `''`）。`condition` 出边 `'true'/'false'/'always'` 语义：`always` 得全部输入；非 `condition` 节点的出边无论 condition 值均按输出透传（未拒绝非 condition 节点的 true/false 边，避免误伤前端连线表；若需严格禁止请主控裁定）。
- **`data_source` 报价口径**：`getQuotes` 返回 `[]` 视为「无价」而非失败（条目保留 `price:null`、节点 ok，符合 §3.10/§6「无价条目保留但 price:null」）；仅缺 `getQuotes`/抛错/返回非数组 → `DATA_UNAVAILABLE`。codes/自选为空时**不调用** `getQuotes` 直接输出 `[]`（省一次外部请求，与 §10「每次执行 ≤1 次 quotes」一致）。watchlist 归一化去重后截断 `maxCandidates` 并在 summary 标注「（自选 X 只截断至 N）」；`codes` 源数量在 `validateGraph` 阶段即校验 >maxCandidates → `TOO_LARGE`（创建即 400，不等到执行）。
- **摘要/截断规约（TASK-027/028 展示可依赖）**：`steps[].summary` ≤500（超出加 `…(已截断)`）；`error.message` ≤300（超出加 `…`）；AI prompt ≤4000、output body ≤1000 均含 `…(已截断)`；条目行统一 `code name price changePct`（缺值 `-`、changePct 2 位 + `%`、price 最多 4 位去尾零；name 单行去 `<`/`>` 截 40、code 截 32）；output title 取 `config.title || node.name || '策略通知'`（去尖括号 ≤120）。`output` 的 body 在含 AI 文本时先放文本再放前 10 条摘要（设计未明说 AI 文本是否进通知，本实现纳入以便 AI 分析结果可读；如 QA 只期望摘要行请裁定）。
- **AI 关闭判定位置**：引擎只按 `runAi` 返回值映射 `AI_DISABLED`（`error.code === 'AI_DISABLED'` 原样保留，其余失败/异常统一映射 `AI_FAILED`，缺回调 `AI_UNAVAILABLE`）；**AC-44「AI 关闭时 `/api/health.ai.stats` 计数不增」必须由 TASK-027 在调用 `lib/ai.mjs runHeadless` 之前判 `config.dsh.ask.enabled === false` 并直接返回 `AI_DISABLED`**（本卡契约已写明）。
- 未改 `server.mjs`/`lib/`/其它插件/`scripts/check.mjs`/`README.md`/`config.json`/`data/`/`.env`；未发现既有断言需同步（`check.mjs` 的 gp 断言由 TASK-027/TASK-030 按本卡导出契约编写；`README` 更新属文档卡）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（**P4 最后阶段**；依赖 TASK-025） |
| 2026-12-19 | doing（实现完成，待主控验收/提交） | prog-t26：新增 `plugins/gp-strategy/engine.mjs`（1242 行，纯函数，零 import，导出契约写入本卡「导出契约」节供 TASK-027/028 对接）；`node --check` 通过、禁用项 grep 无命中（`NO_FORBIDDEN_HITS`/`NO_FS_SUBSTRING`）；离线单测 **36/36 通过**（`validateGraph` 全部错误码+拓扑稳定+深冻结不修改；`executeGraph` 样例 dryRun/真实通知、codes/watchlist、缺价、filter/custom_rule 边界、condition 真/假/缺失/always 分支、ai_analysis 成功/DISABLED/FAILED/异常/缺回调/prompt 截断、output 缺 notify/NOTIFY_FAILED/body 截断/去 HTML、sequence、parallel 真并发与合并/失败汇总/汇合点、注入时钟超时与 deadline、图校验失败不执行、确定性、多前驱合并）；临时目录 `.tmp/session-2026-12-19/task-026/` 已清理；未自行 commit。**已登记歧义：空图 VALIDATION vs NO_DATA_SOURCE、output `NOTIFY_FAILED`、parallel `branches` 形状、多前驱合并、AI 文本进通知、非 condition 节点 true/false 边透传，均写入「发现与建议」待主控/QA 裁定**。 |
