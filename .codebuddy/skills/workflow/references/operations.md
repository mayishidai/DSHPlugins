# 指令 Runbook（22 个可单独执行的指令）

每个 runbook 都可以独立调用（不必从头跑全流程）。执行前通用检查：
**确认目标 FLOW 存在（查 INDEX.md）且操作与 FLOW 当前状态相容；不相容时必须在 timeline 记录理由后才能继续。**
（`study` / `digest` / `assess` / `quick` / `next` / `doctor` 是 FLOW 外或只读支线，无 FLOW 前置；其前置检查见各自小节。）

> 本文只写"怎么做这一步"；"这一步在全局的位置"见 pipeline.md，门禁清单见 knowledge/checklists.md。

> **关于"派发"的平台差异（重要）**：本文出现的"派发 / spawn 团队成员 / mode=xxx"，
> 一律按 `multi-agent.md` §2 探测到的**平台档位**理解——
> **A 档**：具名成员（mode 等参数按该平台文档）；**B 档**：一次性子代理（无 mode，
> 权限约束改由派发词声明）；**C 档**：无派发能力，本文的"派发某执行者"即
> "主控自己按顺序执行该角色"。角色名（`designer` / `prog-t##` / `artist` / `qa`）跨平台不变。

---

## §1 `init` —— 在项目初始化痕迹目录

**用途**：项目第一次接入本流程时执行一次。
**前置**：项目根无 `.workflow/`；git 或非 git 项目均可（非 git 跳过提交/提交策略检查）。
**步骤**：
1. 创建 `.workflow/`：`CONFIG.md`（填 `workflow_version`、项目类型/引擎、代码/美术目录、规范、`test_command`、`autotest_command`、`commit_policy`、`temp_dir`、`digest_path`、G1/G5 门禁）、`INDEX.md`（空表）、`LESSONS.md`（空库）、`ESSENCE.md`（借鉴库空骨架，格式见 trace-spec §3 ESSENCE-###）。
2. 从本 skill `references/templates/` 复制全部 **20 份模板**（19 Markdown + `delivery-ledger.json`）到 `.workflow/.templates/`（项目自包含）。
3. **确认 `.gitignore` 放行痕迹目录**。若模板自带 `.*` / `**/.*`，需要追加两行，且**两行都要**：

   ```gitignore
   !.workflow/
   !.workflow/**   # 必需：上一行只放行目录本身，.templates/ 仍会被吃掉
   ```

   判定交给 git 自己：`git check-ignore -v .workflow/CONFIG.md` **有输出即未放行**。
4. 提交遵循项目 `commit_policy`：`card-prefixed` 时 `git add .workflow/ && git commit -m "[workflow] init"`；`auto` 或非 git 项目跳过提交并记录原因。
5. 首选 `bash <skill>/scripts/wf.sh init <项目根> [skill目录]`：完成 1、2 并预检第 3 步，非 git 会提示并继续。`scripts/gf.sh` 为兼容转发入口。`wf.sh doctor <项目根>` 可随时体检。
**产出**：`.workflow/` 目录骨架。
**完成判定**：CONFIG.md 无空项；20 份模板齐全；`.gitignore` 已放行（若为 git）；按策略完成提交或记录跳过原因。

---

## §2 `intake` —— 新需求受理立项

**用途**：任何新需求 / 灵感 / 问题的入口。
**前置**：init 已做过；无。
**输入**：需求原话（必须保留原文）+ 提出人 + 背景。
**步骤**：
1. 按 pipeline.md S0 六步执行（原样记录 → 背景 → 集中澄清 → 分类定级 → 查重 → 建 FLOW）。
2. FLOW 命名：`FLOW-001-<slug>`（slug 用英文小写短词，如 `daily-shop`）。
3. 用模板创建 `00-intake.md`；INDEX.md 增加一行；timeline 首条。
4. 问用户澄清问题的时机：一次性问全，不要挤牙膏式反复问。
5. **需求附带外部参考时**（竞品/项目/文章/视频，一个或多个）：原话与出处登记进 intake
   "关联借鉴库"栏——已有 ESSENCE-### 条目的直接引用；没有的注明"待 study 拆解"，
   提示用户可先走 `study` 指令（参考多、要对比时尤其应该），拆完再回设计。
**产出**：`.workflow/FLOW-.../00-intake.md`、INDEX 行、timeline 首条。
**完成判定**：G0 清单全过。
**错误处理**：需求与既有 FLOW 重复 → 不新建，在双方 intake 互相关联并合并讨论；
需求其实是 BUG → 仍建 FLOW（type=bugfix），bug 处理引用该 FLOW。

---

## §3 `design` —— 策划设计文档

**用途**：把 intake 变成可开发的设计。**默认多 agent**：先派同步子代理完成现状调研
（multi-agent.md §4 模板 B），把结论注入派发词，再 spawn 团队成员 `designer`（mode=default）撰写设计；
多 agent 不可用时按 multi-agent.md §1 第 5 条退化并留痕。
**前置**：G0 已过。
**输入**：00-intake.md；存量系统代码与文档。
**步骤**：
1. 按 pipeline.md S1 的 14 步执行；重点：现状调研要落到"现状与约束"一节；
   数值三件套（默认值/区间/极端行为）；UI 需求点表单独成节（美术唯一输入接口）；
   验收标准编号 `AC-n`。
2. **借鉴检索**：查 `.workflow/ESSENCE.md` 有无适用 ESSENCE-### 条目；引用的条目在设计文档
   "借鉴与对齐"节列出（借什么、做了什么风格翻译/规范校准、明确不借什么），过 LESSON-022 两步校准；
   intake 里挂了"待 study 拆解"参考的 → 先走 `study` 指令拆完再回设计。
3. 重要取舍写 `decisions/DECISION-xxx`。
4. 草稿完成后自检 G1 清单，再交门禁（人工或配置为自动）。
**产出**：`01-design.md`（+decisions）。
**完成判定**：G1 清单全过（人工确认场景必须等待确认，不得代替用户打勾）。
**错误处理**：调研中发现 intake 假设不成立 → 回写 intake 的"未决问题"，与提出人澄清后继续；
设计必须二选一以上方案时 → 写 DECISION-xxx 记录比较与决定。

---

## §4 `breakdown` —— 任务拆单（含增量补卡）

**用途**：设计 → 任务卡集合；S3/S5 中途的"新增任务"也走这里（增量拆单）。
**前置**：G1 已过（增量拆单除外——增量只需目标 FLOW 处于 dev/qa）。
**输入**：01-design.md。
**步骤**：
1. 按 pipeline.md S2A 原则拆卡：0.5~2 人日；表现/逻辑分卡；公共底座先行；
   每卡验收标准 + touches-files + 估时（乐观/现实）。
2. 编号递增复用：新卡取任务板当前最大 TASK-### +1，**不复用已取消卡的编号**。
3. 生成任务卡文件、更新任务板（DAG、并行组、状态列）；**并行组内若存在共享文件，
   必须在任务卡与任务板标注各自的可写区段与 owner**（multi-agent.md §5.2 防线①）。
4. 增量拆单：timeline 记录"为什么现在才发现这张卡"。
**产出 / 更新**：`tasks/TASK-###-slug.md`、`02-task-board.md`、timeline。
**完成判定**：G2 清单全过（增量拆单按最小核对：有验收标准/touches-files/依赖标注即可）。
**错误处理**：发现设计缺口 → 停止拆单，报主控走设计变更；两卡 touches-files 冲突 →
要么合并一卡，要么标依赖串行，不允许"并行赌运气"。

---

## §5 `art` —— 美术设计（UI / 动效 / 特效）

**用途**：产出程序可照着接入的表现设计。**默认多 agent**：G1 一过立即 spawn 团队成员
`artist`（mode=acceptEdits），与主控的 breakdown 并行推进，互不等待（multi-agent.md §3）。
**前置**：G1 已过。
**输入**：01-design.md 的 UI 需求点表 + 数值（数值决定界面元素量）+ CONFIG.md 美术规范。
**步骤**：
1. 按 pipeline.md S2B 八步执行（风格基准 → 适配 → 界面 → 动效 → 特效 → 素材清单 → 对齐检查 → 配合需求回流）。
2. 产出物文件（图 / 动效描述 / storyboard）放项目美术目录或 FLOW 目录 `art-assets/`，
   03-art-design.md 中只放**链接与说明**，不内嵌大文件。
3. 对齐检查表逐条打勾；发现设计矛盾 → 报主控，**美术不得脑补业务语义**。
**产出**：`03-art-design.md`（+ art-assets/ 链接）。
**完成判定**：G2' 清单全过。
**错误处理**：素材需要程序工具支持 → 需求提给主控走增量拆单，美术侧任务标 `blocked(依赖 TASK-###)`。

---

## §6 `implement` —— 按卡实现

**用途**：实现一张或多张任务卡。**默认多 agent**：主控按 DAG 波次 spawn 团队成员
`prog-t##` ×N（同并行组、文件不冲突；成员命名与 mode 见 multi-agent.md §2.2）。
**前置**：目标卡 `ready`（依赖全 done）；未被其他执行者持有（doing 状态的卡禁止抢）。
**输入**：任务卡 TASK-###；01-design.md 相关节；相关 lessons 条目。
**步骤**：
1. 按 pipeline.md S3 单卡流程七步执行：读卡读码 → 领卡(doing) → 实现 → 按验收标准自测留证 →
   按项目 `commit_policy` 提交/记录 → 回填任务卡 → review/done + timeline/STATUS（含痕迹回填收口）。
2. 多卡并行：主控按任务板并行组逐卡 spawn 团队成员（派发词用 multi-agent.md §4 模板 A），
   一次派发前做 touches-files 互斥检查（multi-agent.md §5.1）；派发后按 §2.5.4 收割纪律核验产出。
3. **并发写保护**（与并行伴生，逐文件执行）：改任何文件前**重新读取该文件当前内容**
   （不基于派发快照）；若与他人共享该文件，只改派发词授权的区段，禁止整文件重写 / 格式化 /
   跨区重排；提交前 `git diff <文件>` 自检只含自己的改动（multi-agent.md §5.2 四道防线）。
4. 范围纪律：卡外发现的问题 → 新卡或报主控，不顺手修（顺手修 = 复盘时说不清的 diff）。
5. **完成提交/收口（按 `commit_policy`）**：
   - `card-prefixed`：卡收尾（自测证据齐 + 回填齐）后立即 commit（`[FLOW-001-<slug>][TASK-###] …`）并 push；push 被拒 → `git pull --rebase` 重推，禁止 `--force`；无远端在 timeline 记录并跳过；主控收割时核对远端已含该卡提交（`git status -sb` 无 ahead）。
   - `auto`：跟随项目自动提交机制（如工作台 autoCommit）；任务卡记录变更文件与可得的自动提交 sha，不要求 `[FLOW-001-<slug>][TASK-###]` 前缀；回填痕迹后在 timeline 记录收口。
**产出 / 更新**：代码/改动提交或自动提交记录、任务卡回填、delivery-ledger 更新、timeline/STATUS。
**完成判定**：G3 清单逐条满足。
**错误处理**：
- 阻塞（人 30min / AI 连续 2 次失败）→ `blocked` + 记录已试方案；
- 发现需要改公共代码 → 报主控拆公共卡，本卡等公共卡 done；
- 验收标准本身有误 → 不得自行改卡，报主控（改卡须 timeline 留痕）。

---

## §7 `integrate` —— 接入表现与调优

**用途**：把美术产出接入逻辑并调优，全程记录。**默认多 agent**：spawn 单个团队成员
`prog-<收口卡号>`（mode=acceptEdits，收口角色，串行——S4 需要全部前置齐备，不并行）。
**前置**：G4 前置 = 相关任务 done + G2' 已过。
**输入**：03-art-design.md、done 的任务、性能预算（01-design.md）。
**步骤**：
1. 按 pipeline.md S4 五步执行：接入清单（逐项对照美术设计）→ 逐项接入 → 调优会（前值/后值/理由/效果）→
   性能与手感验收 → 占位资源登记。
2. 接入本身也是开发行为：改动对应任务卡（或主控补"接入卡"），提交/记录遵循 `commit_policy`（§6 第 5 条），收口完成后更新任务卡与 timeline/STATUS。
3. 调优参数记录格式见 templates/integration-log.md，**一条都不许省**。
**产出 / 更新**：`04-integration-log.md`、相关任务卡、timeline、代码提交。
**完成判定**：G4 清单全过。
**错误处理**：美术素材缺失/不符 → 登记占位并给美术回流问题清单（不阻塞后续项接入）；
性能不达标 → 记录数据与瓶颈定位，超预算需 DECISION-xxx 决策（降规格 or 接受偏差）。

---

## §8 `qa` —— 测试计划与执行

**用途**：按设计文档验证交付物。**默认多 agent**：spawn 团队成员 `qa`（mode=default，
测试命令走审批）；期间产生的修复卡按 implement 波次规则另派 `prog-t##` 成员（可并行），
回归由 qa 成员收口。
**前置**：G4 已过；设计冻结（QA 期间变更走 `/workflow:change` 或 DECISION-xxx 例外审批）。
**输入**：01-design.md 的 AC 编号与边界清单、02-task-board（改了什么）、integration-log。
**步骤**：
1. 按 pipeline.md S5 六步执行：AC 推导用例（**禁止从实现反推**）→ 冒烟 → 全量 →
   BUG 走 `bug` 指令 → 回归 → 报告。
2. 用例表格式见 templates/qa-report.md（每条用例标来源 AC 编号）。
3. 多轮 QA：每轮一份 `QA-xxx`，编号递增；上一轮的失败项必须出现在下一轮的回归范围里；自动验收可调用 `/workflow:autotest`，交付台账变更同步至 `delivery/delivery-ledger.json`。
**产出 / 更新**：`05-qa/QA-xxx.md`、BUG 卡、timeline。
**完成判定**：G5 清单全过（人工确认场景等待确认）。
**错误处理**：环境起不来 / 用例阻塞 → 用例标 `blocked`，不算通过也不算失败，但 G5 前必须有处置；
QA 中发现设计缺陷 → 走 `bug` 指令的"设计缺陷分支"，不得只改代码了事。

---

## §9 `bug` —— BUG 全生命周期（状态机 + 门禁）

**用途**：BUG 登记 → 调查 → 根因确认 → 修复 → 验证 → 关闭 / 移交，以及根因回流。
**前置**：目标 FLOW 存在（跨 FLOW 线上问题建 `type=bugfix` 新 FLOW）；命令参数可带模式 `fix | close | handoff`（默认 `fix`）。
**状态机**：`INVESTIGATING → ROOT_CAUSE_CONFIRMED → FIXING → VERIFYING → FIXED → closed`；移交分支 `HANDED_OFF`（不能直接 close，须接手人推进到 VERIFYING/FIXED 后关闭）。状态以 BUG 卡/STATUS 为准。

**步骤**：
1. **登记（fix）**：`05-qa/BUG-###-slug.md`，编号取本 FLOW 当前最大 +1；必填可照做的复现步骤、期望 vs 实际、环境、严重级（P0–P3，定义见 pipeline.md S5）。状态 `open`/`INVESTIGATING`；查重已有 BUG。
2. **定位**：写直接原因 / 根因 / 影响面（还有哪里可能同病）；根因分类三选一：`代码` / `设计` / `流程`；调查证据（日志/命令/文件行号）记入卡与 decision-log。**根因必须经用户确认**后才可进入 FIXING（确认记录写入 BUG 卡处理记录/STATUS），未确认不得直接改码。
3. **修复（fix）**：修复走一张修复卡（挂原任务卡或 breakdown 补 `TASK-###`），只改卡内 `touches-files`，提交遵循 `commit_policy`（card-prefixed 时 `[FLOW-001-<slug>][TASK-###][BUG-###]`）；设计类 BUG 先走 `/workflow:change` 或 `DECISION-xxx` 再修；清理临时调试代码/日志并记录核对结果；根因确认门通过后进入 `FIXING`。
4. **验证**：按原复现步骤验证 + 影响面抽查 + 相关用例回归，证据记入 BUG 卡；可调用 `/workflow:autotest`；状态 → `VERIFYING` → 通过后 `FIXED`。修复前应有“场景能复现/失败”的证据，避免假阳性。
5. **关闭（close）门禁**：仅 `VERIFYING`/`FIXED` 可关；BUG 卡六段完整（复现/根因/修复/验证/分类/回流判定）、验证证据齐、无遗留调试内容；状态 → `closed`。**强制回流点**：根因=流程的 BUG 必须当场产出 lesson 条目或检查项修订。
6. **移交（handoff）**：用户决定移交他人或退出跟进时，状态 → `HANDED_OFF`；写交接清单（根因或已排除假设、代码/配置锚点、复现方式、证据批次、建议方向（标待确认）、接手人）与用例路径，不编码；外部工单/通知/转派等副作用只有在配置了适配器且经用户确认后执行，不默认写外部系统。接手人用 `bug ... fix` 恢复上下文，重新确认方案后进入 `FIXING`。
7. 每次状态流转追加 timeline 与 `STATUS.md`，并同步 `decision-log.md` 的关键判断。

**产出 / 更新**：BUG 卡、修复卡、timeline/STATUS/decision-log、必要的 lesson 条目、经确认的外部系统更新。
**完成判定**：BUG 卡六段完整、状态门禁满足、验证有证据、回流判定有结论。
**错误处理**：无法复现 → 状态 `cannot-reproduce` + 记录已试条件，挂起待补充信息，禁止直接关；修不了决定延期 → 状态 `deferred` + 去向（哪张卡/哪个版本），P0/P1 不允许 deferred；`HANDED_OFF` 不可 close。

---

## §10 `retro` —— 复盘与经验沉淀

**用途**：FLOW 收官，把过程变成团队资产。**主控执行（聚合全员输入）**；
估时 / BUG 分布等数据核对可派同步子代理（只读）。
**前置**：G5 已过（或 FLOW 决定取消——取消也要复盘为什么走到取消）。
**步骤**：
1. 按 templates/retrospective.md 逐节填：
   - 数据表：每卡 估时(乐观/现实) vs 实际，偏差 >50% 标记归因；
   - BUG 统计：按严重级 / 根因 / 发现阶段；
   - 并行度：计划并行 vs 实际串行化的卡及原因（评估拆单质量）；
   - 门禁回顾：每个 G 上卡了几次、为什么。
2. 三问（保持 / 避免 / 流程改进），改进项必须有负责人与去向（新卡 / backlog / 规范修订）。
3. 经验分流：逐条判定"去掉项目名仍成立？"→ 成立：入 skill lessons.md（分配 LESSON-xxx）；
   否则：入项目 .workflow/LESSONS.md。
4. 涉及 skill 文件修改的（lessons / checklists / 模板 / 规范本身）→ 同时登记 skill CHANGELOG.md。
**产出 / 更新**：`06-retrospective.md`、lessons 入库、CHANGELOG、timeline、FLOW 状态 `closed`。
**完成判定**：G7 清单全过（含"≥1 条经验入库或书面说明为何没有"）。

**轻量变体（小型 FLOW）**：总卡数 ≤2 且无 open BUG 的 FLOW（一卡功能 / 纯文档 / 纯痕迹登记 FLOW），
retro 允许合并填写——§1 交付结果与 §4 经验分流（或书面说明"无"）**两节必填**，
§2 数据可写 N/A 并注明判据，其余节一句话即可。**轻量 ≠ 跳过**：文件必须存在、入库判定必须做——
"太重"不是跳过 retro 的理由（缺 retro 的 done FLOW 会被 `wf.sh audit` 机器发现）。

**收口动作清单（FLOW 标 done/closed 时必须全部齐全，缺一即退回）**：

1. `06-retrospective.md` 存在（全量或轻量变体），经验已入库或书面说明；
2. **INDEX 该行状态与最近更新已同步**——禁止"代码收口了、INDEX 还是 dev"漂移；
   收口操作/提交必须含 INDEX 更新（`commit_policy: auto` 时也须先落盘并核对其进入提交范围；多会话并发时，
   收口自己 FLOW 的会话**自己**更新 INDEX 行，不假设"主控稍后统一改"）；
3. timeline 有收口条目；
4. **平台记忆搬运核对**：平台记忆（如 CodeBuddy memory）中与本 FLOW 相关的经验条目逐条判定，
   按 lesson 格式搬运入库——memory 是草稿区，lessons 才是正式库（§11 第 0 步、LESSON-021）；
5. **系列复盘逐条入库**：多 FLOW 合并存档（如系列 retro）中列出的每条教训，同样逐条入库判定，
   "存档"不等于"入库"。

---

## §11 `lesson` —— 单独沉淀一条经验

**用途**：不等复盘，当场把坑记下来（记忆最鲜活的时候）。
**前置**：无。
**步骤**：
0. **先查草稿区**：收口/复盘触发的批量沉淀，先核对平台记忆（CodeBuddy memory 等）中的既有条目——
   它们是随手记的草稿，往往已把"情境/教训/对策"记了一半，搬运改写比从零写快且不漏。
   方向恒为 **memory → lessons 单向收敛**，lessons 不回写 memory（LESSON-021）。
1. 判定级别：通用（去项目名仍成立）→ skill `references/knowledge/lessons.md` 追加 LESSON-xxx；
   项目级 → 项目 `.workflow/LESSONS.md` 追加。
2. 条目格式（严格）：`LESSON-xxx | 一句话标题`，元信息行（日期/阶段/角色/标签），正文三段：
   **情境**（什么背景下踩的）/ **教训**（错在哪、代价是什么）/ **对策**（下次具体怎么做，可执行）。
3. 必须带来源（FLOW-ID / BUG-ID，或"评审讨论"）；通用条目入库后登记 skill CHANGELOG。
**完成判定**：条目格式完整、编号递增不重复、来源可追溯。
**错误处理**：与既有条目同义 → 不重复追加，在旧条目追加"补充案例"（保持一坑一条）。

---

## §12 `status` —— 进度查询与痕迹检索

**用途**：回答"现在到哪了 / 这个 ID 的来龙去脉"。
**步骤**：
1. 全局：读 INDEX.md 汇报各 FLOW 状态；可补充各 FLOW 任务板 done/total 比。
2. 单 FLOW：状态 + 各阶段产出文件链接 + 最近 5 条 timeline + 未决项（blocked 卡 / open BUG / 未决问题）。
3. 按 ID 检索（FLOW/TASK/BUG/QA/DECISION/AC/LESSON/ESSENCE/STUDY/SOURCE/CHANGE/DEFECT 任意 ID 或关键词）：
   ```bash
   # 在项目根执行；或用 bash <skill路径>/scripts/wf.sh find <ID或关键词>
   grep -rn "<ID>" .workflow/ <代码目录> <美术目录>
   git log --oneline --grep="<ID>" --all
   ```
4. AI 回答时必须引用文件路径与行号级别的证据，不许凭记忆复述。
**完成判定**：回答有出处。

---

## §13 `study` —— 外部参考拆解借鉴（常设支线，FLOW 外）

**用途**：把外部参考（竞品游戏 / 项目 / 文章 / 视频 / 转录，**一次可给多个**）拆解成
可复用的借鉴库条目；精华经 `intake → design` 正式接入本项目。
对应六件事各有落点：**收集**（00-sources）→ **归类**（02-comparison §1）→ **分析**
（01-analysis/ 每参考一份）→ **对比**（02-comparison 矩阵）→ **沉淀**（ESSENCE.md 条目）→
**借鉴**（设计引用 ESSENCE-### 并过对齐校准）。这不是 FLOW：不交付代码，走自己的 GS 完成判定。
**默认多 agent**：每个参考派一个同步调研子代理（multi-agent.md §4 模板 B）并行拆解；
归类、对比、提炼由主控收口（需要跨参考的全局视角）。
**前置**：init 已做；不依赖任何 FLOW。
**输入**：参考清单（链接 / 文件 / 项目名）+ 提出人意图——**可一次多个，全部原样登记**。
**步骤**：
1. **收集**：用 `wf.sh study <项目根> <slug>`（或按 trace-spec §3 手工）创建
   `STUDY-001-<slug>/`，模板填 `00-sources.md`：SOURCE-## 两位递增、出处可复查、意图原话保留；
   缺信息一次性问全。材料拿不到的参考标 `unavailable`，不臆测。
2. **归类**：按借鉴维度分组（功能/玩法机制 / 表现手法 / 工程做法 / 流程规范……），写入
   `02-comparison.md` §1。先分组再拆解，拆解的注意力有轴。
3. **分析**：每个参考一份 `01-analysis/SOURCE-##-slug.md`（模板 study-analysis.md）：
   它是什么 / 结构机制拆解（**结论必须带出处**）/ 亮点 / 局限 / 可迁移点初判。
   多参考时并行派调研子代理，每参考一个。
4. **对比**：完成 `02-comparison.md` 对比矩阵 + 共性 / 差异 / 优劣三节
   （共性≈行业惯例不构成差异化；差异≈差异化机会，重点评估"跟谁、还是都不跟"）。
   单参考写明"单参考，无横向对比"。
5. **沉淀**：提炼 ESSENCE-### 条目写入 `.workflow/ESSENCE.md`（编号取全库最大 +1），
   每条含：是什么 / 可借鉴点 / 适用条件 / **对齐要求**（风格翻译点 + 规范校准点，LESSON-022）；
   本轮清单记 `03-essence.md`；**明确不借鉴项也登记 rejected + 理由**（防重复调研）。
   STUDY 状态 `open → distilled`，INDEX 的 STUDY 表补行。
6. **借鉴**（另行触发）：拟落地项走 `intake` 建正式 FLOW（intake 引用 ESSENCE-###），
   `design` 时在"借鉴与对齐"节完成两步校准；ESSENCE 条目状态更新
   `adopted(FLOW-xxx)` 并回填对齐记录。**禁止跳过 intake/design 直接把拆解结论写成代码。**
**产出**：`STUDY-*/` 全套 + ESSENCE.md 条目 + INDEX STUDY 行 + timeline。
**完成判定**：GS 清单全过（checklists.md）。
**错误处理**：参考材料无法获取 → SOURCE-## 标 unavailable 并注明原因，不阻塞其余参考；
拆解结论有分歧 → 在对比矩阵显式记录分歧点，不做无声取舍；
拆解完暂不落地 → 03-essence 写明"暂不落地"及原因，条目留库供未来检索；
与既有 ESSENCE-### 同义 → 不重复开条，在旧条目追加"补充出处"（同 lesson 处理法）。

---

## §14 `digest` —— 项目全景总账（跨 FLOW 归集，FLOW 外）

**用途**：把「这个项目做过什么 / 参考过什么 / 用了什么技术 / 现在到哪一步」收敛成**一册**
（约定 `<项目名>Flow.md`，路径见 CONFIG `digest_path`）。供 Owner 交接、新人上手、
无上下文的新会话在 10 分钟内对齐现状。**它不是复盘、不是设计、不是规范**——
只做**归集与索引**，本身零新增事实。

**为什么需要它**：INDEX 是一行一 FLOW 的流水注册表（权威但扁平），项目文档、规范、借鉴库
（ESSENCE）分散在各自的单一真源里。缺一册跨域视图时，人和 AI 都要反复检索才能拼出全貌，
且极易把旧文档当现状引用。

**前置**：init 已做；INDEX.md 与 ESSENCE.md 存在（空项目可生成骨架，标注"尚无内容"）。

**事实来源（优先级从严到宽，全部只读）**：
1. `.workflow/INDEX.md` —— FLOW/STUDY 全集与状态（**唯一权威进度**）；
2. `.workflow/ESSENCE.md`、`.workflow/STUDY-*/` —— 参考与借鉴（本项目暂无额外外部参考台账）；
3. `.workflow/CONFIG.md`、`package.json`、`server.mjs`、`lib/*.mjs`、`public/*`、
   `plugins/*`、`plugins-ui/*`、`skills/*.md`、`scripts/check.mjs`、`docs/`、`config.json`、
   `data/`、`tests/` 与目录树 —— 技术与资产；
4. `git log`（若工作区已初始化 git） —— 最近提交与规模；
5. `.workflow/LESSONS.md`、skill `references/knowledge/lessons.md` —— 经验（只列标题与指针）。

**步骤**：
1. **取快照**：读 INDEX 统计 FLOW/STUDY 行数与最近一次变更；`git log -1 --format=%h`（非 git 仓库写 `NO_GIT`）。
   记入总账头部「依据快照」块（日期 + INDEX 行数 + HEAD sha）。**写死快照，不写"最新"**。
2. **归集四域**（缺域可省，不可编）：
   - **做过什么**：按主题分组（而非按时间罗列）的 FLOW 表，每行含
     `FLOW-ID / 一句话成果 / 状态 / 关键提交或产出指针`；**INDEX 每一行都必须有落点**；
   - **参考过什么**：外部参考表（ESSENCE-### / STUDY 批次 / 官方文档），
     含"参考了什么 / 落在哪个模块 / 吸收状态 / 详情指针"；
   - **用了什么技术**：分层列出（运行时与框架 / 数据与存储 / 生成与媒体 / 前端 /
     工程与质量 / 流程与协作），每项附文件或目录证据，**不列"计划中"的技术**；
   - **当前状态与下一步**：进行中/待验收项、已知限制、未立项方向（各带指针）。
3. **写指针不写正文**：每条结论必须能一跳到位（文件路径、FLOW 目录、提交 sha）。
   禁止把 spec 正文、经验正文、外部原文抄进总账（违反单一真源，也会迅速过期）。
4. **落盘**：写 `<项目名>Flow.md`；文末固定「维护纪律」节（谁在什么时机回写、守卫在哪）。
5. **上报**：INDEX 不动（总账是派生视图，不是注册表）；如总账暴露 INDEX 缺项，
   按 `status` 检索补登 INDEX，再回来对齐。

**同步义务（硬约束）**：以下任一事件发生后必须回写总账，否则视为 FLOW 未收口：
FLOW 关闭（G7）/ 新 FLOW 立项 / 新 ESSENCE-### 入库 / 规范或接口约定升版 / 数据结构变更 /
技术栈增删（依赖或外部服务）。**机检**：项目已有冒烟脚本 `scripts/check.mjs`
（`npm run check:offline`），总账守卫尚未内置；如后续新增守卫，可纳入 `scripts/check.mjs`
或独立脚本，断言「总账中的 FLOW/STUDY 集合 == INDEX 中的 FLOW/STUDY 集合」，双向不等即红。
未建立守卫前由主控人工核对集合并留痕。

**产出**：`<项目名>Flow.md`（含依据快照 + 四域 + 维护纪律）。
**完成判定**：已建立的守卫校验绿（未建立时人工核对集合一致并留痕）；INDEX 每行有落点；
无新增事实（每条可溯源）；头部快照与 INDEX/HEAD 一致。
**错误处理**：INDEX 与代码/文档冲突 → **以 INDEX 为准**并在总账标注"待核"指针，不改写他人痕迹；
条目过多（>200 行 FLOW）→ 分卷（主册只留主题索引 + 分册路径），主册仍须满足集合相等判定；
总账与 README 冲突 → 在总账声明 README 的知识截止点，不合并两者。

---

## §15 `quick` —— 局部小改动快速通道

**用途**：方向明确、影响局部的小改动直接实现与验证，用轻量 `fast.md` 留痕，不建完整 FLOW。
**前置**：`.workflow/` 已初始化；参数含明确方向，或 `--resume <quick目录名>`。
**准入**（全部满足才可走；阈值读 `config.yaml` `quick` 与 `.workflow/CONFIG.md`）：
- 方向明确、不涉及需求探索；
- 影响局部：默认 ≤2 个已有文件、改动 ≤40 行（项目可覆盖）；
- 不改公共接口 / 数据结构 / 协议 / 跨模块契约 / 依赖 / 安全权限；
- 不新增系统、不做大范围重构或 UI/交互大改。
不满足任一条 → 退回 `/workflow:intake`（或已有 FLOW 的 `/workflow:implement`）。

**步骤**：
1. `--resume` 只接管已有 `fast.md`；`--plan-only` 只报落点、预期与准入判断，不写文件、不改代码。
2. 查重：扫描 `.workflow/quick/` 与相关 FLOW，避免重复；`bash <skill>/scripts/wf.sh quick <项目根> <slug>` 创建 `.workflow/quick/QUICK-001-<slug>/fast.md`（按模板）。
3. 读取项目 `AGENTS.md`、`CONFIG.md`、相关 lessons 与最小代码范围；只改必要文件。
4. 验证：执行 `.workflow/CONFIG.md` 的 `test_command` 或相关检查，必要时补充手动/HTTP 冒烟；把命令、关键输出/证据路径写入 `fast.md`。
5. 提交遵循项目 `commit_policy`；不写入 `INDEX.md`（quick 不属于 FLOW，不占 FLOW 编号）。
6. **范围扩大或发现属于公共契约/设计变更** → 立即停止扩改，`fast.md` 状态写 `需升级` 并写原因/已改文件/已有证据，交 `/workflow:intake <原目标>` 升级为标准 FLOW；保留 `fast.md` 作为背景。

**产出 / 更新**：业务改动 + `.workflow/quick/QUICK-001-<slug>/fast.md`（目标、修改文件、验证证据、未验证项、状态、升级去向）。
**完成判定**：fast.md 完整、验证证据齐、状态明确（已完成/待验证/阻塞/需升级）；升级项有去向。
**错误处理**：无权限/无法验证/命令缺失 → 标 `阻塞/待验证` 并说明原因，不伪造通过；不满足准入立即拒绝改码。

---

## §16 `next` —— 下一步引导（只读）

**用途**：只读扫描项目状态，输出唯一推荐下一步动作、可直接执行的命令与阻塞项。
**前置**：`.workflow/` 存在；**禁止修改** `.workflow/`、`.codebuddy/`、代码、配置或外部系统。
**步骤**：
1. 定位目标（优先级）：显式参数 FLOW/ID/关键词 > 当前会话绑定 FLOW/quick/BUG > active 唯一未完成目标 > 列出候选要求用户指定（不猜）。
2. 读取范围：`.workflow/INDEX.md`、目标 `STATUS.md`、`01-design.md`、`02-task-board.md`、`05-qa/`、`changes/`、`delivery/delivery-ledger.json`、`.workflow/quick/*/fast.md`、未关闭 BUG 卡；不读业务源码做实现判断。
3. 状态判定优先级：
   - 存在未终态 `CHANGE`（DRAFT/ASSESSED/DECIDED）→ 推荐先 `/workflow:change` 完成决策/落地，不得启动实现；
   - 存在未关闭 BUG（非 closed/cannot-reproduce/deferred）→ 按 BUG 状态推荐 `fix` / `close` / `handoff`；
   - QA 报告有失败/阻塞项 → `/workflow:qa` 或修复；
   - 有未完成且依赖已完成的 `ready` 任务卡 → `/workflow:implement <FLOW> <TASK-###>`；依赖未完成 → 指到依赖链第一个可执行卡；
   - 缺设计/拆单 → `/workflow:design` / `/workflow:breakdown`；缺交付台账 → `/workflow:delivery`；
   - quick 记录进行中/待验证/阻塞 → `/workflow:quick --resume <目录>`；需升级 → `/workflow:intake`；
   - 所有任务 done 且 QA 通过 → 提示 `/workflow:delivery`/`/workflow:retro`；已 closed 未归档 → `/workflow:archive`。
4. 输出固定格式：目标、当前状态（一句）、唯一推荐动作、执行命令（可直接复制）、依据（文件/行或状态摘要）、阻塞项。
5. 若 STATUS 与任务板/QA/BUG 卡冲突，以可验证报告为准并在输出标注不一致，不猜测。

**产出**：只读分析结果（不落盘；回答中给出建议）。
**完成判定**：唯一推荐动作 + 可执行命令 + 依据 + 阻塞项，且未修改任何文件。

---

## §17 `change` —— 中途需求变更管理

**用途**：处理 active FLOW 在开发中途的设计/范围变更，避免绕过评估直接改码导致回归失控。
**前置**：目标 FLOW 存在且非 closed/cancelled；否则拒绝（closed/cancelled 需新建 FLOW）。
**输入**：`<FLOW-ID> <变更描述 | 链接>`；缺描述交互询问，保留原话。
**步骤**：
1. 前置检查：FLOW 目录存在、`01-design.md` 存在；扫描 `changes/CHANGE-*`：存在 `DRAFT/ASSESSED/DECIDED` 未决 CHANGE 则先处理或拒绝新建；取最大编号 +1 生成 `CHANGE-###`（编号递增不复用，REJECTED 也占用）。
2. 登记：创建 `.workflow/FLOW-*/changes/CHANGE-###/change.md`（按 `templates/change.md`），保留变更原话/来源，写变更前快照说明（基线 commit/设计更新时间、已交付/进行中任务卡摘要）。
3. 影响评估：逐项判定受影响任务卡/子项为 `UNCHANGED / AMENDED / SUPERSEDED / NEW`；写影响面、风险、回退方案与需重跑的 QA/验证范围；必要时派只读调研核实存量影响。
4. 决策门：重要/架构级取舍写 `decisions/DECISION-xxx.md`；设计范围变更按 G1 与用户确认（默认必须用户明确 ACCEPT/REJECT/DEFER 才进入落地）；变更记录状态更新为 `ASSESSED`/`DECIDED`。
5. 落地（ACCEPT）：更新 `01-design.md`、`02-task-board.md`、受影响任务卡及其状态；`SUPERSEDED` 卡移入 `tasks/_deprecated/`（保留编号不复用，标记 superseded）；`NEW` 卡按 breakdown 规则创建；更新 `STATUS.md`/`decision-log.md`/`timeline.md`；记录需重跑回归范围并提示 `/workflow:qa`。
6. REJECT/DEFER：保留 CHANGE 记录，状态写 `REJECTED` 或注明延期去向，不修改业务实现。
7. 收口：状态 `APPLIED` / `REJECTED`，清理悬挂状态；禁止绕过 change/决策门直接改设计或代码。

**产出 / 更新**：`changes/CHANGE-###/change.md`、`decisions/DECISION-xxx.md`（如需）、`01-design.md`、`02-task-board.md`、任务卡、STATUS/decision-log/timeline。
**完成判定**：用户决策已记录、影响已落地或明确拒绝、需回归范围已登记且无悬挂 CHANGE。
**错误处理**：存在未决 CHANGE 拒绝新开并指路；WB 状态不相容先说明原因；影响无法判断时先补调研，不臆测。

---

## §18 `assess` —— 需求预检评估（只读）

**用途**：在 `intake`/设计前只读评估技术可行性、影响面、风险、缺口与粗估工作量，降低无效开工。
**前置**：`.workflow/CONFIG.md` 可读；**不立项、不建 FLOW、不改代码/配置/任务卡**。
**输入**：TAPD/需求链接、iWiki/Figma 链接、本地 md 路径、需求文字；可附关注域/封版日期。缺关键信息一次问全。
**步骤**：
1. 输入形态判定（链接/文件/文字）；读取 `.workflow/CONFIG.md` 的代码目录、规范与项目结构，按需读码/读文档/检索（只读）。
2. 分析并输出报告（写 `.workflow/assessments/ASSESS-001-<slug>.md`，无法落盘则直接输出）：
   - 需求理解与范围边界（含非目标候选）；
   - 现状与可行性（现有能力、依赖与约束，标注来源）；
   - 影响面与缺口（受影响模块/数据/接口/权限、文档缺失与假设）；
   - 风险与替代方案；
   - 粗估工作量（区间 + 置信度，明确不是排期承诺）；
   - 建议下一步（`/workflow:intake` 正式立项 / 先 `/workflow:study` / 补充信息）。
3. 结论带路径/行号或明确“待核实”；不确定写 `<待确认>` 列清单；禁止编造现有能力或替代路径。

**产出**：可选 `.workflow/assessments/ASSESS-*.md` + 摘要 + 建议。
**完成判定**：报告完整、来源可追溯、未决项有负责人/去向。
**错误处理**：材料拿不到 → 标注不可用并降级评估；用户只要快速判断 → 输出简短摘要，不强行落盘。

---

## §19 `delivery` —— 交付台账与交付文档

**用途**：把实现中的对外接口、数据/配置变更、mock、占位资源、临时测试数据显式收口，生成给下游可直接使用的交付说明。
**前置**：FLOW 存在且已有设计/任务实现/集成记录（通常 S4 后、S5/收口前）；可手动触发或由 `integrate`/`retro` 检查。
**步骤**：
1. 读取 `01-design.md`、`02-task-board.md`、`tasks/`、`04-integration-log.md`、`05-qa/`、`delivery/delivery-ledger.json`（若缺则按模板创建）；不读取未明确指定的归档 FLOW。
2. 更新 `delivery/delivery-ledger.json`（JSON 合法）：`apis`、`data_changes`、`config_changes`、`mocks`、`placeholders`、`temp_test_data`、`skipped_issues`、`notes`；每条含位置/名称、变更、调用方/责任人/清理条件（适用时）。
3. 生成/更新 `delivery/delivery.md`（按 `templates/delivery-doc.md`）：
   - 对外接口与行为变更（API/事件/配置/UI 节点名/命令）；
   - 数据结构、配置与迁移（兼容/回退）；
   - mock / 占位 / 临时测试数据（责任人与替换/清理条件）；
   - 联调与验收要点、已执行检查路径；
   - 待人工确认清单。
4. 空章节写「无」；查不到写 `<待确认：...>` 并列入第 5 节；不写内部实现分层/类方法细节，不抄设计正文，不编造。
5. 更新 `STATUS.md`/`timeline.md`；`retro`/`archive` 前检查台账中未处理的 mock/占位/临时数据并提示责任人。

**产出 / 更新**：`delivery/delivery-ledger.json`、`delivery/delivery.md`、STATUS/timeline。
**完成判定**：ledger 合法、文档与台账一致、空项/待确认项完整。
**错误处理**：老 FLOW 无台账 → 从设计/集成/任务/QА 反推并标注“反推得出/置信度低”；无法确认项不猜测，登记待确认。

---

## §20 `autotest` —— 自动验收执行与留证

**用途**：执行项目配置的验证命令或场景清单，把运行时/自动化验收从人工清单变成可重复回归，并回填报告。
**前置**：目标 FLOW/BUG 存在；读取 `.workflow/CONFIG.md` 的 `autotest_command`（缺省回退 `test_command`）与项目 `AGENTS.md` 环境约定。
**步骤**：
1. 解析参数 `<FLOW-ID|BUG-###>`、`--only`、`--update-report`；确定目标验证项（QA 报告 RC/验收清单 / BUG 卡的复现与验证步骤 / 任务卡验收命令）。
2. 执行前检查：工作目录、环境变量、端口/数据隔离符合项目规则；外部副作用（联网写数据、发通知、改远端）未授权则改用 dry-run/mock 或标 `blocked`；禁止为跑测修改业务代码（场景/测试文件按授权且不混业务改动）。
3. 执行配置的命令/场景：记录完整命令、cwd、环境摘要、起止耗时、退出码、原始输出（截断需附关键段）、证据路径（项目 `temp_dir` 下 `session-<日期>/` 或任务卡指定位置）；异步/长任务轮询到终态，超时不等于失败且不要重跑丢进度。
4. 判定：退出码 0 且断言通过=通过；非 0/断言失败=失败并定位首个原因；前置不满足/缺命令=blocked；无命令配置不得伪造结果。
5. 回填：按 `--update-report` 或任务要求写入 `05-qa/QA-xxx.md` / BUG 卡验证节；更新 `STATUS.md`/`timeline.md`（仅追加）；失败项登记 BUG 或阻塞项。
6. 只读/写场景两类动作，不改业务逻辑；失败时保留证据并给出复现命令。

**产出**：验证证据（日志/退出码/路径）、QA/BUG 回填、STATUS/timeline。
**完成判定**：命令与环境记录完整、退出码/结果与证据一致、未验证/阻塞项明确。
**错误处理**：环境未就绪/依赖缺失 → blocked + 原因与恢复指引；外部授权缺失 → 停下询问，不擅自联网/发消息。

---

## §21 `archive` —— 已关闭 FLOW 归档

**用途**：把已关闭 FLOW 连同完整痕迹移入 `.workflow/archive/<YYYY>/`，保持 `.workflow/` 活跃区干净且不丢历史。
**前置**：FLOW 存在且状态为 `done`/`closed`/`cancelled`；`06-retrospective.md` 与 `timeline.md` 存在；无未关闭 BUG（open/VERIFYING/FIXING 等）与未终态 CHANGE；不满足则拒绝并列出先做项。
**步骤**：
1. 确认目标与年份（默认当前年）；`--dry-run` 只输出计划，不移动。
2. 移动 `.workflow/<FLOW-ID>/` → `.workflow/archive/<YYYY>/<FLOW-ID>/`；保留全部子目录（`tasks/`、`decisions/`、`changes/`、`delivery/`、`05-qa/`、`art-assets/` 等）；git 跟踪时优先 `git mv`，不可用则移动后核对；**禁止删除**任何历史文件。
3. 目录级校验目标存在关键文件；若移动失败保持原状并报错。
4. 更新 `.workflow/INDEX.md`：保留该 FLOW 行，状态/备注标注 `(archived <YYYY>)`（不删行）；如总账 `<digest_path>` 存在则更新指针/状态，提示 `/workflow:digest 更新`。
5. 追加一条归档记录到总账/项目日志（若有），并运行 `wf.sh audit`/`wf.sh index` 校验无缺失目录。

**产出 / 更新**：`.workflow/archive/<YYYY>/<FLOW-ID>/`、INDEX 行归档标注、可选总账更新。
**完成判定**：归档目录完整、INDEX 保留并标注、无悬挂引用。
**错误处理**：状态未 closed/有未结 BUG/CHANGE → 拒绝并指路；移动失败不删源目录，报告错误。

---

## §22 `doctor` —— 流程自检与安全修复

**用途**：检查 workflow 能力/项目痕迹是否健康、一致，给出可执行修复指引；升级或修改规则后使用。
**前置**：node 可用时优先运行 `check-workflow.mjs`；bash 可用时运行 `wf.sh doctor`；无 node 时退化为手工检查清单。
**步骤**：
1. 默认只读运行：
   - `node <SKILL>/scripts/check-workflow.mjs --project <项目根>`
   - `bash <SKILL>/scripts/wf.sh doctor <项目根>`
2. 汇总检查项：`.workflow/{CONFIG,INDEX,LESSONS,ESSENCE}.md` 存在；20 份模板与 skill 模板一致；`CONFIG.md` 字段（workflow_version/test_command/commit_policy/temp_dir 等）齐全；`commit_policy` 合法；命令文件/路由表/description 一致；`<SKILL>/` 路径引用存在；无旧名称/宿主绝对路径/废弃措辞；`wf.sh`/`gf.sh` 可执行且语法正确；`config.yaml` 与 manifest 版本一致；跨项目同步（若配置）状态。
3. `--fix` 仅允许安全修复：补齐缺失 `.workflow/.templates/` 模板、chmod +x 脚本、在 `.workflow` 缺失时按 init 生成基础骨架（**不覆盖已有文件、不删除、不改业务代码、不自动提交**）；修复后复跑校验。
4. 报告：FAIL/warn 项附具体命令或手工步骤；无法修复项列人工处理。
5. 项目自定义检查（如 Work `npm run check:offline`）按 CONFIG/AGENTS 执行并在报告注明结果。

**产出**：自检报告（默认不落盘；`--fix` 仅安全补齐文件）。
**完成判定**：所有检查项有结论、失败项有修复指引、`--fix` 后复检通过。
**错误处理**：缺 node/bash → 说明并输出人工检查清单；脚本损坏/权限问题给出修复命令。

---

## 附：指令 ↔ 阶段 ↔ 门禁对照

| 指令 | 阶段 | 出口门禁 | 默认执行者 | 执行承载（按平台档位） |
|---|---|---|---|---|
| init | — | — | 主控 | 主会话 |
| intake | S0 | G0 | 主控 | 主会话 |
| assess | 预检（FLOW 外，可选） | — | 主控 | 主会话；可派只读调研 |
| design | S1 | G1(人工) | 策划 | 调研子任务 → 执行者 `designer` |
| breakdown | S2A | G2 | 主控 | 主会话（与 `artist` 并行） |
| art | S2B | G2' | 美术 | 执行者 `artist`（与拆单并行） |
| implement | S3 | G3(逐卡) | 程序 ×N | 执行者 `prog-t##` ×N（按 DAG 波次） |
| integrate | S4 | G4 | 程序收口 | 单个执行者（串行收口） |
| delivery | S4/S5 收口 | 交付台账齐 | 主控/程序 | 主会话；可派只读取证 |
| qa | S5 | G5(人工) | QA | 执行者 `qa`（修复卡另派 `prog-t##`） |
| autotest | S5 / BUG 验证 | 证据齐 | QA/主控 | 可派执行者 |
| bug | S5 内循环 | BUG 卡六段 + 状态门禁 | 主控登记 + 修复卡 | 主控登记；修复卡派执行者 |
| quick | 快速通道（FLOW 外） | 准入 + fast.md 完整 | 主控/单执行者 | 主会话 |
| change | 任意 active FLOW | 变更决策门 | 主控 | 主会话；可派影响评估调研 |
| next | 任意（只读） | — | 主控 | 主会话 |
| archive | 收口后（FLOW 外） | 归档门禁 | 主控 | 主会话 |
| retro | S7 | G7 | 主控 | 主会话（数据核对可派调研子任务） |
| lesson | 任意 | 条目格式完整 | 主控 | 主会话 |
| status | 任意 | 有出处 | 主控 | 主会话（大规模检索可派调研子任务） |
| study | SR 支线（FLOW 外） | GS | 主控 + 调研子任务 | 每参考派调研子任务并行拆解；主控收口 |
| digest | 跨 FLOW 归集（FLOW 外） | 守卫绿（集合相等） | 主控 | 主会话；可按域派只读调研子任务 |
| doctor | 任意（只读/安全修复） | 自检有结论 | 主控 | 主会话 |

> **A / B 档**下，标了"执行者 / 调研子任务"的行**默认必须多 agent 执行**
> （multi-agent.md §1 第 5 条）；**C 档**由主控顺序执行并留痕，不算违规。
> 退化单 agent 仅限四种情形且须 timeline 留痕。
