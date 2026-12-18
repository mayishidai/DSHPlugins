---
description: workflow QA：按 AC 编号推导用例 → 冒烟/全量/回归 → 05-qa/QA-xxx.md 报告，过 G5。 用法 /workflow:qa `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `qa` 指令（runbook：`<SKILL>/references/operations.md` §8）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §8 继续执行，效果相同。

- 参数：`<FLOW-ID>`（`$ARGUMENTS`）。缺参数先查 `.workflow/INDEX.md` 并与用户确认。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §8
2. `<SKILL>/references/pipeline.md` S5
3. `<SKILL>/references/knowledge/checklists.md` G5
4. `<SKILL>/references/roles.md` QA 章程
5. `<SKILL>/references/templates/qa-report.md`

**要点**
- **用例只能从设计文档（AC 编号 + 边界清单）推导，禁止从实现反推**；每条用例标来源 AC 编号与证据。
- 覆盖正常/空态/错误/边界/并发/恢复/权限等；自动验收可调用 `/workflow:autotest` 执行项目配置的验证命令并留证。
- 判读以本次实际运行原始输出与退出码为准，不信缓存/上次报告/对话摘要；环境瞬态失败先复现归因。
- 多轮 QA 每轮一份 `QA-xxx` 编号递增；回归范围 = 失败项 + 其影响面；BUG 走 `/workflow:bug`，设计变更走 `/workflow:change` 或 DECISION-xxx。
- **QA 期设计冻结**：不顺手接受设计变更；G5 默认需人工确认，不得代替用户打勾（除非 CONFIG 显式自动）。

**产出 / 更新**：`05-qa/QA-xxx.md`、BUG 卡、delivery-ledger 更新、STATUS/timeline。
**完成判定**：G5 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
