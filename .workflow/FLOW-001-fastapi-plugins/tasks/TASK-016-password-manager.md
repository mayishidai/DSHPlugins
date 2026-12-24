---
id: TASK-016
flow: FLOW-001-fastapi-plugins
name: password-manager 插件主体 + 路由
depends: [TASK-014, TASK-015]
parallel_group: G10
phase: P2
status: done
owner: prog-t16
created: 2026-12-19
updated: 2026-12-19
---

# TASK-016：`password-manager` 插件主体 + `/api/password-manager/*` 路由

## 目标（做什么、做到什么程度）

按设计 §3.7 实现 `plugins/password-manager/index.mjs`（`name:'password-manager'`、`deps:[]`、configSchema `dbFile` 默认 `data/password-manager/vault.db`、`sessionTtlSeconds` 默认 43200/300–604800；`setup` 探测 `node:sqlite` 并返回 `{available,...}` API；方法 `status/setup/unlock/lock/listGroups/createGroup/updateGroup/deleteGroup/listItems/getItem/createItem/updateItem/deleteItem/listItemsForMcp/revealItemForMcp/refreshSession` 等；setup 门禁读 `.env` `PASSWORD_MANAGER_MASTER_PASSWORD`；鉴权顺序 503→401→428；热备份（VACUUM INTO + 备份间隔/份数）；`scheduler.register({id:'passwordManager.sessionSweep', every:300000, tier:'low', timeout:5000})`；`teardown` 清会话/主密钥并关闭 DB）；在 `server.mjs` 末尾追加 `/api/password-manager/*` 17 条路由（表见设计 §3.7；含 `session/refresh`），响应统一信封，明文只在 reveal 端点返回，日志/错误不含敏感值。

## 验收标准（逐条自测并留证据）

- [x] AC-28 运行时就绪：目标机 `GET /api/password-manager/readyz` 200 `{ok:true,ready:true,runtime:{sqlite:true}}`（降级分支保留防御：不可用时 503 `NOT_READY`/`NODE_SQLITE_UNAVAILABLE`，healthz 200，groups 503，插件 catalog 仍 running）｜证据: curl 输出
- [x] AC-29 全流程：setup 201 → 重复 setup 409 `ALREADY_CONFIGURED` → 错误密码 unlock 401 `BAD_PASSWORD` → 正确 unlock 200 → 分组/条目 CRUD、列表无 `value`、reveal 返回明文、update name 保持值、lock 后旧 token 访问 401 `UNAUTHORIZED`、无 Bearer 401、DELETE 200 ｜证据: 命令输出
- [x] AC-30/AC-31：写入后 `vault.db` meta 三键/信封格式/列名 `metrica` 符合；真实库三件套（TASK-014）启动解锁、分组条目数与源一致（AC-31 由 QA/主控在 G5 前配合执行；本卡自测至少 `readyz`+`unlock`）｜证据: 脱敏输出/交接 QA
- [x] AC-32 门禁与校验：无 `.env` 主密码 → setup 403 `SETUP_LOCKED`；不匹配 → 403 `FORBIDDEN`；主密码 7 位 → 400 `WEAK_PASSWORD`；分组/条目重名 409；`value` 8193B / `metrica` 2048B → 400 `VALIDATION` 且不落库 ｜证据: 命令输出
- [x] AC-33② HTTP：`session/refresh` 新 `expiresAt` 严格增大；重启沙箱进程后旧 token 401、`readyz.unlocked===false` ｜证据: 输出
- [x] AC-35/AC-55：测试哨兵明文/测试主密码不出现在 `/api/logs`、stdout/stderr、错误响应、GET 响应（除 reveal）；统一错误信封；无 console/setInterval/监听端口；缺位路由 503 `PLUGIN_UNAVAILABLE`；`teardown` 注销 job/清内存 ｜证据: grep/输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/password-manager/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/password-manager/*` 17 条路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.7 全节（接口表/字段限制/鉴权顺序/备份/调度）、§5、§6、§10；依赖 TASK-015 模块与 TASK-014 数据/环境。
- 路由层只做解析/鉴权头提取/响应映射；业务错由插件返回 `{ok:false,error:{code,message}}`；`readJson` 限制请求体大小；HEAD 无、只按设计方法。
- 主密钥只在内存；lock/teardown 清会话并置空/清零 key；备份失败不阻断写入但记 warn；不打印主密码/明文/密文/Authorization。
- 不实现 MCP 进程或其它监听端口（MCP 只读能力由 TASK-017 插件方法暴露）。
- 落地实现（`plugins/password-manager/index.mjs`，全部状态在 `setup(ctx)` 闭包内，模块级只在 `activeTeardown` 登记卸载闭包供加载器无参 `teardown()` 调用）：
  - `configSchema`：`dbFile`（text，default `data/password-manager/vault.db`；相对按 `ctx.ROOT`，`data/` 开头按 `ctx.dataDir`=WORKBENCH_DATA，支持 `~/` 与绝对路径，防 `..` 逃逸）；`sessionTtlSeconds`（number，default 43200，min 300 / max 604800 / step 60，经 `pluginConfig` 钳制）。
  - `setup(ctx)`（async、不抛错）：`sqliteAvailable()` → `openDatabase({dbFile})` + `getMeta('kdf_salt')` 初始化 `configured`；失败返回 `available:false, reason:'NODE_SQLITE_UNAVAILABLE'|'DB_OPEN_FAILED'` 的降级 API（业务方法统一 `{ok:false,error:{code:'RUNTIME_UNAVAILABLE',message}}`，`healthz()` 仍 `{ok:true,status:'ok'}`，`readyz()` 503 `NOT_READY`+`reason`，`status()` 带 `reason`）；注册 `scheduler.register({id:'passwordManager.sessionSweep', every:300000, tier:'low', timeout:5000, run:()=>sessions.sweep()})`（注册失败只 warn 不影响 setup）。
  - 鉴权/顺序：`authorize(headerValue)` 先 `available`（503）→ Bearer 提取/`sessions.verify`（401 `UNAUTHORIZED`）；需要主密钥的方法（reveal/getItemValue/createItem/含 value 的 updateItem/revealItemForMcp）再校验 `masterKey`（428 `VAULT_LOCKED`）。password-manager 路由 Bearer **仅接受 unlock session token**（不兼容旧 FastAPI `MCP_BACKEND_TOKEN`，按设计 §3.7 第 309 行与 DECISION-003 §4；MCP token 归 `password-mcp` 插件）。
  - `setup(password)` 检查顺序：`available` 503 → `VALIDATION`（非字符串/空/`>256`）→ `WEAK_PASSWORD`（1–7 位）→ `.env` `PASSWORD_MANAGER_MASTER_PASSWORD` 门禁（缺失 403 `SETUP_LOCKED`、`constantTimeEquals` 不匹配 403 `FORBIDDEN`）→ `getMeta('kdf_salt')` 存在 409 `ALREADY_CONFIGURED` → 生成 `kdf_salt`(16B b64url)/`challenge`(32B b64url)/`master_verifier=encrypt(challenge,key)`（无 AAD），在 `db.runSerial` 单事务 `BEGIN IMMEDIATE…COMMIT` 写三 meta（失败 `ROLLBACK` 并清零派生 key）→ 主密钥驻内存、`sessions.mint()` → 201 `{configured:true,session:{token,expiresAt,ttlMs}}`。
  - `unlock(password)`：校验与 setup 相同（非字符串/空/>256 → 400 `VALIDATION`，1–7 位 → 400 `WEAK_PASSWORD`）→ `kdf_salt` 缺失 409 `NOT_CONFIGURED` → `deriveMasterKey` + `decrypt(verifier)` + `constantTimeEquals(decrypted, challenge)`，任何解密失败/不匹配 401 `BAD_PASSWORD`（失败路径立即 `key.fill(0)`）→ 成功替换主密钥（旧 key 先清零）、mint session → 200 `{unlocked:true,session:{…}}`。**不沿用旧 FastAPI 用 env 主密码兜底替换请求 password 的行为**（否则 AC-29 错密码 401 无法成立；`.env` 主密码只作 setup 门禁）。
  - `lock(options)`：可选 `{token}` 先 `revoke` 再 `sessions.clear()`、`masterKey.fill(0)` 置空；幂等；返回 `{locked:true}`。`teardown()`：注销 job、`sessions.clear()`、key 清零、`db.close()`、置 `available:false`（幂等、不抛错）。
  - 认证类（setup/unlock/lock）走 promise 链串行队列（同刻只跑一次 scrypt）；所有方法兜底 catch 返回信封，不向路由抛异常。
  - 分组/条目：字段校验（`VALIDATION`，不截断）：分组名 1–64（空白串拒）、描述 ≤500 或 null；条目名 1–100、`value` 必须为非空字符串且 UTF-8 字节 ≤8192（空串拒绝：`encrypt('')` 生成双方均判 `CRYPTO_MALFORMED` 的 `v1:<iv>..<tag>` 信封，TASK-015 已记录）、`metrica` 为字符串或 null 且 UTF-8 字节 ≤2048；未知键（分组/条目创建与更新）→ 400 `VALIDATION`；`PUT groups/:id` 仅接受 `{name?,description?}`（`description:null` 清空）；条目加密 AAD 固定 `aadForItemId(itemId)`，update 保持原 id → AAD 不变；创建 item 用 `randomUUID()` 预生成 id 再加密写入。
  - 错误映射：`db.mjs` 的 `ServiceError` 透传 `NOT_FOUND`/`GROUP_NOT_FOUND`(404)、`GROUP_NAME_CONFLICT`/`ITEM_NAME_CONFLICT`(409)，`DB_CLOSED`/`NODE_SQLITE_UNAVAILABLE`/`DB_OPEN_FAILED` 归 `RUNTIME_UNAVAILABLE`(503)，其余 `INTERNAL`(500)；条目解密 `CRYPTO_AUTH_FAILED` → 500「条目值解密失败（数据被改动或不属于该条目）」、`CRYPTO_MALFORMED` → 500「条目密文格式无效」。HTTP 状态映射集中在 `server.mjs` 路由段（错误体只含 `{code,message}`，不含 `status` 字段，满足 AC-55 信封）；`message` 统一截断 ≤300 字符，不含主密码/token/Authorization/明文/密文。
  - 热备份（`maybeBackup()`，在 setup 写 meta 及分组/条目写操作之前调用）：`existsSync(db.dbFile)` 且距 `lastBackupAt` ≥300000ms 时，`mkdirSync(ctx.backupDir)` → `db.runSerial(raw => raw.prepare('VACUUM INTO ?').run(tmpPath))`（Node v22.23.2 参数化实测可用；保留字符串字面量兜底）→ `renameSync` 到 `vault-<yyyymmdd-hhmmss>.db`（本地时间）→ 只保留最新 10 份（文件名正则 `^vault-\d{8}-\d{6}\.db$` 升序删旧）；失败只 `log('warn', …)` 不阻断写入；`lastBackupAt` 在尝试时更新（失败同样节流 300s）。
  - 供 TASK-017 的契约：`listItemsForMcp()` → `{ok:true, items:[{id,groupId,name,metrica,hasValue:true,createdAt,updatedAt}]}`（永不含 value）；`revealItemForMcp(id)` → `{ok:true, item:{…同一视图, value}}`（内部先查解锁态，未解锁 `{ok:false,error:{code:'VAULT_LOCKED'}}`，不存在 `NOT_FOUND`，解密失败 `CRYPTO_AUTH_FAILED`/`CRYPTO_MALFORMED`，与 `getItem(id,{reveal:true})` 同形）；`status()` 返回普通对象 `{available, reason?, configured, unlocked, runtime:{sqlite:boolean}}`；`authorize(header)` → `{ok:true, token}` 或 `{ok:false,error}`；`refreshSession(token)` → `{ok:true, session:{expiresAt,ttlMs}}`；`healthz()` → `{ok:true,status:'ok'}`；`readyz()` → `{ok:true,ready:true,configured,unlocked,runtime}` 或 503 `{ok:false,error:{code:'NOT_READY',message},ready:false,configured,unlocked,runtime,reason}`（未配置时 `reason:'NOT_CONFIGURED'`）。
  - `server.mjs` 追加段（L6946–L7121，共 176 行，位于 net-tunnel 段之后、`/api/` 404 兜底之前）：17 条路由（healthz、readyz、auth/setup、auth/unlock、auth/lock、session/refresh、groups GET/POST、groups/:id/items GET/POST、groups/:id PUT/DELETE、items GET、items/:id/value GET、items/:id GET/PUT/DELETE）；插件缺位 503 `PLUGIN_UNAVAILABLE`；`readJson` 限制 16KB（auth/groups）/64KB（items，容纳 8192B 值 JSON 转义）；路径参数 `decodeURIComponent` 失败 400 `VALIDATION`；未知子路径 404 `NOT_FOUND`；`GET items/:id` 的 `reveal` 仅 `true|1`（大小写不敏感）生效。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未手动提交（项目 autoCommit 开启，commit sha 待主控/自动提交回填） | `plugins/password-manager/index.mjs`（新增，1065 行） | `password-manager` 插件主体：configSchema、setup 探测/降级、setup/unlock/lock（`.env` 门禁+常时比较+内存主密钥+会话）、分组/条目 CRUD+reveal、authorize/refreshSession、listItemsForMcp/revealItemForMcp、VACUUM INTO 热备份、sessionSweep 调度、teardown |
| 同上 | `server.mjs`（仅追加 `/api/password-manager/*` 17 条路由段，L6946–L7121，+176 行） | 设计 §3.7 接口表 17 条；统一错误信封与 HTTP 状态映射；缺位 503 `PLUGIN_UNAVAILABLE`；未改既有段（`git diff --numstat -- server.mjs` 删除列 0） |

## 自测证据

环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2，`node:sqlite` 可用）；沙箱 `.tmp/session-2026-12-19/task-016/sandbox`（测完已清理）；所有输出仅 PASS/布尔/计数/状态码，**未打印主密码、MCP token、条目明文/密文、会话 token 原值**。

1) 静态与禁改检查
- `node --check plugins/password-manager/index.mjs` → OK；`node --check server.mjs` → OK（`node --check OK`）。
- 插件源码 `grep -nE "console\.|setInterval\(|\.listen\("` → `NONE`；全部 import 仅 `node:*` 与 `../../lib/{plugin-config,compat-paths,envfile}.mjs`、`./{db,crypto,session}.mjs`（零第三方依赖、无新监听端口）。
- `git diff --numstat -- server.mjs` → `458 0`（存量并行卡新增 + 本卡 176 行追加；**删除列 0**，未改既有段；`server.mjs` 当前 L6946–L7121 为本次追加段）。

2) 沙箱端到端（`test-password-manager.mjs`，随机端口独立实例；沙箱 config 副本关闭其它插件、`password-manager` 用默认 dbFile（经 `WORKBENCH_DATA` 指向沙箱）、`WORKBENCH_TMP/HOME/TMPDIR/TEMP/TMP/XDG_CACHE_HOME` 指向沙箱、`WORKBENCH_NO_AUTO_COMMIT=1`；根 `.env` 主密码经 `lib/envfile.mjs readEnvKey(process.cwd(), 'PASSWORD_MANAGER_MASTER_PASSWORD')` 读取使用，未打印）
- 总结果：`SUMMARY passed=135`（0 失败）。
- AC-28：未配置 `readyz` → 503 `{ok:false,error.code:'NOT_READY',ready:false,configured:false,reason:'NOT_CONFIGURED',runtime.sqlite:true}`；setup 后 `readyz` → 200 `{ok:true,ready:true,configured:true,unlocked:true,runtime:{sqlite:true}}`；`healthz` → 200 `{ok:true,status:'ok'}`。降级分支（沙箱 `dbFile` 指向普通文件下的 `vault.db` → `DB_OPEN_FAILED`）：`healthz` 200、`readyz` 503 `NOT_READY`+`reason:'DB_OPEN_FAILED'`+`runtime.sqlite:true`、`GET groups`（带任意 Bearer）→ 503 `RUNTIME_UNAVAILABLE`（先于 401）、`POST auth/setup` → 503 `RUNTIME_UNAVAILABLE`、`GET /api/plugins` 中 `password-manager.status==='running'`。`NODE_SQLITE_UNAVAILABLE` 在 Node 22.23.2 无法直接复现（同一条 `available:false` 路径由 DB_OPEN_FAILED 覆盖；reason/sqlite:false 由源码保证）。
- AC-29：`POST auth/setup`（env 主密码）→ 201 `{configured:true,session:{token 非空,expiresAt,ttlMs}}`；重复 setup → 409 `ALREADY_CONFIGURED`；`POST auth/unlock {password:'wrong-pass'}` → 401 `BAD_PASSWORD`；正确 unlock → 200 `{unlocked:true,session}`；`POST groups` → 201；`POST groups/:id/items {name,value:'测试哨兵明文A',metrica}` → 201 且 item 无 `value`、`hasValue:true`；`GET items` / `GET groups/:id/items` / `GET items/:id` 均无 value；`GET items/:id?reveal=true` 与 `?reveal=1` 返回 `item.value==='测试哨兵明文A'`；`GET items/:id/value` → `{ok:true,id,value}`；`PUT items/:id {name}` → 200 后再 reveal 值仍为原哨兵；`PUT items/:id {value:'测试哨兵明文B',metrica:null}` → reveal 新值；`POST auth/lock` → 200 `{locked:true}`；lock 后旧 token 的 `GET groups` / `GET items/:id?reveal=true` 与另一旧 token 的 `GET groups` → 全部 401 `UNAUTHORIZED`；无 Bearer / 错 Bearer `GET groups` → 401 `UNAUTHORIZED`；`DELETE items/:id` → 200 `{ok:true}`（再 GET/DELETE → 404 `NOT_FOUND`）；`DELETE groups/:id` → 200 且级联删除该组条目（条目再 GET → 404）。未知子路径 → 404 `NOT_FOUND`。
- AC-30（沙箱库只读检查，未打印密文）：`meta` 键包含 `kdf_salt`/`master_verifier`/`master_verifier_challenge`；`vault_items.value_cipher` 全部匹配 `^v1:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$` 且 base64url 解码段长 12 / ≥0 / 16（`items checked:1`）；`PRAGMA table_info(vault_items)` 含 `metrica`。
- AC-32 门禁与校验：请求体与根 `.env` 主密码不一致 → 403 `FORBIDDEN`；主密码 7 位 → 400 `WEAK_PASSWORD`（setup/unlock HTTP + 直调）；缺 `masterPassword`/`password` → 400 `VALIDATION`；>256 → 400 `VALIDATION`；分组重名 → 409 `GROUP_NAME_CONFLICT`；同组条目重名 → 409 `ITEM_NAME_CONFLICT`（跨组同名允许 201）；分组空名/>64/描述>500/未知字段 → 400 `VALIDATION`；`value` 8193 字节 → 400 `VALIDATION` 且 `GET items` 仍仅 1 条（不落库）；空 `value` → 400 `VALIDATION`；`metrica` 2049 字节 → 400 `VALIDATION`；`PUT items` 未知键/目标分组不存在/8193B 值 → 400/404/400；`PUT groups` 未知键/不存在 → 400/404。`.env` 无主密码 → 403 `SETUP_LOCKED`：用直调 `plugin.setup(fakeCtx)`（`ROOT` 指向沙箱空目录、无 `.env`）覆盖（真实根 `.env` 不可改）；同一 fake ROOT 写入临时 `.env`（测试值 `设计测试主密码（脱敏，非真实主密码）`，非真实主密码）后验证不匹配 403 `FORBIDDEN`。
- AC-33②：unlock 后记 `expiresAt0`，延迟 40ms 调 `POST session/refresh` → 200 且 `Date.parse(session.expiresAt) > Date.parse(expiresAt0)`；无效 token → 401 `UNAUTHORIZED`；**重启沙箱进程**后旧 token `GET groups` → 401 `UNAUTHORIZED`、`readyz` 200 `configured:true,unlocked:false`、重新 unlock 后 `unlocked:true`。
- AC-35/AC-55：`GET /api/logs?limit=300`（主实例 + 重启实例 + 真实库副本实例）、捕获的服务端 stdout/stderr、所有非 reveal 成功响应、所有错误响应（≥10 条抽样）均不含哨兵明文（`测试哨兵明文A`/`测试哨兵明文B`）、主密码、任一 token 原值（均以运行期实际字符串扫描，**未输出**）；错误响应统一 `{ok:false,error:{code,message}}`、message 非空 ≤300 且不含 `Bearer`。
- AC-4 插件禁用（沙箱 config `enabled:false`）：`healthz`/`readyz`/`groups`/`auth/setup`/`auth/unlock`/`auth/lock` 全部 503 `PLUGIN_UNAVAILABLE`，响应不含敏感值。
- 调度/生命周期（直调）：`scheduler.register` 捕获到 `passwordManager.sessionSweep`（every 300000 / tier low / timeout 5000）；`teardown()` 注销该 job、`status().available===false`、业务方法返回 `RUNTIME_UNAVAILABLE`（503），模块级 `teardown()` 幂等不抛错；未解锁时直调 `getItem(reveal)`/`revealItemForMcp`/`updateItem({value})` 均返回 `VAULT_LOCKED`（428 通路）；`authorize`/`refreshSession`、`listItemsForMcp`（无 value）、`revealItemForMcp`（解锁返回 item.value）契约均验证。
- 热备份：主流程首个写入前生成 `vault-20261219-213331.db`（文件名匹配 `vault-<yyyymmdd-hhmmss>.db`、份数 1 ≤10；`node:sqlite` 可打开验证，0 meta / 0 items —— 备份发生在 setup 写 meta 之前，为写前空库快照，符合「写入前备份」语义）；`VACUUM INTO ?` 参数化在 Node v22.23.2 实测 OK。
- 真实库只读兼容（AC-31 前置，副本）：把 `data/password-manager/{vault.db,vault.db-wal,vault.db-shm}` 复制到沙箱后以副本 `dbFile` 起沙箱实例 → `readyz` 200 `ready:true,configured:true,runtime.sqlite:true`；`POST auth/unlock`（根 `.env` 原主密码，未打印）→ 200；`GET groups` 计数 = 1、`GET items` 计数 = 1 且无 `value`（未打印名称/值，未调用 reveal）；真实三件套 `sha256` 前后一致（未改动真实 `data/password-manager/`）。
- `npm run check:offline`：派发词注明 UNC 共享盘不可用、不依赖，未执行；以 `node --check` + 独立沙箱实例 135 项断言替代。
- 清理：`.tmp/session-2026-12-19/task-016/`（含沙箱/脚本/探针）已整体删除；无遗留沙箱进程（`ps` 检查 0）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1.5d/2d ；实际：约 4 小时（单次执行会话：读设计与既有模块、实现插件+17 条路由、135 项沙箱断言、清理）。

## 发现与建议（卡外问题登记处，不顺手修）

- **鉴权口径确认（已按设计实现）**：password-manager HTTP 路由 Bearer **仅接受 unlock session token**，不兼容旧 FastAPI `_helpers.py` 的 `MCP_BACKEND_TOKEN`（依据 `01-design.md` §3.7 L309「除 auth/* 与 healthz/readyz 外都要 `Authorization: Bearer <sessionToken>`」与 DECISION-003 §4；MCP token 归 `password-mcp` 插件独立校验）。若后续需兼容旧 MCP token 直访问 password-manager 路由，需主控裁定并改 AC/设计。
- **setup 检查顺序抉择**：实现为「格式/强度（VALIDATION / WEAK_PASSWORD）→ `.env` 门禁（SETUP_LOCKED / FORBIDDEN）→ ALREADY_CONFIGURED」。理由：AC-32「主密码 7 位 → 400 WEAK_PASSWORD」在 `.env` 已配置真实主密码的沙箱里，只有先做强度校验才能稳定命中 400（否则 7 位请求先撞 FORBIDDEN）；同时不合格类型/超长仍先 400。若主控口径要求「门禁先于强度」，需同步修订 AC-32 的测试前置条件。
- **unlock 不采用旧 FastAPI 的 env 主密码兜底**：旧 `_auth.py` 在请求密码缺失/错误时会用 env 主密码替换；新设计表只要求 `{password}` 且 AC-29 要求错密码 401 `BAD_PASSWORD`，故按新设计实现，`.env` 主密码仅作 setup 门禁。旧版行为差异记录于此，供 QA 留意。
- **空 `value` 策略**：`encrypt('')` 产出 `v1:<iv>..<tag>`（ct 段为空），加解密双方均判 `CRYPTO_MALFORMED`（TASK-015 已发现）；按派发要求 create/update 的 `value:''` 返回 400 `VALIDATION`（不落库），避免写入不可解密条目。`metrica` 2048 字节按 UTF-8 原始字节（非 JSON 加引号口径）判定；若 QA 按 `JSON.stringify` 口径测边界值 2048，会差 2 字节，需主控明确口径。
- **`sessionTtlSeconds` 启动期读取**：会话存储 TTL 在 `setup(ctx)` 装载时按配置创建一次（与 `dbFile` 同类），运行中改插件配置需重启生效；design 默认 43200 且越界钳制已实现。如要求热生效可后续改为按 mint/refresh 现读配置重建会话存储（需保留现有 token 的迁移方案）。
- **`NODE_SQLITE_UNAVAILABLE` 降级分支无法在 Node 22.23.2 直接复现**：沙箱用 `DB_OPEN_FAILED` 验证 `available:false` 主链路（healthz 200 / readyz 503 NOT_READY / groups 503 RUNTIME_UNAVAILABLE / catalog running）；`NODE_SQLITE_UNAVAILABLE` 的 `reason` 与 `runtime.sqlite:false` 分支为同路径代码，建议 QA 在低版本 Node 环境或通过 `deps` 注入补充验证。
- **`readyz` 未配置时 `reason`**：设计 §3.7 未枚举「已可用但未 setup」的 reason，实现补 `reason:'NOT_CONFIGURED'` + 503 `NOT_READY`（按「未就绪 + reason」约定）；如前端/QA 期望其它字面量请统一。
- **PATCH `/api/password-manager/groups/:id` 未实现**：设计 §3.7 接口表只有 PUT（旧 FastAPI 另有 PATCH 别名），按设计表落地 17 条；美术口径 G-28 本期无分组编辑 UI，PATCH 请求落到 404 `NOT_FOUND`。
- **TASK-017 对接契约已固定**：`listItemsForMcp()` → `{ok:true,items:[{id,groupId,name,metrica,hasValue:true,createdAt,updatedAt}]}`（无 value）；`revealItemForMcp(id)` → `{ok:true,item:{…同视图,value}}`，未解锁 `VAULT_LOCKED`、不存在 `NOT_FOUND`、解密失败 `CRYPTO_AUTH_FAILED`/`CRYPTO_MALFORMED`；`status()` 为 plain object（含 `available/configured/unlocked/runtime.sqlite`）；`authorize(header)` 返回 `{ok:true,token}` 或 `{ok:false,error}`。
- **`npm run check:offline` 未跑**：UNC 共享盘下不可用（派发词已注明），本卡以独立沙箱实例 + `node --check` 替代；提交前由主控/QA 在可跑环境补跑（本插件默认 dbFile 经 `ctx.dataDir` 解析，`WORKBENCH_DATA` 沙箱下不会碰真实 `data/password-manager/`）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-014/015） |
| 2026-12-19 | doing（实现+自测完成，待主控/QA 验收） | 新增 `plugins/password-manager/index.mjs`；`server.mjs` 追加 `/api/password-manager/*` 17 条路由（+176 行，删除列 0）；沙箱 135 项断言全 PASS，真实库副本 readyz/unlock/计数 1/1 通过且真实三件套哈希未变；沙箱已清理；未提交（待 autoCommit/主控回填 commit） |
