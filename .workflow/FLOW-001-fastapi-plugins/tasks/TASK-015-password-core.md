---
id: TASK-015
flow: FLOW-001-fastapi-plugins
name: password-manager 核心模块（crypto/db/session）
depends: [TASK-013]
parallel_group: G9
phase: P2
status: done
owner: prog-t15
created: 2026-12-19
updated: 2026-12-19
---

# TASK-015：`password-manager` 核心模块（crypto/db/session）

## 目标（做什么、做到什么程度）

按设计 §3.7 实现可离线单测的纯/基础设施模块：
- `plugins/password-manager/session.mjs`：`createSessionStore({ttlMs, now})` → `{mint, verify, revoke, refresh, sweep, clear}`（`verify` 在 `now() >= expiresAtMs` 过期；`refresh` 续期；ISO 毫秒 3 位）；
- `plugins/password-manager/crypto.mjs`：逐字节兼容实现 scrypt（N=2^17,r=8,p=1,maxmem=256MiB）+ AES-256-GCM（12B IV/16B tag、AAD `item:<itemId>`）+ 信封 `v1:<iv>.<ct>.<tag>`（无填充 base64url）+ verifier（challenge 加解密）与常时比较；
- `plugins/password-manager/db.mjs`：`node:sqlite` 访问层（`DatabaseSync`，WAL/foreign_keys/busy_timeout=5000，幂等 schema（内嵌或同目录 `schema.mjs`），进程内串行队列，groups/items/meta 读写 helper，打开失败归类 `DB_OPEN_FAILED`/`NODE_SQLITE_UNAVAILABLE`）；隔离 sqlite 访问便于替换。

## 验收标准（逐条自测并留证据）

- [x] AC-33①：`session.mjs` 注入 `now` 单测：`mint` 得 `expiresAt` 正确；`now=expiresAt-1` verify true、`now=expiresAt` false（含等号）；`refresh` 后边界正确；`revoke`/`clear` 后 verify false ｜证据: node 单测输出（34/34 PASS，见下「自测证据」§2）
- [x] AC-30：固定测试向量 Node 加密 → 旧 Python 参考实现解密成功（scrypt/AES-GCM/AAD/信封一致）；密文格式正则与段长 12/≥0/16；meta 三键；表列名含 `metrica`；同一明文密码/salt 产出可互解 ｜证据: 本地测试脚本输出（50/50 + 70/70 PASS，见下 §3/§4，不打印明文/密文/密钥）
- [x] db.mjs 在 `node:sqlite` 可用时打开真实 `vault.db`（三件套）、执行幂等 schema、查 `meta/groups/vault_items` 正常；不可用时返回结构化 `NODE_SQLITE_UNAVAILABLE` 不崩溃 ｜证据: 沙箱输出（见下 §4/§5）
- [x] 源码无 `console.*`/`setInterval`/监听端口/第三方 import；`node --check` 通过（AC-5/AC-50）；不落盘主密钥、不打印明文/密文 ｜证据: 检查输出（见下 §1）

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/password-manager/session.mjs`（新增）
- `plugins/password-manager/crypto.mjs`（新增同目录纯模块）
- `plugins/password-manager/db.mjs`（新增）
- `plugins/password-manager/schema.mjs`（可选新增，若 schema SQL 不内嵌 db.mjs）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.7、§5（会话 TTL/字段限制）、§6（vault 边界）；DECISION-003。
- 参数/格式必须逐字节兼容旧 `app/password_manager/{crypto.py,schema.sql}`（只读参考，不复制 Python 代码/不引入依赖）：`hashlib.scrypt` 参数、AES-GCM AAD、base64url 无填充、`v1:` 信封、meta 键名、列名 `metrica`、时间 ISO 格式。
- 密钥 Buffer 在 `lock` 时 `fill(0)`（由 TASK-016 调 `clear`/清理）；本卡不得把主密钥写入磁盘/日志。
- 实现事实：schema DDL 转录在 `schema.mjs`（`PRAGMA_SQL` + `SCHEMA_SQL`），db.mjs 是唯一 `import('node:sqlite')` 的文件；`crypto.mjs`/`session.mjs` 仅依赖 `node:crypto`，无 I/O。
- 加密错误码：`CRYPTO_MALFORMED` / `CRYPTO_AUTH_FAILED`（+ 程序性 `CRYPTO_INVALID_KEY`）；db 错误码：`GROUP_NOT_FOUND`/`NOT_FOUND`(404)、`GROUP_NAME_CONFLICT`/`ITEM_NAME_CONFLICT`(409)、`NODE_SQLITE_UNAVAILABLE`/`DB_OPEN_FAILED`/`DB_CLOSED`(503)。

## API 契约（供 TASK-016 直接对接；全部字段/错误码以此为准）

### `session.mjs`（同步、纯内存；不落盘、不打印 token）

`createSessionStore({ ttlMs, now = () => Date.now() })` → `{ mint, verify, revoke, refresh, sweep, clear }`（`ttlMs` 非正数或 `now` 非函数抛 `TypeError`）

| 方法 | 返回 | 说明 |
|---|---|---|
| `mint()` | `{ token, expiresAt, ttlMs }` | token = `randomBytes(32).toString('base64url')`（43 字符）；`expiresAt = new Date(now()+ttlMs).toISOString()`（ISO 毫秒 3 位）；`expiresAt` 可直接回给路由 session 字段 |
| `verify(token)` | `boolean` | 空/非字符串/未知 token → false；`now() >= expiresAtMs`（等号边界）→ false（不主动删除，由 `sweep` 清）；同步 |
| `revoke(token)` | `boolean` | 是否删到；非字符串/空 → false |
| `refresh(token)` | `{ expiresAt, ttlMs } \| null` | 不存在或已过期（`now() >= expiresAtMs`）→ `null`；有效则 `expiresAtMs = now() + ttlMs` 并返回新 ISO/ttlMs |
| `sweep()` | `number` | 删除全部过期会话，返回清理条数 |
| `clear()` | `number` | 清空全部会话，返回清理条数 |

### `crypto.mjs`（全部同步；仅 `node:crypto`）

- 常量：`KDF_SALT_BYTES=16`、`KEY_BYTES=32`、`SCRYPT_N=131072`、`SCRYPT_R=8`、`SCRYPT_P=1`、`SCRYPT_MAXMEM=256*1024*1024`、`IV_BYTES=12`、`TAG_BYTES=16`、`ENVELOPE_VERSION='v1'`。
- 错误类：`CryptoError extends Error`（`name='CryptoError'`、`code` ∈ `CRYPTO_MALFORMED | CRYPTO_AUTH_FAILED | CRYPTO_INVALID_KEY`；message 中文，不含明文/密文/密钥）。
- `generateKdfSalt()` → string（16B base64url 无填充，22 字符；写 `meta.kdf_salt`）。
- `randomBase64url(n)` → string（`n` 非负整数，否则 TypeError；`n=32` 得 43 字符，用于 challenge）。
- `deriveMasterKey(password, kdfSaltB64)` → `Buffer(32)`（scrypt N=131072,r=8,p=1,maxmem=256MiB）；password 非字符串 → TypeError；salt 空/非 base64url → `CRYPTO_MALFORMED`。调用方持有 Buffer，lock/teardown 时 `fill(0)`。
- `encrypt(plaintext, key, aad = null)` → 信封 string `v1:<iv_b64url>.<ct_b64url>.<tag_b64url>`（iv 12B 随机；`aad` 非空时 `setAAD(utf8)`，`null/undefined/''` 不设 AAD —— verifier 用无 AAD）；`plaintext` 接受 string / Buffer / Uint8Array；`key` 须 32B（否则 `CRYPTO_INVALID_KEY`）；`plaintext` 其它类型 TypeError。
- `decrypt(envelope, key, aad = null)` → 明文 UTF-8 string。非法输入（非字符串/段数≠3/缺 `:`/版本≠v1/任一段空/非 base64url 字符/iv 长度≠12/tag 长度≠16）→ `CRYPTO_MALFORMED`；GCM 验签失败（错 key/错 AAD/篡改）→ `CRYPTO_AUTH_FAILED`；`key` 非 32B → `CRYPTO_INVALID_KEY`。
- `aadForItemId(itemId)` → `item:<itemId>`（string；itemId 非字符串 TypeError）。条目加解密调用：`encrypt(value, key, aadForItemId(itemId))` / `decrypt(row.valueCipher, key, aadForItemId(itemId))`。
- `constantTimeEquals(a, b)` → boolean（非字符串或长度不等 → false；否则 `timingSafeEqual`；用于主密码门禁 / MCP token / Bearer）。
- verifier 流程：`challenge = randomBase64url(32)` → `verifier = encrypt(challenge, key)`（**不传 aad**）→ 写 meta；unlock：`deriveMasterKey` → `decrypt(verifier, key)` 抛 `CRYPTO_AUTH_FAILED` 即 401 `BAD_PASSWORD`。

### `schema.mjs`

- `PRAGMA_SQL: string[]` = `['PRAGMA journal_mode = WAL','PRAGMA foreign_keys = ON','PRAGMA busy_timeout = 5000']`
- `SCHEMA_SQL: string` = 旧 `schema.sql` 的 DDL 转录（`groups` / `vault_items`（含 `metrica`）/ `meta` + `idx_items_group_name`，全 `IF NOT EXISTS`）。

### `db.mjs`（除 `isOpen` 外全部 async / 返回 Promise；仅 `node:sqlite`）

- `sqliteAvailable()` → `Promise<{available:true} | {available:false, reason:'NODE_SQLITE_UNAVAILABLE'}>`；不抛错；探测结果缓存。
- `openDatabase({ dbFile })` → `Promise<handle>`。自动 `mkdirSync(dirname,{recursive:true})` → 打开 → 执行 `PRAGMA_SQL` → 执行 `SCHEMA_SQL`（幂等）。失败抛 `ServiceError`：无 `node:sqlite` → `NODE_SQLITE_UNAVAILABLE`；路径无效/建目录失败/文件损坏（SQLITE_NOTADB 等）/其它打开错误 → `DB_OPEN_FAILED`（不删/不改名/不写坏文件）。
- `ServiceError`（别名 `DbError`）：`new ServiceError(code, message, { statusCode?, cause? })`，字段 `code` / `message` / `statusCode`（`NOT_FOUND`/`GROUP_NOT_FOUND`→404，`GROUP_NAME_CONFLICT`/`ITEM_NAME_CONFLICT`→409，`NODE_SQLITE_UNAVAILABLE`/`DB_OPEN_FAILED`/`DB_CLOSED`→503，其余默认 500）。TASK-016 的业务错误（`WEAK_PASSWORD`/`FORBIDDEN` 等）可复用同一类（或自建同形 `{code,message}`）。

handle 成员（所有数据 helper 都进入同一 promise 串行队列；单次调用内部为同步原子执行）：

| 成员 | 返回 | 说明 / 错误码 |
|---|---|---|
| `dbFile` | string | 打开时的路径 |
| `isOpen` | boolean（getter） | `close()` 后 false |
| `runSerial(fn)` | `Promise<T>` | 在串行队列内执行 `fn(raw)`，`raw` 为 `DatabaseSync`（事务 `BEGIN IMMEDIATE`/`COMMIT`、`VACUUM INTO`、`PRAGMA` 校验用）。**回调内不得再调用本对象其它异步 helper（会死锁）** |
| `close()` | `Promise<void>` | 等队列清空后关闭连接；幂等；之后其它 helper 以 `DB_CLOSED` reject |
| `getMeta(key)` | `Promise<string\|null>` | 无该键 → null；key 非空字符串否则 TypeError |
| `setMeta(key, value)` | `Promise<void>` | upsert（`ON CONFLICT(key) DO UPDATE`）；value 必须 string |
| `listGroups()` | `Promise<Array<{id,name,description,itemCount,createdAt,updatedAt}>>` | `name COLLATE NOCASE ASC`；`description` 可为 null；`itemCount` 子查询 |
| `createGroup({ name, description? })` | `Promise<GroupView>` | uuid v4 id；重名 → `GROUP_NAME_CONFLICT` |
| `updateGroup(id, { name?, description? })` | `Promise<GroupView>` | `name` 缺省/null 保持原值；`description` 缺省保持、传 `null` 清空；重名 → `GROUP_NAME_CONFLICT`；不存在 → `GROUP_NOT_FOUND`；更新 `updated_at` |
| `getGroup(id)` | `Promise<GroupView>` | 不存在 → `GROUP_NOT_FOUND` |
| `deleteGroup(id)` | `Promise<true>` | 级联删条目（`foreign_keys=ON`）；不存在**抛** `GROUP_NOT_FOUND` |
| `listItems({ groupId? } = {})` | `Promise<ItemView[]>` | 视图 `{id,groupId,name,metrica,hasValue:true,createdAt,updatedAt}`（**不含 value/valueCipher**）；`name COLLATE NOCASE ASC`；给定 `groupId` 但分组不存在 → `GROUP_NOT_FOUND`；不传 `groupId` 返回全部 |
| `getItemRow(id)` | `Promise<{id,groupId,name,valueCipher,metrica,createdAt,updatedAt}>` | 内部用（`valueCipher` 即 DB 列 `value_cipher` 密文，供 TASK-016 解密；不得直接回路由/日志）；不存在 → `NOT_FOUND` |
| `createItem({ id?, groupId, name, valueCipher, metrica? })` | `Promise<ItemView>` | `id` 缺省 uuid v4；分组不存在 → `GROUP_NOT_FOUND`；同组重名 → `ITEM_NAME_CONFLICT`；`metrica` 缺省 null |
| `updateItem(id, { groupId?, name?, valueCipher?, metrica? })` | `Promise<ItemView>` | 缺省字段保持原值；`metrica: null` 清空；条目不存在 → `NOT_FOUND`；目标分组不存在 → `GROUP_NOT_FOUND`；同组重名 → `ITEM_NAME_CONFLICT`；更新 `updated_at` |
| `deleteItem(id)` | `Promise<boolean>` | 是否删到一行；不存在返回 false（由 TASK-016 映射 404 `NOT_FOUND`） |

- 时间：新建 `created_at=updated_at=nowIso()`、更新 `updated_at=nowIso()`，由 JS `new Date().toISOString()` 生成（`YYYY-MM-DDTHH:mm:ss.sssZ`）。
- setup 原子写三 meta 键建议：`await db.runSerial((raw) => { raw.exec('BEGIN'); const st = raw.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'); /* run ×3 */ raw.exec('COMMIT'); })`（失败时 `ROLLBACK`）；或三次 `setMeta`（各自原子）。
- 主密钥 Buffer 的 `fill(0)` 与 `sessions.clear()` 由 TASK-016 在 `lock`/`teardown` 执行（本卡模块不落盘 key）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未手动提交（项目 autoCommit 开启，提交 sha 待主控/自动提交录得后回填） | `plugins/password-manager/session.mjs`（新增） | `createSessionStore`：mint/verify/revoke/refresh/sweep/clear；等号边界过期；纯内存无 I/O |
| 同上 | `plugins/password-manager/crypto.mjs`（新增） | scrypt(N=2^17,r=8,p=1,maxmem=256MiB) + AES-256-GCM(v1 信封, AAD item:<id>) + verifier 无 AAD + `constantTimeEquals` + `CryptoError` |
| 同上 | `plugins/password-manager/schema.mjs`（新增） | `PRAGMA_SQL` / `SCHEMA_SQL`（旧 schema.sql DDL 逐条转录，含 `metrica`） |
| 同上 | `plugins/password-manager/db.mjs`（新增） | `sqliteAvailable` / `openDatabase` / `ServiceError`；WAL+foreign_keys+busy_timeout=5000、幂等 schema、串行队列、meta/groups/items CRUD、close |

## 自测证据

环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2，`node:sqlite` 可用）；Python 3.14.6（`/c/Install/Python3_14_6/python.exe`）；沙箱 `.tmp/session-2026-12-19/task-015/`（验完已清理，`/tmp` 未用；真实 `data/password-manager/*` 哈希前后一致未改动）。

1. 语法与禁用项（退出 0）：
   - `node --check plugins/password-manager/{session,crypto,schema,db}.mjs` → 4/4 `check ok`。
   - `grep -rnE "console\.|setInterval\(|\.listen\(|require\(" plugins/password-manager/` → `no forbidden hits`（0 命中；曾有注释含 `console.` 已改写规避机械 grep）。
   - import 清单仅：`node:crypto`（session/crypto）、`node:fs`+`node:path`+`node:crypto`+`./schema.mjs`（db）；无第三方依赖、无 `process.env`、无 `setTimeout`。
2. `session.mjs` 单测（沙箱 `test-session.mjs`，`session.mjs: total=34 failed=0`，只打印长度/布尔不打印 token）：
   - `createSessionStore({ttlMs:60000, now:()=>now.t})`，`now.t=1_000_000`：`mint()` token 43 字符 base64url；`expiresAt` ISO 毫秒 3 位且 `Date.parse(expiresAt)===1_060_000`；`ttlMs===60000`。
   - `1_059_999` verify true；`1_060_000` verify false（等号边界）；`1_060_001` false；过期后 `refresh()===null`。
   - 重新 `mint()` 于 `1_000_000`，`1_030_000` `refresh()` → `Date.parse(expiresAt)===1_090_000`；`1_089_999` verify true；`1_090_000` verify false。
   - `verify('')/null/undefined/123/未知 43 字符/对象` 全 false；`refresh(未知/null)` → null；`revoke` 后 false、重复 revoke false；`sweep` 仅清过期（移除 2，保留未过期）；`clear` 清空（移除 3）后全部 false；默认实时时钟 `mint/verify` 正常；`ttlMs<=0` 抛 TypeError。
3. `crypto.mjs` 单测 + 旧 Python 双向互解（沙箱 `test-crypto.mjs`，`crypto.mjs: total=50 failed=0`；输出只含布尔/长度/错误码）：
   - 固定测试向量：password=`TestMaster#123`（测试值）、盐=`Buffer.alloc(16,7).toString('base64url')`、明文=`SENTINEL_SECRET_VALUE`、AAD=`item:test-id`。
   - `deriveMasterKey` 32B Buffer，**与旧 `crypto.py` `derive_master_key` 输出 hex 完全一致**（`deriveMasterKey == old Python derive_master_key (hex)` PASS；不打印 hex）。
   - Node 信封：匹配 `^v1:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$`，段解码长度 `iv=12 / ct=21(≤8192 明文 21B) / tag=16`，无 `=` 填充；两次加密密文不同（随机 IV）。
   - **Node 加密 → 旧 Python 解密（含 AAD）还原明文 PASS**；旧 Python 错 AAD → `CRYPTO_AUTH_FAILED`、错密码 → `CRYPTO_AUTH_FAILED`；旧 Python `_parse_envelope` 接受 Node 信封且 reserialize 完全相等（12/21/16）；旧 Python 拒绝 `v2:` → `CRYPTO_MALFORMED`。
   - **旧 Python 加密 → Node 解密还原明文 PASS**；verifier（无 AAD）双向互解 PASS（Node→Python、Python→Node）；verifier 加 AAD 解密 → `CRYPTO_AUTH_FAILED`。
   - 错误码：Node 错 AAD / 错 key → `CRYPTO_AUTH_FAILED`；12 种畸形信封（非字符串/2 段/4 段/版本 v2/缺冒号/空 iv/空 ct/空 tag/非 base64url 字符/iv 11B/tag 15B/尾随换行）→ 全部 `CRYPTO_MALFORMED`；CRYPTO_AUTH_FAILED 与 CRYPTO_MALFORMED 的 `message` 均不含明文/密文段/派生 key hex；错 key 长度 → `CRYPTO_INVALID_KEY`；非法 salt → `CRYPTO_MALFORMED`；非字符串 password/plaintext → TypeError；`aadForItemId('test-id')==='item:test-id'`；`constantTimeEquals` 等/不等/长度不等/非字符串行为正确。
   - 旧 Python 可运行性说明（环境限制，非改旧文件）：本机 Windows `ctypes.util.find_library("crypto")` 返回 None，旧 `crypto.py` 默认回退 `libcrypto.so` 抛 `FileNotFoundError`；测试脚本（`py_helper.py`，仅沙箱内）在内存中把 `ctypes.util.find_library` 指向 Python 自带 `C:\Install\Python3_14_6\DLLs\libcrypto-3.dll` 只读加载后，旧 `crypto.py` 原样跑通 `derive/encrypt/decrypt/_parse_envelope`，从而完成真实双向互解（未修改 `V:` 旧文件）。
4. `db.mjs` 单测（沙箱 `test-db.mjs`，`db.mjs: total=70 failed=0`）：
   - `sqliteAvailable()` → `{available:true}`；新建嵌套沙箱路径自动 `mkdir recursive` 并打开成功。
   - `runSerial(raw => PRAGMA ...)`：`journal_mode=wal`、`foreign_keys=1`、`busy_timeout=5000`；表 `groups/meta/vault_items`；索引 `idx_items_group_name`；`pragma table_info(vault_items)` = `id,group_id,name,value_cipher,metrica,created_at,updated_at`；`groups`=`id,name,description,created_at,updated_at`；`meta`=`key,value`。
   - meta：缺键 null；`setMeta/getMeta` 往返、upsert 覆盖、新增键独立。
   - groups：create（uuid v4 / ISO 毫秒 3 位 / description 默认 null）/ list（NOCASE 升序 `alpha,Beta`）/ get / update（改名保留 description、`description:null` 清空、updatedAt 合法）/ 删除；重名 `GROUP_NAME_CONFLICT`、不存在 `GROUP_NOT_FOUND`。
   - items：create（视图无 value/valueCipher、`hasValue:true`、metrica 缺省 null）/ 同组重名 `ITEM_NAME_CONFLICT` / 跨组同名允许 / 指定 id / list（NOCASE 升序，`listItems()` 全部、`{groupId}` 过滤、不存在组 `GROUP_NOT_FOUND`）/ getItemRow 返回 `valueCipher` 与 metrica / update（仅改名保留密文、仅换密文保留名、metrica 置/清空、跨组移动+改名保留密文、冲突/不存在错误码）/ delete（true/false、删后 NOT_FOUND）/ deleteGroup 级联删条目（foreign_keys=ON 生效）。
   - 串行队列：并发两次 `createGroup({name:'race'})` → 恰 1 fulfilled + 1 `GROUP_NAME_CONFLICT`（无 SQLITE_BUSY/交错）。
   - close：`isOpen=false`、后续 helper `DB_CLOSED`、重复 close 幂等；打开失败：`dbFile:''`、损坏文件（非 SQLite）、父路径是文件 → 均 `DB_OPEN_FAILED`。
   - 真实库副本（`data/password-manager/{vault.db,vault.db-wal,vault.db-shm}` 拷入沙箱后打开，只打印结构与计数）：表齐全、`vault_items` 含 `metrica`；`meta` 键 3 个且含 `kdf_salt`/`master_verifier`/`master_verifier_challenge`（只打印键名，`metaKeyCount=3`）；`groups=1 items=1`（与 TASK-014 一致）；全部 `value_cipher` 以 `v1:` 开头；`listGroups()/listItems()` 正常且列表项无 `value` 字段（脱敏，不打印名称/密文/明文）。真实三件套 sha256 测试前后一致（未改动原件）。
5. `NODE_SQLITE_UNAVAILABLE` 降级路径（`node --no-experimental-sqlite test-nosqlite.mjs`）：`sqliteAvailable()` → `{"available":false,"reason":"NODE_SQLITE_UNAVAILABLE"}`；`openDatabase()` 抛 `NODE_SQLITE_UNAVAILABLE`（不崩溃进程）→ PASS。
6. 变更自检：`git status --short -- plugins/password-manager data/password-manager .tmp` → 仅 `?? plugins/password-manager/`；`data/`、`.env`、`config.json`、`server.mjs`、`lib/`、其它 `plugins/*`、`plugins-ui/`、`public/`、`scripts/check.mjs` 均未触碰；沙箱 `.tmp/session-2026-12-19/task-015/` 已删除（`.tmp/session-2026-12-19/` 空目录保留）。`npm run check:offline` 按派发词在 UNC 环境不可用、不依赖（由 TASK-020 在目标机执行）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 0.5h（4 文件实现 + 3 套沙箱单测 + 旧 Python 双向互解；远低于估时，共享盘读写延迟计入）

## 发现与建议（卡外问题登记处，不顺手修）

- 旧 `crypto.py` 在 Windows 依赖 ctypes `find_library("crypto")`（本机返回 None → 回退 `libcrypto.so` 抛 `FileNotFoundError`）；本卡测试在沙箱脚本内存中 monkeypatch 指向 Python 自带 `libcrypto-3.dll` 完成真机双向互解（未改旧文件）。若 QA 在 Windows 复跑 AC-30，可复用同一方式，或按设计在 Linux 目标机执行。
- SQLite WAL 在 UNC 共享盘沙箱可用（`journal_mode=wal` 生效），但 SMB 锁语义弱于本地盘；本层单连接 + 串行队列已保证单进程内串行。建议 TASK-016 不额外开第二个连接（备份 `VACUUM INTO` 走 `runSerial(raw)` 同一连接）。
- `groups.name` 的 UNIQUE 是二进制比较（旧 schema 原样保留，`alpha` 与 `ALPHA` 可并存）；`listGroups/listItems` 排序用 `COLLATE NOCASE`（与旧实现一致）。设计未要求大小写不敏感重名，本层不改旧约束；若 TASK-016/QA 期望大小写不敏感冲突，需另行裁定（属设计补充，不在本卡）。
- 空明文边界（旧实现既有行为）：旧 `_parse_envelope` 要求三段非空，因此旧 `encrypt('')` 产出的 `v1:<iv>..<tag>` 会被旧/本实现 `decrypt` 判为 `CRYPTO_MALFORMED`；本实现逐字节保持一致（未"修正"）。设计仅限制 `value` ≤8192 字节未定最小长度；建议 TASK-016 写入校验拒绝空 `value`（或在设计允许下裁定），本卡不改旧语义。
- 错误码口径：本层 `getGroup/deleteGroup/listItems({groupId})/createItem/updateItem` 的不存在分组统一 `GROUP_NOT_FOUND`（与设计 §3.7 路由表一致）；旧 Python `get_group` 用 `NOT_FOUND`、`delete_group` 返回 bool —— 请 TASK-016 以本卡契约映射 HTTP（404 `GROUP_NOT_FOUND` / `NOT_FOUND`）。
- `node:sqlite` 动态 `import('node:sqlite')` 会让 Node 22.23 向 stderr 打一条 `ExperimentalWarning`（运行时行为，非插件日志、不含敏感值）；AC-35 检查 stderr 时需知悉。`sqliteAvailable()` 探测结果在进程内缓存（Node 运行时能力不变）。
- `db.mjs` 每次 helper 调用现 `prepare`（未缓存 Statement）；在 ≤1000 条目 P95≤100ms 目标下足够，如后续压测需要可在不改语义下加语句缓存。
- 真实库解锁/明文比对（AC-31）未在本卡做（无真实主密码、禁止打印）；本卡仅验证结构与计数，真机解锁由 QA/主控按 AC-31 执行。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-013；与 TASK-014 并行） |
| 2026-12-19 | doing | 主控置 doing 并派发 prog-t15；按设计 §3.7 + DECISION-003 开工，只读核对旧 `crypto.py`/`db.py`/`schema.sql`/`group_service.py`/`item_service.py`/`auth_service.py` |
| 2026-12-19 | doing → done（待主控复核/提交） | prog-t15：新增 `plugins/password-manager/{session,crypto,schema,db}.mjs`；`node --check` 4/4、禁用项 grep 0 命中；沙箱单测 session 34/34、crypto 50/50（含旧 Python 双向互解 + verifier 无 AAD）、db 70/70（含真实库副本结构检查/原件哈希不变/并发串行/打开失败分类），`--no-experimental-sqlite` 降级 PASS；沙箱已清理；`data/`/`.env`/`config.json` 等未触碰 |
