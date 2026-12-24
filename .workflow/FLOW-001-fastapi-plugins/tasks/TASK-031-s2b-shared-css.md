---
id: TASK-031
flow: FLOW-001-fastapi-plugins
name: S2B 公共视觉基线 B-1~B-7 落地（public/styles.css）
depends: []
parallel_group: G3
phase: P0
status: done
owner: prog-t31
created: 2026-12-19
updated: 2026-12-19
---

# TASK-031：S2B 公共视觉基线 B-1~B-7 落地（`public/styles.css`）

## 目标（做什么、做到什么程度）

按 `.workflow/FLOW-001-fastapi-plugins/03-art-design.md` §1.4（B-1~B-7 共享基线）**原样**追加到 `public/styles.css` 末尾（`/* ---- FLOW-001 共享基线 ---- */` 命名段），不改既有样式段、不新建 CSS 文件、不注入 `<style>`、不引外链/依赖。内容包含：
- B-1 通用骨架（`.skeleton{opacity:.78}`、`.skeleton-row`、`.skeleton-bar`、`.skeleton-card`）；
- B-2 可滚动弹窗壳（`.pm-dialog/.pw-dialog/.gp-dialog[open]`、`.dialog-inner` 约束、`.pm/pw/gp-dialog-body`、`.pw-dialog{width}`）；
- B-3 表格容器与表（`.pm/pp/pw/gp-table-wrap`、`.pm/pp/pw/gp-table`、吸顶表头、`.num`、hover 行）；
- B-4 页内切页（`.pm-tabs/.gp-tabs`、`.pm-tab/.gp-tab` 状态、`.pm-count`）；
- B-5 `.tag.danger`；
- B-6 页面根范围内 `.tag` 不换行/不压缩；
- B-7 `pw-shake`/`gp-flash` keyframes 与类（150ms，全局 reduced-motion 已归零）。

## 验收标准（逐条自测并留证据）

- [ ] B-1~B-7 七段 CSS 与 `03-art-design.md` §1.4 代码块逐项一致（选择器/变量/数值/150ms 时长）；不新增动画/关键帧超出 B-7；无 `!important`
- [ ] `git diff -- public/styles.css` 仅有末尾追加（+N/-0），既有段零改动；不新建 CSS 文件、不引外链（AC-50 约束）
- [ ] CSS 语法括号/引号配平检查通过（可用 node 脚本做简单括号计数/无未闭合注释检查）；文件末尾追加段注释清晰可定位
- [ ] 既有类不回归：`.ext-card.skeleton` 原有规则仍存在且优先/兼容；`#ask-dialog` 等既有 `.dialog` 用法不受影响（新规则仅作用于 `.pm-dialog/.pw-dialog/.gp-dialog`）
- [ ] 为页面卡 TASK-005/006/007/018/028 提供可复用基线（后续各卡只追加自己前缀段，不改本卡段）

## touches-files（预计修改的文件——并行互斥检查依据）

- `public/styles.css`（仅在文件末尾追加 `/* ---- FLOW-001 共享基线 ---- */` 段）

## 实现要点（执行者自由记录）

- 依据：`03-art-design.md` §1.4（status: reviewed，G2' 通过）与 DECISION-006 §1；S2B 回流的 P-1/G-01/P-6。
- 该文件是跨页共享文件：本卡先落基线；TASK-005/006/007/018/028 之后只在末尾追加各自 `/* ---- FLOW-001 · <page> 页 ---- */` 段，本卡不写任何页面前缀段。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交，待主控统一提交） | `public/styles.css` | 文件末尾追加 `/* ---- FLOW-001 共享基线（S2B 03-art-design.md §1.4，DECISION-006） ---- */` 段，+93/-0，含 B-1~B-7 |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`；`HOME=.home TMPDIR=.tmp XDG_CACHE_HOME=.cache`；临时脚本放 `.tmp/session-20261219/`（已清理）。

1. **与 §1.4 逐行一致（原样）**：node 脚本（`.tmp/session-20261219/apply.mjs`）抽取 `03-art-design.md` 行 71–192 内 ```css 代码块（79 行非空），与追加块逐行（trim 后）比对 → `§1.4 css 行数: 79 | §1.4 未逐行命中的行数: 0`。仅额外加了 4 行注释包装头（`/* --- */` + `/* ---- FLOW-001 共享基线（…） ---- */` + 「页面卡只追加各自前缀段」提示）+ B-5/B-6/B-7 三行注释标签，未改任何选择器/变量/数值/时长。
2. **纯末尾追加（+N/-0）**：
   - `git diff --stat -- public/styles.css` → `1 file changed, 93 insertions(+)`
   - `git diff --numstat` → `93  0  public/styles.css`；`git diff -- public/styles.css | grep -c '^-[^-]'` → `0`
   - 唯一 hunk：`@@ -2959,0 +2960,93 @@`（文件原 2959 行、CRLF，追加后 3052 行，`\r\n` 行尾保持一致）
3. **语法/禁项检查（`.tmp/session-20261219/verify.mjs`，全部 PASS）**：
   - 全文 `{ 1573 / } 1573`、`/* 164 / */ 164`、无未闭合引号；追加段 `{ 41 / } 41`、`/* 10 / */ 10`
   - B-1~B-7 关键选择器/声明 39 项全部命中（含 `.skeleton{opacity:.78}`、`.pm/pw/gp-dialog[open]`、`.pm/pp/pw/gp-table-wrap`、`min-width` 900/760/600/640、`position: sticky; top: 0`、`.pm/gp-tab` 各状态、`.tag.danger`、`.pm .tag…{white-space:nowrap;flex-shrink:0}`、`.pw-input.pw-shake`、`.gp-kpi-v.gp-flash`）
   - 追加段 keyframes 仅 2 个（`pw-shake`/`gp-flash`），均 `.15s`（150ms）；transition 时长 `[120,120,120,120]`（≤150ms）
   - 追加段无 `!important`、无 `url()`/`http(s)://`、无 `@import`、无 shimmer（去注释后代码里 `shimmer` 命中 0）
4. **既有类不回归**：`.ext-card.skeleton { opacity: .78; }` 仍在 `styles.css:2593`（位于追加段之前，未被覆盖）；`.ln-tabs` 原规则未变；追加段未新增裸 `.dialog` 选择器，`#ask-dialog` 等既有 `.dialog` 用法不受影响（新规则仅 `.pm-.pw-.gp-` 前缀）。
5. **产物级验证（独立临时实例，127.0.0.1:34611，沙箱 config/data/tmp）**：`GET /styles.css → 200 text/css; charset=utf-8 | bytes: 156306`，响应内含 `FLOW-001 共享基线（S2B…` 头，计数 `skeleton-card 1 | pm-table-wrap 2 | @keyframes pw-shake 1 | @keyframes gp-flash 1 | .tag.danger 1`，末尾 4 行为 B-7；验证后进程已 kill、沙箱目录已删。
6. **冒烟测试**：`node scripts/check.mjs --offline`（离线模式全量）→ `114/139 通过（离线模式）`；25 项失败全为本机（Windows UNC 共享盘）环境既有问题、与 CSS 无关：20 项 `Invalid module "\\\\192.168.100.3\\…" is not a valid package name`（check.mjs 动态 import UNC 路径）、缺小智桥接脚本 1、插件默认目录 1、Windows 盘符绝对路径校验 3。`npm run check:offline` 走 npm→cmd.exe 在 UNC 路径下失败（`Cannot find module C:\Windows\scripts\check.mjs`），故改为直接 `node scripts/check.mjs --offline`。
7. **未夹带**：`git status` 中 `.gitignore`、`.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`server.mjs`、`lib/envfile.mjs`、`lib/plugin-config.mjs`、`plugins/port-*`、`data/port-manager/` 等均为其它卡改动（`data/port-manager/` 创建时间 18:16 早于本卡运行），本卡只改 `public/styles.css` 与本卡。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.2d/0.5d ；实际：约 0.2 小时（约 0.03d，含 §1.4 逐行比对、离线冒烟与临时实例取样式核对）

## 发现与建议（卡外问题登记处，不顺手修）

- **`npm run check:offline` 在 UNC 共享盘不可用**：npm 经 cmd.exe 执行，UNC 当前目录被回落为 `C:\Windows`，报 `Cannot find module 'C:\Windows\scripts\check.mjs'`；`node scripts/check.mjs --offline` 正常执行但其中 20 项动态 import 因 UNC 路径报 `is not a valid package name`（`scripts/check.mjs` 用 `import(pathToFileURL)` 之外的方式拼路径）。建议后续环境类卡统一改为 `pathToFileURL().href` 并记录 UNC 运行方式；本卡未改。
- 追加段注释头 3 行 + B-5/B-6/B-7 标签注释共 7 行是唯一非 §1.4 原文内容（纯注释、不改选择器/数值），如需 100% 字面一致可由主控裁掉这 7 行。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → doing | 补卡（S2B P-1/DECISION-006）；与 TASK-003 并行波次 3 |
| 2026-12-19 | doing（实现+自测完成，待主控核验/提交） | prog-t31：`public/styles.css` 末尾追加 +93/-0（B-1~B-7，§1.4 79 行逐行一致）；离线冒烟 114/139（失败均为既有环境问题）；临时实例 `GET /styles.css` 200 已核。证据见上方「自测证据」 |
