---
id: TASK-017
flow: FLOW-001-fastapi-plugins
name: password-mcp 插件 + 路由
depends: [TASK-016]
parallel_group: G10
phase: P2
status: done
owner: prog-t17
created: 2026-12-19
updated: 2026-12-19
---

# TASK-017：`password-mcp` 插件 + `/api/password-mcp/*` 路由

## 目标（做什么、做到什么程度）

按设计 §3.7 实现 `plugins/password-mcp/index.mjs`（`name:'password-mcp'`、`deps:['password-manager']`；`ready(ctx)` 取 `password-manager` API；自身不 import crypto/不打开 DB；方法 `verifyBearer(header)/listGroups()/listItems()/getToken({id?,group?,name?})/status()`；凭据 `PASSWORD_MANAGER_MCP_TOKEN` 未设置→接口 503 `MCP_TOKEN_UNSET`（health 返回 `tokenConfigured:false`）；`getTokenEnabled` 默认 true、`rateLimitPerMinute` 默认 30（1–600，进程内 1 分钟窗口仅 get_token）；`list_items` 永不含 value；列表/分组只调 `password-manager` 无 value 方法；getToken 只调 `revealItemForMcp`；常时比较 bearer）；在 `server.mjs` 追加 `/api/password-mcp/{health,list_groups,list_items,get_token}` 4 条路由（不另起进程/端口）。

## 验收标准（逐条自测并留证据）

- [x] AC-34：设沙箱 `PASSWORD_MANAGER_MCP_TOKEN=TestMcpToken`：health 200 `{ok:true,tokenConfigured:true,unlocked,...}`；无/错 Bearer → 401 `UNAUTHORIZED`；`list_groups` 返回分组含 itemCount；`list_items` 无 value 字段；`get_token?id=` 与 `?group=&name=` 返回 `{id,name,value}`；缺参/多参 400 `VALIDATION`；`getTokenEnabled=false` → 403 `GET_TOKEN_DISABLED`；vault 锁定 → 428 `VAULT_LOCKED`；未设 token → 503 `MCP_TOKEN_UNSET` 且 health `tokenConfigured:false` ｜证据: curl 输出
- [x] 限流：`rateLimitPerMinute` 调小（如 2）连续 get_token 超出 → 429 `RATE_LIMITED` ｜证据: 输出
- [x] AC-35/AC-55：哨兵 token/明文不出现在错误响应/日志；统一错误信封；插件 `deps`/停用 `password-manager` 时 `checkToggle` 阻止停用提示依赖方；无 console/setInterval/监听端口；停用/未装载路由 503 ｜证据: 源码/输出
- [x] 不接触主密钥/不直接读 `vault.db`（源码无 `node:sqlite`/`createDecipheriv`/`scrypt`） ｜证据: grep

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/password-mcp/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/password-mcp/*` 4 条路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.7 的 `password-mcp` 小节、§5（`rateLimitPerMinute`）、§6；ESSENCE-004 对齐：只读代理不解密、列表不返 value、reveal 可关闭。
- 鉴权在 server.mjs 调 `plugin.verifyBearer(req.headers.authorization)`（插件内部常时比较），错误统一映射；不写新进程/不启 MCP 服务。
- 与 TASK-018 并行（不同文件）。
- 落地实现（`plugins/password-mcp/index.mjs`，407 行；全部运行态在 `setup(ctx)` 闭包内，模块级仅 `activeState` 供加载器无参 `ready/teardown` 调用）：
  - 注册元数据：`name:'password-mcp'`、`version:'1.0.0'`、`deps:['password-manager']`、`description` 82 字符；`configSchema`：`getTokenEnabled`（boolean，default true）、`rateLimitPerMinute`（number，default 30，min 1，max 600，step 1）；只用 `pluginConfig(ctx,'password-mcp',configSchema)` 热读（每次 getToken/status 现读 `ctx.getConfig()`，不缓存）。
  - 依赖边界：import 仅 `node:crypto` 的 `timingSafeEqual`（**只做 token 常时比较，不做任何加解密/派生**）+ `../../lib/plugin-config.mjs` + `../../lib/envfile.mjs`；不打开 DB、不接触主密钥；`ready(ctx)` 记 `pm = ctx.plugins.get('password-manager')`，`teardown()` 置 closed/清空 rate 窗口（幂等不抛错）。
  - `verifyBearer(headerValue)`：现读 `readEnvKey(ctx.ROOT,'PASSWORD_MANAGER_MCP_TOKEN')`；未配置 → `{ok:false,status:503,error:{code:'MCP_TOKEN_UNSET',message}}`；缺失/错/非 Bearer 方案 → `{ok:false,status:401,error:{code:'UNAUTHORIZED',message:'缺少或无效的访问令牌'}}`（message 不含 `Bearer` 字样，满足 AC-55）；正确 → `{ok:true}`。`secureEqual` 长度不等时也做一次等长比较后返回 false。
  - `status()` → `{ok:true, tokenConfigured, enabled, unlocked}`（`tokenConfigured` 现读 `.env`；`unlocked` 取 `pm.status().unlocked`，pm 缺失/抛错时为 false，不抛错）；health 路由不校验 bearer。
  - `listGroups()`：只调 `pm.listGroups()`；显式投影 `{id,name,description,itemCount}`（**不直传 pm 对象**，不带 createdAt/updatedAt/value）；itemCount 归一为非负整数。
  - `listItems({group?|groupId?})`：只调 `pm.listGroups()`（分组过滤定位）+ `pm.listItemsForMcp()`（**无 value 方法**）；`group` 支持分组 id 或名称（先 id 后名称精确匹配），不存在 → 404 `GROUP_NOT_FOUND`；输出显式投影 `{id,groupId,name,metrica}`（**永不含 value/valueCipher/hasValue/时间戳**）；`group` 与 `groupId` 同时给且字符串不等 → 400 `VALIDATION`。
  - `getToken({id?|group?|groupId?, name?})`：检查顺序 = ① `getTokenEnabled=false` → 403 `GET_TOKEN_DISABLED`（先于其他判断）→ ② 参数校验（`id` 与 `group/name` 混给、两种定位都缺/不完整、`group`/`groupId` 冲突 → 400 `VALIDATION`）→ ③ pm 不可用 → 503 `RUNTIME_UNAVAILABLE` → ④ 限流（进程内 1 分钟滑动窗口，仅 get_token 计数，**仅通过参数校验的调用计数（含随后 428/404）**，超限 → 429 `RATE_LIMITED`，不记本次）→ ⑤ 定位：`id` 直接用；`group+name` 先按 id/名称定分组（找不到 → 404 `NOT_FOUND`）再在 `pm.listItemsForMcp()` 中按 `groupId + name 精确` 找唯一条目（0 条 → 404 `NOT_FOUND`；多条 → 404 `NOT_FOUND`「同名条目不唯一，请改用 id 定位」）→ ⑥ 只调 `pm.revealItemForMcp(targetId)`，成功返回 `{ok:true,id,name,value}`（仅这三字段+ok）；pm 的 `VAULT_LOCKED`(428)/`NOT_FOUND`(404)/`RUNTIME_UNAVAILABLE`(503)/`CRYPTO_*` 透传错误码；pm 抛异常 → `RUNTIME_UNAVAILABLE`。
  - 错误码映射：`passPmError` 把 pm 的 `DB_CLOSED/DB_OPEN_FAILED/NODE_SQLITE_UNAVAILABLE` 归一为 `RUNTIME_UNAVAILABLE`，未知码归 `INTERNAL`；message 取 pm 的中文 message 并截断 ≤300，不回显任何密钥/明文/头原值。
  - 日志：仅 `ctx.log`，meta 只含 `{code}` / `{via:'id'|'group_name'}` / `{pm:'ready'|'missing'}`；不记 Authorization、token、明文、条目名；无 `console.*`/`setInterval(`/`.listen(`。
  - `server.mjs` 路由段（L7122–L7204，+84 行，位于 `/api/password-manager/*` 段之后、`/api/` 404 兜底之前；仅新增、未改既有段）：`GET /api/password-mcp/health`（不校验 bearer，返回 `{ok:true,tokenConfigured,enabled,unlocked}`）；`GET list_groups` / `GET list_items?group=` / `GET get_token?id= | ?group=&name=`（均先 `verifyBearer(req.headers.authorization)`，按结果 `status` 返回 503/401；成功调方法并映射 HTTP 状态）；`group` 为设计表参数名，同时接受 `groupId` 别名（冲突由插件 400）；未知子路径或非 GET → 404 `NOT_FOUND`；插件缺位 → 503 `PLUGIN_UNAVAILABLE`；错误响应统一 `{ok:false,error:{code,message}}`（无额外 status 字段），失败结果顶层的 `status` 只供路由内部/直调用，不透传到响应体。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未手动提交（项目 autoCommit 开启，commit sha 待主控/自动提交回填） | `plugins/password-mcp/index.mjs`（新增，407 行） | `password-mcp` 插件：`verifyBearer/listGroups/listItems/getToken/status`、`deps:['password-manager']`、configSchema、常时比较、1 分钟滑动窗口限流、字段投影防绕过、`ready/teardown` |
| 同上 | `server.mjs`（仅追加 `/api/password-mcp/*` 段，L7122–L7204，+84 行） | 4 条路由（health/list_groups/list_items/get_token）+ 错误码→HTTP 状态映射 + 插件缺位 503；未改既有段（`git diff --numstat -- server.mjs` 删除列 0） |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-017-password-mcp.md` | 本卡回填（实现摘要/接口契约/自测证据/耗时/发现与建议/状态日志） |

## 自测证据

环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2，`node:sqlite` 可用）；沙箱 `.tmp/session-2026-12-19/task-017/`（测试脚本 + 5 个独立实例 A–E 的沙箱目录，**测完已整体清理**）；所有输出仅状态码/错误码/布尔/计数/字段名，**未打印主密码、MCP token、会话 token、条目明文/密文**；根 `.env` 中真实 `PASSWORD_MANAGER_MCP_TOKEN`、`PASSWORD_MANAGER_MASTER_PASSWORD` 仅通过 `lib/envfile.mjs readEnvKey(process.cwd(), …)` 读入内存用于请求 Bearer / setup（`env presence: PASSWORD_MANAGER_MCP_TOKEN=true PASSWORD_MANAGER_MASTER_PASSWORD=true`），未打印/未写卡/未改 `.env`。

1) 静态与禁改检查
- `node --check plugins/password-mcp/index.mjs` → OK；`node --check server.mjs` → OK。
- 插件源码 grep `console\.|setInterval\(|\.listen\(|node:sqlite|createDecipheriv|scrypt` → `NONE`；`import` 仅 `node:crypto`（`timingSafeEqual`，仅 token 比较，不做加解密/派生）、`../../lib/plugin-config.mjs`、`../../lib/envfile.mjs`（零第三方依赖、无新监听端口、无 DB 访问）。
- `git diff --numstat -- server.mjs` → `542 0`（**删除列 0**，未改既有段；相对 TASK-016 的 458 行为本卡追加段 L7122–L7204 共 +84 行；其余为并行卡既有新增）。

2) 沙箱端到端（`.tmp/session-2026-12-19/task-017/test-password-mcp.mjs`，随机端口独立实例；每个实例 `WORKBENCH_CONFIG` 为根 `config.json` 副本（其它插件 `enabled:false`，`password-manager.dbFile='data/password-manager/vault.db'` 经 `WORKBENCH_DATA` 落沙箱新库、`WORKBENCH_TMP/ DATA/TMP/HOME/XDG_CACHE_HOME` 指向沙箱、`WORKBENCH_NO_AUTO_COMMIT=1`））
- **总结果：`SUMMARY passed=306 failed=0`**（5 个实例 A–E + 插件直调）。
- 实例 A（`getTokenEnabled=true, rateLimitPerMinute=30`）：
  - 装载：`/api/plugins` `failed=[]`；`password-mcp` `status=running, deps=["password-manager"]`；schema keys=`getTokenEnabled,rateLimitPerMinute`（boolean default true；number default 30 / min 1 / max 600 / step 1）；`password-manager` `status=running`。
  - AC-34 health：`GET /api/password-mcp/health` → 200 `{"ok":true,"tokenConfigured":true,"enabled":true,"unlocked":false}`（不校验 bearer）；setup 后 → 200 `unlocked=true enabled=true tokenConfigured=true`（字段 key 恰为 `enabled,ok,tokenConfigured,unlocked`）。
  - AC-34 鉴权：`list_groups`/`list_items`/`get_token` 无 Bearer、错 Bearer（`Bearer wrong-test-token-0000`）、非 Bearer 方案（`Token …`）→ 全部 401 `UNAUTHORIZED`；正确 Bearer → 200。错误信封 key 恰为 `{ok:false,error:{code,message}}`。
  - AC-34 只读：setup 201 → 分组 201 → 条目 201（`value='SENTINEL_SECRET_VALUE'`，`metrica='prod'`）；`list_groups` → 200 `groups=1 itemCount=1 keys=description,id,itemCount,name`；`list_items` → 200 `items=1 keys=groupId,id,metrica,name`，`hasValueKey=false`，响应文本不含 `"value"`/`valueCipher`/`hasValue`/哨兵；`list_items?group=名称` / `?group=id` / `?groupId=id` 各命中 1 条；`?group=NoSuchGroup` → 404 `GROUP_NOT_FOUND`；`?group=名称&groupId=id` 不一致 → 400 `VALIDATION`；相同值 → 200。
  - AC-34 get_token：`?id=` → 200 `keys=id,name,ok,value` 且 `valueMatchesSentinel=true`、id/name 匹配；`?group=名称&name`、`?group=id&name`、`?groupId=id&name` → 均 200 且值等于哨兵；缺参 / 缺 name / 缺 group / `id+name` / `id+group+name` / 空参 / `group/groupId` 冲突 → 400 `VALIDATION`；`group` 不存在 / `name` 不存在 / 未知 `id` → 404 `NOT_FOUND`。
  - AC-34 锁定：`POST /api/password-manager/auth/lock` 200 `locked=true` → `health` `unlocked=false`；`get_token?id=` → 428 `VAULT_LOCKED`；锁定态 `list_items`/`list_groups` 仍 200 元数据（响应无 value/哨兵）；重新 unlock 后 `get_token` → 200 值等于哨兵。
  - 依赖联动：`POST /api/plugins/toggle {name:'password-manager',enabled:false}` → 409，`error.message` 含 `password-mcp`（`checkToggle` blocking）。
  - 未知子路径 `GET /api/password-mcp/unknown` → 404 `NOT_FOUND`；`POST /api/password-mcp/health` → 404 `NOT_FOUND`。
  - `/api/logs?limit=300` → 200，不含哨兵/主密码/MCP token，无 `"authorization":"Bearer…"`。
- 实例 B（`rateLimitPerMinute=2`）：setup + 分组/条目后 `get_token?id=` 第 1/2 次 200（值等于哨兵），第 3 次 429 `RATE_LIMITED`；限流后非法参数仍 400 `VALIDATION`（校验先于计数）；`list_groups` 仍 200（仅 get_token 计数）。
- 实例 C（`getTokenEnabled=false`）：`health` 200 `enabled=false tokenConfigured=true unlocked=false`；`get_token?id=` → 403 `GET_TOKEN_DISABLED`（缺参调用也 403，开关先于参数校验）；`list_items`/`list_groups` 仍 200 且 `list_items` 无 value。
- 实例 D（`plugins['password-mcp'].enabled=false`）：catalog `password-mcp` `status=disabled running=false`；`health/list_groups/list_items/get_token` → 全部 503 `PLUGIN_UNAVAILABLE`。
- 实例 E（`plugins['password-manager'].enabled=false`，password-mcp 保持 enabled）：catalog `password-mcp` `status=blocked`；`health` → 503 `PLUGIN_UNAVAILABLE`（依赖 blocked 时插件不装载）。
- 插件直调（`import plugins/password-mcp/index.mjs`，fake ctx 的 `ROOT` 指向沙箱目录）：
  - 未设 token 分支：`ROOT` 指向无 `.env` 的沙箱目录 → `verifyBearer('Bearer anything')` → `ok:false, status:503, error.code='MCP_TOKEN_UNSET'`；`status()` → `{ok:true, tokenConfigured:false, enabled:true, unlocked:true}`。**根 `.env` 未被读取/改动（测试用独立 fake ROOT）**。
  - 测试 token 分支：向沙箱 fake ROOT 写临时 `.env`（值 `TestMcpToken`，非真实 token，测完随沙箱删除）→ `verifyBearer('Bearer TestMcpToken')`/`bearer`(小写 scheme) `ok:true`；错 token/缺头/空串/非字符串 → 401 `UNAUTHORIZED`；`status().tokenConfigured=true`。
  - 防绕过：桩 `pm.listItemsForMcp()` 故意返回含 `value:'LEAK_VALUE'`、`valueCipher:'v1:LEAK_CIPHER'`、`hasValue` 的条目 → `listItems()` 输出 keys 恰为 `groupId,id,metrica,name`，JSON 不含 `"value"`/`valueCipher`/`hasValue`/LEAK；`listGroups()` 输出 keys 恰为 `description,id,itemCount,name`；`getToken({id})` 输出 keys 恰为 `id,name,ok,value`；桩 `pm.calls` 仅出现 `listGroups/listItemsForMcp/revealItemForMcp`（诱饵 `listItems/getItemValue/revealItem` 0 次调用）。
  - 配置热读：改 fake config `getTokenEnabled=false` → `getToken` 403 `GET_TOKEN_DISABLED`、`status().enabled=false`；改 `rateLimitPerMinute=1`（新 setup 实例空窗口）→ 第 1 次 ok、第 2 次 `RATE_LIMITED`、限流后非法参数 `VALIDATION`；日志 capture 不含 token/明文/LEAK。
  - 降级：`pm` 缺失或方法抛异常 → `listGroups/listItems/getToken` 均 `RUNTIME_UNAVAILABLE`，`status().unlocked=false` 不抛错；`teardown()` 幂等不抛错，之后方法 `RUNTIME_UNAVAILABLE`；未调用 `ready` 的上下文同样安全。
- AC-35/AC-55 全局扫描：**非明文响应 60 条、错误消息 28 条（错误码 `GET_TOKEN_DISABLED/GROUP_NOT_FOUND/NOT_FOUND/PLUGIN_UNAVAILABLE/RATE_LIMITED/UNAUTHORIZED/VALIDATION/VAULT_LOCKED`）、5 个子进程 stdout/stderr，敏感值（哨兵/真实主密码/真实 MCP token）命中 = 0**；所有 `/api/password-mcp/*` 错误均 `{ok:false,error:{code,message}}`（error 仅 `code,message` 两键）、message 中文、非空、≤300、不含 `Bearer`。
- 真实数据未被触碰：真实 `data/password-manager/` 三件套 sha256 前后一致（`真实 vault 三件套哈希未变=true`）；测试仅用沙箱 `WORKBENCH_DATA` 子库；根 `.env`/`config.json`/`data/` 未由本卡写入。
- `npm run check:offline`：派发词注明 UNC 共享盘不可用、不依赖，未执行；以 `node --check` + 5 个独立沙箱实例 + 直调 306 项断言替代。
- 清理：`.tmp/session-2026-12-19/task-017/`（测试脚本 + 5 个沙箱 + fake ROOT）已整体删除；测试进程已全部退出（`ps` 检查无残留 `server.mjs`）。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/1d ；实际：约 1.5 小时（单次会话：读设计与 TASK-016 契约、实现插件 + 4 条路由、306 项沙箱断言、清理）。

## 发现与建议（卡外问题登记处，不顺手修）

- **AC-34 的「沙箱 `.env` 设 `PASSWORD_MANAGER_MCP_TOKEN=TestMcpToken`」在 HTTP 沙箱中无法字面复现**：`server.mjs` 的 `ROOT` 固定为项目根（`resolve(server.mjs,'..')`），`ctx.ROOT/.env` 即真实根 `.env`（已有真实 token），而本卡禁止改根 `.env`/启动参数。处理：HTTP 沙箱以根 `.env` 真实 token 作 Bearer（`readEnvKey` 读入不打印），`TestMcpToken` 与「未设 token → 503 `MCP_TOKEN_UNSET` / health `tokenConfigured:false`」用插件直调 + fake `ROOT`（无/临时 `.env`）覆盖；两条路径逻辑同一（`verifyBearer`/`status` 现读 `ctx.ROOT/.env`）。建议 QA 按同法验证，或由主控决定是否给 server 增加 `.env` 路径覆盖开关（涉及启动配置，不在本卡）。
- **`groupId` 兼容别名规则（设计未写）**：设计表 get_token/list_items 用 `group`；为兼容旧 MCP 工具（旧实现用 `groupId`），路由两种参数都接受：只给其一生效；同时给且字符串相等按该值；同时给且不相等 → 400 `VALIDATION`（注意 `group=分组名` 与 `groupId=分组id` 同时给会被判冲突，调用方应只给一个）。如主控要求严格只保留 `group`，删除别名即可（路由+插件 1 处）。
- **get_token 校验/计数顺序**：实现为「getTokenEnabled → 参数校验 → pm 可用性 → 限流计数（含后续 428/404）→ 定位 → reveal」。理由：① `getTokenEnabled=false` 时任何调用直接 403（含缺参），与「关闭后工具不可用」语义一致；② 非法参数不进限流窗口，AC-34 的 400 校验与 rate=2 测试互不干扰；③ 合法调用即使 vault 锁定也计数，避免 428 成为无限探测通道。若 QA 期望「缺参也计入限流」或「428 不计数」，需主控明确后调整。
- **同组同名多条（旧库可能）**：`get_token?group=&name=` 命中多条时返回 404 `NOT_FOUND`「同名条目不唯一，请改用 id 定位」而不任取第一条（防取错密钥）；新库有 `idx_items_group_name` 唯一索引不会出现，仅兼容旧数据防御。
- **`list_items` 输出字段**：按设计表仅投影 `{id,groupId,name,metrica}`（不含 `createdAt/updatedAt/hasValue`）；如后续 UI/QA 期望更多非敏感字段需同步设计表。
- **`list_items`/`list_groups` 在 vault 锁定态返回 200 元数据**：与设计「只读列表无 value、不要求解锁；428 是 get_token 稳定通路」一致，已实测记录。
- **`health` 的 `unlocked` 依赖 password-manager 实时 `status()`**；`password-manager` 降级（`available:false`）时 `unlocked:false`、health 仍 200（`password-mcp` 自身可用），`get_token/list_*` 经 pm 返回 503 `RUNTIME_UNAVAILABLE`。
- **README/docs 未改**：派发词禁改清单包含 `README.md`/`docs/`；接口与 `.env` 键名说明待 TASK-029/主控统一收口（本卡新增键名仅 `PASSWORD_MANAGER_MCP_TOKEN`，已有）。
- **`npm run check:offline` 未跑**：UNC 共享盘不可用（派发词已注明），提交前由主控/QA 在可跑环境补跑（本插件无副作用，沙箱下不触碰真实 `data/`/`.env`）。
- **工作树既有脏改动**：`git status` 中 `.env`/`config.json`/`server.mjs`（并行卡既有追加）/`.gitignore`/`public/*`/`plugins-ui/manifest.json`/`scripts/check.mjs` 与既有 `data/` 改动均非本卡引入；本卡只新增 `plugins/password-mcp/index.mjs`、追加 `server.mjs` L7122–L7204、改本任务卡。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-016） |
| 2026-12-19 | doing（实现+自测完成，待主控/QA 验收） | 新增 `plugins/password-mcp/index.mjs`（407 行）；`server.mjs` 追加 `/api/password-mcp/*` 4 条路由段（+84 行，删除列 0）；沙箱 5 实例 + 直调 306 项断言全 PASS（AC-34/限流/AC-35/AC-55/AC-4）；真实 vault 三件套哈希未变；沙箱已清理；未提交（待 autoCommit/主控回填 commit） |
