---
description: workflow 初始化：在项目根创建 .workflow/ 痕迹目录骨架（CONFIG / INDEX / LESSONS / ESSENCE + 模板），并按项目提交策略提交。 用法 /workflow:init `[项目根]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `init` 指令（runbook：`<SKILL>/references/operations.md` §1）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §1 继续执行，效果相同。

- 参数：`[项目根]`（缺省时先问用户；当前项目已有 `.workflow/` 则提示无需重复初始化）
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §1
2. `<SKILL>/references/trace-spec.md`（目录规范 / ID 体系 / 文件格式）
3. `<SKILL>/references/templates/`（20 份模板，需复制到项目 `.workflow/.templates/`）

**要点**
- 目标可以是 git 或非 git 项目：非 git 项目仍生成骨架，但跳过提交要求并在输出中提示。
- 产出 `.workflow/{CONFIG.md,INDEX.md,LESSONS.md,ESSENCE.md}` + `.templates/`（项目自包含）。
- 执行 `bash <SKILL>/scripts/wf.sh init <项目根> [skill目录]` 生成骨架（`gf.sh` 为兼容转发入口；Windows 需 Git Bash）；脚本不可用时按 `trace-spec.md` 手工创建。
- 提交按 `.workflow/CONFIG.md` 的 `commit_policy`：`card-prefixed` 时提交 `[workflow] init`；`auto`/非 git 跳过并记录原因。

**产出 / 更新**：`.workflow/{CONFIG.md,INDEX.md,LESSONS.md,ESSENCE.md}`、`.templates/`，以及按策略的初始化提交。
**完成判定**：CONFIG.md 无空项；模板齐全（20 份）；`.gitignore` 已放行 `.workflow/`；提交或跳过原因已记录。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
