---
description: workflow 预检评估：在 intake/设计前只读评估需求可行性、影响面、风险、缺口与粗估工作量（可选）。 用法 /workflow:assess 需求描述 / 链接 / 本地 md 文件路径
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `assess` 指令（runbook：`<SKILL>/references/operations.md` §18）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §18 继续执行，效果相同。

- 参数：需求描述 / 链接 / 本地 md 文件路径（可多个）`[封版 YYYY-MM-DD]`；支持输出路径与关注域。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §18
2. `<SKILL>/references/pipeline.md` S0/S1
3. `<SKILL>/references/trace-spec.md` §1
4. `.workflow/CONFIG.md`（项目类型/代码目录/规范）

**要点**
- 只读评估：不改代码、不建 FLOW、不写任务卡；需要落盘时写 `.workflow/assessments/ASSESS-001-<slug>.md`。
- 输入形态判定（链接 / 文件 / 文字）命中即停；长需求建议先存 md 再传路径。
- 报告包含：需求理解与范围边界、现状与可行性、影响面与缺口（含依赖/数据/权限）、风险与替代方案、粗估工作量与置信度、建议路径（`/workflow:intake` 或先 `/workflow:study`）。
- 每条结论标注来源或“待核实”；查不到写 `<待确认>`，不编造；不把评估当成排期承诺。

**产出 / 更新**：可选评估报告 `.workflow/assessments/ASSESS-*.md` + 摘要 + 下一步建议。
**完成判定**：报告落盘（或输出）完整、来源可追溯、未决项有负责人/去向。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
