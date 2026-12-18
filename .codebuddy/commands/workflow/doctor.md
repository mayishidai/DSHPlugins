---
description: workflow 自检：检查 .workflow 骨架、模板、命令/路由、配置、脚本权限与同步状态，给出可修复清单。 用法 /workflow:doctor `[--fix]` `[--project <项目根>]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `doctor` 指令（runbook：`<SKILL>/references/operations.md` §22）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §22 继续执行，效果相同。

- 参数：`[--fix]` `[--project <项目根>]`（默认当前项目根；`--fix` 只做安全修复）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §22
2. `<SKILL>/references/trace-spec.md` §1/§2
3. `<SKILL>/config.yaml`、`<SKILL>/scripts/check-workflow.mjs`

**要点**
- 默认只读：运行 `node <SKILL>/scripts/check-workflow.mjs --project <项目根>` 与 `bash <SKILL>/scripts/wf.sh doctor <项目根>`，汇总 PASS / FAIL / warn。
- 检查项：`.workflow` 基础文件；20 份模板与 `<SKILL>/references/templates/` 对齐；`CONFIG.md` 必填字段（workflow_version/test_command/commit_policy/temp_dir）；`commit_policy` 合法值；命令/路由表一致；旧名称/断链/废弃措辞；`wf.sh`/`gf.sh` 可执行；跨项目同步状态（若配置）。
- `--fix` 仅允许安全修复：补齐缺失的 `.workflow/.templates/` 模板、chmod +x 脚本、在 `.workflow` 缺失时按 init 生成基础骨架（绝不覆盖已有文件、不删除、不自动提交、不改业务代码）。
- 对 FAIL 项给出具体修复命令或步骤；全部可自动修复后复跑验证；对无法修复项列出人工动作。

**产出 / 更新**：自检报告（默认不落盘；`--fix` 时仅安全补齐文件）。
**完成判定**：检查项均有结论，失败项有修复指引，`--fix` 后复检通过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
