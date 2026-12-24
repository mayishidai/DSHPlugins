# 借鉴库（ESSENCE）——外部参考精华的唯一正式落点

条目由 study 指令提炼入库（编号 ESSENCE-### 全局唯一递增，永不复用）；
设计引用条目须过「借鉴与对齐」两步校准：风格翻译 + 规范对齐（LESSON-022），禁止整段照抄。
status 是唯一允许原地更新的字段（new → adopted(FLOW-xxx) / rejected(理由)）。

## 条目格式

```
## ESSENCE-### | 一句话标题
- 日期 / 来源：STUDY-xxx SOURCE-## / 状态：new | adopted(FLOW-xxx) | rejected(理由)
- **是什么**：外部做法的客观机制描述
- **可借鉴点**：提炼出的做法/模式（是做法，不是形容词）
- **适用条件**：什么场景适用
- **对齐要求**：接入本项目前必须做的风格翻译点 + 规范校准点（LESSON-022）
- **对齐记录**：adopted 时填——引用它的 FLOW 与设计文档「借鉴与对齐」节链接
```

## 索引

| ESSENCE-### | 一句话 | 来源 | 状态 | 落地 |
|---|---|---|---|---|
| ESSENCE-001 | 端口转发规则中心：类型分区 JSON + 冲突校验 + 健康检查 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-002 | 端口占用面板：`/proc/net` + inode→pid + `/host/proc` 双视角 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-003 | 加密密码仓库：scrypt + AES-256-GCM 信封 + 内存主密钥会话 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-004 | 只读 MCP 代理：不解密、只转发 reveal | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-005 | 内网穿透配置转换流水线（JSON 单一源多工具联动） | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-006 | 音乐歌单生成：扫描挂载目录生成歌单 JSON | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / 05-qa） |
| ESSENCE-007 | 统一页面登录门禁：签名 session cookie + 页面/API 分流 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（01-design §2.3 / DECISION-005 / 05-qa） |
| ESSENCE-008 | 股票模拟交易系统：认证/行情/交易/持仓/规则/流程图/AI/页面 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（DECISION-004 / TASK-024~028） |
| ESSENCE-009 | 股票分析 MCP 与雪球数据工具（技术指标/评分/AI 流式） | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（TASK-021~023） |
| ESSENCE-010 | 定时插件语义：声明式 schedule + 生命周期回调 + 取消检查 | STUDY-001-fnos-fastapi SOURCE-01 | adopted(FLOW-001-fastapi-plugins) | FLOW-001-fastapi-plugins（TASK-001/012 scheduler） |
| ESSENCE-011 | 独立 APScheduler 定时器进程与 4 个演示插件 | STUDY-001-fnos-fastapi SOURCE-01 | rejected | 不借鉴 |
| ESSENCE-012 | 自包含 FastAPI 工作台首页 workbench.py | STUDY-001-fnos-fastapi SOURCE-01 | rejected | 不借鉴 |
| ESSENCE-013 | tools/ConfigUtil + 分级 ini 配置层 | STUDY-001-fnos-fastapi SOURCE-01 | rejected | 不借鉴 |
| ESSENCE-014 | MusicFreePlugins 第三方插件清单与 QQ 插件脚本 | STUDY-001-fnos-fastapi SOURCE-01 | rejected | 不借鉴 |
| ESSENCE-015 | gp 旧版单体入口 app/gp/main.py | STUDY-001-fnos-fastapi SOURCE-01 | rejected | 不借鉴 |

## ESSENCE-001 | 端口转发规则中心（类型分区 JSON + 冲突校验 + 健康检查）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：fnOS fastapi 的 `port_manager` 模块以 `port_datas.json` 为单一数据源（`{common, proxies:{type:[]}, metadata, other_sections}`），提供 FRP 代理规则 CRUD（tcp/udp/http/https/stcp/xtcp/sudp/tcpmux）、远程端口/本地地址/域名三类冲突检测、HTTP/TCP 健康检查（5s 超时）与元数据统计（`app/port_manager/main.py:202-355`、`app/port_manager/database.py`、`models.py`）。
- **可借鉴点**：① 规则按代理类型分桶并维护 `total/type_counts` 元数据；② 写入前做三类冲突校验（同类型远程端口、任意类型本地 IP:端口、HTTP(S) 域名），编辑时跳过自身；③ 健康检查按代理类型分流（HTTP 探测 `/` `/health` `/api/health` `/status`，TCP 建连测试），支持单个与并发全量；④ 前端/API 同前缀挂载、元数据查询独立接口。
- **适用条件**：工作台需要管理 FRP/内网穿透转发规则，并可能兼容既有 `port_datas.json` 数据时。
- **对齐要求**：风格翻译——字段语义沿用原模型，但接口响应按工作台既有 `{ok, ...}`/JSON 习惯封装；页面用 `plugins-ui/` 原生无构建实现，视觉对齐 `public/styles.css`。规范校准——插件放 `plugins/port-manager/index.mjs`（`name/description/version/deps/setup(ctx)/teardown`），HTTP 路由由 `server.mjs` 集中分发调用插件方法；数据落 `data/` 并走 `lib/store.mjs` 原子写+备份，不直接写 `config.json`；冲突校验/健康检查参数需补齐默认值/区间/极端行为（LESSON-001）；不照搬原模块整文件无锁写入与同步阻塞写法。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-002 | 端口占用面板（/proc 解析 + inode→pid + 宿主机视角合并）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`port_panel` 扫描端口占用：优先 psutil，降级解析 `/proc/net/{tcp,tcp6,udp,udp6}`（十六进制小端 IP、端口、状态码映射）、遍历 `/proc/<pid>/fd` 建 socket inode→pid 映射并读 `/proc/<pid>/comm` 取进程名，`/host/proc` 存在时合并宿主机视角并去重，`/etc/services` 反查 service；`GET /api/ports` 返回 `{success,count,ports,sources}`（`app/port_panel/port_scan.py:1-120,368-436`）。
- **可借鉴点**：无第三方库的 `/proc` 解析算法、TCP 状态码映射、inode→pid 映射、容器+宿主机双视角合并去重、service 注解与按端口排序。
- **适用条件**：工作台需要展示本机/宿主机端口占用，且运行环境为 Linux（或挂载了 `/proc` 的容器）。
- **对齐要求**：风格翻译——接口字段沿用但页面用 `plugins-ui/` 原生实现并对齐既有样式；规范校准——Node 原生 `node:fs` 读取 `/proc`，不引 psutil 等第三方依赖；Windows/无 `/proc` 或权限不足时必须明确降级（返回空列表+原因，不抛 500）；纯只读无持久化；插件 `plugins/port-panel/index.mjs` + 页面插件按 `plugins-ui/manifest.json` 注册；前端刷新按需请求或注册 `ctx.scheduler` job，不写 `setInterval`。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-003 | 加密密码仓库（scrypt + AES-256-GCM 信封 + 内存主密钥会话）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`password_manager` 用 scrypt（N=2^17,r=8,p=1）由主密码派生 32B 密钥；条目值用 AES-256-GCM（12B IV/16B tag，AAD `item:<itemId>`）加密，信封格式 `v1:<iv>.<ct>.<tag>`；`meta` 表存 `kdf_salt` 与 `master_verifier`（主密钥加密随机 challenge）用于解锁校验；主密钥仅驻进程内存，setup/unlock/lock 发放有时效的 session token（默认 12h）；Bearer 鉴权接受 session token 或 `MCP_BACKEND_TOKEN`；SQLite WAL+外键+busy_timeout+进程级 `DB_LOCK` 串行写；列表仅返回元数据，明文只在 reveal 端点返回；统一 `{error:{code,message}}` 错误结构（`app/password_manager/crypto.py`、`auth_service.py`、`db.py`、`routes/{_auth,_groups,_items,_helpers}.py`）。
- **可借鉴点**：信封加密格式与 AAD 绑定防换绑、verifier 校验主密码、内存主密钥+过期会话、常时比较 token、列表不泄明文/显式 reveal、错误码统一。
- **适用条件**：工作台需要托管密码/令牌/密钥条目（分组 + 条目 + 按需 reveal + 解锁会话）时。
- **对齐要求**：风格翻译——保留原 `/password_manager/api/*` 语义与错误结构；若需沿用既有 `vault.db` 数据，必须逐字节兼容 scrypt 参数、AES-GCM 参数、AAD 与信封格式；页面用 `plugins-ui/` 原生实现，安全输入/reveal 交互对齐工作台视觉。规范校准——插件 `plugins/password-manager/index.mjs`；主密码/`MCP_BACKEND_TOKEN` 只放 `.env`，不进日志/痕迹/配置明文；数据落 `data/`（写入策略按 `lib/store.mjs` 约定，SQLite 用 Node 内置能力前先确认运行时支持或由 design 定方案，不引第三方依赖）；保持单写/串行化语义；主密钥不落盘、进程重启即锁；接口访问控制与工作台整体鉴权策略一致。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-004 | 只读 MCP 代理（不解密、只转发 reveal）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`mcp/password-manager-mcp`（`app/pm_mcp_main.py` 为近似副本）用 FastAPI + FastApiMCP 把密码后端封装为只读工具 `list_groups` / `list_items` / `get_token`，不读 DB、不接触主密钥；`get_token` 仅调后端 `GET /api/items/{id}?reveal=true` 并转发 bearer（支持临时 `_token`）；`MCP_DISABLE_GET_TOKEN` 可禁用明文工具；`list_items` 不返回 value（`mcp/password-manager-mcp/main.py:1-225`）。
- **可借鉴点**：工具/MCP 层与密钥域隔离；能力分级（列表无明文、按需 reveal 可关闭）；统一错误包装与 502/400 区分。
- **适用条件**：工作台需要把密码条目查询能力暴露给 AI/外部工具且不扩大明文暴露面时。
- **对齐要求**：风格翻译——工具语义保留，但通过工作台插件对外方法暴露，不另起独立 FastAPI 进程。规范校准——是否需要 MCP 及如何接 DSH 由 design 评估（工作台已有 DSH profile patch/外部集成机制，不绕开）；token 走 `.env`；不在日志/响应意外字段打印明文；reveal 默认受控可关闭；与 `plugins/password-manager` 作为同一能力域的对外接口（`deps` 声明）。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-005 | 内网穿透配置转换流水线（单一数据源多工具联动）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`port_datas.json` → `PortsConvert` 生成 `frpc.toml` → `Rathole` 转 rathole 配置 → `LuckyAPI` 批量配置反向代理规则 → `OnePanel` 保存配置并重启远端 rathole 容器 → `fnos` 重启本机容器；`watchdogs` 监听 `port_datas.json` 修改自动触发全链（`app/automatic/{ports,rathole,lucky,one_panel,fnos}/*.py`、`watchdogs/watchdogs.py:17-118`）。各转换步骤保留注释/token 占位/中文名替换/同 local_addr 合并等细节。
- **可借鉴点**：链式步骤函数各自可单独调用/可组合；JSON 单一数据源；格式转换保留语义与注释；文件变更自动联动；HTTP 链路与代码直调两种触发方式。
- **适用条件**：工作台需要把端口转发规则同步到 FRP/Rathole/Lucky/1Panel/fnOS 容器时。
- **对齐要求**：风格翻译——每个步骤作为插件方法（可单独触发），返回每步结果/耗时/错误摘要，页面/卡片按既有插件 `ui` 元数据风格展示。规范校准——不新起 watchdog 进程、不写 `setInterval`：变更检测用 `ctx.scheduler.register` 轮询文件 mtime/hash 或手动触发（需有开关与默认值）；远程调用异步化并带超时/错误收集，不阻塞事件循环（原 async 路由内同步 `requests`、`time.sleep(8)` 不照搬）；面板地址/token/容器名/路径全部从 `config.json plugins.<name>` 与 `.env` 读取（原 ini 含凭据不摘录、不硬编码）；Node 无第三方 TOML 库，需最小化 TOML 读写方案或明确只生成规范 TOML（design 定，不引第三方依赖）；docker 重启采用零依赖方式（Docker Engine HTTP over socket 或 CLI，design 定）；未配置/不可达时明确报错降级、不崩溃。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-006 | 音乐歌单生成（扫描挂载目录 → 歌单 JSON）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`musics` 遍历 `/data/mount_data/xiaomusicdata/download` 的每个子目录生成 `{name:"<dir>歌单", musics:[{name,url}]}`，URL 为固定前缀 + 相对路径；主应用 `/download/{path}` 提供 app 目录内文件下载（`app/musics/musics.py:9-46`、`app/main.py:113-134`）。
- **可借鉴点**：目录即歌单、相对路径转 URL、只读生成接口、下载与歌单同源。
- **适用条件**：工作台需要生成 XiaoMusic 可读歌单或提供受控文件下载索引。
- **对齐要求**：风格翻译——返回 JSON 结构保持兼容；页面/入口按 `plugins-ui/` 与插件 `ui` 元数据风格提供（如挂入 NAS 相关页面由 design 定）。规范校准——目录路径与下载基址必须配置化（原硬编码 `http://192.168.100.3:18081/download` 不得照搬）；Node `fs/promises` 读取并限制目录穿越/只允许白名单根目录；路径不存在/为空时返回清晰错误或空歌单（三件套补齐）；插件 `plugins/music-playlist/index.mjs`；下载接口若新增由 `server.mjs` 路由统一校验路径。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-007 | 统一页面登录门禁（签名 session cookie + 页面/API 分流）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`auth_gate.py` 用中间件仅拦截受保护页面前缀（`/`、`/port_manager/`、`/port_panel/`、`/password_manager/`），未登录 GET/HEAD 302 到 `/login`、其它方法 401 JSON；`POST /login` 校验 `WEB_ACCESS_PASSWORD` 下发 HMAC-SHA256 签名 cookie（`<expires>.<rand>.<sig>`，secret 来自 `WEB_ACCESS_SECRET` 或密码派生，默认 12h，httponly+samesite=lax）；`/logout` 清除；`/healthz` 公开；JSON API 前缀列表全部放行（`app/auth_gate.py:1-106,146-240,256-306`）。
- **可借鉴点**：纯标准库签名 token、页面保护与 API 公开分流、统一未授权响应、登录页自包含无外网依赖。
- **适用条件**：工作台需要对浏览器页面加访问密码、同时允许脚本/API 调用时。
- **对齐要求**：风格翻译——登录页视觉对齐 `public/styles.css` 既有深色主题；规范校准——先核对 `server.mjs` 现有访问控制/鉴权与 DSH 集成方式；若引入属于全局安全/权限改动，须走 design 评审并登记 DECISION，不塞进单个业务插件；密码/密钥只放 `.env`，禁止沿用默认 `change-me`；不拦截 `/api/health` 等探活与插件必需接口；未授权响应格式与工作台一致。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；DECISION-005 裁定本 FLOW 不新增（框架后续触发条件），已落盘。

## ESSENCE-008 | 股票模拟交易系统（gp：认证/行情/交易/持仓/规则/流程图/AI/页面）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`app/gp/app` 模块化 FastAPI（`/api/v1`，api→services→models/schemas，SQLite `stock_simulator.db`）提供用户认证（JWT）、股票行情/K线/基本面/新闻、模拟交易与持仓/绩效、规则 CRUD 与节点连线执行、流程图 CRUD/执行/样例、AI 分析（配置/推荐/对比/情绪/单票）、页面（`/`、`/flowchart`，原生 JS+模板）；通知支持 SMTP 邮件与企微 webhook（`utils/notify.py`）；数据源 Tushare/AKShare/BaoStock，AI provider openai/deepseek/custom（`core/config.py`、`data/data_provider.py`、`ai/ai_service.py`）。旧单体入口 `app/gp/main.py` 见 ESSENCE-015（不迁）。
- **可借鉴点**：功能域划分与路由/服务/模型/Schema 分层；节点+连线数据模型表达规则与流程图；持仓/交易/绩效计算模型；数据源与 AI provider 配置化切换；K线/流程图页面交互形态（原生 JS）。
- **适用条件**：工作台要提供股票模拟交易/规则/流程图能力时。
- **对齐要求**：风格翻译——页面用 `plugins-ui/` 原生无构建实现并对齐 `public/styles.css`，图表不引第三方构建链（参考现有 market-kline 前端实现方式）。规范校准——先与工作台既有 `portfolio`/`market-quote`/`market-kline`/`price-alert`/`news`/`notify` 做重叠核对（多源防双写），能复用则复用；通知必须走 `notify` 插件，AI 优先复用工作台既有 DSH headless（`lib/ai.mjs`），不各插件直连 OpenAI/DeepSeek；数据落 `data/`，数据源 token/密钥进 `.env`；原模块化 app 中 `services/rule.py` 随机抽样与 `services/ai.py` random 评分是模拟占位，不得照搬为真实能力，须接真实数据或显式登记 mock；旧入口与硬编码 `SECRET_KEY` 不迁；按功能域拆分/合并方案由 design 裁定并拆单。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-009 | 股票分析 MCP 与雪球数据工具（akshare/技术指标/评分/AI 流式）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`mcp/stock-scanner-mcp` 为 FastAPI+FastApiMCP 股票分析服务（端口 64001，默认禁用），工具 `analyze_stock`（NDJSON 流式：价格/评分/技术分析/AI 分析）、`get_stock_price`、`get_technical_analysis`、`get_stock_score`、`get_ai_analysis`；服务层含 akshare/美股/基金数据源、技术指标、评分器、异步 AI 分析（`mcp/stock-scanner-mcp/main.py:46-487`、`services/*`）；`xueqiu_mcp` 用 FastMCP+pysnowball 暴露约 45 个雪球数据工具（行情/财务/资金流/指数/基金等，需 `XUEQIU_TOKEN`，未在 `mcp/mcp.py` 启动；`xueqiu_mcp/main.py:65-498`）。README 声明基于开源 `github.com/lanzhihong6/stock-scanner` 二次开发。
- **可借鉴点**：技术指标/评分计算维度；流式分析输出结构；多市场类型参数（A/HK/US/ETF/LOF）；雪球数据工具的分类覆盖面。
- **适用条件**：工作台需要增强个股分析/评分/数据查询能力时。
- **对齐要求**：风格翻译——分析输出结构与工作台投资页既有数据模型对齐，不另造视觉风格。规范校准——先查重：工作台已有 `market-quote`/`market-kline`/`news` 与 `lib/sources.mjs` 降级链，新数据源必须接入既有 sources 体系与缓存，避免重复抓取/双写；不引第三方 npm 包，akshare/pysnowball 为 Python 库，Node 侧需评估可达数据源或由现有行情源替代（design 定）；AI 分析复用 DSH headless；`XUEQIU_TOKEN` 等进 `.env`；是否保留 MCP 形态由 design 评估，不新增独立 Python 服务；第三方开源代码若被吸收须另走参考登记与许可确认。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-010 | 定时插件语义（声明式 schedule + 生命周期回调 + 取消检查）
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：adopted(FLOW-001-fastapi-plugins)
- **是什么**：`timer` 框架的 `BasePlugin` 提供 `execute()`、`get_schedule_config()`（从 `[plugin.X]` 读取 `trigger=interval/cron/date` 及参数、`args/kwargs`）、`on_start/on_stop/on_error`、`is_cancelled()/cancel()/reset_cancel()`；`SchedulerManager` 的 job_wrapper 按 reset→on_start→execute→on_error→on_stop 执行，支持 pause/resume/remove 与状态查询；`PluginManager` 自动发现 `plugins` 包下子类（`timer/base_plugin.py`、`scheduler_manager.py:42-116`、`plugin_manager.py`、`config_loader.py`）。
- **可借鉴点**：插件声明自身调度配置与执行参数；统一前置/后置/错误钩子；长任务协作取消语义；目录自动发现无需中心清单。
- **适用条件**：需要周期任务的插件（仅借鉴语义，不取 APScheduler 框架本体）。
- **对齐要求**：风格翻译——任务日志沿用 `ctx.log` 与 scheduler 运行快照格式。规范校准——不引入 APScheduler、不新起独立进程或 `setInterval`；所有周期任务注册 `ctx.scheduler.register({id:'<模块>.<用途>', every, tier, run})`（沿用防重入/超时/退避/降档）；原 `[plugin.X]` 配置映射为 `config.json plugins.<name>`（可在 `configSchema` 声明可调参数）；取消/超时由 scheduler 超时保护与任务内标志实现；timer 自带 4 个演示插件不迁（见 ESSENCE-011）。
- **对齐记录**：`01-design.md` §2.3「借鉴与对齐」已引用并完成两步校准（2026-12-19）；FLOW-001-fastapi-plugins 已落地（任务卡与 QA-001 见 `.workflow/FLOW-001-fastapi-plugins/`）。

## ESSENCE-011 | 独立 APScheduler 定时器进程与 4 个演示插件
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：rejected（工作台已有 lib/scheduler.mjs 唯一 tick 源且禁止第二调度/setInterval；演示插件均为 time.sleep 模拟无真实业务；APScheduler 未在依赖清单且违反零第三方依赖约束）
- **是什么**：`timer/main.py` 独立进程用 APScheduler BackgroundScheduler 调度内置 4 个示例插件（DataCleanup/ReportGenerator/HealthCheck/DailyBackup，全部 `time.sleep`/random 模拟）。
- **可借鉴点**：无（语义部分已由 ESSENCE-010 吸收）。
- **适用条件**：不适用。
- **对齐要求**：N/A。
- **对齐记录**：不落地。

## ESSENCE-012 | 自包含 FastAPI 工作台首页 workbench.py
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：rejected（工作台已有 plugins-ui 页面插件 + 桌面/集成卡片机制，模块入口应由插件 ui 元数据与页面插件声明，不复制自包含 HTML）
- **是什么**：`APP_MODULES` 配置卡片生成深色 HTML 首页，`GET /`。
- **可借鉴点**：模块入口集中登记的思路（已由工作台插件元数据覆盖）。
- **适用条件**：不适用。
- **对齐要求**：N/A。
- **对齐记录**：不落地。

## ESSENCE-013 | tools/ConfigUtil + 分级 ini 配置层
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：rejected（工作台已有 config.json updateConfig 原子写/备份、.env、lib/log.mjs、ctx.dataDir；不重复造配置/日志层；原 ini 含明文凭据不摘录不照搬）
- **是什么**：`ConfigUtil.py` 合并 global/platform ini，提供 `GetConfig*` 与校验辅助、路径 helper；`LogUtil`、`ToolsUtil`。
- **可借鉴点**：配置键集中管理的思路（映射到现有 config 即可）。
- **适用条件**：不适用。
- **对齐要求**：N/A。
- **对齐记录**：不落地。

## ESSENCE-014 | MusicFreePlugins 第三方插件清单与 QQ 插件脚本
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：rejected（第三方音乐播放器插件配置/脚本，不是 fastapi 服务功能模块，无迁移必要性）
- **是什么**：第三方 MusicFree 插件索引 json 与 QQ 音乐插件 JS。
- **可借鉴点**：无。
- **适用条件**：不适用。
- **对齐要求**：N/A。
- **对齐记录**：不落地。

## ESSENCE-015 | gp 旧版单体入口 app/gp/main.py
- 日期 / 来源：2026-12-18 / STUDY-001-fnos-fastapi SOURCE-01 / 状态：rejected（与模块化 app/gp/app/main.py 双份实现且功能重叠、硬编码 SECRET_KEY、两份 SQLite；设计期收敛为单一入口，不迁双份）
- **是什么**：`/api/*` 单体 FastAPI（SQLite `stock_trading.db`、内联 SQLAlchemy 模型、硬编码 `SECRET_KEY`、`localhost:8008`），与模块化 `app/gp/app/main.py`（`/api/v1/*`、`stock_simulator.db`）并行。
- **可借鉴点**：无（接口语义以模块化入口为准）。
- **适用条件**：不适用。
- **对齐要求**：N/A。
- **对齐记录**：不落地。
