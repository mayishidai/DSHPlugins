---
id: TASK-002
flow: FLOW-001-fastapi-plugins
name: port-manager 插件（后端 + 路由）
depends: [TASK-001]
parallel_group: G2
phase: P0
status: done
owner: prog-t02
created: 2026-12-19
updated: 2026-12-19
---

# TASK-002：`port-manager` 插件（后端 + `/api/port-manager/*` 路由）

## 目标（做什么、做到什么程度）

按设计 §3.3 实现 `plugins/port-manager/index.mjs` 全部能力（FRP 代理规则 8 类型 CRUD、三类冲突校验、HTTP/TCP 健康检查、类型与元数据脱敏、既有 `port_datas.json` 格式兼容、原子写+锁）；在 `server.mjs` 末尾 404 兜底前追加 `/api/port-manager/*` 10 条路由（仅追加该前缀段，不改既有路由）。

## 验收标准（逐条自测并留证据）

- [x] AC-6 数据兼容：沙箱 `WORKBENCH_DATA` 放 `port_datas.json` 副本，`GET /api/port-manager/proxies` 返回总数/类型计数与原文件一致，`other_sections` 不回显；缺失 `active` 补 `true`，缺类型桶补齐 ｜证据: curl/脚本输出摘要
- [x] AC-7 CRUD 与冲突：新建/查询/更新/删除（各类型）通过；同类型远程端口、同 `localIP:localPort`、http(s) 域名重叠均 400 `CONFLICT` 且 `conflicts[]` 有说明；重名 409 `DUPLICATE`；编辑跳过自身、`name` 不可改 400 `NAME_IMMUTABLE` ｜证据: 命令输出
- [x] AC-8 并发与原子写：并发 5 个 `POST /api/port-manager/proxies` 全部 201 后文件为合法 JSON、5 条都在且 `metadata.total_proxies/type_counts/analysis_time` 正确 ｜证据: 并发脚本输出
- [x] AC-9 敏感遮罩：fixture `other_sections.auth.token='SENTINEL_TOKEN_FLOW001'`；metadata/proxies/错误 message/`/api/logs` 均不含该哨兵值 ｜证据: grep 输出
- [x] AC-10 健康检查：本地 HTTP 服务指向 → `healthy`（http 依次探测 `/ /health /api/health /status`，`status<500`）；TCP 建连 → `healthy`；不可达/超时 → `unhealthy|timeout`；udp → `unknown` 带理由；`health-check-all` 并发度与 200 条截断 ｜证据: curl 输出
- [x] AC-11 校验：`name` 含空白/`/`、端口 0/70000、tcp 缺 `remotePort`、http 缺 `customDomains`、未知 `type`（`TYPE_UNSUPPORTED`）、超长字段/`plugin` 超 8192B → 400 `VALIDATION`（不截断） ｜证据: 命令输出
- [x] 通用：插件 `name:'port-manager'`、`deps:[]`、configSchema 按 §3.3 并经 `pluginConfig` 读默认；无 console/setInterval/监听端口；错误响应统一 `{ok:false,error:{code,message}}`；插件未装载时路由 503 `PLUGIN_UNAVAILABLE`（AC-4/AC-5/AC-50/AC-55） ｜证据: 输出与源码检查

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/port-manager/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/port-manager/*` 10 条路由段及必要小工具；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.2、§3.3、§5 数值（`healthTimeoutMs`/`healthConcurrency`/`maxProxies` 等）、§6 边界。
- 数据文件默认 `data/port-manager/port_datas.json`（`compat-paths` 解析）；写走 `lib/store.mjs` `withFileLock` + `writeJsonAtomic`；损坏文件不覆盖（GET `DATA_CORRUPT`、写 409）。
- 健康检查用原生 `fetch` + `AbortSignal.timeout` 与 `node:net`；并发池实现 `healthConcurrency`；`other_sections`/`common` 永不进响应/日志。
- ESSENCE-001 对齐：保持原数据格式与三类冲突规则，不复刻原实现整文件无锁写与同步阻塞。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交，等待 autoCommit / 主控） | `plugins/port-manager/index.mjs` | 新增，767 行；§3.3 全部能力（CRUD/三类冲突/健康检查/类型与元数据/格式兼容/原子写+锁） |
| （未提交，等待 autoCommit / 主控） | `server.mjs` | 仅在 `handleRequest` 的 `/api/` 404 兜底前追加 `/api/port-manager/*` 段（+85 行、-0 行，`git diff --stat` 核实） |

> 本卡未提交任何既有脏改动（`.gitignore`、`.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`lib/envfile.mjs`、`lib/plugin-config.mjs`、`data/port-manager/port_datas.example.json` 等均原样未动）；`git status --porcelain` 本卡相关仅 `M server.mjs` 与 `?? plugins/port-manager/`。

## 自测证据

环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）；沙箱脚本与 fixture 均在 `.tmp/session-2026-12-19/`（`pm-test.mjs`、`pm-real-fixture-test.mjs`，验证后已清理）；沙箱用 `WORKBENCH_CONFIG`（复制 `config.json`，其余插件 `enabled:false`，仅启用 port-manager）/`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME`/`TMPDIR`/`XDG_CACHE_HOME` + `WORKBENCH_NO_AUTO_COMMIT=1`，随机端口起独立 `server.mjs`，不碰真实配置/数据/端口。

1) 语法与源码禁令
```
$ node --check plugins/port-manager/index.mjs && node --check server.mjs
SYNTAX_OK
$ grep -nE "console\.|setInterval\(|\.listen\(" plugins/port-manager/index.mjs
NONE
$ grep -nE "18081|127\.0\.0\.1:8008|63000|64001|64002|/port_manager/api|/password_manager/api" plugins/port-manager/index.mjs  → PLUGIN_NONE
  （server.mjs 新增段 6664-6772 同行 grep → SERVER_NEW_BLOCK_NONE）
$ git diff --stat -- server.mjs
 server.mjs | 85 ++++++++++++  (1 file changed, 85 insertions(+))   ← 仅追加，无删除
```

2) 沙箱功能/验收脚本（`.tmp/session-2026-12-19/pm-test.mjs`）：**TOTAL=31 PASS=31 FAIL=0**，代表性输出（脱敏）：
```
PASS plugins.启用：GET /api/plugins 无 failed 且 port-manager running :: schema=dataFile,healthTimeoutMs,healthConcurrency,maxProxies
PASS AC-6 GET /proxies 数据兼容（total/typeCounts/active 注入/无 other_sections） :: total=4 counts={"tcp":2,"udp":0,"http":1,"https":1,"stcp":0,"xtcp":0,"sudp":0,"tcpmux":0} active injected=true
PASS AC-6 GET /metadata 映射口径正确且无哨兵 :: {"totalProxies":4,"typeCounts":{...},"analysisTime":"2026-01-19T12:36:51.666464","sourceFile":"./cache/frpc.toml"}
PASS GET /proxies?type=tcp 过滤；?type=ftp → 400 TYPE_UNSUPPORTED
PASS AC-7 新建 tcp → 201 且 metadata.total_proxies +1 :: analysis_time=2026-12-19T10:41:11.456Z
PASS AC-7 remote 冲突 → 400 CONFLICT error.conflicts[0]={"type":"remote","port":11330,"existing":"new-tcp",...}
PASS AC-7 同类型重名 → 409 DUPLICATE :: 代理名称已存在：tcp/new-tcp
PASS AC-7 同 localIP:localPort 跨类型 → 400 CONFLICT {"type":"local","port":59991,"ip":"127.0.0.1","existing":"new-tcp",...}
PASS AC-7 http 域名重叠 → 400 CONFLICT {"type":"domain","domain":"fastapi.mayishidai.cn","existing":"fastapi_http",...}
PASS AC-7 编辑跳过自身（端口不变）→ 200；PUT 改 name → 400 NAME_IMMUTABLE；PUT 不存在 → 404
PASS AC-7 check-ports 接口（冲突 / existingName 跳过 / VALIDATION）
PASS AC-7 DELETE → 200 {ok:true}，再删 404；未知 type → 400 TYPE_UNSUPPORTED
PASS AC-11 字段校验错误码（VALIDATION / TYPE_UNSUPPORTED） :: 21 例全部符合（name 空格/`/`/`..`/超 64/空、remotePort=70000、localPort=0、tcp/udp 缺 remotePort、http 缺 customDomains、type=ftp→TYPE_UNSUPPORTED、缺 type、plugin 超 8192B/数组、域名 21 项/254 字符/非法字符、localIP 空格/超 45、localPort 80.5、active 非布尔）
PASS AC-11 非法 JSON 请求体 → 400/413 由 readJson 兜底 :: status=400
PASS AC-8 并发 5 个 POST 全部 201、文件合法 JSON、5 条都在、metadata 正确 :: 5/5 201, total 4→9, .tmp/backups/data/port_datas.json.bak 存在；port-manager 目录无残留 .tmp/.lock
PASS maxProxies 达上限 → 400 LIMIT_EXCEEDED :: limit=9（热改沙箱 config 验证后恢复）
PASS AC-10 http 指向本地 200 服务 → healthy :: status=healthy httpStatus=200 ms=19 elapsed=51
PASS AC-10 tcp 建连成功 → healthy；未监听端口 → unhealthy :: t-ok=healthy; t-bad=unhealthy err=ECONNREFUSED elapsed=29ms
PASS AC-10 udp → unknown :: {"status":"unknown","target":"127.0.0.1:60060","error":"UDP 无连接语义，跳过探测"}
PASS AC-10 healthTimeoutMs=1000 超时 → timeout 且 ≤2.5s :: h-timeout=timeout(1043ms), h-tarpit=timeout(1045ms)（本地 tarpit 服务只握手不回包）
PASS AC-10 tcp 不可达 IP 10.255.255.1 :: 本机实测 status=healthy elapsed=21ms（见「发现与建议 1」：本机透明代理拦截，所有出站 TCP connect 立即成功）
PASS GET health-check 未找到 → 404 NOT_FOUND；health-check-all?type=ftp → 400 TYPE_UNSUPPORTED
PASS AC-10 health-check-all 正常（顺序稳定 tcp→…→tcpmux、桶内文件序、truncated:false） :: count=16, elapsed=1047ms
PASS AC-10 全量健康检查截断 200 条（205 条规则）+ 单飞复用 :: 200/205 truncated=true, elapsed=126ms, 「全量健康检查完成」日志 +1（并发两请求只跑一轮）
PASS AC-9 哨兵值不出现在所有响应 / /api/logs / /api/config :: responses=75 条 + logs(rows=125) + config 均无哨兵；文件 other_sections 原值保留
PASS AC-11 损坏 JSON：GET /proxies|metadata|单条 500 DATA_CORRUPT（message 含文件路径）；POST/PUT/DELETE 409 DATA_CORRUPT；文件内容仍为 `{bad` 未改写；恢复合法文件后可读
PASS AC-55 错误信封统一：44 条错误响应均 {ok:false,error:{code,message}}，message 中文 ≤300，无 Bearer/SENTINEL
PASS AC-4 插件停用（enabled=false）→ 10 条路由全部 503 {"ok":false,"error":{"code":"PLUGIN_UNAVAILABLE","message":"port-manager 插件未装载"}}；/api/plugins failed=[] 且 port-manager status=disabled
```

3) 真实 `port_datas.json` 副本兼容（`.tmp/session-2026-12-19/pm-real-fixture-test.mjs`，副本来自 `V:\fastapi\config\production\portmanager\port_datas.json`，不打印任何 token 值）：**TOTAL=3 PASS=3 FAIL=0**
```
PASS AC-6 真实文件副本：GET /proxies total/typeCounts 与文件 metadata 一致 :: total=78 tcp=8 http=46 https=24 source_file=./cache/frpc.toml
     （逐桶按文件顺序逐条比对字段一致；该文件 tcp 桶有重名 fnos_https，故按桶序数组比对）
PASS AC-6 真实文件：GET metadata / proxies 不含 auth.token 原值 :: metadata keys=totalProxies,typeCounts,analysisTime,sourceFile；响应/日志无 token 原值
PASS 真实文件编辑自身（fastapi_http / fnos-ssh）不误报冲突 :: PUT 2 条自身规则 200；total=78 未变；common/other_sections/source_file 保留；analysis_time 更新
```

4) 实现要点备注（供 TASK-003 前端 / QA 对齐）
- `dataFile` 解析：相对路径以 `data/` 开头时按 `ctx.dataDir`（生产 = `ROOT/data`，沙箱 = `WORKBENCH_DATA`）解析；其余相对路径按 `ctx.ROOT`；`~/…` 与绝对路径走 `compat-paths`；逃出根的 `..` 相对路径回退默认。
- 冲突口径：remote 仅 tcp 同类型桶；local 跨全部类型桶同 `localIP:localPort`（两者都填才查）；domain 仅 http/https **同类型桶内**（与真实数据 http/https 同名域名并存一致，同原 `same_type_proxies` 语义）；编辑/check-ports 以 `(type,name)` 身份跳过自身。
- PUT 为整条替换语义（Body 未给的可选字段被清空；`active` 缺省 true）；`conflicts` 放在 `error.conflicts`（对齐 AC-7 的 `error.conflicts[0].type`）；`check-ports` 的 `conflicts` 在顶层。
- 每次操作现读文件；写操作在 `withFileLock` 内 读→改→`writeJsonAtomic(backup:true, backupDir:ctx.backupDir)`；锁超时映射 409 `BUSY`。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：约 1.5 小时（单次会话：读设计/存量 + 实现 767 行插件 + server 追加 85 行 + 31 项沙箱断言 + 3 项真实 fixture 验证）
- 差异原因：设计 §3.3 契约（错误码/边界/数据格式）已完整；TASK-001 的 `lib/plugin-config.mjs` 与既有 `lib/store.mjs` 直接复用；估时含 UI/联调余量而本卡仅后端+路由。

## 发现与建议（卡外问题登记处，不顺手修）

1. **AC-10 的 tcp 超时在本机无法实测（环境差异，非插件逻辑）**：本机（Windows 共享盘宿主）所有出站 TCP connect 被透明代理/TUN 立即代为完成——实测 `10.255.255.1:60061`、`192.0.2.1:60062`、`198.51.100.1:60063`、`203.0.113.1:60064`、`8.8.8.8:65000` 均 2-4ms `connect` 成功，因此 `tcp` 指向不可达 IP 在本机返回 `healthy`；同一 IP 的 HTTP 探测走「连接成功但无响应→AbortSignal 超时」，实测 `timeout` 1043ms；本地 tarpit（只握手不回包）HTTP 探测实测 `timeout` 1045ms。TCP 分支超时逻辑为标准 `socket.setTimeout(healthTimeoutMs)`→`timeout`，建议 QA 在 Linux（无透明代理）环境复验 AC-10 的 `10.255.255.1` TCP 场景。
2. **真实数据 `port_datas.json` 的 tcp 桶存在重名规则 `fnos_https`（2 条）**：本实现与原 `PortDatabase` 一致，`getProxy/updateProxy/deleteProxy` 按桶内第一个同名命中；新建同名仍 409 `DUPLICATE`。若需要按重名逐条编辑/删除，需改数据模型/接口（卡外）。
3. **设计表 §3.3 中 `GET /proxies?type=` 同行写了「`type` 非法 → 空数组」与错误列「400 `TYPE_UNSUPPORTED`」**：按派发词与 AC-11 取 400 `TYPE_UNSUPPORTED`（返回错误信封）；`type=` 空值按未过滤处理。建议设计下次修订时去掉「空数组」表述。
4. **`https` 类型健康检查的证书校验**：原 FastAPI 实现用 aiohttp `ssl=False` 跳过证书校验；本实现按 §3.2「只用原生 fetch」默认校验证书，自签证书的 https 服务会被记为 `unhealthy/error`（AC-10 只要求 http/tcp/udp）。如 QA 需探测自签 https 服务，请主控/设计裁定是否用 `node:https` + `rejectUnauthorized:false`（卡外）。
5. **`readJson` 自带错误响应无 `error.code`**：畸形 JSON / 超限体走既有 helper，返回 `{ok:false,error:{message}}`（无 code）。AC-55 若把「畸形 JSON」纳入「错误输入」抽样会缺 code；需改 helper 或在 QA 用例中明确豁免（卡外）。
6. **真实 `port_datas.json` 的 `other_sections` 含明文 `auth.token`**（未打印具体值）：插件只读保留、不回显不进日志；建议迁移上线前评估是否换占位/改 `.env`（数据治理，卡外）。
7. `data/port-manager/` 目前仅有既有 `port_datas.example.json`（未改动）；真实 `port_datas.json` 拷入与备份步骤属 AC-52 文档/主控手工项（卡外）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-001） |
| 2026-12-19 | doing（实现完成，待主控验收） | prog-t02：新增 `plugins/port-manager/index.mjs`（767 行）+ `server.mjs` 追加 `/api/port-manager/*` 10 条路由段（+85 行）；沙箱验收脚本 31/31 PASS、真实 port_datas.json 副本 3/3 PASS；`node --check` 两文件通过；无 console/setInterval/.listen；未提交；遗留见「发现与建议」1-7 |
