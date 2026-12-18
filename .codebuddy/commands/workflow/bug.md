---
description: workflow BUG 全生命周期：建档 → 调查 → 根因确认 → 修复 → 验证 → 关闭 / 移交（显式状态机与门禁）。 用法 /workflow:bug `<FLOW-ID> <BUG 描述 | BUG-###>` `[fix|close|handoff]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `bug` 指令（runbook：`<SKILL>/references/operations.md` §9）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §9 继续执行，效果相同。

- 参数：`<FLOW-ID> <BUG 描述 | BUG-###>` `[fix|close|handoff]`（默认 fix；关闭只允许 VERIFYING/FIXED，移交对应 HANDED_OFF）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §9
2. `<SKILL>/references/pipeline.md` S5
3. `<SKILL>/references/templates/bug.md`
4. `<SKILL>/references/knowledge/checklists.md` G5

**要点**
- 状态机：`INVESTIGATING → ROOT_CAUSE_CONFIRMED → FIXING → VERIFYING → FIXED → closed`；移交分支 `HANDED_OFF`，`HANDED_OFF` 不可直接 close。
- 登记：`05-qa/BUG-###-slug.md`，编号取本 FLOW 当前最大 +1；必填可照做复现步骤、期望 vs 实际、环境、严重级 P0–P3；状态 `open/INVESTIGATING`。
- 调查：写直接原因 / 根因 / 影响面与根因分类（代码/设计/流程）；**根因必须经用户确认**后才进入 FIXING；定位后更新 STATUS/decision-log。
- 修复：走一张修复卡，提交按项目 `commit_policy` 并带 `[BUG-###]`（card-prefixed 模式：`[FLOW-001-<slug>][TASK-###][BUG-###]`）；设计类 BUG 先走 `/workflow:change` 或 DECISION-xxx；清理 `[DEBUG]` 临时内容。
- 验证：按原复现步骤先证明场景能复现（修复前失败），再验证修复通过 + 影响面回归；证据记入 BUG 卡 → `VERIFYING/FIXED`。
- 关闭门禁（close）：仅 `VERIFYING`/`FIXED`、验证证据齐、BUG 卡六段完整、无未清理调试代码；关闭时写明总结/根因/影响面。
- 移交（handoff）：写交接清单（根因或已排除假设、锚点、复现、证据批次、接手人）+ 登记用例路径，不编码；外部工单/通知等副作用仅在配置适配器并获用户确认后执行。
- 根因=流程的 BUG 必须产出 lesson 条目或检查项修订（强制回流）。

**产出 / 更新**：BUG 卡、修复卡、timeline/STATUS、决策记录、必要的 lesson 条目。
**完成判定**：BUG 卡六段完整、状态门禁满足、验证有证据、回流判定有结论。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
