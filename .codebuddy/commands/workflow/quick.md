---
description: workflow 快速通道：局部小改动直接实现与验证，以 fast.md 轻量留痕，不建完整 FLOW；超界升级标准流程。 用法 /workflow:quick `<明确修改方向>` `[--plan-only]` | `--resume <quick目录名>`。
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `quick` 指令（runbook：`<SKILL>/references/operations.md` §15）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §15 继续执行，效果相同。

- 参数：`<明确修改方向>` `[--plan-only]` | `--resume <quick目录名>`。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §15
2. `<SKILL>/config.yaml` `quick` 阈值与 `.workflow/CONFIG.md`
3. 项目 `AGENTS.md` 与相关代码约定

**要点**
- 准入（全部满足才可走 quick）：方向明确；影响局部（默认 ≤2 个已有文件、改动 ≤40 行，具体读 config/CONFIG）；不改公共接口/数据结构/协议/跨系统契约/依赖/安全权限；不新增系统或大范围重构。
- `--resume <目录>` 只接管已有 `fast.md`；`--plan-only` 只报落点、预期与是否准入门槛，不写文件。
- 查重与落点：`bash <SKILL>/scripts/wf.sh quick <项目根> <slug>` 建 `.workflow/quick/QUICK-001-<slug>/fast.md`；先查 `.workflow/quick/` 与相关 FLOW 避免重复。
- 实现只改必要文件；完成后按 `.workflow/CONFIG.md` 的 `test_command`/相关检查验证，证据写入 fast.md；不要求 INDEX 登记（quick 非 FLOW）。
- 范围扩大立即停止扩改，状态改「需升级」，交 `/workflow:intake <原目标>` 保留 fast.md 作为背景；`--plan-only`/无权限不得越权改文件。
- 提交按项目 `commit_policy`；不要把 `fast.md` 之外的临时产物留在仓库根。

**产出 / 更新**：业务改动 + `.workflow/quick/QUICK-001-<slug>/fast.md`（状态/修改文件/验证证据/升级去向）。
**完成判定**：fast.md 完整、验证证据齐、状态明确；超界项已升级。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
