---
description: workflow 经验沉淀：不必等复盘，当场把坑记成一条 LESSON-xxx（skill 级）或项目级 LESSONS 条目。 用法 /workflow:lesson 经验描述 + 来源
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `lesson` 指令（runbook：`<SKILL>/references/operations.md` §11）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §11 继续执行，效果相同。

- 参数：经验描述 + 来源（FLOW-ID / BUG-ID / 评审讨论，`$ARGUMENTS`）。来源缺失先问用户，禁止编造。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §11
2. `<SKILL>/references/knowledge/lessons.md`（查重 + 取下一个 LESSON-xxx 编号）
3. `<SKILL>/CHANGELOG.md`（skill 级条目登记）

**要点**
- 判定级别：去掉项目名仍成立 → skill 级 `references/knowledge/lessons.md` 追加 `LESSON-xxx`；否则项目 `.workflow/LESSONS.md`。
- 条目格式：`LESSON-xxx | 一句话标题` + 元信息（日期/阶段/角色/标签）+ 正文三段：情境 / 教训 / 对策（可执行）。
- 编号递增不重复；同义不重复追加，在旧条目追加“补充案例”；来源必须可追溯。
- 写入 skill 级条目后在 `CHANGELOG.md` 登记；平台记忆只作草稿，不反向覆盖 lessons。

**产出 / 更新**：经验条目（`lessons.md` 或 `.workflow/LESSONS.md`）、必要的 CHANGELOG 登记。
**完成判定**：条目格式完整、编号递增不重复、来源可追溯。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
