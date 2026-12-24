---
id: 02-task-board
flow: FLOW-001-fastapi-plugins
status: active
owner: 主控
created: 2026-12-19
updated: 2026-12-19
---

# 任务板：fnOS fastapi 模块迁移为工作台 Node 原生插件（FLOW-001-fastapi-plugins）

状态列仅主控更新。任务状态机：backlog → ready → doing → review → done（可 blocked/cancelled）。
设计基线：`01-design.md`（status: reviewed，G1 已过 2026-12-19）；规模：**L**（用户裁决 2026-12-19，全量分阶段，**gp 最后**）。

## 任务汇总

| 卡 | 阶段 | 名称 | 并行组 | 依赖 | 估时(乐观/现实) | 状态 | 执行者 |
|---|---|---|---|---|---|---|---|
| TASK-001 | P0 | 公共框架助手与忽略规则（plugin-config / envfile / .gitignore / port_datas 模板） | G1 | — | 0.5d/1d | done | prog-t01 |
| TASK-002 | P0 | `port-manager` 插件（后端 + `/api/port-manager/*` 路由） | G2 | TASK-001 | 1.5d/2d | done | prog-t02 |
| TASK-031 | P0 | S2B 公共视觉基线 B-1~B-7 落地（public/styles.css） | G3 | — | 0.2d/0.5d | done | prog-t31 |
| TASK-003 | P0 | `port-panel` 插件（后端 + `/api/port-panel/*` 路由） | G2 | TASK-002 | 1d/1.5d | done | prog-t03 |
| TASK-004 | P0 | `music-playlist` 插件（scan 纯模块 + 后端 + `/api/music-playlist/*` 路由） | G2 | TASK-003 | 1d/1.5d | done | prog-t04 |
| TASK-005 | P0 | 页面插件 `plugins-ui/port-manager` | G3 | TASK-002, TASK-031 | 1d/1.5d | done | prog-t05 |
| TASK-006 | P0 | 页面插件 `plugins-ui/port-panel` | G3 | TASK-003, TASK-031, TASK-005 | 0.5d/1d | done | prog-t06 |
| TASK-007 | P0 | 页面插件 `plugins-ui/music-playlist` | G3 | TASK-004, TASK-031, TASK-006 | 0.5d/1d | done | prog-t07 |
| TASK-008 | P0 | P0 导航与清单整合（manifest + app.js） | G4 | TASK-005, TASK-006, TASK-007 | 0.3d/0.5d | done | prog-t08 |
| TASK-009 | P0 | `scripts/check.mjs` FLOW-001 断言组（公共助手 + P0） | G5 | TASK-008, TASK-004 | 1d/1.5d | done | prog-t09 |
| TASK-010 | P1 前置 | 转录 `net-tunnel` 旧参数到 config.json + 迁入 `NET_TUNNEL_*` 旧 `.env` 值 + 拷贝 `port_datas.json` | G6 | TASK-009 | 0.5d/0.5d | done | 主控 |
| TASK-011 | P1 | `net-tunnel` 纯函数模块（`toml.mjs` 零依赖 TOML 子集） | G6 | TASK-009 | 1d/1.5d | done | prog-t11 |
| TASK-012 | P1 | `net-tunnel` 插件主体 + `/api/net-tunnel/*` 路由 + `netTunnel.watch` 调度 | G7 | TASK-010, TASK-011 | 1.5d/2d | done | prog-t12 |
| TASK-013 | P1 | `scripts/check.mjs` 断言补充（P1 net-tunnel） | G8 | TASK-012 | 0.5d/1d | done | prog-t13 |
| TASK-014 | P2 前置 | 迁移密码库 `.env` 旧值 + `vault.db` 三件套拷贝 | G9 | TASK-013 | 0.5d/0.5d | done | 主控 |
| TASK-015 | P2 | `password-manager` 核心模块（crypto/db/session，`node:sqlite` 兼容层） | G9 | TASK-013 | 1d/1.5d | done | prog-t15 |
| TASK-016 | P2 | `password-manager` 插件主体 + `/api/password-manager/*` 路由 | G10 | TASK-014, TASK-015 | 1.5d/2d | done | prog-t16 |
| TASK-017 | P2 | `password-mcp` 插件 + `/api/password-mcp/*` 路由 | G10 | TASK-016 | 0.5d/1d | done | prog-t17 |
| TASK-018 | P2 | 页面插件 `plugins-ui/password-manager` | G10 | TASK-016, TASK-031 | 1d/1.5d | done | prog-t18 |
| TASK-019 | P2 | P2 导航与清单整合（password-manager 页） | G11 | TASK-018 | 0.2d/0.5d | done | prog-t19 |
| TASK-020 | P2 | `scripts/check.mjs` 断言补充（P2 密码库/MCP/敏感值） | G12 | TASK-017, TASK-019 | 1d/1.5d | done | prog-t20 |
| TASK-021 | P3 | `stock-analysis` 纯函数（`indicators.mjs` + `prompt.mjs`） | G13 | TASK-020 | 1d/1.5d | done | prog-t21 |
| TASK-022 | P3 | `stock-analysis` 插件主体 + `/api/stock-analysis/*` 路由（DSH AI） | G14 | TASK-021 | 1d/1.5d | done | prog-t22 |
| TASK-023 | P3 | `scripts/check.mjs` 断言补充（P3 stock-analysis） | G15 | TASK-022 | 0.5d/0.75d | done | prog-t23 |
| TASK-024 | **P4 最后** | `gp-ledger` 纯函数（`apply.mjs` 账本/交易/费用/估值） | G16 | TASK-023 | 1d/1.5d | done | prog-t24 |
| TASK-025 | **P4 最后** | `gp-ledger` 插件主体 + `/api/gp/*` 路由 + `gpLedger.snapshot` 调度 | G17 | TASK-024 | 1d/1.5d | done | prog-t25 |
| TASK-026 | **P4 最后** | `gp-strategy` 引擎纯函数（`engine.mjs` 校验/拓扑执行/节点语义） | G18 | TASK-025 | 1.5d/2d | done | prog-t26 |
| TASK-027 | **P4 最后** | `gp-strategy` 插件主体 + `/api/gp/strategies*` 路由 + `gpStrategy.autoRun` 调度 | G19 | TASK-026 | 1.5d/2d | done | prog-t27 |
| TASK-028 | **P4 最后** | gp 页面插件 `plugins-ui/gp`（账户/策略/分析三切页）+ manifest | G20 | TASK-027, TASK-031 | 1.5d/2d | done | prog-t28 |
| TASK-029 | P4 收口 | 文档与迁移手册（docs/10 + docs/01/06/00 + README） | G21 | TASK-028 | 1d/1.5d | done | prog-t29 |
| TASK-030 | P4 收口 | `scripts/check.mjs` 断言收口（P4 + 文档断言 + AC 全量离线子集） | G22 | TASK-029 | 1d/1.5d | done | prog-t30 |

**合计**：31 卡（含补卡 TASK-031），现实估时 ≈ 37.25 人日（乐观 ≈ 24.7 人日）。**全部 31 卡 `done`**（TASK-001~030 + 补卡 TASK-031；P0→P4 分阶段完成，gp 最后完成）；自动离线断言 FLOW-001 94/94 PASS，等 G5 人工验收。

> **文件互斥说明（G2/LESSON-004/LESSON-009）**：`server.mjs` 为共享文件，所有新增路由的卡（TASK-002→003→004→012→016→017→022→025→027）按依赖链**串行**，每卡只追加自己插件的前缀路由段（设计 §3.12），不修改既有路由与其他插件段；`scripts/check.mjs` 的 5 张卡（TASK-009→013→020→023→030）全部串行且只在末尾追加；`plugins-ui/manifest.json`/`public/app.js` 由 TASK-008/019/028 串行修改；`.env`/`config.json` 由 TASK-010→014（主控）串行修改。`public/styles.css` 由 TASK-031（共享基线）→ TASK-005 → TASK-006 → TASK-007 → TASK-018 → TASK-028 串行追加各自段（DECISION-006）。同波次并行卡 touches-files 两两无交集（见下）。

## 依赖图（DAG）

```
TASK-001 ─▶ TASK-002 ─▶ TASK-003 ─▶ TASK-004 ─▶ TASK-007 ─┐
                 │            │                          ├─▶ TASK-008 ─▶ TASK-009
                 └─▶ TASK-005 └─▶ TASK-006 ──────────────┘
TASK-009 ─┬─▶ TASK-010 ─┐
          └─▶ TASK-011 ─┴─▶ TASK-012 ─▶ TASK-013 ─▶ TASK-014 ─┐
                                              └─▶ TASK-015 ─┴─▶ TASK-016 ─┬─▶ TASK-017 ─┐
                                                                          └─▶ TASK-018 ─▶ TASK-019 ─┴─▶ TASK-020
TASK-020 ─▶ TASK-021 ─▶ TASK-022 ─▶ TASK-023 ─▶ TASK-024 ─▶ TASK-025 ─▶ TASK-026 ─▶ TASK-027 ─▶ TASK-028 ─▶ TASK-029 ─▶ TASK-030
```

> **gp 阶段约束（AC-39，用户指示）**：TASK-024~028 全部位于 P4 且依赖链起点为 TASK-023（P3 完成）；TASK-024~028 卡面标注「P4 最后阶段」，不得在 P0~P3 波次派发。TASK-029/030 为 gp 之后的文档与自检收口。

## 派发波次（拓扑就绪层 + touches-files 互斥检查）

| 波次 | 可并行卡 | 文件互斥核对 |
|---|---|---|
| 1 | TASK-001 | 底座独占 |
| 2 | TASK-002 | `server.mjs`/`plugins/port-manager/*` 独占 |
| 3 | TASK-003 ∥ TASK-031 | 003=`plugins/port-panel/*`+`server.mjs`；031=`public/styles.css` 末尾共享基线段；无交集 |
| 4 | TASK-004 ∥ TASK-005 | 004=`plugins/music-playlist/*`+`server.mjs`；005=`plugins-ui/port-manager/*`+`public/styles.css` 末尾 pm 段；无交集 |
| 5 | TASK-006 | `plugins-ui/port-panel/*`+`public/styles.css` 末尾 pp 段（接 TASK-005 之后串行） |
| 5b | TASK-007 | `plugins-ui/music-playlist/*`+`public/styles.css` 末尾 mp 段（接 TASK-006 之后串行）；后续波次按依赖链顺延（TASK-008 起） |
| 6 | TASK-008 | `plugins-ui/manifest.json` + `public/app.js` 独占 |
| 7 | TASK-009 | `scripts/check.mjs` 独占 |
| 8 | TASK-010 ∥ TASK-011 | 010=`.env`/`config.json`/`data/port-manager/port_datas.json`；011=`plugins/net-tunnel/toml.mjs`；无交集 |
| 9 | TASK-012 | `plugins/net-tunnel/index.mjs` + `server.mjs`（`/api/net-tunnel/*` 段） |
| 10 | TASK-013 | `scripts/check.mjs` 独占 |
| 11 | TASK-014 ∥ TASK-015 | 014=`.env`/`data/password-manager/vault.db*`；015=`plugins/password-manager/{crypto,db,session}.mjs`；无交集 |
| 12 | TASK-016 | `plugins/password-manager/index.mjs` + `server.mjs`（`/api/password-manager/*` 段） |
| 13 | TASK-017 ∥ TASK-018 | 017=`plugins/password-mcp/index.mjs`+`server.mjs`（`/api/password-mcp/*` 段）；018=`plugins-ui/password-manager/*`；无交集 |
| 14 | TASK-019 | `plugins-ui/manifest.json` + `public/app.js` 独占 |
| 15 | TASK-020 | `scripts/check.mjs` 独占 |
| 16 | TASK-021 | `plugins/stock-analysis/{indicators,prompt}.mjs` 独占 |
| 17 | TASK-022 | `plugins/stock-analysis/index.mjs` + `server.mjs`（`/api/stock-analysis/*` 段） |
| 18 | TASK-023 | `scripts/check.mjs` 独占 |
| 19 | TASK-024 | `plugins/gp-ledger/apply.mjs` 独占（**P4 开始；此前不得派发**） |
| 20 | TASK-025 | `plugins/gp-ledger/index.mjs` + `server.mjs`（`/api/gp/*` 段） |
| 21 | TASK-026 | `plugins/gp-strategy/engine.mjs` 独占 |
| 22 | TASK-027 | `plugins/gp-strategy/index.mjs` + `server.mjs`（`/api/gp/strategies*` 段） |
| 23 | TASK-028 | `plugins-ui/gp/*` + `plugins-ui/manifest.json` 独占 |
| 24 | TASK-029 | `docs/*` + `README.md` 独占 |
| 25 | TASK-030 | `scripts/check.mjs` 独占 |

> 并行组内无共享文件冲突；`server.mjs`、`scripts/check.mjs`、`manifest.json`/`app.js`、`.env`/`config.json` 的写操作均被依赖链强制串行（无需额外划定文件内区段；各卡仍只追加自身段）。

## 设计章节 → 任务覆盖核对（G2）

| 设计章节 | 覆盖任务 | 说明 |
|---|---|---|
| §1 概述/非目标 | 全任务 + TASK-030（AC-3/AC-51/AC-52 守门） | 不迁项无代码任务，替代路径写入 TASK-029 文档 |
| §2 现状与约束 / 借鉴与对齐 | 各插件任务实现要点（对齐要求逐条落到卡）；TASK-021 评分按本设计自定义（非照抄） | 无外部代码照搬任务 |
| §3.2 通用约定 | TASK-001（配置/env 助手）、各插件卡（路由/调度/持久化/日志/页面约定） | — |
| §3.3 port-manager | TASK-002（后端/路由）、TASK-005（页面）、TASK-009（断言） | — |
| §3.4 port-panel | TASK-003、TASK-006、TASK-009 | — |
| §3.5 music-playlist | TASK-004、TASK-007、TASK-009 | — |
| §3.6 net-tunnel | TASK-010（前置）、TASK-011（toml）、TASK-012、TASK-013 | — |
| §3.7 password-manager / password-mcp | TASK-014、TASK-015、TASK-016、TASK-017、TASK-018、TASK-019、TASK-020 | — |
| §3.8 stock-analysis | TASK-021、TASK-022、TASK-023 | — |
| §3.9 gp-ledger | TASK-024、TASK-025 | **P4 最后阶段** |
| §3.10 gp-strategy | TASK-026、TASK-027 | **P4 最后阶段** |
| §3.11 auth-gate | 无实现任务（DECISION-005 不新增）；TASK-029 文档写明无全局鉴权边界 | 不适用（设计裁定） |
| §3.12 路由汇总 | TASK-002/003/004/012/016/017/022/025/027 分段实现；TASK-030 断言 | — |
| §4 交互流程 / §8 文案 / §9 UI 需求点表 | 页面卡 TASK-005/006/007/018/028；S2B `03-art-design.md` 由 artist 并行产出 | 表现与逻辑分卡（LESSON-003） |
| §5 数值设计 | 各后端插件卡逐项实现默认值/钳制/极端行为；TASK-030 离线断言覆盖关键边界 | — |
| §6 边界与异常 | 各插件卡验收项引用 §6 对应行；TASK-030 断言关键降级（AC-4/13/16/18/23/24/26/28/32/35） | — |
| §7 依赖系统与影响面 | TASK-001、TASK-008/019/028、TASK-029、TASK-030 | — |
| §10 性能预算 | TASK-012（异步/超时/并发）、TASK-003（缓存/单飞）、页面卡（单页渲染上限） | — |
| §11 风险清单 | 各卡实现要点写入对应缓解（默认关、dryRun、不回显、不落密钥等） | — |
| §12 验收标准 AC-1~55 | 见下表 AC→任务映射 | — |
| §13 未决问题 | 已全部关闭（§13.1，2026-12-19） | — |
| §14 发现与建议 | 无实现任务（卡外发现，主控另裁）；TASK-029 文档不顺手改既有行为 | 书面不适用 |

### AC → 任务映射

| AC | 主任务（验证/实现） |
|---|---|
| AC-1 插件装载 | TASK-030（收口全量）、各插件卡 |
| AC-2 回归门禁 | TASK-009（基线记录）、TASK-030 |
| AC-3 零依赖/无新端口 | TASK-001、TASK-030 |
| AC-4 插件缺位降级 | TASK-002/009（含 503 约定）、TASK-030 |
| AC-5 无定时器/无 console | TASK-009、TASK-030 |
| AC-6~AC-11 port-manager | TASK-002、TASK-009 |
| AC-12~AC-15 port-panel | TASK-003、TASK-009 |
| AC-16~AC-19 music-playlist | TASK-004、TASK-009 |
| AC-20~AC-27 net-tunnel | TASK-011（AC-25）、TASK-012、TASK-013 |
| AC-28~AC-33 password-manager | TASK-014（AC-31 前置）、TASK-015、TASK-016、TASK-020 |
| AC-34~AC-35 password-mcp / 不泄漏 | TASK-017、TASK-020、TASK-030 |
| AC-36~AC-38 stock-analysis | TASK-021、TASK-022、TASK-023 |
| AC-39 gp 阶段顺序与基板 | TASK-024~028（卡面/依赖）、TASK-030 |
| AC-40~AC-42 gp-ledger | TASK-024、TASK-025、TASK-030 |
| AC-43~AC-45 gp-strategy | TASK-026、TASK-027、TASK-030 |
| AC-46 页面插件与导航 | TASK-005/006/007/008/018/019/028、TASK-030 |
| AC-47 页面反馈走查 / AC-48 布局断言 | TASK-031（共享基线）+ TASK-005/006/007/018/028（+ `03-art-design.md` / DECISION-006）；QA 阶段执行 |
| AC-49 敏感文件与痕迹 | TASK-001（.gitignore/模板）、TASK-010、TASK-014、TASK-030 |
| AC-50 无 console/setInterval/监听端口 | TASK-009、TASK-030 |
| AC-51 不依赖原 FastAPI | TASK-030 |
| AC-52 迁移步骤文档可执行 | TASK-029、TASK-030（文档存在断言） |
| AC-53 net-tunnel 不阻塞事件循环 | TASK-012、TASK-013（并发健康检查检查） |
| AC-54 文档与清单同步 | TASK-029、TASK-030 |
| AC-55 无密钥泄漏与错误信封一致 | TASK-017、TASK-020、TASK-030 |

## 跨卡契约与文件 owner 登记（G2 / LESSON-009 / LESSON-030）

- **共享文件串行（owner = 当前卡，依赖链保证，同波次无并行写）**：
  - `server.mjs` 新增路由段 owner：TASK-002（`/api/port-manager/*`）→ TASK-003（`/api/port-panel/*`）→ TASK-004（`/api/music-playlist/*`）→ TASK-012（`/api/net-tunnel/*`）→ TASK-016（`/api/password-manager/*`）→ TASK-017（`/api/password-mcp/*`）→ TASK-022（`/api/stock-analysis/*`）→ TASK-025（`/api/gp/*`）→ TASK-027（`/api/gp/strategies*`）。各卡只在 404 兜底前追加自己前缀段并 `git diff` 自查；不得改既有路由/他人前缀。
  - `scripts/check.mjs` owner：TASK-009 → TASK-013 → TASK-020 → TASK-023 → TASK-030（各自只追加本阶段断言）。
  - `plugins-ui/manifest.json` + `public/app.js` owner：TASK-008（P0 三页）→ TASK-019（password-manager 切页）→ TASK-028（gp manifest 项，不改 app.js）。
  - `config.json` + `.env` owner：TASK-010（主控）→ TASK-014（主控）；其它卡只读。
- **跨卡契约（先行 → 消费；实现侧若扩展/修改契约必须回改消费侧或由主控显式裁定不消费并留痕，LESSON-030）**：
  - TASK-001 `pluginConfig`/`envfile` 契约 → 全部插件卡（TASK-002~017、021~027）与迁移卡 TASK-010/014；
  - TASK-010 转录的 `config.json plugins['net-tunnel']` 键与 `.env` 键 → TASK-012；TASK-012 若需新增/改名配置键须回改 TASK-010/029 并留痕；
  - TASK-011 纯函数（`toml.mjs`/`convert.mjs`）→ TASK-012；
  - TASK-014 的 `.env` 密码库键/`vault.db*` → TASK-016；TASK-015 模块 API → TASK-016；TASK-016 插件 API/错误码 → TASK-017（只读 MCP）与 TASK-018（页面）；TASK-017 路由 → TASK-020；
  - TASK-021 纯函数 API → TASK-022；TASK-022 接口字段/错误码 → TASK-028 分析切页与 TASK-030；
  - TASK-024 纯函数 API → TASK-025；TASK-026 引擎 API → TASK-027；TASK-027 接口 → TASK-028 策略切页与 TASK-030；
  - TASK-029 文档章节/键名清单 ← 各插件卡实际路由/配置/数据；若实现与设计字段不一致须先回改 TASK-029（文档）与 TASK-030（断言），不得只改一边。
- **产品验收契约**：所有卡引用 `01-design.md` 的 AC 编号；卡未覆盖但 AC 要求的项由 TASK-030/QA 兜底；发现设计缺口走 `/workflow:bug` 或设计变更，不在实现卡内静默改口径。
- **UI 契约**：`03-art-design.md`（S2B，status: reviewed / G2' 通过，1013 行）为页面卡 TASK-005/006/007/018/028 的视觉/状态/文案依据；33 条缺口裁定与程序配合回执见 DECISION-006；页面卡 CSS 追加到 `public/styles.css` 各自前缀段。
- **S2B 回流契约（DECISION-006）**：`GET /api/gp/quote?code=` 由 TASK-025 实现、TASK-028 消费；`stock-analysis` 的 score 结构固定 `{total,parts:{trend,rsi,macd,momentum},rating:'bullish'|'neutral'|'bearish'}`（`/score` 另带 `thresholds:{buy,sell}`）→ TASK-021/022/028；`gp-strategy.nodeTypes().configFields` 固定 `{key,label,type,options?,placeholder?}` 且 `type ∈ text|number|select|boolean|codes`、`condition ∈ always|true|false` → TASK-026/027/028。

## 补卡记录（增量拆单留痕）

| 日期 | 新卡 | 原因 |
|---|---|---|
| 2026-12-19 | TASK-031 | S2B 美术回流 P-1（DECISION-006）：公共视觉基线 B-1~B-7 需先落 `public/styles.css`；页面卡需追加各自前缀 CSS，串行写 styles.css 避免并行冲突 |
| 2026-12-19 | （口径）TASK-025 / TASK-021/022/026/027/028 | DECISION-006：gp 增只读 `GET /api/gp/quote?code=`（TASK-025）；固定 score/configFields/condition 契约写入各消费卡 |
