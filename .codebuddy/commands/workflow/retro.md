---
description: workflow 复盘沉淀：数据表 / 三问 / 经验入库 → 06-retrospective.md，过 G7 并关闭 FLOW。 用法 /workflow:retro `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `retro` 指令（runbook：`<SKILL>/references/operations.md` §10）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §10 继续执行，效果相同。

- 参数：`<FLOW-ID>`（`$ARGUMENTS`）。缺参数先查 `.workflow/INDEX.md` 并与用户确认。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §10
2. `<SKILL>/references/knowledge/checklists.md` G7
3. `<SKILL>/references/templates/retrospective.md`
4. `<SKILL>/references/knowledge/lessons.md`
5. `<SKILL>/CHANGELOG.md`

**要点**
- 前置：G5 已过（或 FLOW 取消）；逐节填数据表（每卡估时 vs 实际、偏差 >50% 归因）、BUG 统计、并行度、门禁回顾。
- 三问（保持 / 避免 / 流程改进）：改进项必须有负责人与去向（新卡 / backlog / 规范修订）。
- 经验分流：去掉项目名仍成立 → skill `references/knowledge/lessons.md`（分配 LESSON-xxx）；否则项目 `.workflow/LESSONS.md`；同义条目只追加“补充案例”。
- 检查 delivery-ledger / 交付文档与占位/mock 是否处理；更新 INDEX 状态/最近更新、同步总账（`digest_path`），并按需执行 `/workflow:archive`。
- 涉及 skill 修改（lessons/checklists/模板/规范）必须登记 `<SKILL>/CHANGELOG.md`；核对平台记忆相关条目并搬运入库。

**产出 / 更新**：`06-retrospective.md`、lessons 入库、INDEX/总账/STATUS/timeline 更新、FLOW 状态 `closed`。
**完成判定**：G7 清单全过（含 ≥1 条经验入库或书面说明）。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
