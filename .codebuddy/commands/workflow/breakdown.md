---
description: workflow 任务拆单：设计文档 → 任务卡 tasks/TASK-### + 任务板 DAG（含增量补卡），过 G2。 用法 /workflow:breakdown `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `breakdown` 指令（runbook：`<SKILL>/references/operations.md` §4）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §4 继续执行，效果相同。

- 参数：`<FLOW-ID>`（增量拆单需同时给出新增原因）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §4
2. `<SKILL>/references/pipeline.md` S2A
3. `<SKILL>/references/knowledge/checklists.md` G2
4. `<SKILL>/references/trace-spec.md` §3
5. `<SKILL>/references/templates/task-board.md`、`templates/task.md`

**要点**
- 每卡：验收标准 + `touches-files` + 估时（乐观/现实）+ 依赖；粒度 0.5–2 人日，表现与逻辑分卡，公共底座先行。
- 编号取任务板当前最大 `TASK-###` + 1，**不复用已取消/已废弃卡的编号**。
- 两卡 `touches-files` 冲突 → 合并改成依赖串行，**不允许并行赌运气**；共享文件需划可写区段与 owner。
- 增量拆单：timeline 记录“为什么现在才发现这张卡”；设计缺口 → 停止拆单，走 `/workflow:change` 或设计变更。
- 拆单时同步标记交付台账预计项（接口/数据结构/配置/mock/占位）并更新任务板与 STATUS。

**产出 / 更新**：`tasks/TASK-###-slug.md`、`02-task-board.md`、STATUS/timeline 更新。
**完成判定**：G2 清单全过（增量拆单按最小核对）。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
