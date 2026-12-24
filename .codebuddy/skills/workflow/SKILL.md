---
name: workflow
description: 通用全流程团队协作系统（应用 / 游戏通用：预检评估 / 快速通道 / 需求受理 / 设计 ∥ 美术 / 拆单 / 实现 / 接入调优 / 交付台账 / QA 与自动验收 / BUG 全生命周期 / 复盘归档 / 外部参考 study / 项目总账 digest / doctor 自检）。只要涉及新需求落地、快速小改动、需求评估与变更、设计文档、拆单、UI/动效设计、实现联调调优、测试 QA、BUG 处理与移交、复盘、经验查询沉淀、项目总账或流程自检，就必须使用本 skill。它强制全程留痕（项目根 `.workflow/`），并通过 FLOW/TASK/BUG/QA/DECISION/AC/LESSON/STUDY/SOURCE/ESSENCE/CHANGE/DEFECT 等编号全链路关联；经验回流到本 skill 供全团队复用。
---

# 全流程团队协作系统（Workflow）

把"一个需求从提出到落地"的完整过程，变成**可复盘、可追踪、可复用经验**的标准流水线。适用于任何引擎（Unity / Unreal / Cocos / Godot / 自研）与一般应用项目，任何团队形态（一人多角，或多人 + 多 AI agent 协作）。

默认配置见同目录 `config.yaml`；项目级覆盖写在项目根的 `.workflow/CONFIG.md`。两者冲突时以项目 `CONFIG.md` 为准；skill 规范与项目 `AGENTS.md` 冲突时，**项目 `AGENTS.md` 优先**（例如独立目录、临时目录、提交策略）。

---

## 0. 阅读协议（按需读取，不浪费上下文）

1. 通读本 SKILL.md，尤其是 §2 铁律与 §3 硬性禁令。
2. 执行任何指令前，读对应 runbook（`references/operations.md` 对应小节）和对应门禁（`references/knowledge/checklists.md`）；只需读相关小节，不必每次加载全部 references。
3. 承担角色前读 `references/roles.md` 中本角色章程；派发或作为子 agent 参与前读 `references/multi-agent.md` 的档位与派发规则。
4. 创建/修改任何痕迹文件前，读 `references/trace-spec.md` 对应章节。
5. 阶段开工前，按关键词/标签检索 `references/knowledge/lessons.md` 与本项目 `.workflow/LESSONS.md` 的相关条目；无需通读全库。
6. 项目级覆盖优先从 `.workflow/CONFIG.md` 读取（测试命令、提交策略、临时目录、规范路径、功能开关等）。

未满足阅读协议、缺少必要证据或痕迹的产出视为**无效工作**，不允许通过门禁。

---

## 1. 核心信念

| 信念 | 落地方式 |
|---|---|
| 一切可复盘 | 每个阶段有入口条件、产出物、门禁（G0–G7）；FLOW 关闭前必须完成复盘与交付收口 |
| 一切有痕迹 | 决策、变更、调参、BUG、经验落成文件（timeline 追加式 + STATUS/decision-log 短状态）；不只留在对话里 |
| 痕迹与代码分离但强关联 | `.workflow/` 独立目录；分支名、提交/任务卡通过 FLOW/TASK/BUG/CHANGE 等 ID 关联 |
| 经验必须回流 | 复盘/QA/BUG 经验写入 `references/knowledge/` 或 `.workflow/LESSONS.md`，下一个需求少踩坑 |
| 先想清楚再动手 | 无受理记录不设计，无设计文档不拆单，无任务卡不写码（quick 通道需过严格准入），无验收标准不通过 |
| 能并行就并行 | 开工先探测平台多 agent 能力档位（A 团队 / B 子代理 / C 单 agent）；A/B 档能派发的都派发，C 档顺序执行并留痕 |
| 小改动走轻量通道 | 满足准入的局部改动走 `/workflow:quick`（fast.md 交付）；超出准入必须升级标准流程，不绕过风险控制 |
| 没有要确认的直接执行 | 没有需要用户确认的事项时一路推进到下一步与后续可执行阶段，不停下来等“是否继续”，不为了确认而确认 |

---

## 2. 四条铁律

1. **先有卡，后有码（或满足 quick 严格准入）**。任何代码 / 资源 / 配置变更必须对应任务卡（TASK-###）或已登记并按准入校验的 `quick` 记录（`fast.md`）。
   - 提交策略由 `.workflow/CONFIG.md` 的 `commit_policy` 决定：
     - `card-prefixed`（默认）：提交信息格式 `[FLOW-001-<slug>][TASK-###] 摘要`；卡通过 G3 后提交并推送（被拒 → `git pull --rebase` 重推，禁止 `--force`；无远端记 timeline）。
     - `auto`（如项目启用自动提交）：遵循项目提交机制；任务卡记录变更文件与可得的自动提交 sha，不强制 `[FLOW-001-<slug>][TASK-###]` 前缀，`wf.sh audit` 跳过无卡扫描。
2. **痕迹只追加，不改写**。历史内容写错用“更正条目”说明；唯一例外：frontmatter 状态字段更新、不改变语义的笔误修复、归档时移动目录（保留完整历史并在 INDEX 标注）。
3. **门禁不跳步**。G0–G7 未过不得进入下一阶段；G1（设计评审）与 G5（发布验收）默认需**人**确认，除非 `.workflow/CONFIG.md` 显式配置为自动通过。变更、BUG 状态、归档同样遵守显式门禁。
4. **没有需要确认的就直接执行下去**。只要当前没有需要用户确认的事项（未到人工门禁 G1/G5、无需求歧义、无变更决策门 / 根因确认门等显式确认点、无越界/高风险/不可逆操作、无授权缺失），就直接执行下一步及后续可执行阶段，不要停下来问「是否继续 / 要不要我接着做」，也不要为了确认而确认；确需用户确认时，一次性把问题、选项与影响集中问全。

---

## 3. 硬性禁令

- 禁止把"灵感"直接当设计开工——先 `intake`（或 `assess` 预检）再 `design`。
- 禁止在 QA 阶段顺手接受设计变更——QA 期设计冻结；变更走 `/workflow:change` + `DECISION-xxx` 决策或新 FLOW，否则回归范围失控。
- 禁止用 `quick` 通道逃避公共契约、数据结构、协议、跨模块依赖、安全权限或大规模改动；范围扩大必须立刻升级 `/workflow:intake`。
- 禁止无保障地并发修改同一文件——派发前做 `touches-files` 互斥检查；需并发写同一文件时按 `multi-agent.md` 四道防线执行，缺一道退回串行。
- 禁止按卡号无限扩张成员——成员数 = 职能 × 并行槽位，空闲复用、达上限排队、完成后回收。
- 禁止子 agent 修改 `INDEX.md`、任务板、他人任务卡（主控独占）；编号（TASK-###/BUG-###/DECISION-xxx/LESSON-xxx/ESSENCE-###/CHANGE-###）由主控分配或按规则递增。
- 禁止调优不留参数记录（前值 / 后值 / 理由 / 效果）。
- 禁止把经验只写在对话/群聊——必须走 `lesson` / `retro` 落库。
- 禁止把外部参考不经 `study` 拆解与两步校准直接当设计输入或整段照抄；外部内容是参考不是模板（LESSON-022）。
- 禁止删除已关闭的 FLOW 痕迹目录——只能 `/workflow:archive` 移入 `.workflow/archive/`，INDEX 保留记录。
- 禁止把一次性产物落在仓库根或临时目录根——按项目 `AGENTS.md`/`.workflow/CONFIG.md` 的 `temp_dir`（默认 `.tmp/`）放入 `session-<日期>/`，用完清理；提交/收口前自查落点。
- 禁止将 `.env` 密钥、令牌、内部凭据或与本机绑定的绝对路径写入命令、模板、日志、提交或公开文档。
- 禁止无定义落盘：新增文件前明确「是什么 / 活多久 / 归哪个规范目录」——一次性产物进临时目录，痕迹进 `.workflow/`，交付物按用户/任务卡指定位置。
- 禁止跨过交付台账/验收门禁宣称收口；mock、占位资源、临时测试数据必须显式登记。
- 禁止把“等待用户确认”当默认动作：没有需要用户确认的事项就直接执行（铁律 4），不得把可连续执行的工作拆成多轮“是否继续”的确认；确需人工门禁/歧义/高风险确认时，集中一次问清，不挤牙膏式追问。

---

## 4. 流程总览

```
 需求（灵感 / 口头 / PRD / 变更）
   │
   ├─（可选）assess 预检 ──▶（局部小改动且准入通过）quick ──▶ fast.md
   │
   ▼
 S0 受理 intake ──G0──▶ S1 设计 design ──G1──┬─▶ S2A 拆单 breakdown ──G2──┐
   │                  （中途变更 change）     └─▶ S2B 美术/界面 art ──G2'──┤
   │                                                                     ▼
   │                          S3 实现 implement（按 DAG 可并行，逐卡 G3）
   │                                     │
   │                                     ▼
   │                          S4 接入调优 integrate ──G4──▶ delivery 交付台账
   │                                                             │
   │                                                             ▼
   │                     S6 合入/收口 ◀──G5── S5 QA（qa / autotest / bug 循环）
   │                          │
   │                          ▼
   │                     S7 复盘 retro ──G7──▶ archive（可选归档）
   │
   └─ 外部参考 study（FLOW 外支线，GS）──▶ ESSENCE ESSENCE-### ──▶ 任意 FLOW 的 S1 引用
      跨 FLOW 总账 digest（FLOW 外，守卫检查）；状态引导 next（只读）；自检 doctor
```

- **S2A 与 S2B 并行**；**S3 按 DAG 并行**；**S4 单执行者串行收口**；**S5 BUG 修复**走 `bug`（状态机 + 根因确认门）；设计缺陷走 `change` / DECISION-xxx。
- **quick 快车道**：只用于方向明确、局部、不改公共契约的小改动，详见 `references/operations.md` §15 与 `config.yaml` 的 `quick` 阈值；超出准入立即升级为 FLOW。
- **change 中途变更**：对 active FLOW 的范围/设计变更做快照、影响评估（UNCHANGED/AMENDED/SUPERSEDED/NEW）、用户决策门与回归范围更新（§17）。
- **delivery 交付台账**：实现/接入期间维护 `delivery/delivery-ledger.json`，收口时生成 `delivery/delivery.md`（对外接口/数据/mock/占位/待确认）。
- **FLOW 状态机**：`intake → design → breakdown → dev → integration → qa → ship → retro → closed`（可转 `paused` / `cancelled`，须 timeline 记录原因）。
- **TASK 状态机**：`backlog → ready → doing → review → done`（可转 `blocked`；backlog 可转 `cancelled`）。
- **BUG 状态机**：`INVESTIGATING → ROOT_CAUSE_CONFIRMED → FIXING → VERIFYING → FIXED → closed`；移交分支 `HANDED_OFF`（`HANDED_OFF` 不可直接 close）。
- 阶段细节见 `references/pipeline.md`，命令细节见 `references/operations.md`。

---

## 5. 角色与多 agent

| 角色 | 职责一句话 | 典型执行者 | 执行承载（按平台档位） |
|---|---|---|---|
| 主控 Orchestrator | 唯一全局视角：受理/维护索引与任务板/派发/把门禁/组织复盘 | 主 AI / 负责人 | 主会话 |
| 策划 Designer | 把需求变成完整可验收设计文档（功能/边界/数值/UI 需求点/AC） | 策划 / AI 策划 | 执行者 `designer` |
| 程序 Programmer | 拆单、实现任务卡、接入表现与调优、交付台账 | 程序 / AI 程序（可并行） | 执行者 `prog-t##` ×N |
| 美术/界面 Artist | UI 视觉/动效/特效规格、素材清单与规范 | 美术 / AI 美术 | 执行者 `artist`（与拆单并行） |
| QA Tester | 从设计推导用例、执行自动/人工验收、登记验证 BUG | QA / AI QA | 执行者 `qa` |

角色章程见 `references/roles.md`；多 agent 档位探测（A 团队 / B 子代理 / C 单 agent）、派发模板、通信与并发写四道防线见 `references/multi-agent.md`。A/B 档能派发的角色任务默认派发；C 档由主控顺序执行并留痕；退化单 agent 仅限四种情形并须 timeline 记录。

---

## 6. 操作指令路由表

自然语言触发或显式 `/workflow <指令> [参数]`；执行前必读对应 runbook。每个指令也提供 `/workflow:<指令> [参数]` 入口文件。

| 指令 | 干什么 | 典型触发语 | 详细 runbook | 多 agent 执行（按平台档位） |
|---|---|---|---|---|
| `init` | 在项目根初始化 `.workflow/` 痕迹目录与 20 份模板 | "接入流程 / 初始化" | operations.md §1 | 否（主控独占） |
| `intake` | 新需求受理立项，创建 FLOW | "新需求 / 立项 / 来了个灵感" | operations.md §2 | 否（主控独占） |
| `assess` | 需求预检评估（可行性/影响/风险/缺口/粗估），只读不立项 | "评估一下 / 先看看能不能做" | operations.md §18 | 否（可派只读调研子任务） |
| `design` | 策划设计：intake → `01-design.md`（方案/边界/AC/UI 需求点/决策） | "出设计 / 写设计文档" | operations.md §3 | **是**：先派调研子任务，再派发 `designer` |
| `breakdown` | 拆单：设计 → 任务卡 `TASK-###` + 任务板 DAG（含增量补卡） | "拆单 / 新增任务" | operations.md §4 | 否（主控），可与 `art` 并行 |
| `art` | 美术/界面：UI 视觉、动效、特效、素材清单 | "UI 设计 / 出美术稿" | operations.md §5 | **是**：执行者 `artist`（与拆单并行） |
| `implement` | 按任务卡实现（单卡或多卡并行），逐卡过 G3 | "做 TASK-003 / 开始开发" | operations.md §6 | **是**：`prog-t##` ×N 按 DAG 波次 |
| `integrate` | 接入表现 + 调优全程留痕，过 G4 | "接入 / 联调 / 调优" | operations.md §7 | **是**：单执行者串行收口 |
| `delivery` | 交付台账与交付文档（接口/数据/mock/占位/待确认） | "交付清单 / 生成交付文档" | operations.md §19 | 否（主控，可派只读取证） |
| `qa` | 测试计划、执行、报告（从 AC 推导用例），过 G5 | "测一下 / 跑 QA" | operations.md §8 | **是**：`qa`；修复卡另派 `prog-t##` |
| `autotest` | 执行项目配置的自动验收命令/场景并留证 | "跑自动测试 / 自动验收" | operations.md §20 | 可派执行者（默认主控/qa） |
| `bug` | BUG 全生命周期：状态机 + 根因确认 + 修复/验证/关闭/移交 | "有个 bug / 修 BUG-002 / 关闭 BUG" | operations.md §9 | 修复卡派执行者；登记与门禁由主控/QA |
| `quick` | 局部小改动快速通道（严格准入，fast.md 交付） | "小改一下 / 快速修个文案" | operations.md §15 | 否（主控/单执行者） |
| `change` | 中途需求变更：快照→影响评估→决策门→落地与回归 | "需求改了 / 加个范围变更" | operations.md §17 | 否（主控，可派影响评估调研） |
| `next` | 只读扫描状态，给出唯一推荐下一步与阻塞项 | "下一步做什么 / 查下一步" | operations.md §16 | 否（只读主控） |
| `archive` | 已关闭 FLOW 归档到 `.workflow/archive/<年>/` | "归档 / 清理已完成 FLOW" | operations.md §21 | 否（主控独占） |
| `retro` | 复盘：数据/三问/经验入库，过 G7 并关闭 FLOW | "复盘 / 总结一下" | operations.md §10 | 否（主控）；数据核对可派子任务 |
| `lesson` | 单独沉淀一条经验（不必等复盘） | "记条经验 / 这个坑记下来" | operations.md §11 | 否（主控独占） |
| `status` | 查询进度 / 按任意 ID 检索痕迹（带证据） | "进度如何 / 查 FLOW-xxx" | operations.md §12 | 否（只读；大规模检索可派子任务） |
| `study` | 外部参考拆解借鉴 → STUDY + ESSENCE ESSENCE-### | "拆解这个参考 / 竞品分析" | operations.md §13 | **是**：每参考派调研子任务并行；主控收口 |
| `digest` | 项目全景总账（`<项目名>Flow.md`）归集与回写 | "整理项目全貌 / 出总账" | operations.md §14 | 否（主控）；可按域派只读子任务 |
| `doctor` | 自检骨架/模板/路由/配置/脚本与同步，给出修复指引 | "自检 / 检查工作流" | operations.md §22 | 否（只读主控） |

**组合即流程**：完整交付 = `intake → design → (breakdown ∥ art) → implement → integrate → delivery → qa/autotest → (bug 循环) → retro → (archive)`；`assess` / `change` / `quick` / `next` / `doctor` 可在任意时机按需插入；`study` / `digest` 为 FLOW 外支线。
**平台自适应**：标"**是**"的按 `multi-agent.md` 档位派发；C 档顺序执行并留痕；退化单 agent 仅限四种情形并记 timeline。
执行任一指令前，先用 `status` 确认目标 FLOW 存在且状态相容；`next` 可给出推荐动作。

---

## 7. 痕迹目录契约（简版）

痕迹统一放在**项目根**的 `.workflow/` 下；与代码分离但同仓库、同分支/提交，通过 ID 全链路关联。

```
.workflow/
├── CONFIG.md              # 项目级配置（版本/代码目录/规范/测试命令/commit_policy/temp_dir/digest_path）
├── INDEX.md               # FLOW + STUDY 全量注册表（主控独占；归档行保留并标注）
├── LESSONS.md             # 项目级经验库
├── ESSENCE.md             # 借鉴库：ESSENCE-### 条目
├── .templates/            # init 复制的 20 份自包含模板（19 Markdown + 1 JSON）
├── INTENT-MAP.md          # 可选：自然语言路由意图学习表
├── assessments/           # assess 预检报告（可选）
├── quick/                 # quick 快速通道记录（fast.md，不占 FLOW/INDEX）
├── archive/<YYYY>/        # 已关闭 FLOW 归档（不删除）
├── STUDY-yyyymmdd-<slug>/    # 研究拆解单元（study 支线）
└── FLOW-001-<slug>/
    ├── 00-intake.md / 01-design.md / 02-task-board.md / 03-art-design.md
    ├── 04-integration-log.md / 06-retrospective.md
    ├── STATUS.md          # ≤30 行当前状态（新会话先读）
    ├── decision-log.md    # 追加式关键判断索引
    ├── delivery/          # delivery-ledger.json + delivery.md
    ├── changes/           # CHANGE-###/change.md（中途变更记录与决策）
    ├── 05-qa/             # QA-xxx.md + BUG-### 卡
    ├── decisions/         # DECISION-xxx.md
    ├── tasks/             # TASK-###.md（废弃卡移入 tasks/_deprecated/，编号不复用）
    ├── art-assets/        # 美术/界面产出物链接
    └── timeline.md        # 追加式事件流水
```

ID 体系、文件格式、检索配方、提交约定见 `references/trace-spec.md`；文档模板从 `.workflow/.templates/` 或 `<SKILL>/references/templates/` 取。

---

## 8. 经验沉淀规则

1. **skill 级**（`references/knowledge/lessons.md`，LESSON-xxx 全局唯一）：跨项目通用经验；由 `lesson` / `retro` 追加；修改 skill 文件须同步登记 `CHANGELOG.md`。
2. **项目级**（`.workflow/LESSONS.md`）：只对本项目有效的经验；由 `lesson` / `retro` 追加。
3. 判定：去掉项目名仍成立 → skill 级；否则项目级；拿不准先放项目级，复盘时主控复核上浮。
4. **平台记忆是草稿区**：收口/复盘时核对平台记忆并按 lesson 格式搬运入库；方向恒为 memory → lessons 单向。
5. **强制回流点**：G7 必须 ≥1 条经验入库或书面说明原因；根因=流程的 BUG 必须产出 lesson 或检查项修订；估时偏差 >50% 必须分析原因。

---

## 9. 配置与项目适配

- **默认配置**：`config.yaml`（版本、quick 准入阈值、复杂度/迭代上限、拆单粒度、功能开关、门禁默认、提交策略默认、临时目录）。
- **项目覆盖**：`.workflow/CONFIG.md`（事实字段：项目类型/引擎、代码与美术目录、规范链接、`test_command`、`autotest_command`、`commit_policy`、`temp_dir`、`digest_path`、`gates_manual` 等）。
- **提交策略**：`card-prefixed` 强制 `[FLOW-001-<slug>][TASK-###]` 前缀；`auto` 跟随项目自动提交（如工作台自动提交），不强制前缀，任务卡记录改动文件与可得 sha，`wf.sh audit` 跳过无卡扫描。
- **跨平台**：不写死宿主绝对路径；技能优先项目级 `<项目根>/.codebuddy/skills/workflow`，其次用户级或平台目录，以实际 base directory 为准。
- **工具降级**：宿主无 Skill/Task/提问工具时，直接 Read `<SKILL>/SKILL.md`、主控顺序执行角色、文末向用户提问；C 档顺序执行不算违规。
- **流程自检**：`node <SKILL>/scripts/check-workflow.mjs --project <项目根>`（一致性守卫）与 `bash <SKILL>/scripts/wf.sh doctor <项目根>`；修改规范/模板/命令后必须自检。

---

## 10. 参考文件索引

> 路径均相对于本 skill 实际加载目录（项目级 `<项目根>/.codebuddy/skills/workflow/` 或用户级 `~/.codebuddy/skills/workflow/`）；不使用绝对路径。优先级：项目级优先，用户级兜底，二者保持版本一致；以当前会话加载的 base directory 为准。

| 文件 | 内容 | 何时读 |
|---|---|---|
| `config.yaml` | skill 默认配置（阈值/开关/提交策略默认） | 执行需要阈值/开关的指令前 |
| `references/pipeline.md` | S0–S7 与门禁 G0–G7 + GS 详解 | 进入新阶段前 |
| `references/operations.md` | 22 个指令的完整 runbook（前置/步骤/产出/门禁/错误处理） | 执行对应指令前 |
| `references/roles.md` | 5 个角色章程与交接契约 | 承担角色前 |
| `references/multi-agent.md` | 平台档位探测、派发模板、并发写四道防线 | 派发/作为执行者前 |
| `references/trace-spec.md` | 目录规范、ID 体系、文件格式、提交与检索配方 | 写痕迹文件前 |
| `references/templates/` | 20 份文档模板（19 Markdown + 1 JSON；含 study 4 份、status/decision-log/fast/change/delivery-doc/delivery-ledger） | 创建对应文档时 |
| `references/knowledge/checklists.md` | G0–G7 + GS 门禁清单 | 过门禁前 |
| `references/knowledge/lessons.md` | 经验库（LESSON-xxx，只追加） | 阶段开工前/沉淀时（按标签检索） |
| `scripts/wf.sh` | 辅助脚本：init/new/quick/study/find/index/audit/doctor | 痕迹脚手架/检索/自检 |
| `scripts/wf.sh` | 兼容入口（转发到 wf.sh） | 旧引用兼容 |
| `scripts/check-workflow.mjs` | 一致性守卫（路由/模板/配置/断链/残留/脚本） | 修改 workflow 后/doctor |
| `CHANGELOG.md` | 本 skill 修改记录（追加式） | 修改 skill 后登记 |
