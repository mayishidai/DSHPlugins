---
description: workflow 实现：按任务卡 TASK-### 实现（单卡或按 DAG 多卡并行），逐卡过 G3，按项目提交策略提交。 用法 /workflow:implement `<FLOW-ID>` + 一张或多张卡号
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `implement` 指令（runbook：`<SKILL>/references/operations.md` §6）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §6 继续执行，效果相同。

- 参数：`<FLOW-ID>` + 一张或多张卡号（`$ARGUMENTS`）。未给卡号时读 `02-task-board.md` 列出 `ready` 卡让用户选。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §6
2. `<SKILL>/references/pipeline.md` S3
3. `<SKILL>/references/knowledge/checklists.md` G3
4. `<SKILL>/references/roles.md` 程序章程
5. `<SKILL>/references/multi-agent.md` §4

**要点**
- **先有卡，后有码**：无任务卡不得改代码/资源/配置；卡必须 `ready` 且未被他人持有，`doing` 卡禁止抢。
- 单卡流程：读卡读码 → 自测前进入 `doing` → 实现（只改 touches-files）→ 按验收标准自测并留证 → 更新 `delivery/delivery-ledger.json` → 提交 → 回填任务卡 → `review/done` + timeline/STATUS。
- 提交按 `.workflow/CONFIG.md` 的 `commit_policy`：`card-prefixed` 用 `[FLOW-001-<slug>][TASK-###] 摘要` 并在卡内记 commit；`auto` 跟随项目自动提交并记录自动提交 sha（若可得）。
- 多卡并行前做主控 touches-files 互斥检查；改共享文件前重读最新内容，只改授权区段，提交前 `git diff` 自检。
- 范围纪律：卡外问题登记报主控、不顺手修；阻塞（人 30min / AI 连续 2 次失败）→ `blocked` 并记录已试方案。

**产出 / 更新**：代码/资源提交、任务卡回填、delivery-ledger、STATUS/timeline 更新。
**完成判定**：G3 清单逐条满足（证据、范围、提交/记录、回填齐）。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
