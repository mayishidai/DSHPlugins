---
description: workflow 受理：把新需求/灵感立项为 FLOW，产出 00-intake.md + INDEX 行 + timeline 首条，过 G0。 用法 /workflow:intake 需求原话 + 提出人 + 背景
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `intake` 指令（runbook：`<SKILL>/references/operations.md` §2）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §2 继续执行，效果相同。

- 参数：需求原话 + 提出人 + 背景（`$ARGUMENTS`）。缺参数先一次性问全，不要挤牙膏式反复问。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §2
2. `<SKILL>/references/pipeline.md` S0
3. `<SKILL>/references/knowledge/checklists.md` G0
4. `<SKILL>/references/templates/intake.md`

**要点**
- 需求原话**原样保留**在 00-intake.md，不得改写；背景与一次性澄清记录齐全。
- FLOW 命名 `FLOW-001-<slug>`；用 `wf.sh new <项目根> <slug>` 或手工建骨架，INDEX 增行、timeline 写首条。
- 查重：读 INDEX 与 `.workflow/ESSENCE.md`；重复需求不新建，在双方 intake 互链；外部参考待 study 的登记“待 study 拆解”。
- 明显属于局部小改动时，提示可先评估 `/workflow:quick`（只有满足准入才走快速通道）。
- 范围/验收标准过大的需求先走 `/workflow:assess` 预检。

**产出 / 更新**：`.workflow/FLOW-001-<slug>/` 骨架（`00-intake.md`、`STATUS.md`、`decision-log.md`、`timeline.md`）、INDEX 行。
**完成判定**：G0 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
