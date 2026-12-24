---
id: STUDY-001-fnos-fastapi
status: distilled            # open（收集中/拆解中） / distilled（已提炼入库） / archived（归档）
owner: 项目负责人（用户）
created: 2026-12-18
updated: 2026-12-18
---

# 参考收集：fnOS `/vol2/1000/Docker/fastapi` 全部功能模块拆解

## 本轮目标

为 `FLOW-001-fastapi-plugins` 提供外部参考取证：fnOS 设备上的 FastAPI 工作台是一套已运行的既有实现，本 STUDY 要把其中全部功能模块、接口边界、依赖关系与工程做法拆清，提炼可迁移的 `ESSENCE-###` 条目，供 `design` 阶段做 Node.js 原生插件接入设计。遵守外部参考纪律：登记先行、取证留痕（路径/文件行级证据），禁止照搬。

## 参考清单（一次登记全部；SOURCE-## 两位递增，永不复用）

| SOURCE-## | 名称/出处 | 形式（项目/文章/视频/仓库/转录…） | 链接或路径 | 提出人 | 提出人意图（原话保留） | 状态 |
|---|---|---|---|---|---|---|
| SOURCE-01 | fnOS fastapi 工作台（`/vol2/1000/Docker/fastapi`） | 项目 / 源码目录（Python FastAPI 单体应用 + 旁路 MCP/timer/gp） | 原始路径 `/vol2/1000/Docker/fastapi`（fnOS）；本次取证使用用户本地映射 `V:\fastapi`（2026-12-18 用户告知「V:\fastapi 我映射到本地了」）；容器入口 `app/main.py` | 项目负责人（用户） | "/fnos-cli 请分析 /vol2/1000/Docker/fastapi 目录下的所有功能模块，按照当前项目的规范与架构要求，将其以插件形式接入到当前项目中。请明确说明每个待接入功能的能力范围、接口边界、依赖关系及插件注册方式，确保与现有项目结构保持一致。" | available |

> 意图原话不改写；出处必须可复查（链接 / 文件路径 / 转录原文位置）。
> 取证方式：只读 `V:\fastapi` 源码与配置；未读取、未摘录 `.env` 与配置中的 API Key/Token 实际值。

## 缺信息澄清（一次性问全）

| # | 问题 | 答复 | 答复人/日期 |
|---|---|---|---|
| 1 | 本地访问方式？ | fnOS 路径已映射到本地 `V:\fastapi`（原路径 `/vol2/1000/Docker/fastapi`） | 用户 / 2026-12-18 |
| 2 | 接入范围、接入形态、fnOS 授权、期望节点？ | 全量分析并接入；迁移为 Node 原生插件（不依赖原 FastAPI 服务）；已授权可访问；期望本周内（详见 `FLOW-001-fastapi-plugins/00-intake.md`） | 用户 / 2026-12-18 |
