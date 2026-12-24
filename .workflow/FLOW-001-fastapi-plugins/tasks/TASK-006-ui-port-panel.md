---
id: TASK-006
flow: FLOW-001-fastapi-plugins
name: 页面插件 plugins-ui/port-panel
depends: [TASK-003, TASK-031, TASK-005]
parallel_group: G3
phase: P0
status: done
owner: prog-t06
created: 2026-12-19
updated: 2026-12-19
---

# TASK-006：页面插件 `plugins-ui/port-panel`

## 目标（做什么、做到什么程度）

按设计 §4.2/§8/§9 与 S2B `03-art-design.md` 实现 `plugins-ui/port-panel/index.js`：端口占用表格、刷新按钮、端口/进程/地址筛选、`sources` 标签、「更新于 HH:mm:ss」、加载骨架、空态/降级态（`NO_PROC` 等文案）/筛选无命中态；仅调用 `/api/port-panel/ports`。

## 验收标准（逐条自测并留证据）

- [ ] 页面可经 `/ui/port-panel/index.js` 加载，manifest/导航接入后从 `#/system/port-panel` 打开（与 TASK-008 联调） ｜证据: 浏览器/命令输出
- [x] §4.2 反馈：进入/刷新显示加载态；成功渲染表格 + `更新于 HH:mm:ss` + `sources` 标签；空态/降级态/筛选无命中态文案符合 §8；错误条可恢复 ｜证据: 走查记录（AC-47）
- [x] 元素状态列全；沿用 `public/styles.css` 类与变量；无外链/无构建/无第三方库/无 `localStorage`/无 `console.*`；`node --check` 通过（AC-50） ｜证据: 检查输出
- [ ] 1280×800 与 1920×1080 无横向溢出，表格长进程名/长地址截断不挤压（AC-48 依据） ｜证据: 测量/走查记录

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/port-panel/index.js`（新增；可同目录拆辅助文件，须在卡内列明）
- `public/styles.css`（仅在末尾追加 `/* ---- FLOW-001 · port-panel 页 ---- */` 段；接 TASK-005 之后串行追加，不改基线/既有段/其它页段）

## 实现要点（执行者自由记录）

- 读 `01-design.md` §3.4（响应字段/降级 `reason`）、§4.2、§8、§9；以 `03-art-design.md` 为准。
- 不实现项目端口归属（既有 `/api/projects/ports*` 不动）。
- 视觉/状态/动效/文案以 `03-art-design.md`（reviewed）§3.5 与 DECISION-006 为准（G-03/G-04/G-22/G-33 等）；共享基线 B-1~B-7 已在 TASK-031 落地。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（未手工提交；项目 commit_policy=auto，sha 由主控/自动提交记录） | `plugins-ui/port-panel/index.js`（新增，单文件 504 行 / 17762 字节，无拆分辅助文件） | 页面插件（U4）：页头「刷新」+ 工具条筛选/`更新于 HH:mm:ss`/`sources` 标签 + 7 列只读表 + 6 行骨架 + 空/降级/无命中/错误占位 + 截断条（G-22）；`id:'port-panel'`、`title:'端口占用'`、`navTitle:'端口占用'`、`order:75`、`mount(root)` 返回 `{destroy}`；只调 `GET /api/port-panel/ports`（刷新带 `?refresh=1`） |
| —（同上） | `public/styles.css`（末尾仅追加 56 行：1 空行分隔 + 55 行 `/* ---- FLOW-001 · port-panel 页 ---- */` 段） | `pp-` 私有类/动效（23 个选择器）：`.pp/.pp-body/.pp-head-actions/.pp-bar/.pp-filter/.pp-updated/.pp-sources/.pp-trunc/.pp-skeleton/.pp-table-wrap.pp-placeholder/.pp-proto/.pp-addr/.pp-proc/.pp-svc/.pp-state`、`@keyframes pp-msg-in`、刷新按钮 `:active` 80ms；复用 B-1~B-7 基线，未改基线段/既有段/port-manager 段 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-006-ui-port-panel.md` | 本卡回填（自测证据/变更文件/耗时/发现与建议/状态日志） |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）。UNC 共享盘下 `npm run check:offline` 不可用；按派发词用 `node --check` + `.tmp/session-2026-12-19/task-006/` 沙箱验证（一次性脚本与沙箱实例已清理，仅删本卡子目录）。浏览器实机走查与 `getBoundingClientRect` 断言留 QA（AC-47/48；页面需 TASK-008 加入 `plugins-ui/manifest.json` + `app.js` HUBS 后才可从导航打开，当前 `/ui/port-panel/index.js` 已可直接访问）。

### 1. 语法 / 模块可 import（AC-50）

```
$ node --check plugins-ui/port-panel/index.js
SYNTAX_OK
$ node -e "import('./plugins-ui/port-panel/index.js').then(m=>console.log(m.default.id, m.default.title, m.default.navTitle, m.default.order, typeof m.default.mount))"
port-panel 端口占用 端口占用 75 function
```

（模块顶层不访问 `document`/`window`/`Node`；仅在 `mount()` 内使用。）

### 2. CSS 追加检查（`public/styles.css`，TASK-031 基线 + TASK-005 pm- 段之后）

- `git diff --numstat -- public/styles.css` → `207 0`（TASK-031 基线 93 行 + TASK-005 pm- 段 58 行 + 本卡 56 行 = 1 空行分隔 + 55 行 pp- 段含段内空行）；`git diff -- public/styles.css | grep -cE '^-[^-]'` → `0`（仅新增，无删除/修改既有行；本卡用 `appendFileSync` 追加，未触碰既有内容）。
- 段 marker：`/* ---- FLOW-001 · port-panel 页（S2B 03-art-design.md §3.5） ---- */`（行 3113，全文共 3166 行 + 末尾换行）；基线 B-1~B-7 段 marker 仍在（8 处 `FLOW-001 共享基线`）、pm- 段 marker 仍在（1 处）。
- 配平：追加前 `{`/`}` = `1610/1610`、`/*`/`*/` = `172/172`；追加后 `{`/`}` = `1633/1633`、`/*`/`*/` = `183/183`。
- 禁用项：追加段 `!important` 0、`@import` 0、`url(` 0、`https?://` 0。
- 动效时长：`80ms`（刷新按下 M5）、`.15s`（消息条淡入 M-16 / 按钮既有过渡）、`.12s`（筛选边框过渡）——全部 ≤150ms；无循环 keyframes（仅一次性 `pp-msg-in`）。
- 重复选择器：与既有段（含基线/pm- 段）逐选择器比对无重复（仅 `@keyframes pp-msg-in` 内 `from`/`to` 同名，非选择器）。
- 关键类（23 个选择器）：`.pp` `.pp-body` `.pp-head-actions` `.pp-bar` `.pp-bar .spacer` `.pp-head-actions .btn`(`:active`/`:disabled`) `@keyframes pp-msg-in` `.pp .pl-msg` `.pp-trunc` `.pp-filter`(`:hover`/`:focus`) `.pp-updated` `.pp-sources` `.pp-skeleton` `.pp-table-wrap.pp-placeholder` `.pp-table .pp-proto/.pp-addr/.pp-proc/.pp-svc` `.pp-state`；复用 B-1 `.skeleton*`、B-3 `.pp-table-wrap/.pp-table/.num`、B-6 `.pp .tag`，以及既有 `.tags/.tag/.tag.ok/.empty/.muted/.pl-field-input/.btn/.pl-head/.pl-sub/.pl-msg.tone-warn/.spacer`。
- JS 使用的 33 个类名与 `public/styles.css` 对照：`missing in styles.css: []`；pp- 段内类全部被使用 `unused: []`；无新增色值（只用既有变量 + 基线同款 `color-mix`）。

### 3. 沙箱服务端联动 smoke（独立实例 + 随机端口；`WORKBENCH_CONFIG/DATA/TMP/SKILLS/HOME/DSH_HOME/TMPDIR/XDG_CACHE_HOME` 全指向 `.tmp/session-2026-12-19/task-006/sandbox`，`WORKBENCH_NO_AUTO_COMMIT=1`）

```
PASS  sandbox server up (/api/health)  -- http://127.0.0.1:61925
PASS  GET /ui/port-panel/index.js → 200 + text/javascript  -- status=200 type=text/javascript; charset=utf-8
PASS  页面脚本与本地文件一致（字节）  -- bytes=17762
INFO  manifest 收录 port-panel（TASK-008 负责）: false
PASS  GET /styles.css → 200 且含 port-panel 段 marker + 关键类
PASS  GET /api/port-panel/ports → 200 + 契约字段齐全  -- available=false reason=NO_PROC count=0 at=1797680082805
PASS  当前环境降级：可用作降级态测试（available:false + reason + count:0 + ports:[] + sources:[]）  -- reason=NO_PROC
PASS  GET /api/port-panel/ports?refresh=1 → 200 且 at 更大（跳过缓存）  -- at1=1797680082805 at2=1797680082817
PASS  未知 /api/port-panel/* 子路径 → 404 NOT_FOUND（不影响页面只调 /ports）
SUMMARY total=8 pass=8 fail=0
```

（本机为 Windows：`/api/port-panel/ports` 实测 200 `{ok:true, available:false, reason:'NO_PROC', count:0, ports:[], sources:[], truncated:false, at}`，与 TASK-003 回报一致，正好用于降级态验证；真实 `config.json`/`data/` 未触碰；`stop(child)` SIGTERM。）

### 4. 页面逻辑行为烟测（Fake DOM + mock fetch，覆盖 §3.5 / §4.2 / §7.3 逻辑面）

```
SUMMARY total=70 pass=70 fail=0
```

- **挂载 / 静态壳**：host（`#port-panel-root`）加 `.pp` 类；首块 `.pl-head`（h2「端口占用」+`p.pl-sub`「本机（容器内与宿主机）正在监听的端口」+`.pp-head-actions` > `button.btn`「刷新」）→`.pp-bar`（`input.pl-field-input.pp-filter`，placeholder=aria-label=「按端口、进程、地址过滤」+`.spacer`）→`.pp-body`；挂载即 `.skeleton.pp-skeleton[aria-busy=true][aria-hidden=true]` 6 行 × 7 条（8/26/8/10/18/8/12%）。
- **首屏请求**：`GET /api/port-panel/ports`（`cache:'no-store'`、不带 `refresh`、带 AbortSignal）；加载中「刷新」`disabled` +「刷新中…」+`aria-busy`，连点被拦不发第二次。
- **成功渲染**：表头 7 列「协议/地址/端口/状态/进程/PID/服务」（端口/PID `.num`）；4 行 × 7 列；`LISTEN`→`.tag.ok`「LISTEN」，`ESTABLISHED`→灰 `.tag`；`state` 空→`—`(muted，无胶囊)；`pid:null`/`process:''`/`service:null`→`—`(muted)；`更新于 HH:mm:ss`（`.pp-updated.muted`，`title` 完整本地日期时间）；`sources` 2×`.tag`（`/proc`、`/host/proc`）；工具条顺序 filter→spacer→updated→sources（同节点，不重绘）。
- **筛选**：`input` 后 100ms 内不重绘（防抖）；`NGINX`（大小写不敏感、进程）/`443`（端口）/`127.0.0.1`（地址）各命中 1 行；只重绘 tbody（表/工具条/input 仍为同一节点）；无命中 → `.empty`「没有匹配的端口」；清空恢复 4 行；连续输入只应用最后一次；service/protocol 不参与匹配（对齐 §3.5「仅 端口/进程/地址」）。
- **刷新**：点「刷新」→ `GET /api/port-panel/ports?refresh=1`；刷新中表格区 6 行骨架、筛选框保持可用（`disabled=false`）、沿用上次 updated/sources；刷新中重复点击被拦；成功后表格/「更新于」/sources 更新。
- **失败与恢复**：网络异常 → `.pl-msg.tone-warn`「读取失败：Failed to fetch」（`role=status`、`aria-live=polite`，位于 `.pl-head` 之后）；保留上次表格与 updated；下一次刷新开始即清除 warn（C-2）；`PLUGIN_UNAVAILABLE` → 固定文案「插件未启用或装载失败，去 系统 → 插件 查看」；HTTP 200 + `ok:false` 也按错误处理；首次加载失败 → `.pp-table-wrap.pp-placeholder`「—」（不显示空态文案）。
- **三态与截断**：降级 `available:false, reason:'NO_PROC'` → `.empty`「当前环境读不到 /proc（NO_PROC），端口占用不可用」，无 updated/sources/截断条/错误条，刷新可用，筛选输入不改变降级视图；空态 `count:0` → `.empty`「当前没有解析到端口占用」，不渲染「更新于」；截断 `truncated:true` → `.pp-trunc`「超过上限，只显示前 2000 条」+ `title` 含 `maxRows`/`maxPids`（G-22），位于 `.pl-head` 与 `.pp-bar` 之间，下一次非截断响应即移除。
- **缺字段容错**：协议小写归一；缺 protocol/pid/process/service → `—`；`LISTEN_*` 前缀 → `.tag.ok`「LISTEN」（`title` 原值）；`sources:[]` 不渲染 sources 容器。
- **destroy**：清空 root 并移除 `.pp`；在途请求 AbortController 已 `aborted`；事件监听解绑（旧按钮点击不发请求）；待执行防抖定时器清除；延迟响应/回调被忽略且不报错。

（Fake DOM 不验证 CSS 像素/布局与真实浏览器动画；浏览器实机走查与 AC-48 `getBoundingClientRect` 留 QA。）

### 5. 禁用项 grep（AC-50 / C7）

```
$ grep -nE "localStorage|sessionStorage|document\.cookie|console\.|setInterval\(|onclick=|oninput=|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function|workbenchToast|flashNotice|window\.confirm|window\.alert|#page-title|#page-hint|https?://|\.src=|import\(" plugins-ui/port-panel/index.js
→ 无命中（exit=1）
```

- `/api/` 字面量仅 2 处，均为 `/api/port-panel/ports`（含 `?refresh=1` 分支）；无外链/无第三方 import/无构建。
- `addEventListener(` 1 处（封装 `on()`，监听登记进 disposers，destroy 统一解绑）；`setTimeout(` 1 处（筛选防抖 100ms，destroy `clearTimeout`）；`fetch(` 1 处（带 AbortController signal + `cache:'no-store'`）；无 `setInterval`。
- 不写 `#page-title`/`#page-hint`；root（host `#port-panel-root`）自身加 `.pp`（不额外包层）→ `.pl-head` 仍是 host 直接子节点，命中 `styles.css:2887-2889` hub 隐藏标题块规则（与 TASK-005 同法）。
- 所有交互走原生 button/input + `addEventListener`；用户数据只用 `textContent`（`el()`/`text` 属性），无 `innerHTML`。

### 6. 静态走查 03-art-design §3.5 / §7.3 / §7.4（U4 要点）

- 布局、元素状态、文案逐项对齐 §3.5；文案均为 §8/§3.5 原文：`端口占用` / `本机（容器内与宿主机）正在监听的端口` / `刷新` / `刷新中…` / `按端口、进程、地址过滤` / `更新于 HH:mm:ss` / `当前没有解析到端口占用` / `没有匹配的端口` / `当前环境读不到 /proc（{reason}），端口占用不可用` / `超过上限，只显示前 {count} 条` / 表头 7 列。
- 动效（§4）：刷新按下 `translateY(1px)` 80ms（M5，`.pp-head-actions .btn:active`）；消息条淡入 150ms（M-16，`@keyframes pp-msg-in`）；筛选防抖为逻辑计时（100ms 单次 `setTimeout`，非动效）；无 spinner/无持续动画（G-04）；reduced-motion 由全局规则归零。无自动刷新 / 无 `setInterval`（§3.5「无自动刷新」）。
- AC-48 静态依据：表格在 `.pp-table-wrap`（B-3：`overflow:auto; max-width:100%; max-height:70vh`）内，`.pp-table{min-width:760px}` ⇒ 1280 视口内容宽 980 下不滚；地址列 `white-space:nowrap`、超长 IPv6 由表容器滚动承载；胶囊 `.pp .tag{nowrap;flex-shrink:0}`（B-6）；`.pp/.pp-body/.pp-bar` `min-width:0` + `flex-wrap`；`.pp-filter{flex:0 1 240px;max-width:100%;min-width:0}` 不叠加溢出；忙态仅 `opacity`+文案（高度不变，`.btn{white-space:nowrap}`）。浏览器 `scrollWidth<=clientWidth` 与 `getBoundingClientRect` 断言留 QA。
- 可访问性：`<table aria-label="端口占用">`；骨架容器 `aria-busy="true" aria-hidden="true"`；消息条 `role="status" aria-live="polite"`；筛选 input `aria-label` 同 placeholder；刷新忙态 `aria-busy="true"`；原生 button/input（无 div 点击）。

### 7. git 自检

- 本卡产出：`plugins-ui/port-panel/index.js`（新增，单文件）、`public/styles.css`（仅末尾追加；相对 HEAD 累计 `207 0`，其中本卡 56 新增行）、本任务卡；未夹带 `data/`、`config.json`、`.env`、`server.mjs`、`plugins/*`、`lib/*`、`plugins-ui/manifest.json`、`public/app.js`、`scripts/check.mjs`、`README.md`、其它任务卡/决策/设计文档等改动（工作区其余 M/?? 为其它并行卡既有改动）。
- `.tmp/session-2026-12-19/task-006/`（本次一次性脚本 + 沙箱）已清理，仅删本卡子目录；`.tmp/` 已在 `.gitignore`。
- 未引入依赖/构建/新端口；`package.json` 未改。
- 验收标准 4 条对应证据：① `/ui/port-panel/index.js` 200 已验证（§3）；`#/system/port-panel` 导航联调待 TASK-008 收录 manifest/HUBS（未收录属预期）；②§4 + §6（逻辑面全操作反馈，已勾选；浏览器截图走查留 QA）；③§1/§2/§5/§6（无禁用项、无外链、沿用既有类与变量，已勾选）；④§6（静态规则面；浏览器 1280×800/1920×1080 实测留 QA，未勾选）。验收条勾选留主控/QA 复核。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/1d ；实际：约 1.3 小时（单次会话：读设计/美术规范/存量代码 ~30min、实现 JS+CSS ~20min、Fake DOM 70 项 + 沙箱 smoke 8 项 + CSS/类名/禁用项静态检查 ~25min、回填 ~15min）

## 发现与建议（卡外问题登记处，不顺手修）

- **美术文档命名小不一致（`.pp-trunc` vs `.pp-note`）**：`03-art-design.md §3.5` 布局图与要点用 `.pp-trunc`（§7.3 也按 `.pp-trunc` 断言），但括注写「`.pp-note` 值同 `.ln-note`」；本卡按 `.pp-trunc` 落地（属性值取自 `.ln-note`：`--brand` 6% 底 + 左 3px `--brand` 55% 边），未建 `.pp-note` 类。若 QA 按 `.pp-note` 断言需统一口径。
- **空数据时「更新于」隐藏但 sources 仍渲染（按 §3.5 字面口径）**：§3.5「更新于」条写「数据为空/降级时不渲染」，sources 条只写「无 sources（降级）时不渲染」；本卡据此实现——`available:true, count:0, sources:['/proc']` 时渲染 sources 标签但不渲染「更新于」（真实后端 EMPTY 时 `sources` 通常是 `[/proc]`）。若主控希望空数据时两者都不渲染，改 `syncBar` 一处条件即可。
- **首次加载失败的「`—` 空容器」实现为 `.pp-table-wrap.pp-placeholder`**：§3.5 错误态写「表格区保留上一次数据或 `—` 空容器（不显示空态文案）」；本卡用容器 + `—`（`muted`）实现，未复用 `.empty`（避免与三种 `.empty` 文案混淆）；文案 `—` 符合 C-9 缺失值约定。
- **刷新中沿用上次 updated/sources**：§3.5 只规定「刷新中表格区骨架」，未规定工具条元信息；本卡在刷新期间保留上次「更新于/sources」（成功即替换、失败也保留），避免工具条闪空；首屏无历史数据时不渲染。
- **`LISTEN` 前缀但非精确 `LISTEN` 的 state**：按 §3.5 显示 `.tag.ok` 文案 `LISTEN`，`title` 保留原值防丢信息（正常数据只有精确 `LISTEN`）。
- **Windows 本机降级（预期）**：本机沙箱 `/api/port-panel/ports` 返回 `available:false, reason:'NO_PROC'` → 页面走降级态；`available:true` 表格路径用 Fake DOM + 真实字段契约 fixture 覆盖，Linux 实机联调留 QA（AC-12/AC-47/AC-48）。
- **manifest/导航未收录（预期）**：`/ui/port-panel/index.js` 已 200，但 `plugins-ui/manifest.json` 与 `app.js` HUBS 未加 `port-panel`（归 TASK-008），当前无法从 `#/system/port-panel` 打开，浏览器实机走查须等 TASK-008 联调。
- **`npm run check:offline` 未作为本卡门禁**：按派发词，UNC 共享盘下不可用；本卡未改 `scripts/check.mjs`，TASK-030 若要加页面脚本断言可参考本卡 §1/§5 的 `node --check` + 禁用项 grep 口径。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-003） |
| 2026-12-19 | doing（实现完成，待主控/QA 验收） | prog-t06：新增 `plugins-ui/port-panel/index.js`（504 行）+ 末尾追加 `public/styles.css` pp- 段（56 新增行）；`node --check`/import、CSS 配平与禁用项、沙箱 smoke 8/8、Fake DOM 行为烟测 70/70、类名对照 missing=[] 全通过；验收条勾选 ②③，①（TASK-008 联调）④（浏览器测量）留 QA；发现与建议见上（`.pp-trunc/.pp-note` 命名、空数据 sources 口径、错误占位类、刷新中元信息） |
