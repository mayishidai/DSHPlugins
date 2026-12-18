---
description: workflow 策划设计：intake → 01-design.md（功能/玩法、边界、UI 需求点表、AC 验收编号、决策），过 G1。 用法 /workflow:design `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `design` 指令（runbook：`<SKILL>/references/operations.md` §3）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §3 继续执行，效果相同。

- 参数：`<FLOW-ID>`（`$ARGUMENTS`）。缺 FLOW-ID 时先查 `.workflow/INDEX.md` 与用户确认，禁止猜。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §3
2. `<SKILL>/references/pipeline.md` S1
3. `<SKILL>/references/knowledge/checklists.md` G1
4. `<SKILL>/references/roles.md` 策划章程
5. `<SKILL>/references/templates/design-doc.md`

**要点**
- 现状与约束必须来自实际调研（读码/读文档），不得凭记忆推断；调研结论写入“现状与约束”。
- 查 `.workflow/ESSENCE.md` 借鉴库：引用 `ESSENCE-###` 并在“借鉴与对齐”节完成风格翻译与规范对齐两步校准（LESSON-022）；无则写“无”。
- 设计内容：核心流程/状态、功能与界面、数值三件套（默认值/区间/极端行为）、边界与异常、依赖影响、性能预算、风险、**非目标**。
- UI 需求点表单独成节（美术/界面唯一输入接口）；验收标准编号 `AC-n` 且可独立验证；重要取舍写 `decisions/DECISION-xxx.md`。
- G1 默认需人工确认：不得代替用户打勾，除非 CONFIG 显式配置自动通过；同步更新 `STATUS.md` / `decision-log.md` / `timeline.md`。

**产出 / 更新**：`01-design.md` + `decisions/DECISION-xxx.md` + STATUS/decision-log/timeline 更新。
**完成判定**：G1 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
