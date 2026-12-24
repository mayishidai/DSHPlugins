---
id: TASK-013
flow: FLOW-001-fastapi-plugins
name: scripts/check.mjs 断言补充（P1 net-tunnel）
depends: [TASK-012]
parallel_group: G8
phase: P1
status: done
owner: prog-t13
created: 2026-12-19
updated: 2026-12-19
---

# TASK-013：`scripts/check.mjs` 断言补充（P1 net-tunnel）

## 目标（做什么、做到什么程度）

在 `scripts/check.mjs` 末尾继续追加 FLOW-001 组 P1 断言（不联网、不触发真实远程重启）：TOML 子集往返/不支持语法（AC-25）；`dryRun` ports 输出与 token 掩码（AC-20）；`ports→rathole` 转换链 fixture（AC-21）；缺凭据 `MISSING_CREDENTIAL` 与敏感哨兵不入日志/响应（AC-24）；Docker 缺失 socket 错误码（AC-26）；`net-tunnel` 路由源码/错误码映射（`BUSY`/`TIMEOUT`/`UPSTREAM_*`/`DOCKER_*`/`MISSING_CREDENTIAL`/`TOML_UNSUPPORTED`/`FILE_CORRUPT`）；`enabledWatch` 默认 false 与 scheduler job 命名断言；可选 AC-53 并发健康检查（本地慢 mock）。

## 验收标准（逐条自测并留证据）

- [x] `npm run check:offline` 退出码 0；FLOW-001/P1 新断言全绿，既有断言零改动（`git diff` 只看末尾追加） ｜证据: 本机 UNC 下 `npm run check:offline` 不可用，改跑 `node scripts/check.mjs --offline`；退出码 1 仅因本机既有 25 项环境失败（见下「自测证据」，失败集合与基线完全一致），FLOW-001 P1 16/16 PASS、P0 24/24 PASS；`diff -u` 仅 1 个追加 hunk、0 删除行
- [x] AC-20/21/24/25/26 离线断言全部覆盖且不访问外网/不写真实 `.env`/不触发真实容器重启 ｜证据: check.mjs 输出 + 沙箱 mock 说明（下「自测证据」）
- [x] AC-53 若能以本地慢服务 + 并发 `/api/health` 实测则加入；若测试环境不允许则加源码断言（`index.mjs` 无同步 sleep/`sleepSync`、远程调用使用 `AbortSignal.timeout`）并在证据中说明 ｜证据: 源码断言 PASS（下「自测证据」说明未做 HTTP 实测的原因）
- [x] 沙箱配置/数据隔离，真实 `config.json`、`data/` 未被污染；不引入新依赖（AC-2/AC-3） ｜证据: 末条断言输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `scripts/check.mjs`

## 实现要点（执行者自由记录）

- 接续 TASK-009 的 FLOW-001 分组结构；只在末尾追加；fixture 在沙箱目录生成，测试后清理。
- 不调用真实 Lucky/1Panel/Docker 地址（全部本地 mock 或错误路径）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交，待主控按提交纪律处理） | `scripts/check.mjs` | 末尾（P0 段与汇总之间）追加 `[FLOW-001 P1]` 断言组：15 个 `check()` + 1 条沙箱启动 `record` = 16 条；文件 2590 → 3177 行（仅追加 1 个 hunk，0 删除行，净增 587 行） |

## 自测证据

**环境**：`node v22.23.2`（`PATH=/c/Install/node-portable/node`），离线，未联网、未改真实 `config.json`/`data/`/`.env`，未新增依赖。

1. 语法：`node --check scripts/check.mjs` → `SYNTAX_OK`（退出码 0）。
2. 基线（改动前，`scripts/check.mjs` 备份对照）：`node scripts/check.mjs --offline` → `141/166 通过（离线模式）`，25 项 FAIL 均为既有环境失败（`lib/*.mjs 可导入` 等 UNC 动态 import 类）；`[FLOW-001 P0]` = `24 PASS / 0 FAIL`。
3. 新结果（改动后）：`node scripts/check.mjs --offline` → `157/182 通过（离线模式）`；`[FLOW-001 P0]` 仍 `24 PASS / 0 FAIL`；新增 `[FLOW-001 P1]` = **16 PASS / 0 FAIL**；全量 FAIL 集合与基线逐行 `diff` 为空（仍是同样 25 项既有失败，退出码 1 仅由此导致；本机 UNC 无法跑 `npm run check:offline`）。
4. 末尾追加核对：以改动前副本 `check.before.mjs` 对照 `diff -u` → 仅 1 个 hunk（自第 2572 行之后到汇总前）、删除行 = 0；终版 2590 → 3177 行（净增 587 行，全部位于新增的 `[FLOW-001 P1]` 段内），既有断言与 P0 段未改动。
5. `[FLOW-001 P1]` 16 条覆盖：
   - 纯函数 TOML 子集（AC-25）：parse/stringify 往返（注释/`[table]`/`[[array.table]]`/字符串含 `#` 与转义/数字/布尔/字符串数组）、内联表 `line=3` + 多行字符串 `line=2` + 单引号 `line=2` → `TOML_UNSUPPORTED`、`>1MB` → `FILE_CORRUPT`、非字符串 → `VALIDATION`、不抛异常；
   - ports→frp 纯转换（AC-20 离线）：dryRun 掩码 `auth.token = "***"`、过滤 `active:false`、不含哨兵/运行字段、`requestHeaders.set.x-from-where = "frp"`、summary(3,1)；非 dryRun 保留输入哨兵且可 `parseToml` 再解析；
   - frp→rathole 纯转换（AC-21 离线）：`services=2/skipped=2/merged=1`、`_space_`/`_zh_`、显式 remotePort 44001 与分配 65000、`your_secret_token_*` 占位、往返可解析、`parseRatholeServicesForLucky`、缩小 `minBindPort=maxBindPort` → `PORT_EXHAUSTED`、坏 TOML → `TOML_UNSUPPORTED line=2`；
   - 插件源码：`PLUGIN_NAME = 'net-tunnel'` + `name: PLUGIN_NAME`、`deps: []`、`netTunnel.watch`/`enabledWatch`(default:false)/`stepTimeoutMs`/`luckiesJson`/`onePanelJson`/`pluginConfig(...)`、错误码全集、3 文件无 `console.`/`setInterval(`/`.listen(`；AC-53 源码断言：`AbortSignal.timeout`、`node:timers/promises`、无 `sleepSync`/`Atomics.wait`/`execSync`/`spawnSync`/`child_process`，`await fetch(` 均配超时信号；
   - server.mjs 源码：net-tunnel 路由段 `pluginHost.get('net-tunnel')` + 503 `PLUGIN_UNAVAILABLE`、4 条路由、`UNKNOWN_STEP/VALIDATION/MISSING_CONFIG`→400 与 `FILE_MISSING/FILE_CORRUPT/BUSY`→409、`nt.runChain/runStep/status/resetWatchBaseline`；
   - HTTP 沙箱（独立 config/data/tmp 副本、随机端口、`WORKBENCH_NO_AUTO_COMMIT=1`、mock `luckiesJson` 用未知 id `FlowNoSuch`、`onePanelJson`/`luckiesJson` 指向 `127.0.0.1:9`、`dockerContainers:''`、三处文件路径均指向沙箱）：`GET status` 200 形状 + `enabledWatch=false`（schema 默认）+ 插件 running + 无 token 字段/哨兵/完整哈希；`steps/ports {dryRun:true}` 200 预览掩码/过滤/requestHeaders 且 `frpFile` 未创建；`run {steps:['ports','rathole'],dryRun:false}` 200 两步 ok、落盘 frp/rathole 可解析且响应不含哨兵；`steps/lucky {dryRun:false}` 200 `ok:false` + `MISSING_CREDENTIAL`（未知 id，无远程请求）、dryRun requests=0、`/api/logs` 无哨兵/token 占位；`fnos` 空容器 `NO_CONTAINERS` 跳过、mock 容器在本机 Win 走 `UNSUPPORTED_PLATFORM`（非 Win 分支断言 `DOCKER_UNAVAILABLE`）；坏 TOML → 409 `FILE_CORRUPT line=2`、缺 frpFile → 409 `FILE_MISSING`、未知 step/bad body → 400 `UNKNOWN_STEP`/`VALIDATION`；`watch/reset` 200 仅暴露 `lastHash8`（无 64 位完整哈希/哨兵）；禁用 `plugins.net-tunnel.enabled=false` 另起实例 → `status`/`run` 503 `PLUGIN_UNAVAILABLE`；
   - 末条复核：真实 `config.json` 的 `plugins['net-tunnel']` 快照未变、P1 沙箱目录已清理；`data/net-tunnel` 未被创建。
6. AC-53 说明：未做「本地慢服务 + 并发 `/api/health`」HTTP 实测——`lucky`/`onePanel` 远程步的凭据由插件经 `readEnvKey(root, ...)` 读**真实根目录 `.env`**（沙箱无法隔离 `.env` 路径），按派发词「如担心真实凭据被发送，mock 用未知 id 触发 MISSING_CREDENTIAL」约束，不向 mock 发送真实凭据；改为等价源码断言（无同步 sleep/`sleepSync`、可中止 `node:timers/promises`、远程 fetch 均带 `AbortSignal.timeout`、无子进程阻塞）。
7. 卫生：`git status --porcelain scripts/check.mjs` 仅该文件（其余既有脏改动未触碰）；未新增 `node_modules`/依赖；临时产物仅在本任务 `.tmp/session-2026-12-19/task-013/`，结束已清理。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/1d ；实际：约 20 分钟（含基线采集、断言实现与两轮全量离线自检）

## 发现与建议（卡外问题登记处，不顺手修）

- 既有环境失败：本机 UNC 下 `npm run check:offline` 不可用且全量有 25 项既有失败（`lib/*.mjs 可导入` 等），全量退出码为 1；本卡新增 P1 16/16 PASS、FAIL 集合与基线完全一致，建议主控按既有失败基线判定本卡通过，不把本卡与环境修复捆绑。
- 派发词要求 `server.mjs` 含 `UPSTREAM_*`/`DOCKER_UNAVAILABLE`/`MISSING_CREDENTIAL` 等码：实际这些是**步骤级**错误码，由 `plugins/net-tunnel/index.mjs` 产生并按 `{ok:false, result/run}` 200 返回（设计 §3.6 表格一致）；`server.mjs` 路由段只映射 `UNKNOWN_STEP/VALIDATION/MISSING_CONFIG`→400、`FILE_MISSING/FILE_CORRUPT/BUSY`→409 + 503 `PLUGIN_UNAVAILABLE`。断言已按实现拆分（路由段断言路由/503/400/409；步骤级码断言插件源码），未改实现。
- 派发词写 `name: 'net-tunnel'`：实际源码为 `const PLUGIN_NAME = 'net-tunnel'` + `name: PLUGIN_NAME`；断言同时验证常量与 `name:` 引用，未改实现。
- 派发词写 AC-26 缺 socket → `DOCKER_UNAVAILABLE`：实际 `fnos` 步在 Windows 平台检查先于 socket 检查，返回 `ok:true, skipped:true, reason:'UNSUPPORTED_PLATFORM'`（与设计 AC-26「Windows 平台运行时 → UNSUPPORTED_PLATFORM」一致）；断言按平台分支（本机 Win 验 UNSUPPORTED_PLATFORM，非 Win 分支断言 DOCKER_UNAVAILABLE）。
- AC-27 `BUSY` 与 AC-53 并发实测未做 HTTP 行为断言：根因同上，`lucky`/`onePanel` 凭据固定读真实根 `.env`、沙箱无法注入测试凭据，若向本地 mock 发送真实凭据会违背密钥约束。建议后续（另卡）评估给 `net-tunnel` 增加可注入的凭据/`.env` 根路径（或仅测试用的注入口），以便离线覆盖 AC-23/AC-27/AC-53 的 HTTP 行为；本卡仅做源码断言覆盖 `BUSY` 互斥与超时机制。
- 本卡 P1 沙箱沿用 P0 的 `mkdtempSync(join(tmpdir(), ...))` 模式（运行时临时目录由环境 `TMPDIR` 控制，工作台「运行」下落在项目 `.tmp/`）；本机手工执行时落在系统 Temp 并在断言结束后删除，与 P0 现状一致。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-012） |
| 2026-12-19 | doing → 实现+自测完成（待主控复核/收口） | `scripts/check.mjs` 末尾追加 `[FLOW-001 P1]` 16 条断言；`node scripts/check.mjs --offline` → 157/182、P1 16/16 PASS、P0 24/24 PASS、FAIL 集合同基线；未提交 |
