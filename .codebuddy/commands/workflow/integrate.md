---
description: workflow 接入调优：把美术/界面表现接入逻辑 + 调优全程留痕 → 04-integration-log.md，过 G4。 用法 /workflow:integrate `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `integrate` 指令（runbook：`<SKILL>/references/operations.md` §7）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §7 继续执行，效果相同。

- 参数：`<FLOW-ID>`（`$ARGUMENTS`）。缺参数先查 `.workflow/INDEX.md` 并与用户确认。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §7
2. `<SKILL>/references/pipeline.md` S4
3. `<SKILL>/references/knowledge/checklists.md` G4
4. `<SKILL>/references/templates/integration-log.md`

**要点**
- 前置：相关任务 done + G2' 已过；由单一执行者串行收口，不要多路并行接入同一批资源。
- 五步：接入清单（逐项对照 03-art-design）→ 逐项接入 → 调优会（每条记录前值/后值/理由/效果）→ 性能/体验实测验收 → 占位资源登记。
- 接入本身也是开发行为：改动挂对应任务卡（或补接入卡），提交/回填遵守 `commit_policy`。
- 素材缺失/不符登记占位并回流问题清单，不阻塞后续项；性能超预算记录数据与瓶颈，必要时走 DECISION-xxx 决策（降规格或接受偏差）。

**产出 / 更新**：`04-integration-log.md`、相关任务卡、delivery-ledger、timeline/STATUS、代码提交。
**完成判定**：G4 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
