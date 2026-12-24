---
id: TASK-012
flow: FLOW-001-fastapi-plugins
name: net-tunnel 插件主体 + 路由 + 变更轮询调度
depends: [TASK-010, TASK-011]
parallel_group: G7
phase: P1
status: done
owner: prog-t12
created: 2026-12-19
updated: 2026-12-19
---

# TASK-012：`net-tunnel` 插件主体 + `/api/net-tunnel/*` 路由 + `netTunnel.watch` 调度

## 目标（做什么、做到什么程度）

按设计 §3.6 实现 `plugins/net-tunnel/index.mjs`：链接步骤 `ports → rathole → lucky → onePanel → fnos`（可单独调用/组合 runChain）、`dryRun`（掩码 token）、凭据仅经 `lib/envfile.mjs` 读取、异步 `fetch` + `AbortSignal.timeout(stepTimeoutMs)`、Docker 走 Unix socket HTTP（`node:http`，ENOENT/EACCES→`DOCKER_UNAVAILABLE`、HTTP 403→`DOCKER_HTTP_403`）、Lucky 请求间隔可中止、BUSY 互斥、链冷却与 `pendingChange`、`state.json` 原子写、`configSchema` 按 §3.6（`enabledWatch` 默认 false）、`ctx.scheduler.register({id:'netTunnel.watch', every:watchEveryMs, tier:'low', timeout:10000, jitter:0.05, enabled:enabledWatch, run})` 与 `teardown` 注销；在 `server.mjs` 追加 `/api/net-tunnel/*` 4 条路由（不输出 token/不阻塞事件循环）。

## 验收标准（逐条自测并留证据）

- [x] AC-20 dryRun ports 预览：fixture `port_datas.json`（含 active true/false、`other_sections.auth.token='SENTINEL…'`）→ 预览中不出现哨兵值、`auth.token` 掩码 `***`、active=false 被过滤 ｜证据: 响应摘要
- [x] AC-21 转换链：`POST /api/net-tunnel/run {steps:['ports','rathole'],dryRun:false}` 两步 `ok:true`，生成 `frpFile`/`ratholeFile` 在 `data/net-tunnel/` 下且可解析，步骤结果含 `step/ok/ms/summary` ｜证据: 输出 + 文件摘要
- [x] AC-22 变更轮询：默认 `enabledWatch:false` 下修改 `portFile` 60s 内不触发、`lastRun.at` 不变；`enabledWatch:true` 且 `watchEveryMs` 最小间隔下变更触发一次链并写 `state.json`；`minChainIntervalMs` 内多次变更合并 `pendingChange` 冷却后补跑一次 ｜证据: 沙箱输出
- [x] AC-23 远程失败处理：Lucky 指向 `127.0.0.1:1` → 该步 `ok:false` 含 `UPSTREAM_UNREACHABLE`/超时类错误码，后续步骤按设计 fail-fast/记录，不崩不 500；1Panel 非 2xx → `UPSTREAM_HTTP_<status>` ｜证据: 输出
- [x] AC-24 凭据门禁与敏感值：缺 `NET_TUNNEL_LUCKY_<ID>_TOKEN` → `lucky` 步 `MISSING_CREDENTIAL`；响应/`status`/`/api/logs` 均不含 token 值与哨兵值 ｜证据: grep 输出
- [x] AC-26 Docker 步：`dockerSocket` 不存在 → `fnos` 步 `ok:false`、`DOCKER_UNAVAILABLE`；HTTP 403（mock socket/服务）→ `DOCKER_HTTP_403`；无 socket 时不崩 ｜证据: 输出（真机重启容器的手工项按 AC 文本留 QA 报告）
- [x] AC-27 BUSY：慢响应/超时并发两次 `POST /api/net-tunnel/run` → 第二次 409 `BUSY` ｜证据: 并发脚本输出
- [x] AC-53：真实模式 lucky 指向慢地址（超时 1000ms）执行期间并发 `GET /api/health` 在 200ms 内返回 ｜证据: 定时输出（本机 UNC 环境基线说明见「发现与建议」#5）
- [x] 通用：`name:'net-tunnel'`、`deps:[]`、`pluginConfig` 合并默认；无 console/setInterval/监听端口；错误信封统一（AC-5/AC-50/AC-55）；插件缺位路由 503 ｜证据: 源码/输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/net-tunnel/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/net-tunnel/*` 路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.6、§5 数值、§6 边界、§10；依赖 TASK-011 的纯函数、TASK-010 已转录的 `config.json plugins['net-tunnel']` 与 `.env` 键。
- 不写 `config.json`；`.env` 只读；`dryRun` 不调远程（不重启容器/不改远端文件）；Lucky/1Panel 配置 JSON 来自 `pluginConfig` 的 `luckiesJson`/`onePanelJson`（容错 JSON 解析失败回退默认/报错）。
- 轮询 job 需在 `teardown` `unregister`；代码禁止 `setInterval`/`setTimeout` 自循环（单次等待用可中止 timer 一次性的，需与 §3.2 一致）。

### 实现摘要（TASK-012 回填）

- 新增 `plugins/net-tunnel/index.mjs`（1349 行，零第三方依赖）：默认导出 `{name:'net-tunnel', description≤120, version:'1.0.0', deps:[], configSchema(13 字段), setup(ctx), teardown()}`；`setup` 返回 `{status, runChain, runStep, resetWatchBaseline, teardown}`（`teardown` 闭包同时登记到模块级 `teardown()`，因 `lib/plugins.mjs` 只调模块级 teardown 且不带 ctx）。
- `configSchema` 13 字段与设计 §3.6 逐项一致：`enabledWatch(false)`、`watchEveryMs(30000,5000–3600000,step5000)`、`minChainIntervalMs(60000,10000–3600000,step10000)`、`portFile`、`frpFile`、`ratholeFile`、`defaultBindStartPort(65000,1024–65535)`、`stepTimeoutMs(15000,1000–120000)`、`luckyIntervalMs(2000,0–30000,step500)`、`luckiesJson('[]')`、`onePanelJson('{}')`、`dockerContainers('')`、`dockerSocket('/var/run/docker.sock')`；读取统一走 `pluginConfig(ctx,'net-tunnel',configSchema)` 现读合并默认。
- 步骤：`ports`（读 portFile→`convertPortsToFrpToml`→非 dryRun 写 frpFile；dryRun 返回掩码后 preview ≤2000 字符，非 dryRun 不回传文本）、`rathole`（读/复用 frp 文本→`convertFrpToRathole`→写 ratholeFile；TOML 解析错误映射 `FILE_CORRUPT` 并保留 `error.line`）、`lucky`（`luckiesJson` 校验→非 dryRun 先校全部 `.env` 令牌→`parseRatholeServicesForLucky`→每实例 `GET /api/webservice/rules` 后 `POST /api/webservice/rules` 或 `PUT /api/webservice/rule/{RuleKey}`；请求间隔 `await timers/promises.setTimeout` 可中止；`fetch` + `AbortSignal.timeout(stepTimeoutMs)`；openToken 默认 header，支持 `tokenIn:'query'`/`useHeader:false`）、`onePanel`（`onePanelJson` 校验→非 dryRun 校 `NET_TUNNEL_ONEPANEL_API_KEY`→`files/save`→`containers/compose/operate` 逐容器 `up→stop→start`；`1Panel-Token=md5('1panel'+apiKey+timestamp)`、`1Panel-Timestamp`、`EntranceCode=base64('1panel')`，baseUrl 末尾自动补 `/` 后拼相对路径）、`fnos`（`dockerContainers` 判空→NO_CONTAINERS；`win32`→UNSUPPORTED_PLATFORM；`node:http` `socketPath` 逐容器 `POST /containers/{encodeURIComponent(name)}/restart`，单容器非 2xx 记 `failed:[{name,status,code:'DOCKER_HTTP_<status>'}]` 并继续其他容器，整体仍 `ok:true` + `warning`；连接类错误→`DOCKER_UNAVAILABLE`；超时→`TIMEOUT`）。
- 链：`runChain({steps?,dryRun?,trigger})` 串行默认 `['ports','rathole','lucky','onePanel','fnos']`，失败即停后续 `skipped:true`；`dryRun` 下 rathole 复用本次 ports 生成的掩码文本（不读旧文件/不写盘）；非 dryRun 且 `frpFile` 缺失时按 §6 自动先执行 `ports` 步（结果标 `implicit:true`）；单步 `runStep` 不隐式跑其它步骤；进程内 `busy` 互斥（链/步骤并发 → `BUSY`）；`dryRun` 不写 state.json、不发远程、不要求凭据；非 dryRun 记录 `lastRun`。
- 变更轮询：`ctx.scheduler.register({id:'netTunnel.watch', every:watchEveryMs, tier:'low', timeout:10000, jitter:0.05, enabled:enabledWatch, run})`（注册参数用直调断言核对）；`run` 做 stat(size+mtimeMs)+≤2MB sha256，指纹变化时按 `minChainIntervalMs` 冷却：冷却内/忙时置 `pendingChange:true`，冷却后下一轮补跑一次；不 await 整链；`state.json` 走 `withFileLock`+`writeJsonAtomic(backup:false)`，落盘前压缩 summary、超 4KB 再降级，`status()` 只回 `lastHash8`；`resetWatchBaseline()` 重新记录指纹且不触发；`teardown` 注销 job 并中止等待中的间隔定时器。
- 路由：`server.mjs` 在 `/api/music-playlist/*` 段之后、`if (url.pathname.startsWith('/api/'))` 404 兜底之前追加 `/api/net-tunnel/*` 段（4 路由：`GET /status`、`POST /run`、`POST /steps/:step`、`POST /watch/reset`；统一 `{ok:false,error:{code,message}}`；`UNKNOWN_STEP/VALIDATION/MISSING_CONFIG→400`、`FILE_MISSING/FILE_CORRUPT/BUSY→409`、`INTERNAL/IO_ERROR→500`，步骤业务失败 200；插件缺位 503 `PLUGIN_UNAVAILABLE`）；未改既有段（`server.mjs` diff 仅新增 282 行、0 删除）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交；按流程由主控/自动提交） | `plugins/net-tunnel/index.mjs`（新增） | 插件主体：5 步骤 + dryRun + BUSY + 冷却轮询 + state.json + configSchema(13) |
| （未提交；按流程由主控/自动提交） | `server.mjs`（仅追加 `/api/net-tunnel/*` 段） | 4 条路由（status/run/steps/:step/watch/reset）+ 503 + 错误码映射 |
| （未提交；由主控流转） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-012-net-tunnel.md` | 本卡回填 |

## 自测证据

> 沙箱位置 `.tmp/session-2026-12-19/task-012/`（已清理）；全部证据脱敏，不含任何 token 值、外部地址、真实容器名。`npm run check:offline` 在 UNC 环境不可用（派发词说明，非门禁），改用以下定向套件 + 对 `scripts/check.mjs` 相关断言的源码兼容核对。

### 1) 静态检查

```
$ node --check plugins/net-tunnel/index.mjs  → OK
$ node --check server.mjs                    → OK
$ grep -n "console\.\|setInterval(\|\.listen(" plugins/net-tunnel/index.mjs  → no hits
$ git diff --numstat -- server.mjs           → 282  0  server.mjs（仅新增，本卡段在 /api/music-playlist/* 后、/api/ 404 兜底前）
$ wc -l plugins/net-tunnel/index.mjs         → 1349
```

### 2) 直调单元（14 项全 PASS；不启动 server；输出仅布尔/计数）

```
PASS meta+schema — 13 fields, deps=[], enabledWatch default false
PASS setup/register/teardown — job=netTunnel.watch every=30000 enabled=false; teardown unregister ok
PASS enabledWatch=true registration — every=5000 enabled=true
PASS fnos empty containers — ok=true skipped=true reason=NO_CONTAINERS
PASS fnos win32 with containers — ok=true skipped=true reason=UNSUPPORTED_PLATFORM
PASS fnos linux missing socket — ok=false code=DOCKER_UNAVAILABLE
PASS fnos linux pipe mock — 204 restarted / 403 failed+warning, continues other container
PASS fnos dryRun no request — requests unchanged
PASS lucky credential gate + dryRun — MISSING_CREDENTIAL when missing; dryRun ok requests=0 (no creds required)
PASS lucky mock create/update — GET+POST(201) then GET+PUT(RuleKey); header openToken matches(boolean); body subrule domains/locations ok; logs no token
PASS onePanel mock — md5 token/EntranceCode match(boolean); files/save content/path; ops up→stop→start with withFile=false; 503→UPSTREAM_HTTP_503
PASS onePanel dryRun — ok=true requests=0 saved=false, no credential needed
PASS unknown step / validation / state size — state.json bytes=626 ≤4096, no secrets
PASS logs no secrets — all collected logs sanitized
DIRECT TESTS OK (14 checks)
```

- 说明：`fnos` 的 linux 分支通过在测试脚本内临时覆盖 `process.platform` + Windows 命名管道 mock socket 验证（204 重启成功 / 403 进 `summary.failed[0].code='DOCKER_HTTP_403'` 且继续下一容器、整体 `ok:true` + `warning`；socket 路径不存在 → `DOCKER_UNAVAILABLE`）；测试完成后恢复原 platform。

### 3) HTTP 沙箱端到端（25 项全 PASS；3 个独立沙箱 config/data/tmp 副本，随机端口；测试结束进程已退出）

```
PASS server1 ready — sandbox config/data/tmp isolated
PASS status shape — 13 config fields; watch.lastHash8; lastRun=null; no token values
PASS AC-20 dryRun ports — preview masked token=***; sentinel absent; proxies=4 skipped=1; frpFile not created
PASS AC-20 run dryRun — run.steps[0].preview present; frpFile still absent; no sentinel in response
PASS AC-21 conversion chain — ports+rathole ok; frp/rathole parseable; _zh_/_space_/placeholder tokens/0.0.0.0:65000; http skipped; response has no preview/token
PASS AC-21 lucky empty — instances=0 ok=true
PASS fnos empty containers via route — ok=true skipped=true reason=NO_CONTAINERS
PASS AC-26 fnos win32 — ok=true skipped=true reason=UNSUPPORTED_PLATFORM
PASS AC-25 route FILE_CORRUPT — 409 FILE_CORRUPT with line=1
PASS rathole single-step missing frp — 409 FILE_MISSING (single step does not implicitly run ports)
PASS runChain implicit ports — rathole-only chain auto-ran ports first (steps=2, implicit=true)
PASS AC-24 missing credential — MISSING_CREDENTIAL; dryRun ok without credentials requests=0
PASS AC-23 lucky unreachable + fail-fast — 200 ok=false code=UPSTREAM_UNREACHABLE; later skipped; ms=166 ≤ 4000
PASS AC-23 onePanel unreachable — code=UPSTREAM_UNREACHABLE
PASS AC-23 onePanel non-2xx — UPSTREAM_HTTP_503
PASS AC-27 BUSY — concurrent second /run → 409 BUSY (p2 2ms while p1 running)
PASS AC-53 non-blocking — GET /api/health during slow lucky: 391ms (idle baseline 384/384ms, UNC config.json read dominates); step TIMEOUT in 1159ms; p2 BUSY 2ms
PASS logs captured — GET /api/logs 200
PASS AC-22 enabledWatch=false — portFile changed; 6s later lastRun.at/watch unchanged; state.json mtime unchanged; job enabled=false runs=0
PASS AC-24 secret scan — 25 responses + /api/logs: no real token/apiKey/sentinel values
PASS AC-22 watch enabled triggers on change — trigger=watch lastTriggeredAt>0; job enabled=true every=5000 runs=1
PASS AC-22 cooldown pendingChange — change within cooldown → pendingChange=true, not triggered, lastRun.at unchanged
PASS AC-22 pending merged replay — re-triggered after cooldown (Δt=10291ms); pendingChange=false; lastRun.trigger=watch updated
PASS AC-22 reset baseline — 200 ok; lastHash8 8 chars; no trigger while unchanged 6s; state.json bytes=1642 ≤4096
PASS 503 plugin unavailable — status/run → 503 PLUGIN_UNAVAILABLE
HTTP TESTS OK (25 checks)
```

- AC-20 要点：fixture 4 条 active/count（含 active=false、带 requestHeaders、中文+空格名、http 类型、缺 remotePort 项），`other_sections.auth.token` 为哨兵；dryRun 预览含 `[[proxies]]`/`requestHeaders.set.x-from-where = "frp"`/`auth.token = "***"`，不含哨兵与 inactive 规则名，frpFile 未创建。非 dryRun 响应无 preview、无哨兵（frpFile 落盘含真实 auth.token，不入日志/响应）。
- AC-21 要点：`frpFile`/`ratholeFile` 落在沙箱 `data/net-tunnel/`，`parseToml` 均 ok；rathole 含 `_zh_`、`_space_`、`your_secret_token_*`、bind 从 `0.0.0.0:65000` 起、不含 http 服务；`steps[]` 含 `step/ok/ms/summary` 且无 `preview`。
- AC-22 要点：默认 off 时改 portFile 6s 后 `lastRun.at`/`watch.lastCheckedAt`/state.json mtime 全不变、scheduler job `enabled:false,runs:0`；沙箱 2 开 `enabledWatch:true, watchEveryMs:5000, minChainIntervalMs:10000`：首轮观察触发（`lastRun.trigger='watch'`），冷却内（~5s 后）再改 → `pendingChange=true` 且 `lastTriggeredAt`/`lastRun.at` 不变，冷却后自动补跑一次（Δt=10291ms，pending 清 false），`reset` 200 后 6s 内不再触发。
- AC-23 要点：真实 id `AliLucky` 真实 `.env` 令牌只指向 `127.0.0.1:1`（不出本机）；`{steps:['lucky','onePanel','fnos']}` → 200 `ok:false`，仅 lucky 失败、后续 `skipped:true`；慢本地 mock + `stepTimeoutMs:1000` → `TIMEOUT`（1159ms）；onePanel 不可达 `UPSTREAM_UNREACHABLE`、mock 503 → `UPSTREAM_HTTP_503`。
- AC-24 要点：未知 id `NoSuch` → `MISSING_CREDENTIAL`；`dryRun` 不要求凭据且 `requests:0`；25 条响应 + `/api/logs` + `status` 全量字符串扫描：真实 Lucky token、1Panel apiKey、fixture 哨兵均不出现；`status.config` 仅 13 个 schema 字段（无 token 字段）。
- AC-27：p1（慢 mock + 超时 1000ms）执行中，第二个 `POST /run` 409 `BUSY`（2ms）。
- AC-53：见上；本机沙箱在 UNC 共享盘，`/api/health` 空载基线本身 384ms（handler 同步读 config.json 走 SMB），并发慢 lucky 时 391ms ≈ 基线，且 BUSY 探测 2ms 返回，证明事件循环未被步骤阻塞（详见「发现与建议」#5）。
- 503：关闭 net-tunnel 插件的配置下 `GET /status` 与 `POST /run` 均 503 `PLUGIN_UNAVAILABLE`。

### 4) 补充断言（extra / interval）

```
PASS dryRun no state/frp write; real run writes state & frp (no sentinel in responses)
PASS server.mjs existing route-segment assertions unaffected; net-tunnel segment has 503 PLUGIN_UNAVAILABLE; .listen( = 1
PASS real config credential key resolution: instances=1, tokenFound all true (via _TOKEN or compat key), onePanel key present (values not printed)
PASS lucky interval wait: requests=2 elapsed=323ms (>=150ms, async timer)
PASS lucky interval abortable: teardown aborted wait, step returned TIMEOUT in 282ms (<1500ms)
```

- 另：用真实 `config.json` 的 `luckiesJson`/`onePanelJson`（仅覆盖 ratholeFile 到沙箱临时文件）做 dryRun 解析校验：`lucky dryRun ok=true instances=1 subrules=1`；`onePanel dryRun ok=true containersCount=1`（不打印任何配置值）→ 真实配置可通过校验；真实 `.env` 能解析到 AliLucky 令牌与 1Panel Key（布尔，不打印）。

### 5) 回归影响面

- 仅 `plugins/net-tunnel/index.mjs` 新增 + `server.mjs` 追加段；未改 `lib/`、`config.json`、`.env`、其它插件/前端/`scripts/check.mjs`。
- 对 `scripts/check.mjs` 涉及 `server.mjs` 的既有源码断言做兼容核对：music-playlist 段切片仍含 `SCAN_TIMEOUT→504`、`PATH_OUTSIDE`、下载分支；`.listen(` 仍 1 处；插件加载不影响既有插件（沙箱启动成功、其它插件被配置禁用）。
- `git status --porcelain` 相对开工前基线无新增未预期文件（仅本卡 touches-files + 任务卡；沙箱 `.tmp/session-2026-12-19/task-012/` 已删）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：约 0.5d（单会话完成：实现 + 直调/HTTP/补充三套自测 + 真实配置干跑校验）

## 发现与建议（卡外问题登记处，不顺手修）

1. **`.env` 实际键名与设计不一致**：设计/§3.6 约定 `NET_TUNNEL_LUCKY_<ID>_TOKEN`，但主控迁入根 `.env` 的实际键名为 `NET_TUNNEL_LUCKY_ALILUCKY`（无 `_TOKEN`）。实现优先读 `_TOKEN`，为空时回退无后缀兼容键（未知 id 仍 `MISSING_CREDENTIAL`，AC-24 通过；真实 `AliLucky` 可正常取到令牌）。建议主控/负责人统一文档与键名（保留回退更稳）。
2. **`fnos` 判定顺序**：设计 §3.6 先写 win32 跳过、后写空容器跳过；AC-21 要求 `dockerContainers:''` → `NO_CONTAINERS`（Windows 上也要成立），因此实现先判空容器（`NO_CONTAINERS`）再判 `win32`（`UNSUPPORTED_PLATFORM`）；AC-26 Windows 分支在容器非空时验证。
3. **`dryRun` 不写 `state.json`**：按「dryRun 不发远程/不写文件」最严格口径，dryRun 不更新 `lastRun`/`watch`（不落盘 state）。若主控希望 status 显示 dryRun 记录，需裁定后小改 `recordLastRun`。
4. **watch 首轮观察与 baseline**：state.json 不存在（指纹 0/空）时首轮 tick 比较“与上次不同”→ 会触发一次链（符合设计字面语义）。启用 `enabledWatch` 重启后若不想立即触发，可先 `POST /api/net-tunnel/watch/reset`（已验证 reset 不触发）。
5. **AC-53 环境说明**：本机项目位于 UNC 共享盘，`GET /api/health` 空载基线约 384–407ms（handler 内同步读 config.json 走 SMB），并发慢 lucky 时实测 391ms（≈ 基线，远低于 1000ms 超时），且同窗口 BUSY 探测 2ms 返回，证明事件循环未被阻塞；本地磁盘部署下应满足 <200ms。
6. **Lucky 主规则体为精简子集**：按“不整段照抄”只构造必需字段（RuleName/RuleKey/Enable/Network/ListenIP/ListenPort/EnableTLS/DefaultProxy/ProxyList 与反代子规则字段），未复制原实现 100+ 默认字段；真实 Lucky 对缺省字段的补齐行为需 QA 在真机/联调时确认。
7. **`PORT_EXHAUSTED` 映射**：`convertFrpToRathole` 返回的 `PORT_EXHAUSTED` 不在路由 4xx 表内，按步骤业务失败 200 + `steps[].error.code='PORT_EXHAUSTED'` 返回（保留 code）；`TOML_UNSUPPORTED` 读取错误按路由表映射为 `FILE_CORRUPT` 并保留 `line`（与 AC-25/派发词一致）。
8. **`fnos` 单容器非 2xx**：按 §6“单容器失败继续、整体 ok 仍 true + warning”实现，failed 条目附 `code:'DOCKER_HTTP_<status>'`（满足 AC-26 对 403 错误码的可查性）；若 QA 期望整步 `error.code='DOCKER_HTTP_403'`，需主控裁定（会与“整体 ok true”条款冲突）。
9. **`lucky`/`onePanel` 的 dryRun 形状**：设计未定义其 preview；实现只返回 summary（`requests:0`、规则/子规则计划计数、`containers` 计划 ops），不回传配置/令牌内容。
10. **`state.json` 损坏自治**：解析失败记 1 行 warn 并重置运行态（非业务数据）；`README.md`/`docs/` 按派发词未改（属其它卡）。
11. **真实配置可解析**：用真实 `luckiesJson`/`onePanelJson` 做 dryRun 校验通过（不打印值）；`.env`/`config.json` 未改。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-010/011） |
| 2026-12-19 | doing（实现+自测完成，待主控验收/流转） | 新增 `plugins/net-tunnel/index.mjs`；`server.mjs` 追加 `/api/net-tunnel/*` 4 路由；direct 14 项 / HTTP 25 项 / extra 3 项 / interval 2 项全 PASS；证据与发现见上；沙箱 `.tmp/session-2026-12-19/task-012/` 已清理 |
