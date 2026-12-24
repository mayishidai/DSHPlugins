---
id: 03-art-design
flow: FLOW-001-fastapi-plugins
status: reviewed        # draft / reviewed(过G2')
owner: 美术
created: 2026-12-19
updated: 2026-12-19
---

# 美术设计：fnOS fastapi 模块迁移 → 工作台原生插件页面（FLOW-001-fastapi-plugins）

## 0. 输入、范围与口径

- **唯一输入**：`01-design.md` §9 UI 需求点表 **U1~U12**（status: reviewed，G1 已过 2026-12-19）；辅以 §4.2 操作→反馈、§8 文案、§5 数值、§6 边界、§10 性能预算、§12 AC-46/47/48/50；视觉约束来源：`public/styles.css`、`public/app.js`、`public/ui-plugins.js`、`plugins-ui/*`（均已读码核实，行号见正文）。
- **覆盖界面**：
  - 系统 hub 4 个切页：`port-manager` 端口转发（U1~U3）、`port-panel` 端口占用（U4）、`music-playlist` 歌单（U5）、`password-manager` 密码库（U6~U7）；
  - `gp` 单页三切页：账户（U8/U9）、策略（U10）、分析（U11）；
  - 通用：消息条 / 确认弹窗 / 局部刷新（U12）、导航接入（§3.1 N1，不占 U 编号）。
  - **无页面**：`net-tunnel`、`password-mcp`、`stock-analysis`（按 §9 末段，无 UI 需求点；`stock-analysis` 的指标在 U11 展示）。
- **产出物形态**：本文件为**规范型产出**（无位图/无渲染稿/无导入文件）；`art-assets/` 不新增文件（见 §6）。全部页面 CSS 追加进 `public/styles.css`（既有页面样式均在此文件，如 `nas-`/`sk-`/`st-`/`ext-`/`pl-` 段），JS 在各自 `plugins-ui/<page>/index.js`。
- **符号约定**：`U#` 设计 UI 需求点；`M#` 动效；`B-#` 新增视觉基线（本 FLOW 新增，§1.4）；`C#` 通用对接契约（§3.0）；`G-##` 设计缺口（§8）；`P-#` 需程序/拆单配合（§9）。「原值→采用值」表示 §9 给定值被 §10 预算收敛后的落地值（见 G-03）。

## 1. 风格基准

### 1.1 调性一句话

沿用工作台既有「浅色卡片 + 品牌蓝 `--brand` + 圆角 14px + 细边框 `--line`」的克制工具风：信息密度中等、表格优先、状态用胶囊与消息条表达，不引入新视觉语言、不加重特效。

### 1.2 既有视觉变量（读码核实：`public/styles.css:1-30`）

| 变量 | 浅色 | 深色（`prefers-color-scheme: dark`） | 用途 |
|---|---|---|---|
| `--bg` | `#f6f7fb` | `#0e1016` | 页面底 |
| `--panel` | `#ffffff` | `#151822` | 卡片/面板/表格底/输入框底 |
| `--panel-2` | `#f2f4f9` | `#1b1f2b` | 次级底：悬停、标签底、骨架条、分段槽 |
| `--text` | `#14161d` | `#e8eaf2` | 主文字 |
| `--muted` | `#6b7280` | `#98a0b3` | 次文字、表头、标签文字 |
| `--line` | `#e4e7ef` | `#262b3a` | 边框、分隔线 |
| `--brand` | `#4d6bfe` | `#7d92ff` | 主按钮、选中、链接、折线 |
| `--brand-weak` | `#eef1ff` | `#1d2340` | 选中项底（分组选中、导航 active） |
| `--ok` | `#1f9d55` | 同浅色 | 成功色（既有 `.tag.ok`/`.dot.ok`） |
| `--warn` | `#b26b00` | 同浅色 | 警告色（既有 `.tag.warn`） |
| `--warn-weak` | `#fff6e5` | `#2a2213` | 警告底 |
| `--radius` | `14px` | 同 | 卡片圆角（按钮 9px / `.btn.sm` 8px / 胶囊 999px） |
| `--shadow` | `0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)` | `0 1px 2px rgba(0,0,0,.4)` | 卡片/弹层阴影 |

既有**硬编码状态色**（读码核实，不再新造色值，页面沿用这些数）：绿 `#1d9f5f`（`.pl-status.status-running`、`.pl-msg.tone-ok`、`.down`）、橙 `#c98a1f`/`#e8a33d`（`.pl-msg.tone-warn`、`.pl-status.status-blocked`、`.pl-reason`）、红 `#d9534f`/`#e5484d`（`.btn.danger`、`.dot.bad`、`.up`、`.pl-dialog-error`）、绿 `#1f9d55`（`.tag.ok`、--ok）。**字号**：正文 14px（body）、页面 h1 22px、`.pl-head h2` 18px、面板 h3 15px、表格 12.5px、表头 11.5px、标签 11px。**字体**：系统栈 `-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`；等宽值 `ui-monospace, SFMono-Regular, Menlo, monospace`（既有用法 `styles.css:547, 1049`）。**间隔**：页面主区 `.main` padding `22px 26px 48px`；卡片内 14–16px；栅格 gap 10–14px。

### 1.3 既有可复用类与现状核对（读码结论，含缺口）

| 既有类 | 位置 | 本 FLOW 用于 | 读码结论 |
|---|---|---|---|
| `.btn` / `.btn.primary` / `.btn.ghost` / `.btn.sm` / `.btn.danger` / `:disabled` | `styles.css:185-196, 870-871` | 全部页面按钮 | `white-space:nowrap`；`:disabled{opacity:.55}` 不改盒尺寸 → 忙态高度不变（满足 AC-48） |
| `.card` / `.cards` | `styles.css:157-169` | U5 歌单卡片、U8 汇总卡 | `.card:hover{transform:translateY(-1px)}` 是全局行为；非可点卡片需在页面类里关掉（§3.4） |
| `.tag` / `.tag.primary` / `.tag.ok` / `.tag.warn` / `.tags` | `styles.css:171-178` | 状态胶囊、计数徽标、sources 标签 | `.tags` 是 flex 容器，**徽标本体是 `.tag`**；无 `.tag.danger`（新增 B-5）；`.tag` 无 `nowrap`（页面范围补 B-6） |
| `.panel` / `.row` / `.spacer` / `.muted` | `styles.css:200-220` | 面板、工具条 | 直接沿用 |
| `.pl-head` / `.pl-sub` / `.pl-head h2` | `styles.css:2026-2029` | 4 个 hub 页 + gp 页头 | hub 内由 `styles.css:2887-2889` 自动隐藏 `.pl-head > div:first-child`（避免与顶栏重复），页头文案仍按 §8 写在首块 |
| `.pl-msg` / `.tone-ok` / `.tone-warn` | `styles.css:2076-2078` | 全部消息条（U12） | 存在；无「淡入」transition（新增 M-16 由 `.pl-msg` 上的页面类实现） |
| `.pl-field-input` / `.pl-field` / `.pl-field-label` / `.pl-field-hint` / `.pl-field-check` | `styles.css:2089-2103` | 表单控件 | `:focus` 品牌描边；无 `:disabled` 样式（页面类补 opacity .55） |
| `.pl-dialog*`（520px 弹窗壳）与 `.dialog/.dialog-inner/.dialog-head/.dialog-actions`（720px） | `styles.css:2117-2135`、`233-244` | 页面弹窗 | `.dialog` **无 max-height** → 新增 B-2 可滚动壳（AC-48 要求 height ≤ 0.9·innerHeight 且可滚动） |
| `.empty` | `styles.css:248-250` | 各页空态 | 40px 上下留白、居中、`--muted` |
| `.skeleton` | **仅 `styles.css:2593` `.ext-card.skeleton{opacity:.78}`** | U2/U4/U5/U8 加载骨架 | **不存在通用骨架类**（G-01）→ 新增 B-1 |
| `.ln-tabs` / `.ln-tab` / `.ln-tab.on` | `styles.css:2233-2244` | U1/U8/U10 切页视觉基准 | `.on` = `--brand` 底 + 白字（与 U1 选中定义一致） |
| `.mk-tab` / `.mk-tab.active` | `styles.css:405-416` | — | `.active` 是 `--panel` 底 + `--text`（**与 U1 选中定义不一致**，G-02；只借尺寸/圆角，不借选中色） |
| `.mk-table` / `.mk-dialog` / `.mk-input` | `styles.css:335-343, 526-543` | 参考数值 | `.mk-table` 首列固定 38%、数字右对齐，是投资页特异规则 → 新页面改用自有 `.pm/.pp/.pw/.gp-table`（B-3），只沿用其视觉值 |
| `.pl-toggle` / `.pl-toggle.on` | `styles.css:2069-2075` | U10 启用开关 | `.on` 绿描边；`:disabled{opacity:.5}`；有 `transition: all .18s`（**既有 180ms 超 150ms**，属既有类不动，新页面只需注明沿用） |
| `.flash` / `flashNotice` | `styles.css:390-400`、`app.js:1069-1079` | — | `flashNotice` 是 `app.js` 内部函数，**未挂 window**；`window.workbenchToast` 在 `public/*.js` 中**不存在**（`plugins-ui/skills/index.js:24` 用可选链空转）。→ 新页面一律用页内 `.pl-msg`（C-2），不依赖全局 toast |
| `window.workbenchConfirm({title,message,okText,danger})` | `app.js:2823-2862` | U3/U7/U9/U10 确认弹窗 | 返回 `Promise<boolean>`；`danger` 默认 `true`；`okText` 默认「确定」 |
| `:focus-visible` 全局描边、`prefers-reduced-motion` 全局归零 | `styles.css:1054-1061` | 键盘焦点 / 动效降级 | 所有新动效自动被 reduced-motion 归零（无需额外媒体查询） |

### 1.4 新增视觉基线（本 FLOW 新增，**只在 `public/styles.css` 末尾追加**，不改既有段）

> 命名遵循「页面自有前缀」原则（设计 §9 前言）：`pm-` 端口转发、`pp-` 端口占用、`mp-` 歌单、`pw-` 密码库、`gp-` 模拟交易。已确认五个前缀在 `public/styles.css` 无占用。B-1/B-2/B-3/B-4/B-5/B-6/B-7 为**共享基线**，由 P-1 的公共卡一次落地（见 §9），页面卡只追加自己前缀段。

**B-1 通用骨架（无动画；`.skeleton` 仅加 `opacity:.78`，与既有 `.ext-card.skeleton` 同值，不回归 integrations 页）**

```css
/* ---- FLOW-001 共享基线：骨架（无 shimmer / 无持续动画） ---- */
.skeleton { opacity: .78; }
.skeleton-row {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
}
.skeleton-row:last-child { border-bottom: 0; }
.skeleton-bar {
  display: block; height: 12px; border-radius: 6px; flex: none;
  background: color-mix(in srgb, var(--line) 65%, transparent);
}
.skeleton-card {
  display: flex; flex-direction: column; gap: 10px;
  padding: 14px 15px; border-radius: var(--radius);
  border: 1px solid var(--line); background: var(--panel); box-shadow: var(--shadow);
}
```

用法（C-3）：骨架容器加 `class="skeleton" aria-busy="true" aria-hidden="true"`；行 = `<div class="skeleton-row">` 内若干 `<span class="skeleton-bar" style="width:22%">`（宽度用内联百分比，枚举见各 U）；卡片 = `<div class="skeleton skeleton-card">`。

**B-2 可滚动弹窗壳（叠在 `.dialog` 上使用；不影响 `#ask-dialog`）**

```css
/* ---- FLOW-001 共享基线：可滚动弹窗（AC-48：≤0.9 视口高、可滚动） ---- */
.pm-dialog[open], .pw-dialog[open], .gp-dialog[open] {
  display: flex; flex-direction: column; max-height: 90vh;
}
.pm-dialog .dialog-inner, .pw-dialog .dialog-inner, .gp-dialog .dialog-inner {
  flex: 1 1 auto; min-height: 0; max-height: 90vh; overflow: hidden;
}
.pm-dialog-body, .pw-dialog-body, .gp-dialog-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
.pw-dialog { width: min(480px, 92vw); }
```

用法：`<dialog class="dialog pm-dialog">`（`showModal()` 打开）；内部 `<div class="dialog-inner">` → `.dialog-head` + `.pm-dialog-body`（可滚动区）+ `.dialog-actions`（固定底部）；错误行复用 `.pl-dialog-error`（`#e5484d`、`min-height:16px`、`:empty` 隐藏）。`<dialog>` 必须只在 `[open]` 时 `display:flex`，否则会常显。

**B-3 表格容器与表（窄屏只在容器内横向滚动，不撑破页面；表头吸顶）**

```css
/* ---- FLOW-001 共享基线：表格容器（AC-48） ---- */
.pm-table-wrap, .pp-table-wrap, .pw-table-wrap, .gp-table-wrap {
  width: 100%; max-width: 100%; overflow: auto;
  border: 1px solid var(--line); border-radius: 12px; background: var(--panel);
}
.pm-table-wrap, .pp-table-wrap { max-height: 70vh; }
.pm-table, .pp-table, .pw-table, .gp-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.pm-table { min-width: 900px; }
.pp-table { min-width: 760px; }
.pw-table { min-width: 600px; }
.gp-table { min-width: 640px; }
.pm-table thead th, .pp-table thead th, .pw-table thead th, .gp-table thead th {
  position: sticky; top: 0; z-index: 1;
  text-align: left; font-weight: 500; font-size: 11.5px; color: var(--muted);
  padding: 8px 10px; background: var(--panel); border-bottom: 1px solid var(--line);
  white-space: nowrap;
}
.pm-table td, .pp-table td, .pw-table td, .gp-table td {
  padding: 8px 10px; vertical-align: middle; text-align: left;
  border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
}
.pm-table tbody tr:last-child td, .pp-table tbody tr:last-child td,
.pw-table tbody tr:last-child td, .gp-table tbody tr:last-child td { border-bottom: 0; }
.pm-table .num, .pp-table .num, .pw-table .num, .gp-table .num {
  text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap;
}
.pm-table tbody tr, .gp-table tbody tr { transition: background-color .12s ease-out; }
.pm-table tbody tr:hover { background: var(--panel-2); }
```

**B-4 页内切页（U1/U8 选中 = `--brand` 底 + 白字，与 `.ln-tab.on` 同值；含 120ms 过渡与禁用态）**

```css
/* ---- FLOW-001 共享基线：页内切页（值取自 .ln-tab/.ln-tab.on） ---- */
.pm-tabs, .gp-tabs { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.pm-tab, .gp-tab {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 12px; border-radius: 999px; cursor: pointer;
  font: inherit; font-size: 12.5px; line-height: 1.5; white-space: nowrap;
  color: var(--muted); background: var(--panel-2); border: 1px solid var(--line);
  transition: background-color .12s ease-out, color .12s ease-out, border-color .12s ease-out;
}
.pm-tab:hover, .gp-tab:hover { color: var(--text); border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
.pm-tab:active, .gp-tab:active { transform: translateY(1px); }
.pm-tab.on, .gp-tab.on { color: #fff; background: var(--brand); border-color: var(--brand); }
.pm-tab:disabled, .gp-tab:disabled { opacity: .55; cursor: default; transform: none; }
.pm-tab .pm-count {
  flex: none; white-space: nowrap; font-size: 11px; line-height: 1.5;
  padding: 0 6px; border-radius: 999px; font-variant-numeric: tabular-nums;
  color: var(--muted); background: var(--panel); border: 1px solid var(--line);
}
.pm-tab.on .pm-count { color: #fff; background: transparent; border-color: color-mix(in srgb, #fff 55%, transparent); }
```

**B-5 危险语义胶囊（`failed` 状态、错误徽标）**

```css
.tag.danger { color: #d9534f; border-color: color-mix(in srgb, #d9534f 45%, var(--line)); background: color-mix(in srgb, #d9534f 8%, var(--panel)); }
```

**B-6 新页面范围内胶囊不换行、不被 flex 压缩（checklists 塌陷类）**

```css
.pm .tag, .pp .tag, .mp .tag, .pw .tag, .gp .tag { white-space: nowrap; flex-shrink: 0; }
```

**B-7 新 keyframes（时长已按 §10 clamp 到 150ms；reduced-motion 由 `styles.css:1059` 全局归零）**

```css
@keyframes pw-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
@keyframes gp-flash { 0% { background: color-mix(in srgb, var(--brand) 22%, transparent); } 100% { background: transparent; } }
.pw-input.pw-shake { animation: pw-shake .15s ease-in-out 1; }
.gp-kpi-v.gp-flash { animation: gp-flash .15s ease-out 1; border-radius: 6px; }
```

### 1.5 外部素材校准（LESSON-022 两步校准）

- `01-design.md` §2.3 的 ESSENCE-001~010 为**功能/架构做法**借鉴，不含任何外部视觉风格、配色、图标或版式参考；ESSENCE-011~015 不借。`STUDY-001` 中无视觉稿/截图类参考条目。
- 因此本 FLOW **无外部视觉参考需要风格翻译**：视觉词汇 100% 取自本项目 `public/styles.css` 与 `public/app.js` 既有约定（§1.2/§1.3）；与项目既有规范冲突处一律以项目规范为准，冲突项已登记 §8。
- 未引入任何图片、图标字体、图标库、图表库、CSS 框架、外链资源。

## 2. 分辨率与适配

- **设计基准**：1920×1080（桌面，侧栏 248px，内容宽 ≈ 1620px）；**验收视口**：1280×800 与 1920×1080（AC-48）。
  - 1280×800：侧栏 248 + 主区左右 26×2 → 内容宽 980px；`70vh = 560px`；`90vh = 720px`。
  - 1920×1080：内容宽 1620px；`70vh = 756px`；`90vh = 972px`。
- **页面挂载点**：hub 切页挂 `#content > .hub-panel > #<id>-root`（`app.js:601`）；gp 挂 `#content > #gp-root`（`app.js:634`）。页面根统一 `<div class="pm|pp|mp|pw|gp">`，根节点不设固定宽度，**继承主区宽度**（`min-width:0` 依赖 `.main{min-width:0}`，`styles.css:114`）。
- **断点表**（只新增页面私有媒体查询，不改全局断点）：

| 断点（视口宽） | 影响页面 | 行为 |
|---|---|---|
| ≤ 1100px | gp 账户汇总卡 | `.gp-kpis` 4 列 → 2×2（`styles.css:915` 既有 `.mk-kpis` 为 4 列固定，所以新类自带媒体查询） |
| ≤ 1080px | gp 账户 `.gp-acct-split` | `minmax(0,1fr) 300px` → 单列（持仓→下单→绩效→成交明细 顺序不变） |
| ≤ 980px（沿用既有 `.two-col` 断点） | gp 策略 `.gp-strat-grid` | 左列表 260px+右编辑 → 单列（列表在上） |
| ≤ 900px（U7 指定） | 密码库 `.pw-cols` | 双栏 → 单栏，左分组栏折叠为右栏顶部的 `<select>` |
| ≤ 820px（既有侧栏折叠断点，`styles.css:254`） | 全部 | 侧栏变顶栏；页面内容宽 = 视口宽；表格仅容器内横向滚动 |
| 弹窗（任意视口） | 全部 | 宽 `min(720px, 92vw)`（`.dialog`），密码库弹窗 `min(480px, 92vw)`；高 `≤90vh` 内部滚动（B-2） |

- **防溢出硬规则（全部 5 个页面必须满足 `document.documentElement.scrollWidth <= clientWidth`）**：
  1. 任何表格必须包在 `.pm|pp|pw|gp-table-wrap` 内（`overflow:auto`）；表格以 `min-width` 固定列宽下限，**不允许**靠压缩单元格适配窄屏。
  2. 弹性文本列一律四件套：`flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`；被截断的文本必须带 `title` 展示全文。
  3. 所有胶囊/标签/计数：`white-space:nowrap; flex-shrink:0`（B-6）。
  4. 长值（密码值、长文本摘要、IP、域名）：只在其自身容器内 `overflow-x:auto` 或 `overflow-wrap:anywhere`，**不得**撑开父容器；`min-width:0` 必须写在弹性父级上。
  5. 页面根与两栏/三栏容器都声明 `min-width:0`（grid 子项默认 `min-width:auto` 会被长内容撑破，显式写 `minmax(0, …)` 或 `min-width:0`）。

- **极端数据形态表（AC-48 的「长名称/500 行/长值」逐项落点）**：

| 形态 | 落点页面 | 处理 |
|---|---|---|
| 规则名 64 字符 / 域名 253 字符×20 | U2 | 名称列 `.pm-name`：`max-width:180px` + 四件套 + `title`；域名列：只显第 1 条 + `+N` 胶囊（`.tag`），`title` 列全量；整表 `min-width:900px`，超宽只在容器内滚动 |
| 规则 500 条 | U2 | 表格容器 `max-height:70vh; overflow:auto`，表头吸顶；一次性渲染 500 行（≤500 行预算），行内按钮用**事件委托**（tbody 一个 click 监听，`data-act`/`data-type`/`data-name` 分派），不留 1500 个监听器 |
| 端口 2000 行 / IPv6 地址 45 字符 | U4 | 容器 `max-height:70vh; overflow:auto`；地址列 `white-space:nowrap`；`min-width:760px`；筛选只重绘 tbody（`DocumentFragment`），不重绘工具条 |
| 歌单 200 目录 / 单目录 1000 曲 | U5 | 卡片默认折叠（只渲染卡片头与计数，不渲染曲目行）；展开时渲染该歌单曲目，容器 `max-height:60vh; overflow-y:auto`；曲目名四件套 + `title`（G-14：>200 首展开的性能口径） |
| 密码值 8192 字节 / 分组名 64 字符 / 条目名 100 字符 | U7 | 值行 `.pw-val`：`display:block; max-width:100%; overflow-x:auto; white-space:nowrap; font-family:ui-monospace,...`（只在本行内横向滚动）；分组名/条目名四件套 + `title`；表格 `min-width:600px` |
| 持仓 ≤20 只 + 成交 2000 笔 | U8/U9 | 持仓表一次渲染（≤20 行）；成交明细分页 20 条/页 + 「加载更多」（每次追加 20 行，上限 2000，不一次渲染） |
| 策略 30 节点 / 60 连线 | U10 | 节点卡与连线行均为表单行（每行约 44–72px 高），列表自然纵向滚动；不画布、不绝对定位，无重叠可能 |
| 绩效快照 365 天 | U9 | SVG 折线抽稀到 **≤200 点**（§10 预算，见 §7.2）；`days` 固定请求 30（`GET /api/gp/performance?days=30`）时点 ≈31 |
| 网关消息/错误文案 ≤300 字符 | 全部 | `.pl-msg` 内 `overflow-wrap:anywhere`；不换行的只有胶囊 |

- **弹窗/卡片高度约束（AC-48）**：`.pm-dialog/.pw-dialog/.gp-dialog` 走 B-2（`max-height:90vh`，body 滚动，标题与操作栏固定）；`.pw-card`（U6 居中卡片）`max-width:420px; width:100%; margin:0 auto; max-height:90vh; overflow-y:auto`，外层 `.pw-center{display:flex; justify-content:center; padding:4vh 0}` → 保证 `top ≥ 0 && bottom ≤ innerHeight`。

## 3. 界面设计（逐界面对照 01-design.md §9）

**U1~U12 总览（模板表；细化规格见对应小节；产出物链接列 = 本文件小节，无位图产出）**

| UI# | 界面 | 布局说明（分区/层级） | 元素状态（列全情况） | 产出物链接 |
|---|---|---|---|---|
| U1 | 端口转发 · 页头与类型切页 | 页头 `.pl-head`（标题+新建）→ `.pl-msg` → `.pm-bar`（`.pm-tabs` 9 个切页+计数徽标 · 右「全部检查」） | 普通/悬停/按下/选中 `.on`/聚焦/禁用（加载中）/计数徽标选中反白/空·加载·错误（见 U2） | 本文件 §3.2 |
| U2 | 端口转发 · 规则表 | `.pm-table-wrap`（`max-height:70vh` 表头吸顶）> 8 列 `table.pm-table` | 行悬停；健康胶囊 5 态 + `error`→不可用；启用/停用；操作按钮普通/悬停/按下/聚焦/禁用（检查中…）；空态/加载骨架 6 行/错误条/截断（名称·域名四件套+`title`） | 本文件 §3.3 |
| U3 | 端口转发 · 新建/编辑弹窗 | `dialog.dialog.pm-dialog`（B-2 ≤90vh）：标题 → `.pm-dialog-body`（2 列表单）→ 错误行 → 操作栏 | 输入 普通/悬停/聚焦/禁用(编辑态名称·类型)；checkbox 普通/选中；保存按钮 普通/悬停/按下/聚焦/禁用「保存中…」；错误行（冲突/重名/校验）；加载无（弹窗内不做骨架） | 本文件 §3.4 |
| U4 | 端口占用 · 工具条与表 | `.pl-head`（刷新）→ `.pl-msg` → `.pp-trunc` → `.pp-bar`（筛选/更新于/sources）→ `.pp-table-wrap` 7 列 | 刷新按钮 普通/悬停/按下/聚焦/禁用（刷新中…）；筛选 普通/聚焦/禁用(不设)；行只读无悬停；状态胶囊 LISTEN 绿/其它灰；空态/降级态/无命中三文案；加载骨架；截断条；错误条 | 本文件 §3.5 |
| U5 | 歌单 · 状态条与卡片 | `.pl-head`（生成歌单）→ `.pl-msg` → `.mp-status` 状态条 → `.mp-note` 摘要 → `.mp-cards` 歌单卡（折叠/展开曲目行） | 状态点 绿/灰（配合文字）；生成按钮 普通/悬停/按下/聚焦/禁用（扫描中…/未配置/downloadBaseUrl 未配）；卡片（不可点，无悬停抬升）；折叠按钮 普通/悬停/按下/选中=展开；下载链接 普通蓝/悬停下划线/聚焦；空态/加载 3 骨架卡/错误条/截断胶囊 | 本文件 §3.6 |
| U6 | 密码库 · 锁定/设置卡片 | `.pw-center` > `.pw-card`（≤420px，≤90vh 可滚）：标题 → 说明 → 表单 → 错误行 → 主按钮 | 输入 普通/悬停/聚焦/禁用(提交中)/错误红描边+抖动；按钮 普通/悬停/按下/聚焦/禁用(长度不足/不一致/提交中)「解锁中…」「设置中…」；卡片淡入；不可用态（503）；错误行 全部映射 | 本文件 §3.7 |
| U7 | 密码库 · 已解锁双栏 | `.pw-cols`（左 220px 分组 / 右 `min-width:0` 条目表，≤900px 折叠为下拉）；页头右侧 倒计时胶囊 + `.btn.danger` 锁定 | 分组项 普通/悬停/按下/选中 `.on`（120ms 高亮）/聚焦/禁用；条目表 行只读；显示/隐藏 切换 + `aria-pressed`；操作按钮 普通/悬停/按下/聚焦/禁用；值隐藏 `••••••••`/显示等宽横滚；倒计时 正常/≤5min 橙/到 0；弹窗×3；空态×2；加载骨架；错误（401/428/500/503/404） | 本文件 §3.8 |
| U8 | 模拟交易 · 切页与账户卡 | `.gp-tabs` 3 切页 → `.gp-kpis` 4 汇总卡 → `.gp-acct-split`（持仓表 ｜ 下单）→ 绩效 → 成交明细 | 切页 普通/悬停/按下/选中/聚焦；汇总卡 数值 正/负/中性；持仓表 行悬停 · 缺价行（`—`+「缺价」胶囊+灰）；「卖出」按钮 普通/悬停/按下/聚焦；空态/加载骨架/错误条 | 本文件 §3.9 |
| U9 | 模拟交易 · 下单表单与成交明细 | 右侧 `.gp-order`（方向分段 → 代码+下拉 → 数量步进 → 预估 → 提交）；`.gp-trades`（分页表 + 加载更多 + 重置账本）+ 绩效 SVG | 分段 普通/悬停/选中（买绿·卖红滑块 120ms）/禁用；搜索下拉项 普通/悬停/选中；步进按钮 普通/悬停/按下/禁用；预估 `—`/数值；提交 普通/悬停/按下/聚焦/禁用「提交中…」；成交行标签 买绿/卖红；加载更多 普通/禁用「加载中…」；成功闪一次 | 本文件 §3.10 |
| U10 | 模拟交易 · 策略列表与编辑器 | `.gp-strat-grid`（左列表 260px ｜ 右编辑器：头部/校验条/执行结果卡/节点卡列表/连线表/层级概览 + 最近执行 `<details>`） | 列表项 普通/悬停/按下/选中/聚焦；开关 `.pl-toggle` 普通/开/关/禁用；节点卡 增删淡入、上移/下移禁用；连线行下拉；保存/执行按钮 普通/悬停/按下/禁用「保存中…」「执行中…」；执行结果卡 状态胶囊 绿/橙/红/灰 + 节点行；空态/加载骨架/错误条 | 本文件 §3.11 |
| U11 | 模拟交易 · 分析切页 | 代码+分析 → 评分环/报价/指标网格（12 格）→ K 线小图 → AI 解读区 | 分析按钮 普通/悬停/禁用「分析中…」；评分环 SVG（看多绿/中性灰/看空红）+ 评级胶囊；指标缺失 `—`；AI 按钮 普通/禁用（未分析/AI 关闭/插件停用）/「AI 分析中…」；文本区淡入；空态/加载骨架/错误条 | 本文件 §3.12 |
| U12 | 通用：消息条/确认弹窗/局部刷新 | `.pl-msg` 槽位；`window.workbenchConfirm`；局部替换对应节点 | ok 3s 自动消失 / warn 停留至下次操作；淡入 150ms；忙碌按钮 disabled+文案、高度不变；危险操作确认（删除规则/条目、锁定、重置账本） | 本文件 §3.13 |

### 3.0 通用对接契约（C1~C12，所有新页面共用）

- **C1 页面根与页头**：根 `<div class="pm|pp|mp|pw|gp">`；首块 `.pl-head`：`<div><h2>标题</h2><p class="pl-sub">副标题</p></div>` + `<div class="pm-head-actions">…</div>`（右侧操作）。hub 内标题块被 `styles.css:2887-2889` 自动隐藏（与 plugins/skills 页一致）；gp 为独立入口，标题块正常显示（与 learn/life 页的 `.ln-head` 同构，顶栏同名的重复为既有模式）。**页面不自行改 `#page-title`/`#page-hint`**。
- **C2 消息条（U12）**：每页仅一个槽位 `state.msg = {text, tone}`，渲染在 `.pl-head` 之后、主内容之前：`<div class="pl-msg tone-${tone}" role="status" aria-live="polite">`。`tone ∈ ok|warn`（不用 neutral；静态提示如截断条另设 `.pp-trunc`/`.mp-note` 等普通 div）。**字号/边距沿用 `.pl-msg`**；`overflow-wrap:anywhere`。**ok**：3s 后自动移除（`setTimeout` 句柄存 `state.msgTimer`，新消息覆盖前先 `clearTimeout`）；**warn**：停留到下一次用户操作（任何新的提交/切换/刷新开始或成功时清除/替换；用户不可手动关闭）。出现 `opacity 0→1` 150ms（M-16）；消失瞬时移除（等价可跳过）。`destroy` 时 `clearTimeout`。**不调用 `window.workbenchToast`/`flashNotice`**（不存在的全局，见 §1.3）。
- **C3 忙态按钮**：请求期间 `disabled` + 文案切换（示例：「保存中…」「检查中…」「解锁中…」「扫描中…」「执行中…」「提交中…」「分析中…」「刷新中…」「锁定中…」「AI 分析中…」「解锁中…」）+ 既有 `.btn:disabled{opacity:.55}`；`aria-busy="true"`；**不新增旋转/闪烁动画**（G-04）。文案切换引起的宽度变化允许，**高度差 ≤1px**（`.btn` padding 不变 + `white-space:nowrap` 已具备；建议给文案会变的提交类按钮加 `min-width:88px` 减少抖动，但不强制）。同一操作重复点击由 `disabled` 拦截；不同按钮互不禁用（除页面明确写的）。
- **C4 确认弹窗**：一律 `window.workbenchConfirm({title, message, okText})`（`danger` 默认 true）；返回 `false`/`undefined` 视为取消（不发起请求）。**禁止 `window.confirm/alert`**。
- **C5 错误映射**：`fetch` 返回非 2xx 或 `data.ok === false` → 取 `data.error?.message`（中文 ≤300 字符）与 `data.error?.code`。统一映射优先级：
  1. `error.code === 'PLUGIN_UNAVAILABLE'` → warn 条固定文案「插件未启用或装载失败，去 系统 → 插件 查看」；
  2. 页面 §3 各自列出的 code 专用文案；
  3. 其余 → warn 条「读取失败：{message}」（读）/「保存失败：{message}」（写）/ 操作动词 +「失败：{message}」（删除/执行等）；
  4. `fetch` 抛错（断网/超时）→ 视为 `message = error.message || '网络异常'`。
  **另：`data.ok === false` 且 HTTP 200 也必须当错误处理**（`stock-analysis` 的 `INSUFFICIENT_DATA`/`DATA_UNAVAILABLE` 走此形态）。
- **C6 请求与销毁**：GET 用 `cache:'no-store'`；`mount(root, ctx)` 返回 `{destroy}`，`destroy` 清：所有 `setTimeout`（消息条、防抖、倒计时）、未完成请求的 `AbortController`（若有）、`window`/`document` 监听、`dialog` 节点（若挂在 body 上需移除）。切页由 `app.js` 调 `destroy`（`app.js:487-492`）。
- **C7 禁做项（对应派发词/设计 §3.2 #8）**：不写 `localStorage`/`sessionStorage`/cookie；不写内联事件属性（`onclick="..."` 字符串）；不调 `console.*`；**不用 `setInterval`**（倒计时/防抖用单次 `setTimeout`，见 §3.7）；不引外链字体/图标/CDN/第三方库；用户数据只用 `textContent`（不用 `innerHTML` 拼数据）；页面不 `import` 除自身同目录模块以外的第三方模块。
- **C8 焦点/键盘**：交互只用原生 `button`/`input`/`select`/`textarea`/`a`；`div/span` 不加 `onclick`（若不得不加，需 `role="button" tabindex="0"` + Enter/Space，同 `public/a11y.js` 的 `makeActivatable` 语义）；焦点可见依赖全局 `:focus-visible`；弹窗用原生 `<dialog>.showModal()`（自带焦点陷阱与 Esc 关闭；Esc 关闭时等同取消）。
- **C9 数字/文本格式**：金额/数值 `font-variant-numeric: tabular-nums`（`.num` 或专用类）；金额 2 位小数 + 千分位 + `¥`（如 `¥100,000.00`）；盈亏带正负号与百分数（`+¥1,234.00 (+1.23%)`、`-¥…`、`0.00 (0.00%)` 中性色）；价格/成本 2 位小数（`title` 保留更多位）；比例 2 位小数；百分比 2 位小数 + `%`；时长 `{ms}ms`；时间：`更新于 HH:mm:ss`（本地时区，`title` 给完整日期时间），表格时间 `YYYY-MM-DD HH:mm`（本地）；**缺失值统一显示 `—`**（`--muted`），不得显示 `undefined`/`null`/`NaN`；空数组/无值字段一律 `—`。
- **C10 表格约定**：列头为 `<thead><th>`，文本列左对齐，数字列 `class="num"` 右对齐；**空值 `—`**；行无操作时不设 `cursor:pointer` 与悬停高亮（仅 U2/gp 可悬停行）。只读表格容器 `role` 不需要，`<table aria-label="…">` 必填（如 `aria-label="端口转发规则"`）。
- **C11 截断四件套 / 防塌陷**：见 §2 硬规则 2~5；每个页面在 `§3.x` 的「防塌陷」行列出本页承受截断的列。
- **C12 颜色语义不单靠颜色**：所有状态用「文字 + 颜色」双编码（状态胶囊带文案：健康/不可用/超时/未知/未检查；成功/部分失败/失败/跳过；启用/停用；看多/中性/看空；缺价）——色弱用户也能读；红绿语义见 G-05。

### 3.1 N1 导航接入（不占 U 编号）

**布局与状态**（全部由既有 `app.js` 渲染，美术只约束视觉结果，不要求改样式）：

- 系统 hub 切页：`HUBS` 的 `system.tabs` 追加 4 个 `{id, name, kind:'page'}`：`port-manager` 端口转发、`port-panel` 端口占用、`music-playlist` 歌单、`password-manager` 密码库（追加在「设置」之后，共 9 个切页）。切页按钮即 `.ln-tab`/`.ln-tab.on`（`app.js:513-528`），带 `role="tab"`、`aria-selected`。
  - 状态：普通 = `--muted` 文字 + `--panel-2` 底 + `--line` 边；悬停 = 文字 `--text` + 品牌 35% 边框；选中 = `--brand` 底 + 白字 + 600 字重；聚焦 = 全局 `:focus-visible` 2px 品牌描边；禁用 = 不存在（不满足 `hubTabVisible` 的 tab 直接不渲染，`app.js:377-381`）。9 个切页在 1280×800 下按 `.ln-tabs{flex-wrap:wrap}`（`styles.css:2233`）折成 2 行，不产生横向溢出。
- 侧栏兜底入口：`模拟交易`（`#/gp`，`order:20`，`navTitle:'模拟交易'`）由 `app.js:323-327` 兜底循环渲染为 `#nav a`：普通 = 文本 `--text`；悬停 = `--panel-2` 底；选中 = `.active` 品牌弱底 + 品牌字 600（`styles.css:84-87`）；聚焦 = 全局描边。是兜底项的**唯一**新增项，位于侧栏链接末尾（在「系统」之后）。
- 旧路由：`#/port-manager`、`#/port-panel`、`#/music-playlist`、`#/password-manager` → `LEGACY_ROUTES` 重定向到 `#/system/<id>`（`history.replaceState`，`app.js:395-400`）；`#/gp` 直开。
- 对接契约：`plugins-ui/manifest.json` 追加 `{"path":"port-manager"}` 等 5 项；每页 `export default { id, title, navTitle, hint?, order, mount }`，`order` 为 74/75/76/77（`port-manager`/`port-panel`/`music-playlist`/`password-manager`）、`20`（`gp`）。`title/navTitle` 按 §8：端口转发/端口；端口占用/端口占用；歌单/歌单；密码库/密码；模拟交易/模拟交易。**`gp` 建议补 `hint:'模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH'`**（G-20）。

### 3.2 U1 端口转发 · 页头与类型切页

**布局（从上到下）**

```
div.pm
├─ div.pl-head
│   ├─ div  →  h2「端口转发规则」 + p.pl-sub「FRP 代理规则，改完记得跑一次自动同步链」   (hub 内隐藏)
│   └─ div.pm-head-actions → button.btn.primary 「新建规则」
├─ div.pl-msg[.tone-ok|.tone-warn]            (C-2 消息条槽位，条件渲染)
├─ div.pm-bar (flex wrap, gap 8, align center)
│   ├─ div.pm-tabs[role=tablist][aria-label=规则类型]   ← 9 个 button.pm-tab（全部 + 8 类型）
│   │     每个：<span>名称</span><span class="pm-count">计数</span>
│   ├─ span.spacer
│   └─ button.btn.sm 「全部检查」
└─ div.pm-table-wrap > table.pm-table ...      (U2)
```

**元素与状态**

- **类型切页按钮 `.pm-tab`**（role="tab"，`aria-selected`）：普通 = `--muted` 字 + `--panel-2` 底 + `--line` 边；悬停 = `--text` + 品牌 35% 边；按下 = `translateY(1px)`；选中 `.on` = `--brand` 底 + 白字（含计数徽标反白，见 B-4）；聚焦 = 全局 `:focus-visible`；禁用（首次加载 / 切换加载中）= `opacity:.55`（`disabled` 属性），加载完成后恢复。键盘：Tab 逐项、Enter/Space 触发（原生 button）。
- **计数徽标 `.pm-count`**：普通 = `--panel` 底 + `--line` 边 + `--muted` 字 11px；选中父级时 = 透明底 + 白字 + 55% 白边；**不换行、不收缩**（B-4）。计数来源：全部 = `total`；单类型 = `typeCounts[type] ?? 0`（缺失显示 `0`，不显示 `—`）。
- **「新建规则」`.btn.primary`**：普通 = `--brand` 底白字；悬停 = `filter:brightness(1.05)`（既有）；按下 = `translateY(1px)`（80–120ms）；聚焦 = 全局描边；禁用（列表首次加载中 / `DATA_CORRUPT` 时）= `opacity:.55`；文案不变。打开 U3 弹窗（新建态）。
- **「全部检查」`.btn.sm`**：普通/悬停/按下同 `.btn`；进行中 = `disabled` + 文案「检查中…」；无行可查（当前 tab 过滤后 0 条）时 `disabled`（文案不变）；`DATA_CORRUPT` 时 `disabled`。
- **截断态**：无（本页不设截断）；**空态**：见 U2；**加载态**：见 U2。

**极端数据 / 防塌陷**：9 个切页按钮在 1280 内容宽 980 下按 `flex-wrap` 折成 2 行（`全部` + 8 类型 + 徽标 ≈ 760px，单行可容纳；`全部检查` 右对齐由 `.spacer` 撑开）；切页长文案不存在（固定 9 个），计数最多 4 位（500 上限），徽标 `nowrap`。

**对接契约**：`GET /api/port-manager/proxies?type=<type>`（切页切换即请求，带 `cache:'no-store'`；`type` 省略=全部）→ `{ok:true,total,proxies,typeCounts}`；`GET /api/port-manager/proxies/types` → `{ok:true,types:[…8]}`（首屏与列表并行请求；若失败退回固定 8 类 `tcp,udp,http,https,stcp,xtcp,sudp,tcpmux` 并可重试）。切页顺序：`全部` + `types` 返回顺序。加载时切页 `disabled` 至本请求结束（§4.2「禁用（加载中）」）。状态类：`.pm-tab.on`；容器 `data-type` 记录当前类型（`all` 或类型名）。

### 3.3 U2 端口转发 · 规则表

**布局**：单表格，列顺序固定（宽参考为 1280 视口下）：名称（~170）· 类型（~76）· 本地地址（~190）· 远程端口（~80，右对齐）· 域名（~200）· 启用（~72）· 健康（~150）· 操作（~190，含 3 个 `.btn.sm`，`white-space:nowrap`）。整表 `min-width:900px`，容器 `max-height:70vh; overflow:auto`，`thead th` 吸顶（B-3）。`<table aria-label="端口转发规则">`。

**元素与状态**

- **行（`tr`，`data-type`、`data-name`）**：普通 = `--panel` 底；悬停 = `--panel-2`（120ms 过渡）；无选中态、无按下态（行本身不可点）。
- **名称列 `.pm-name`**：`max-width:180px` 四件套 + `title=name`（截断态）；普通文字 12.5px `--text`。
- **类型列**：`<span class="tag">tcp</span>`（默认灰胶囊，小写，`nowrap`）。
- **本地地址列**：`localIP:localPort`，`white-space:nowrap`，等宽数字（`tabular-nums`）；`localIP` 缺失时只显 `:{localPort}`；超宽由整表容器滚动承载（不截断，`title` 同文）。
- **远程端口列 `.num`**：数字右对齐；`remotePort` 缺失（http/https 类）→ `—`（`--muted`）。
- **域名列**：`customDomains` 为空 → `—`；1 条 → 文本四件套（`max-width:200px` + `title` 全量）；≥2 条 → 第 1 条 + `<span class="tag">+N</span>`，`title` 为全部域名换行拼接。`nowrap`。
- **启用胶囊**（非交互，纯展示）：`active===true` → `<span class="tag ok">启用</span>`；`active===false` → `<span class="tag">停用</span>`。不设悬停/按下（不绑事件）。
- **健康胶囊**（5 态 + 补充映射）：`未检查` = `<span class="tag">未检查</span>`（默认灰）；`healthy` = `<span class="tag ok">健康</span>`；`unhealthy` = `<span class="tag warn">不可用</span>`；`timeout` = `<span class="tag warn">超时</span>`；`unknown` = `<span class="tag">未知</span>`；**`error` 映射为「不可用」**（`.tag.warn`，`title` 显示 `error` 文本，G-06）。状态替换过渡：`color`/`border-color`/`background-color` 150ms（仅在替换时，不循环）。胶囊 `title` 固定写 `target`、`checkedAt`、`httpStatus`（如有）、`error`（如有）。胶囊右侧紧跟 `<span class="pm-hms muted">12ms</span>`（仅检查后出现；未检查不占位）。**胶囊文字 + 颜色双编码**（C-12）。
- **操作列按钮 `.btn.sm`**：「检查」「编辑」「删除」水平排（gap 6，`nowrap`）。
  - 普通 = 白底 `--line` 边；悬停 = `--panel-2`；按下 = `translateY(1px)`；聚焦 = 全局描边；禁用 = `opacity:.55`（「检查」进行中：`disabled` + 文案「检查中…」；「编辑」「删除」在「检查」进行中不禁用）；「删除」= `.btn.sm` 默认色（不用 `.btn.danger`；危险确认由弹窗 `okText:'删除'` 的既有 danger 样式承担）。
  - 点击委托：`tbody` 上单一 `click` 监听，读 `event.target.closest('button[data-act]')` → `act ∈ health|edit|del`。
- **空态**：`proxies.length===0` → 表格容器替换为 `<div class="empty">还没有转发规则，点右上角新建</div>`（无行、无表头）。
- **加载态**：`<div class="skeleton pm-skeleton" aria-busy="true" aria-hidden="true">` + 6 行 `.skeleton-row`，每行条宽：名称 22% / 类型 8% / 地址 16% / 端口 8% / 域名 16% / 启用 8% / 健康 10% / 操作 14%。
- **错误态**：错误条 `.pl-msg tone-warn`「读取规则失败：<message>」；`PLUGIN_UNAVAILABLE` → C-5 固定文案；`DATA_CORRUPT` → warn 条 + 列表区 `.empty`「规则文件损坏，已停止读写，请检查数据文件」（文案取自设计 §6 语义，用「读取规则失败：{message}」优先，不擅自新增提示句 → **以服务端 `error.message` 为准**）。错误时「新建规则」「全部检查」禁用。
- **只读/禁用**：本表无可编辑内联控件；整表在 `DATA_CORRUPT`/首次加载失败时为只读（无操作按钮）。
- **单条健康检查回填**：行内健康胶囊 → 新状态 + `ms`；不改其它行；不重绘整表（局部替换该行健康单元格 + 按钮恢复）；返回 `ok:false` 时行状态不变 + warn 条「检查失败：{message}」。
- **全量健康检查**：请求 `POST /api/port-manager/health-check-all?type=<当前>`；期间「全部检查」忙态（C-3）；返回后：按 `data[].name+type` 回填各行健康胶囊与 `ms`（未在 `data` 中的行保持原态）；顶部消息条：`已检查 N 条：健康 a / 不可用 b / 超时 c / 未知 d`，若 `truncated:true` 追加 `（已截断至 200 条）`；**tone 口径**：`b+c > 0` → `tone-warn`（停留至下次操作），否则 `tone-ok`（3s 消失）。`PLUGIN_UNAVAILABLE`/网络失败 → warn 条「检查失败：{message}」。计数：健康=`healthy`；不可用=`unhealthy`+`error`；超时=`timeout`；未知=`unknown`。

**极端数据 / 防塌陷**：见 §2 表（64 字符名、253 字符域名、500 行）；`.pm-table` 内可截断列：名称 / 域名（均带 `title`）；不可截断列：类型/启用/健康/操作（`nowrap`）。行高：单行 36–40px（`td` padding 8px 10px，操作按钮 `padding:4px 9px`）。

**对接契约**：
- 列表：`GET /api/port-manager/proxies?type=` → `{ok:true,total,proxies:[{name,type,localIP,localPort,remotePort,customDomains,plugin,active}],typeCounts:{…}}`；`plugin` 字段**不展示**（设计 §9 无此列）。
- 单条检查：`POST /api/port-manager/health-check/:type/:name` → `{ok:true,data:{name,type,status,target,checkedAt,ms,httpStatus?,error?}}`；404 `NOT_FOUND` → warn 条「检查失败：{message}」并保留原胶囊。
- 全量：`POST /api/port-manager/health-check-all?type=` → `{ok:true,data:[…],truncated}`。
- 删除：`DELETE /api/port-manager/proxies/:type/:name` → 200 `{ok:true}` → `.pl-msg tone-ok`「已删除规则 <name>」+ 重新拉当前 tab 列表与计数（切页徽标随之更新）。
- 健康结果仅存于页面内存（`Map<type+'\u0000'+name, health>`），与列表合并渲染；切 tab/刷新后重新进入为「未检查」（设计未要求持久化，不落 localStorage）。

### 3.4 U3 端口转发 · 新建/编辑弹窗

**布局**：`<dialog class="dialog pm-dialog" aria-labelledby="pm-dlg-title">`（B-2；`showModal`；`width: min(720px, 92vw)`）

```
dialog.dialog.pm-dialog
└─ form.dialog-inner[method=dialog]
   ├─ div.dialog-head → h2#pm-dlg-title「新建规则」/「编辑规则」 + button.btn.ghost.sm「×」(aria-label=关闭)
   ├─ div.pm-dialog-body
   │   ├─ div.pm-form (grid 2 列, gap 9)
   │   │   ├─ label.pm-field ── 名称 [input.pl-field-input]              (编辑态 disabled)
   │   │   ├─ label.pm-field ── 类型 [select.pl-field-input]             (编辑态 disabled)
   │   │   ├─ label.pm-field ── 本地 IP [input.pl-field-input placeholder=127.0.0.1]
   │   │   ├─ label.pm-field ── 本地端口 [input inputmode=numeric]
   │   │   ├─ label.pm-field ── 远程端口（tcp/udp 必填） [input inputmode=numeric]
   │   │   ├─ label.pm-field (跨 2 列) ── 自定义域名（http/https，一行一个） [textarea.pl-field-input rows=3]
   │   │   └─ label.pm-field (跨 2 列, 横向) ── [input type=checkbox class=pl-field-check] 启用
   │   └─ div.pl-dialog-error[role=alert]   ← 错误行（红色 #e5484d，≤2 行高，超出可滚）
   └─ div.dialog-actions
       ├─ span.spacer
       ├─ button.btn.ghost[type=button]「取消」
       └─ button.btn.primary[type=button]「保存」/ 编辑态「保存」
```

**字段与标签（§8 原文）**：名称、类型、本地 IP、本地端口、远程端口（tcp/udp 必填）、自定义域名（http/https，一行一个）、启用。`名称` 占位提示可留空；`类型` 选项 = `types` 8 类。

**元素与状态**

- **弹窗壳**：开 = 150ms 淡入 + 自 `translateY(2px)` 到 `0`（M-4）；关 = **立即**移除（不动画）；`::backdrop` 沿用 `.dialog::backdrop`；高度 ≤ 90vh，body 内部滚动，标题/底部操作栏固定（B-2）。Esc 或「×」/「取消」= 关闭且不发请求。
- **输入/文本域 `.pl-field-input`**：普通 = `--panel` 底 + `--line` 边；悬停 = 边 `color-mix(var(--brand) 30%, var(--line))`；聚焦 = 品牌 55% 描边（既有 `styles.css:2098`）+ 全局 focus-visible；禁用（编辑态的「名称」「类型」）= `opacity:.55` + `cursor:not-allowed` + `disabled`；只读不设；错误不标红单个字段（错误文案统一在错误行，字段保持原样）。
- **启用 checkbox `.pl-field-check`**：普通（未选）= 原生方框；选中 = 原生勾选（`accent-color: var(--brand)`）；聚焦 = 全局描边；禁用：不设。
- **「保存」`.btn.primary`**：普通/悬停/按下同既有；保存中 = `disabled` + 文案「保存中…」；聚焦 = 全局描边。
- **「取消」/「×」**：普通 `.btn.ghost`；保存中禁用（防止并发关闭造成的状态错位）。
- **错误行 `.pl-dialog-error`**：空 = 不占位（`:empty{display:none}`）；有错 = 红色 12px，多行 `white-space:pre-line`，最大 2 行高（`max-height:3.2em; overflow-y:auto`），`role="alert"`。**冲突 400**：每行一条 `conflicts[i].message`（如「远程端口 8080 已被规则 sh-port 使用」）；**重名 409**：`同名规则已存在`；`VALIDATION`：第一行 `error.message`（后端已按 §8 校验文案）；`LIMIT_EXCEEDED`：`error.message`；`NAME_IMMUTABLE`/404：`error.message`；`DATA_CORRUPT`：`error.message`；`PLUGIN_UNAVAILABLE`：C-5 固定文案。
- **焦点顺序（U3 硬要求）**：名称 → 类型 → 本地 IP → 本地端口 → 远程端口 → 自定义域名 → 启用 → 保存（DOM 顺序即此序）。打开时焦点落「名称」（新建）或「保存」（编辑）。编辑态「名称」「类型」`disabled` 跳过焦点（原生行为）。
- **预填（编辑态）**：`name`、`type`、`localIP`、`localPort`、`remotePort`、`customDomains.join('\n')`、`active`。
- **提交组装**：`{name, type, localIP, localPort: Number, remotePort: remotePort === '' ? undefined : Number, customDomains: 按行 trim 去空, active}`；空字符串字段不传（让后端按缺省语义处理）；不前端做业务校验（除 `type` 必填与数字转 Number），校验失败一律由后端 400 文案回显（不脑补业务规则）。

**对接契约**：新建 `POST /api/port-manager/proxies` → 201 `{ok:true,proxy}`；编辑 `PUT /api/port-manager/proxies/:type/:name` → 200 `{ok:true,proxy}`；400 `{ok:false,error:{code:'CONFLICT'|'VALIDATION'|'NAME_IMMUTABLE'|'LIMIT_EXCEEDED',message,conflicts?:[{type,port,existing,message}]}}`；409 `{code:'DUPLICATE'|'DATA_CORRUPT',message}`。成功：关闭弹窗（瞬时）+ `.pl-msg tone-ok`「已创建规则 <name>」（新建）/「已保存规则 <name>」（编辑，G-07）+ 重新拉当前 tab 列表与计数并重绘表格（保留 `state.health` 内存映射）。

**极端数据 / 防塌陷**：2 列表单在 720px 弹窗内每列 ≈ 320px；≤ 560px 视口时 `.pm-form` 单列（`@media (max-width:560px)`）；长名称/长域名由 input/textarea 自身滚动承载；错误行 2 行封顶可滚（AC-48 弹窗高度）。

### 3.5 U4 端口占用 · 工具条与表

**布局（从上到下）**

```
div.pp
├─ div.pl-head
│   ├─ div → h2「端口占用」+ p.pl-sub「本机（容器内与宿主机）正在监听的端口」
│   └─ div.pp-head-actions → button.btn 「刷新」      (刷新中 disabled 文案「刷新中…」)
├─ div.pl-msg[.tone-warn]（错误时）
├─ div.pp-trunc（截断提示条，`.pp-note` 值同 `.ln-note`：品牌 6% 底 + 左 3px 品牌边；仅 truncated 时渲染）
├─ div.pp-bar (flex wrap, align center, gap 8)
│   ├─ input.pl-field-input.pp-filter (placeholder「按端口、进程、地址过滤」, aria-label 同文案)
│   ├─ span.spacer
│   ├─ span.pp-updated.muted 「更新于 HH:mm:ss」(title 完整时间；无数据时不渲染)
│   └─ div.tags.pp-sources  → 每个来源一个 span.tag（如 `/proc`、`/host/proc`）
└─ div.pp-table-wrap > table.pp-table[aria-label=端口占用]   （空/降级/无命中时替换为 .empty）
```

**元素与状态**

- **「刷新」`.btn`**：普通/悬停/按下/聚焦同既有；按下 `translateY(1px)`（80ms）；刷新中 = `disabled` + 文案「刷新中…」；刷新中筛选框保持可用（本地过滤）。点击 → `GET /api/port-panel/ports?refresh=1`。
- **筛选输入 `.pp-filter`**：普通 = `--panel` 底 + `--line` 边；悬停 = 品牌 30% 边；聚焦 = 品牌 55% 边 + 全局 focus-visible；禁用 = 无（降级态也允许输入，只是无可过滤行）；`input` 事件 100ms 防抖（`setTimeout`，destroy 清除）→ 本地过滤，只重绘 `tbody`；无命中 → tbody 区替换为 `.empty`「没有匹配的端口」。
- **「更新于」文本**：12px `--muted`，`font-variant-numeric: tabular-nums`，内容 `更新于 HH:mm:ss`（由响应 `at` 本地化），`title` 给完整本地日期时间；数据为空/降级时不渲染。
- **sources 标签**：`.tag`（默认灰胶囊）逐项渲染 `sources[]` 字符串；无 `sources`（降级）时不渲染。
- **表列（§8 原文表头）**：协议 / 地址 / 端口 / 状态 / 进程 / PID / 服务。整表 `min-width:760px`，容器 `max-height:70vh; overflow:auto`，表头吸顶（B-3）。
  - 协议：`tcp`/`udp`（小写，`nowrap`）。
  - 地址：`address`，`white-space:nowrap`（U4 硬要求）；整表滚动承载超长 IPv6。
  - 端口：`.num` 右对齐。
  - 状态：`state === 'LISTEN'`（或 `LISTEN` 前缀）→ `<span class="tag ok">LISTEN</span>`；其它 → `<span class="tag">{state 原值}</span>`（灰）。空/未知 → `—`。
  - 进程：`process`；空 → `—`。
  - PID：`.num`；`pid == null` → `—`。
  - 服务：`service`；空 → `—`。
- **行**：只读表，不设 hover 高亮、不设 cursor:pointer、无选中态。
- **空态**（`available:true, count===0` 且无筛选）：`.empty`「当前没有解析到端口占用」。
- **降级态**（`available:false`）：表格区替换为 `.empty`「当前环境读不到 /proc（{reason}），端口占用不可用」；「更新于」/sources 不渲染；「刷新」保持可用（重试）。
- **无命中态**（有数据但筛选后 0 行）：`.empty`「没有匹配的端口」。
- **截断提示条 `.pp-trunc`**：`truncated===true` 时渲染，文案「超过上限，只显示前 {maxRows} 条」；页面取不到 `maxRows` 配置值 → 口径：`{maxRows}` 用响应 `count` 填入（后端按 `maxRows` 截断后 `count` 即实际上限）→ 显示「超过上限，只显示前 {count} 条」；`title` 补充原因（`maxRows`/`maxPids`，G-22）。不自动消失（属状态提示，非消息条）。
- **加载态**：首屏/刷新中：表格容器内渲染 6 行 `.skeleton-row`（协议 8% / 地址 26% / 端口 8% / 状态 10% / 进程 18% / PID 8% / 服务 12%），容器 `class="skeleton pp-skeleton" aria-busy="true" aria-hidden="true"`。
- **错误态**：网络/非 2xx（除 `available:false` 的 200 响应外）→ `.pl-msg tone-warn`「读取失败：{message}」（C-5），表格区保留上一次数据或 `—` 空容器（不显示空态文案，避免与错误混淆）；`PLUGIN_UNAVAILABLE` → 固定文案。

**对接契约**：`GET /api/port-panel/ports`（首屏/刷新不带 refresh；按钮触发带 `refresh=1`）→ `{ok:true,available,reason?,count,ports:[{protocol,family,port,address,state,pid,process,uid,inode,service,source}],sources,truncated,at}`。任何环境问题均为 200 `available:false`，**不显示错误条**，只显示降级 `.empty`。**无自动刷新**（页面无定时器；仅手动刷新；不在 `setInterval`）。筛选匹配字段：`String(port)`、`process`、`address`（大小写不敏感，子串匹配；不含 service/uid 以对齐 §4.2「端口/进程/地址」）。

**极端数据 / 防塌陷**：2000 行筛选只重绘 tbody；筛选防抖 100ms；地址列不截断（容器滚动）；协议/状态胶囊 `nowrap`；PID/端口 `.num nowrap`。

### 3.6 U5 歌单 · 状态条与卡片

**布局（从上到下）**

```
div.mp
├─ div.pl-head
│   ├─ div → h2「歌单」+ p.pl-sub（无 §8 副标题 → 副标题不写，仅标题）
│   └─ div.mp-head-actions → button.btn.primary 「生成歌单」（扫描中 disabled 文案「扫描中…」）
├─ div.pl-msg.tone-warn（未配置/不存在/超时/读取失败时；C-2）
├─ div.mp-status（状态条：两段 .mp-kv，flex wrap gap 12）
│   ├─ span.mp-kv → i.mp-dot[.ok|.gray] + span「根目录」+ code.mp-path 或「未配置」
│   └─ span.mp-kv → i.mp-dot[.ok|.gray] + span「下载基址」+ text（已配置 / 未配置）
├─ div.mp-note 「{n} 个歌单 · {m} 首」（totals；无结果时不渲染）
├─ div.mp-cards (grid; 空态时替换为 .empty)
│   └─ article.card.mp-card ×N
│        ├─ header.mp-card-head: h3.mp-title + span.tag「{n} 首」+（truncated ? span.tag.warn「已截断」: null）+ button.btn.sm.ghost「展开曲目」/「收起曲目」(aria-expanded)
│        └─ div.mp-tracks[hidden] → div.mp-track ×N: span.mp-track-name + a.mp-dl「下载」
```

**元素与状态**

- **状态条 `.mp-kv`**：`根目录`：`status.configured && status.exists` → 绿点 `.mp-dot.ok`（7px 圆，`#1d9f5f`，`box-shadow:0 0 0 3px color-mix(in srgb,#1d9f5f 18%, transparent)`，同 `.pj-dot` 语义 `styles.css:764-765`）；未配置/不存在 → 灰点（`#b9bfcc`）。`下载基址`：`status.downloadBaseUrlSet` → 绿点 + 「已配置」；否 → 灰点 + 「未配置」。路径文本 `code.mp-path` 等宽 12px `--muted`，`max-width:420px` 四件套 + `title`。**颜色不单独表意**：点旁必有文字状态（已配置/未配置/根目录存在/未配置）。
- **「生成歌单」`.btn.primary`**：普通/悬停/按下/聚焦同既有；扫描中 = `disabled` + 文案「扫描中…」；**禁用条件**（保持可用性语义）：`musicRoot` 未配置/不存在 → `disabled`（并出 `.empty` +（未配置时）提示条）；`downloadBaseUrlSet === false` → `disabled` + warn 条「先在插件配置里填 downloadBaseUrl」（TBD-文案，G-12）；首次 status 未返回前 `disabled`。
- **歌单卡片 `.card.mp-card`**：`background:--panel; border:1px solid --line; border-radius:--radius; padding:14px 15px; box-shadow:--shadow`（`.card` 即如此）；**覆盖悬停**：`.mp-card:hover{transform:none; border-color:var(--line)}`（卡片本体不可点，避免「可点击」错觉）；选中/按下态：无。
- **卡片头**：`h3.mp-title` 14.5px 620（`.card h3` 既有）：歌单名（如 `A目录歌单`）四件套 + `title`；曲目数徽标 `<span class="tag">{n} 首</span>`；截断胶囊 `<span class="tag warn">已截断</span>`（`nowrap`，B-6）；折叠按钮 `.btn.sm.ghost`：普通 = 透明底 + `--line` 边；悬停 = `--panel-2`；按下 = `translateY(1px)`；**选中/展开** = 文案「收起曲目」+ `aria-expanded="true"`（视觉保持 `.btn.ghost`，不加额外高亮）；聚焦 = 全局描边。
- **曲目行 `.mp-track`**（展开后渲染）：`display:flex; align-items:center; gap:10px; padding:6px 2px; border-bottom:1px solid color-mix(var(--line) 55%, transparent)`；末行无边框；行高 30–32px。`名称`（`name` 字段，已去扩展名）`.mp-track-name`：`flex:1 1 auto; min-width:0` 四件套 + `title`（截断态）。`下载` `a.mp-dl`：`color:var(--brand); text-decoration:none; white-space:nowrap; flex:none`；悬停 = `text-decoration:underline`；聚焦 = 全局描边；按下 = 无变化；`href=m.url`、`target="_blank"`、`rel="noreferrer"`。**不使用按钮/JS 触发下载**（直接链接到 `/api/music-playlist/download?path=…` 由浏览器处理）。
- **展开/收起**：默认折叠（`hidden`）；点「展开曲目」→ 渲染该歌单曲目行（首次展开时构建，后续复用节点）+ 150ms 淡入（M-6）；「收起曲目」→ 瞬时隐藏。切换歌单列表（重新生成）时全部回到折叠态。
- **空态**（`playlists.length===0` 且已配置）：`.empty`「目录里没有歌曲」（`.mp-cards` 替换）。
- **未配置 `musicRoot`**（`configured:false`）：`.empty`「还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）」；隐藏 `.mp-cards` 与摘要；状态条仍显示（灰点）。
- **目录不存在**（`configured:true, exists:false`）：仅出 warn 条「歌单根目录不存在：{root}」（`root` 来自 `status.root`）+ 状态条灰点；列表区不渲染内容（不新增空态文案），「生成歌单」`disabled`。
- **超时 504 `SCAN_TIMEOUT`**：warn 条「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」（§4.2 固定串；若服务端 `error.message` 非空且含配置值则优先展示服务端文案，G-13）。
- **409 `MUSIC_ROOT_UNSET`**：切回未配置态（空态 + 按钮禁用）。
- **截断态**：顶层 `truncated` 或歌单 `truncated` → 对应卡片右上「已截断」胶囊；摘要 `totals` 按后端返回计。
- **加载态**（点生成后）：列表区渲染 3 张 `<div class="skeleton skeleton-card">`（每张：bars 宽 55% / 30% / 80% / 70%）。已有卡片在扫描期间**替换**为骨架（非叠加）。
- **错误态**：其它失败 → `.pl-msg tone-warn`「读取失败：{message}」；`PLUGIN_UNAVAILABLE` → C-5。
- **摘要 `.mp-note`**：`{totals.playlists} 个歌单 · {totals.tracks} 首`，12px `--muted`；`tabular-nums`。

**对接契约**：
- 进入：`GET /api/music-playlist/status` → `{ok:true,configured,root,exists,downloadBaseUrlSet}`（不自动扫描，不自动点生成）。
- 生成：`GET /api/music-playlist/playlists?refresh=1` → 200 `{ok:true,playlists:[{name,musics:[{name,url}],truncated}],totals:{playlists,tracks},truncated,scannedAt}`；409 `MUSIC_ROOT_UNSET|MUSIC_ROOT_NOT_FOUND`、504 `SCAN_TIMEOUT`、503 `PLUGIN_UNAVAILABLE`（C-5）。首次进入是否自动生成：**不自动**（需点「生成歌单」，按钮初始可用当 status 三项齐备）；生成后切页回来重新进入为「未生成」态（不持久化结果；缓存由后端 `cacheTtlMs` 负责，用户再点即走缓存）。→ 这一条属美术口径（§4.2 只写「点生成歌单」），列 G-26。
- 下载：`m.url` 直接用后端返回值；不拼接、不 encode。
- 折叠按钮 `data-act="toggle"`、`data-idx`；卡片 `data-idx`；标题 `title`。

**极端数据 / 防塌陷**：见 §2（200 目录/1000 曲）；卡片网格 `display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:12px; align-items:start` → 1280 内容宽 980 时 3 列；≤ 640 内容宽单列；卡片内标题 `min-width:0` 四件套；曲目列表 `max-height:60vh; overflow-y:auto`；曲目名四件套。

### 3.7 U6 密码库 · 锁定/设置卡片

**状态机（页面顶层，`state.view ∈ loading | unavailable | setup | unlock | unlocked`）**

- 进入页面：`GET /api/password-manager/readyz`（`cache:'no-store'`；200 与 503 都按 JSON 解析）→
  - `ok:true && ready:true`：`configured===false` → `setup`；否则 → `unlock`（**即使 `unlocked:true` 也先显示解锁卡片**，因页面 token 只在本次会话内存中，G-24）。
  - 503 `NOT_READY` / `reason==='NODE_SQLITE_UNAVAILABLE'` / `runtime.sqlite===false` → `unavailable`。
  - 其它失败（网络错误/非预期响应）：不带 `configured` 信息 → 仍显示解锁卡片壳（标题「密码库」+ 无副文案），顶部 `.pl-msg tone-warn`「读取失败：{message}」（C-5），卡片底部 `button.btn`「刷新」（复用 §8 端口占用已有文案「刷新」，不新造「重试」；G-27）→ 点击重拉 `readyz`。
- `unavailable` 卡片文案：「当前 Node 运行时缺少 node:sqlite，密码库不可用」（§8 错误原文）；无输入框，仅 `.empty` 风格居中卡片 + 顶部 `.pl-msg tone-warn` 兜底（可选）。

**布局（三种卡片共用居中壳）**

```
div.pw
├─ div.pl-head → div(h2「密码库」+ p.pl-sub) + div.pw-head-actions（仅 unlocked 态：span.tag.pw-session + button.btn.danger「锁定」）
├─ div.pl-msg[.tone-ok|.tone-warn]
└─ div.pw-center
    └─ div.panel.pw-card (max-width 420px; margin 0 auto; max-height 90vh; overflow-y:auto)
         ├─ h3.pw-card-title「首次使用：设置主密码」/「输入主密码解锁」
         ├─ p.pw-card-desc（setup：「主密码只用来在内存里派生密钥，忘了只能重来。至少 8 位。」；unlock：不设说明）
         ├─ form.pw-form (novalidate)
         │    ├─ label.pw-field → span.pl-field-label「主密码」+ input.pl-field-input.pw-input[type=password]
         │    ├─ label.pw-field (仅 setup) → span.pl-field-label「确认主密码」+ input...pw-input[type=password]
         │    ├─ div.pw-error[role=alert]        ← 红色 #e5484d 12px，min-height 16px
         │    └─ button.btn.primary.pw-submit[type=submit]「设置并解锁」/「解锁」
         └─（unavailable）p.pw-card-desc + button.btn「刷新」
```

**元素与状态**

- **卡片 `.pw-card`**：`.panel` 底 + 卡片阴影；开 = 150ms 淡入（M-7）；高度 ≤90vh 可滚（AC-48）；无悬停/按下（非交互）。
- **密码输入 `.pw-input`**：`type=password`；setup 第一框 `autocomplete="new-password"`、确认框 `autocomplete="new-password"`；unlock 框 `autocomplete="current-password"`。状态：普通 = `--panel` 底 `--line` 边（`.pl-field-input` 既有）；悬停 = 品牌 30% 边；聚焦 = 品牌 55% 边 + 全局 focus-visible；禁用（提交中）= `opacity:.55` + `disabled`；**错误态** = 红描边 `border-color:#e5484d` + `box-shadow:0 0 0 3px color-mix(in srgb,#e5484d 16%, transparent)` + 抖动一次 `.pw-shake`（150ms ease-in-out 1 次，B-7；`animationend` 移除 class）；只读无。`spellcheck="false"`、`autocapitalize="off"`。
- **错误行 `.pw-error`**：空 = 不占位？为防布局跳动，**固定 `min-height:16px`**（`styles.css:2132` `.pl-dialog-error` 同法）；文案红 #e5484d 12px；`role="alert"`。
  - 映射（§4.2/§8）：`BAD_PASSWORD` → 输入框错误态 + 抖动 + 「主密码不对」；`WEAK_PASSWORD` → 「主密码至少 8 位」；`NOT_CONFIGURED` → 切 `setup` 态（错误行清空）；`ALREADY_CONFIGURED` → 切 `unlock` 态；`SETUP_LOCKED`/`FORBIDDEN` → `error.message`（后端已带引导文案）；`VALIDATION` → `error.message`；503 `RUNTIME_UNAVAILABLE` → 切 `unavailable` 态。
- **主按钮 `.btn.primary`**：setup：「设置并解锁」；unlock：「解锁」。普通/悬停/按下/聚焦同既有；**禁用**：setup 态 `主密码长度 < 8` 或 `两次输入不一致` 或任一为空，或请求中；unlock 态 `密码为空` 或请求中（`disabled`，`opacity:.55`，高度不变）；**加载态**：setup「设置并解锁」→「设置中…」、unlock「解锁」→「解锁中…」（C-3）。
- **实时校验提示（仅 setup）**：错误行在输入过程中显示（非提交）：长度 1–7 → 「主密码至少 8 位」；确认框非空且 ≠ 第一框 → 「两次输入不一致」；两者都不满足 → 清空。按钮 `disabled` 同步。unlock 态不做前端校验（只判空）。
- **回车提交**：`form` 的 `submit` 事件（`preventDefault`）→ 走同一提交函数。
- **不显示任何明文**：输入框 `type=password`；不把密码写入任何 DOM 文本/`dataset`/URL/消息条/错误行。
- **成功**：`setup` 201 → 存 `token/expiresAt/ttlMs` 到模块内存 → 切 `unlocked`（U7）→ `.pl-msg tone-ok`「已设置并解锁」？——**§8 无此文案** → 不弹成功条（直接进入 U7 即为反馈），列 G-25（口径：进入 U7 即视为成功反馈）。`unlock` 200 → 同上，不弹成功条。

**对接契约**：`GET /api/password-manager/readyz`（无需 Bearer）→ 200 `{ok:true,ready:true,configured,unlocked,runtime:{sqlite:true}}` / 503 `{ok:false,error:{code:'NOT_READY',message},ready:false,configured,unlocked,runtime:{sqlite:boolean},reason?}`。`POST /api/password-manager/auth/setup` `{masterPassword}` → 201 `{ok:true,configured:true,session:{token,expiresAt,ttlMs}}`。`POST /api/password-manager/auth/unlock` `{password}` → 200 `{ok:true,unlocked:true,session:{token,expiresAt,ttlMs}}`。token 只存模块变量（不落任何存储）；`Authorization: Bearer <token>` 由 U7 使用。

**极端数据 / 防塌陷**：卡片 420px 固定上限居中，1280/1920 均不溢出；输入框 `width:100%`；错误行单行（≤300 字符自动换行 `overflow-wrap:anywhere`，最多 3 行显示，超出 `max-height:3.6em; overflow-y:auto`）。

### 3.8 U7 密码库 · 已解锁双栏

**布局（`view === 'unlocked'`）**

```
div.pw（同一根，头部右侧更新为：span.tag.pw-session「会话剩余 mm:ss」+ button.btn.danger「锁定」）
├─ div.pw-cols (grid: minmax(180px,220px) minmax(0,1fr); gap:14px; align-items:start; ≤900px → 1fr)
│   ├─ aside.panel.pw-side
│   │    ├─ div.pw-side-head: strong「分组」+ button.btn.sm.primary「新增分组」
│   │    ├─ div.pw-groups（>900px 显示）：button.pw-group ×N [span.pw-gname + span.tag itemCount]
│   │    └─ div.pw-group-select-wrap（≤900px 显示）：select.pl-field-input.pw-group-select
│   └─ section.panel.pw-main (min-width:0)
│        ├─ div.pw-main-head: strong.pw-current「{当前分组名}」 + button.btn.sm.primary「新增条目」
│        ├─ div.pw-table-wrap > table.pw-table[aria-label=密码条目]  （或 .empty / skeleton）
│        │    thead: 名称 / 备注(metrica) / 创建时间 / 操作
│        │    tbody tr: td.pw-name-cell(div.pw-item-name + div.pw-val) / td.pw-metrica / td.pw-time / td.pw-ops(显示|隐藏 · 复制 · 编辑 · 删除 .btn.sm)
│        └─（空态）.empty
└─ dialog.dialog.pw-dialog（新增分组/新增条目/编辑条目，按需 showModal）
```

**元素与状态**

- **会话倒计时胶囊 `.tag.pw-session`**：文字「会话剩余 mm:ss」（由 `expiresAt` 与 `Date.now()` 算，向下取整秒）；> 5 分钟 = `.tag`（默认灰胶囊）；≤ 5 分钟 = `.tag.warn`（橙底橙字）；到 0 → 停止计时 + 切回解锁视图 + warn 条「会话已锁定，请重新解锁」。`title` 给绝对到期时间。**更新方式**：单次 `setTimeout(…, 1000)` 递归（**禁用 `setInterval`**；句柄 `state.tickTimer`，`destroy`/切视图时 `clearTimeout`；每 tick 由 `expiresAt - Date.now()` 重算，无累计漂移；文档隐藏时不减不增，回到前台立即重算）。
- **「锁定」`.btn.danger`**：普通 = `#d9534f` 底白字；悬停 = `#c9433f`（既有 `styles.css:870-871`）；按下 = `translateY(1px)`；聚焦 = 全局描边；锁定中 = `disabled` + 文案「锁定中…」。点击 →（按 G-11 建议）`workbenchConfirm({title:'锁定密码库', message:'锁定后需要重新输入主密码才能查看条目。', okText:'锁定'})` → 确认后 `POST /api/password-manager/auth/lock`（带 Bearer，可失败忽略）→ 成功：清 token/expiresAt、清全部分组/条目/已显示明文、停计时、切 `unlock` 视图、`.pl-msg tone-ok`「已锁定」。
- **左栏分组项 `button.pw-group`**（`type=button`，`aria-current="true"` when selected）：`display:flex; align-items:center; justify-content:space-between; gap:8px; width:100%; padding:7px 9px; border-radius:9px; border:1px solid transparent; background:transparent; color:inherit; font:inherit; font-size:13px; text-align:left; cursor:pointer; transition: background-color .12s ease-out, box-shadow .12s ease-out`。普通 = 透明；悬停 = `--panel-2`；按下 = `--panel-2` + `translateY(1px)`；**选中 `.on`** = `background:var(--brand-weak); box-shadow: inset 3px 0 0 var(--brand); font-weight:600; color:var(--brand)`（左描边用 inset 阴影，不加 padding 防跳动；120ms）；聚焦 = 全局描边；禁用 = `opacity:.55`（切分组加载中/请求中）。内容：`span.pw-gname`（四件套 + `title`，64 字符截断）+ `span.tag`（`itemCount` 数字，空/0 显示 `0`）。
- **窄屏分组下拉 `.pw-group-select`**：`<select class="pl-field-input">` 选项 = 分组名；`change` → 同切分组；≤900px CSS 切换 `.pw-groups{display:none}` / `.pw-group-select-wrap{display:block}`，>900px 反之。`aria-label="选择分组"`。
- **「新增分组」`.btn.sm.primary`**：普通/悬停/按下/聚焦/禁用（`opacity:.55`，请求中）；点击开弹窗。
- **右栏头 `strong.pw-current`**：当前分组名（四件套，`max-width: 100%`，`title`）；未选分组（无分组）不渲染此栏与表格。
- **条目表**（四列：名称 / 备注 / 创建时间 / 操作；`pw-table min-width:600px`）：
  - 名称单元格 `.pw-name-cell`（`min-width:0`）：第一行 `div.pw-item-name`（`font-weight:600; font-size:13px`；四件套 + `title`）；第二行 `div.pw-val`：隐藏态 = `••••••••`（8 个 U+2022，`--muted`，等宽 12px，`user-select:none`）；显示态 = 明文（`font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:var(--text); display:block; max-width:100%; overflow-x:auto; white-space:nowrap`，`padding-bottom:2px` 让滚动条不压字）。切换 100ms（M-8）。
  - 备注列 `.pw-metrica`：`metrica ?? '—'`；`max-width:160px` 四件套 + `title`。
  - 时间列：`createdAt` → 本地 `YYYY-MM-DD HH:mm`，`nowrap`，`tabular-nums`，`--muted`；`title` 给完整 ISO 本地化。
  - 操作列 `.pw-ops`（`display:inline-flex; gap:6px; white-space:nowrap`）：`显示`/`隐藏`、`复制`、`编辑`、`删除`（均 `.btn.sm`；普通/悬停/按下/聚焦/禁用同 U2 操作按钮）。语义：`显示` 点击 → `GET /api/password-manager/items/:id?reveal=true` → 该行值显示，按钮变「隐藏」，`aria-pressed="true"`；`隐藏` → 丢弃该行明文，按钮回「显示」；`复制` → `GET /api/password-manager/items/:id/value` 取明文 → `navigator.clipboard.writeText(value)` → 成功 `.pl-msg tone-ok`「已复制」（3s），失败 `.pl-msg tone-warn`「复制失败：{message}」；**不切换显示态**（G-09）；`编辑` → 弹窗预填（值留空 = 不改）；`删除` → `workbenchConfirm({title:'删除条目', message:'删除条目 <name>？删了就找不回来了。', okText:'删除'})`。
  - 行状态：无悬停高亮（只读表）；请求中该行操作按钮 `disabled`（按需局部）。
- **「新增条目」`.btn.sm.primary`**：无当前分组时 `disabled`；点击开弹窗（字段：名称 input、值 textarea rows=3、备注(metrica) input）。
- **弹窗**（U7 的三个弹窗，均 `dialog.dialog.pw-dialog`，B-2）：
  - 新增分组：标题「新增分组」；字段：名称（1–64）、描述（可选，textarea rows=2）；按钮「取消」/「保存」。错误行 `.pl-dialog-error`：`GROUP_NAME_CONFLICT` → `error.message`；`VALIDATION` → `error.message`。
  - 编辑分组：标题「编辑分组」（同上预填；入口：分组列表项上的「编辑」？——**U7 只列「新增分组」**，不设分组编辑/删除入口以避免新增未定义操作；分组删除/编辑不在 §4.2/§9 的操作清单里 → **本期不做分组编辑/删除 UI**，记 G-28）。
  - 新增条目：标题「新增条目」；字段：名称、值（textarea，等宽）、备注（metrica，可选）；按钮「取消」/「保存」。错误：`ITEM_NAME_CONFLICT` → `error.message`；`VALIDATION` → `error.message`；`GROUP_NOT_FOUND` → `error.message`；`VAULT_LOCKED`/`UNAUTHORIZED` → 切解锁视图 + warn 条。
  - 编辑条目：标题「编辑条目」；预填 `name`、`metrica`；`value` 框留空（placeholder「留空表示不修改」）；保存 `PUT /api/password-manager/items/:id`，`value` 仅在非空时提交，`metrica` 始终提交（空串提交 `''` 或省略？→ 口径：`metrica` 空则提交 `null`）。错误同新增条目。
  - 弹窗焦点顺序：名称 → 值 → 备注 → 取消 → 保存；保存中 `disabled` +「保存中…」；成功：关闭弹窗 + `.pl-msg tone-ok`「已保存」？——**§8 无此文案** → 口径：关闭弹窗 + 刷新列表即为反馈；不弹成功条（G-25）。
- **空态**：无任何分组 → 右栏 `.empty`「先建一个分组」，左栏仅「新增分组」按钮；当前分组无条目 → 表格区 `.empty`「这个分组还没有条目」。
- **错误态**：`401 UNAUTHORIZED` / `428 VAULT_LOCKED`（任何请求）→ 统一捕获：清 token/明文、停计时、切 `unlock` 视图、`.pl-msg tone-warn`「会话已锁定，请重新解锁」；`500 CRYPTO_AUTH_FAILED` → warn 条「条目值解密失败（数据被改动或不属于该条目）」（条目其余字段照常显示，值区显示 `—`）；`503 RUNTIME_UNAVAILABLE` → 切 `unavailable` 视图；`PLUGIN_UNAVAILABLE` → C-5 固定文案；`404 NOT_FOUND`/`GROUP_NOT_FOUND` → warn 条「{message}」并重载分组与条目。
- **加载态**：进入 unlocked 后先并行 `GET groups` → 渲染左栏；选中首个分组 → 拉条目。加载中：左栏 3 行 `.skeleton-row`；右栏 4 行「名称 24% / 备注 16% / 时间 18% / 操作 24%」；容器 `class="skeleton" aria-busy="true" aria-hidden="true"`。

**对接契约**：`GET /api/password-manager/groups`（Bearer）→ `{ok:true,groups:[{id,name,description,itemCount,createdAt,updatedAt}]}`；`GET /api/password-manager/groups/:id/items`（Bearer）→ `{ok:true,items:[{id,groupId,name,metrica,hasValue,createdAt,updatedAt}]}`（**列表无 value**）；`GET /api/password-manager/items/:id?reveal=true` → `{ok:true,item:{…,value}}`；`GET /api/password-manager/items/:id/value` → `{ok:true,id,value}`；`POST /api/password-manager/groups` `{name,description}` → 201 `{ok:true,group}`；`POST /api/password-manager/groups/:id/items` `{name,value,metrica}` → 201 `{ok:true,item}`；`PUT /api/password-manager/items/:id` `{name?,value?,metrica?}` → 200 `{ok:true,item}`；`DELETE /api/password-manager/items/:id` → 200 `{ok:true}`；`POST /api/password-manager/auth/lock` → 200 `{ok:true,locked:true}`。所有 Bearer 请求统一走页面内 `api(path, {method, body, auth:true})` 包装：自动带 `Authorization: Bearer <token>`，响应 401/428 触发统一锁定处理（§3.8 错误态）。已显示明文集合 `Set<itemId>` 仅内存；切分组、锁定、`destroy` 时清空。
**会话续期**：本 FLOW 页面**不自动续期**（`POST /session/refresh` 无 UI 需求点）；到 0 即回解锁视图。

**极端数据 / 防塌陷**：见 §2；`pw-table` 内可截断列：名称/备注（带 `title`）；值只在本行横向滚动；时间/操作 `nowrap`；分组项名称四件套 + `title`；操作列 4 个 `.btn.sm` 在 1280 视口下宽度 ≈ 4×46+3×6 = 202px，表格 `min-width:600px` 可容纳（名称 200+ / 备注 160 / 时间 130 / 操作 210）。

### 3.9 U8 模拟交易 · 切页与账户卡

**页面骨架（gp 单页三切页）**

```
div.gp
├─ div.pl-head → div(h2「模拟交易」+ p.pl-sub「模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH」)   （独立入口，不隐藏）
├─ div.gp-tabs[role=tablist][aria-label=模拟交易切页] → button.gp-tab ×3：账户 / 策略 / 分析
├─ div.pl-msg[.tone-ok|.tone-warn]
└─ div.gp-panel[data-tab=account|strategy|analysis]
```

- **切页 `.gp-tab`**：同 B-4（普通/悬停/按下/选中 `.on`/聚焦/禁用 `opacity:.55` 仅切页加载中不用禁用，直接可切）；选中 120ms（M-10a）。切换 = 重渲染 `gp-panel` 内容；账户切页切走时 **不丢** 下单表单草稿（`state.order` 保留），切回保留 `state.tab`；**切页不持久化到 URL**（设计 §4.1 仅 `#/gp`）。键盘：Tab + Enter/Space（原生 button）；`role="tab"`、`aria-selected`、`aria-controls`。
- 初始切页 = 账户。

**账户切页布局**

```
div.gp-panel[data-tab=account]
├─ div.gp-kpis  (grid: repeat(4, minmax(0,1fr)); gap 10; ≤1100px → repeat(2, minmax(0,1fr)))
│    ├─ article.card.gp-kpi → span.gp-kpi-k「总资产」+ strong.gp-kpi-v「¥100,000.00」
│    ├─ …「现金」
│    ├─ …「持仓市值」
│    └─ …「总盈亏」→ strong.gp-kpi-v[.gp-pos|.gp-neg|.gp-flat]「+¥0.00 (+0.00%)」
├─ div.gp-acct-split (grid: minmax(0,1fr) 300px; gap 14; align-items:start; ≤1080px → 1fr)
│    ├─ section.panel.gp-positions
│    │    ├─ h3「持仓」
│    │    └─ div.gp-table-wrap > table.gp-table[aria-label=持仓]（或 .empty / skeleton）
│    └─ section.panel.gp-order   （U9）
├─ section.panel.gp-perf
│    ├─ h3「近 30 日总资产」
│    └─ div.gp-chart → svg.gp-spark  |  div.gp-chart-empty「还没有快照」
└─ section.panel.gp-trades       （U9 成交明细）
```

**元素与状态（U8 部分）**

- **汇总卡 `.card.gp-kpi`**：`.card` 样式（`--panel` 底、`--line` 边、`--radius`、`--shadow`、padding 14px 15px）；**不可点** → 覆盖 `.card:hover{transform:none; border-color:var(--line)}`。内容：标签 `.gp-kpi-k`（12px `--muted`）；数值 `.gp-kpi-v`（`font-size:20px; font-weight:650; letter-spacing:.2px; font-variant-numeric:tabular-nums; white-space:nowrap`；超长时 `overflow:hidden; text-overflow:ellipsis` + `title` 全文；容器 `min-width:0`）。总资产 = `¥{totalAssets}`；现金 = `¥{cash}`；持仓市值 = `¥{marketValue}`；总盈亏 = 带符号金额 + ` ({pnlPct}%)`。
  - **颜色**：`pnl > 0` → `.gp-pos { color:#1d9f5f }`；`pnl < 0` → `.gp-neg { color:#d9534f }`；`pnl === 0` → `.gp-flat { color:var(--text) }`（G-05）。**符号双编码**：正数必带 `+`，负数带 `-`；颜色不单独表意。
  - 数值刷新：数据更新时给 `.gp-kpi-v` 加 `.gp-flash`（150ms 闪一次，B-7，M-11）。
- **持仓表**（`.gp-table`，`min-width:620px`，列顺序固定）：代码（`nowrap`，如 `sh600519`，等宽 `12px`）· 名称（四件套 + `title`，`max-width:120px`）· 数量（`.num`）· 成本（`.num`，`avgCost` 2 位）· 现价（`.num`）· 市值（`.num`，`¥` 千分位）· 盈亏（`.num`，带符号 + 颜色，`title` 给 pct）· 操作（`button.btn.sm`「卖出」）。
  - **缺价行**（`priced:false`）：现价单元格 = `—`（`--muted`）+ `<span class="tag">缺价</span>`（灰胶囊，`title="按成本价估值"`）；市值/盈亏按 `value/pnl` 原值显示但整体 `.gp-muted`（`color:var(--muted)`）+ `title` 注明按成本估算；该行不加颜色。**缺价胶囊 `nowrap`**。
  - 行状态：普通/悬停（`--panel-2`，120ms）/无选中/无按下（行不可点）；「卖出」按钮：普通/悬停/按下/聚焦/禁用（本行无持仓？不会出现；请求中不禁用该行按钮——卖出仅预填表单，不发请求 → 不禁用）。
  - 空态：`.empty`「还没有持仓，先在右侧下单」。
  - 加载态：`.gp-positions` 表格区 → 3 行 `.skeleton-row`（代码 10% / 名称 18% / 数量 8% / 成本 10% / 现价 10% / 市值 12% / 盈亏 12% / 操作 10%）；汇总卡 → 4 张 `div.skeleton.skeleton-card`（bars 40% / 70%）。整块 `aria-busy="true"`。
- **绩效面板**：`h3`「近 30 日总资产」；`GET /api/gp/performance?days=30` → `points:[{date,totalAssets,pnlPct}]`；有数据 → `svg.gp-spark`（见 §6 素材），无数据（≤1 点或无快照）→ `.gp-chart-empty`「还没有快照」（13px `--muted`，居中，min-height 120px）。`summary` 字段（totalAssets/pnl/pnlPct/trades）不另展示（已在汇总卡/明细）。
- **错误态（整页进入/刷新）**：`.pl-msg tone-warn`「读取失败：{message}」；`503 PLUGIN_UNAVAILABLE` → C-5 固定文案（此时隐藏表单与表，仅留消息条）+ 若处于策略/分析切页同规则。
- **汇总卡数字刷新时机**：`POST /api/gp/order` 成功 → 重新 `GET /api/gp/account` + `GET /api/gp/trades?limit=20&offset=0`（成交明细回到第 1 页）+ 局部更新汇总卡/持仓表/成交表（不整页重绘，保留右侧表单输入值），汇总卡加 `.gp-flash`。
- **重置账本**（§4.2 列在「查看成交/绩效/重置」）：入口放成交明细面板标题右侧 `button.btn.sm.ghost`「重置账本」；点击 `workbenchConfirm({title:'重置模拟账本', message:'会清空当前持仓与成交并恢复到初始资金 {initialBalance}，继续？', okText:'重置'})`（`{initialBalance}` 用 `rules.initialBalance` 千分位整数或原始数值：口径用 `rules.initialBalance` 原值字符串）→ 确认后 `POST /api/gp/reset {confirm:true}` → 成功 `.pl-msg tone-ok`「账本已重置」+ 重拉账户/成交/绩效；`BUSY`/`VALIDATION` → warn 条「{操作}失败：{message}」。

**对接契约**：
- `GET /api/gp/account` → `{ok:true,account:{initialBalance,cash,marketValue,totalAssets,pnl,pnlPct,positions:[{code,name,qty,avgCost,lastPrice,priced,value,pnl,pnlPct}],updatedAt}}`。
- `GET /api/gp/trades?limit=20&offset=0` → `{ok:true,total,trades:[{id,at,side,code,name,qty,price,amount,fee,cashAfter}],truncated}`。
- `GET /api/gp/performance?days=30` → `{ok:true,points:[{date,totalAssets,pnlPct}],summary:{…}}`。
- `POST /api/gp/order` / `POST /api/gp/reset` 见 U9/上。
- 规则值：`GET /api/plugins` → 取 `plugins.find(p=>p.name==='gp-ledger').values` = `{initialBalance,feeRate,minFee,lotSize,maxPositionPct,maxPositions,…}`（**catalog 已把 schema 默认值与已存配置合并**，`lib/plugins.mjs:206-214`；这是页面拿到 `lotSize/feeRate/minFee/maxPositionPct` 的既有通路，G-15）。若 `/api/plugins` 失败：`rules` 为空对象，预估与步进退化为不做（见 U9）。
- 请求时机：进入账户切页时并行 `GET /api/gp/account`、`GET /api/gp/trades?limit=20&offset=0`、`GET /api/gp/performance?days=30`、`GET /api/plugins`（仅首次进页面取一次 rules）；切走/`destroy` 用 `AbortController` 取消未完成请求。

**极端数据 / 防塌陷**：见 §2；汇总卡数值 `nowrap` + 超长省略（`title` 全文）；持仓表 `min-width:620px`，1280 视口左栏内容宽 ≈ 634px 可容纳；150px 内长名称截断 + `title`；缺价胶囊 `nowrap`。

### 3.10 U9 模拟交易 · 下单表单与成交明细

**下单面板布局（`.panel.gp-order`，右侧 300px 列；≤1080px 落到持仓下方）**

```
section.panel.gp-order
├─ h3.gp-order-title「买入」/「卖出」
├─ div.gp-seg[role=group][aria-label=方向]   （position:relative; display:grid; grid-template-columns:1fr 1fr）
│    ├─ span.gp-seg-thumb (aria-hidden, 绝对定位滑块)
│    ├─ button.gp-seg-btn[data-side=buy]「买入」(.on when buy)
│    └─ button.gp-seg-btn[data-side=sell]「卖出」(.on when sell)
├─ label.pl-field → span.pl-field-label「代码」+ div.gp-suggest-wrap
│      ├─ input.pl-field-input#gp-code (placeholder「600519 / sh600519」, aria-label「代码」, autocomplete=off)
│      └─ ul.gp-suggest[role=listbox]（条件显示：li.gp-suggest-item[role=option] ×≤8：name + code）
├─ div.gp-qty-row
│    ├─ button.btn.sm「−」(aria-label 减少数量) [input.pl-field-input.gp-qty (inputmode=numeric, aria-label 数量)] [button.btn.sm「+」(aria-label 增加数量)]
│    └─ span.pl-field-hint「{lotSize} 的整数倍」(默认 100)
├─ dl.gp-est
│    ├─ div → dt「预估金额」+ dd#gp-est-amount「—」
│    └─ div → dt「预估手续费」+ dd#gp-est-fee「—」
└─ button.btn.primary.gp-submit「提交买入」/「提交卖出」  +  div.gp-order-error[role=alert]（或统一进 .pl-msg）
```

**元素与状态**

- **方向分段 `.gp-seg`**：槽 = `background:var(--panel-2); border:1px solid var(--line); border-radius:10px; padding:3px; position:relative`；滑块 `.gp-seg-thumb`：`position:absolute; top:3px; left:3px; width:calc(50% - 3px); height:calc(100% - 6px); border-radius:8px; background:#1d9f5f; transition: transform .12s ease-out, background-color .12s ease-out; z-index:0`；`.gp-seg.sell .gp-seg-thumb { transform: translateX(100%); background:#d9534f }`（M-10）。按钮 `.gp-seg-btn`：`position:relative; z-index:1; background:transparent; border:0; padding:6px 0; border-radius:8px; font:inherit; font-size:13px; color:var(--muted); cursor:pointer; white-space:nowrap; transition: color .12s ease-out`；悬停 = `color:var(--text)`；**选中** = 所在按钮（buy `.on` 或 sell `.on`）`color:#fff; font-weight:600`；按下 = 无额外（滑块即反馈）；聚焦 = 全局描边；禁用（提交中：`disabled`，`opacity:.55`）。`role="group"` 内按钮 `aria-pressed="true|false"`。
- **代码输入 `.gp-input`**：`.pl-field-input` 样式 + `min-width:0`；普通/悬停/聚焦/禁用同 U3 输入；错误态：无单字段红框（错误进消息条/错误行）。`input` 事件 → 150ms 防抖（`setTimeout`）→ 若 `trim().length >= 3`（数字或以 sh/sz/bj 开头的部分代码）→ `GET /api/market/search?q=<encoded>` → 取 `items.slice(0,8)` 渲染下拉。请求竞态：用自增 `seq` 丢弃过期响应；请求失败静默隐藏下拉（不弹错）。
- **搜索下拉 `.gp-suggest`**：`position:absolute; top:calc(100% + 4px); left:0; right:0; z-index:20; background:var(--panel); border:1px solid var(--line); border-radius:10px; box-shadow:var(--shadow); max-height:240px; overflow-y:auto; padding:4px`；外层 `.gp-suggest-wrap{position:relative; min-width:0}`。项 `.gp-suggest-item`：`display:flex; justify-content:space-between; gap:8px; padding:6px 8px; border-radius:7px; font-size:12.5px; cursor:pointer; white-space:nowrap; overflow:hidden`；普通 = 透明；悬停 = `--panel-2`；**选中（键盘高亮 `.on`）** = `--panel-2` + `box-shadow: inset 2px 0 0 var(--brand)`；名称四件套 + `title`，代码 `--muted` 等宽 `11.5px` 右侧。`role="option"` + `aria-selected`；`mousedown`（非 click）选择以免 input blur 先关；键盘：`ArrowDown/ArrowUp` 移动高亮、`Enter` 选中、`Escape` 关闭；选中 → 填入 `code`，失焦/未选中项超时 150ms 关闭；`blur` 后延迟关闭（避免抢点击）。候选字段：`{code,name}`（`searchStocks` 返回 `{code:'sh600519', name}` 形态，`lib/sources.mjs:1257-1283`）。
- **数量输入 + 步进**：`input.gp-qty`（`type="text" inputmode="numeric"`，`width:100%`，在 `.gp-qty-row` 中 `flex:1 1 auto; min-width:0; text-align:center`）；「−」「+」= `.btn.sm`（`flex:none; min-width:32px`）普通/悬停/按下/聚焦；禁用条件：无 `lotSize` 规则或提交中；点击按 `lotSize` 步进（默认 100）：`−` 不减到 0 以下（0 或步长最小值），`+` 加一个 `lotSize`；输入非法（非数字/空）不实时改，提交时由后端返回 `VALIDATION`（错误文案原样展示）。`lotSize` 未知（`rules` 未取到）→ 步进按钮禁用 + 提示「—」。`span.pl-field-hint` 文本 = 「{lotSize} 的整数倍」（默认「100 的整数倍」，§4.2 原文）。
- **预估区 `.gp-est`**：`dl` 两行（`dt` 12px `--muted`；`dd` `margin:0; font-variant-numeric:tabular-nums; font-weight:600`）；数值 = 输入变化后 100ms 防抖（逻辑防抖，非动效）计算：
  - 成交参考价 `refPrice`：当前 `state.order.code` 归一化后在 `account.positions` 中命中 → `lastPrice`（`priced===true`）；否则 `null`（G-15）。
  - `amount = refPrice * qty`（2 位）；`fee = max(amount*feeRate, minFee)` 2 位（取 `rules`）；任一缺失 → 对应 `dd` 显示 `—`，`title="提交后按最新报价成交"`。
  - 提交成功后不保留估算（重新计算）。
- **提交按钮 `.gp-submit`**：文案随方向「提交买入」/「提交卖出」；普通/悬停/按下/聚焦同 `.btn.primary`；提交中 = `disabled` + 「提交中…」；禁用：提交中；**不禁用「空代码」**（交由后端校验返回 `CODE_INVALID`；可显式禁用当代码为空？口径：不禁用，错误文案由后端给出——保持「原样展示 `error.message`」的 §4.2 规则）。方向按钮/输入框在提交中不禁用（可继续编辑，提交快照为点击瞬间的值）。
- **下单失败映射（§4.2 原文）**：`INSUFFICIENT_CASH` → 「现金不足」；`INSUFFICIENT_POSITION` → 「持仓不够卖」；`POSITION_LIMIT` → 「超过单票持仓上限 {maxPositionPct}%」（`maxPositionPct` 取 `rules`，缺失则用 `error.message`）；`MAX_POSITIONS` → 「持仓数量已达上限 {maxPositions}」；`INVALID…`/`VALIDATION`：`qty % lotSize !== 0` → 「数量要是 {lotSize} 的整数倍」（若 `error.message` 已是该语义则用 `error.message`；口径：**优先 `error.message`**，其已含占位值）；`CODE_INVALID` → 「代码认不出，请输入 6 位代码或带 sh/sz/bj 前缀」；`QUOTE_UNAVAILABLE` → 「拿不到最新报价，稍后重试」；`BUSY` → 「上一次请求还没结束，请稍后再试」？——§8 无此文案；用 `error.message`；全部以 `.pl-msg tone-warn` 展示（停留至下次操作），**不关闭表单、保留输入**。
- **下单成功**：`.pl-msg tone-ok`「买入 100 股 sh600519 @1500.00，手续费 45.00」（模板：`{买入|卖出} {qty} 股 {code} @{price.toFixed(2)}，手续费 {fee.toFixed(2)}`；`trade` 来自响应）3s 消失；刷新汇总卡/持仓表/成交明细（U8）；清空数量（保留方向与代码？→ 口径：清空数量输入并重置预估区，保留方向；代码保留便于连续操作）；汇总卡 `.gp-flash`。
- **成交明细面板 `.panel.gp-trades`**：`h3`「成交明细」+ 右侧 `btn.sm.ghost`「重置账本」；表格列：时间（`at` → 本地 `MM-DD HH:mm:ss`，`nowrap`，`title` 完整）· 方向（`<span class="tag">买入</span>` / `<span class="tag">卖出</span>`？—— 买绿卖红双编码：`买入` = `.tag` + 绿字 `#1d9f5f`（新增页面类 `.gp-side-buy{color:#1d9f5f;border-color:…}` / `.gp-side-sell{color:#d9534f;…}`）、`卖出` = 红）· 代码（等宽 `nowrap`）· 名称（四件套 `max-width:120px` + `title`）· 数量（`.num`）· 价格（`.num`）· 金额（`.num`）· 手续费（`.num`）。
  - **空态**：无成交时**不渲染表格与「加载更多」**，仅保留面板标题「成交明细」与「重置账本」按钮（§8 未给空态文案，不新增文案，G-29）。
  - **分页**：「加载更多」`.btn.ghost`（普通/悬停/按下/聚焦/禁用=加载中「加载中…」）；点击 `GET /api/gp/trades?limit=20&offset=<当前条数>` → 追加行；`offset + rows.length >= total` → 隐藏「加载更多」；`truncated:true` 时在「加载更多」旁加 `<span class="tag">已截断</span>`（复用 U5 既有胶囊文案，G-29）。
  - 行悬停：`--panel-2` 120ms；行不可点。
- **绩效折线**：见 §3.9 + §6。
- **重置账本**：见 §3.9。

**极端数据 / 防塌陷**：成交 2000 行按页追加（每页 20）；表内长名称截断 + `title`；下拉 8 项封顶、`max-height:240px` 滚动；分段/步进按钮 `nowrap`；估算行 `dd` `nowrap` 超长 `title`。

**对接契约**：见 §3.9；`POST /api/gp/order` `{side,code,qty}` → 200 `{ok:true,trade,account:{cash,totalAssets}}`，失败错误码见上（HTTP 400/409，`ok:false,error:{code,message}}`）。成交行数据字段：`{id,at,side,code,name,qty,price,amount,fee,cashAfter}`。日期格式化：本地时区，不引第三方库（`Intl.DateTimeFormat`/手写补零）。

### 3.11 U10 模拟交易 · 策略列表与编辑器

**布局**

```
div.gp-panel[data-tab=strategy]
└─ div.gp-strat-grid (grid: minmax(220px,280px) minmax(0,1fr); gap 14; align-items:start; ≤980px → 1fr)
     ├─ aside.panel.gp-list (min-width:0)
     │    ├─ div.gp-list-head: strong「策略」+ button.btn.sm.primary「新建策略」+ button.btn.sm.ghost「填入样例」
     │    ├─ div.gp-strat-rows (列项)
     │    │    每个 div.gp-strat-row[data-id]
     │    │      ├─ button.gp-strat-btn[aria-current]（flex:1 min-width:0）: span.gp-strat-name + span.tag（规则|流程图）
     │    │      └─ button.pl-toggle[aria-pressed]「已启用|已停用」(仅已保存策略)
     │    └─（空态）.empty「还没有策略，点「新建策略」或「填入样例」」
     └─ section.gp-editor-col (stack gap 14; min-width:0)
          ├─ div.panel.gp-editor
          │    ├─ div.gp-editor-head (flex wrap gap 8 align center)
          │    │    ├─ label.gp-field-inline「名称」+ input.pl-field-input.gp-name (min-width:0; flex:1 1 160px)
          │    │    ├─ label.gp-field-inline「类型」+ select.pl-field-input.gp-kind（规则|流程图）
          │    │    ├─ label.gp-check → input[type=checkbox].pl-field-check + 「只试算不通知」
          │    │    ├─ span.spacer
          │    │    ├─ button.btn.primary.gp-save「保存策略」
          │    │    └─ button.btn.gp-run「执行」
          │    ├─ div.pl-msg.tone-warn.gp-validate（校验错误条，条件渲染）
          │    ├─ div.gp-exec（执行结果卡容器，条件渲染；局部替换）
          │    ├─ h4.gp-sec-title「节点」
          │    ├─ div.gp-nodes → div.gp-node-card[data-nid] ×N
          │    │     ├─ div.gp-node-head: span.tag.gp-node-idx（序号=order）+ select.pl-field-input.gp-node-type + input.pl-field-input.gp-node-name（flex:1 1 100px） + 按钮组 button.btn.sm「↑」「↓」「删除」（aria-label 上移/下移/删除节点）
          │    │     └─ div.gp-node-fields → configFields 动态表单（label.pl-field + input/select.pl-field-input）
          │    ├─ button.btn.sm.ghost.gp-add-node「添加节点」
          │    ├─ h4.gp-sec-title「连线」
          │    ├─ div.gp-edges → div.gp-edge-row[data-eid] ×M: select(from) → span「→」select(to) select(condition) button.btn.sm「删除」
          │    ├─ button.btn.sm.ghost.gp-add-edge「添加连线」
          │    ├─ h4.gp-sec-title「层级概览」
          │    └─ ol.gp-outline → li.gp-outline-row（style padding-left = depth*16px）「{order} · {类型中文名} · {name}」
          └─ div.panel.gp-history
               └─ details.gp-history-details → summary「最近执行记录」（+ 次数）→ div.gp-history-rows（每条：时间 + 状态胶囊 + 耗时；内嵌 details 展开 steps）
```

**元素与状态**

- **左列表项 `.gp-strat-btn`**：`display:flex; align-items:center; gap:8px; flex:1 1 auto; min-width:0; text-align:left; padding:7px 9px; border-radius:9px; border:1px solid transparent; background:transparent; color:inherit; font:inherit; font-size:13px; cursor:pointer; transition: background-color .12s ease-out, box-shadow .12s ease-out`。普通 = 透明；悬停 = `--panel-2`；按下 = `translateY(1px)`；**选中 `.on`** = `background:var(--brand-weak); box-shadow: inset 3px 0 0 var(--brand); font-weight:600; color:var(--brand)`（120ms）；聚焦 = 全局描边；禁用态：不设（切换列表项/新建/填入样例不弹确认，直接丢弃草稿，见 G-31）。名称 `.gp-strat-name` 四件套 + `title`；类型徽标 `<span class="tag">规则</span>` / `<span class="tag">流程图</span>`（`nowrap`）。
- **启用开关 `.pl-toggle`**（复用既有，见 `styles.css:2069-2075`）：`aria-pressed`；文案「已启用」/「已停用」；普通、`.on`（已启用绿描边绿字绿底 8%）、悬停（沿用既有 `transition:all .18s`）、聚焦、禁用（draft 未保存 / 请求中）；点击 → `POST /api/gp/strategies/:id/toggle {active: !current}` → 成功更新该行徽标；失败 warn 条「{message}」并回滚显示。**草稿态（无 id）** 不渲染开关。
- **「新建策略」`.btn.sm.primary`**：新建空白草稿（`state.draft = {id:null,name:'',kind:'flowchart',graph:{nodes:[],edges:[]},active:true}`）→ 右栏进入编辑态（「保存策略」可点；「执行」禁用）；不弹确认（丢弃未保存草稿，G-31）。
- **「填入样例」`.btn.sm.ghost`**：`GET /api/gp/strategies/sample?kind=flowchart` → 用返回 `sample:{name,kind,graph}` 填入编辑区为**草稿**（`id:null`），不落盘（设计 §3.10）；失败 warn 条。
- **名称输入 `.gp-name`**：`.pl-field-input`；普通/悬停/聚焦/禁用（保存中）；`maxlength=100`? 设计未给名称长度上限 → **不设 `maxlength`**（由后端校验回显）；占位 `placeholder="策略名称"`。
- **类型下拉 `.gp-kind`**：选项「规则」「流程图」（值 `rule`/`flowchart`）；普通/聚焦/禁用（保存中、已有 id 的策略编辑时允许改？——PUT 可改 kind；允许）。
- **「只试算不通知」复选**：`checkbox.pl-field-check` + 文案；普通/选中/聚焦/禁用（执行中）；不影响保存。
- **「保存策略」`.btn.primary`**：草稿 → `POST /api/gp/strategies` `{name,description:'',kind,graph}`（`description` 页面无输入 → 不传或传 `''`；口径：不传）；已有 id → `PUT /api/gp/strategies/:id` `{name,kind,graph}`；保存中 `disabled`「保存中…」；成功 `.pl-msg tone-ok`「策略已保存」+ 更新 `state.draft.id` + 重拉列表（保持选中）+ 执行按钮恢复可用；失败：校验错误条「{映射文案}」（见下）；`NAME_CONFLICT` → `error.message`。
- **校验错误条 `.gp-validate`**（`.pl-msg tone-warn`，出现在编辑器头部下方，停留至下次操作）：映射：`CYCLE` → 「连线成环了：{path}」（`error.path` 或 `error.message` 已含路径 → 优先 `error.message`，若 message 不含「连线成环」则用「连线成环了：{message}」）；`UNSUPPORTED_NODE` → 「不支持的节点类型：{type}」（`error.type` 或 message 中文字段）；`DANGLING_EDGE` → 「连线引用了不存在的节点」；其余 `TOO_LARGE`/`DUPLICATE_ID`/`NO_DATA_SOURCE`/`VALIDATION` → `error.message`。**校验仅后端返回**（前端不做图校验规则，不脑补）。
- **节点卡 `.gp-node-card`**：`border:1px solid var(--line); border-radius:12px; padding:10px 12px; background:var(--panel-2); display:flex; flex-direction:column; gap:8px; min-width:0`；进入/删除 120ms 淡入（M-13，删除瞬时移除）。头行：序号徽标 `span.tag`（`order`，`tabular-nums`）；类型 `select.pl-field-input`（选项来自 `GET /api/gp/strategies/node-types` 的 `[{type,label}]`，中文名 §8：数据源/筛选器/自定义规则/条件分支/AI 分析/输出/序列/并行）；名称 `input.pl-field-input`（`flex:1 1 100px; min-width:0`）；按钮「↑」「↓」「删除」`.btn.sm`（上移禁用当首个、下移禁用当末个；「删除」`.btn.sm` 默认色，不弹确认）。config 字段区 `.gp-node-fields`：按 `nodeTypes[type].configFields` 动态渲染（见 G-16 契约期待）：
  - 每个字段 `{key,label,type,options?,placeholder?}`：`type==='select'` → `<select class="pl-field-input">`；`type==='number'` → `<input type="text" inputmode="decimal">`（提交 `Number`）；`type==='codes'`（数组）→ `<input type="text">` 逗号分隔（提交时 `split(',').map(trim).filter(Boolean)`）；其余 → `<input type="text">`；`boolean` → `checkbox.pl-field-check`。未知 `type` 回退文本框。
  - **未取到 `configFields` 契约时**：不渲染 config 表单，在节点卡内显示 `<p class="pl-field-hint">该类型暂无配置项</p>`（不崩、不猜字段）——等待 G-16 契约补齐。
  - 字段值存放于 `state.draft.graph.nodes[i].config[key]`；类型下拉切换时按新类型重置 `config` 为 `{}`（不保留旧类型字段）。
- **「添加节点」`.btn.sm.ghost`**：追加 `{id:'n'+(maxN+1), type:'data_source', name:'', order: nodes.length+1, config:{}}`，新卡 `.on`? 不加高亮，追加后 `scrollIntoView({block:'nearest'})`；节点数达 `maxNodes`（30；取 `/api/plugins` 的 `gp-strategy.values.maxNodes`，缺省 30）→ 按钮 `disabled` + `title="已达节点上限"`。
- **上移/下移**：交换数组相邻项并重排 `order`（1..n）；「↑」在首个时 `disabled`，「↓」在末个时 `disabled`；不重绘整页（重建 `.gp-nodes` 列表，草稿在 state 不丢）。
- **连线行 `.gp-edge-row`**：`display:flex; flex-wrap:wrap; align-items:center; gap:6px`；`select(from)`/`select(to)`（选项 = 节点「序号 · 名称/类型中文名」，值 = node.id）+ `select(condition)`（选项值 `always`/`true`/`false`，标签 `总是`/`条件成立`/`条件不成立`，G-18）+ `button.btn.sm`「删除」。行悬停不加高亮；任一 select 变化即写回 `state.draft.graph.edges[i]`。「添加连线」追加 `{id:'e'+(maxE+1), from:nodes[0]?.id, to:nodes[1]?.id, condition:'always'}`（不足 2 节点时按钮 `disabled` + `title`）；边数达 `maxEdges`（60）→ `disabled`。
- **层级概览 `.gp-outline`**：静态 `<ol>`（`margin:0; padding-left:0; list-style:none; font-size:12px; color:var(--muted)`）；按 `order` 升序，`depth` = 从 `data_source` 节点 BFS 的层数（无 `data_source` 时按 `order` 线性 depth=0）；每行 `padding-left: depth*16px`；文本 `{order} · {类型中文名} · {name || '未命名'}`。只读，无交互。
- **「执行」`.btn`**：草稿（无 id）→ `disabled` + `title="先保存策略"`；进行中 `disabled`「执行中…」；点击 → `POST /api/gp/strategies/:id/execute {dryRun}`（`dryRun` 取「只试算不通知」复选）；`INACTIVE`（非 dryRun 且未激活）→ warn 条 `error.message`；`BUSY` → warn 条「上一次执行还没结束」；`404` → warn 条 `error.message`。
- **执行结果卡 `.gp-exec`**（局部替换；出现时 `scrollIntoView({block:'nearest'})`，150ms 展开 M-13）：
  - 头行：状态胶囊 `.tag.ok`「成功」/ `.tag.warn`「部分失败」/ `.tag.danger`「失败」/ `.tag`「跳过」（文案 §8：成功/部分失败/失败/跳过）+ `span.muted` `{ms}ms` + `span.muted` `{trigger}`（`manual|auto|dryRun` 原值，不新增中文）。
  - 节点行 `.gp-exec-row`（`display:flex; gap:8px; align-items:baseline; padding:6px 0; border-bottom:1px dashed color-mix(var(--line) 70%, transparent)`）：类型中文名（`min-width:72px`，`nowrap`）· 状态胶囊（`ok` → `.tag.ok`「成功」；`failed` → `.tag.danger`「失败」；`skipped` → `.tag`「跳过」）· 耗时（`.num` `{ms}ms`）· 摘要 `span.gp-exec-summary`（`flex:1 1 auto; min-width:0` 四件套 + `title`；失败且 `step.error` 时：`ai_analysis` 类型 → 文本「AI 不可用/失败：{error.message || error.code}」（§4.2），其它类型 → `{error.message || error.code}`；用 `--muted` 或红字 `#d9534f`）。
  - dryRun 执行：结果卡头行额外显示 `<span class="tag">只试算</span>`？——§8 无此文案 → 不显示（`dryRun` 字段的 trigger 已显示 `dryRun` 原值）。
- **最近执行记录 `.gp-history`**：`<details>`（原生，键盘可达；`summary` 文案「最近执行记录」）；展开时 `GET /api/gp/strategies/executions?strategyId=<id>&limit=10` → 每条一行 `div.gp-history-row`：时间（本地 `MM-DD HH:mm`）+ 状态胶囊 + `{ms}ms` + `<details>` 展开该条 `steps`（复用 `.gp-exec-row` 行样式）。无记录：不渲染 `<details>`（整块隐藏）。切换策略时收起并重拉。
- **空态（无策略）**：左列表 `.empty`「还没有策略，点「新建策略」或「填入样例」」；右栏编辑器仍显示空白草稿（可直接编辑）或隐藏？→ 口径：右栏显示空白草稿编辑器（名称空、0 节点）；用户可直接新建。
- **加载态**：首次进切页：左列表 3 行 `.skeleton-row`（名称 60% / 徽标 20%）；右栏 `.skeleton` 3 行 bars（编辑器骨架）。`nodeTypes` 未返回前节点类型下拉禁用。
- **错误态**：`GET /api/gp/strategies` 失败 → warn 条「读取失败：{message}」+ 列表区 `.empty` 不显示；`PLUGIN_UNAVAILABLE` → C-5。

**对接契约**：`GET /api/gp/strategies` → `{ok:true,strategies:[{id,name,description,kind,active,nodeCount,edgeCount,updatedAt}]}`；`GET /api/gp/strategies/:id` → `{ok:true,strategy:{id,name,description,kind,active,graph:{nodes:[{id,type,name,order,config}],edges:[{id,from,to,condition}]},createdAt,updatedAt}}`；`GET /api/gp/strategies/node-types` → `{ok:true,nodeTypes:[{type,label,configFields:[…]}]}`；`GET /api/gp/strategies/sample?kind=flowchart` → `{ok:true,sample:{name,kind,graph}}`；`POST`/`PUT`/`DELETE :id`/`POST :id/toggle`/`POST :id/execute`/`GET executions` 详见 `01-design.md` §3.10 表。`execute` 200 即使失败（看 `execution.status`）；`execution` 结构 `{id,strategyId,at,trigger,status,ms,steps:[{nodeId,type,status,ms,summary,error?}]}`。`GET /api/plugins` 的 `gp-strategy.values` 提供 `maxNodes/maxEdges/autoRun/autoRunEveryMs`（用于上限与提示）。**节点 `id`** 用 `n1..`、`e1..` 前端生成（`Max(existing)+1`），保证不与已有重复。

**极端数据 / 防塌陷**：30 节点 × 表单行纵向自然滚动；节点头行 `flex-wrap:wrap`（窄屏按钮组换行不挤压）；连线行 `flex-wrap:wrap`；`select` 设 `min-width:0; max-width:100%`；`gp-outline` 行四件套 + `title`；执行摘要四件套 + `title`；长策略名在列表四件套 + `title`。

### 3.12 U11 模拟交易 · 分析切页

**布局**

```
div.gp-panel[data-tab=analysis]
├─ div.gp-analyze-bar (flex wrap gap 8 align center)
│    ├─ input.pl-field-input.gp-an-code (placeholder「6 位代码，如 600519」, aria-label 代码, autocomplete=off)
│    └─ button.btn.primary.gp-an-run「分析」（分析中：disabled「分析中…」；PLUGIN_UNAVAILABLE：disabled）
├─ div.pl-msg（错误/提示）
├─ div.gp-an-empty.empty「输入代码开始分析」   ← 初始/未分析（原文「输入代码点「分析」」作 placeholder? §8 空态「输入 6 位代码开始分析」→ 用该原文）
└─ 结果区（有结果时）
     ├─ div.gp-an-top (grid: 200px 1fr; gap 14; ≤820px → 1fr)
     │    ├─ section.panel.gp-score
     │    │    ├─ svg.gp-ring (120×120) + div.gp-ring-center（绝对居中：strong「72」+ span「/100」）
     │    │    └─ div.gp-rating: span.tag（看多 绿 | 中性 灰 | 看空 红）+ span.muted「{code} {name?} · {asOf}」
     │    └─ section.panel.gp-quote
     │         ├─ div.gp-quote-line: strong.gp-quote-price「{price}」+ span.gp-quote-pct（带符号 %，颜色规则同盈亏）+ span.muted「{at}」
     │         └─ div.gp-ind-grid → div.gp-ind ×12（span.gp-ind-k 标签 + strong.gp-ind-v 数值）
     ├─ section.panel.gp-kline
     │    └─ svg.gp-kline-svg (viewBox 0 0 600 160) | div.gp-chart-empty「—」
     └─ section.panel.gp-ai
          ├─ div.gp-ai-head: h3「AI 解读」+ button.btn.gp-ai-run「AI 解读」（禁用条件见下）
          └─ div.gp-ai-body: div.gp-ai-text（文本）| p.gp-ai-idle.muted（未点：不显示文案？——口径：未点时不渲染 body）
```

**元素与状态**

- **代码输入 `.gp-an-code`**：`.pl-field-input`（宽 `min(260px, 100%)`）；普通/悬停/聚焦/禁用（分析中）；无下拉（§9 未要求，不脑补）；`Enter` 触发「分析」。
- **「分析」`.btn.primary`**：普通/悬停/按下/聚焦；进行中 `disabled`「分析中…」；`stock-analysis` 插件不可用（`GET /api/stock-analysis/status` 503 或失败）→ `disabled` + 顶部 warn 条 C-5 文案；点击：`GET /api/stock-analysis/analyze?code=<encoded>&ai=0`（`ai=0`：不自动调 AI）。
- **空态**：初始 `.empty`「输入 6 位代码开始分析」（§8）；分析后无结果时（如错误）保留上次结果还是清空？口径：**保留上次结果**，错误只走消息条。
- **错误映射**（均 warn 条，停留至下次操作）：HTTP 400 `CODE_INVALID` → 「代码认不出，请输入 6 位代码或带 sh/sz/bj 前缀」（§8）；HTTP 200 `{ok:false,error:{code:'INSUFFICIENT_DATA'}}` → 「日 K 不足 30 根，无法计算」；200 `{ok:false,error:{code:'DATA_UNAVAILABLE'}}` → 「读取失败：{message}」；`PLUGIN_UNAVAILABLE` → C-5；其它 → 「读取失败：{message}」。
- **评分环 `svg.gp-ring`**（§6 素材）：轨道圆 `stroke: var(--line)`、`stroke-width:10`、`fill:none`、`r=48`、`cx=cy=60`；进度圆 `stroke: {rating 色}`（`bullish` → `#1d9f5f`；`neutral` → `#6b7280`（浅）/`#98a0b3`（深）→ 用 `var(--muted)`；`bearish` → `#d9534f`）、`stroke-linecap:round`、`transform:rotate(-90deg) scaleY(-1)`（以 12 点方向为起点）；`stroke-dasharray = C = 2πr ≈ 301.59`，`stroke-dashoffset = C * (1 - score/100)`；**填充动画**：从 offset=C 过渡到目标偏移 150ms ease-out（M-14，原 300ms 钳制，G-03）；`prefers-reduced-motion` 下直接终值（全局规则）。容器 `role="img" aria-label="评分 {total} 分，{看多|中性|看空}"`。中心数字 `strong` 20px 加粗 + `span` 11px `--muted`「/100」。`total` 为 `score.total`。
- **评级胶囊**：`bullish` → `<span class="tag ok">看多</span>`（绿，`.tag.ok` 色 `--ok`）；`neutral` → `<span class="tag">中性</span>`；`bearish` → `<span class="tag danger">看空</span>`（红，B-5）。**文字 + 颜色双编码**。
- **报价行**：`quote.price`（2 位小数，`tabular-nums`，16px 加粗）；`quote.changePct` 带符号 `%` + 颜色（正 → `.gp-pos` 绿 #1d9f5f，负 → `.gp-neg` 红 #d9534f，0 → `--muted`，与 U8 同规则，G-05）；`quote.at` 本地时间 12px `--muted`。缺值 → `—`。
- **指标网格 `.gp-ind-grid`**：`display:grid; grid-template-columns:repeat(auto-fill, minmax(112px, 1fr)); gap:8px`；每格 `.gp-ind`：`border:1px solid var(--line); border-radius:10px; padding:8px 10px; background:var(--panel-2); min-width:0`；标签 `.gp-ind-k`（11.5px `--muted`）；数值 `.gp-ind-v`（13px 600 `tabular-nums` `nowrap` 超长省略 + `title`）。12 格顺序：MA5、MA10、MA20、EMA12、EMA26、RSI14、MACD·DIF、MACD·DEA、MACD·HIST、BOLL·上轨、BOLL·中轨、BOLL·下轨。值：MA/EMA/MACD/BOLL 4 位小数；RSI 2 位；`null/undefined/NaN` → `—`。说明：**不使用评分分项 `parts`**（U11 未要求，不脑补展示）。
- **K 线小图**：分析成功后 `GET /api/market/kline?symbol=<analyze.symbol>&days=60` → `rows` 升序 `{date,open,close,high,low}`；取 `close` 序列画折线（§6 `svg.gp-kline-svg`）；点数 = `rows.length ≤ 60`；`rows` 为空或请求失败 → `.gp-chart-empty` 显示 `—`（`title="没有 K 线数据"`，不弹错误条；K 线图属辅助信息，失败不阻断指标展示；G-30）。渲染时机：与结果区同时出现；请求滞后到达则局部替换 `.gp-kline` 内容。
- **AI 区**：
  - `h3`「AI 解读」；按钮 `.btn.gp-ai-run`「AI 解读」。**禁用条件**（设计 §6）：`stock-analysis` 插件不可用（status 503）→ 禁用 + 顶部 C-5 条；`AI` 关闭（`status.aiEnabled === false || status.aiAvailable === false`）或分析结果 `aiEnabled` 不可用 → 禁用 + 紧邻按钮的小字说明 `p.gp-ai-note`（`--muted` 12px）「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」；未完成首次「分析」（无 `code`/无结果）→ 禁用；进行中 → `disabled`「AI 分析中…」。
  - 点击：`POST /api/stock-analysis/ai {code, mode:'analyze'}` → 200 `{ok:true,code,mode,text,ms}` → 文本区 `.gp-ai-text`（`white-space:pre-wrap; overflow-wrap:anywhere; font-size:13px; line-height:1.7; max-height:360px; overflow-y:auto; background:var(--panel-2); border:1px solid var(--line); border-radius:10px; padding:10px 12px`）淡入 150ms（M-15）+ `span.muted`「{ms}ms」；文本用 `textContent`（不解析 Markdown/HTML）。
  - 失败：403 `AI_DISABLED` → warn 条「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」；502 `AI_FAILED` / 429 `AI_BUSY` / 其它 → warn 条「AI 分析失败：{message}」；错误不覆盖已有文本（保留上次结果）。
- **加载态**：点「分析」→ 按钮忙态；结果区若已有内容保留（不闪骨架）；首次分析无内容时在结果区显示 3 行 `.skeleton-row`（环 120px 方块用 `.skeleton-bar` 高 96px 宽 96px + 两行条）或极简：`.skeleton` 3 条 bars；规范：首次分析显示 `div.skeleton.gp-an-skeleton`（bars：120px 方块的替代 = `.skeleton-bar` height 96px width 96px + 6 条 12px 高 bars 宽 40%/60%/50%/70%/45%/55%）。
- **状态保持**：切页切走再回：保留上次 `code` 与结果（模块内存），不重请求；`destroy` 清空。

**对接契约**：`GET /api/stock-analysis/status` → `{ok:true,aiEnabled,aiAvailable,cached}`（进入切页时取一次，用于 AI 按钮可用性）；`GET /api/stock-analysis/analyze?code=&ai=0` → `{ok:true,code,symbol,quote:{price,changePct,at},indicators:{ma5,ma10,ma20,ema12,ema26,rsi14,macd:{dif,dea,hist},boll:{upper,mid,lower}},score:{total,parts,rating},news?}`；`POST /api/stock-analysis/ai` → `{ok:true,code,mode,text,ms}`；`GET /api/market/kline?symbol=<symbol>&days=60` → `{ok:true,symbol,period,rows:[{date,open,close,high,low}]}`。`rating` 取值 `bullish|neutral|bearish`。`score` 形状以 `calcScore` 返回为准（`{total,parts,rating}`，`01-design.md` §3.8）。

**极端数据 / 防塌陷**：指标网格 auto-fill 112px（1280 内容宽 980 时 7 列 → 12 格 2 行）；数值 `nowrap`；AI 文本 `overflow-wrap:anywhere` + `max-height:360px` 滚动；K 线 SVG `width:100%; height:auto; display:block`（`styles.css:315` `.mk-chart` 同法）；评分环固定 120×120 不随容器变形。

### 3.13 U12 通用：消息条 / 确认弹窗 / 局部刷新

- **`.pl-msg tone-ok|tone-warn`**（C-2）：ok 3s 自动消失；warn 停留至下次操作；淡入 150ms（M-16）；`role="status" aria-live="polite"`；`overflow-wrap:anywhere`；成功/警告文案均取 §8 原文或经 C-5 映射；**不显示原始 `error.stack`、不显示 token/明文**。
- **确认弹窗**：`window.workbenchConfirm` 既有（`app.js:2823-2862`，`.mk-dialog`，宽 460px，`danger` 默认 true）；页面只传 `{title,message,okText}`；**只在 `ok === true` 时发请求**；弹窗打开期间触发按钮已恢复（不发第二次）。覆盖操作与文案：删除规则（§8）、删除条目（§8；分组删除本期无 UI 入口，G-28）、锁定（G-11 建议文案）、重置账本（§8）。
- **局部刷新原则**：单条操作成功只替换受影响节点：单条健康检查 → 该行健康格 + 按钮；下单 → 汇总卡 + 持仓 tbody + 成交 tbody（保留表单输入与滚动位置）；执行策略 → `.gp-exec` + `.gp-history`；分组切换 → 右栏头 + 表格区；切 tab/重新拉全量列表 → 整块替换对应区域。**不整页 `replaceChildren`（除首次渲染/切页）**，避免丢输入、丢滚动、触发 150ms 预算重排。
- **进行中态统一**：C-3；页面内不用禁用态做「不可用」以外的语义（例如无权限类不存在）。
- **空/加载/错误三态统一**：`.empty`（文案见各 U）；骨架（B-1）；错误条（C-5 + 各 U 专用映射）。

## 4. 动效设计

> 本 FLOW 无重特效、无循环动画；所有动效均为 CSS `transition`/`animation`（一次性），非阻塞、可瞬时完成（等价「可跳过」）；`prefers-reduced-motion: reduce` 由 `public/styles.css:1059-1061` 全局归零（`animation-duration/transition-duration → .001ms`），无需逐条写媒体查询。缓动统一 `ease-out`（入场/颜色/位移）与 `ease-in-out`（抖动）；时长列「原值→采用值」为按 §10「≤150ms」钳制（G-03）。

| # | 对象 | 触发时机 | 时长 | 曲线 | 可跳过 | 降级表现 |
|---|---|---|---|---|---|---|
| M1 | 类型切页 `.pm-tab` 选中切换 | 点击切页（`.on` class 切换） | 120ms（原 120） | ease-out | 是（瞬时完成，不阻塞） | reduced-motion → 0ms；无淡入淡出 |
| M2 | 规则表行悬停 | 指针进入 `tr` / 键盘无 | 120ms | ease-out | 是 | reduced-motion → 0ms |
| M3 | 健康胶囊状态替换 | 单条/全量检查结果回填（标签+class 替换） | 150ms | ease | 是 | 初次渲染不加过渡（避免加载后全表闪动） |
| M4 | 弹窗打开（U3/U7/U10） | `dialog.showModal()` 后 | 150ms（原 150） | ease-out（opacity 0→1 + translateY 2px→0） | 是 | 关闭一律 0ms 瞬时；reduced-motion → 0ms |
| M5 | 「刷新」按钮按下（U4） | `:active` | 80ms | ease-out（translateY 1px） | 是 | — |
| M6 | 歌单卡片展开（U5） | 点「展开曲目」后首次显示 `.mp-tracks` | 150ms | ease-out（opacity 0→1 + translateY -2px→0） | 是 | 收起 0ms；reduced-motion → 0ms |
| M7 | 密码库卡片淡入（U6） | 视图切换渲染 `.pw-card` | 150ms | ease-out（opacity） | 是 | reduced-motion → 0ms |
| M8 | 密码输入错误抖动（U6） | `BAD_PASSWORD` 响应后给 `.pw-input` 加 `.pw-shake`（`animationend` 移除） | 150ms（原 180 → 150） | ease-in-out，1 次，±3px | 是 | reduced-motion → 0ms，仅红描边 + 错误行 |
| M9 | 分组选中高亮（U7） | 点分组 / 下拉切换 | 120ms | ease-out | 是 | — |
| M10 | 值显示/隐藏切换（U7） | 点「显示」/「隐藏」成功后替换值节点 | 100ms | ease（opacity） | 是 | reduced-motion → 0ms |
| M11 | 下单方向滑块（U9） | 点买入/卖出（`.gp-seg` 切 `.sell`） | 120ms | ease-out（transform + background-color） | 是 | reduced-motion → 0ms |
| M12 | 汇总卡数值闪一次（U9） | 下单成功/重置成功后汇总卡刷新 | 150ms（原 200 → 150） | ease-out（背景高亮 → 透明，1 次） | 是 | reduced-motion → 0ms |
| M13 | 节点增删 / 执行结果卡出现（U10） | 添加节点、执行返回渲染 `.gp-exec` | 120ms / 150ms | ease-out（opacity + translateY 2px） | 是 | 删除、收起 0ms |
| M14 | 评分环填充（U11） | 首次渲染 / 新结果替换（`stroke-dashoffset` 过渡） | 150ms（原 300 → 150） | ease-out | 是 | 首次即终值；reduced-motion → 0ms |
| M15 | AI 文本区淡入（U11） | AI 返回文本渲染 | 150ms | ease（opacity） | 是 | reduced-motion → 0ms |
| M16 | 消息条出现/消失（U12） | 新消息设置 → 出现；3s 到/下次操作 → 消失 | 出现 150ms；消失 150ms（淡出）或 0ms | 出现 ease-out；消失 ease-in | 是 | reduced-motion → 0ms，直接显隐 |
| M17 | 按钮忙态文案/禁用切换 | 各操作请求开始/结束（非动画） | 0ms（无 transition；沿用既有 `.btn` 背景 150ms） | — | 是 | 不适用 |
| M18 | 倒计时文字更新（U7） | 每秒一次文本替换（非动画） | 0ms | — | 不适用（信息本身） | 页面隐藏时不 tick，恢复即重算 |
| M19 | 搜索下拉高亮（U9） | 键盘 ↑↓ / 悬停 | 0ms（无过渡，避免列表跟手延迟） | — | 是 | — |
| M20 | 骨架 → 内容替换（各页） | 请求返回渲染 | 0ms（直接替换，不做交叉淡化） | — | 是 | 无 shimmer（静态占位） |
| M21 | 折叠详情（`<details>` 最近执行记录） | 点 summary | 0ms（原生，无动画） | — | 是 | — |

- **防抖（逻辑计时，非动效）**：U4 筛选 100ms；U9 搜索下拉 150ms、预估计算 100ms；均为单次 `setTimeout`，`destroy` 清除；**无 `setInterval`**。
- **持续动画**：0 个（无 shimmer、无 spinner、无 marquee、无 pulse）。
- **可跳过性说明（G2' 要求）**：本表所有动效为「状态切换的即时过渡」，无剧情式播放、无锁定输入、无一次性消耗型演出；用户任何后续操作都可在 0ms 内触发（CSS 过渡不阻塞事件），等价「可跳过」；`prefers-reduced-motion` 下全部归零。

## 5. 特效设计

**本 FLOW 无特效（0 项）**：无粒子、无 Canvas/WebGL、无滤镜链、无渐变光效、无背景动画；仅有 §6 的静态内联 SVG（评分环/折线/K 线，一次绘制无逐帧更新）与 CSS `transition/animation`（§4）。`01-design.md` §10 无粒子/DrawCall 预算项（Web 页面预算见 §7.2）。模板表不适用，留此说明以满足 G2'「每条特效：触发点/时长/预算/层级」检查项（条数 = 0）。

## 6. 素材清单（给程序与外包的契约）

### 6.1 二进制素材：**0 个**

无图片（png/jpg/svg 文件/webp/gif）、无字体文件、无音频/视频、无图标库、无 CSS 框架。`art-assets/` 目录**不新增任何文件**（保持为空）。所有视觉以「既有 CSS 类/变量 + §1.4 新增基线 + 页面前缀 CSS + 代码内联 SVG/字符」实现。

### 6.2 内联 SVG 与字符图标（代码内生成，不产生文件）

| 素材名（规范命名） | 规格（viewBox / 尺寸 / 颜色 / 点数上限） | 归属界面 | 代码位置约定 |
|---|---|---|---|
| `gp-ring`（评分环） | `viewBox="0 0 120 120"`，渲染 120×120（`width=120 height=120`）；两圆：轨道 `r=48 stroke-width=10 stroke=var(--line) fill=none`，进度 `r=48 stroke-width=10 fill=none stroke-linecap=round`（色按评级：`#1d9f5f`/`var(--muted)`/`#d9534f`），`stroke-dasharray=301.59`，`transform="rotate(-90 60 60) scale(1,-1)"` 等价实现以 12 点起始顺时针；**点数 0（只圆）**；`role="img"` + `aria-label="评分 {n} 分，{评级}"`；容器加类 `gp-ring-wrap`（`position:relative; width:120px; height:120px`），中心数字为 DOM（非 SVG 文本） | U11 | `plugins-ui/gp/analysis.js` 的 `renderScoreRing(total, rating)`（若单文件则在 `plugins-ui/gp/index.js` 内 `svgRing()`）；不写全局 id |
| `gp-spark`（绩效折线） | `viewBox="0 0 600 180"`，`preserveAspectRatio="xMidYMid meet"`，CSS `width:100%; height:auto; display:block`；折线 `fill="none" stroke="var(--brand)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`；面积 `fill="var(--brand)" fill-opacity=".08"`；**点数 ≤ 200**（超过按等间隔抽稀保留首尾）；无网格线/无坐标轴文字（最小可视化）；基线点 `<line>` ≤1 条（`stroke=var(--line)`）可选；`role="img" aria-label="近 30 日总资产曲线"` | U9/U8 绩效面板 | `plugins-ui/gp/index.js` 的 `svgSpark(points)`（或 `account.js`） |
| `gp-kline`（K 线小图） | `viewBox="0 0 600 160"`，`preserveAspectRatio="xMidYMid meet"`；折线 `stroke="var(--brand)" stroke-width="2" fill="none"`（收盘价序列）；**点数 ≤ 60**（`days=60`）；无 K 线柱/均线/坐标轴；`role="img" aria-label="日 K 收盘价近 60 日"` | U11 | `plugins-ui/gp/analysis.js` 的 `svgKline(rows)` |
| 字符 `×`（U+00D7） | 14px，`color:inherit`；按钮 `.btn.ghost.sm` + `aria-label="关闭"`，字符 `aria-hidden="true"` | U3 弹窗右上 | `plugins-ui/port-manager/index.js` |
| 字符 `−` / `+` | 14px；按钮 `.btn.sm` + `aria-label="减少/增加数量"`，字符 `aria-hidden="true"` | U9 数量步进 | `plugins-ui/gp/index.js` |
| 字符 `↑` / `↓` | 12px；按钮 `.btn.sm` + `aria-label="上移/下移节点"`，字符 `aria-hidden="true"` | U10 节点排序 | `plugins-ui/gp/strategy.js`（或 `index.js`） |
| 字符 `→` | 12px `--muted`，`aria-hidden="true"`（连线行的 from→to 分隔） | U10 连线行 | 同上 |
| 状态点 `.mp-dot` | 7px 圆（CSS `border-radius:50%`，非 SVG/图片）；`.ok` `#1d9f5f` + 3px 18% 光晕；默认 `#b9bfcc` | U5 状态条 | 页面类 `.mp-dot`（追加 `public/styles.css` 的 `/* ---- FLOW-001 · music-playlist 页 ---- */` 段） |

**命名/引用纪律**：SVG 全部由页面内纯函数返回 `SVGElement`（`document.createElementNS('http://www.w3.org/2000/svg', …)`），无 `id` 属性（避免多实例冲突）；`aria-hidden="true"` 用于装饰元素；不引入 `<use>` 外部 sprite。

### 6.3 新增 CSS 基线与 keyframes 归属

| 基线/动画 | 落点文件与段 | 归属卡（建议） |
|---|---|---|
| B-1 `.skeleton*`、B-2 `.pm/.pw/.gp-dialog*`、B-3 表格容器、B-4 `.pm/.gp-tab*`、B-5 `.tag.danger`、B-6 页面范围 `.tag` nowrap、B-7 `@keyframes pw-shake/gp-flash` | `public/styles.css` 末尾新增 `/* ---- FLOW-001 共享基线 ---- */` 段（见 §1.4 原文） | 公共基线卡（P-1）或并入 TASK-008 前的公共卡 |
| 页面自有样式 `.pm-*` / `.pp-*` / `.mp-*` / `.pw-*` / `.gp-*` | `public/styles.css` 末尾各自 `/* ---- FLOW-001 · <page> 页 ---- */` 段（仅追加本前缀，不改他段） | 各自页面卡 TASK-005/006/007/018/028 |
| 页面头像/图标/字体 | 无（0 个） | — |

### 6.4 目录与引用路径约定

- 代码位置：`plugins-ui/port-manager/index.js`、`plugins-ui/port-panel/index.js`、`plugins-ui/music-playlist/index.js`、`plugins-ui/password-manager/index.js`、`plugins-ui/gp/index.js`（可拆同目录模块，如 `plugins-ui/gp/strategy.js`/`analysis.js`，相对 `import './strategy.js'`）；由 `plugins-ui/manifest.json` 的 `{"path":"<name>"}` 动态 `import('/ui/<path>/index.js')` 加载（`public/ui-plugins.js:33-47`）。
- 样式引用路径：`/styles.css`（`public/index.html` 已引）；页面不自带 `<link>`。
- 无 `art-assets/` 引用路径。

## 7. 与设计文档对齐检查（G2' 核对项）

### 7.1 G2' 核对（checklists.md「G2' 美术设计通过」逐项）

- [x] **UI 需求点表逐条对齐**：U1（§3.2）、U2（§3.3）、U3（§3.4）、U4（§3.5）、U5（§3.6）、U6（§3.7）、U7（§3.8）、U8（§3.9）、U9（§3.10）、U10（§3.11）、U11（§3.12）、U12（§3.13）全覆盖；导航接入 §3.1；设计缺口 33 项已报 §8（G-01~G-33，每条给美术建议口径；无脑补业务语义）。
- [x] **每界面元素状态列全**：各 U 逐元素列出 普通/悬停/按下/聚焦/选中/禁用 + 空态/加载态/错误态/截断态/只读/缺价（U8）/锁定与未解锁（U6/U7）/忙态（C-3）；无「按下」语义的只读元素已显式写「不设/无」。
- [x] **每条动效：触发时机/时长/曲线/可跳过性**：§4 M1~M21 全列；特效 §5 明确 0 项（预算 0，无粒子/DrawCall）。
- [x] **素材清单命名与目录符合 CONFIG.md 规范**：`art_spec` = 沿用 `public/styles.css` 既有视觉约定与 `docs/` 规范；新增基线写入本文件 §1.4；`art_dirs = public, plugins-ui`；`art-assets/` 0 文件（§6.1）。
- [x] **预算合计不超 01-design.md §10**：见 §7.2（全部 ≤ 预算，3 处超 150ms 原值已钳制并登记 G-03）。
- [x] **程序配合需求已回流主控**：§9 P-1~P-6；设计缺口 §8 需主控/策划裁决（G-03/G-05/G-11/G-15/G-16 等）。

### 7.2 性能预算对齐（对照 01-design.md §10）

| §10 项 | 预算 | 本设计约束 | 结论 |
|---|---|---|---|
| 前端渲染：单页面首屏 ≤150ms（表 ≤500 行） | ≤150ms；表 ≤500 行 | 端口转发表 500 行一次性渲染 + 事件委托（§2/§3.3）；端口占用 2000 行只渲染一次、筛选只重绘 tbody + 100ms 防抖；歌单默认折叠只渲染卡片头（不渲染曲目行）；密码库条目表（≤1000 条目按分组拉取）；gp 成交分页 20 条/页追加；无第三方资源请求 | 满足（**G-14**：单歌单展开 >200 首的极端场景需 QA 实测） |
| 动效仅 CSS transition ≤150ms | ≤150ms | §4 全部 ≤150ms（M1 120、M2 120、M3 150、M4 150、M5 80、M6 150、M7 150、M8 150[原180]、M9 120、M10 100、M11 120、M12 150[原200]、M13 120/150、M14 150[原300]、M15 150、M16 150） | 满足（G-03 待主控确认钳制口径） |
| SVG 折线 ≤200 点 | ≤200 | `gp-spark` 抽稀到 ≤200 点（`days` 上限 365 → 抽稀）；`gp-kline` ≤60；`gp-ring` 0 点 | 满足 |
| 无第三方资源请求 | 0 | 无外链/无字体/无图片/无库（§6） | 满足 |
| **美术自定补充预算（本 FLOW）** | — | ① 单页面同时存在的 `<dialog>` ≤1 个（打开时 `body` 上最多 1 个，关闭即 `remove()`）；② `.pl-msg` 槽位每页 1 个；③ 骨架节点 ≤6 行或 3 卡；④ 持续动画 0；⑤ 定时器：每页最多 1 个倒计时 `setTimeout` 链（仅 U7）+ 每类防抖 ≤1 个进行中；⑥ SVG 元素总数/图 ≤ 6（环 3 元素含 2 圆 + 容器；折线 ≤2 path/line；K 线 1 path）；⑦ 事件监听：表格行内按钮用委托（端口转发 1 个 `tbody` click；端口占用无行操作；成交表无行操作）；⑧ DOM 上限：端口转发（500 行 × 8 格 ≈ 4000 节点级）+ 表格操作按钮 1500 个（仅文本按钮，无图标 SVG/图片）；端口占用 2000 行 → 仅渲染 `tbody` 行，不附图标；密码库单页 ≤1000 条目但按当前分组懒渲染；⑨ 无 `localStorage`/`sessionStorage` 写入 | — |

> 说明：`public/styles.css` 既有 `.pl-toggle{transition:all .18s}` 与 `.card:hover .15s` 为既有类既有值，本 FLOW 不改；新页面使用 `.pl-toggle`（U10 开关）时沿用其 180ms（记为**既有基线豁免**，不属新增动效）。

### 7.3 AC-47（页面操作反馈走查）可执行 UI 依据

> AC-47 原文：「按 §4.2 表逐页面逐操作执行，每条操作均有可见反馈（成功/失败/进行中），空态/错误态/加载态/禁用态可见；危险操作（删除规则、删除分组/条目、锁定、重置账本）弹 `window.workbenchConfirm` 或页面确认；消息条使用 `.pl-msg tone-ok|tone-warn`」。逐行的「期望可见反馈」落点如下（QA 按此打勾；选择器可直接断言）：

| §4.2 行 | 操作 | 期望可见反馈（DOM/类/文案，取自本文件） | 落点 |
|---|---|---|---|
| 端口转发·进入页 | 首屏 | `.pm-skeleton`（`.skeleton`）→ 表格 `.pm-table-wrap > table.pm-table` 或 `.empty`「还没有转发规则，点右上角新建」；切页 `.pm-tab.on` 与 `.pm-count`；读失败 `.pl-msg.tone-warn`「读取规则失败：{message}」 | §3.2/§3.3 |
| 端口转发·新建 | 点「新建规则」→保存 | `dialog.pm-dialog[open]`；保存中 `button.btn.primary[disabled]` 文案「保存中…」；成功关闭 + `.pl-msg.tone-ok`「已创建规则 <name>」+ 列表刷新；冲突 → `.pl-dialog-error` 含 `conflicts[].message`；重名 409 → `.pl-dialog-error`「同名规则已存在」 | §3.4 |
| 端口转发·编辑/删除 | 点「编辑」/「删除」 | 编辑：弹窗预填（`input.value` 等于规则值）；删除：`window.workbenchConfirm`（title「删除规则」、okText「删除」）→ 成功 `.pl-msg.tone-ok`「已删除规则 <name>」；失败 `.pl-msg.tone-warn` | §3.4/§3.3 |
| 端口转发·健康检查 | 单条「检查」/「全部检查」 | 按钮 `disabled` 文案「检查中…」；行内 `.tag.ok`「健康」/`.tag.warn`「不可用」/`.tag.warn`「超时」/`.tag`「未知」/`.tag`「未检查」+ `.pm-hms`（`{ms}ms`）；全量 `.pl-msg`「已检查 N 条：健康 a / 不可用 b / 超时 c / 未知 d」（截断追加「（已截断至 200 条）」） | §3.3 |
| 端口占用·进入/刷新 | 进入、点「刷新」 | `.skeleton` 行 → 表格；`.pp-updated`「更新于 HH:mm:ss」；`.pp-sources .tag`；空 `.empty`「当前没有解析到端口占用」；降级 `.empty`「当前环境读不到 /proc（{reason}），端口占用不可用」；筛选无命中 `.empty`「没有匹配的端口」 | §3.5 |
| 歌单·未配置 | 进入 | `.empty`「还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）」；「生成歌单」`disabled` | §3.6 |
| 歌单·生成 | 点「生成歌单」 | 按钮 `disabled`「扫描中…」；3 张 `.skeleton.skeleton-card`；成功 `.mp-cards .card.mp-card`（`.mp-title`、`.tag`「N 首」、`a.mp-dl`「下载」）；空 `.empty`「目录里没有歌曲」；超时 `.pl-msg.tone-warn`「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」；未配置/不存在 `.pl-msg.tone-warn` 对应文案；截断 `.tag.warn`「已截断」 | §3.6 |
| 密码库·未设置 | 进入 | `.pw-card` 标题「首次使用：设置主密码」、两 `input[type=password]`（`autocomplete=new-password`）、按钮「设置并解锁」；长度<8/不一致 `disabled` + `.pw-error` 文案；503 `.pw-card` 文案「当前 Node 运行时缺少 node:sqlite，密码库不可用」 | §3.7 |
| 密码库·解锁 | 输入主密码 | 按钮 `disabled`「解锁中…」；`BAD_PASSWORD` → `.pw-input` 红描边 + `.pw-shake` 一次（截图/动画可断言 class 曾出现）+ `.pw-error`「主密码不对」；`NOT_CONFIGURED` 切设置卡片 | §3.7 |
| 密码库·已解锁操作 | 浏览/新增/编辑/删除 | `.pw-cols`（左 `.pw-groups .pw-group.on`，右 `.pw-table`）；值 `••••••••` ↔ 明文（按钮文案「显示」↔「隐藏」）；弹窗 `dialog.pw-dialog`；复制 `.pl-msg.tone-ok`「已复制」/失败 warn；删除 `workbenchConfirm`（「删除条目 <name>？删了就找不回来了。」/「删除分组 <name>？分组下的条目会一起删掉。」）；401/428 切回 `.pw-card` + `.pl-msg.tone-warn`「会话已锁定，请重新解锁」；页头 `.tag.pw-session`「会话剩余 mm:ss」 | §3.8 |
| 密码库·锁定 | 点「锁定」 | `workbenchConfirm`（G-11 建议）→ `disabled`「锁定中…」→ 条目区消失、回到解锁卡片、`.pl-msg.tone-ok`「已锁定」 | §3.8 |
| 模拟交易·账户 | 进入切页 | `.gp-kpis` 4 张 `.card.gp-kpi`（`.gp-kpi-v` 含 `+/-` 与 `%`，正 `.gp-pos`/负 `.gp-neg`）；`.gp-table` 持仓；空 `.empty`「还没有持仓，先在右侧下单」；缺价行 `—` + `.tag`「缺价」；加载 `.skeleton` 卡片/行；错误 `.pl-msg.tone-warn`「读取失败：{message}」 | §3.9 |
| 模拟交易·下单 | 买/卖提交 | `.gp-seg-btn.on`（买 `.gp-seg-thumb` 绿 / 卖红）；`.gp-suggest-item` 下拉；`.gp-est dd` 预估；提交中 `disabled`「提交中…」；成功 `.pl-msg.tone-ok`「买入 100 股 sh600519 @1500.00，手续费 45.00」+ 汇总卡 `.gp-flash` + 持仓/成交刷新；失败 `.pl-msg.tone-warn` 对应文案（现金不足/超过单票持仓上限 30%/拿不到最新报价，稍后重试/原样 message） | §3.10 |
| 模拟交易·成交/绩效/重置 | 加载更多/重置 | 「加载更多」`.btn.ghost` 追加行；绩效 `.gp-spark` 或 `.gp-chart-empty`「还没有快照」；重置 `workbenchConfirm`（「重置模拟账本」）→ `.pl-msg.tone-ok`「账本已重置」 | §3.10 |
| 模拟交易·策略列表/编辑 | 新建/填入样例/保存 | 左 `.gp-strat-row`（`.tag` 规则/流程图、`.pl-toggle.on`「已启用」）；空 `.empty`「还没有策略，点「新建策略」或「填入样例」」；保存成功 `.pl-msg.tone-ok`「策略已保存」；校验失败 `.pl-msg.tone-warn`（`CYCLE`→「连线成环了：{path}」/`UNSUPPORTED_NODE`→「不支持的节点类型：{type}」/`DANGLING_EDGE`→「连线引用了不存在的节点」） | §3.11 |
| 模拟交易·策略执行 | 点「执行」 | `disabled`「执行中…」；`.gp-exec` 状态胶囊 `.tag.ok`「成功」/`.tag.warn`「部分失败」/`.tag.danger`「失败」/`.tag`「跳过」+ 节点行（类型/状态/耗时/摘要）；`ai_analysis` 失败行「AI 不可用/失败：{message}」；`BUSY` → `.pl-msg.tone-warn`「上一次执行还没结束」；`.gp-history` `<details>` 可展开 | §3.11 |
| 模拟交易·分析 | 点「分析」/「AI 解读」 | 按钮「分析中…」→ 指标 `.gp-ind-grid`（12 格）+ 评分环 `svg.gp-ring` + 评级 `.tag`（看多/中性/看空）+ K 线 `svg.gp-kline-svg`；「AI 解读」`disabled`「AI 分析中…」→ `.gp-ai-text` 文本与耗时；`AI_DISABLED` → `.pl-msg.tone-warn`「工作台已关闭 AI 调用（config.json → dsh.ask.enabled）」；`INSUFFICIENT_DATA` →「日 K 不足 30 根，无法计算」；空态 `.empty`「输入 6 位代码开始分析」 | §3.12 |
| 通用 | 任何成功/失败 | `.pl-msg.tone-ok`（3s 消失，`.pl-msg.tone-ok` 在 DOM 中可见 ≥1s）/`.pl-msg.tone-warn`（持续到下次操作）；`window.workbenchConfirm` 存在时危险操作必弹；禁用态 `.btn:disabled`（opacity .55、高度差 ≤1px） | §3.13 |

### 7.4 AC-48（布局断言）可执行 UI 依据

| AC-48 断言 | 本设计约束/类 | 说明 |
|---|---|---|
| 1280×800 与 1920×1080 下 `document.documentElement.scrollWidth <= clientWidth` | §2 防溢出硬规则 1~5；表格一律 `.pm/pp/pw/gp-table-wrap`（`overflow:auto`）；弹性列四件套；`.tag` nowrap；卡片网格 `minmax(300px,1fr)`；`gp-acct-split` 左栏 `minmax(0,1fr)` | 5 个页面在「长名称/500 行/长值」数据下的最宽元素是表格 → 由容器滚动承载，不撑破页面 |
| 表格容器 `clientWidth >= scrollWidth` 或容器自身 `overflow-x:auto` 且不撑破父级 | B-3：`.…-table-wrap{width:100%; max-width:100%; overflow:auto}`；表格 `min-width`（pm 900 / pp 760 / pw 600 / gp 640）；父级 `min-width:0`（`.pw-main`, `.gp-acct-split` 左栏, `.gp-panel`） | 1280 视口下：端口转发 900 ≤ 内容 980（不滚）；端口占用 760 ≤ 980（不滚）；密码库 600 ≤ 右栏 714（不滚）；gp 持仓 640 ≤ 左栏 ≈634 → 容器内 ≤ 数 px 滚动（允许，验证「容器自身 overflow-x:auto 且不撑破父级」）；gp 成交 640 ≤ 980（不滚） |
| 弹窗 `.dialog`/`.pw-card`：`top >= 0 && bottom <= innerHeight`、`height <= 0.9*innerHeight` 且可滚动 | B-2：`.pm-dialog/.pw-dialog/.gp-dialog[open]{display:flex;flex-direction:column;max-height:90vh}` + `dialog-inner{max-height:90vh; min-height:0; overflow:hidden}` + `…-dialog-body{flex:1 1 auto; min-height:0; overflow-y:auto}`；`.pw-card{max-width:420px; max-height:90vh; overflow-y:auto}` 外层 `.pw-center{padding:4vh 0}` | `<dialog>` 由 UA 居中（`margin:auto`），`≤90vh` ⇒ top≥5vh、bottom≤95vh；密码库卡片 `4vh` 上下留白 ⇒ 内容 ≥ 约 400px 时才出现内部滚动 |
| 按钮 `disabled` 高度与启用态差 ≤1px | `.btn:disabled{opacity:.55}`（不改 padding/border/line-height，`styles.css:196`）；`.btn{white-space:nowrap}`；忙态仅换文案（C-3）；`.pl-toggle:disabled{opacity:.5}` 同理；`.gp-seg-btn:disabled` 仅 opacity；`.pl-field-input:disabled` 仅 opacity | 断言方法：同一按钮在 `disabled=true/false` 时 `getBoundingClientRect().height` 比较 |
| 密码库输入框错误态边框可见 | `.pw-input` 错误态 `border-color:#e5484d` + `box-shadow:0 0 0 3px color-mix(in srgb,#e5484d 16%, transparent)`（§3.7） | 对照普通态 `--line` 边；`getComputedStyle(input).borderColor` 可断言 |
| 截断胶囊不换行（`white-space:nowrap`） | B-6：五个页面根 `.pm`/`.pp`/`.mp`/`.pw`/`.gp` 下的 `.tag{white-space:nowrap;flex-shrink:0}`；B-4 `.pm-count`/`.pm-tab` 同样 nowrap | 断言：`getComputedStyle(el).whiteSpace === 'nowrap'` 且 `scrollWidth <= clientWidth`（胶囊不折行） |
| （补充，checklists 塌陷类）弹性文本列四件套 | C-11 + 各 U 的「四件套 + `title`」列（pm-name、mp-track-name、pw-gname、pw-item-name、gp-name、gp-strat-name、gp-exec-summary 等） | 断言：`getComputedStyle(el).textOverflow === 'ellipsis'` 且 `minWidth === '0px'` |
| （补充）极端数据三档 | §2 极端数据形态表：空/单条/500 行（端口转发）、2000 行（端口占用）、1000 曲（歌单）、8192B 值（密码库）、20 持仓/2000 成交（gp）、30 节点/60 边（策略） | QA 按此造 mock 数据（走真实接口或沙箱 fixture，不造假 localStorage） |

### 7.5 checklists.md「UI 视觉验收速查」自检（设计期心算）

- 文本 pill/标签 flex 子项 `nowrap` + `flex-shrink:0`：B-6 + 各 U 胶囊（通过）。
- 弹性文本列四件套：C-11 + 各 U 截断列（通过）。
- button 本体 flex 化后 `text-align:left`：U7 分组项 `.pw-group`、U10 `.gp-strat-btn` 显式 `text-align:left`（通过）；其余按钮为文字居中既有 `.btn`。
- 多行共存行禁用 baseline 混搭：所有混排行 `align-items:center`（例外：`.gp-exec-row` 用 `align-items:baseline` 仅含单行文本与胶囊 → 胶囊 `line-height` 与文本一致，无固定高度混搭；通过）。
- 页面级无横向滚动：§2/§7.4（通过）。
- 长文本/长 ID 显式截断或换行：§2 表 + `title`（通过）。
- 固定宽高容器内容溢出策略：`.pw-card`/弹窗（滚动）、SVG 固定 viewBox 自适应、表格容器滚动（通过）。
- 混排行垂直对齐显式声明：`center` 统一；`.gp-exec-row` 例外 `baseline` 已注明（通过）。
- 空/单条/≥50 条三档：§2 极端数据表（通过，QA 用 mock 压测）。
- 数字/计数窄容器不换行：`.num`/`.pm-count`/`.gp-kpi-v` `nowrap`（通过）。
- 布局级断言（非 textContent）：§7.4 给出可断言的 `getBoundingClientRect`/`getComputedStyle` 属性（通过）。
- 巡检/走查发现归类：QA 如发现新类目，按 checklists 规则升级为机械守卫（非本卡范围）。

## 8. 发现的设计缺口（报主控，不脑补）

> 下列为读码与逐条对齐 §9/§4.2/§8/§10/§12 后发现的不一致、矛盾或未定义处。**不自行脑补业务语义**；每条给「美术建议口径」（实现卡按此口径落地，待主控/策划裁决后若不同再改）。优先级：高 = 阻塞实现或 AC；中 = 需确认口径；低 = 文案/体验微调。

| # | 级别 | 缺口 / 矛盾 | 影响 | 美术建议口径（待确认） |
|---|---|---|---|---|
| G-01 | 高 | **`.skeleton` 通用类不存在**：`public/styles.css` 只有 `.ext-card.skeleton{opacity:.78}`（integrations 页专用，`styles.css:2593`）；U2/U4/U5/U8 的「加载骨架」无现成类 | U2/U4/U5/U8 加载态 | 新增共享基线 B-1（§1.4）；落 `public/styles.css` 末尾共享段（P-1） |
| G-02 | 中 | **U1「选中=`--brand` 底+白字」与「与 `.mk-tabs` 视觉一致」矛盾**：`.mk-tab.active` 是 `--panel` 底+`--text` 字（`styles.css:416`）；只有 `.ln-tab.on` 是 brand 底白字（`styles.css:2241`） | U1/U8/U10 切页 | 采用 `.ln-tab.on` 视觉（与 hub 切页一致），B-4 按此落地；`.mk-tabs` 仅作尺寸参考。请策划在 U1 备注修正措辞 |
| G-03 | 高 | **单条动效时长超 §9 前言与 §10「≤150ms」**：U6 抖动 180ms、U9 成功闪 200ms、U11 评分环 300ms；§9 前言又写「所有动效用 CSS transition（≤150ms）」 | M8/M12/M14 与 §10 预算、QA 走查计时 | 统一钳制到 150ms（§4 已按此写「原值→采用值」）；若主控认为评分环 300ms 属必要例外，请在 DESIGN 变更注明预算例外，美术再改回 |
| G-04 | 中 | **§4.2「按钮进入 spinning」与「无持续动画 / ≤150ms transition」冲突**（健康检查忙态） | U2/U3 忙态 | 忙态 = `disabled` + 文案切换 + `opacity:.55`，不做旋转动画（C-3） |
| G-05 | 高 | **盈亏/买卖配色与既有 A 股红涨绿跌相反**：`styles.css:349-350` `.up=#e5484d`(红涨)、`.down=#1d9f5f`(绿跌)；U8 指定「盈亏正绿 `#1d9f5f`/负红 `#d9534f`」，U9 买绿卖红、U11 看多绿/看空红 | U8/U9/U11；同一应用内投资页与 gp 页红绿语义相反，用户易误读 | 按 §9 显式值落地（gp 自有类 `.gp-pos/.gp-neg`、`.gp-side-buy/.gp-side-sell`，**不**复用 `.up/.down`）；请策划确认是否接受「模拟盘绿盈红亏」与投资页相反；如需统一属设计变更，不在本 FLOW 擅改 |
| G-06 | 中 | 后端健康状态有 `error`，U2 五态只定义 健康/不可用/超时/未知/未检查 | U2 健康胶囊、全量摘要计数 | `error` 映射为 `.tag.warn`「不可用」+ `title` 显示 error 文本；摘要计入「不可用」；不新增文案 |
| G-07 | 低 | 编辑规则成功提示文案缺失（§8 只有「已创建规则」「已删除规则」） | U3 编辑成功 | 建议「已保存规则 <name>」（tone-ok，3s） |
| G-08 | 中 | 编辑态「类型」是否可改未定义：PUT 以 `/:type/:name` 定位且 `name` 不可改；改类型意味着跨桶 | U3 编辑弹窗 | 编辑态「名称」「类型」均 `disabled` 只读（仅可改本地 IP/端口/域名/启用）；若需可改类型请策划定裁定（后端改 PUT 语义或前端 DELETE+POST） |
| G-09 | 中 | 密码库「复制」语义未定义：值默认隐藏（`••••••••`），复制是取明文（`GET /items/:id/value`）还是复制当前显示内容 | U7 复制按钮 | 走 `GET /api/password-manager/items/:id/value` 取明文写剪贴板，**不切换显示态**；成功/失败消息条见 §4.2 |
| G-10 | 低 | U7 条目表列（名称/metrica/时间/操作）不含「值」列，但要求值隐藏态 `••••••••`、显示态等宽横向滚动 | U7 布局 | 值作为「名称」单元格第二行 `.pw-val`（不单设列，避免 1280 下必现横向滚动）；请确认 |
| G-11 | 高 | **AC-47 把「锁定」列入需 `workbenchConfirm` 的危险操作，但 §4.2/§8 无锁定确认步骤与文案**（§4.2 是点「锁定」直接走「锁定中…」） | U7 锁定、AC-47 走查 | 建议按 AC-47 落地：`workbenchConfirm({title:'锁定密码库', message:'锁定后需要重新输入主密码才能查看条目。', okText:'锁定'})`；请策划确认文案（或把 AC-47 的「锁定」删去） |
| G-12 | 中 | 歌单页 `downloadBaseUrl` 未配置提示语为 **TBD-文案**（§8 自述，G2' 前由策划定稿） | U5 提示条 | 暂用 §8 原文「先在插件配置里填 downloadBaseUrl」；请策划在 G2' 前定稿 |
| G-13 | 中 | §8 歌单文案模板含 `{scanTimeoutMs}`、`{root}`，但 `GET /api/music-playlist/status` 不返回 `scanTimeoutMs`（只 `configured/root/exists/downloadBaseUrlSet`），页面无法填 `{scanTimeoutMs}` | U5 超时文案 | 页面优先展示服务端 `error.message`（后端按 §8 模板填值）；页面兜底用 §4.2 固定串「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」；建议后端 message 遵循 §8 模板 |
| G-14 | 中 | U5 未定义单歌单展开的长列表策略；`maxFilesPerDir` 默认 1000、上限 10000 行全量 DOM 与 §10「首屏 ≤150ms」冲突风险 | U5 展开态性能 | 默认折叠；展开时全量渲染 + 容器 `max-height:60vh` 内部滚动；若 QA 实测超预算再按「先渲染前 200 行 + 底部『显示全部 N 首』按钮（**新增文案，待策划**）」 |
| G-15 | 高 | **下单表单「预估金额/手续费实时显示」缺数据源**：需要所选代码现价 + `feeRate/minFee/lotSize`；`/api/gp/account` 只返回持仓，无「任意代码实时报价」公开接口；规则可从 `GET /api/plugins` 的 `catalog().values` 读到（`lib/plugins.mjs:206-214`，**无需改后端**） | U9 预估区、`lotSize` 步进与提示、错误文案占位 `{maxPositionPct}`/`{maxPositions}`/`{lotSize}` | 规则：页面读 `/api/plugins` 的 `gp-ledger.values`（已有能力）。现价：已持仓代码用 `positions[].lastPrice`；其余代码无来源 → 建议 gp-ledger 增只读 `GET /api/gp/quote?code=`（返回 `{ok,code,name,price,changePct,at}`，缺价 `price:null`）**（属设计增量/新路由，请主控裁决）**；未落地前其余代码预估显示 `—`（`title="提交后按最新报价成交"`），并把「实时预估」标为依赖该接口 |
| G-16 | 高 | `GET /api/gp/strategies/node-types` 的 `configFields:[...]` 项结构未定义（设计只写 `configFields:[...]`，无字段名/类型/选项契约）；U10 要求「config 字段按类型渲染 `.pl-field-input`」 | U10 节点 config 表单（无法渲染/无法正确提交） | 建议固定契约：`{key,label,type,options?,placeholder?}`，其中 `type` 取 `text` / `number` / `select` / `codes` / `boolean`，`options` 为 `[{value,label}]`（`select` 用）；页面按此渲染（未知类型回退文本框；`codes` 逗号分隔↔数组）；契约未定前该类型节点卡只显示「该类型暂无配置项」，不猜字段 |
| G-17 | 中 | U10 需要「添加节点」「添加连线」入口，§8 文案表未列（无此入口则新建策略无法构建图；「填入样例」只能给范例） | U10 编辑器 | 按钮文案「添加节点」「添加连线」（`.btn.sm.ghost`）；删除沿用既有「删除」；请策划确认文案 |
| G-18 | 中 | 连线 `condition` 枚举中文标签未给出（设计只出现 `'always'` 与 `true/false` 语义） | U10 连线行下拉 | 值 `always`/`true`/`false`，标签 `总是`/`条件成立`/`条件不成立`（建议文案，待策划确认）；未确认前可用原值显示 |
| G-19 | 低 | §4.2 写「拖动排序/上下按钮」，U10 写「不做拖拽画布…可键盘操作」 | U10 节点排序 | 不做拖拽；仅「↑」「↓」`.btn.sm`（可键盘），与 U10 一致 |
| G-20 | 中 | `#/gp` 独立入口未导出 `hint` → `app.js` 顶栏副标题显示默认通用文案「把四类事情放在一个入口，AI 交给 DSH。」（`app.js:620-627`），与模拟交易无关 | gp 顶栏 | gp 页面导出 `hint:'模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH'`（§8 说明原文）；仅需 ui-plugins 可选字段 |
| G-21 | 低 | U2 表格列的顺序/首列样式沿用 `.mk-table`（首列 38%、数字右对齐）会把投资页特异规则带入（设计 §9 前言列了 `.mk-table`） | U2 表观 | 新页面用自有 `.pm/pp/pw/gp-table`（B-3）沿用视觉值、不带首列 38% 规则；不再用 `.mk-table` |
| G-22 | 低 | `port-panel` `truncated` 可由 `maxPids` 触发（§5），§8 文案只写「超过上限，只显示前 {maxRows} 条」 | U4 截断条 | 文案保持 §8；`{maxRows}` 用响应 `count` 填（后端截断后即上限）；`title` 补「可能为进程遍历上限 maxPids」 |
| G-23 | 低 | §4.2「失败：`VALIDATION`→原样展示 `error.message`」与「`INSUFFICIENT_CASH`→现金不足」等映射的优先级未写死（若后端 message 已是中文映射，前端再映射会重复） | U9 失败文案 | 口径：**优先服务端 `error.message`**，仅当 code 在 §4.2 有明确固定文案且 `error.message` 为空/非中文时用前端映射表；两处文案须一致（建议后端直接按 §8 生成 message） |
| G-24 | 中 | 页面刷新后服务端 `unlocked:true` 但页面无 token（token 仅内存，设计禁 `localStorage`）：应显示解锁视图还是自动进入？§4.2 未定义 | U6/U7 状态机 | configured=true 一律先显示解锁卡片（不自动进 U7）；「服务端已解锁」不等于「本页有会话」→ 请确认 |
| G-25 | 低 | U6 设置/解锁成功无成功消息文案（§8 无「已设置并解锁」）；U7 新增/编辑保存成功同缺（§8 无「已保存」） | U6/U7 成功反馈 | 口径：进入已解锁视图 / 关闭弹窗并刷新列表即为可见反馈；不弹成功条（避免新增文案）。若策划希望有，请补 §8 |
| G-26 | 中 | 歌单页进入时是否自动生成未写（§4.2 只描述「点生成歌单」）；切页回来是否保留上次结果未写 | U5 初始态 | 不自动生成；进入显示状态条 + 空列表区（`.empty` 不显示？→ 显示 `.empty`「还没有生成歌单」为**新增文案** → 采用：已配置但未点生成时列表区不渲染内容，仅状态条）——请确认是否改为自动生成（会触发目录扫描，默认 10s 超时）|
| G-27 | 低 | 密码库 readyz 网络失败时的重试入口文案未定义（§8 无「重试」） | U6 错误态 | 复用 §8 已有「刷新」（`.btn`）+ C-5「读取失败：{message}」条；不新造「重试」 |
| G-28 | 低 | U7 是否提供分组「编辑/删除」入口未定义（§8 有删除分组确认文案「删除分组 <name>？分组下的条目会一起删掉。」但 §4.2/§9 操作清单只列「新增分组/新增条目、显示/隐藏、复制、编辑/删除（条目）」） | U7 分组区 | 本期不做分组编辑/删除 UI（删除分组确认文案保留不用）；若需补齐，请策划确认入口位置（分组项右键或悬停按钮） |
| G-29 | 低 | U9 成交明细空态与 `truncated` 提示无文案（§8 未给） | U9 成交面板 | 无成交：不渲染表格与「加载更多」（无新文案）；`truncated:true`：复用既有胶囊 `.tag`「已截断」（与 U5 同词）；请确认 |
| G-30 | 低 | U11 K 线无数据时文案未定义（§8 无） | U11 K 线区 | 显示 `—`（C-9 缺失值约定）+ `title="没有 K 线数据"`；不弹错误条；请确认 |
| G-31 | 低 | 策略编辑器切换列表项/新建/填入样例时未保存草稿的处理未定义（是否需要二次确认） | U10 草稿丢失风险 | 本期不做未保存守卫（切换即丢弃草稿，U10 未要求确认）；若策划要求，请补文案并复用 `workbenchConfirm` |
| G-32 | 低 | §8 通用文案「读取失败：{message}」为读操作；写操作失败模板未统一（「保存失败：{message}」只给一句） | 全部写操作错误条 | 口径：写/删/执行统一「<动词>失败：{message}」（保存/删除/检查/执行/复制/解锁），读统一「读取失败：{message}」；不新造句式 |
| G-33 | 低 | 端口转发 500 行健康检查结果是否持久化未写；本设计仅内存保存（刷新/切页回「未检查」） | U2 健康态 | 不持久化（设计未要求，禁 `localStorage`）；请确认 |

## 9. 需要程序配合的需求（主控回流 S2A 增量拆单）

| # | 需求 | 原因 | 建议落点 |
|---|---|---|---|
| P-1 | **新增共享样式基线 B-1~B-7 一次落地**（`public/styles.css` 末尾 `/* ---- FLOW-001 共享基线 ---- */` 段，内容见 §1.4 原文）；并约定 5 张页面卡（TASK-005/006/007/018/028）**只在 `public/styles.css` 末尾追加自己前缀的 `/* ---- FLOW-001 · <page> 页 ---- */` 段**，不改他人段、不改既有段 | 现状无 `.skeleton`/可滚动弹窗/页面表格容器/新切页/`tag.danger`/keyframes；且 TASK-005/006/007 同组并行若各自改 `public/styles.css` 会撞车（LESSON-004/LESSON-009）——现有任务板未登记 `public/styles.css` 为共享文件 | 建议在 TASK-005 之前插一张小卡（或并入 TASK-001/TASK-008 前）落共享基线；或主控指定 `public/styles.css` 串行 owner（页面卡按依赖链串行追加）。**此条需主控在拆单/派发时明确** |
| P-2 | **gp 页面导出 `hint`**（`plugins-ui/gp/index.js` 默认导出加 `hint:'模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH'`） | 否则顶栏显示默认通用文案（G-20）；`ui-plugins.js` 契约允许可选 `hint`，无需改框架 | TASK-028（gp 页面卡）文件内；若主控要求不动导出契约，可不加，仅接受顶栏默认文案 |
| P-3 | **`stock-analysis` 的 `score` 返回结构**在实现时固定为 `{total, parts, rating, thresholds?}`，`rating` 取 `bullish` / `neutral` / `bearish`；`node-types` 的 `configFields` 项按 G-16 建议契约 `{key,label,type,options?,placeholder?}`；`condition` 枚举取 `always` / `true` / `false` | 页面据此渲染评分环与节点 config 表单（G-16/G-18）；属跨卡契约，需在 TASK-021/022（stock-analysis）与 TASK-026/027（gp-strategy）实现前登记 | TASK-021/022、TASK-026/027 任务卡「对接契约」；建议主控在任务板「跨卡契约登记」补一行 |
| P-4 | **`GET /api/gp/quote?code=`（可选增量，待主控裁决）**：若采纳 G-15 建议，需在 gp-ledger 路由表加一条只读报价路由（内部 `market-quote.quotes([toSymbol(code)])`，返回 `{ok:true,code,name,price,changePct,at}` 或 `price:null`） | U9「预估金额/手续费实时显示」对非持仓代码无价源（G-15）；不改则该项只能部分实现 | 若采纳：TASK-025（gp-ledger 主体）追加；需先走设计变更（`01-design.md` §3.9 路由表 + §12 AC 相应条目）。**美术不擅改设计**，仅报主控 |
| P-5 | **健康检查 `error` 状态与摘要计数口径**：前端按 G-06 映射（error → 不可用）；后端 `health-check-all` 与单条检查返回的 `status` 保持 §3.3 枚举不变 | 避免前后端对 `error` 计数口径不一致 | TASK-002/005 任务卡注明；无需改后端 |
| P-6 | **样式落盘位置与加载**：确认新页面 CSS 追加进 `public/styles.css`（与既有 `nas-`/`sk-`/`pl-` 同法），而非页面内注入 `<style>` 或新建 CSS 文件；无构建链、无额外 `<link>` | 现有页面均如此（读码核实）；`ui-plugins.js` 无样式加载机制 | TASK-005/006/007/018/028 任务卡注明；构建/自检无需改动 |

---

**交付自检（G2' 小结）**：UI 需求点 U1~U12 全覆盖（§3.2~§3.13）+ 导航（§3.1）；每界面元素状态列全（含空/加载/错误/截断/只读/缺价/锁定/未解锁/忙态）；动效 21 条（M1~M21）均有触发/时长/曲线/可跳过/降级，特效 0 项；素材 0 二进制 + 8 类内联 SVG/字符（§6.2）；预算逐项对齐 §10（§7.2，3 处超时动效已钳制）；AC-47/AC-48 可执行依据（§7.3/§7.4）；设计缺口 33 条已报主控（§8）；程序配合 6 条（§9）。**产出文件仅本文件**，未修改任何源码/配置/其它 FLOW 痕迹；`art-assets/` 保持为空。
