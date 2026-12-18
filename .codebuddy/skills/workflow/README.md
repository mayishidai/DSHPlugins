# workflow —— 通用开发流程协作能力（应用 / 游戏通用）

把"一个需求从提出到落地"沉淀为可复用的标准流水线：
**预检 → 受理/快速通道 → 设计 ∥ 美术/界面 → 拆单 → 实现 → 接入调优 → 交付台账 → QA/自动验收 → BUG 闭环 → 复盘/归档**，
外加 **外部参考拆解（study）** 与 **项目全景总账（digest）** 支线。
全程留痕在项目根 `.workflow/`，经验回流进本 skill，越用越顺。

## 安装

```bash
# 方式一：项目级（推荐，随仓库版本走）
cd <你的项目> && mkdir -p .codebuddy/skills .codebuddy/commands
cp -r <本仓库>/.codebuddy/skills/workflow .codebuddy/skills/
cp -r <本仓库>/.codebuddy/commands/workflow.md .codebuddy/commands/
cp -r <本仓库>/.codebuddy/commands/workflow .codebuddy/commands/

# 方式二：用户级（所有项目可用）
mkdir -p ~/.codebuddy/skills && cp -r <本仓库>/.codebuddy/skills/workflow ~/.codebuddy/skills/
```

> 多平台：CodeBuddy 用 `.codebuddy/`；WorkBuddy `~/.workbuddy/skills/`；DSH `$DSH_HOME/skills/`；其他平台按各自技能目录放置。项目级优先，用户级仅兜底，两处保持版本一致。

## 快速开始

```text
/workflow init                    # 生成 .workflow/ 骨架（已有则跳过）
/workflow doctor                  # 自检骨架/模板/配置/脚本
/workflow assess "需求描述"        # 可选：开工前只读评估
/workflow quick "小改动方向"       # 小范围局部改动快车道
/workflow intake "需求原话"        # 正式立项 FLOW
/workflow next                    # 只读推荐唯一下一步
```

痕迹目录统一为 `.workflow/`；旧的痕迹目录命名已弃用，旧痕迹需手工迁移（目录改名并更新引用）。

## 指令一览（22 个）

| 指令 | 作用 | 典型场景 |
|---|---|---|
| `init` | 初始化 `.workflow/` 骨架与模板 | 首次接入 |
| `intake` | 需求受理立项 FLOW，过 G0 | 新需求/灵感 |
| `assess` | 只读预检评估（可行性/影响/风险/粗估） | 开工前评估 |
| `design` | 设计文档 `01-design.md`（AC/UI 需求点/决策），G1 | 出设计 |
| `breakdown` | 拆任务卡 + DAG 任务板，G2 | 拆单/补卡 |
| `art` | UI/动效/特效/视觉规格 + 素材清单，G2' | 美术/界面设计 |
| `implement` | 按卡实现（可并行），逐卡 G3 | 开发任务卡 |
| `integrate` | 接入表现 + 调优留痕，G4 | 联调/调优 |
| `delivery` | 交付台账 + 交付文档（接口/数据/mock/占位） | 收口交接 |
| `qa` | 从 AC 推导用例并回归，G5 | 测试/验收 |
| `autotest` | 执行项目配置的自动验收命令并留证 | 自动回归 |
| `bug` | BUG 状态机：建档/根因确认/修复/验证/关闭/移交 | 修 BUG/关单/移交 |
| `quick` | 局部小改动快速通道（严格准入，fast.md） | 文案/小修 |
| `change` | 中途需求变更：快照/影响评估/决策门/回归 | 需求范围变化 |
| `next` | 只读扫描状态，给出唯一推荐下一步 | 不知道下一步 |
| `archive` | 已关闭 FLOW 归档 `.workflow/archive/<年>/` | 清理活跃列表 |
| `retro` | 数据复盘/三问/经验入库，G7 | 阶段复盘 |
| `lesson` | 当场沉淀一条经验（skill/项目） | 记坑点 |
| `status` | 进度查询/ID 检索（带证据） | 查看现状 |
| `study` | 外部参考拆解 → STUDY + ESSENCE ESSENCE-### | 竞品/参考分析 |
| `digest` | 项目全景总账 `<项目名>Flow.md` | 出总账/交接 |
| `doctor` | 自检骨架/模板/路由/配置/脚本/同步 | 排障/升级后 |

## 典型流程

- 标准需求：`intake → design → (breakdown ∥ art) → implement → integrate → delivery → qa/autotest → (bug) → retro → (archive)`
- 局部小改动：`quick`（准入不过或范围扩大 → `intake` 升级标准流程）
- 中途变更：`change`（需要时 `DECISION-xxx`，重跑受影响 QA）
- 外部参考：`study` → `design` 引用 ESSENCE-### 并两步校准
- 收口：`delivery` → `qa` → `retro` → 更新总账/`archive`

## 配置

- 默认值：skill 同目录 `config.yaml`（quick 阈值、迭代/拆单上限、功能开关、门禁默认、提交策略默认、临时目录）。
- 项目覆盖：项目根 `.workflow/CONFIG.md`，常用字段：
  - `workflow_version`、`engine`、`code_dirs`、`art_dirs`、`art_spec`
  - `test_command`、`autotest_command`
  - `commit_policy`: `card-prefixed`（要求 `[FLOW-001-<slug>][TASK-###]`）| `auto`（跟随项目自动提交）
  - `temp_dir`（默认 `.tmp`）、`digest_path`（默认 `<项目名>Flow.md`）、`gates_manual`
- 项目根 `AGENTS.md` 优先于 skill 通用规则（独立目录、临时文件、密钥、平台环境等）。

## 目录结构

```
workflow/
├── SKILL.md / README.md / CHANGELOG.md / manifest.json / config.yaml
├── references/
│   ├── pipeline.md / operations.md / roles.md / multi-agent.md / trace-spec.md
│   ├── knowledge/{checklists.md, lessons.md}
│   └── templates/          # 20 份模板（19 Markdown + 1 JSON）
└── scripts/
    ├── wf.sh               # init/new/quick/study/find/index/audit/doctor
    ├── wf.sh               # 兼容入口 → wf.sh
    └── check-workflow.mjs  # 一致性守卫（零依赖 Node）
```

## 自检与维护

```bash
# 一致性守卫（路由表/命令文件/模板数量/断链/旧品牌/脚本/项目骨架）
node .codebuddy/skills/workflow/scripts/check-workflow.mjs --project .

# 项目自检（骨架/模板/配置/脚本/守卫）
bash .codebuddy/skills/workflow/scripts/wf.sh doctor .

# 痕迹审计（收口完整性 + 按 commit_policy 的提交扫描）
bash .codebuddy/skills/workflow/scripts/wf.sh audit .
```

修改 skill 规范/模板/命令后必须：跑 `check-workflow.mjs` + `wf.sh doctor`，并在 `CHANGELOG.md` 登记。
