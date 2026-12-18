---
description: workflow 归档：把已关闭 FLOW 连同完整痕迹移入 .workflow/archive/<年>/，保留 INDEX 记录与检索能力。 用法 /workflow:archive `<FLOW-ID>` `[年份]` `[--dry-run]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `archive` 指令（runbook：`<SKILL>/references/operations.md` §21）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §21 继续执行，效果相同。

- 参数：`<FLOW-ID>` `[年份]` `[--dry-run]`；仅处理已关闭（closed/done/cancelled）的 FLOW。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §21
2. `<SKILL>/references/trace-spec.md` §1
3. `<SKILL>/references/knowledge/checklists.md` G7
4. `.workflow/CONFIG.md` 的 `commit_policy`

**要点**
- 门禁：FLOW 状态必须 done/closed/cancelled；`06-retrospective.md` 与 `timeline.md` 存在；无 open/VERIFYING 状态 BUG、无违反归档规则的悬挂 CHANGE；不满足则拒绝并给出先做项。
- 归档路径 `.workflow/archive/<YYYY>/<FLOW-ID>/`（年份缺省当前年）；保留整个目录与 `changes/`、`delivery/`、`decisions/`、`tasks/` 等完整历史，禁止删除。
- 文件移动优先 `git mv`（受 git 跟踪时）；`--dry-run` 只列计划不改动；移动后校验目标目录与关键文件存在。
- 更新 `.workflow/INDEX.md`：保留该 FLOW 行并标注 `(archived <YYYY>)`；如总账 `digest_path` 存在则同步更新指针；不改写历史内容。
- 归档后提示 `/workflow:digest 更新` 与 `wf.sh audit` 复核。

**产出 / 更新**：`.workflow/archive/<YYYY>/<FLOW-ID>/`、INDEX 行归档标注、可选总账更新。
**完成判定**：目录完整移入 archive、INDEX 记录保留并标注、无悬挂引用。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
