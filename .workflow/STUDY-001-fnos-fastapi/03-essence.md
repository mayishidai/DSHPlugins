---
id: STUDY-001-fnos-fastapi
status: done（全部条目入库后 done）
created: 2026-12-18
updated: 2026-12-18
---

# 本轮提炼清单（条目正文入 `.workflow/ESSENCE.md`，ESSENCE-### 全局编号）

## 提炼条目

| ESSENCE-### | 一句话 | 来源 SOURCE-## | 状态（ESSENCE.md） | 拟落地 |
|---|---|---|---|---|
| ESSENCE-001 | 端口转发规则中心：类型分区 JSON 数据模型 + 端口/域名冲突校验 + 健康检查 | SOURCE-01 | new | FLOW-001-fastapi-plugins（design 引用） |
| ESSENCE-002 | 端口占用面板：解析 `/proc/net/*` + inode→pid + `/host/proc` 合并宿主机视角 | SOURCE-01 | new | FLOW-001-fastapi-plugins |
| ESSENCE-003 | 加密密码仓库：scrypt KDF + AES-256-GCM 信封（AAD 绑定 itemId）+ 内存主密钥与 unlock 会话 | SOURCE-01 | new | FLOW-001-fastapi-plugins |
| ESSENCE-004 | 只读 MCP 代理：MCP 层不解密/不接触主密钥，调用后端 reveal API 并转发 bearer | SOURCE-01 | new | FLOW-001-fastapi-plugins（design 评估工作台接入方式） |
| ESSENCE-005 | 内网穿透配置转换流水线：port_datas JSON → frpc.toml → rathole → Lucky → 1Panel → 本机容器重启 | SOURCE-01 | new | FLOW-001-fastapi-plugins |
| ESSENCE-006 | 音乐歌单生成：扫描挂载目录按子目录生成歌单 JSON，配合文件下载接口 | SOURCE-01 | new | FLOW-001-fastapi-plugins |
| ESSENCE-007 | 统一页面登录门禁：HMAC 签名 session cookie，仅保护页面、放行 JSON API 与健康检查 | SOURCE-01 | new | FLOW-001-fastapi-plugins（先核对工作台现状） |
| ESSENCE-008 | 股票模拟交易系统：认证/行情/交易/持仓/节点规则/流程图/AI 分析/页面，api→service→model 分层 | SOURCE-01 | new | FLOW-001-fastapi-plugins（评估与既有投资插件重叠） |
| ESSENCE-009 | 股票分析 MCP 能力：akshare 行情/技术指标/评分/AI 流式分析与雪球 45 个数据工具 | SOURCE-01 | new | FLOW-001-fastapi-plugins（评估并入既有 market 能力或暂缓） |
| ESSENCE-010 | 定时插件语义：声明式 schedule 配置、执行生命周期回调（on_start/on_stop/on_error）、取消检查 | SOURCE-01 | new | FLOW-001-fastapi-plugins（只借语义，映射 ctx.scheduler） |
| ESSENCE-011 | 独立 APScheduler 定时器进程与 4 个演示插件 | SOURCE-01 | rejected | 不落地（见理由） |
| ESSENCE-012 | 自包含 FastAPI 工作台首页 `workbench.py`（APP_MODULES 卡片页） | SOURCE-01 | rejected | 不落地（工作台已有页面插件/桌面/集成入口） |
| ESSENCE-013 | `tools/ConfigUtil` + 分级 ini 配置层（global/platform 合并、校验辅助） | SOURCE-01 | rejected | 不落地（工作台已有 config/store/log；原 ini 含明文凭据） |
| ESSENCE-014 | `app/MusicFreePlugins` 第三方插件清单与 QQ 插件脚本 | SOURCE-01 | rejected | 不落地（非服务功能模块） |
| ESSENCE-015 | gp 旧版单体入口 `app/gp/main.py`（`/api/*`、stock_trading.db、硬编码 SECRET_KEY） | SOURCE-01 | rejected | 不落地（与模块化 `app/gp/app` 重复，收敛为单一入口） |

> 条目正文写进项目 `.workflow/ESSENCE.md`（含"是什么 / 可借鉴点 / 适用条件 / 对齐要求"四段），
> 本文件只留索引行——借鉴库是全项目唯一正式落点，未来任何需求都从 ESSENCE.md 检索，
> 不回到各 STUDY 目录翻。

## 明确不借鉴项（防重复调研）

| 对象（SOURCE-## 或具体做法） | 不借鉴理由 |
|---|---|
| timer 的 APScheduler 调度器本体与 4 个演示插件（DataCleanup/ReportGenerator/HealthCheck/DailyBackup） | 工作台已有 `lib/scheduler.mjs` 统一 tick 源且禁止独立 `setInterval`/第二调度；演示插件均为 `time.sleep` 模拟，无真实功能；APScheduler 不在 requirements.txt 且引入第三方依赖 |
| workbench.py 自包含 HTML 首页 | 工作台已有 `plugins-ui/` 页面插件 + 桌面入口 + 集成卡片机制，模块入口应由插件 `ui` 元数据/页面插件声明，无需复制 HTML |
| tools/ConfigUtil、LogUtil、config.ini 分级配置 | 工作台已有 `config.json`（`updateConfig` 原子写/备份）、`.env`、`lib/log.mjs`；不重复造配置/日志层；原 ini 含明文 API Key/Token（不摘录、不照搬） |
| MusicFreePlugins 与 QQ 插件脚本、`.agent-teams` 归档 | 第三方音乐源插件清单与历史协作归档，不是 fastapi 服务功能模块 |
| gp 旧单体入口（`app/gp/main.py`，`/api/*`，`stock_trading.db`，硬编码 SECRET_KEY） | 与模块化 `app/gp/app/main.py`（`/api/v1/*`）双份实现且密钥硬编码；设计期收敛为单一入口，不迁两份 |
| 原模块中的模拟占位逻辑（`app/gp/app/services/rule.py` 随机抽样、`services/ai.py` random 评分、timer 演示插件） | 非真实能力；迁移时应接工作台真实数据源/AI 能力或显式登记为 mock，不照搬演示实现 |

## 落地衔接

- 拟落地项已走 intake：`FLOW-001-fastapi-plugins`（intake 已引用本 STUDY 待拆解；design 阶段引用 ESSENCE-001~ESSENCE-010 并完成「借鉴与对齐」）
- 借用时必须过「借鉴与对齐」校准（LESSON-022）：风格翻译 + 项目规范对齐，禁止整段照抄。
- 原模块到建议插件的映射初判（design 定稿）：
  - `port_manager` → `port-manager` 插件 + 页面插件
  - `port_panel` → `port-panel` 插件 + 页面插件
  - `automatic/*` + `watchdogs` → `net-tunnel`（或拆分）插件，无页面；变更监听改 `ctx.scheduler` 轮询
  - `musics` → `music-playlist` 插件（只读接口，路径/baseUrl 配置化）
  - `password_manager`（含 MCP 只读能力）→ `password-manager` 插件 + 页面插件；MCP 暴露方式 design 评估
  - `gp` → 按功能域拆分或收敛插件（先核对与既有 `portfolio`/`market-*`/`price-alert`/`notify` 重叠）
  - `stock-scanner-mcp` / `xueqiu_mcp` → 评估并入既有 market/news 或独立插件，可能部分暂缓
  - `auth_gate` → 先核对工作台访问控制，再决定是否/如何引入
  - `timer`/`workbench.py`/`tools`/`MusicFreePlugins` → 不迁移
