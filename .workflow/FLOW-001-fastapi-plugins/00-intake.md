---
id: FLOW-001-fastapi-plugins
status: closed           # intake/design/breakdown/dev/integration/qa/ship/retro/closed/paused/cancelled
type: feature           # feature / bugfix / optimization / refactor
scale: L                # 2026-12-19 用户裁决：由 M 升级为 L（全量分阶段推进，gp 最后）；见 timeline/decision-log
owner: 项目负责人（用户）
created: 2026-12-18
updated: 2026-12-19
---

# 受理记录：分析 fnOS `/vol2/1000/Docker/fastapi` 全部功能模块并以原生插件形式接入工作台

## 原始需求（原话保留，不改写）

> /fnos-cli 请分析 /vol2/1000/Docker/fastapi 目录下的所有功能模块，按照当前项目的规范与架构要求，将其以插件形式接入到当前项目中。请明确说明每个待接入功能的能力范围、接口边界、依赖关系及插件注册方式，确保与现有项目结构保持一致。

## 背景与动机

- 提出人：项目负责人（用户，通过 `/workflow:intake` 提出）；提出时间：2026-12-18。
- 动机：fnOS 设备 `/vol2/1000/Docker/fastapi` 目录下已有一组 FastAPI 功能模块；工作台（Node.js ESM 个人工作台，`server.mjs` + `lib/*.mjs` + `plugins/` + `plugins-ui/`）已有插件体系与规范（`docs/00-architecture.md`、`docs/01-plugin-api.md`、`docs/07-plugin-taxonomy.md`）。`config.json` 的 `fnos` 分类目前仍是 `todo` 占位（「飞牛插件」「容器与端口」待接入）。希望先梳理该目录下的全部模块，再按工作台既有规范迁移为原生插件并接入。
- 不做的后果：fnOS 上的 FastAPI 能力与工作台割裂，无法通过工作台插件页/桌面/统一配置与调度使用，也缺少模块清单与接口边界文档。

## 澄清问答（一次性问全）

| # | 问题 | 答复 | 答复人/日期 |
|---|---|---|---|
| 1 | 本期 FLOW 的交付边界？ | 全量分析并接入：全量盘点后把所有模块以插件形式接入，必要时分批实现 | 用户 / 2026-12-18 |
| 2 | 插件接入现有 FastAPI 功能的方式偏好？ | 迁移为原生插件：用 Node.js 在工作台 `plugins/` 内重写，不依赖原 FastAPI 服务 | 用户 / 2026-12-18 |
| 3 | 读取 `/vol2/1000/Docker/fastapi` 的 fnOS 访问是否已就绪？ | 已授权可访问：fnos-cli 已有可用 profile/凭据，可直接读取该目录 | 用户 / 2026-12-18 |
| 4 | 期望完成节点？ | 本周内 | 用户 / 2026-12-18 |

## 初步目标与验收标准（粗粒度，S1 细化为 AC-n）

- 目标：梳理 `/vol2/1000/Docker/fastapi` 目录下全部功能模块，按工作台插件规范迁移为 Node.js 原生后端/页面插件并接入现有项目结构。
- 初步验收：
  1. 产出模块清单：每个待接入功能的能力范围、接口边界、依赖关系（外部 API / 凭据 / 数据存储 / 定时任务等）与插件注册方式（`plugins/<name>/index.mjs`，需要页面时补充 `plugins-ui/`），与 `docs/01-plugin-api.md`、`docs/07-plugin-taxonomy.md` 对齐。
  2. 每个功能模块均有对应原生插件落点，遵循插件对象约定（`name`/`version`/`deps`/`setup(ctx)`/`teardown`）、依赖拓扑与装载规则；周期任务注册到 `ctx.scheduler`，配置/数据读写遵循项目既有约定（不绕过 `updateConfig` / `lib/store.mjs`）。
  3. 工作台既有功能不回归：`npm run check:offline` 通过；`node server.mjs` 正常启动、插件装载无失败（`GET /api/plugins` 可见且无 `pluginHost.failed`）。
  4. 迁移完成后，对应功能不再依赖原 FastAPI 服务运行。

## 关联借鉴库

- ESSENCE 检索结论：待 study 拆解（`.workflow/ESSENCE.md` 当前无条目；参考：fnOS `/vol2/1000/Docker/fastapi` 目录下全部功能模块）。
- 需求附带的外部参考：fnOS 设备 `/vol2/1000/Docker/fastapi` 目录（通过 fnos-cli 只读访问；提出人意图原话见「原始需求」；外部参考，待 study 登记 SOURCE 与 ESSENCE 后进入设计）。

## 关联工作流

- 查重结论：无重复。`.workflow/INDEX.md` 当前无 FLOW / STUDY 记录；无同语义或上下游 FLOW 需互链。

## 未决问题

| # | 问题 | 负责人 | 节点 |
|---|---|---|---|
| 1 | 目录下实际模块数量、技术栈（依赖/数据存储/运行方式）需经 fnos-cli 读取后确认 | 主控 / 调研 | study 阶段 |
| 2 | 迁移后原 FastAPI 服务/容器是否下线、数据迁移与回退方式需明确 | 项目负责人 / 主控 | design（G1 前） |
| 3 | 各模块映射为工作台插件时，缺失能力（如事件总线、页面插件归属）如何补齐或降级 | 主控 | design（G1 前） |
