---
id: DECISION-002
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 项目负责人 / 主控
created: 2026-12-18
updated: 2026-12-18
---

# DECISION-002：内网穿透联动链的调度与实现方式（`net-tunnel`）

## 背景

原 fastapi 的联动机制由三部分组成：`watchdogs/watchdogs.py` 用 watchdog 监听 `port_datas.json`（`ObserverList`），文件变更时依次调 `PortsConvert → Rathole → LuckyAPI → OnePanel → fnos` 全链（`watchdogs.py:16-29`）；`automatic/*` 五步用 `tomlkit` 读写 TOML、`requests` 同步调远端（async 路由内阻塞）、`LuckyAPI` 每次请求 `time.sleep(8)`；`fnos.py` 用 Docker SDK `docker.from_env()` 重启容器、Windows 跳过。原配置在 `config/*.ini`（含明文 API Key/OpenToken，不摘录），路径/地址/容器名均容器内硬编码（如 `/data/mount_data/...`、`/opt/1panel/...`、LuckyAPI 默认 baseUrl 含外网 IP）。

工作台约束：Node ≥20 纯 ESM **零第三方依赖**（不能引 `tomlkit`/`dockerode`/`toml` npm 包）；唯一调度源 `lib/scheduler.mjs`、禁止第二调度进程与 `setInterval`（`docs/00-architecture.md`、`docs/02-scheduler.md`）；配置走 `config.json` + `.env`。需要决定：变更监听怎么做、TOML 怎么处理、Docker 怎么调、异步超时/错误怎么收、凭据怎么放。

## 候选方案

| 决策点 | 方案 | 优点 | 缺点/代价 |
|---|---|---|---|
| 变更监听 | A. 新起子进程/`setInterval` 轮询 | 最贴近原实现 | 违反唯一 tick 源与单进程约定；多一个进程要清理；`docs/02-scheduler.md`「不许再写 setInterval」 |
| | B. `ctx.scheduler.register` 轮询 `mtimeMs+size+sha256`，开关默认关 | 复用防重入/超时/退避/降档；无新进程；默认关不带副作用 | 轮询有延迟（默认 30s）与一次文件读 |
| | C. 只有手动触发，不做轮询 | 最安全 | 原「改一处自动联动」的核心价值丢失 |
| TOML | A. 引通用 TOML npm 库 | 功能全 | 违反零依赖，`package.json` 不能变 |
| | B. 自写「生成序列化 + 子集解析」（`plugins/net-tunnel/toml.mjs`） | 零依赖；只处理自己生成的子集，语义可控；遇到外部语法显式报错 | 要自己写解析器并测子集边界；不支持 TOML 全特性（内联表/多行字符串/日期） |
| | C. 不用 TOML，改 JSON 输出 | 最省事 | 破坏 frpc/rathole 的配置格式，原工具读不了 |
| Docker 操作 | A. `spawn('docker', ['restart', name])` | 简单 | 依赖宿主机有 docker CLI 与 PATH 权限；输出解析脆弱 |
| | B. `node:http` 调 Unix socket `/containers/{name}/restart` | 零依赖、不依赖 CLI；直接拿到 HTTP 状态 | 需手写 socketPath 请求；Windows 不可用（原实现也跳过） |
| | C. 调 1Panel/其他 API 重启本机容器 | 复用远端接口 | 与「本机容器」语义不符；还要多一套凭据 |
| 凭据 | 放 `config.json` / 硬编码 | 少配 `.env` | 违反「密钥只进 `.env`」「不硬编码」；会被 `autoCommit` 提交进仓库 |
| | 只进 `.env`（`NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`） | 与项目现状一致（`s805`/`XQ_TOKEN` 同机制）；日志/接口不回显 | 多实例键名要约定拼写规则 |

## 决定

1. **调度**：采用 B（`ctx.scheduler.register` 轮询）+ 手动触发保留。注册 `{ id:'netTunnel.watch', every: watchEveryMs（默认 30000，区间 5000–3600000），tier:'low', timeout: 10000, jitter: 0.05, enabled: enabledWatch（默认 false）, run }`。
   - `run` 只做：`stat` 取 `size`+`mtimeMs` → ≤2MB 时算 `sha256` → 与 `data/net-tunnel/state.json` 中上次指纹比较；变化且在冷却（`minChainIntervalMs` 默认 60000）外 → 记 `lastTriggeredAt` 并**异步**启动全链（不 await）；冷却内变化置 `pendingChange:true`，冷却后下一轮补跑一次。
   - 不写 `setInterval`、不新起进程、不改 `lib/scheduler.mjs`。
2. **异步与超时**：全部远程调用用 Node 内置 `fetch` + `AbortSignal.timeout(stepTimeoutMs)`（默认 15000，区间 1000–120000）；`node:http` 用于 Docker Unix socket 的请求也用同一超时；链**串行**执行 5 步（`ports → rathole → lucky → onePanel → fnos`），某步失败后其余步骤标 `skipped:true`（fail-fast，避免把半成品配置推到远端），整链响应 200 `{ok:false, run:{steps:[...]}}`；每步 `{step, ok, ms, error?{code,message}, summary, preview?}`；`BUSY` 互斥（同进程同时只跑一条链，409）；`lucky` 步每次请求之间用可中止定时器等待 `luckyIntervalMs`（默认 2000，区间 0–30000），替代原 `time.sleep(8)` 同步阻塞；错误码 `TIMEOUT / UPSTREAM_UNREACHABLE / UPSTREAM_HTTP_<status> / UPSTREAM_BAD_JSON / MISSING_CREDENTIAL / MISSING_CONFIG / DOCKER_UNAVAILABLE / DOCKER_HTTP_<status> / UNSUPPORTED_PLATFORM / TOML_UNSUPPORTED`。
3. **TOML**：采用 B。`plugins/net-tunnel/toml.mjs` 导出 `stringifyToml(value)` 与 `parseToml(text)`：
   - 支持子集：`#` 注释、`[a.b]`、`[[a.b]]`、点号键、双引号字符串（转义 `\" \\ \n \t`）、数字（整数/小数）、布尔、字符串/数字内联数组；写时按模板插入 `# url:` 等注释行；
   - 不支持的语法（内联表 `{}`、多行字符串、日期、`!tag`）→ `{ok:false, error:{code:'TOML_UNSUPPORTED', line}}`，不静默丢弃；解析失败 → 409 `FILE_CORRUPT` 或步级 `TOML_UNSUPPORTED`；
   - 文件 >1MB → `FILE_CORRUPT`；输出确定性（键顺序固定）。
4. **Docker**：采用 B。`fnos` 步用 `node:http` 的 `{ socketPath: dockerSocket }` 发 `POST /containers/{encodeURIComponent(name)}/restart`（无请求体，期望 204）；`dockerSocket` 默认 `/var/run/docker.sock` 可配；`process.platform === 'win32'` → `ok:true, skipped:true, reason:'UNSUPPORTED_PLATFORM'`；`dockerContainers` 为空 → `ok:true, skipped:true, reason:'NO_CONTAINERS'`；socket 不存在/不可连 → `DOCKER_UNAVAILABLE`；单容器 404 → `failed` 记入 `summary.failed` 但继续其余容器；不 kill 任何进程、不碰 1Panel。
5. **远端服务客户端**：`lucky` 步按 `luckiesJson` 里每个实例 `{id, baseUrl, ruleName, listenPort, enableTls, network, defaultProxy}` 读 `.env` 的 `NET_TUNNEL_LUCKY_<ID>_TOKEN`（`ID` 大写、非 `[A-Z0-9]` 转 `_`）；`onePanel` 步按 `onePanelJson` `{baseUrl, savePath, composeFile, containers}` 读 `.env` 的 `NET_TUNNEL_ONEPANEL_API_KEY`，签名头 `1Panel-Token = md5("1panel"+apiKey+String(nowSec))`、`1Panel-Timestamp`、`EntranceCode: base64('1panel')`（`node:crypto` md5）；`files/save` 后对 `containers` 依次 `up → stop → start`。地址、路径、容器名全部来自 `config.json plugins['net-tunnel']`，无任何硬编码外网地址或容器路径。
6. **凭据**：只进根 `.env`（只写键名）。`port_datas.json` 的 `other_sections.auth.token` 为兼容既有数据保留在文件里，但**永不出现在 API 响应、日志、UI、dryRun 预览**（预览替换为 `***`）；生成物 `data/net-tunnel/` 加入 `.gitignore`（含 token）。
7. **dryRun**：每步支持 `dryRun:true`（返回 `preview` ≤2000 字符、`auth.token` 掩码、不写文件、不发远程请求、不要求凭据），用于先验后跑。

## 理由

1. 唯一 tick 源是工作台硬规矩（`docs/00-architecture.md`「server.mjs 里 setInterval 数量为 0」、`docs/02-scheduler.md`「不许再写 setInterval」），方案 A/C 在规则上直接不成立；方案 C 还丢掉原功能价值。默认 `enabledWatch:false` 把「改动文件 → 远端重启」的爆炸半径降到最低，用户需要时才打开。
2. 零依赖是项目底线，方案 A（TOML 库/dockerode）违反 `.workflow/CONFIG.md` 与 `package.json` 现状；自写子集解析的范围可控，且「遇到不支持语法显式报错」比静默降级更符合可验收原则。
3. Docker CLI 方案在 Windows/精简容器上不可用且解析输出脆弱；Unix socket HTTP 是 Docker Engine 的稳定 API（`POST /containers/{id}/restart` 返回 204），零依赖、易测（socket 缺失即 `DOCKER_UNAVAILABLE`）。
4. 串行 + fail-fast 避免「rathole 没生成就把旧内容推到 1Panel 再重启」这类半途状态；`BUSY` 互斥防止轮询与手动触发同时跑；不 await 整链使 scheduler 的 `netTunnel.watch` 保持短耗时（timeout 10000），不被 5×15s 的最坏链长拖成常态超时。
5. 凭据进 `.env` 与项目现状（`plugins/s805` 写根 `.env`、`XQ_TOKEN`）一致；硬编码外网地址（`LuckyAPI.py:606`、`OnePanel.py:123,149`）不照搬的代价只是「首次要在 config.json 填一次」，换来可迁移与不进痕迹。

## 影响面

- 新增 `plugins/net-tunnel/index.mjs`、`plugins/net-tunnel/toml.mjs`；无页面。
- `server.mjs` 新增 `/api/net-tunnel/{status,run,steps/:step,watch/reset}` 4 条路由。
- `config.json` 不改；缺省配置由 `net-tunnel` 读取时经 `pluginConfig(ctx,'net-tunnel',configSchema)` 显式合并 `configSchema.default`（`lib/plugins.mjs:206-214` 只用于插件页展示，不注入 `ctx.config`，见 `01-design.md` §3.2 第 10 条）；`.env` 新增键名 `NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`（值由负责人填，未决-2/3）。
- `.gitignore` 追加 `data/net-tunnel/`；`.tmp/backups/data/` 不新增（`state.json` 用 `backup:false`）。
- 下游任务卡：`01-design.md` §3.6、§5、§6、AC-20~AC-27、AC-53；测试用 `dryRun` 与本地不可达地址即可离线覆盖大部分路径，真实 Docker/Lucky/1Panel 属 QA 手工项（AC-26）。

> **[补充 2026-12-19]** 用户答复（见 `01-design.md` §13.1）：`NET_TUNNEL_LUCKY_<ID>_TOKEN` ← 旧 Lucky 实例 `OpenToken`、`NET_TUNNEL_ONEPANEL_API_KEY` ← 旧 `AliOnePanel.ApiKey`，由主控/实现方按旧值迁入根 `.env`（不晚于 P1 开工，私有仓库允许写入与提交；值不写进痕迹/README/docs/日志）；旧 `config/platform_linux_global_config.ini` 的非密钥运行参数（Lucky 各实例 `baseUrl/ruleName/listenPort/enableTls/network/defaultProxy`、1Panel `baseUrl/savePath/composeFile/containers`、FnOS 容器名列表 → `dockerContainers`、frp/rathole 输出路径 → `portFile`/`frpFile`/`ratholeFile`）由主控在 P1 开工前转录进 `config.json plugins['net-tunnel']`，以 fnOS 原值为准、写入后由用户确认；配置值只写 `config.json`，不写进 `.workflow/` 痕迹与公开 docs。`config.json` 文件仍由转录写入这组非密钥参数（其余键仍缺省合并 schema 默认）。

## 关联

- 来源：`STUDY-001-fnos-fastapi/01-analysis/SOURCE-01-fnos-fastapi.md` §2.2#3~8、§2.3；`.workflow/ESSENCE.md` ESSENCE-005、ESSENCE-010；`docs/02-scheduler.md`；`lib/scheduler.mjs`。
- 相关决策：DECISION-001（插件映射）、DECISION-005（不迁项）。
