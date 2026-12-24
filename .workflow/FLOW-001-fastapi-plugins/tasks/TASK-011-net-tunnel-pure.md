---
id: TASK-011
flow: FLOW-001-fastapi-plugins
name: net-tunnel 纯函数模块（零依赖 TOML 子集 + 转换核心）
depends: [TASK-009]
parallel_group: G6
phase: P1
status: done
owner: prog-t11
created: 2026-12-19
updated: 2026-12-19
---

# TASK-011：`net-tunnel` 纯函数模块（`toml.mjs` 零依赖 TOML 子集 + 转换核心）

## 目标（做什么、做到什么程度）

按设计 §3.6 实现零依赖 TOML 子集解析/序列化（`plugins/net-tunnel/toml.mjs`）与端口规则→FRP TOML→Rathole TOML 的纯转换函数（可放同目录 `convert.mjs`）：支持 `#` 注释、`[table]`、`[[array.table]]`、字符串/数字/布尔/字符串数组；不支持的语法（内联表 `x = { a = 1 }`、多行字符串等）返回 `TOML_UNSUPPORTED` 带行号；1MB 上限 `FILE_CORRUPT`；保留注释、`auth.token`/token 占位、中文/空格服务名替换、跳过 `https/https2http`、同 `local_addr` 合并、bind 起始端口 65000+ 与回绕冲突 `PORT_EXHAUSTED`、`# url:` 备注；纯函数，无 IO/无网络请求。

## 验收标准（逐条自测并留证据）

- [x] AC-25：TOML 子集单测通过：注释/标准表/数组表/字符串/整数/浮点/布尔/字符串数组解析与 dump 往返稳定；内联表与多行字符串返回 `{ok:false,error:{code:'TOML_UNSUPPORTED',line}}`；>1MB 输入返回 `FILE_CORRUPT` ｜证据: node 单测输出（卡片「自测证据」A1/A2/A7/A8）
- [x] 端口 JSON→FRP 转换：过滤 `active:false`、`requestHeaders.set.x-from-where=frp`、`auth/transport` 点号键展开与还原、`common`/`other_sections` 保留；转换结果可被再次解析 ｜证据: fixture 断言输出（B1/B2/B3）
- [x] FRP→Rathole 转换：跳过 `https/https2http`、中文/空格服务名转 `_zh_`/`_space_`、token 占位 `your_secret_token_*`、同 `local_addr` http/tcp 合并、无 `remotePort` 时按 `defaultBindStartPort` 递增、超出 65535 回绕并冲突时报 `PORT_EXHAUSTED` ｜证据: 单测输出（C1/C3/C4）
- [x] 源码无 `console.*`/`setInterval`/监听端口/第三方 import；`node --check` 通过（AC-5/AC-50） ｜证据: 命令输出（见「自测证据」静态检查）

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/net-tunnel/toml.mjs`（新增）
- `plugins/net-tunnel/convert.mjs`（可选新增同目录纯转换模块；若实现放 `toml.mjs` 则仅一项，卡内需注明）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.6、§5（TOML 行数/大小、bind 起始端口、默认值）、§6（畸形 TOML）。
- 原实现用 `tomlkit`，Node 零依赖约束下自行实现最小子集；不照搬 Python 代码，只对齐语义。
- 不读取 `port_datas.json`/`.env`（由 TASK-012 的插件主体读取后传入纯函数）。
- 落地：纯函数拆两个文件（均在 touches-files 内）——`plugins/net-tunnel/toml.mjs`（TOML 子集读写）、
  `plugins/net-tunnel/convert.mjs`（转换核心）。两文件合计 952 行、零第三方 import（convert 仅 `import ... from './toml.mjs'`）。

### 导出 API 契约（TASK-012 按此对接）

**`plugins/net-tunnel/toml.mjs`**

| 导出 | 签名 | 说明 |
|---|---|---|
| `TOML_MAX_BYTES` | `number` = `1048576` | 1MB 上限（UTF-8 字节） |
| `TOML_COMMENTS` | `Symbol` | 挂在表对象/Map/数组表项上的注释数组（`string[]`），stringify 在表头前输出 `# 注释`（空串输出空行；注释内换行压成空格防注入） |
| `stringifyToml` | `(value, { header?: string[] } = {}) => string` | 顶层必须为 plain object 或 `Map`（Map 保证动态键/数字样键插入顺序）；支持嵌套表 `[a.b]`、数组表 `[[a.b]]`、点号键（值位置键含 `.` 视为路径，如 `'auth.token'`、`'requestHeaders.set.x-from-where'`；表头路径段按字面键，含点号/特殊字符自动加引号转义）、双引号字符串（`#` 不转义）、整数/浮点/布尔、标量内联数组；`undefined`/`null` 跳过；仅子表无标量的父表不单独输出表头；输出 LF、末尾换行、键顺序确定（标量先于子表，各自按插入顺序）。不支持类型（函数/NaN/混排数组/嵌套数组）抛 `TypeError` |
| `parseToml` | `(text) => {ok:true, value} \| {ok:false, error:{code, line, message}}` | 只吃本模块生成子集 + 标准 TOML 常见写法（`[a.b]`、`[[a.b]]`、`[a.b]` 进入最近 `[[a.b]]` 项、引号键、点号键、行尾注释、CRLF/BOM）。不支持：内联表 `{...}`、多行字符串 `"""`/`'''`、单引号字符串、日期/时间、`0x`/`_`/`inf`/`nan`、嵌套/跨行数组、非法转义、重复键/重复表/表冲突、多余内容 → `TOML_UNSUPPORTED` + 1-based `line`；UTF-8 > 1MB → `FILE_CORRUPT`；非字符串 → `VALIDATION`（line 0）。点号键按 TOML 语义展开为嵌套对象（`auth.token="x"` → `{auth:{token:'x'}}`），`"a.b"` 引号键保留字面键；不抛异常 |
| `parseHeaderLine` | `(rawLine) => {ok:true, array, segments} \| {ok:false, message}` | 仅供 convert/内部复用的辅助：解析 `[a.b]` / `[[a.b]]` 表头（含引号段） |
| `parseKeyPath` | `(source) => {ok:true, segments} \| {ok:false, message}` | 辅助：解析键路径字符串 |

**`plugins/net-tunnel/convert.mjs`**

| 导出 | 签名 | 返回 |
|---|---|---|
| `convertPortsToFrpToml` | `(portData, { dryRun = false } = {})` | `{ok:true, toml, summary:{proxies, skipped, bytes}}` \| `{ok:false, error:{code, message}}`（`VALIDATION`） |
| `convertPortsToFrpTomin` | 同 `convertPortsToFrpToml` 的别名（派发词拼写） | 同上 |
| `convertFrpToRathole` | `(frpText, { defaultBindStartPort = 65000, minBindPort = 1024, maxBindPort = 65535 } = {})` | `{ok:true, toml, summary:{services, skipped, merged, preview}}` \| `{ok:false, error:{code, line?, message}}`（透传 `TOML_UNSUPPORTED`/`FILE_CORRUPT`；`VALIDATION`；`PORT_EXHAUSTED`） |
| `parseRatholeServicesForLucky` | `(ratholeText)` | `{ok:true, services:[{serviceName, bindAddr, urls:string[]}]}` \| `{ok:false, error}`（透传 TOML 错误；`VALIDATION`） |
| `DEFAULT_BIND_START_PORT` / `MIN_PORT` / `MAX_PORT` | `65000` / `1024` / `65535` | 常量 |

**语义定稿（实现口径，供 TASK-012 与 QA 对齐）**

- `ports`：
  - `proxies` 按对象插入顺序逐桶合并；桶非数组、条目非对象、`localPort/remotePort` 越界、`customDomains` 非字符串数组 → `VALIDATION`；`proxies` 缺省视作 `{}`；`metadata` 完全不输出。
  - 代理字段白名单及固定顺序：`name`、`type`（缺省用桶名）、`localIP`、`localPort`、`remotePort`、`customDomains`（非空才输出）、`requestHeaders.set.x-from-where = "frp"`；`active`/`plugin`/其它字段不透传。
  - `requestHeaders` 非空（对象有键/数组有元素/非空串）时只输出约定键 `requestHeaders.set.x-from-where = "frp"`，不透传其原值（与原 `PortsConvert` 语义一致，且避免 header 里的凭据外泄）。
  - `other_sections` 中标量/标量数组键原样放到根（`auth.token`、`transport.tls.enable` 等 → frp 顶层点号键）；对象值的段输出为嵌套表；键 `proxies`/`common` 忽略（由本函数统一生成）。
  - `common` 非空时保留为 `[common]` 表（与原 `restore_from_classified` 写回 `[common]` 的语义一致，frp 支持 `[common]` 段）。
  - `dryRun:true`：任意层级路径匹配 `(^|\.)auth\.token$` 的值替换为 `"***"`（含 `other_sections['auth.token']`、`common.auth.token`），输出全文不含真实 token；函数不写盘，仅返回文本。
  - 文件头一行注释标明生成来源与 dryRun 状态；`summary.bytes = Buffer.byteLength(toml,'utf8')`。
- `rathole`：
  - `proxies` 缺省 → 0 服务；`proxies` 非数组 → `VALIDATION`。`serverAddr/serverPort` 先取根、再取 `[common]`，缺省 `x.x.x.x` / `7000`。
  - 只转 `tcp`/`udp`（`type` 不区分大小写），其余（`http/https/https2http/stcp/xtcp/sudp/tcpmux`/缺失/未知）计 `skipped`。
  - 服务名：`/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g → '_zh_'`（逐字符替换，与原规则一致）、`' ' → '_space_'`；转换后**重名不覆盖**，依次追加 `_2`/`_3`（原 Python 会静默覆盖，这是本实现的有意修正）。
  - `server.bind_addr` 端口：有效 `remotePort` 直接用；缺失时从 `defaultBindStartPort` 起选第一个未被占用端口（预占所有探测到的显式 `remotePort`），超过 `maxBindPort` 回绕到 `minBindPort`，范围全占用 → `PORT_EXHAUSTED`（不产出半截文本）。`minBindPort/maxBindPort` 仅作边界测试用，默认 1024/65535，TASK-012 正常只传 `defaultBindStartPort`。
  - 去重：按 `type + local_addr`（`localIP or 127.0.0.1` + `localPort or 22`）保留第一条，后续重复计 `merged`（不做原 Python 的 http/tcp 互换分支）。
  - 输出结构：根表顺序 `server`（`bind_addr` → `transport.type="tcp"` → `services`）、`client`（`remote_addr` → `transport.type="tcp"` → `services`）；每个服务 `token = "your_secret_token_<service_name>"`，`udp` 两侧加 `type = "udp"`；文件头注释含 noise 传输模板（注释态）与 pattern 说明；服务端表头前输出 `# 服务: <原名> - 服务器端配置`，`customDomains` 非空时追加 `# url:["a.com","b.com"]`（JSON 数组；客户端表不重复写 `# url:`）。
  - `summary.preview`：生成服务名逗号拼接，截断 ≤200 字符，不含 token 文本；无服务时为 `(无 tcp/udp 服务)`。
- `lucky` 输入：`parseRatholeServicesForLucky` 先用 `parseToml` 校验结构（畸形直接透传 `TOML_UNSUPPORTED` + 行号），再行扫描：`# url:`（正则 `^#\s*url\s*:`）注释挂到**下一个** `[server.services.<name>]` 表头对应的服务（表头为其他表时清空悬挂注释）；`urls` 必须是 JSON 字符串数组，否则记 `[]`；返回顺序为服务表头出现顺序，包含全部服务（`urls` 可为空数组，由 TASK-012 决定是否生成子规则）；`bindAddr` 取该服务 `bind_addr`（缺失为空串）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （待主控自动提交后回填 sha） | `plugins/net-tunnel/toml.mjs`（新增，470 行） | 零依赖 TOML 子集：`stringifyToml` / `parseToml` / `parseHeaderLine` / `parseKeyPath` / `TOML_COMMENTS` / `TOML_MAX_BYTES` |
| （待主控自动提交后回填 sha） | `plugins/net-tunnel/convert.mjs`（新增，482 行） | 纯转换核心：`convertPortsToFrpToml`（别名 `convertPortsToFrpTomin`）/ `convertFrpToRathole` / `parseRatholeServicesForLucky` |
| （待主控自动提交后回填 sha） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-011-net-tunnel-pure.md` | 本卡回填（API 契约 / 自测证据 / 发现） |

未新增依赖；未改 `package.json`/`server.mjs`/`scripts/check.mjs`/其它插件；`data/`、`.env` 未触碰。

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（v22.23.2）。单测脚本与输出放在
> `.tmp/session-2026-12-19/task-011/`（`unit.mjs`、`dump.mjs`、`dump.out`），按纪律已在本卡回填后清理。
> UNC 下 `npm run check:offline` 不可用（派发词注明），未运行；本卡只新增纯函数文件，无路由/页面/既有模块改动。

### 1. 静态检查

```
$ node --check plugins/net-tunnel/toml.mjs && node --check plugins/net-tunnel/convert.mjs
（exit 0，无输出）

$ grep -nE "console\.|setInterval\(|listen\(|fetch\(|node:fs|from 'fs'|require\(" plugins/net-tunnel/*.mjs
(no match)

$ grep -n "fs" plugins/net-tunnel/*.mjs
(no 'fs' match)

$ grep -n "^import" plugins/net-tunnel/*.mjs
plugins/net-tunnel/convert.mjs:32:import { parseToml, stringifyToml, parseHeaderLine, TOML_COMMENTS } from './toml.mjs'
（toml.mjs 无 import；两文件均无第三方依赖 / 无 node: 内置模块 import；字节计数用全局 Buffer.byteLength）
```

### 2. 单测（`node .tmp/session-2026-12-19/task-011/unit.mjs`，`node:assert/strict`）

```
PASS  A1 parse sample ok
PASS  A2 stringify(parse(text)) roundtrip stable + deterministic
PASS  A3 字符串内 # 不转义；转义字符还原
PASS  A4 键顺序确定（对象插入顺序 / Map 任意键顺序）+ 引号键
PASS  A5 点号键（含特殊键段）与注释/文件头/嵌套表/数组表
PASS  A6 空表/空数组/空根（根标量先于子表）
PASS  A7 不支持语法 → TOML_UNSUPPORTED 行号正确
PASS  A8 >1MB → FILE_CORRUPT；非字符串 → VALIDATION；恰好 1MB 可解析
PASS  A9 CRLF / BOM / 行尾注释 / 引号键解析
PASS  A10 parseHeaderLine / parseKeyPath 辅助函数
PASS  A11 stringify 类型守卫（抛 TypeError 由调用方捕获）
PASS  B1 ports→frp 非 dryRun：白名单字段 / 过滤 active:false / 点号键 / common / 无运行字段
PASS  B2 ports→frp dryRun：token 掩码 ***，全文无哨兵
PASS  B3 ports→frp 边界与校验
PASS  C1 frp→rathole 主体：跳过非 tcp/udp、_zh_/_space_、token 占位、端口分配、merged、# url:
PASS  C2 parseRatholeServicesForLucky：服务顺序 / bindAddr / # url: 挂载
PASS  C3 无 remotePort 时从 defaultBindStartPort 递增（含回绕）
PASS  C4 端口耗尽 → PORT_EXHAUSTED（缩小范围构造）
PASS  C5 服务名转换与重名去重（不静默覆盖）/ 异常输入透传
PASS  C6 服务名含换行/特殊字符不注入 # url: 注释

TOTAL 20  CASE  PASS 20  FAIL 0
```

用例覆盖要点（逐条对应 AC）：
- **A1/A2（AC-25）**：样例覆盖 `#` 注释、`[table]`、`[table.sub]`、`[[proxies]]`、`[proxies.plugin]` 子表、字符串含 `#`/转义/空串、整数/负数/浮点/指数、布尔、`["a#b","c",1,true]`、点号键；`stringifyToml(parseToml(text).value)` 与原文 parse 结果 `deepStrictEqual`，二次往返 byte 级一致，两次 stringify 相同。
- **A7（AC-25）**：19 条不支持语法全部 `TOML_UNSUPPORTED` 且行号逐一断言正确（内联表 `b = { x = 1 }` 第 2 行、多行 `"""` 第 3 行、`'''`、日期、单引号串、嵌套数组、未闭合字符串、重复键、重复表、表后多余内容、`[t` 未闭合、`[[t]`、`1_000`、`0x10`、`a == 1`、坏转义、`[a]`+`[[a]]` 冲突）。
- **A8**：`TOML_MAX_BYTES+1` 字节 → `{ok:false, error:{code:'FILE_CORRUPT', line:number}}`；恰好 1MB 可解析；非字符串 → `VALIDATION`。
- **B1/B2（AC-20 纯函数侧）**：fixture `portData` 含 `common`（含嵌套 `auth.token`）、`tcp` 1 条 active:true + 1 条 active:false、`http` 1 条带 `customDomains` 与 `requestHeaders`、`udp:[]`、`stcp` 1 条、`metadata`（`total_proxies/analysis_time/source_file`）、`other_sections`（`auth.token=SENTINEL_TOKEN_9f8e7d6c5b4a`、`auth.method`、`transport.tls.enable`、`transport.poolCount`、`webServer.addr`）：
  - 非 dryRun：`summary {proxies:3, skipped:1, bytes:<byteLength>}`；`auth.token = "SENTINEL..."` 真实保留；`auth.method`/`transport.tls.enable`/`transport.poolCount`/`webServer.addr` 展开为顶层点号键；`[common]` 保留；`analysis_time`/`total_proxies`/`source_file`/`disabled-rule`/`active`/`plugin` 全文不出现；`[[proxies]]` 3 条；仅 http 规则输出 1 行 `requestHeaders.set.x-from-where = "frp"` 且不透传 `Host`；`parseToml` 再解析成功并断言字段。
  - dryRun：输出含 `auth.token = "***"` 与 `token = "***"`（common 嵌套同样掩码），全文不含哨兵值与 `COMMON_SECRET_1`；可再解析。
- **C1/C2（AC-21 纯函数侧）**：由 `convertPortsToFrpToml` 生成 frp 再转 rathole：`summary {services:4, skipped:3, merged:1}`；服务名 `服务 A → _zh__zh__space_A`；`token = "your_secret_token_<name>"`；`http(web)/https(tls)/stcp-only` 不生成服务、`dup-same-local` 合并；`udp` 两侧 `type="udp"`；`with-domain` 无 remotePort 且 65000 已被显式 remotePort 占用 → 分配到 65001，`explicit-65000` 保留 65000，`dns` 分配到 65002（端口分配依次 65000→65001→65002 且跳过已占用）；输出含 `# url:["c.example.com","d.example.com"]`、`# 服务: ...`、文件头与注释态 noise 模板；`parseRatholeServicesForLucky` 返回 4 个服务（顺序同表头出现顺序），仅 `with-domain` 的 `urls` 非空；手写文件（引号服务名 `"my.svc"`、`# url:` 在表头前、非 JSON 注释）断言通过。
- **C3/C4**：`defaultBindStartPort:65534` → 65534、65535、回绕 1024；缩范围 `{1024,1025}` 3 个无 remotePort 服务 → `{ok:false, error:{code:'PORT_EXHAUSTED'}}` 且无 `toml`；start=1025 时第二个回绕到 1024 可用、第 3 个耗尽；参数非法（80 / 1.5 / min>max）→ `VALIDATION`。
- **C5/C6**：重名中文（`中文`/`法语`→同为 `_zh__zh_`）第二者变 `_zh__zh__2`（不静默覆盖）；缺 type/未知类型计 skipped；`[proxies]` 非数组 → `VALIDATION`；TOML 错误透传 `line:2`；>1MB → `FILE_CORRUPT`；服务名内含 `\nurl:[...]` 不会注入 `# url:`（C6：`urls:[]`，TOML 仍可解析）。

### 3. 产物抽样（`dump.mjs` 输出要点，已人工核对格式）

frp（dryRun）：
```
# 工作台 net-tunnel / ports 步骤生成：port_datas → frpc.toml 子集（dryRun 预览，auth.token 显示为 ***）

auth.token = "***"
auth.method = "token"
transport.tls.enable = true

[common]
serverAddr = "203.0.113.10"
serverPort = 7000

[[proxies]]
name = "web"
type = "http"
...
requestHeaders.set.x-from-where = "frp"
```

rathole（节选）：
```
# Rathole 配置文件（工作台 net-tunnel / rathole 步骤自动生成，来源：frpc.toml 子集）
...（noise 模板注释）...
[server]
bind_addr = "0.0.0.0:7000"

[server.transport]
type = "tcp"

# 服务: web-with-domain - 服务器端配置
# url:["c.example.com"]
[server.services.web-with-domain]
bind_addr = "0.0.0.0:65000"
token = "your_secret_token_web-with-domain"
...
[client]
remote_addr = "203.0.113.10:7000"
```

`parseRatholeServicesForLucky` 结果：`{"ok":true,"services":[{"serviceName":"_zh__zh__space_A","bindAddr":"0.0.0.0:6000","urls":[]},{"serviceName":"web-with-domain","bindAddr":"0.0.0.0:65000","urls":["c.example.com"]},{"serviceName":"dns","bindAddr":"0.0.0.0:65001","urls":[]}]}`

### 4. 变更范围自检

`git status --short`：`plugins/net-tunnel/`（未跟踪，仅 `toml.mjs`/`convert.mjs`）与 `.workflow/FLOW-001-fastapi-plugins/`（本卡）属本卡；其它 `M`/`??` 项（`server.mjs`、`scripts/check.mjs`、`public/*`、`lib/*`、`plugins/port-manager` 等）为本 FLOW 其它卡既有改动，本卡未触碰。`.tmp/session-2026-12-19/task-011/` 为本次临时子目录，已清理。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 0.5d（单会话完成：读设计/参考 → 实现两模块 → 单测 20 例全绿 + 产物抽样核对）

## 发现与建议（卡外问题登记处，不顺手修）

- **设计口径澄清（已按此实现，供 TASK-012/QA 对照）**：①`ports` 输出把非空 `common` 保留为 `[common]` 表（与原 `restore_from_classified` 语义一致），`other_sections` 的标量键（`auth.token`/`transport.tls.enable` 等）才是 frp 顶层点号键；②设计写「跳过 `http/https/https2http`」，本实现「只转 tcp/udp」，故 `stcp/xtcp/sudp/tcpmux` 也计 `skipped`（与「只转 tcp/udp」一致）；③`requestHeaders` 非空仅输出 `requestHeaders.set.x-from-where = "frp"`，不透传原 header 值（防凭据外泄）；④服务名转换后重名（如「中文」「法语」都变 `_zh__zh_`）时追加 `_2/_3`，不沿用原 Python 的静默覆盖；⑤`# url:` 注释只写服务端表头前（客户端表不重复写），解析约定为「挂到下一个 `[server.services.<名>]` 表头」。
- **`parseToml` 数字样键顺序**：parse 返回普通 JS 对象，数字样键（如服务名 `"123"`）在 JS 中会排前；`stringifyToml` 侧用 `Map` 保证写出顺序确定，`parseRatholeServicesForLucky` 的顺序取自文件行扫描不受影响。仅影响 `parseToml(...).value` 上 `Object.keys` 顺序，不影响语义。
- **值位置的字面含点号标量键**：`stringifyToml` 约定「值位置键含 `.` 即点号键路径」，`"a.b" = 1` 解析后往返会变成 `a.b = 1`（语义不同 TOML）。本项目产物不会产生此类键（含点号字面键只出现在表头路径，如服务名 `[server.services."my.svc"]`，往返保持）。若后续有人手写此类标量键需注意。
- **重复显式 `remotePort`**：两个 tcp 代理显式填同一 `remotePort` 时按设计不去重（只按 `local_addr+type` 去重），两者都会生成相同 `bind_addr`；该数据在 frp 侧本已冲突（port-manager 有同类型 remotePort 冲突校验），未额外处理，若需拦截建议在 TASK-012 或后续卡决定是否报 `VALIDATION`。
- **单测未落仓库**：本卡 touches-files 不含 `tests/`/`scripts/check.mjs`，20 例单测脚本为一次性产物已清理；AC-25 提到 `check.mjs` 断言，建议 TASK-012（或 QA 卡）把等价断言并入 `scripts/check.mjs` 纯函数组（可直接用 `import('plugins/net-tunnel/toml.mjs')` 等）。若需要我把脚本原样交给 TASK-012 可另行派发。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-009；与 TASK-010 并行） |
| 2026-12-19 | doing（实现 + 自测完成，待主控 review/提交） | prog-t11：新增 `plugins/net-tunnel/toml.mjs`（TOML 子集读写）与 `plugins/net-tunnel/convert.mjs`（ports→frp→rathole + lucky 子规则解析）；单测 20/20 PASS、`node --check` 通过、无 console/setInterval/fs/fetch；API 契约与语义口径已写入本卡「导出 API 契约」；临时目录已清理 |
