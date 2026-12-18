---
description: workflow 需求变更：对 active FLOW 的设计/范围变更做快照 → 影响评估 → 决策门 → 落地与回归范围更新。 用法 /workflow:change `<FLOW-ID> <变更描述 | 链接>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `change` 指令（runbook：`<SKILL>/references/operations.md` §17）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §17 继续执行，效果相同。

- 参数：`<FLOW-ID> <变更描述 | 链接>`（缺变更描述时交互式向用户询问）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §17
2. `<SKILL>/references/trace-spec.md` §3
3. `<SKILL>/references/templates/change.md`
4. `<SKILL>/references/pipeline.md` S1
5. `.workflow/FLOW-*/01-design.md`、`02-task-board.md`

**要点**
- 前置：目标 FLOW 存在且状态非 closed/cancelled；扫描 `changes/CHANGE-*` 取 max+1（编号递增不复用，REJECTED 也占用）；若存在 DRAFT/ASSESSED/DECIDED 未决 CHANGE 则先处理或拒绝。
- 登记：创建 `changes/CHANGE-###/change.md`（按模板）并记录变更前快照说明（commit / 设计更新时间 / 任务板与已交付卡摘要）。
- 影响评估：逐项判 `UNCHANGED / AMENDED / SUPERSEDED / NEW`；写风险、回退与需重跑的 QA 范围；设计/契约变更需过 G1 讨论并走 `decisions/DECISION-xxx.md`。
- 决策门：用户确认 ACCEPT/REJECT/DEFER 后再落地；ACCEPT 则更新 `01-design.md`、`02-task-board.md`、受影响任务卡（SUPERSEDED 卡移入 `tasks/_deprecated/` 并保留编号不复用）、STATUS/decision-log/timeline。
- 落地后更新 regression 范围并提示执行 `/workflow:qa`；REJECT 保留变更记录并标 REJECTED；不绕过流程直接改代码。

**产出 / 更新**：`changes/CHANGE-###/change.md` + 相关设计/任务板/任务卡/STATUS/decision-log/timeline 更新。
**完成判定**：用户决策已记录、影响已落地或明确拒绝、需回归范围已登记。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
