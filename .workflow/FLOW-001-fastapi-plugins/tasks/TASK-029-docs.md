---
id: TASK-029
flow: FLOW-001-fastapi-plugins
name: 文档与迁移手册（docs + README）
depends: [TASK-028]
parallel_group: G21
phase: P4 收口
status: done
owner: prog-t29
created: 2026-12-19
updated: 2026-12-19
---

# TASK-029：文档与迁移手册（docs + README）

## 目标（做什么、做到什么程度）

新增 `docs/10-fnos-plugins.md` 并同步更新 `docs/01-plugin-api.md`、`docs/06-ops.md`、`docs/00-architecture.md`、`README.md`：
- `docs/10-fnos-plugins.md`：9 个插件的路由/配置键/数据文件/`.env` 键名（仅键名）对照；迁移步骤（`vault.db` 三件套拷贝命令 Linux、`port_datas.json` 拷贝命令、`.env` 新键填写/旧值来源键名、`.tmp/backups/data/` 位置、`npm run check:offline`、重启与验证命令）；不依赖原 FastAPI 服务说明；明确工作台当前**无全局鉴权**与不应暴露到公网/不可信网络的边界（DECISION-005 触发条件）；
- `docs/01-plugin-api.md`：现有插件表补 9 行（名称/版本/依赖/对外接口）；
- `docs/06-ops.md`：环境变量表补 4 类键名（`PASSWORD_MANAGER_MASTER_PASSWORD`、`PASSWORD_MANAGER_MCP_TOKEN`、`NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`），只写键名/用途/未设置行为，不写值；
- `docs/00-architecture.md` 与 `README.md`：提及新插件目录、端口仍 3090、无新依赖、怎么验证。

## 验收标准（逐条自测并留证据）

- [x] AC-52：`docs/10-fnos-plugins.md` 含 `.env` 键名清单、vault 三件套/vault 拷贝命令（Linux）、`port_datas.json` 拷贝命令、`.tmp/backups/data/`、`npm run check:offline`、重启/验证命令；按文档在空环境可走查到 `readyz` 200 与 `GET /api/plugins` 无 failed（QA/主控手工走查）｜证据: 文档章节清单 + 自测输出（见下；空环境手工走查待 QA/主控 G5）
- [x] AC-54：`docs/01-plugin-api.md` 插件表新增 9 行；`docs/06-ops.md` 键名补齐；`docs/00-architecture.md`、`README.md` 提及新目录/3090/无新依赖；无错别字/断链 ｜证据: diff 摘要 + grep
- [x] AC-49/AC-55 文档边界：`grep -rn "PASSWORD_MANAGER_MASTER_PASSWORD=\|PASSWORD_MANAGER_MCP_TOKEN=\|NET_TUNNEL_.*=" README.md docs/` 只余键名/占位（无真实值）；不写入旧机器绝对路径/外网地址/容器名实值/旧 ini 值 ｜证据: grep 输出
- [x] 不顺手修改既有文档语义与既有配置/代码；不新增依赖（AC-3） ｜证据: diff 范围检查

## touches-files（预计修改的文件——并行互斥检查依据）

- `docs/10-fnos-plugins.md`（新增）
- `docs/01-plugin-api.md`
- `docs/06-ops.md`
- `docs/00-architecture.md`
- `README.md`

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.1/§3.11/§7、DECISION-001~005、§13.1（旧值与参数迁移口径：文档只写键名/步骤，不写值）。
- 迁移手册命令用占位符/变量表示路径与值；示例键名不含真实密钥；不把本机 `V:\fastapi` 路径写成文档唯一路径（用「源 fnOS fastapi 目录」描述）。
- 既有可复用点：`docs/06-ops.md` 环境变量表、`README.md` 已有章节结构；追加而非重写。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交；待主控/自动提交） | `docs/10-fnos-plugins.md`（新增，576 行） | 迁移手册：概述 / 9 插件清单 + 62 路由逐条 / 配置项（configSchema 实际键与默认值）/ `.env` 键名清单 / 数据与安全边界（无全局鉴权 + 触发条件）/ 迁移 8 步（占位符命令）/ 验证 / 回退 / 不依赖原 FastAPI / 已知限制与不迁项 |
| （同上） | `docs/01-plugin-api.md` | 「现有插件」表追加 9 行（插件名/1.0.0/deps/实际对外方法，+9/-0） |
| （同上） | `docs/06-ops.md` | 环境变量表追加 4 类 `.env` 键名（用途/未设置行为）+ 无全局鉴权/端口不变说明（+6/-0） |
| （同上） | `docs/00-architecture.md` | 目录速查追加 6 行（新插件目录 / `lib/envfile.mjs` / `lib/plugin-config.mjs` / 数据目录 / docs/10）+「fnOS 迁移插件概览」段（+16/-0） |
| （同上） | `README.md` | 在「CodeBuddy 能力：workflow」与「新环境接入」之间追加「fnOS 插件」一节（+19/-0） |
| （未提交） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-029-docs.md` | 本卡回填 |

## 自测证据

1. **代码—文档一致性核对**（临时脚本 `.tmp/session-2026-12-19/task-029/verify-docs.mjs`，只读；已清理）：`ALL PASS`
   - 路由段定位 `server.mjs:6664-7489`；精确路由 44 条 + 参数化路由 18 条（`port-manager` health-check 1 + proxies 3、`net-tunnel` steps 1、`password-manager` group items 2 + group 2 + item value 1 + item 3、`gp-strategy` :id/toggle/execute 5）= **62 条**；按前缀：`/api/port-manager/` 10、`/api/port-panel/` 1、`/api/music-playlist/` 3、`/api/net-tunnel/` 4、`/api/password-manager/` 17、`/api/password-mcp/` 4、`/api/stock-analysis/` 5、`/api/gp/strategies*` 11、`/api/gp/*` 7（含 `/api/gp/quote`），与 `docs/10-fnos-plugins.md` 逐条对照通过（每条精确路由在文档同表行「方法 + 路径」均命中；参数化路由 10 个模式均列出）。
   - 9 个插件 `version: 1.0.0`、`deps` 与 docs/10 清单表一致（`password-mcp` → `['password-manager']`；`stock-analysis` → `['market-kline', 'market-quote']`；`gp-ledger`/`gp-strategy` → `['market-quote']`）；9 个 `configSchema` 共 **59 键**（4/7/8/13/2/2/6/9/8）均出现在 docs/10；docs/01 新增 9 行均存在。
   - `plugins-ui/manifest.json` 16 项（既有 11 + 新增 5：`port-manager`/`port-panel`/`music-playlist`/`password-manager`/`gp`）；5 个页面 `index.js` 均存在。
   - 输出样例：`PASS | 路由总数 62 | exact=44 param=18 total=62`、`configSchema 键总数 = 59`、`PASS | manifest.json 共 16 项 | 16`、`ALL PASS`。
2. **文档安全自检**（未读取 `.env`）：
   - `grep -nE "PASSWORD_MANAGER_MASTER_PASSWORD=|PASSWORD_MANAGER_MCP_TOKEN=|NET_TUNNEL_[A-Z0-9_<>]+=|XQ_TOKEN=|S805_SSH_PASSWORD=" README.md docs/*.md` → 仅既有 `README.md:3294`、`README.md:3301` 两处说明文字里的 `XQ_TOKEN=`（等号后无值，属既有内容未改）；`docs/` 与新增内容 **0 命中**。
   - `grep -nE "V:\\\\fastapi|[A-Za-z]:\\\\|IP/域名正则" README.md docs/*.md` → **0 命中**（无旧机器绝对路径 / 外网地址）；`grep -ni "alilucky" README.md docs/*.md` → **0 命中**（无具体实例 id/容器名实值）；文档中键名仅以 `PASSWORD_MANAGER_MASTER_PASSWORD`、`NET_TUNNEL_LUCKY_<ID>_TOKEN` 等键名/占位出现。
3. **结构 / diff 范围**：
   - `docs/10-fnos-plugins.md` 章节齐全（§1 概述、§2 插件清单 + 2.1~2.9 路由、§3 配置项 3.1~3.9、§4 `.env` 键名清单、§5 数据与安全边界 5.1~5.3、§6 迁移步骤 8 步、§7 不依赖原 FastAPI、§8 已知限制/不迁项、§9 相关文档）；表格列数校验 `TABLE OK`（修复 2 处单元格内未转义 `|`）。
   - `git diff --numstat -- README.md docs/`（已跟踪 4 文件）：`19/0 README.md`、`16/0 docs/00-architecture.md`、`9/0 docs/01-plugin-api.md`、`6/0 docs/06-ops.md`（**删除行均为 0**）；`docs/10-fnos-plugins.md` 为新增未跟踪文件 576 行。
   - `git status --short` 本卡只涉及上述 5 文件 + 本任务卡；未改 `server.mjs`/`config.json`/`.env`/`data/`/`scripts/`/任务板/其它卡。
4. **离线冒烟（本机环境）**：`node scripts/check.mjs --offline`（Node v22.23.2）→ `193/218 通过（离线模式）`，`exit=1`：
   - **FLOW-001 分组全部通过**：P0 `24/24`、P1 `16/16`、P2 `13/13`、P3 `18/18`（共 71 项，0 失败）；`[语法] 61/61`（9 个新插件与 `server.mjs` 等语法检查含在其中）。
   - 25 项失败均为本机（UNC 共享盘 / Windows）既有环境性失败：`[模块]` 20 项（`lib/*.mjs 可导入` 等因 `\\192.168.100.3\...` UNC 路径 `Invalid module ... is not a valid package name`）、`[基础]` 1 项（缺小智桥接脚本）、`[项目]` 4 项（`/root/Projects` 等 POSIX 绝对路径在 Windows 校验失败）。本卡为纯文档改动，未触碰代码；完整通过需目标机本地盘/Linux（手册 §6 步骤 7 已注明）。
   - 未另行启动 3090 实例；手册中的 `curl /api/plugins`、`/api/health`、`readyz`、`/ui/gp/index.js` 命令供 QA/主控在 G5 按文档走查（未伪造走查记录）。
5. **清理**：`.tmp/session-2026-12-19/task-029/` 已删除；`git status` 中无 `.tmp/` 临时文件。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 1.5 小时（单次子代理会话：读码核对 + 文档撰写 + 自测）

## 发现与建议（卡外问题登记处，不顺手修）

1. **路由总数口径差异（已在文档说明）**：`01-design.md` §3.12 汇总为 61 条（未计 `DECISION-006` 增补的 `GET /api/gp/quote?code=`）；实际 `server.mjs` 为 **62 条**（44 精确 + 18 参数化）。docs/10/README/docs/00 均按 62 条记录，docs/10 §1 注明差异来源；TASK-030 的断言计数应按 62 条（DECISION-006 已注明同步）。
2. **`readyz` 语义提示（供 QA 空环境走查）**：`password-manager.readyz` 返回 200 的条件是「运行时可用且已初始化（`configured`）」——`unlocked` 可为 `false`；若空环境**未**先拷贝 `vault.db` 也未 `auth/setup`，则返回 503 `NOT_READY`（`reason:'NOT_CONFIGURED'`）。手册 §6 步骤 7 已在预期结果里说明：要么按步骤 4 拷入真实 `vault.db`，要么先设 `.env` 主密码并 `POST /api/password-manager/auth/setup` 初始化后再核对 200。
3. **本机 `check:offline` 环境性失败（既有，非本卡引入）**：UNC 共享盘导致 `[模块]` 20 项 `lib/*.mjs 可导入` 失败、`[项目]` 4 项 POSIX 绝对路径校验失败、`[基础]` 1 项缺小智桥接脚本；FLOW-001 分组 71/71 全过。完整门禁需在目标机（本地盘 / Linux、Node ≥ 22.13）由 TASK-030/QA 复跑。
4. **既有 ops 文档与 AGENTS.md 口径差异（不改）**：`docs/06-ops.md` 既有示例使用 `/tmp/workbench.log` 等全局临时路径，与根 `AGENTS.md`「临时文件放 `.tmp/`」不同；本卡未改既有段落，新手册命令不写 `/tmp`（用项目内 `.tmp/` / 运行环境变量）。建议后续如需统一另开卡处理。
5. **docs/09 未提新插件（卡外，不阻塞）**：`docs/09-new-environment.md` 的新环境清单尚未提 fnOS 插件；本卡 touches-files 不含 docs/09，未改；已在 docs/10 §9 与 README 互链，建议后续可补一行指向 docs/10。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-028） |
| 2026-12-19 | doing（实现完成，待主控验收/提交） | prog-t29：新增 `docs/10-fnos-plugins.md`（576 行）；`docs/01-plugin-api.md` 补 9 行、`docs/06-ops.md` 补 4 键名、`docs/00-architecture.md` 补目录与概览、`README.md` 追加「fnOS 插件」节（已跟踪 4 文件 +50/-0）；核对脚本 ALL PASS（62 路由 / 9 插件 59 配置键 / manifest 16 / deps 一致）；安全 grep 仅键名/占位；`check:offline` 193/218（FLOW-001 组 71/71 全过，25 项本机 UNC/Windows 环境性失败）；未自行 commit；AC-52 空环境手工走查待 QA/主控 G5 |
