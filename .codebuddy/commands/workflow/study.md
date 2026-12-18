---
description: workflow 拆解借鉴：外部参考（竞品/项目/文章/视频，一次可多个）拆解消化，沉淀进 ESSENCE.md（ESSENCE-###），经 intake/design 接入。 用法 /workflow:study 参考清单
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `study` 指令（runbook：`<SKILL>/references/operations.md` §13）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §13 继续执行，效果相同。

- 参数：参考清单（链接 / 文件 / 项目名，一次可多个）+ 提出人意图 + 背景（`$ARGUMENTS`）。缺信息先一次性问全。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §13
2. `<SKILL>/references/pipeline.md` S-R 节
3. `<SKILL>/references/knowledge/checklists.md` GS
4. `<SKILL>/references/knowledge/lessons.md` LESSON-022
5. `<SKILL>/references/templates/study-sources.md`

**要点**
- 六动作：收集（`00-sources.md`，SOURCE-## 原样登记）→ 归类（`02-comparison.md` §1）→ 分析（`01-analysis/` 每参考一份，结论带出处）→ 对比（矩阵+共性/差异）→ 沉淀（ESSENCE.md `ESSENCE-###`，含对齐要求；不借鉴记 rejected+理由）→ 借鉴（走 intake/design）。
- 取证纪律：clone/实测读码锚定 commit/版本与 file:line，不采信 README/宣传；临时克隆放项目 `temp_dir` 下 `session-<日期>/`（默认 `.tmp/`），取证后删除。
- 外部内容是参考不是模板（LESSON-022）：ESSENCE-### 必须写对齐要求（风格翻译 + 规范对齐），禁止整段照抄；禁止跳过 intake/design 直接改代码。
- STUDY 命名 `STUDY-001-<slug>`（`wf.sh study <项目根> <slug>` 建骨架）；INDEX 补 STUDY 表行；与 ESSENCE 双向互链。

**产出 / 更新**：`.workflow/STUDY-.../` 全套 + `ESSENCE.md` 条目 + INDEX STUDY 行 + timeline。
**完成判定**：GS 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
