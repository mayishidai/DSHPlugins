---
id: TASK-003
flow: FLOW-001-fastapi-plugins
name: port-panel 插件（后端 + 路由）
depends: [TASK-002]
parallel_group: G2
phase: P0
status: done
owner: prog-t03
created: 2026-12-19
updated: 2026-12-19
---

# TASK-003：`port-panel` 插件（后端 + `/api/port-panel/*` 路由）

## 目标（做什么、做到什么程度）

按设计 §3.4 实现 `plugins/port-panel/index.mjs`：解析 `procPath` 下 `/proc/net/{tcp,tcp6,udp,udp6}`、inode→pid、`comm`/`Uid`、`/etc/services` 注解、`/host/proc` 合并去重；缓存 + 单飞；环境降级不抛错。在 `server.mjs` 追加 `/api/port-panel/ports` 1 条路由（`?refresh=1`），不修改既有 `scanListeningPorts` 与 `/api/projects/ports*`。

## 验收标准（逐条自测并留证据）

- [x] AC-12 正常扫描：Linux 沙箱 `GET /api/port-panel/ports` 200、`ok:true`、`available:true`、`sources` 含 `/proc`、`count===ports.length`、字段齐全（`protocol/family/port/address/state/pid/process/uid/inode/service/source`）、按 port 升序 ｜证据: 沙箱输出（Windows 用等价 `/proc/net/*` fixture 验全部解析/字段/排序/去重，见自测证据 B；⚠️ 真实 `/proc`、本机随机端口、fd→pid 符号链接本机无法构造，留待 Linux 沙箱 QA 复验）
- [x] AC-13 降级：`procPath` 指向不存在目录 → HTTP 200 `{ok:true,available:false,reason:'NO_PROC',count:0,ports:[]}`；权限不足/读失败 → `PROC_UNREADABLE`；可读但 0 行 → `available:true` + `EMPTY` 语义按设计；不抛 500 ｜证据: 配置沙箱输出（A/E/F/G）
- [x] AC-14 缓存与单飞：`cacheMs=3000` 连续两次（无 refresh）返回相同 `at`；并发 5 次返回 `at`/`count` 完全一致；`refresh=1` 的 `at` 严格更大 ｜证据: 并发输出（H1–H6）
- [x] AC-15 截断：`maxRows=100`（小于实际行数时）`count===100` 且 `truncated===true`；恢复 2000 且行数不足时 `truncated===false`；`maxPids` 截断置 `truncated:true` ｜证据: 输出（I1–I5、J1–J2）
- [x] 通用：`name:'port-panel'`、`deps:[]`、configSchema 按 §3.4、`pluginConfig` 读默认；无 console/setInterval/监听端口；插件缺位路由 503（AC-4/AC-5/AC-50/AC-55） ｜证据: 源码/输出（direct.mjs D1–D21、AC-4 实例 38918）
- [x] 不修改既有 `server.mjs:601-637` 与 `/api/projects/ports*` 行为（`git diff` 检查） ｜证据: diff 输出（server.mjs `104 0`，单 hunk，0 删除；含 TASK-002 既有未提交段，本卡仅追加 6749–6766 共 18 行）

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/port-panel/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/port-panel/*` 路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.4、§5 数值（`cacheMs`/`maxRows`/`maxPids`/`includeHostProc` 等）、§6 降级。
- 解析算法对齐原 `app/port_panel/port_scan.py`（十六进制小端 IPv4/IPv6、状态码映射、inode→pid、`/etc/services`），但 Node 原生 `fs/promises` 实现、不引 psutil。
- 只读无持久化；`includeHostProc` 读不到宿主只记 `sources` 不含 `/host/proc`，不影响 `available`。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（依派发词不自行 commit） | `plugins/port-panel/index.mjs`（新增，553 行） | `port-panel` 插件：`scan({force}?)` / `available()`；configSchema 7 字段；`pluginConfig` 合并默认；单飞 + 缓存；`/proc` 与 `/host/proc` 解析合并去重、`/etc/services` 注解、`port` 升序、`maxRows`/`maxPids` 截断；仅 `ctx.log` |
| —（同上） | `server.mjs`（仅追加 6749–6766，共 18 行） | `GET /api/port-panel/ports?refresh=1`；缺位 503 `PLUGIN_UNAVAILABLE`；成功恒 200；未知子路径/方法 404 `NOT_FOUND`；位于 `/api/` 404 兜底之前，未改 port-manager 段与既有路由 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-003-port-panel.md` | 本卡回填（自测证据/变更/发现/状态日志） |

## 自测证据

环境：Windows 本机，Node v22.23.2（`/c/Install/node-portable/node`）；沙箱 `.tmp/session-2026-12-19/`（`WORKBENCH_CONFIG`/`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME`/`TMPDIR`/`XDG_CACHE_HOME` 全部指向沙箱，config.json 为副本）；沙箱进程与临时文件已清理。

### 1. 静态检查

```
$ node --check plugins/port-panel/index.mjs   → exit 0
$ node --check server.mjs                     → exit 0
$ grep -nE "console\.|setInterval\(|\.listen\(" plugins/port-panel/index.mjs → 无命中（exit 1）
$ git diff --numstat -- server.mjs            → 104  0  server.mjs
$ git diff -- server.mjs | grep -c '^-[^-]'   → 0
$ git diff -- server.mjs | grep '^@@'         → @@ -6661,6 +6661,110 @@（单 hunk，无删除）
```
说明：`104` 含 TASK-002 既有未提交的 `/api/port-manager/*` 段（约 86 行）+ 本卡追加 18 行；`server.mjs:601-637` 的 `scanListeningPorts` 与 `/api/projects/ports*` 零改动。

### 2. 沙箱 HTTP（实例 1：随机端口 38917，默认配置副本）

默认配置（Windows 无 `/proc`，AC-13 降级）：
```
GET /api/port-panel/ports → HTTP 200
{"ok":true,"available":false,"reason":"NO_PROC","count":0,"ports":[],"sources":[],"truncated":false,"at":1797677834183}
```
`GET /api/plugins`：`failed: []`，`port-panel`：`running:true, status:"running"`，`values` 为 schema 默认（procPath `/proc` 等）。

fixture 扫描（`procPath→fixtures/proc`、`hostProcPath→fixtures/hostproc`、`servicesFile→fixtures/services`；tcp/tcp6/udp/udp6 各含 header + 数据行：IPv4 小端、IPv6 四字小端 `2001:db8:1234:1000::1` / `::` / `::ffff:127.0.0.1`、状态 0A/01、inode；host 含 1 条与主源同 key 的重复行 + 1 条新行 9000）：
```
HTTP 200 {"ok":true,"available":true,"count":9,"sources":["<沙箱>/fixtures/proc","<沙箱>/fixtures/hostproc"],"truncated":false,"at":<number>}
ports[0] {"protocol":"udp","family":4,"port":53,"address":"0.0.0.0","state":"UDP","pid":null,"process":"","uid":null,"inode":"50001","service":"domain","source":"<沙箱>/fixtures/proc"}
ports[1] {"protocol":"tcp","family":4,"port":80,"address":"0.0.0.0","state":"LISTEN","pid":null,"process":"","uid":null,"inode":"10002","service":"http","source":".../proc"}
ports[2] {"protocol":"tcp6","family":6,"port":443,"address":"::","state":"LISTEN",...,"inode":"20002","service":"https","source":".../proc"}
其余：546 udp6 "::" UDP / 8080 tcp 127.0.0.1 LISTEN / 8080 tcp 127.0.0.1 ESTABLISHED / 8081 tcp6 2001:db8:1234:1000::1 / 8082 tcp6 ::ffff:127.0.0.1 / 9000 tcp 127.0.0.1 LISTEN（source=host fixture）
```
`verify.mjs` 47 项断言全绿（`SUMMARY pass=47 fail=0`）：
- A1–A7：NO_PROC 200 信封（含 `at` 为 number、`sources:[]`、`truncated:false`）；
- B1–B10：9 行 = 去重后（原 11 行：同文件 1 条重复 + host 1 条同 key 均被去重）；11 个字段齐全且类型稳定；按 port 升序；`sources` 含两个来源；
- C1–C2：`includeHostProc=false` → 8 行，`sources` 仅 `[proc]`，无 host 行 9000；
- D1：`hostProcPath` 不存在 → `available:true`、8 行、`sources` 仅 `[proc]`（宿主缺失不影响）；
- E1–E2：仅表头的 `net/tcp` → `available:true, reason:"EMPTY", count:0`、`sources:[proc-empty]`；
- F1：目录存在但无 `net/`（4 个 net/* 全失败）→ 200 `available:false, reason:"PROC_UNREADABLE", sources:[]`；
- G1：`procPath` 指向普通文件 → 200 `NO_PROC`；
- H1/H1b：`cacheMs=3000` 连续两次（间隔 120ms）`at` 相同、`count` 相同；
- H2–H3：`cacheMs=0` 时 `Promise.all` 并发 5 次 `?refresh=1`：5 个 `at` 完全一致、5 个 `count` 全为 9（单飞共享同一次扫描）；
- H4：`cacheMs=0` 之后非强制请求得到更晚的 `at`（未缓存陈旧结果）；
- H5–H6：缓存命中同 `at`；`?refresh=1` 的 `at` 严格大于缓存值；
- I1–I3：`maxRows=100`（120 行 fixture）→ `count===100, truncated===true`，取端口最小前 100（3000..3099）且升序；
- I4：`maxRows=2000` → `count===120, truncated===false`；
- I5：`maxRows=50` 被 `pluginConfig` 钳到 min 100 → `count===100, truncated===true`；
- J1–J2：`maxPids=100`（fixture 105 个数字 pid 目录，无 fd 链接）→ `truncated===true, count===1`，行保留 `pid:null/process:""`；
- K1：`GET /api/port-panel/unknown` → 404 `{"ok":false,"error":{"code":"NOT_FOUND","message":"未知接口: /api/port-panel/unknown"}}`；`POST /api/port-panel/ports` → 404 同信封。

### 3. 插件直连单测（`direct.mjs`，mock ctx，21 项全绿 `pass=21 fail=0`）

- D1–D9：`name==='port-panel'`、`description` 长度 0<len≤120、`version==='1.0.0'`、`deps:[]`、configSchema 键序 `includeHostProc/procPath/hostProcPath/servicesFile/cacheMs/maxRows/maxPids` 与默认值/`min`/`max`/`step`、`setup` 返回 `{scan, available}`、`teardown` 为函数；
- D10–D11：`plugins['port-panel']` 缺省时 `pluginConfig` 合并默认 → `NO_PROC` 不抛错；`available()` → `{available:false, reason:'NO_PROC'}`；
- D12–D13：fixture → 9 行、无 `reason` 键；`available()` → `{available:true, reason:null}`；
- D14–D15：畸形配置（`procPath:12345`、`hostProcPath:{bad:true}`、`servicesFile:[]`、`cacheMs:'abc'`、`maxRows:999999`、`maxPids:-5`、`includeHostProc:'yes'`）不抛错、回退/钳制；
- D16–D17：`scan()` / `scan(null)` 不抛错；
- D18–D19：直连缓存同 `at`；`force:true` 的 `at` 严格更大；
- D20–D21：全程只走 `ctx.log`，级别仅 `info`/`warn`（无 `error`），meta 无 `password|token|authorization|secret` 字段。

### 4. AC-4 插件缺位（实例 2：随机端口 38918，沙箱 config `plugins['port-panel']={enabled:false}`，独立 data2/tmp2/home2/cache2）

```
GET /api/port-panel/ports → HTTP 503
{"ok":false,"error":{"code":"PLUGIN_UNAVAILABLE","message":"port-panel 插件未装载"}}
GET /api/plugins → failed: []；port-panel: enabled:false, running:false, status:"disabled", reason:"disabled"
```

### 5. 日志 / 脱敏 / 只读检查

- `GET /api/logs?limit=300`：提到 `port-panel` 的 20 条，级别仅 `info`（`plugin loaded` 与 `port-panel 扫描完成`），无 `error`/`warn`；全量日志敏感匹配（`SENTINEL`/`Bearer `/`authorization`）0 命中；本插件无密钥/口令。
- 插件只 import `node:fs/promises` 的 `readFile/readdir/readlink/stat`、`node:path` 的 `join`、`lib/plugin-config.mjs`；无写文件 API、无 `data/` 写入、无 `config.json` 写入。
- `git status --porcelain`：本卡只新增 `plugins/port-panel/`（+ `server.mjs` 追加 + 本卡）；真实 `data/` 无本卡改动（`data/port-manager/` 为 TASK-002 既有未提交）；`.tmp/session-2026-12-19/` 已整体删除；`public/styles.css` 改动属并行卡，非本卡。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 1.5h（单次会话：读设计/原实现 → 实现 → 沙箱 fixture 验证 → 回填）

## 发现与建议（卡外问题登记处，不顺手修）

- **Windows 验证盲区**：本机无法创建 fd 符号链接（`ln -s` 需权限），`socket:[inode]`→pid 与 `comm`/`status`（Name/Uid）读取分支未在真机 fixture 触发（代码按原 `port_scan.py:106-171` 对齐）；已用 105 个 pid 目录验证 `maxPids` 截断与 `pid:null` 降级。建议 QA 在 Linux 沙箱补 AC-12 真机验证（含工作台自身随机端口与 `pid/process/uid`）。
- **字段类型决策（设计未逐字段标类型，TASK-006/QA 请按此对齐）**：`protocol` ∈ `'tcp'|'tcp6'|'udp'|'udp6'`；`family` 数字 `4|6`；`at` 为 epoch 毫秒数字（`refresh=1` 保证严格递增：同一毫秒内也 +1；`new Date(at)` 直接用）；`pid`/`uid`/`service` 未知为 `null`；`process` 未知为 `''`（对齐 03-art-design「空 → —」）；`inode` 为字符串（`/proc/net/*` 原样，缺失 `''`）；UDP 行 `state` 固定 `'UDP'`、TCP 未知状态码回退原始 hex 串（均对齐原实现）。
- **`sources`/`source` 取值**：用配置的路径字符串（去尾斜杠），默认配置下即 `'/proc'`、`'/host/proc'`；fixture 场景即 fixture 路径（AC-12 的 `sources` 含 `/proc` 在 Linux 默认配置下成立）。
- **`EMPTY` 语义**：可读但 0 行时 `available:true, reason:'EMPTY'`，`sources` 含成功读取的 proc 路径；`NO_PROC`/`PROC_UNREADABLE` 时 `sources:[]`、`available:false`。`UNSUPPORTED` 仅未知异常（本机未触发）。建议 QA 用例按此断言。
- **`available()` 返回形态**：设计只写「`available()`」，实现为 `async () => ({available, reason})`（轻量探测 procPath + 读一次 net/*，不做完整扫描）；当前无路由消费，供页面/后续模块/单测直连用。
- **404 信封差异**：`/api/port-panel/*` 段内未知子路径/方法返回 404 `{ok:false,error:{code:'NOT_FOUND',message}}`，与其它 `/api/` 路由的通用 404 `{ok:false,error:{message}}`（无 `code`）略不同，为满足 AC-55 信封一致；若主控认为应统一，可在 TASK-009 处理。
- **check.mjs**：按派发词未运行 `npm run check:offline`（UNC 下 cmd.exe 失败）与 `node scripts/check.mjs --offline`（既有环境失败 113/138，非本卡门禁）；未改任何既有断言。建议 TASK-009 把本卡 fixture 用例（A–K）纳入离线检查组。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-002：server.mjs 串行） |
| 2026-12-19 | doing（实现完成，待主控流转） | prog-t03：新增 `plugins/port-panel/index.mjs`（553 行）+ `server.mjs` 追加 `/api/port-panel/*`（6749–6766）；沙箱 HTTP 47 项 + 直连 21 项断言全绿，AC-4 503 验证；证据见上 |
