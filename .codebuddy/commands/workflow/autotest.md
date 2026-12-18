---
description: workflow 自动验收：执行项目配置的验证命令或场景清单，记录退出码与原始证据，并回填 QA / BUG / 验收项。 用法 /workflow:autotest `<FLOW-ID | BUG-###>` `[--only <检查名>]` `[--update-report]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `autotest` 指令（runbook：`<SKILL>/references/operations.md` §20）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §20 继续执行，效果相同。

- 参数：`<FLOW-ID | BUG-###>` `[--only <检查名>]` `[--update-report]`（默认运行 `.workflow/CONFIG.md` 中的 `autotest_command`，缺省回退 `test_command`）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §20
2. `.workflow/CONFIG.md`（`test_command` / `autotest_command` / `temp_dir` / `commit_policy`）
3. `<SKILL>/references/templates/qa-report.md`、`templates/bug.md`

**要点**
- 先读 `.workflow/CONFIG.md` 的 `test_command` / `autotest_command` 与项目 `AGENTS.md`；无命令时标 `blocked` 并说明，不编造结果。
- 在项目约定环境/目录执行；需要外部副作用（联网、发消息、改远端）时必须已有授权或使用 dry-run/mock。
- 保存原始输出、退出码、耗时与证据路径（项目 `temp_dir` 下 `session-<日期>/` 或任务卡指定位置）；只读/写场景文件，不改业务代码。
- 判定：退出码 0=通过；非 0=失败并定位首个失败；前置条件不满足=blocked；超时/异步任务须轮询到终态，不能重跑丢进度。
- 若传 `--update-report` 或任务要求，将结果回填 QA-xxx / BUG 卡验证节，并更新 STATUS/timeline。

**产出 / 更新**：验证证据（输出/日志/退出码路径）、QA/BUG 回填、STATUS/timeline。
**完成判定**：命令、环境、退出码与证据齐全；失败项已定位；未验证/阻塞项明确。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
