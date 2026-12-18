---
description: workflow 交付台账与文档：汇总对外接口、数据/配置变更、mock/占位/临时测试数据 → delivery/ 文档与 delivery-ledger.json。 用法 /workflow:delivery `<FLOW-ID>` `[--only ledger|doc]`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `delivery` 指令（runbook：`<SKILL>/references/operations.md` §19）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §19 继续执行，效果相同。

- 参数：`<FLOW-ID>` `[--only ledger|doc]`（默认两者都刷新）。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §19
2. `<SKILL>/references/trace-spec.md` §3
3. `<SKILL>/references/templates/delivery-doc.md`、`templates/delivery-ledger.json`
4. `.workflow/FLOW-*/01-design.md`、`04-integration-log.md`、`05-qa/`

**要点**
- 先读设计/任务卡/集成记录/QA，生成或更新 `delivery/delivery-ledger.json`（apis/data_changes/config_changes/mocks/placeholders/temp_test_data/skipped_issues/notes），JSON 必须合法。
- 再生成 `delivery/delivery.md`：对外接口与行为变更、数据结构/配置/迁移、mock/占位/临时测试数据（责任人与清理条件）、联调与验收要点、待人工确认清单。
- 无内容的章节写「无」；查不到写 `<待确认：...>` 并登记到第 5 节；不抄实现细节、不编造。
- mock / 占位 / 临时测试数据必须显式列出，不得混入正式字段清单；下游按交付文档即可对接。

**产出 / 更新**：`delivery/delivery-ledger.json`、`delivery/delivery.md`、STATUS/timeline 更新。
**完成判定**：ledger 合法、文档与台账一致、待确认项有负责人。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
