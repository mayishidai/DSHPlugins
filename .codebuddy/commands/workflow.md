---
description: workflow 总入口：/workflow <init|intake|assess|design|breakdown|art|implement|integrate|delivery|qa|autotest|bug|quick|change|next|archive|retro|lesson|status|study|digest|doctor> [参数] 转发到 workflow 对应指令。第一个词不是指令名时，自动分析输入的意图并匹配指令（确认后执行并沉淀到意图学习库，越用越准）；无参数则执行 status
---

本指令是 workflow 技能的**总入口与路由器**。把 `$ARGUMENTS` 解析后转发到对应 runbook 执行。

- 技能根目录（下称 `<SKILL>`）：优先项目级 `<项目根>/.codebuddy/skills/workflow`，其次用户级 `~/.codebuddy/skills/workflow`（其他平台用各自技能目录）；**以 Skill 工具给出的 base directory 为准**。
- 指令文件目录（下称 `<CMD>`）：`<项目根>/.codebuddy/commands/workflow`
- 意图学习库（下称 `<MAP>`）：`<项目根>/.workflow/INTENT-MAP.md`（项目根 = 当前工作区根；若某层已含 `.workflow/` 则以该层为准）
- 配置：默认值见 `<SKILL>/config.yaml`，项目覆盖见 `<项目根>/.workflow/CONFIG.md`。

**第零步**：调用 Skill 工具加载 `workflow` 技能（若技能列表里没有它，直接 Read `<SKILL>/SKILL.md`，效果相同）。

---

## 路由三态（按顺序判定，只进一个分支）

1. **显式指令**：`$ARGUMENTS` 的第一个词命中下表指令名（仅大小写差异、或唯一命中的近似拼写如 `implment`/`bugfix`→`bug`，也算命中）→ Read `<CMD>/<指令名>.md`，其余部分作为参数，严格按该文件执行。**不做意图分析、不需确认。**
2. **空参数**：`$ARGUMENTS` 为空 → 按 `status` 执行。
3. **意图分析**：其余一切情况（自然语言、口语描述、灵感、部分指令名等）→ 走下方「意图分析流程」。

**指令 → 文件 → runbook 对照**

| 指令 | 指令文件 | runbook | 出口门禁 |
|---|---|---|---|
| `init` | `<CMD>/init.md` | operations.md §1 | — |
| `intake` | `<CMD>/intake.md` | operations.md §2 | G0 |
| `assess` | `<CMD>/assess.md` | operations.md §18 | — |
| `design` | `<CMD>/design.md` | operations.md §3 | G1（人工） |
| `breakdown` | `<CMD>/breakdown.md` | operations.md §4 | G2 |
| `art` | `<CMD>/art.md` | operations.md §5 | G2' |
| `implement` | `<CMD>/implement.md` | operations.md §6 | G3（逐卡） |
| `integrate` | `<CMD>/integrate.md` | operations.md §7 | G4 |
| `delivery` | `<CMD>/delivery.md` | operations.md §19 | 交付台账齐 |
| `qa` | `<CMD>/qa.md` | operations.md §8 | G5（人工） |
| `autotest` | `<CMD>/autotest.md` | operations.md §20 | 证据齐 |
| `bug` | `<CMD>/bug.md` | operations.md §9 | BUG 卡六段完整 + 状态门禁 |
| `quick` | `<CMD>/quick.md` | operations.md §15 | 准入 / 轻量记录齐 |
| `change` | `<CMD>/change.md` | operations.md §17 | 变更决策门 |
| `next` | `<CMD>/next.md` | operations.md §16 | — |
| `archive` | `<CMD>/archive.md` | operations.md §21 | 归档门禁 |
| `retro` | `<CMD>/retro.md` | operations.md §10 | G7 |
| `lesson` | `<CMD>/lesson.md` | operations.md §11 | 条目格式完整 |
| `status` | `<CMD>/status.md` | operations.md §12 | 有出处 |
| `study` | `<CMD>/study.md` | operations.md §13 | GS |
| `digest` | `<CMD>/digest.md` | operations.md §14 | 守卫绿 |
| `doctor` | `<CMD>/doctor.md` | operations.md §22 | 自检有结论 |

---

## 意图分析流程

待分析文本 = `$ARGUMENTS` 全文（**不要自己截断或只取第一个词**）。

**A. 收集匹配依据**（按优先级）：
1. Read `<MAP>`（不存在则视为空表）。其中与输入语义相同 / 关键词重合的「已确认记录」权重最高。
2. `<SKILL>/SKILL.md` §6 操作指令路由表：每条指令的「干什么 + 典型触发语」。
3. 需要时抽查 `<CMD>/<指令名>.md` 的 frontmatter description 消歧。

**B. 产出候选并分档**：给出 1–2 个候选指令，每个候选注明命中依据（学习记录条目 / 触发语 / 语义），按下列三档处置：

| 档位 | 条件 | 动作 |
|---|---|---|
| ① 已学习 | 输入与 `<MAP>` 某条已确认记录明确匹配（样例或关键词命中，且无第二条记录指向不同指令形成竞争；`skip` 记录除外） | **可直接执行**。开头一句话说明：「依据学习记录匹配为 `<指令>`（原话「……」）」。用户当场纠正 → 按③处理，并把纠正沉淀为 `correct` 记录 |
| ② 明确未学习 | 仅 1 个高置信候选（触发语/语义明显命中，无竞争候选） | **必须先确认再执行**：用宿主提问工具（如 `AskUserQuestion`；当前宿主无提问工具则文末列出问题等用户答复）给出「将执行 `<指令>`：理由 + 从原话提取的参数」，用户确认后才执行；用户否认 → 转③ |
| ③ 模糊/多候选/无候选 | ≥2 个候选拿不准，或完全匹配不上 | 用宿主提问工具让用户选择：选项 = 候选指令（≤3 个，各带一句理由）+「其他（说明你的意图）」；完全无法形成候选时如实说无法判断，列出上方指令表让用户选择，**不许猜一个直接执行** |

**C. 执行**：意图确定后，Read `<CMD>/<指令名>.md` 严格按其执行。参数从原话中提取（FLOW-ID、TASK-###、BUG-ID、需求描述等），提取不确定的部分带着原话进入指令流程，不要编造。

**D. 沉淀（意图确定后、执行指令前必做；仅本流程沉淀，显式指令分支不沉淀）**：
- `<MAP>` 不存在 → 先按下述格式创建。
- **只追加不改写**（沿用痕迹铁律），一行一条：

  `| 日期(yyyy-mm-dd) | 输入原话（>40字截断） | 指令 | 依据 | 关键词（2–6个，供下次匹配） |`

  - 依据取值：`auto`（学习记录命中）/ `user`（用户确认）/ `correct`（用户纠正，关键词须含「不是X是Y」）/ `skip`（非 workflow 意图或暂不执行；匹配时忽略，仅供避免重复追问）。
- 沉淀完向用户报一句「已记录意图映射」，再进入指令执行。

---

## `<MAP>`（.workflow/INTENT-MAP.md）格式（首次创建用）

```markdown
# workflow 意图学习库（追加式，勿改写历史行）

<!-- 由 /workflow 意图分析流程自动维护，人工也可补录。匹配时本表优先于 SKILL.md §6 典型触发语。 -->

| 日期 | 输入原话 | 指令 | 依据 | 关键词 |
|---|---|---|---|---|
```

---

**通用铁律（任何路由分支都适用，细则见 `<SKILL>/SKILL.md`）**
- 先服从 SKILL.md §0 阅读协议：按需读取对应 runbook + 门禁清单，写痕迹文件前读 trace-spec。
- 先有卡后有码（或满足 `/workflow:quick` 严格准入）；痕迹只追加不改写；门禁不跳步。
- 提交遵循 `.workflow/CONFIG.md` 的 `commit_policy`（`card-prefixed` 用 `[FLOW-001-<slug>][TASK-###]`；`auto` 跟随项目自动提交并在任务卡记录）。
- G1（设计评审）与 G5（发布验收）**默认需人工确认**，不得代替用户打勾。
- **没有需要确认的就直接执行下去（铁律 4）**：未触发人工门禁/需求歧义/变更或根因等显式确认门/越界与高风险操作/授权缺失时，直接推进下一步与后续可执行阶段，不停下来问“是否继续”；确需确认时一次性集中问全。
- 意图分析与用户选择都无法确定指令时，列出上方指令表让其选择，不要自行猜一个执行。
- 小范围局部改动优先评估 `/workflow:quick`；需求不清晰先 `/workflow:assess`；中途范围变化走 `/workflow:change`；不确定下一步走 `/workflow:next`。

本指令只做总入口转发，规范以 skill 内文件为准，不重复、不改写。
