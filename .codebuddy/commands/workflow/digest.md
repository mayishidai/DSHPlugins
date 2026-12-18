---
description: workflow 项目全景总账：跨 FLOW/STUDY 归集「做过什么 / 参考过什么 / 用了什么技术 / 当前状态」成一册（默认 <项目名>Flow.md），后续 FLOW 收口回写。 用法 /workflow:digest `生成`
---

调用 Skill 工具加载 `workflow` 技能，然后执行 `digest` 指令（runbook：`<SKILL>/references/operations.md` §14）。
若 Skill 工具不可用：先解析 `<SKILL>`（项目级 `<项目根>/.codebuddy/skills/workflow` 优先，其次用户级 `~/.codebuddy/skills/workflow` 或平台技能目录，以实际 base directory 为准），再 Read `<SKILL>/SKILL.md` 与 `<SKILL>/references/operations.md` §14 继续执行，效果相同。

- 参数：`生成`（首次全量）或 `更新`（增量对齐，默认）+ 关注域（`$ARGUMENTS`）。缺信息先一次性问全。
- 默认配置：`<SKILL>/config.yaml`；项目覆盖：`.workflow/CONFIG.md`。

**执行前必读（SKILL.md §0 协议，按需读取）**
1. `<SKILL>/references/operations.md` §14
2. `.workflow/CONFIG.md` 的 `digest_path`
3. `.workflow/INDEX.md`（唯一权威进度）
4. `.workflow/ESSENCE.md` + `.workflow/STUDY-*`
5. `<SKILL>/references/trace-spec.md` §3

**要点**
- 只归集不发明：所有条目必须一跳溯源（FLOW 目录 / 规范文件 / 数据或接口变更 / 提交 sha / 借鉴编号）；禁止抄规范正文、经验正文、外部原文。
- 四域齐全：做过什么（按主题分组，每 FLOW 一行）、参考过什么（ESSENCE-### / STUDY 批次 / 官方文档）、用了什么技术（分层+文件证据，只列已落地）、当前状态与下一步（带指针）。
- 头部快照写死：`FLOW <n>（+<n> bisect）· STUDY <n> · 数据/接口变更 <n> · HEAD <sha>`（非 git 写 NO_GIT），不写“最新”。
- INDEX 是权威：INDEX 与总账集合必须双向一致；INDEX 漏登先补 INDEX；总账每行有落点；完成后运行 `node <SKILL>/scripts/check-workflow.mjs --project <项目根>` 校验（若总账文件存在）。
- 同步义务：FLOW 关闭/立项、新 ESSENCE-###、规范升版、数据结构变更、技术栈增删后必须回写，否则 G7 不通过。

**产出 / 更新**：`<digest_path>` 一册（依据快照 + 四域 + 红线 + 维护纪律）。
**完成判定**：守卫校验绿 + INDEX 每行有落点 + 零新增事实。

本指令只做入口转发，规范以 skill 内文件为准，不重复、不改写。
