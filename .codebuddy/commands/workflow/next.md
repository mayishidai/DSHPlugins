---
description: workflow 下一步引导：只读扫描活跃 FLOW / quick / BUG / CHANGE / QA 状态，输出唯一推荐下一步与阻塞项。 用法 /workflow:next [FLOW-ID | ID | 关键词]
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `next` 指令（runbook：`<SKILL>/references/operations.md` §16）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §16 继续执行，效果相同。

- 参数：[FLOW-ID | ID | 关键词]；无参数时扫描当前项目 active 目标。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §16
2. `<SKILL>/references/trace-spec.md` §1/§7
3. `.workflow/INDEX.md` 与各 `STATUS.md`

**要点**
- **只读**：不修改 `.workflow/`、`.codebuddy/`、代码、配置、任务卡或外部系统；不启动实现/修复。
- 定位：显式参数 > 当前会话绑定 FLOW/quick/BUG > active 唯一未完成目标 > 列候选要求用户指定（不猜）。
- 状态优先级：悬挂 CHANGE（DRAFT/ASSESSED/DECIDED，需 `/workflow:change`）→ 未关闭 BUG（按状态推荐 `/workflow:bug ... fix|close|handoff`）→ QA 失败/待回归 → 未完成卡（按依赖给出可执行卡）→ 缺设计/拆单 → 缺交付台账 → 缺复盘/归档；quick 进行中/待验证/阻塞 → `/workflow:quick --resume`，需升级 → `/workflow:intake`。
- 输出固定格式：目标、当前状态一句话、唯一推荐动作、可直接复制执行的 `/workflow:*` 命令、依据（文件/行或状态摘要）、阻塞项。
- 发现 STATUS 与任务板/QA 报告冲突时以可验证报告为准并标记不一致；绝不输出多个并列“推荐”。

**产出 / 更新**：只读分析结果（不落盘；必要时可追加一个「建议块」到回答）。
**完成判定**：给出唯一推荐动作 + 命令 + 依据 + 阻塞项，且未修改任何文件。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
