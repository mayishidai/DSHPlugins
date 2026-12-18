---
description: workflow 美术/界面设计：UI / 动效 / 特效设计与视觉规格 → 03-art-design.md + art-assets，过 G2'（可与拆单并行）。 用法 /workflow:art `<FLOW-ID>`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `art` 指令（runbook：`<SKILL>/references/operations.md` §5）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §5 继续执行，效果相同。

- 参数：`<FLOW-ID>`（`$ARGUMENTS`）。缺参数先查 `.workflow/INDEX.md` 并与用户确认。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §5
2. `<SKILL>/references/pipeline.md` S2B
3. `<SKILL>/references/knowledge/checklists.md` G2'
4. `<SKILL>/references/roles.md` 美术章程
5. `<SKILL>/references/templates/art-design.md`

**要点**
- 输入是 01-design.md 的 UI 需求点表 + 数值 + `.workflow/CONFIG.md` 的 `art_spec`/既有前端样式约定；**不得脑补业务语义**。
- 界面元素状态列全：普通/悬停/按下/禁用/选中/加载/错误/空态/暗色（支持时含浅色）；动效写触发时机/时长曲线/可跳过性；特效写预算/层级。
- 布局按 checklists「UI 视觉验收速查」核对挤压/塌陷/溢出/对齐/极端数据，并给防塌陷形态。
- 素材清单是契约：命名、规格、目录、引用路径缺一不可；产出物放 FLOW 的 `art-assets/`，文档只放链接与说明。
- 视觉值沿用项目既有规范/token；无规范时在文档声明基线并报主控。外部参考按 ESSENCE-### 两步校准，禁止整段照抄。

**产出 / 更新**：`03-art-design.md`（+ `art-assets/` 链接）。
**完成判定**：G2' 清单全过。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
