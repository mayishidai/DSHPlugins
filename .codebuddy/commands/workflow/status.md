---
description: workflow 状态查询：汇报各 FLOW 进度，或按 FLOW/TASK/BUG/QA/DECISION/LESSON/CHANGE 任意 ID 检索痕迹（带证据）。 用法 /workflow:status [ID 或关键词]
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `status` 指令（runbook：`<SKILL>/references/operations.md` §12）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §12 继续执行，效果相同。

- 参数：[ID 或关键词]（`$ARGUMENTS`）；空参数=全局概览。只读，不修改任何文件。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §12
2. `<SKILL>/references/trace-spec.md`（检索配方）
3. `.workflow/INDEX.md` 与相关 `STATUS.md`

**要点**
- 全局：读 `.workflow/INDEX.md` 汇报各 FLOW 状态，可补各 FLOW 任务板 done/total 比与 active quick 数量。
- 单 FLOW：先读 `STATUS.md`（≤30 行），再按需展开状态、各阶段产出链接、最近 5 条 timeline、未决项（blocked 卡 / open BUG / 未决问题 / 悬挂 CHANGE）。
- 按 ID 检索：`bash <SKILL>/scripts/wf.sh find <项目根> <ID>`（Windows 需 Git Bash）；不可用时改用 `grep -rn "<ID>" .workflow/ <代码目录> <美术目录>` + `git log --oneline --grep="<ID>" --all`。
- 回答必须引用文件路径 + 行号级证据，不许凭记忆复述；需要唯一推荐下一步时提示 `/workflow:next`。

**产出 / 更新**：查询结果与证据回答（不修改文件）。
**完成判定**：回答有出处且范围明确。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
