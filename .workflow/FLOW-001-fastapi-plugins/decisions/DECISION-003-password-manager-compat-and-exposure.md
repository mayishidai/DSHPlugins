---
id: DECISION-003
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 项目负责人 / 主控
created: 2026-12-18
updated: 2026-12-18
---

# DECISION-003：密码管理器数据兼容与暴露方式（`password-manager` / `password-mcp`）

## 背景

原 `app/password_manager/` 是一个加密密码仓库：SQLite（`vault.db`，表 `groups / vault_items / meta`）+ scrypt 派生主密钥 + AES-256-GCM 信封 + 内存主密钥会话 + 只读 MCP 代理。本次只读取证：
- `V:/fastapi/app/password_manager/schema.sql` 注释明示「Mirrors the Node reference implementation … fully interchangeable」；列名 `id/group_id/name/value_cipher/metrica/created_at/updated_at`（**`metrica` 为原拼写，必须保留**）；
- `crypto.py`：`KDF_SALT_BYTES=16, KEY_BYTES=32, SCRYPT_N=1<<17, SCRYPT_R=8, SCRYPT_P=1, _SCRYPT_MAXMEM=256MiB`，`IV_BYTES=12, TAG_BYTES=16`，AAD `item:<itemId>`，信封 `v1:<iv>.<ct>.<tag>`（无填充 base64url）；
- `auth_service.py`：`meta` 键 `kdf_salt / master_verifier_challenge / master_verifier`；setup 生成盐 + 32B 随机 challenge 用主密钥加密存 `master_verifier`；unlock 用 verifier 验密码；默认 `SESSION_TTL_MS=12h`；主密码 ≥8 位；
- `db.py`：`PRAGMA journal_mode=WAL; foreign_keys=ON; busy_timeout=5000`，进程级 `DB_LOCK` 串行；
- 真实数据：`V:/fastapi/data/password_manager/` 有 `vault.db`(4096B) + **未 checkpoint 的 `vault.db-wal`(131872B)** + `vault.db-shm`；只读探测确认 1 个分组、1 个条目、`value_cipher` 前缀 `v1:`，`meta` 三键齐全；
- MCP 侧：`mcp/password-manager-mcp/main.py` 是 FastAPI + FastApiMCP 独立进程（端口 64002），只读工具 `list_groups / list_items / get_token`，`MCP_DISABLE_GET_TOKEN` 可关明文工具。

工作台约束：Node ≥20 纯 ESM、**零第三方依赖**（不能 `npm i better-sqlite3`/`sqlite3`）；插件单进程；密钥只进 `.env`、日志不打印；`data/` 随仓库版本化（根 `.env` 已被 git 跟踪）。需要决定：Node 侧如何持久化同格式 SQLite、运行时无 `node:sqlite` 怎么办、MCP 能力怎么暴露、迁移怎么不丢数据、密钥与暴露面怎么控。

## 候选方案

| 决策点 | 方案 | 优点 | 缺点/代价 |
|---|---|---|---|
| 存储 | A. `node:sqlite`（Node 内置 `DatabaseSync`）直接读写 `vault.db` | 零依赖；与原库同一个文件、逐字节兼容；能用同一套 SQL 与 WAL 参数 | 仅 Node ≥ 22.5（带 `--experimental-sqlite`）/ ≥ 22.13（无 flag）可用；本会话未能实测目标机 Node 版本（未决-1）；API 为实验性 |
| | B. 纯 JS 实现 SQLite 读写 | 任意 Node 版本 | 写 B-tree/WAL 是重复造数据库引擎，错误代价极高（一条写坏整库） |
| | C. 改用 JSON 文件（同加密信封） | 实现简单、Node 20 即可 | 不能读既有 `vault.db`，「数据兼容」验收直接失败；用户澄清是全量迁移而非弃库 |
| | D. 依赖 `better-sqlite3` | API 成熟 | 违反零依赖，`package.json` 不能变 |
| 降级 | A1. 无 `node:sqlite` 时插件 `setup` 抛错 | 问题显眼 | 违反「插件缺失只允许少功能不崩」，`failed` 列表会常驻 |
| | A2. 无 `node:sqlite` 时插件仍装载、`available:false`，接口 503、页面提示 | 不影响其它插件；失败原因明确（`readyz` 可查） | 该功能在 Node 20 上不可用，需升级 Node 或接受（未决-1 由主控决策） |
| MCP 暴露 | A. 保留独立 FastAPI 进程 | 最贴近原实现 | 依赖 Python、新增进程与端口、违反零依赖与用户澄清 |
| | B. 并入 `password-manager` 一个插件 | 少一个插件 | 明文工具开关与只读层隔离不独立；停用粒度粗 |
| | C. 独立插件 `password-mcp`（`deps:['password-manager']`），经 `server.mjs` 路由暴露，插件方法调 `password-manager` | 能力域隔离（只读层不碰主密钥/不打开 DB）；可单独停用/关 `get_token`；依赖联动可见 | 多一个插件与 4 条路由 |
| 访问控制 | 复用原 bearer（session token 或 `MCP_BACKEND_TOKEN`） | 与原语义一致 | 工作台无全局鉴权（DECISION-005），必须保证未授权拿不到明文 |

## 决定

### 1. 存储采用 A（`node:sqlite` 直接读写 `vault.db`），降级采用 A2
- 运行时探测：`plugins/password-manager/db.mjs` 里 `await import('node:sqlite')`，成功且 `new DatabaseSync(dbFile)` 打开成功（含目录 `mkdir recursive`）→ `available:true`；否则 `available:false, reason:'NODE_SQLITE_UNAVAILABLE'|'DB_OPEN_FAILED'`。`setup(ctx)` 永不抛错；路由在 `available:false` 时返回 503 `RUNTIME_UNAVAILABLE`（`readyz` 503 `NOT_READY` + `reason`，`healthz` 仍 200）。
- 支持版本：Node ≥ 22.13（无需 flag）或 Node ≥ 22.5 且启动加 `--experimental-sqlite`。**未决-1**：目标机 `node -v` 由主控在 G1 前核实；若 20.x 由主控决定升级 Node 或接受降级。
- SQLite 使用面最小化：`DatabaseSync`、`exec`、`prepare`（`run/get/all`），全部收敛在 `plugins/password-manager/db.mjs` 一个文件内；不引入 ORM、不写自研 SQL 解析。

### 2. 加密与格式逐字节兼容（写死，不可改）
- KDF：`crypto.scrypt(passwordUtf8, base64urlDecode(kdf_salt), 32, { N: 131072, r: 8, p: 1, maxmem: 256*1024*1024 })`（不传 `maxmem` 时 Node 默认 32MiB 会直接报错——必须显式设 256MiB）。
- 信封：`iv = randomBytes(12)`；`createCipheriv('aes-256-gcm', key, iv)`；`cipher.setAAD(Buffer.from('item:'+itemId, 'utf8'))`；密文 `cipher.update(plaintext,'utf8')` + `cipher.final()` 拼接成 `ct`；`tag = cipher.getAuthTag()`（16B）；序列化 `v1:${iv.toString('base64url')}.${ct.toString('base64url')}.${tag.toString('base64url')}`（无填充 base64url，与 Python `_b64u_encode` 一致）；解密反向，`setAuthTag(tag)` 后 `final()` 验签，失败 → `CRYPTO_AUTH_FAILED`。
- `meta`：`kdf_salt`（16B 随机 base64url）、`master_verifier_challenge`（32B 随机 base64url）、`master_verifier`（对 challenge 无 AAD 加密）；`unlock` 用 verifier 解密验密码，失败 → 401 `BAD_PASSWORD`。
- schema 与列名：完全按 `schema.sql`（含 `metrica`、`CREATE TABLE/INDEX IF NOT EXISTS`）；时间字段写入 `new Date().toISOString()`（`YYYY-MM-DDTHH:mm:ss.sssZ`，与 SQLite `strftime('%Y-%m-%dT%H:%M:%fZ')` 同形）。
- 连接与并发：`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;`；单连接 + 进程内串行队列（写事务 `BEGIN IMMEDIATE … COMMIT`，失败 `ROLLBACK`；读也在队列内保证顺序）；主密钥 Buffer 只在内存，`lock`/`teardown` 时 `fill(0)`；不落盘、不进日志。
- 会话：`token = randomBytes(32).toString('base64url')`；内存 `Map<token, expiresAtMs>`；`sessionTtlSeconds` 默认 43200（区间 300–604800）；校验用 `crypto.timingSafeEqual`；过期/重启即失效；`POST auth/lock` 清空主密钥与全部会话。会话逻辑独立为 `session.mjs`（`createSessionStore({ttlMs, now})`：`mint/verify/revoke/refresh/sweep/clear`），生产用默认真实时钟、单测注入可控 `now`；受保护路由鉴权顺序固定为「① 不可用 503 → ② 会话无效/过期 401 `UNAUTHORIZED` → ③ 主密钥不在内存 428 `VAULT_LOCKED`」，`lock` 同时清会话与主密钥故 lock 后旧 token 必为 401，428 的稳定通路是 `password-mcp` 用 MCP token 调 `get_token`（`01-design.md` AC-29、AC-33、AC-34）。

### 3. 数据迁移与回滚
- 源目录**只读**：不修改、不删除 `V:\fastapi\data\password_manager\` 任何文件。
- 迁移动作（写进 `docs/10-fnos-plugins.md`，由项目负责人执行）：先尝试 `PRAGMA wal_checkpoint(TRUNCATE)`（若可用）或**三件套一起拷** `vault.db` + `vault.db-wal` + `vault.db-shm` 到 `data/password-manager/`；`dbFile` 默认 `data/password-manager/vault.db`。
- 首次打开执行幂等建表（`schema.sql` 子集 `IF NOT EXISTS`），绝不 `DROP/DELETE`；`SQLITE_CORRUPT/SQLITE_NOTADB` → `available:false, reason:'DB_OPEN_FAILED'`，不写、不删、不改名。
- 写前热备份：写事务前用 `VACUUM INTO '<tmp>'` 生成一致快照再 `rename` 到 `.tmp/backups/data/vault-<yyyymmdd-hhmmss>.db`（≥300s 一次、最多 10 份），失败不阻断写入但记 warn。回滚 = 停工作台 → 用备份覆盖 `vault.db` 三件套 → 重启。
- `data/password-manager/vault.db*` 加入 `.gitignore`（`autoCommit` 开启，防密文库被自动提交）。

### 4. 暴露方式采用 C（独立插件 `password-mcp` + `server.mjs` 路由，不另起进程）
- `password-manager`（`deps:[]`，有页面 `plugins-ui/password-manager/`）：路由前缀 `/api/password-manager/`，语义与错误码沿用原实现（`UNAUTHORIZED/BAD_PASSWORD/VAULT_LOCKED/NOT_CONFIGURED/ALREADY_CONFIGURED/WEAK_PASSWORD/VALIDATION/FORBIDDEN/NOT_FOUND/GROUP_NOT_FOUND/GROUP_NAME_CONFLICT/ITEM_NAME_CONFLICT/CRYPTO_AUTH_FAILED/CRYPTO_MALFORMED`），响应信封适配工作台 `{ok:true,...}`/`{ok:false,error:{code,message}}`，DELETE 由 204 改 200 `{ok:true}`；除 `auth/*`、`healthz`、`readyz` 外一律要求 `Authorization: Bearer <sessionToken>`。
- **setup 门禁**：`POST auth/setup` 必须 `.env` 已设 `PASSWORD_MANAGER_MASTER_PASSWORD` 且请求体常时比较一致，否则 403 `SETUP_LOCKED`/`FORBIDDEN`；不沿用原默认 `change-me`，也不允许匿名首次设置（工作台无全局鉴权，若允许匿名 setup 等于局域网任何人可初始化密码库）。
- `password-mcp`（`deps:['password-manager']`，无页面）：路由前缀 `/api/password-mcp/`，4 条：`health`（不需 bearer，只回 `{ok:true, tokenConfigured:boolean}`）、`list_groups`、`list_items`、`get_token`。bearer 取 `.env: PASSWORD_MANAGER_MCP_TOKEN`（未设 → 503 `MCP_TOKEN_UNSET`，不放开匿名），校验用常时比较；`get_token` 受 `config.plugins['password-mcp'].getTokenEnabled`（对应原 `MCP_DISABLE_GET_TOKEN`，默认 true）与 `rateLimitPerMinute`（默认 30）控制；`list_items` 永不返回 `value`；`get_token` 支持 `?id=` 或 `?group=&name=`。
- 能力域隔离：`password-mcp` 不 `import` 加解密、不打开 DB，只调用 `password-manager.listGroups()/listItemsForMcp()/revealItemForMcp(id)`；后者先查解锁态（未解锁 428 `VAULT_LOCKED`）再用内存主密钥解密。
- 密钥只进 `.env`：`PASSWORD_MANAGER_MASTER_PASSWORD`、`PASSWORD_MANAGER_MCP_TOKEN`（只写键名与用途，值由负责人填，未决-2）；`lib/envfile.mjs` 统一读取；日志/响应/错误 message/UI 不含主密码、token、明文（唯一允许明文之处是 `reveal=true` 与 `get_token` 的成功响应 `value` 字段）。
- 不新增独立进程、不新增监听端口（原 64002 不启用）。

### 5. 写入侧约束（设计自定义，非原实现）
- 主密码 8–256 字符；分组名 1–64、描述 ≤500；条目名 1–100、`value` UTF-8 ≤8192 字节、`metrica` ≤2048 字节；超限 400 `VALIDATION` **不截断不落库**；只校验写入，不校验读取（不破坏存量数据）。

## 理由

1. 「数据兼容」是本次迁移最硬的需求点：真实库已配置（`meta` 三键在、1 分组 1 条目），只有方案 A（直接读写同一 `vault.db` + 同一加密参数）能同时满足「字节兼容既有文件」与「零依赖」；方案 C 会丢存量，方案 D 违规，方案 B 风险不可接受。
2. 方案 A 的前提（`node:sqlite`）是本设计唯一无法在本会话证实的运行时事实（shell 里无 `node`），因此：(a) 支持版本、启动方式、探测方式写死；(b) 不可用时优雅降级而非整体崩（A2）；(c) 列为未决-1 交主控在 G1 前用 `node -v` 一次确认，避免把不确定留给实现期。
3. WAL 未 checkpoint 是真实数据里的坑（`-wal` 131KB 大于主库 4KB）：迁移必须三件套或先 checkpoint，否则「打开了却看不到最近写入」会在验收时伪装成加密/读取 bug。
4. MCP 暴露采用方案 C：保留 ESSENCE-004 的「只读层不解密、不碰主密钥、明文工具可关」边界，同时满足「不另起 FastAPI 进程」「不新增端口」「能力可单独停用」；依赖联动（`deps:['password-manager']`）由既有 `checkToggle` 拦截，停用顺序有提示。
5. 访问控制必须在无全局鉴权的工作台里由本插件自带：session bearer 保护读写，setup 需 `.env` 主密码防止局域网匿名初始化，MCP 另用独立 token，避免「一个 token 既能读明文又能增删」。

## 影响面

- 新增 `plugins/password-manager/index.mjs`、`plugins/password-manager/crypto.mjs`、`plugins/password-manager/db.mjs`、`plugins/password-manager/session.mjs`（`createSessionStore({ttlMs, now})` 可注入时钟、可离线单测）、`plugins/password-manager/service.mjs`；`plugins/password-mcp/index.mjs`；页面 `plugins-ui/password-manager/index.js`；`lib/envfile.mjs`、`lib/plugin-config.mjs`（配置默认值显式合并，见 `01-design.md` §3.2 第 10 条）。
- `server.mjs` 新增 17 + 4 条路由；`lib/plugins.mjs`/`scheduler` 不改；新增 job `passwordManager.sessionSweep`（every 300000, timeout 5000）。
- `.env` 新增键名 `PASSWORD_MANAGER_MASTER_PASSWORD`、`PASSWORD_MANAGER_MCP_TOKEN`；`.gitignore` 追加 `data/password-manager/vault.db*`。
- `package.json` 不变；`docs/06-ops.md` 环境变量表补两键；`docs/10-fnos-plugins.md` 写迁移步骤。
- 验收：`01-design.md` AC-28~AC-35、AC-49、AC-51、AC-52、AC-55；其中 AC-30（与 Python 参考实现互解）、AC-31（真实 `vault.db` 拷贝解锁）为兼容性硬证据，AC-31 为 QA/主控手工项。
- 风险：`node:sqlite` 实验性 API、scrypt 内存/耗时、根 `.env` 随仓库跟踪（见 `01-design.md` §11）。

> **[补充 2026-12-19]** 用户答复（见 `01-design.md` §13.1）：
> - 未决-1 关闭：**目标机支持 `node:sqlite`、可连接真实 `vault.db`**。本决策主方案（A：直接读写 `vault.db`，逐字节兼容）即为落地路径；`available:false` 降级（A2）仅作防御性兼容保留，不作主路径；AC-28/29/30/31 的「`node:sqlite` 可用时」条件在目标机应成立并由 QA 在目标机验证（AC-31 真实 `vault.db` 三件套拷贝解锁为必测）；原「未决-1：G1 前核实 `node -v`」随之关闭。
> - 未决-2 关闭：`PASSWORD_MANAGER_MASTER_PASSWORD` 沿用旧同名键旧值（与既有 `vault.db` setup 一致）、`PASSWORD_MANAGER_MCP_TOKEN` 沿用旧 `MCP_BACKEND_TOKEN` 旧值，由主控/实现方在 P2 开工前迁入根 `.env`；私有仓库允许写入与提交；值只进根 `.env`，不写进 `.workflow/` 痕迹、README/docs、日志、对话。
> - `vault.db` 三件套迁移步骤与热备份/回滚口径不变；迁移执行由主控协调并在 `docs/10-fnos-plugins.md` 记录（不含任何密钥值）。

## 关联

- 来源：`STUDY-001-fnos-fastapi/01-analysis/SOURCE-01-fnos-fastapi.md` §2.2#10~11、§2.3、§3#3、§3#4、§3#10；`.workflow/ESSENCE.md` ESSENCE-003、ESSENCE-004；只读核对 `V:/fastapi/app/password_manager/{schema.sql,crypto.py,auth_service.py,db.py,item_service.py,group_service.py,routes/_auth.py,routes/_groups.py,routes/_items.py}`、`V:/fastapi/data/password_manager/` 三件套。
- 相关决策：DECISION-001（插件映射）、DECISION-005（auth_gate 不新增，故本插件自带 bearer）。
