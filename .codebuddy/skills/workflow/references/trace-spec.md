# 痕迹目录规范（.workflow/）

**设计目标**：痕迹与代码**物理分离、逻辑强关联**——放同一仓库（同分支同 PR，天然绑定），
但独立顶层目录（不混入 src/Assets/，检索干净）；再用贯穿一切的唯一 ID（FLOW-ID）保证
任何 AI / 同事一眼看出"这段代码 ↔ 这张卡 ↔ 这个 BUG"的关联。

## 1. 位置与目录结构

痕迹根目录固定为**项目根**的 `.workflow/`（若项目 CONFIG.md 声明了其他路径，以 CONFIG 为准）。

```
.workflow/
├── CONFIG.md              # 项目级配置（人可读 Markdown，见 §2）
├── INDEX.md               # 全部 FLOW + STUDY 注册表（仅主控可写）
├── LESSONS.md             # 项目级经验库（仅主控/lesson 指令可写）
├── ESSENCE.md             # 项目借鉴库：外部参考的精华条目 ESSENCE-###（study 指令写入，见 §3）
├── .templates/            # init 时复制的 20 份文档模板（项目自包含）
├── INTENT-MAP.md          # 可选：自然语言路由意图学习表
├── assessments/           # 可选：assess 预检报告 ASSESS-001-<slug>.md
├── quick/                 # quick 快速通道记录 QUICK-001-<slug>/fast.md（不占 FLOW 编号）
├── archive/<YYYY>/        # 已关闭 FLOW 归档（移动不删除，INDEX 保留行并标注 archived）
├── RETRO-yyyymmdd-slug.md # 可选：多 FLOW 系列复盘（先例 RETRO-20261014-dramaclaw-series.md；
│                          #   存档 ≠ 入库——教训仍须逐条走 lesson 判定，见 §7 末）
├── STUDY-001-hell-grind/   # 研究拆解单元（study 支线，FLOW 外）
│   ├── 00-sources.md      # 收集：参考清单 SOURCE-## 一次登记（原话意图保留）
│   ├── 01-analysis/       # 分析：每参考一份拆解报告 SOURCE-##-slug.md
│   ├── 02-comparison.md   # 归类 + 横向对比矩阵
│   ├── 03-essence.md      # 本轮提炼清单（条目正文入 ESSENCE.md）
│   └── timeline.md
└── FLOW-001-daily-shop/
    ├── 00-intake.md
    ├── 01-design.md
    ├── 02-task-board.md
    ├── 03-art-design.md
    ├── 04-integration-log.md
    ├── STATUS.md          # ≤30 行当前状态（新会话先读）
    ├── decision-log.md    # 追加式关键判断索引
    ├── delivery/          # delivery-ledger.json + delivery.md
    ├── changes/           # CHANGE-###/change.md（中途变更）
    ├── 05-qa/
    │   ├── QA-001.md
    │   └── BUG-001-crash-on-open.md
    ├── 06-retrospective.md
    ├── decisions/
    │   └── DECISION-001-price-round.md
    ├── tasks/
    │   └── TASK-001-config-table.md
    ├── art-assets/        # 美术产出物（图/storyboard），文档内只放链接
    └── timeline.md
```

### 1.1 为什么痕迹目录用点号前缀（隐藏目录）

点号前缀让**引擎与工具默认无视**这个目录 —— 痕迹放在项目根，却不会污染构建：

| 工具 | 对以 `.` 开头的目录的行为 | 依据 |
|---|---|---|
| Unity | 导入时**完全忽略**、**不生成 `.meta`** | Unity Manual · Special folders and file names（导入期忽略：隐藏文件夹、`.` 开头的文件/文件夹、`~` 结尾的、名为 `cvs` 的、`.tmp` 扩展名的） |
| Godot | 不进 FileSystem 面板；**永不被打进导出包** | Godot Docs · Exporting projects / Troubleshooting：「Files and folders whose name begin with a period will never be included in the exported project. This is done to prevent version control folders like `.git` from being included in the exported PCK file.」（中文版：导出的项目永远不会包含名字以点开头的文件和文件夹） |
| git | 正常跟踪（默认只在 `git status` 里不显示**未跟踪**的点号项，`git add` 不受影响） | — |
| grep | 递归检索**会**进入点号目录（GNU grep 实测） | 见 §8 |

→ 好处：**不需要给引擎写任何 exclude 配置**，也不会因为多出一个顶层目录而让美术/程序在
编辑器里看见无关文件夹；同时版本化、PR 关联、检索能力一点没少。

### 1.2 `.gitignore` 必须放行 `.workflow/`

痕迹必须随仓库版本化，**`.gitignore` 不得忽略 `.workflow/`**。

⚠️ **实测过的坑**：不少引擎项目模板自带 `.*` 或 `**/.*`（本意是忽略 `.vs/` `.idea/` 这类本地
目录），它会**连 `.workflow/` 一起吞掉**。此时必须显式放行，且**两行都要写**：

```gitignore
.*              # 或 **/.*  —— 项目模板自带的
!.workflow/
!.workflow/**   # ← 必需：上一行只放行目录本身，目录内的点号项仍会被吃掉
```

实测对照（以 20 份模板为例：`.workflow/` 内 20 个模板文件 + 项目内 10 个普通文件，共 30 个）：

| `.gitignore` 规则 | 可暂存数 | 其中 `.workflow/.templates/` |
|---|---|---|
| 无相关规则 | 30 | 20 |
| `.*` | **0** | 0 |
| `.*` + `!.workflow/` | 15 | **0** ← 目录放行了，内层仍被吃 |
| `.*` + `!.workflow/` + `!.workflow/**` | **30** | 20 ✅ |
| `.*` + `!.workflow/` + `!.workflow/.templates/` | 30 | 20 ✅ |
| 具名规则（`.vs/` `.idea/` `.vscode/`） | 30 | 20 |

**这个失效是可见的**，不是静默丢文件：`git add .workflow` 被 ignore 时 git 直接报错并提示
`Use -f if you really want to add them.`。`wf.sh init` 会**预先检查**并在发现危险规则时打印补丁行。

体积大的二进制产出（视频、PSD 源文件）放项目美术资源库或外链，FLOW 目录内只留链接与说明。

## 2. CONFIG.md 字段

| 字段 | 说明 | 示例 |
|---|---|---|
| engine | 引擎与版本 | Unity 2022.3 LTS |
| code_dirs | 代码目录（提交前缀检查、检索范围） | `Assets/Scripts, Packages/com.xx.core` |
| art_dirs | 美术目录 | `Assets/Art/UI` |
| branch_strategy | 分支策略 | `feat/FLOW-001-<slug> → develop（PR）` |
| gates_manual | 需要人工确认的门禁 | `G1, G5` |
| art_spec | 美术规范（命名/导出）链接或简述 | 见 wiki/ArtSpec |
| lesson_float_to_skill | 通用经验是否允许 AI 直接写 skill 库 | `需人工确认`（推荐）|

## 3. ID 体系（唯一性由主控保证）

| ID | 格式 | 作用域 | 示例 |
|---|---|---|---|
| 工作流 | `FLOW-001-<slug>` | 全项目唯一 | `FLOW-001-daily-shop` |
| 任务卡 | `TASK-###`（文件 `TASK-###-slug.md`） | FLOW 内唯一，全局引用写 `FLOW-.../TASK-003` | `TASK-003` |
| BUG | `BUG-###`（文件 `BUG-###-slug.md`） | FLOW 内唯一 | `BUG-002` |
| 测试报告 | `QA-###` | FLOW 内唯一 | `QA-001` |
| 决策 | `DECISION-###`（文件 `DECISION-###-slug.md`） | FLOW 内唯一 | `DECISION-001` |
| 验收标准 | `AC-n`（设计文档内编号） | FLOW 内唯一 | `AC-3` |
| 经验条目 | `LESSON-###` | **skill 内全局唯一**，永不复用 | `LESSON-009` |
| 研究单元 | `STUDY-001-<slug>` | 全项目唯一（study 支线，FLOW 外） | `STUDY-001-hell-grind` |
| 参考条目 | `SOURCE-##`（STUDY 目录内编号） | STUDY 内唯一；全局引用写 `STUDY-.../SOURCE-02` | `SOURCE-01` |
| 借鉴条目 | `ESSENCE-###`（正文在 `.workflow/ESSENCE.md`） | **项目内全局唯一**，永不复用 | `ESSENCE-004` |
| QA 缺陷 | `DEFECT-###`（QA 报告内编号，随 QA-### 落盘） | FLOW 内唯一 | `DEFECT-001` |
| 中途变更 | `CHANGE-###`（文件 `changes/CHANGE-###/change.md`） | FLOW 内唯一，递增不复用 | `CHANGE-001` |
| 快速通道 | `QUICK-###-<slug>`（`quick/QUICK-###-<slug>/fast.md`） | 项目内唯一（不占 FLOW 编号） | `quick/QUICK-001-typo-fix/fast.md` |
| 预检评估 | `ASSESS-###-<slug>.md` | 项目内唯一（可选，不占 FLOW 编号） | `assessments/ASSESS-001-shop.md` |

规则：ID 一经分配**不可变、不复用**（取消的卡的编号也占用；unavailable / rejected 的
SOURCE-##、ESSENCE-### 同样占用）；编号递增分配；`FLOW`/`TASK`/`BUG`/`QA`/`DECISION`/`LESSON`/`STUDY`/`ESSENCE`/`CHANGE`/`QUICK`/`ASSESS` 均为三位递增（`001` 起，支持扩展位数），`SOURCE`/`AC` 为两位起。
DEFECT-### 是 QA 报告内的轻量缺陷/裁决登记（先例：FLOW-001-pipeline-automation QA-001
DEFECT-001）；需要修复卡与回归闭环的升级为 `BUG-###`，两者不混用。
**ESSENCE ↔ LESSON 联动**：借鉴条目（ESSENCE-###）落地后踩的坑，按 lesson 入库并在来源处回指该
ESSENCE-###——借鉴是资产，踩坑是校准，两者双向可查（检索配方 §8 按编号互查）。

## 4. 与代码的关联约定（一眼识别的关键）

| 载体 | 约定 | 示例 |
|---|---|---|
| 分支名 | `feat/FLOW-001-<slug>` | `feat/FLOW-001-daily-shop` |
| 提交信息 | 按 `.workflow/CONFIG.md` 的 `commit_policy`：`card-prefixed` 用 `[FLOW-...][TASK-###] 摘要`（BUG 修复 `[FLOW-...][TASK-###][BUG-###]`）；`auto` 跟随项目自动提交，任务卡记录变更文件与可得 sha | `[FLOW-001-daily-shop][TASK-003] 商店数据接口` / 自动提交 sha |
| 推送 | `card-prefixed`：卡完成（G3 过）即 `git push`，被拒 → `git pull --rebase` 重推，禁止 `--force`，无远端跳过并记 timeline；`auto`：跟随项目自动提交/推送策略（任务卡记可得 sha） | `git push origin feat/FLOW-001-daily-shop` |
| 任务卡"变更文件" | 每卡列 commit hash + 变更文件相对路径清单 | `a1b2c3d : Assets/Scripts/Shop/ShopService.cs` |
| 代码注释 | 不强制（避免污染）；关键公共接口可加一行 `// FLOW-...` | `// FLOW-001-daily-shop` |
| PR 描述 | 必含 FLOW 目录路径 + 一句结果摘要 | `.workflow/FLOW-001-daily-shop/` |

INDEX.md 的每行也登记 branch 与主要代码目录，形成"索引 → 痕迹 → 代码"三条互查路径。

### 4.1 提交前缀的机器防线（强烈推荐——铁律 1 的 enforcement）

`commit_policy: card-prefixed` 下 G3 的"提交信息带 `[FLOW-001-<slug>][TASK-###]`"是**逐卡自检**，拦不住"无卡直接 commit"（`commit_policy: auto` 时以下防线按项目策略跳过）
（赶工窗口顺手改、纯文档补漏、知识吸收——2026-10 实测漏网 3 条，其中一条 1616 行）。
在项目 `.git/hooks/commit-msg` 装一行防线（**本地生效，不随 clone 传播**；新成员 clone 后需自行安装）：

```sh
#!/bin/sh
# workflow 铁律 1 防线：先有卡后有码（临时放行用 --no-verify，并须在 FLOW timeline 说明）
case "$(cat "$1")" in
  "["*|Merge*|Revert*) exit 0 ;;  # 任意 [标签] 视为有留痕意图；标准形式仍是 [FLOW-...][TASK-###]
esac
echo "!! 提交被拒（铁律 1）：信息须以 [FLOW-001-<slug>][TASK-###] 或任意 [标签] 开头" >&2
exit 1
```

> 放行规则是「以 `[` 开头」而非白名单——项目实践中流程标签会自然增长
> （实测出现过 `[test]`/`[ops]`/`[h5]`/`[a2]`/`[retro]` 等），白名单穷举必然误报；
> 防线只拦**完全裸奔**的提交，`[标签]` 形式的归属核对交给 `wf.sh audit` 人工复核。
> 标准形式仍是 `[FLOW-001-<slug>][TASK-###] 摘要`（可机器追溯到卡）。

配套两条：
- **定期扫描**：`bash <skill>/scripts/wf.sh audit <项目根>`——核对收口 FLOW 的 retro/timeline
  存在性 + 扫描最近 200 条提交中的无前缀者（防线漏网或未装 hook 的环境靠它兜底）。
- **追溯登记**：已发生的无卡提交**不改写历史**，按追溯卡范式补登记
  （先例：`FLOW-001-uncarded-backfill`，commit hash + 变更文件 + 归属判定，FLOW closed）。

## 5. 文档格式约定

- 每个 Markdown 痕迹文件头部用 frontmatter 记元信息（模板已内置）：
  `id / ws / status / owner / created / updated`。**status 是唯一允许原地更新的字段**
  （另加不改变语义的笔误修复），正文一律追加不删改。
- 更正历史内容的方式：保留原文，紧跟 `> **[更正 2026-09-14]** 正确为 ...，原因 ...`。
- 时间一律 `yyyy-mm-dd hh:mm`（24 小时制），时区跟随项目 CONFIG 默认本地时区。

## 6. timeline.md 条目格式（追加式流水账）

```markdown
# timeline —— FLOW-001-daily-shop

## 2026-09-13 10:22 | 主控
- [FLOW] 创建工作流（intake 完成，type=feature scale=M）｜产出: 00-intake.md

## 2026-09-13 15:40 | 程序-agent-2
- [TASK-003] 状态: ready→doing
- [TASK-003] 状态: doing→review｜commit: a1b2c3d｜自测: 3/3 通过（证据见任务卡）
```

条目规则：按时间顺序**只追加**；每条 = `时间 | 角色` 标题 + 若干 `- [对象ID] 事件｜证据链接`；
对象 ID 必须是 §3 中的合法 ID。文件的"最后修改"以最后一页最底行为准。

## 7. INDEX.md 格式

```markdown
# 工作流总索引（仅主控维护）

| FLOW | 名称 | 类型 | 状态 | 分支 | 主要代码目录 | 创建 | 最近更新 |
|---|---|---|---|---|---|---|---|
| FLOW-001-daily-shop | 每日商店 | feature | dev | feat/FLOW-001-daily-shop | Assets/Scripts/Shop | 2026-09-13 | 2026-09-15 |

## 研究拆解（STUDY，study 支线）

| STUDY | 名称 | 状态 | 参考数 | 产出 ESSENCE 条目 | 创建 | 最近更新 |
|---|---|---|---|---|---|---|
| STUDY-001-hell-grind | 对标 Hell Grind 拆解 | distilled | 3 | ESSENCE-001~ESSENCE-005 | 2026-10-16 | 2026-10-16 |
```

FLOW 表 `status` 取 pipeline.md 的 FLOW 状态机值；STUDY 表 `status` 取 `open / distilled / archived`。
归档移动目录后此表保留行并加 `(archived)` 标记——**INDEX 永远是全量账本**。
ESSENCE-### 条目本体在 ESSENCE.md，INDEX 的 STUDY 行只记本轮产出的条目号段，便于反查。

**系列复盘**（多 FLOW 合并复盘，如同一竞品吸收的多个波次 FLOW）：以 `RETRO-yyyymmdd-<slug>.md`
放 `.workflow/` 根，INDEX 不单列（在各相关 FLOW 的 retro/INDEX 状态里互链）。
其中列出的每条教训**仍须逐条走 lesson 入库判定**——"存档"不等于"入库"（LESSON-021）。

## 8. 检索配方（AI 快速查关联的标准动作）

```bash
# 项目根执行；也可用 bash <skill>/scripts/wf.sh find <关键词>

# 1) 某个工作流的全部痕迹（文档 + 代码 + 提交）
grep -rn "FLOW-001-daily-shop" .workflow/ Assets/Scripts/
git log --oneline --grep="FLOW-001-daily-shop" --all

# 2) 一张任务卡的来龙去脉
grep -rn "TASK-003" .workflow/FLOW-001-daily-shop/
git log --oneline --grep="\[TASK-003\]" --all

# 3) 一个 BUG 的修复位置
git log --oneline --grep="BUG-002" --all

# 4) 全项目当前未完成的工作
grep -L "status: closed" .workflow/FLOW-*/06-retrospective.md   # 或直接读 INDEX

# 5) 借鉴库检索：设计前查有没有现成精华条目（design 的借鉴检索步骤）
grep -n "ESSENCE-000" .workflow/ESSENCE.md                     # 条目索引
grep -rn "ESSENCE-004" .workflow/                            # 某条目的来源（STUDY/SOURCE-##）与引用（FLOW）全链路
```

⚠️ **GNU grep 会进入点号目录**（`grep -rn … .` 实测能命中 `.workflow/…`），上面的配方无需加开关。
但 **ripgrep 默认跳过隐藏目录** → 用 rg 时要显式 `rg --hidden`；若项目 `.gitignore` 里有 `.*`
（见 §1.2），还要再加 `--no-ignore` 才搜得到痕迹：

```bash
rg --hidden --no-ignore "FLOW-001-daily-shop" .workflow/
```

AI 回答"为什么这么改"类问题时，必须先跑检索拿证据再回答（operations.md §12）。

## 9. 保留与归档

- **永不删除**：包括 cancelled 的 FLOW、closed 的 BUG、被更正的历史条目。
- 归档：大版本结束后可将 closed 超过 N 个月（CONFIG 可定）的 FLOW 移入 `.workflow/archive/<年份>/`，
  INDEX 行加 `(archived)`，路径更新。
- 痕迹文件被意外删除：以 git 历史恢复；恢复动作本身记入该 FLOW timeline。
