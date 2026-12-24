# CHANGELOG —— 本 skill 自身的修改记录

skill 也是痕迹，一切修改在此登记（追加式，不删改历史条目）。

格式：

```
## [日期] 变更摘要
- 改了什么文件 / 动机（最好链接来源 FLOW 或触发事件）/ 提交人
```

---

## 2026-12-24 新增铁律 4：没有需要确认的就直接执行下去

- **动机**：用户指令「将【如果没有需要我确认的，可以直接执行下去】作为 workflow 里面的规则」；避免 AI 在无待确认事项时反复停下来问"是否继续"，把可连续执行的流程拆成多轮确认。
- **SKILL.md**：§1 核心信念新增「没有要确认的直接执行」一行；§2「三条铁律」升级为「四条铁律」，新增铁律 4（无人工门禁/需求歧义/显式确认门/越界高风险/授权缺失时直接推进后续步骤，确需确认时一次性问全）；§3 硬性禁令新增对应禁令（禁止把"等待用户确认"当默认动作）。
- **命令与规则**：`commands/workflow.md` 通用铁律、`.codebuddy/rules/workflow-first/RULE.mdc` 同步加入该规则，保证任意入口生效。
- 提交人：集成会话（AI）。

## 2026-12-18 v2.1.0 流程编号直观化：全称前缀替代易混淆缩写

- **动机**：原 `WS` / `ST` / `DS` / `D` / `L` / `E` / `R` 等缩写辨识度低、容易混淆，统一改为直观全称前缀。
- **新 ID 体系**：`FLOW-001-<slug>` 工作流、`TASK-###` 任务卡、`BUG-###`、`QA-###` 报告、`DECISION-###` 决策、`AC-n` 验收标准、`LESSON-###` 经验、`STUDY-001-<slug>` 研究单元、`SOURCE-##` 参考条目、`ESSENCE-###` 借鉴条目、`CHANGE-###` 中途变更、`DEFECT-###` QA 缺陷、`QUICK-###-<slug>` 快速通道、`ASSESS-###-<slug>` 预检评估；编号三位递增、不复用。
- **脚本与守卫**：`wf.sh` 自动分配下一个 `FLOW`/`STUDY`/`QUICK` 编号；`index`/`audit` 正则更新；模板占位符与 `delivery-ledger.json` 字段(`flow`) 更新；`check-workflow.mjs` 增加旧编号残留扫描与新 INDEX 表头校验。
- **文档与模板**：全部 active 文档、命令、规则、模板、检查清单、经验库 ID 引用同步更新；工作流 README/项目 CONFIG/DSH 镜像说明更新版本 2.1.0。
- 提交人：集成会话（AI）。

## 2026-12-18 v2.0.0 全面改造：新命令 / 配置 / 状态骨架 / 守卫与缺陷修复

- **动机**：结合当前项目使用方式与 `evolve-workflow-2.0` 对比结论，补齐快速通道、状态引导、变更管理、交付台账、自动验收、归档与自检能力，并修复历史漂移与 Work 自动提交适配问题。
- **新增 8 个命令**：`quick`（准入式局部快车道 + `fast.md`）、`next`（只读状态驱动唯一下一步）、`change`（`CHANGE-###` 快照/影响评估/决策门/回归范围）、`assess`（只读预检评估）、`delivery`（`delivery-ledger.json` + 交付文档）、`autotest`（项目配置自动验收命令留证）、`archive`（已关闭 FLOW 归档）、`doctor`（骨架/模板/配置/脚本/同步自检）。指令总数 14 → 22。
- **缺陷修复**：`workflow.md` 路由表补齐 `study`/`digest`；`init` 模板数量从错误的 10 修正并统一为 20（19 Markdown + 1 JSON）；消除用户级安装描述矛盾；命令模板中的 `<SKILL>` 路径、运行手册路径与提问工具描述统一；INTENT-MAP 依据枚举补齐 `skip`；清理游戏限定措辞与宿主绝对路径残留；`gf.sh` 更名 `wf.sh`（保留兼容转发入口）。
- **配置与适配**：新增 skill 级 `config.yaml`（quick 阈值、迭代/拆单上限、功能开关、门禁默认、提交策略默认、临时目录）；`CONFIG.md` 增补 `workflow_version`/`test_command`/`autotest_command`/`commit_policy`/`temp_dir`/`digest_path`；Work 项目采用 `commit_policy: auto`，`wf.sh audit` 跳过无卡扫描，任务卡记录文件与可得自动提交 sha。
- **状态与交付骨架**：新增 6 份模板（`status.md`、`decision-log.md`、`fast.md`、`change.md`、`delivery-doc.md`、`delivery-ledger.json`）；`wf.sh new` 自动生成 `STATUS.md`/`decision-log.md`/`changes`/`delivery/`；`workflow` FLOW 支持 `changes/`、`delivery/`、`archive/<YYYY>/`。
- **事件状态机与门禁**：`bug` 引入 `INVESTIGATING → ROOT_CAUSE_CONFIRMED → FIXING → VERIFYING → FIXED` 与 `HANDED_OFF` 状态、根因确认门、先复现再验证、调试清理门、close/handoff 门禁。
- **守卫与工程化**：新增 `scripts/check-workflow.mjs`（零依赖 Node 自检：路由/命令集合一致、模板数量一致、断链引用、旧品牌/宿主路径扫描、脚本可用性、项目 `.workflow` 模板与配置检查、可选总账覆盖检查）；`wf.sh` 新增 `quick`/`doctor`，`init` 支持非 git 项目，`audit` 支持归档目录与 commit_policy。
- **文档**：重写 `SKILL.md`/`README.md`，更新 `references/operations.md`（新增 §15–§22 与命令对照）、`trace-spec.md`、`checklists.md`、`pipeline.md` 与相关引用；记录 Work 自动提交与 DSHPlugins 镜像同步约束。
- 提交人：集成会话（AI）。

## 2026-12-18 重命名为 `workflow`：skill / 命令入口 / 规则引用与痕迹目录 `.workflow/`

- **动机**：该流程同时适用于应用与游戏项目，去掉游戏限定命名，统一命名为 `workflow`；痕迹目录改为 `.workflow/`。
- **路径统一**：能力 skill 目录、14 个子指令目录、总入口命令与全部引用统一为 `workflow`（`.codebuddy/skills/workflow/`、`.codebuddy/commands/workflow/`、`.codebuddy/commands/workflow.md`；总入口 `/workflow`，子指令 `/workflow:<指令>`）；项目痕迹目录统一为 `.workflow/`。
- **内容更新**：manifest `name` / SKILL frontmatter `name` 改为 `workflow`，能力描述改为应用 / 游戏通用；全部 agents、commands、rules、references、templates、`gf.sh` 中的路径与文字引用同步替换；`README.md` 与镜像同步脚本同步更新。
- 提交人：集成会话（AI）。

## 2026-12-18 接入适配：本项目（`/root/Work` 工作台）绑定替换与 `.workflow/` 初始化

- **动机**：将 workflow 能力套件接入 `/root/Work` 项目（工作台 Workbench：Node.js ≥20 纯 ESM、零第三方依赖，`server.mjs` + `lib/*.mjs` + `public/*` + `plugins*` + `skills/*.md` + `scripts/check.mjs`），替换原 AIVideoStudio 语境，并遵循项目根 `AGENTS.md`（独立目录、临时文件放 `.tmp/`、不泄露 `.env`、交付更新 README）。
- **agents/**：`prog.md` / `qa.md` / `designer.md` / `artist.md` / `layout-designer.md` 替换为工作台技术栈、目录约定与验证命令（`npm run check:offline`、`node --check`、`public/` 原生前端；无 Vue/CodeGraph/pytest）。
- **rules/**：`external-reference-discipline/RULE.mdc` 改指向 `.workflow/ESSENCE.md` + `STUDY-*`，临时目录改为项目 `.tmp/`；删除 `codegraph-search/RULE.mdc` 与 `commands/codegraph/`（项目未安装 CodeGraph）。
- **SKILL.md / references/operations.md §14 / knowledge/checklists.md / commands/workflow/digest.md**：临时产物目录对齐 `.tmp/session-<日期>/`；digest 事实来源改为工作台目录结构与 `scripts/check.mjs`；去除 AIVideoStudio 专属路径与守卫措辞。
- **scripts/gf.sh**：CRLF 转 LF 并保留可执行权限；已按 `gf.sh init` 初始化项目 `.workflow/` 骨架，并按工作台填写 `CONFIG.md`。
- 提交人：集成会话（AI）。

## 2026-10-22 v1.6.5 新增 `digest` 指令（跨 FLOW 项目全景总账）+ G7 回写检查项（来源 Owner 指令）

- **动机**：Owner 要求「把项目做过的事/参考过的内容/用过的技术整理成一册，后续项目更新时同步更新」。
  盘点发现 INDEX 是扁平流水表、README 停在历史里程碑（本项目 README 停在 M5，与 INDEX 差 40+ FLOW）、
  spec/ESSENCE/PROJECTS 各守单一真源——缺一册跨域视图，人与 AI 都要反复检索拼全貌，
  且极易把旧 README 当现状引用。属能力缺口，按 workflow-first 纪律走「扩 skill」而非例外直做。
- **SKILL.md §6**：路由表新增 `digest` 一行（FLOW 外、主控独占，可按域派只读调研子任务）。
- **references/operations.md**：新增 §14 `digest` runbook——五类事实来源与优先级、四域归集
  （做过什么/参考过什么/用了什么技术/现状）、"写指针不写正文"、同步义务与守卫要求、
  分卷与冲突处置；头部指令数 13→14；附表补 `digest` 行。
- **references/knowledge/checklists.md**：G7 新增「全景总账已回写 + 守卫绿」检查项。
- **manifest.json**：version 1.5.1 → 1.6.5（顺带纠正此前版本号未随 CHANGELOG 更新）。
- 提交人：主控（abczhou）。

## 2026-10-22 v1.6.4 经验回流：LESSON-031/LESSON-032 入库 + G1 横切面契约核对检查项（来源 FLOW-001-canvas-flow-map G5 复盘）

- **动机**：canvas-flow-map 收口复盘——设计明确裁定的 localStorage 折叠偏好与 console.warn 环告警，
  S4 集成期才撞 M4 前端契约测试 3 红（后经 minimax-integration TASK-011 段B d25d901 跨 FLOW 修清）；
  同 FLOW 三起异步成员静默事件（prog-t02/qa/qa2）沉淀出可执行的监控阈值与接管纪律。
- **references/knowledge/lessons.md**：新增 LESSON-031（设计期横切面契约核对）、LESSON-032（异步成员静默监控与
  接管纪律）；索引表补记 LESSON-030 行（上轮入库时索引遗漏）。
- **references/knowledge/checklists.md**：G1 新增「横切面契约核对」检查项（LESSON-031）。
- 提交人：主控（abczhou）。

## 2026-10-19 v1.6.3 经验回流：LESSON-030 入库 + G2 契约双向对齐检查项（来源 FLOW-001-prompt-reference G7 复盘 / BUG-001）

- **动机**：TASK-005（契约先行）与 TASK-003（实现扩展 target 族）两卡各自收割全绿，但前端从未回改传参，
  后端相关性推荐成死代码路径，AC-3 在真实 UI 动线不可达（QA-001 打回 → TASK-009 修复 → QA-002 通过）。
  跨卡接口缝在单卡验收视野外——「向后兼容的扩展」缺了消费侧等于隐形功能缺失。
- **references/knowledge/lessons.md**：新增 LESSON-030（契约双向对齐：实现侧扩展跨卡契约必须回改消费侧）。
- **references/knowledge/checklists.md**：G2 新增「契约双向对齐责任」检查项（LESSON-030）。
- 提交人：主控（abczhou）。

## 2026-10-17 v1.6.2 纪律修订：新增文件「先理清定义再规范落位」+ shell 重定向路径规则（来源 Owner 指令 / j1 逃逸案例）

- **动机**：临时脚本在规范位（runtime/tmp/session-20261017/），但其 stdout 重定向按 shell CWD
  （仓库根）解析，调试残留 `j1` 落在仓库根。既有"一次性产物"禁令只管主动创建的文件，
  卫生守卫窄列拦不住未知命名，收口自查当轮也未执行——三道防线全漏。
  Owner 指令：「定义到 workflow 中，新增文件需要先理清楚定义，并规范到存放目录」。
- **SKILL.md §3**：新增硬性禁令「无定义落盘」——新增文件前先答三问（是什么 / 活多久 / 归哪个目录）
  再对号入座；重定向 / Out-File / tee 相对路径按 shell 当前目录解析，一次性输出必须绝对路径指向
  目标目录或先进入目标目录再执行；落盘命令执行后当场核 `git status` 落点。
- **references/knowledge/lessons.md**：新增 LESSON-029（含规范落位映射与三问清单）。
- 提交人：主控（abczhou）。

## 2026-10-17 v1.6.1 机械守卫：UI 布局巡检 + 视觉验收清单（来源 FLOW-001-overview-missing-nav BUG-004 / Owner 反馈「按流程应该沉淀，怎么一直在犯」）

- **动机**：四轮 BUG 均由 Owner 真机暴露、主控走查全绿——布局类缺陷对文本断言全盲；
  教训只沉淀成文未机械化（P-024 同族元错误再犯）。
- **references/knowledge/checklists.md**：新增「UI 视觉验收速查」类目清单（塌陷/溢出/对齐/
  极端数据/断言纪律）；G3 增「UI 卡验收含布局级断言或截图留痕」；G5 增「UI 改动须跑布局机械巡检」。
- **项目 tools/ui_layout_audit.py + ui_layout_audit.js + ui_layout_audit_setup.js**
  （随项目痕迹提交）：playwright-cli 批量布局巡检守卫（竖排塌陷/横向溢出检测，
  5 视图 preset，mock 极端数据压测，可 --views 扩展）。
- 提交人：主控（abczhou）。

## 2026-10-17 v1.6.0 流程修订：bug 指令增设难度分档（S 档快车道）（来源 FLOW-001-overview-missing-nav BUG-004 / Owner 反馈）

- **动机**：简单 BUG（10 行 CSS 布局修复）走完整五步闭环，流程搬运耗时为修复本身十余倍；
  Owner 反馈「简单 BUG 应简化步骤，只留关键的，不用完全从头走一次」。
- **references/operations.md**：§9 新增步骤 2.5「难度分档」——根因坐实 + ≤1 文件 ≤20 行 +
  无设计变更 + touches-files 独占 + 验证手段现成，五条全满足走 S 档快车道
  （主控直修、不开修复卡、BUG 卡一次写完、单笔 `[FLOW][hotfix][BUG-###]` 提交）；
  **验证底线不省**（六段完整/回归/根因分类/回流判定）；判档拿不准按全流程，修崩即升档。
- **项目 .workflow/LESSONS.md** 同步入库 P-025（随项目痕迹提交）。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.7 经验回流：LESSON-028 补充案例（来源 FLOW-001-test-hermetic-datadir G7 复盘）

- **动机**：BUG-006 根治卡收割期，全量门禁两轮撞并行会话 minimax 家族中间态（单文件复跑自愈、
  终轮 0 failed）——"并行 mid-state 干扰全量判读"与 LESSON-028 主条同族，按"同义不开条"追加补充案例。
- **knowledge/lessons.md**：LESSON-028 追加对策⑥⑦（全量门前核对树在动因素；失败文件落他方活跃
  触碰面先单文件复跑归因，不把他人中间态记进本 FLOW 账）。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.6 经验回流：LESSON-028 入库 + G5 映射（来源 FLOW-001-turnaround-finalize G7 复盘 / BUG-006）

- **动机**：W1 收割全量 30 failed 经逐文件对账 + 全帧 traceback 归因，实为既有测试隔离缺陷被
  运行期数据变化触发（conftest 后置环境变量救不了导入期解析的全局 DATA_DIR），与本轮两卡零关联——
  "全量 X failed"的归因判定过程本身值得沉淀为流程纪律。
- **knowledge/lessons.md**：追加 LESSON-028（全量失败先逐文件对账归因再判「新增」：`-rf` 实取清单、
  单文件计数闭合、抽例 traceback 定触发者、归因到改动导入/调用链才可判无关）。
- **knowledge/checklists.md**：G5 新增 LESSON-028 归因对账检查项。
- **注**：CHANGELOG 中 v1.5.4 双条目重号（本条上方 LESSON-026 补充案例条与 legacy-align LESSON-027 条）系
  并行会话后提交未让号所致，按"不改写历史条目"纪律保留原样，仅此备注登记。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.5 严格要求升格：一次性产物硬性禁令 + G3 归位检查项（Owner 指令）

- **动机**：仓库根一次性产物同族三犯（9-30 `.pytest_t*` → 10-16 `flow-entry*.yaml` → 10-16
  `.pytest-tmp-*`）后 Owner 指令「多次出现了，增加严格要求」——把 LESSON-026 对策从"守卫兜底"
  升格为"禁令 + 门禁"双层强制。
- **SKILL.md**：§3 硬性禁令新增"禁止一次性产物落仓库根 / runtime 根"条（收口自查 `git status`
  零 untracked 噪音；已知肇事模式由仓库卫生守卫机械拦截）。
- **knowledge/checklists.md**：G3 新增"一次性产物已归位（LESSON-026）"检查项。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.4 经验回流：LESSON-026 补充案例（来源 FLOW-001-root-artifact-hygiene / BUG-001）

- **动机**：同族问题第三次失守（playwright-cli 走查 ARIA 快照落仓库根，git untracked 噪音），
  根因=流程，按 BUG 强制回流点在 LESSON-026 追加补充案例（一坑一条，不开新条）。
- **knowledge/lessons.md**：LESSON-026 追加补充案例（对策⑤走查产物即移 session tmp + ⑥仓库根卫生
  测试机械兜底，与 conftest basetemp 参数面守卫互补）。
- **注**：manifest.json 版本号本轮未同步（该文件正被并行会话编辑中，避免并发冲突；随下次
  skill 变更一并补）。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.3 经验回流：LESSON-026 入库（来源 FLOW-001-pytest-tmp-cleanup / BUG-001）

- **动机**：仓库根 `.pytest-tmp*` 临时目录两次失守（9-30 drama-skills-absorb、10-16 turnaround-multistate TASK-006），根因=流程（只登记根治建议未落 enforcement），按 BUG 强制回流点入库。
- **knowledge/lessons.md**：追加 LESSON-026（pytest 临时目录走系统 temp 或唯一规范位 `/.pytest-tmp/`；仓库根自造 basetemp 由 conftest 机械守卫 UsageError 拦截；gitignore 不兜底违规变体）。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.4 经验回流：LESSON-027 入库 + G5 映射（来源 FLOW-001-turnaround-legacy-align）

- **动机**：该 FLOW TASK-003/TASK-005 生命周期样例实测证明"协议文本单测全绿 ≠ 模型遵从"（真实模型暴露三层不遵从 + temperature 波动），实测方法论（内存库直调零落库、断言独立、如实分级）值得固化为通用经验。
- **knowledge/lessons.md**：追加 LESSON-027（提示词协议的模型遵从性必须真实模型实测：单测只验文本存在）。
- **knowledge/checklists.md**：G5 新增"提示词协议类交付须真实模型遵从性实测"检查项（LESSON-027，不涉及则 N/A）。
- **编号说明**：本条原编 v1.5.3/LESSON-026 与并发会话 FLOW-001-pytest-tmp-cleanup 撞号（其先合入），按"永不复用、先到先得"改 v1.5.4/LESSON-027。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.2 经验回流：LESSON-023/024/025 入库 + 门禁映射（来源 FLOW-001-turnaround-multistate）

- **动机**：该 FLOW G7 复盘（三问 + BUG-001~004 全"设计"根因的分析）产出 3 条通用经验，按回流判定入库。
- **knowledge/lessons.md**：追加 LESSON-023（一致性锚必须拆「身份不变项/生命周期可变项」——锚定类设计的同构盲区）、
  LESSON-024（"产物生成"类验收必须含"界面可见产物"展示断言——只验数据层不验用户层=交付半条链路）、
  LESSON-025（改后端 domain/api 合入后必须重启服务进程再验收——"改了没生效"第一嫌疑是进程代码版本）。
- **knowledge/checklists.md**：G1 新增一致性锚不变项/可变项拆分检查项（LESSON-023，不涉及则 N/A）；
  G5 新增产物可见性人工核验项（LESSON-024）与"后端改动合入后进程已重启"检查项（LESSON-025，无后端改动则 N/A）。
- 提交人：主控（abczhou）。

## 2026-10-16 v1.5.1 全流程二次审计：模板联动补齐 + 实践收编 + 经验→门禁映射

- **动机**：用户指令「再详细审视一下全流程，看下是否还有遗漏或者缺失部分」。按需求形态覆盖 /
  阶段衔接 / 痕迹规范 / 门禁↔经验映射 / 工具支撑 / 实践收编六维过完全库，发现 12 处缺口
  （其中 2 处为 v1.5.0 自己的半截联动）。
- **v1.5.0 半截联动（必修）**：operations §2 引用了 intake"关联借鉴库"栏、S1 步骤 3 与 G1
  引用了"借鉴与对齐"节，但两个模板都没有对应落点——执行者必然漏写。
  - **templates/intake.md**：新增「关联借鉴库」栏（ESSENCE 检索结论 + 附带参考原样登记）。
  - **templates/design-doc.md**：新增「§2.1 借鉴与对齐」子节（借什么/风格翻译/规范对齐/来源；
    作子节避免重排编号——G2' 引用的"01-design.md §10 性能预算"不能漂移）。
- **经验→门禁映射缺口**：LESSON-010/LESSON-011/LESSON-012/LESSON-013（复用准入 / 绕过校验补红线 / 契约同步）
  与 LESSON-020（隔次崩先重跑再归因）均为通用条目但未映射到门禁清单——
  **checklists.md**：G3 新增"实现期纪律自检"项（LESSON-010/LESSON-011/LESSON-012/LESSON-013，不涉及则 N/A）；
  G5 新增"失败/异常先重跑再归因"（LESSON-020）；G0 新增借鉴库查重项（与 S0 步骤 5 对齐）。
- **实践收编（规范落后于实际用法）**：
  - **trace-spec.md §3**：ID 表新增 `DEFECT-###`（QA 报告内轻量缺陷/裁决，先例
    FLOW-001-pipeline-automation QA-001；需修复闭环的升级 BUG-###，两者不混用）；
    §1 目录树与 §7 收编**系列复盘**根级文件 `RETRO-yyyymmdd-slug.md`（先例
    RETRO-20261014-dramaclaw-series.md；存档≠入库 LESSON-021）；新增 **E ↔ lessons 联动规则**
    （借鉴落地后踩坑，lesson 来源回指 ESSENCE-###，两库双向可查）。
  - **lessons.md** 写入规则：合法来源扩展为 FLOW/BUG/复盘/STUDY-.../SOURCE-##/ESSENCE-###。
- **检索与编排缺口**：**operations.md** 开头通用前置补 study 例外（其无 FLOW 前置）；
  §12 检索 ID 列表补 STUDY/E。**roles.md** 交接契约总表补 STUDY 文件与 ESSENCE.md 两行（生产者/消费者）。
  **multi-agent.md** §3 调度图补 study 支线注（每参考一个调研子代理、编号仍主控独占）。
- **工具缺口**：**gf.sh** init 生成的 INDEX 骨架此前缺 STUDY 表段（新项目不完整），已补。
- **项目级同步**：AIVideoStudio `.workflow/.templates/` 复制更新后的 intake.md / design-doc.md
  （v1.5.0 的 4 个 study 模板上一轮已同步）。
- **manifest.json**：1.5.0 → 1.5.1。
- 提交人：主控（触发：用户指令「再详细审视一下全流程，看下是否还有遗漏或者缺失部分」）

---

## 2026-10-16 v1.5.0 新增 `study` 拆解借鉴支线（第 13 个指令 + GS 门禁 + 借鉴库）

- **动机**：用户指令「流程里面是不是少了，将外部项目进行拆解分析借鉴，详细了解后，将精华接入到
  当前项目的流程……一次性可能给出多个参考，还需要归类、分析、收集、对比、沉淀、借鉴」。
  排查确认：skill 原文只有 S2B 一句"竞品截图当风格基准"，S1 现状调研只覆盖本项目存量代码；
  而项目实践已有 7 个对标型 FLOW（higgsfield-benchmark / drama-skills-absorb / dramaclaw 系列）在
  硬套 feature FLOW 干这件事——无标准拆解模板、精华散落各 FLOW 目录不可复用、
  "参考≠模板"红线只存在于平台记忆。借鉴库是**资产**（跨 FLOW 复用），FLOW 是**交付**，生命周期不同。
- **SKILL.md**：描述加拆解借鉴触发场景；§3 禁令新增「禁止外部参考不经拆解/校准直接当设计输入」；
  §4 流程图加 S-R 支线 + 定位说明；§6 路由表加 `study` 行（12→13 指令）；§7 目录契约加
  ESSENCE.md 与 STUDY 目录；§9 模板数 10→14。
- **pipeline.md**：速查表加 SR 支线行；S0 步骤 5/7 加借鉴库查重与外部参考登记；
  S1 步骤重排 13→14（新增"借鉴检索"步）；新增 S-R 支线章节（六动作落点 + 为何单独成线）。
- **operations.md**：新增 §13 `study` runbook（六步 / 多 agent 派发 / GS 判定 / 错误处理）；
  §1 init 产物加 ESSENCE.md；§2 intake 加外部参考登记联动；§3 design 加借鉴检索步骤；
  尾部对照表加 study 行；标题 12→13。
- **trace-spec.md**：§1 目录树加 STUDY 单元与 ESSENCE.md；§3 ID 表加 STUDY-xxx / SOURCE-## / ESSENCE-###
  （unavailable/rejected 同样占号）；§7 INDEX 加 STUDY 注册表；§8 检索配方加借鉴库检索。
- **knowledge/checklists.md**：新增 **GS 研究拆解完成清单**（6 项，含出处强制与不借鉴项登记）；
  G1 新增"借鉴与对齐"检查项（引用 ESSENCE-### 须完成风格翻译 + 规范对齐校准）。
- **knowledge/lessons.md**：新增 **LESSON-022**（外部内容是「参考」不是「模板」：接入前必须
  风格翻译 + 规范对齐，禁止整段照抄；来源 FLOW-001-drama-skills-absorb 实践 +
  用户 2026-10-12 指令），索引同步。
- **templates/**：新增 4 个模板——study-sources（收集）/ study-analysis（单参考拆解）/
  study-comparison（归类+对比矩阵）/ study-essence（本轮提炼清单，含不借鉴项登记）。
- **scripts/gf.sh**：init 增写 ESSENCE.md 骨架（条目格式内嵌）；新增 `study` 子命令
  （st_scaffold 创建 STUDY 骨架）；`index` 子命令兼容 STUDY 目录核对（正则 `(FLOW|STUDY)-`）。
- **commands/workflow/study.md**：新增斜杠命令薄包装（13 个命令文件齐）。
- **manifest.json**：1.4.1 → 1.5.0，description / whenToUse 同步。
- 提交人：主控（触发：用户指令「流程少了外部项目拆解分析借鉴……需要归类、分析、收集、对比、沉淀、借鉴」）

---

## 2026-10-15 v1.4.1 任务完成后自动提交并推送

- **动机**：用户指令「增加任务完成后，自动进行提交并推送」——原流程只约定"卡完成提交"，
  推送依赖手动提醒，远端滞后导致并行协作基于旧基线、进展不可见。
- **SKILL.md**：铁律 1 补「任务完成即自动提交并推送」（G3 过即 commit + push、
  被拒 `git pull --rebase` 重推、禁 force、无远端记 timeline 跳过）。
- **pipeline.md**：S3 单卡流程步骤 5 升级为「提交并推送」（含冲突处理与无远端处理）；
  步骤 7 补置 `done` 时痕迹回填（.workflow/）一并提交推送。
- **operations.md**：implement 步骤 1 措辞同步、新增第 5 条（完成即自动 commit + push、
  主控收割核对 `git status -sb` 无 ahead）；integrate / bug 的提交处补自动推送引用。
- **multi-agent.md**：模板 A 边界加「卡完成汇报前必须 commit 并 push」、
  产出要求加「汇报附 commit hash 与推送结果」；§2.5.4 收割纪律补置 `done` 前核对推送、漏推补推。
- **trace-spec.md**：§4 关联约定表新增「推送」行（时机 / 冲突处理 / 示例命令）。
- **manifest.json**：1.4.0 → 1.4.1。
- 提交人：主控（触发：用户指令）

---

## 2026-09-29 v1.2.0 接入 CodeBuddy 原生多 agent：能多 agent 执行的都多 agent 执行

- **动机**：用户指令「对技能 workflow 增加在 CodeBuddy 中多 agent 的能力，
  能多 agent 执行的都多 agent 执行」。原 multi-agent.md 只有抽象编排原则，未绑定 CodeBuddy
  的原生多 agent 工具族，实际执行容易退化为主控单会话串行包办。
- **multi-agent.md**（核心重构，原 §2–§7 顺移为 §3–§8）：
  - §1 新增第 5 条**多 agent 优先原则**：凡调度图并行点、凡 runbook 标"默认多 agent"的指令
    必须多 agent 执行；仅"工具不可用 / FLOW 无可并行点 / 用户明确要求 / 任务强制串行"四种情形
    允许退化单 agent，且须 timeline 记录原因。
  - 新增 §2 **CodeBuddy 多 agent 执行机制**：同步子代理（只读调研）vs 异步团队成员（写文件任务）
    的选型口诀「只读用同步，落盘用团队；调研先行，派发在后」；角色映射表（designer / prog-t## /
    artist / qa，团队名=FLOW-ID、成员名=角色-卡号、mode 与 max_turns 约定）；通信协议表
    （派发/汇报/请示/广播/计划审批/关闭/销团，澄清链集中提问）；收割纪律
    （**spawn 回执 ≠ 完成**、核验必须打开产出文件比对验收标准）；团队生命周期
    （开团→spawn→收割→shutdown→respawn 复用→销团）。
  - §4 派发模板拆为模板 A（团队成员）与模板 B（同步子代理调研）。
  - §6 失败处理新增两行：成员无响应 → shutdown 后 respawn 同名成员；spawn 失败 /
    环境无可写 subagent → 按第 5 条退化并留痕，禁止硬派只读 agent 做写任务。
- **SKILL.md**：核心信念表新增「能并行就并行」；§5 角色表加"CodeBuddy 承载"列并补
  多 agent 默认规则段；§6 路由表"可派发子 agent"列升级为"CodeBuddy 多 agent 执行（默认）"
  （design / art / implement / integrate / qa / bug 六指令默认派发；init / intake / breakdown /
  retro / lesson / status 主控独占，其中 breakdown 与 artist 并行、retro / status 可派同步子代理）；
  §3 禁令与 §9 索引的章节引用同步。
- **operations.md**：design / art / implement / integrate / qa 五个 runbook 的派发说明改为具体
  CodeBuddy 操作（先同步子代理调研再 spawn designer；G1 过即 spawn artist 与拆单并行；
  prog-t## 按 DAG 波次 ×N；单成员串行收口；qa 成员 + 修复 prog 双路）；bug 修复步骤与
  retro 数据核对补多 agent说明；尾部对照表新增"CodeBuddy 承载"列并附退化规则脚注。
- **roles.md**：开头补 CodeBuddy 承载说明（主控=main 主会话、角色=异步团队成员、调研=同步子代理）；
  通用守则新增成员行为两条（先读派发必读清单再动手、汇报必须落文件、不各自向用户发问）；
  主控资深准则新增「多 agent 优先 + spawn 回执 ≠ 完成」。
- **pipeline.md**：阶段速查表"可并行"列升级为"可并行（CodeBuddy 默认多 agent）"并逐行标注承载；
  S1 调研步骤改为派同步子代理（结论注入 designer 派发词）；S3 并行规则改为 spawn prog-t## 并行。
- **章节引用联动**（multi-agent.md 冲突规则 §4→§5）：SKILL.md 硬性禁令、operations.md §6、
  pipeline.md S3，共 3 处全部修正。
- **README.md**：多 agent 说明更新为"默认派发为 CodeBuddy 原生异步团队成员、只读调研走同步子代理"。
- 提交人：主控（触发：用户指令「增加在 CodeBuddy 中多 agent 的能力，能多 agent 执行的都多 agent 执行」）

---

## 2026-09-29 v1.2.1 并发写同一文件的正确性保障（四道防线）

- **动机**：用户反馈「多 agent 同时修改同一个文件时，需要保证文件的正确性」。
  v1.2.0 只做了**预防**（派发前 touches-files 互斥检查），没有回答"多个 agent 确实要写
  同一文件时怎么保证不出错"——这是多 agent 落地后必然遇到的真实场景。
- **multi-agent.md §5 冲突规则**重写为完整保障体系（§5.1–§5.5）：
  - 开篇明示**前提认识**：CodeBuddy 团队成员是**约定级**并发，无系统级文件锁，
    因此默认"不并发写"，并发写是例外而非常态。
  - §5.1 防线零：派发前互斥检查 + 区分独占文件 / 共享文件（owner 标注）。
  - **§5.2 四道防线**（核心，缺一不可，缺则退回串行）：① 主控划定互不重叠的**可写区段**
    （其余只读）；② **只追加不重排**（禁整文件重写/格式化/换行符统一/跨区移动）；
    ③ **写前重读**磁盘最新内容（禁止基于派发快照改文件）+ 改完复核自己那段 diff；
    ④ **版本控制兜底**：`git diff <文件>` 提交前自检、撞车以先提交者为准、被吞改动用 git 找回
    （禁止凭记忆重写）。
  - §5.3 追加式文件并发三条：**ID 取号主控独占**（TASK-###/BUG-###/DECISION-xxx/LESSON-xxx，防两人同时"最大+1"撞号）、
    只许尾部追加、格式与署名一致。
  - §5.4 运行中越界 / 已发生覆盖 / 冲突隐患的处置（发现隐患立即停手报主控，不自行顺手合并）。
  - §5.5 独占文件清单与任务板锁、美术回流。
- **SKILL.md**：硬性禁令第 3 条由"禁止两个并行任务修改同一文件"改为
  "禁止**无保障地**并发修改同一文件"——互斥检查（§5.1）与四道防线（§5.2）并列，
  措辞不再与实际允许的受控并发写相矛盾。
- **roles.md**：通用守则新增两条（写前重读 + 只改授权区段 + 提交前 diff 自检；编号由主控独占）；
  程序角色禁做新增三项（基于派发快照改文件 / 并发写不套防线 / 自行取号）。
- **operations.md**：`breakdown` 步骤 3 要求并行组内共享文件须标注可写区段与 owner；
  `implement` 新增步骤 3「并发写保护」（逐文件执行四道防线），原范围纪律顺延为 4。
- **checklists.md**：G2 新增"共享文件已划分区段并标注 owner"；G3 新增"并发写同文件已按四道防线
  执行、确认无覆盖他人改动"（均为无共享时 N/A）。
- **lessons.md**：新增 **LESSON-009**（并发写同一文件：写前重读 + 分区 + diff 自检），索引表同步。
- **manifest.json**：1.2.0 → 1.2.1。
- 提交人：主控（触发：用户反馈「多 agent 同时修改同一文件需保证正确性」）

---

## 2026-09-29 v1.2.2 路径去硬编码：明确"项目级 / 用户级"共存规则

- **动机**：用户反馈「技能里多次提到根目录是 `C:/Users/abczhou/.codebuddy/skills/workflow`，
  但我已经放在当前项目下了，应该用项目下的」。排查结论：
  - 全文检索确认**两份 skill 内均无硬编码绝对路径**（`C:/Users` / `~/` 零命中），
    所以问题不在文件内容，而在**两处同名共存** + 文档里过时的安装路径。
  - 现状：用户级 `~/.codebuddy/skills/workflow` = **v1.1.0（旧）**，
    项目级 `<项目根>/.codebuddy/skills/workflow` = **v1.2.1（新）**；
    本次会话加载的 base directory 是项目级，改动生效无误。
- **README.md**：安装章节 `~/.workbuddy/skills/`、`.workbuddy/skills` 更正为 CodeBuddy 实际的
  `.codebuddy/skills/`；新增「安装位置与优先级」小节——声明内部不写死绝对路径（`\<skill\>` 占位符），
  说明项目级 / 用户级差异、**两处同名的版本分裂风险**、以及"改了不生效先怀疑加载的是另一份"的排查法。
- **SKILL.md**：§9 参考文件索引前加"路径约定"块——所有 reference 路径相对实际加载目录，
  以当前会话 base directory 为准。
- **manifest.json**：1.2.1 → 1.2.2。
- 提交人：主控（触发：用户反馈路径指向用户级而非项目级）

---

## 2026-09-29 v1.2.3 明确"同一项目内项目级优先"的加载优先级

- **动机**：用户在选择同步方案时补充要求「将项目级复制到用户级，保持一致，
  同时**当前项目内以项目级优先**」。v1.2.2 只说明了"两处同名的风险"，未定优先级。
- **README.md**：「安装位置与优先级」新增**优先级约定**——同一项目内两份并存时以项目级为准
  （随仓库走、代表本项目版本），用户级仅作其他项目兜底，两处必须保持版本一致。
- **SKILL.md**：§9 路径约定块补充同一优先级规则（项目级 > 用户级），
  并保留"实际生效者以当前会话 base directory 为准"的排查提示。
- **manifest.json**：1.2.2 → 1.2.3。
- 提交人：主控（触发：用户补充「当前项目内以项目级优先」）

---

## 2026-09-29 v1.3.0 多 agent 执行改为平台自适应（解除 CodeBuddy 绑定）

- **动机**：用户反馈「这个 skill 不止 `.codebuddy`，还有 workbuddy、deepseekharness、hermes、
  openclaw 都会使用，应该基于平台自动抉择」。v1.2.x 把 CodeBuddy 的 `task` / `send_message` /
  team 机制直接写进 §2，换平台就会失效或误导执行者。
- **multi-agent.md §2 重构为「平台自适应」**（核心）：
  - §2.1 第一原则：**契约跨平台一致（都走文件），实现按平台能力抉择**，不写死平台。
  - §2.2 **平台探测三档**：A 团队模式（具名 / 长期存活 / 可互通信）、B 子代理模式
    （一次性派发、仅文件交接）、C 单 agent（无派发能力）。
    **判据是实际可用工具，不是平台名**；结果记 timeline；与档案冲突时以实测为准。
  - §2.3 **档位 → 执行映射表**：角色任务 / 只读调研 / 交接通道 / 派发词自包含度 / 收割 /
    追问 / 并行度上限；并点明 B 档与 A 档的关键差异——**B 档无消息通道，一切只能落文件，
    派发词必须一次写到底**（无法中途追问）。
  - §2.4 **平台能力档案**（提示，非判据）：CodeBuddy = A；WorkBuddy / deepseekharness /
    hermes / openclaw / DSH = 待探测，按 §2.2 实测，跑通后回补档案并登记。
  - §2.5 CodeBuddy 下沉为 **A 档参考实现**（原 2.1–2.5 顺移为 2.5.1–2.5.5），
    注明"其他 A 档平台照搬协议与纪律，只换工具名"。
  - 标题、§1 总则第 5 条、§3 调度图（注明按 A 档标注及 B/C 档读法）、§6 失败表、
    §7 方案审批、§8 一人多角 全部改为平台无关表述。
- **引用修正**：原"收割纪律 §2.4" → **§2.5.4**（operations.md §6、pipeline.md S3、
  roles.md 主控准则，共 3 处）；multi-agent.md 内部 §2.3–2.4 → §2.5.3–2.5.4。
- **SKILL.md**：信念"能并行就并行"改为平台自适应；§5 角色表列"CodeBuddy 承载" →
  "执行承载（按平台档位）"，默认规则段改为先探测档位（C 档顺序执行不算违规）；
  §6 路由表列名与值同步（"团队成员"→"执行者"、"同步子代理"→"调研子任务"）。
- **roles.md**：开头承载说明与通用守则改为平台无关（A 档成员 / B 档子代理 / C 档主控扮演）。
- **operations.md**：文件头新增"关于『派发』的平台差异"——A/B/C 档如何解读
  "spawn 团队成员 / mode=xxx"，角色名跨平台不变。
- **README.md**：安装章节新增多平台说明（各平台技能目录；skill 内容无需改动，能力自动探测）。
- **manifest.json**：1.2.3 → 1.3.0。
- 提交人：主控（触发：用户反馈「多平台使用，应基于平台自动抉择」）

---

## 2026-09-30 v1.3.1 成员复用纪律：团队与成员不按卡号无限扩张

- **动机**：用户反馈「teams 应该是可以复用的，不要无序扩张」——实测 FLOW-001-drama-skills-absorb
  按"一卡一成员"派发，单个 FLOW 长出 18 个成员（16 个已完成闲置 / 2 个在跑），W3 再拆单还会继续涨。
  v1.3.0 只写了"按波次 spawn **或**复用"，没有判据与硬约束，实际执行一律退化成"按卡 spawn"。
- **multi-agent.md**（核心）：
  - §1 第 4 条粒度原则澄清：一个子 agent **同一时刻**只做一张卡（禁跨卡操作），
    但**同一成员可以串行承接多张卡**——消除"一卡一人"的误读来源。
  - 新增 **§2.5.2.1 成员复用纪律**（A 档硬约束 6 条）：一个 FLOW 一个团队；成员按角色固定
    （角色池 ≤6，`prog-t##` 的卡号只标识首张卡）；派发前先查空闲成员 → `send_message` 派新卡；
    **并行度决定成员数，卡数不决定成员数**；串行卡 / 跨波次卡 / BUG 修复卡一律复用；
    卡号仍是任务标识（回溯靠任务板"执行者"字段）；已完成成员会话留作审计，不删不重建团队。
  - §2.5.5 生命周期：下一阶段**优先复用存活成员**，仅并行度确实需要时才 spawn 新成员。
- **SKILL.md**：§3 硬性禁令新增「禁止按卡号无限扩张团队成员」；§5 程序角色承载列改为
  "按并行度 spawn，后续卡复用"。
- **operations.md**：指令↔阶段↔门禁对照表 `implement` 行同步该措辞。
- **lessons.md**：新增 **LESSON-014**（团队与成员是可复用资源，禁止按卡号无限 spawn），
  并补登索引中遗漏的 LESSON-010～LESSON-013 四条。
- **manifest.json**：1.3.0 → 1.3.1。
- 提交人：主控（触发：用户反馈「teams 应该是可以复用的，不要无序扩张」，实测 FLOW 为
  FLOW-001-drama-skills-absorb）

---

## 2026-09-30 v1.3.2 成员数模型修正：职能 × 并行槽位（不是每职能固定 1 人）

- **动机**：v1.3.1 写入的"角色池 ≤6 / 按角色固定"被用户指出**矫枉过正**——
  「并不是说一定是职能+1 个成员，而是职能+适配的成员数；程序可以 3 个人同步开发；
  前端和后端那么应该是 2 个程序；如果这两个程序在做其他内容，那么应该新开两个；
  如果没有做其它的属于空闲状态，可以直接给他们派发任务」。
  即：成员数应当**随并行需求浮动**，v1.3.1 的"角色池固定"会人为压制合法并行度。
- **multi-agent.md §2.5.2.1** 重写为**槽位模型**：
  - 定义：按职能分池（程序侧按领域细分，领域以 touches-files 互斥为准）；
    每池槽位数 **N = 该职能当前波次需要并行的卡数**（按需浮动，受并行度上限与互斥约束）。
  - **派发三态判据表**（顺序不可颠倒）：① 有空闲成员 → 复用（`send_message` 派新卡）；
    ② 全忙 ∧ 成员数 < N → 新增成员（开新槽）；③ 全忙 ∧ 已达 N → 排队或降并行度串行。
  - **回收**：卡 done 且无后续 / 长期空闲 → `shutdown` 释放槽位（不养闲成员）；
    回收只释放活跃槽位，**不删会话历史**。
  - **禁止项不变**：按卡号一一对应 spawn；为"看起来整齐"销团重建。
  - 附用户口径示例（程序 3 槽 / 前端+后端 2 槽 / 忙则扩 / 闲则复用）。
- **SKILL.md**：§3 禁令措辞改为「成员数 = 职能 × 并行槽位：闲则复用、忙则扩、达上限排队、完则回收」。
- **lessons.md**：LESSON-014 追加「补充（2026-09-30）」——判据口诀**忙则扩、闲则复用、完则回收**，
  上限是并行度 N，既不是卡数也不是常数 1。
- **manifest.json**：1.3.1 → 1.3.2。
- 提交人：主控（触发：用户澄清「职能 + 适配的成员数，不要无限扩张」，实测 FLOW 为
  FLOW-001-drama-skills-absorb）

---

## 2026-10-15 v1.4.0 流程审查优化：未落盘根因收敛（沉淀双轨规则 + 收口防线）

- **动机**：用户指令「检查之前未落盘原因，是否需要优化流程」。审查 2026-10-15 沉淀补账暴露的
  四类未落盘现象（经验只进平台记忆未入库 / 3 条无卡提交 / 15 个收口 FLOW 缺 retro / INDEX 状态漂移），
  归因为两个根因簇：①**沉淀双轨无收敛规则**（memory 低成本出口旁路了 lesson 入库；
  系列复盘"存档≠入库"）；②**收口/提交无防线**（铁律 1 无提交时刻 enforcement；收口无动作清单；
  小型 FLOW 无轻量 retro 路径导致"太重→全跳"）。
- **SKILL.md §8**：经验沉淀规则新增第 3 条——平台记忆是草稿区不是终点（memory → lessons 单向收敛；
  系列复盘教训逐条入库判定）。
- **operations.md**：§10 新增**轻量复盘变体**（总卡数 ≤2 且无 open BUG：§1/§4 两节必填，数据可 N/A，
  轻量 ≠ 跳过）与**收口动作清单 5 步**（retro 存在 / INDEX 行同步 / timeline 收口条 / memory 搬运核对 /
  系列复盘逐条入库；收口提交缺 INDEX 更新 = 没收口）；§11 新增第 0 步"先查草稿区"。
- **checklists.md G7**：新增 3 个核对项（INDEX 行同步 / memory 搬运与系列复盘逐条判定 /
  `gf.sh audit` 零缺口）。
- **trace-spec.md §4.1**：新增**提交前缀机器防线**——`.git/hooks/commit-msg` 片段
  （拦无 `[FLOW-`/流程标签前缀的提交，本地生效不随 clone 传播）+ `gf.sh audit` 定期扫描 +
  追溯登记范式（先例 FLOW-001-uncarded-backfill）。
- **scripts/gf.sh**：新增 **`audit` 子命令**——①对 INDEX 状态列 done/closed/cancelled 的 FLOW
  核对 06-retrospective.md / timeline.md 存在；②扫描最近 200 条提交中的无前缀者；
  发现缺口退出码 2。
- **lessons.md**：新增 **LESSON-021**（平台记忆是草稿区不是终点；"存在两个出口的纪律，
  执行者必然滑向低成本出口"），索引表同步。
- **manifest.json**：1.3.3 → 1.4.0。
- 提交人：主控（触发：用户指令「检查之前未落盘原因，是否需要优化流程」）

---

## 2026-10-15 v1.3.3 沉淀补账：10 月系列经验入库 + LESSON-014 撞号更正

- **动机**：用户指令「应该将优化后内容，以及踩过的坑，通过 workflow 相关能力进行沉淀，
  按理说每一个提交都应该具备」。盘点发现：2026-10-04 之后的 FLOW（dramaclaw 系列 / legacy-failures-sweep /
  小型收尾批）经验只散落在 `RETRO-20261014-dramaclaw-series.md` 与项目记忆，未按 lesson 规范入库；
  且 lessons.md 存在 **LESSON-014 撞号**（2026-10-04 写入「严格响应模型」时未检查当前最大编号，
  与 2026-09-30 v1.3.1 登记的「团队与成员是可复用资源」撞号）。
- **lessons.md**：
  - **撞号更正**：「严格响应模型是隐式契约」LESSON-014 → **LESSON-015**（保留先登记条目的 LESSON-014），
    条目内附更正注记，索引同步（该条此前也未进索引，一并补登）。
  - **新增 LESSON-016~LESSON-020**（来源：RETRO-20261014 系列复盘 + 项目记忆，全部为去掉项目名仍成立的通用条目）：
    LESSON-016 追加式设计优先于改写；LESSON-017 字段约束先于跨字段钩子（pydantic v2 顺序语义）；
    LESSON-018 union/多态类型加成员必须过全部窄化点；LESSON-019 副作用求值放结构边界之外；
    LESSON-020 全量回归「隔次崩」先重跑再归因（含并行化后旧签名失效的重新校准）。
  - **既有条目追加补充案例**：LESSON-009（多会话共享工作区提交隔离：hunk 级 apply → 同区交叠用
    hash-object + update-index 写「HEAD+仅本卡」，TASK-059–TASK-062 四卡实测）；LESSON-010（组合管线时序准入：
    参考图层收集须在 evidence.collect 之前，TASK-055）；LESSON-012（UI 是数据链的验收：字段进 schema 但
    UI 断层照样炸，view 选择器缺失 scene 创建必失败）。
- **manifest.json**：1.3.2 → 1.3.3。
- **项目级沉淀同步**（非本 skill 文件）：AIVideoStudio `.workflow/LESSONS.md` 追加 P-010～P-016
  （migration 触发器连坐 / credential 信封上限 / Entity API 无顶层 name / Agnes 429 语义分类 /
  测试环境三坑 / FastMCP 两坑 / E2E 脚本四陷阱），并为其无复盘文件的已收口 FLOW 补记 06-retrospective.md。
- 提交人：主控（触发：用户指令「优化后内容以及踩过的坑要沉淀，每一个提交都应该具备」）

---

## 2026-09-23 v1.1.0 痕迹目录改为隐藏目录 `.workflow/`

- **动机**：点号前缀让引擎**默认无视**这个目录，痕迹放游戏项目根不再需要给引擎加任何 exclude 配置。
  - Unity：导入时忽略以 `.` 开头的文件/文件夹，且**不生成 `.meta`**（Unity Manual · Special folders and file names）
  - Godot：官方明确「Files and folders whose name begin with a period **will never be included in
    the exported project**」，目的是防止 `.git` 之类混进 PCK（Godot Docs · Exporting projects / Troubleshooting）
- **影响**：`workflow/` → `.workflow/`，全仓 8 个文件 56 处引用（`SKILL.md`、`README.md`、`scripts/gf.sh`、
  `references/{trace-spec,operations,roles,pipeline,knowledge/lessons}.md`）。
  **有意保留的裸 "workflow"**（是 UX 文案，不是目录名）：口头触发语「初始化 workflow」、
  commit 标签 `[workflow] init`、"workflow 项目配置"标题、gf.sh 脚本用途注释。
- **改名的真正成本在配套（新增风险点）**：
  - `trace-spec.md` §1 拆为 1.1（点号前缀的原理 + 引擎依据表 + git/grep 行为）与 1.2（`.gitignore` 放行配方）。
    项目模板自带的 `.*` / `**/.*` 会**连 `.workflow/` 一起吞掉**，必须补 **两行**：
    `!.workflow/` + `!.workflow/**`（实测：只写第一行时 `.templates/` 那 10 个文件**全丢**，只剩 3 个根文件能入库）。
    附 6 档实测对照表；并说明该失效是**可见的**（`git add` 会直接报 ignored，不是静默丢文件）。
  - `scripts/gf.sh` 新增两个函数：`resolve_root()`（路径归一化为绝对路径，**任意 cwd 都能调用**）与
    `gitignore_check()`（判据交给 `git check-ignore`，**不手写 `.gitignore` 解析**）；`init` 末尾预检，
    发现危险规则时**直接把补丁行打印出来**，不必等 `git add` 才撞错。
  - `trace-spec.md` §8 补 ripgrep 提示：GNU grep 递归**会**进点号目录（实测），但 **rg 默认跳过隐藏目录**
    → 要 `--hidden`；项目 `.gitignore` 有 `.*` 时（见 §1.2）还要再加 `--no-ignore`。
  - `operations.md` §1 把「确认 `.gitignore` 放行」从一句话升为显式步骤 3，并写明判定方法。
  - 顺带修 `gf.sh` 的 `usage()`：原先 `grep '^#' "$0"` 会把 CONFIG.md heredoc 里的
    `# workflow 项目配置` 一并打进帮助输出；改为只取第 2 行起连续的 `#` 注释块。
- **从 v1.0.0 迁移**：已用旧名初始化过的项目，`git mv workflow .workflow` 即可（内容无需改，
  痕迹内部一律使用相对路径或 FLOW-ID，不含该目录名）；随后按 §1.2 确认 `.gitignore` 放行。
- **验证**：`bash -n` 通过；临时 git 项目实测 `init`/`new`/`index`/`find` 四子命令（含故意从 `/` 调用）；
  两种 `.gitignore` 场景下守卫分别触发/不触发；`git add .workflow` 在未打补丁时报错退出，
  打上两行补丁后 **13 个文件全部入库**，仅打第一行时只入库 3 个。
- 提交人：主控（触发：用户指令「init 初始化目录，从 workflow 变为 .workflow」）

---

## 2026-09-13 v1.0.0 初始版本

- 建立 skill 主体：SKILL.md（铁律 / 流程总览 / 12 指令路由 / 经验回流规则）
- references/：pipeline（S0–S7 与 G0–G7）、operations（12 runbook）、roles、multi-agent、trace-spec
- templates/：intake、design-doc、task-board、task、art-design、integration-log、qa-report、bug、retrospective、decision 共 10 个模板
- knowledge/：门禁清单 G0–G7；经验库种子条目 LESSON-001～LESSON-008（标注"种子"，待团队用真实复盘覆盖增长）
- scripts/gf.sh：init / new / find / index 辅助脚本
- 来源：由资深游戏开发者的个人工作流（策划→程序拆单实现∥美术→接入调优→QA）沉淀而成
