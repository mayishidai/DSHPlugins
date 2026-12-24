---
id: SOURCE-01（属 STUDY-001-fnos-fastapi）
ref: fnOS fastapi 工作台（/vol2/1000/Docker/fastapi，本地映射 V:\fastapi）
status: done
created: 2026-12-18
updated: 2026-12-18
---

# 拆解报告：SOURCE-01 fnOS fastapi 工作台

> 出处/路径：fnOS 设备 `/vol2/1000/Docker/fastapi`，本次只读取证用户本地映射 `V:\fastapi`；拆解人：主控 / 2026-12-18。
> 取证边界：只读源码/配置/文档；未读取、未摘录 `.env` 与 `config/*.ini` 中的 API Key/Token/密码实际值（下文只提键名或文件位置）。
> 未执行该项目代码、未连接任何外部服务。

## 1. 它是什么

- 一个部署在 fnOS 上的 FastAPI「工作台」单体：Docker Compose 单服务 `fastapi`（容器内 80，宿主映射 `18081:80`，另声明 `7999`、`64000/64001/64002/64999`），入口 `app/main.py` 挂载 8 类模块路由与 2 个静态前端；`app/prestart.sh` 在启动时拉起 `mcp/mcp.py` 与 `watchdogs/watchdogs.py` 两个后台进程（`docker-compose.yml`、`app/main.py`、`app/prestart.sh`）。
- 除主应用外还有并列组件：
  - `app/gp/`：股票模拟交易系统（独立 FastAPI，含两套入口：旧单体 `app/gp/main.py` 与模块化 `app/gp/app/main.py`）；
  - `mcp/`：MCP 集中启动器 + `password-manager-mcp`（默认启用，端口 64002）+ `stock-scanner-mcp`（默认禁用，端口 64001）+ `xueqiu_mcp`（未接入启动器）；
  - `timer/`：独立的 APScheduler 定时任务插件框架 + 4 个演示插件（未接入主应用）；
  - `MusicFreePlugins/`、`.agent-teams/`：第三方音乐插件清单与历史协作归档，非服务功能。
- 技术栈：Python 3.11 + FastAPI 0.115 + uvicorn/gunicorn + pydantic + SQLAlchemy/SQLite + aiohttp/requests + tomlkit + watchdog + docker SDK + APScheduler + fastapi-mcp + akshare/tushare/baostock 等（`app/requirements.txt`、`app/requirements_docker.txt`、`app/gp/requirements.txt`、`docker-compose.yml`）。
- 前端：`port_manager`、`port_panel`、`workbench`、`auth_gate` 为原生 HTML/JS/CSS；`password_manager/frontend` 为预构建 React 静态产物；`gp` 为 Jinja2 模板 + 原生 JS（`templates/`、`static/js/`）；`plugins-ui` 无此概念。

## 2. 结构 / 机制拆解

### 2.1 主应用挂载与运行约束（`app/main.py`、`docker-compose.yml`、`app/prestart.sh`）

- `app/main.py`：`FastAPI` + CORS(`*`) + `AuthGateMiddleware`；`include_router`：`/port_manager`、`/port_panel`、`/musics`、`/automatic/ports`、`/automatic/rathole`、`/automatic/lucky`、`/automatic/one_panel`、`/automatic/fnos`、`/password_manager`；`/` 由 `workbench.workbench_html()` 渲染；`/download/{path:path}` 下载 app 目录内文件；`/password_manager/assets` 静态挂载；`app/main.py` 末尾 `uvicorn.run`（Windows 默认端口 63000）。
- `docker-compose.yml`：
  - 端口：`18081:80`、`7999:7999`、`64000/64001/64002/64999`（MCP 端口）。
  - 卷：`./app:/app`、`./mcp:/mcp`、`./watchdogs:/watchdogs`、`./config:/config`、`./data:/app/data`（密码库持久化）、`./venv:/venv`、`/var/run/docker.sock`（Docker 操作）、`/proc:/host/proc:ro`（宿主端口扫描）、外部挂载 `/data/mount_data/xiaomusicdata`、`frp`、`rathole`；另有宿主 git/vim/curl/wget。
  - 环境变量：`WEB_ACCESS_PASSWORD`、`PASSWORD_MANAGER_DB`、`MASTER_PASSWORD`（来自 `.env` 的 `PASSWORD_MANAGER_MASTER_PASSWORD`）、`MCP_BACKEND_TOKEN`、`BACKEND_URL=http://127.0.0.1:80`；`MAX_WORKERS=1`/`WEB_CONCURRENCY=1` 注释明确：密码管理器为单进程单写 SQLite + 内存主密钥，多 worker 会 `database is locked`。
- `app/prestart.sh`：激活 `/venv` → `pip install -r requirements.txt` → 后台启动 `python /mcp/mcp.py` 与 `python /watchdogs/watchdogs.py`。
- 配置：`app/tools/ConfigUtil.py` 合并读取 `config/platform_linux_global_config.ini`（或 Windows 版）与生产/开发目录；**ini 含外网面板与 API 凭据键值，不摘录**；`config/production/portmanager/port_datas.json` 为端口规则数据。

### 2.2 模块清单（能力范围 / 接口边界 / 依赖关系 / 数据与持久化）

| # | 模块（源码位置） | 能力范围 | 接口边界（HTTP / 触发） | 依赖关系 | 数据 / 持久化 |
|---|---|---|---|---|---|
| 1 | `port_manager`（`app/port_manager/`） | FRP 代理规则 CRUD（8 种类型 tcp/udp/http/https/stcp/xtcp/sudp/tcpmux）、远程端口/本地地址/域名冲突校验、健康检查（HTTP/TCP，5s 超时）、代理类型与元数据查询；前端页面 | 前缀 `/port_manager`：`GET /`、`GET /health`、`GET/POST/PUT/DELETE /api/proxies...`、`GET /api/proxies/types`、`GET /api/metadata`、`POST /api/proxies/check-ports`、`POST /api/proxies/health-check/{proxy_type}/{name}`、`POST /api/proxies/health-check-all`（`app/port_manager/main.py:202-355`） | FastAPI/pydantic/aiohttp、`tools.ConfigUtil`、前端静态目录 | JSON 文件 `port_datas.json`（`PortDatabase` 整文件读写，无锁/非原子，`database.py`）；`models.py` 定义 ProxyCreate/BaseProxy 等；启动时 `db = PortDatabase(db_path)` 单例（`main.py`） |
| 2 | `port_panel`（`app/port_panel/`） | 端口占用扫描：解析 `/proc/net/{tcp,tcp6,udp,udp6}`（十六进制 IP/状态码/端口）+ `/proc/<pid>/fd` socket inode→pid + `comm` 进程名 + `/etc/services` service 注解；psutil 可用则优先；存在 `/host/proc` 时合并宿主机视角去重；前端面板 | 前缀 `/port_panel`：`GET /`、`GET /health`、`GET /api/ports` → `{success,count,ports,sources}`（`app/port_panel/port_scan.py:391-436`） | Linux `/proc`、可选 psutil、compose 的 `/host/proc` 只读挂载；无数据库 | 无持久化；前端 `frontend/{index.html,script.js,style.css}` |
| 3 | `automatic/ports`（`app/automatic/ports/PortsConvert.py`） | 分类 JSON（port_datas）↔ `frpc.toml` 互转：展开 `auth.*`/`transport.*` 点号键、补 `requestHeaders.set.x-from-where=frp`、过滤 `active=false` 的代理、可按类型导出独立 toml/统计 | `GET /automatic/ports/`、`POST /automatic/ports/run_port_json_to_frp` `{port_path, frp_path}`（`PortsConvert.py:373-376`） | tomlkit；读写文件 | 默认/实际路径来自 ConfigUtil（`PortManager.DataPath`、`Frp.AutoConvertPath`）；无 DB |
| 4 | `automatic/rathole`（`app/automatic/rathole/Rathole.py`） | frpc.toml → rathole 配置（默认单文件合并 server+client，`IsMergeOneConfig`）；仅 tcp/udp，跳过 https/https2http；中文/空格服务名转 `_zh_`/`_space_`；生成 `your_secret_token_*` 占位 token；同 local_addr 的 http/tcp 合并；默认 bind 端口 65000+；noise XX pattern 模板 | `GET /automatic/rathole/`、`POST /automatic/rathole/run_frp_to_rathole` `{frp_path, rathole_path}`（`Rathole.py:299-303`） | tomlkit | 读写 frp/rathole 配置文件；无 DB |
| 5 | `automatic/lucky`（`app/automatic/lucky/LuckyAPI.py`） | Lucky 开放 API 客户端（规则 CRUD，openToken 可 header/query，`time.sleep(8)` 限速）；`batch_configure_reverse_proxies` 读 rathole 配置注释 `# url:` 组装反代子规则并创建/更新主规则；按配置遍历多个 Lucky 实例 | `GET /automatic/lucky/`、`POST /automatic/lucky/run_batch_configure_reverse_proxies` `{rathole_path}`（`LuckyAPI.py:636-639`） | requests、tomlkit、ConfigUtil（`Lucky.OperationLucky` + 各实例 BaseUrl/OpenToken 等，凭据不摘录） | 无本地 DB；远程 Lucky 服务 |
| 6 | `automatic/one_panel`（`app/automatic/one_panel/OnePanel.py`） | 1Panel API 客户端（1Panel-Token=md5('1panel'+apiKey+timestamp)、1Panel-Timestamp、EntranceCode）；`save_and_restart_rathole`：读本地 rathole 配置 → `files/save` 写远端 → 按配置容器列表 `containers/compose/operate` 依次 up/stop/start | `GET /automatic/one_panel/`、`POST /automatic/one_panel/api_save_and_restart_rathole` `{rathole_path, save_path}`（`OnePanel.py:172-176`） | requests、ConfigUtil `AliOnePanel`（ApiKey/BaseUrl、容器名、AutoConvertPath） | 无本地 DB；远程 1Panel 服务 |
| 7 | `automatic/fnos`（`app/automatic/fnos/fnos.py`） | 用 Docker SDK `docker.from_env()` 重启配置指定容器（`FnOS.DockerRestart_FrpOrRatholeChange`）；Windows 直接跳过 | `GET /automatic/fnos/`、`GET /automatic/fnos/restart_docker_container`（`fnos.py:45-48`） | docker SDK、`/var/run/docker.sock`、ConfigUtil `FnOS` | 无 DB |
| 8 | `watchdogs`（`watchdogs/watchdogs.py`） | watchdog 监听 `Watchdogs.ObserverList`；当 `port_datas.json` 被修改时触发全链：PortsConvert→Rathole→LuckyAPI→OnePanel→fnos（代码直调 `api_reset_rathole_by_code`），另备 HTTP 链路 `api_reset_rathole_by_http`（依次调 5 个接口，基于 `Watchdogs.BaseUrl`） | 无 HTTP 端点；由 `prestart.sh` 后台启动的独立进程 | watchdog、requests；依赖 `automatic/*` | 无 DB；监听文件 |
| 9 | `musics`（`app/musics/musics.py`）+ `/download`（`app/main.py`） | 遍历 `/data/mount_data/xiaomusicdata/download` 子目录生成 XiaoMusic 歌单 JSON（`{name:"<dir>歌单", musics:[{name,url}]}`）；`/download/{path}` 下载 app 目录内文件（realpath 前缀校验 + `/app/` 替换） | `GET /musics/`、`GET /musics/generate_xiaomusic_json`、`GET /musics/{music_id}`（占位）（`musics.py:9-46`）；`GET /download/{path:path}`（`app/main.py:113-134`） | 外部挂载目录、XiaoMusic；base_url 硬编码 `http://192.168.100.3:18081/download` | 无 DB |
| 10 | `password_manager`（`app/password_manager/`） | 加密密码仓库：vault setup/unlock/lock（内存主密钥+TTL 12h 会话）、分组 CRUD、条目 CRUD + reveal 明文、健康/就绪检查、React 前端页；加密 scrypt(N=2^17,r=8,p=1)→32B 密钥，AES-256-GCM(12B IV/16B tag，AAD `item:<itemId>`) 信封 `v1:<iv>.<ct>.<tag>`；meta 存 kdf_salt/master_verifier；常时比较；SQLite WAL+外键+busy_timeout+进程级 `DB_LOCK`；Bearer 鉴权（unlock session 或 `MCP_BACKEND_TOKEN`） | 前缀 `/password_manager`：`POST /api/auth/setup|unlock|lock`、`GET /api/healthz|readyz`（`routes/_auth.py:21-133`）；`/api/groups` CRUD + `/{id}/items`（`routes/_groups.py:21-143`）；`/api/items` CRUD + `?reveal=true` + `/{id}/value`（`routes/_items.py:20-123`）；`GET /password_manager` 页面 + `/assets` 静态 | Python 标准库（sqlite3、hashlib.scrypt、ctypes 绑 OpenSSL libcrypto）；env：`PASSWORD_MANAGER_DB`、`MASTER_PASSWORD`、`MCP_BACKEND_TOKEN`、`SESSION_TTL_SECONDS` | SQLite `data/password_manager/vault.db`（schema `schema.sql`：groups/vault_items/meta） |
| 11 | `password-manager MCP`（`mcp/password-manager-mcp/main.py`；`app/pm_mcp_main.py` 为近似副本） | 只读代理工具：`list_groups`、`list_items`（不含明文）、`get_token`（按 itemId 或 group+name 定位 → 调后端 `GET /items/{id}?reveal=true`，转发 bearer；`MCP_DISABLE_GET_TOKEN` 可禁用）；不读 DB/不接触主密钥 | FastAPI + FastApiMCP 挂 `/mcp`；`GET /list_groups` / `/list_items` / `/get_token` / `/health`（`mcp/password-manager-mcp/main.py:167-225`）；由 `mcp/mcp.py` 启动（端口 64002，默认 enabled） | fastapi、fastapi_mcp、requests；后端 `BACKEND_URL`、`BACKEND_TOKEN`/`MCP_BACKEND_TOKEN` | 无 DB（纯代理） |
| 12 | `gp`（`app/gp/`） | 股票模拟交易系统：用户注册/登录(JWT)、股票列表/搜索/详情/K线/基本面/新闻、模拟买卖/交易历史/持仓/绩效、规则 CRUD + 节点连线 + 执行、AI 分析（配置/推荐/对比/情绪/分析）、流程图 CRUD/执行/样例/节点类型、页面 `/` 与 `/flowchart`；通知支持 SMTP 邮件 + 企微 webhook；数据源 Tushare/AKShare/BaoStock；AI provider openai/deepseek/custom | 模块化入口 `app/gp/app/main.py`：`/api/v1/{auth,stocks,trading,rules,ai,portfolios,flowcharts}` + `/health` `/info`，页面 `/` `/flowchart`（`app/gp/app/api/__init__.py`、`api/pages.py`、`api/*.py`）；旧单体入口 `app/gp/main.py`：`/api/*`（端口 8008，`main.py:207-664`） | fastapi/sqlalchemy/pydantic/httpx/requests/smtplib/pandas/akshare/tushare/baostock/openai 等（`app/gp/requirements.txt`）；env（`.env.example`：DATABASE_URL、DATA_SOURCE、TUSHARE_TOKEN、AI keys 等） | SQLite：模块化 `stock_simulator.db`、旧入口 `stock_trading.db` |
| 13 | `stock-scanner-mcp`（`mcp/stock-scanner-mcp/`） | 股票分析服务/MCP 工具：`analyze_stock`（NDJSON 流式：价格/评分/技术分析/AI 分析）、`get_stock_price`、`get_technical_analysis`、`get_stock_score`、`get_ai_analysis`；多市场 A/HK/US/ETF/LOF；服务层：数据源（akshare/美股/基金）、技术指标、评分器、AI 异步分析 | FastAPI + FastApiMCP 挂 `/mcp`，端口 64001（`mcp/mcp.py` 默认 disabled，`--enable-stock-scanner` 开启）；路由 `main.py:46-487` | akshare、httpx、fastapi_mcp、dotenv；`.env` 中 AI/数据配置；README 声明基于开源 `lanzhihong6/stock-scanner` 二次开发 | 无 DB（实时抓取/计算） |
| 14 | `xueqiu_mcp`（`mcp/stock-scanner-mcp/xueqiu_mcp/main.py`） | 雪球数据 FastMCP 工具约 45 个：行情、K线、资金流、财务指标/三表、股东、分红、指数、可转债、基金等；时间戳转换 | FastMCP `mcp.run()`（独立运行，未列入 `mcp/mcp.py` 的 MCP_TOOLS）；工具定义 `xueqiu_mcp/main.py:65-498` | `pysnowball`（`XUEQIU_TOKEN` env）、`fastmcp`、dotenv | 无 DB |
| 15 | `timer`（`timer/`） | 独立定时任务插件框架：`TimerApplication` 加载 ini → APScheduler BackgroundScheduler → `PluginManager` 自动发现 `plugins` 包下 `BasePlugin` 子类 → 按 `[plugin.<Name>]` 配置实例化并注册 job；BasePlugin 提供 execute/schedule 配置/on_start/on_stop/on_error/is_cancelled；SchedulerManager 支持 pause/resume/remove/状态查询；内置 4 个演示插件（全部 time.sleep 模拟） | 无 HTTP；独立进程 `python timer/main.py`（未在 `prestart.sh` 启动） | APScheduler（`apscheduler` 未出现在 `app/requirements.txt`，来源为镜像/venv）；configparser | 仅 `timer/config/config.ini` 配置 + 内存作业 |
| 16 | `auth_gate`（`app/auth_gate.py`） | 页面登录门禁：中间件按前缀保护 `/`、`/port_manager/`、`/port_panel/`、`/password_manager/`；未登录 GET/HEAD 302 → `/login`，其它 → 401 JSON；`POST /login` 校验 `WEB_ACCESS_PASSWORD` 下发 HMAC 签名 cookie `dsh_web_session`（`<expires>.<rand>.<sig>`，secret=`WEB_ACCESS_SECRET` 或密码派生，默认 12h，httponly/samesite=lax）；`/logout`；`/healthz` 公开；API 前缀列表全部放行 | `GET /healthz`、`GET/POST /login`、`GET /logout`（`app/auth_gate.py:256-306`）+ 全局中间件 | Starlette（FastAPI 自带）、标准库 hmac/secrets/hashlib；env `WEB_ACCESS_PASSWORD`（默认 `change-me`） | 无 DB（cookie 签名 token） |
| 17 | `workbench`（`app/workbench.py`） | 自包含深色 HTML 工作台首页：`APP_MODULES` 配置 10 个模块卡片（title/desc/url/icon/backend_only），统计含前端入口数，时钟 | `GET /`（`app/workbench.py:236`） | 无外部依赖 | 无 |
| 18 | `tools`（`app/tools/ConfigUtil.py`、`LogUtil.py`、`ToolsUtil.py`） | 组合 global/platform ini 的配置读取（大量 `GetConfig*` 与校验辅助、路径 helper：`GetPortManagerData`/`GetFrpAutoConvertPath`/`GetRatholeAutoConvertPath`/`GetObserverListenPathList`/`GetAliOnePanelRatholeAutoConvertPath` 等）；日志与平台判断 | 无 HTTP | configparser/os | ini 配置文件（含凭据键值，不摘录） |
| 19 | 其他非功能目录 | `app/MusicFreePlugins`（第三方 MusicFree 插件清单 json + QQ 插件 JS）；`.agent-teams/`（历史协作归档）；`design/session-*`；`logs/` 运行日志；`app/smoke_test.py`/`smoke_backend.py`（密码 MCP 冒烟测试 8 项） | — | — | — |

### 2.3 模块联动机制

- **端口规则自动同步链**：`port_datas.json` 变更 → `watchdogs` 触发 `api_reset_rathole_by_code()`：`PortsConvert.run_port_json_to_frp` → `Rathole.run_frp_to_rathole` → `LuckyAPI.run_batch_configure_reverse_proxies` → `OnePanel.save_and_restart_rathole` → `fnos.restart_docker_container`（`watchdogs/watchdogs.py:17-29`）；也可走 HTTP 版依次 POST/GET 5 个接口（`watchdogs.py:31-56`）。
- **密码管理器 + MCP**：`app/main.py` 挂载 `/password_manager` 后端与前端；`mcp/mcp.py` 子进程启动 `password-manager-mcp`（64002）→ 通过 `BACKEND_URL` 调容器内 80 端口的 reveal API；主后端单 worker 约束与内存主密钥绑定。
- **端口管理 ↔ 转换链**：`port_manager` 写入的 JSON 被 `watchdogs` 与 `PortsConvert` 共同消费；`port_manager` 前端/后端与 `PortsConvert` 对 `active` 字段处理有耦合（`PortsConvert` 过滤 `active=false`）。
- **MCP 启动器**（`mcp/mcp.py` `MCP_TOOLS`）：`fastapi`（禁用）、`股票扫描器`（禁用，可 `--enable-stock-scanner`）、`密码管理器`（启用，64002）；另有 `mcp/stock-scanner-mcp/xueqiu_mcp` 独立运行。

## 3. 亮点（为什么值得学）

| # | 亮点 | 它解决了什么问题 | 证据（出处） |
|---|---|---|---|
| 1 | 分类 JSON 单一数据源 + 三类冲突校验 | 多类型 FRP 转发规则集中维护，写前拦住远程端口/本地监听/域名冲突 | `app/port_manager/main.py:46-118,275-352`；`app/port_manager/database.py` |
| 2 | `/proc` 端口扫描 + inode→pid + 宿主机双视角合并 | 不装 psutil 也能看到容器+宿主机端口占用与进程名 | `app/port_panel/port_scan.py:1-120,368-436` |
| 3 | 信封加密 + AAD 绑定 itemId + verifier 校验 | 密码条目不落明文，解锁可验证主密码，篡改/换绑即解密失败 | `app/password_manager/crypto.py:1-120`；`auth_service.py:95-145` |
| 4 | 只读 MCP 代理与密钥域隔离 | MCP/AI 无需接触主密钥与 DB，明文只走后端 reveal 并可开关禁用 | `mcp/password-manager-mcp/main.py:1-195`；`app/pm_mcp_main.py` |
| 5 | 声明式格式转换保留注释/token 模板 | 配置换工具仍保留人的注释、url 备注与 token 占位，便于排障 | `app/automatic/rathole/Rathole.py:14-120`；`PortsConvert.py:193-290`；`LuckyAPI.py:560-640` |
| 6 | 文件变更驱动自动联动链 | 改一处端口配置即可同步 FRP/Rathole/Lucky/1Panel/本机容器 | `watchdogs/watchdogs.py:17-118` |
| 7 | 页面门禁与 JSON API 分流 | 浏览器页面要登录，脚本/外部程序调用 API 不受影响，纯标准库实现 | `app/auth_gate.py:1-106,146-240,256-306` |
| 8 | 任务生命周期钩子与取消语义 | 定时任务统一 on_start/on_error/on_stop，长任务可协作取消 | `timer/base_plugin.py`、`timer/scheduler_manager.py:42-116` |
| 9 | 功能域清晰的股票模拟器分层 | auth/stocks/trading/rules/ai/portfolios/flowcharts/pages 分路由+服务+模型+Schema，页面/K线/流程图俱全 | `app/gp/app/api/__init__.py`、`services/`、`models/`、`schemas/`、`templates/`、`static/js/` |
| 10 | 统一错误结构 + 冒烟测试 | `{"error":{code,message}}` 一致返回；密码 MCP 8 项冒烟测试覆盖解密/锁库/开关 | `app/password_manager/routes/_helpers.py`；`app/smoke_test.py`；`mcp/password-manager-mcp/smoke_test.py` |
| 11 | 模块入口集中登记 | 首页卡片增删只需维护 `APP_MODULES`，无外网依赖 | `app/workbench.py:14-80` |
| 12 | 多数据源/多 AI provider 可切换 | gp 数据源 Tushare/AKShare/BaoStock、AI openai/deepseek/custom 由配置选择 | `app/gp/app/core/config.py`、`data/data_provider.py`、`ai/ai_service.py` |

## 4. 局限与不可取处

- **技术栈不兼容**：Python/FastAPI 依赖多（SQLAlchemy、tomlkit、APScheduler、akshare、tushare、baostock、docker SDK、fastapi-mcp 等），工作台为 Node.js ≥20 纯 ESM 零第三方依赖（`.workflow/CONFIG.md`）；必须 Node 原生重写，不能 Python 进程共存或照搬依赖。
- **硬编码与凭据散落**：`musics.py` 硬编码下载前缀 `http://192.168.100.3:18081/download`；`gp` 旧入口硬编码 `SECRET_KEY = "your-secret-key"`、`localhost:8008`；`auth_gate` 默认密码 `change-me`；`OnePanel.py` 打印硬编码 swagger 地址；`config/*.ini` 存有明文 API Key/OpenToken（不摘录）；`.env` 存主密码/token（未读取）。迁移必须全部走 `config.json`（`updateConfig`）与 `.env`，日志不记密钥。
- **同步阻塞与限速**：`automatic/*` 与 `one_panel` 在 FastAPI async 路由内同步 `requests`；`LuckyAPI.create_rule` 每次 `time.sleep(8)`；`port_manager` 创建/更新里同步字典整文件写。Node 端须异步 + 超时/取消，避免阻塞事件循环。
- **容器路径强绑定**：`/app`、`/config`、`/data/mount_data`、`/proc`、`/host/proc`、`/var/run/docker.sock`、`/opt/1panel/...` 均为容器/设备路径；工作台可能在 Windows/Linux 运行（本次取证就在 Windows 网络共享），必须配置化并定义不可用时的明确降级（不崩、返回原因）。
- **双入口/双份实现**：`app/gp/main.py`（`/api/*`、`stock_trading.db`）与 `app/gp/app/main.py`（`/api/v1/*`、`stock_simulator.db`）功能重叠；`app/pm_mcp_main.py` 与 `mcp/password-manager-mcp/main.py` 近似副本。设计期必须收敛，避免迁两份产生双写。
- **演示/模拟实现**：`app/gp/app/services/rule.py` 的 `execute_rule` 为随机抽样；`services/ai.py` 多数为 random 评分/模拟；`timer` 4 个插件全为 `time.sleep` 模拟；这些不是真实能力，不得直接照搬为功能实现。
- **timer 未集成/依赖缺失**：timer 为独立进程、`prestart.sh` 未启动、`apscheduler` 不在 `app/requirements.txt`；框架虽可借鉴语义，但工作台已有 `lib/scheduler.mjs`（唯一 tick 源、禁止 `setInterval`），不应引入 APScheduler。
- **数据写入不安全**：`port_manager` 的 `PortDatabase._save_data` 直接覆盖写无锁；`db.py` 早期硬编码宿主机路径（已在注释中说明迁移为 `/app/data`）；多 worker 会 SQLite `database is locked`（所以 compose 限单 worker）。工作台要沿用 `lib/store.mjs` 原子写+备份与串行化。
- **鉴权覆盖有限**：`auth_gate` 只保护 HTML 页面，JSON API（除密码管理器自带的 bearer）匿名；工作台是否需要访问控制须 design 期核对现状再定，不盲抄。
- **依赖设备环境**：docker.sock、1Panel、Lucky 外网地址、frp/rathole 挂载目录、XiaoMusic 数据、`/proc`、akshare/tushare 外网数据源；缺失时原代码多处只 print 不抛错（如 `run_port_json_to_frp` catch 后仅打印），迁移需统一错误上报。
- **与工作台已有能力重叠**：工作台已有 `portfolio`、`market-quote`、`market-kline`、`price-alert`、`gold`、`gold-watch`、`fund-estimate`、`news`、`notify`、`story` 等插件；`gp`、`stock-scanner-mcp`、`xueqiu_mcp` 与行情/持仓/提醒/通知/AI 存在重叠，须先做多源防双写评估；通知应复用 `notify` 插件（企微/飞书/邮件），AI 应复用 `lib/ai.mjs`（DSH headless）。
- **第三方来源**：`mcp/stock-scanner-mcp/README.md` 声明基于 `https://github.com/lanzhihong6/stock-scanner` 二次开发；`xueqiu_mcp` 依赖 `pysnowball`；`MusicFreePlugins` 为第三方清单。若后续吸收其算法/代码，须单独走参考登记与许可确认（项目外部参考纪律）。
- **文件规模与可维护性**：`server.mjs` 类单文件与多处大文件（`Login` 内嵌 HTML、`workbench.py` 内嵌 CSS/HTML）；迁移应遵循工作台现有插件拆分与 `plugins-ui/` 约定，不复制内嵌大段模板。

## 5. 可迁移点初判（给对比与提炼的输入）

- **候选借鉴点**（对应 ESSENCE 条目）：
  - ESSENCE-001：`port_manager` 的规则数据模型 + 三类冲突校验 + 按类型健康检查；
  - ESSENCE-002：`/proc/net` + inode→pid + `/host/proc` 双视角端口扫描算法；
  - ESSENCE-003：密码仓库 scrypt + AES-256-GCM(AAD) 信封加密、verifier、内存主密钥会话、错误结构；
  - ESSENCE-004：只读 MCP 代理（不解密、只转发 reveal、可禁用明文工具）；
  - ESSENCE-005：端口规则 JSON 单一源的转换/下发链（ports→frp→rathole→lucky→one_panel→fnos）与变更联动；
  - ESSENCE-006：音乐歌单目录扫描生成 JSON + 下载接口（配置化路径/基址）；
  - ESSENCE-007：页面登录门禁（签名 cookie + 页面/API 分流）——待核对工作台现状；
  - ESSENCE-008：gp 的功能域分层与规则/流程图模型、交易/持仓/绩效、配置化数据源/AI；
  - ESSENCE-009：stock-scanner-mcp 技术指标/评分/流式分析 + xueqiu 数据工具覆盖面——评估并入既有 market 能力或暂缓；
  - ESSENCE-010：timer 的声明式 schedule + 生命周期回调 + 取消语义（只借语义映射 `ctx.scheduler`）。
- **明确不迁**：ESSENCE-011（APScheduler 框架与演示插件）、ESSENCE-012（workbench.py 首页）、ESSENCE-013（ConfigUtil/ini 配置层）、ESSENCE-014（MusicFreePlugins）、ESSENCE-015（gp 旧单体入口），以及 gp 中随机模拟占位逻辑、`.agent-teams` 归档。
- **迁移前提 / 代价**：
  - 工作台插件是 Node ESM 零依赖；需把 Python 生态能力（tomlkit、SQLite、Docker socket、HTTP 客户端、akshare 数据源）逐一做 Node 原生替代方案并在 design 定稿（`node:sqlite` 可用性、最小 TOML 读写、异步 fetch 超时、Docker Engine HTTP/CLI、现有 `lib/sources.mjs` 行情源）。
  - 配置与凭据迁移：原 `config/*.ini` 与 `.env` 的键进入 `config.json plugins.<name>` / `.env`，迁移脚本/手工步骤在 design 明确；不复制明文进痕迹。
  - 数据兼容：`port_datas.json` 结构与 `vault.db` 加密格式若需沿用既有数据，必须保持结构/加密逐字节兼容；SQLite 双库（gp）需定收敛方案。
  - 与既有工作台插件（投资/通知/AI）做去重与复用设计，避免双数据源/双通知渠道/双 AI 直连；`auth_gate` 类全局安全能力须按框架能力评审。
  - 规模：14 个功能/工具模块 + 5 个不迁项，按用户「本周内」期望需拆单分批（design/breakdown 阶段排期），超出 M 阈值时升级为 L。
