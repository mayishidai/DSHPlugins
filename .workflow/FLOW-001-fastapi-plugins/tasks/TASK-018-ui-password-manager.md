---
id: TASK-018
flow: FLOW-001-fastapi-plugins
name: 页面插件 plugins-ui/password-manager
depends: [TASK-016, TASK-031]
parallel_group: G10
phase: P2
status: done
owner: prog-t18
created: 2026-12-19
updated: 2026-12-19
---

# TASK-018：页面插件 `plugins-ui/password-manager`

## 目标（做什么、做到什么程度）

按设计 §4.2/§8/§9 与 S2B `03-art-design.md` 实现 `plugins-ui/password-manager/index.js`：`id:'password-manager'`、`title:'密码库'`、`order:77`；未设置主密码引导设置（≥8 位 + 二次确认）、未解锁输入主密码解锁、已解锁分组栏 + 条目表、新增/编辑/删除分组与条目、reveal/隐藏明文、复制按钮、锁定、会话剩余 mm:ss 倒计时、401/428 自动切回解锁、所有错误文案与加载/禁用/空态。

## 验收标准（逐条自测并留证据）

- [ ] 页面可经 `/ui/password-manager/index.js` 加载，manifest/导航接入后从 `#/system/password-manager` 打开（与 TASK-019 联调） ｜证据: 沙箱实例 `GET /ui/password-manager/index.js` → 200（bytes=55413，含 `id: 'password-manager'` / `order: 77`，§3）；manifest/导航未收录属 TASK-019 范围（本卡禁改 `plugins-ui/manifest.json` / `public/app.js`），从 `#/system/password-manager` 打开留 TASK-019/QA
- [x] §4.2 密码库交互全走查：设置/解锁（loading 文案/`BAD_PASSWORD` 抖动+错误行）/浏览/显示隐藏/复制（clipboard 成功/失败反馈）/删除确认 `workbenchConfirm`/锁定/会话倒计时/401/428 切回解锁；文案与 §8 一致 ｜证据: Fake DOM + mock fetch 132/132 断言（§4：覆盖 readyz 三种形态、setup 实时校验/设置中…、unlock BAD_PASSWORD 错误行+抖动+200ms 移除、成功进已解锁（token 仅内存）、分组/条目渲染、reveal/隐藏清空、复制成功/失败且不切换显示态（G-09）、删除确认与取消、新增分组/条目与编辑条目（value 留空不提交 / metrica 空→null）、锁定确认文案（G-11）与 `已锁定`、401/428/到期切回解锁、destroy、错误映射 NOT_CONFIGURED/ALREADY_CONFIGURED/SETUP_LOCKED/503/CRYPTO_AUTH_FAILED）；浏览器实机走查留 QA（AC-47）
- [x] 明文只在页面内存显示，不写 `localStorage`/`sessionStorage`/DOM 属性持久化；无外链/无构建/无第三方库/无 `console.*`；`node --check` 通过（AC-50） ｜证据: §1/§2/§5（禁用项 grep 仅顶部注释文字命中 `localStorage/sessionStorage`，无代码命中；`setInterval(` 0 命中、`console.*` 0、`innerHTML` 0、`onclick=` 0、`https?://` 0、`window.confirm`/`alert` 0；token/明文仅模块闭包变量 `state.token` / `state.revealed`；新增 CSS 仅 `pw-` 段且无 `!important/@import/url(`）
- [ ] 1280×800 与 1920×1080 无横向溢出，长分组名/长值/长描述截断不挤压（AC-48 依据） ｜证据: 静态依据见 §2（B-3 `.pw-table-wrap` 容器滚动 + `.pw-table{min-width:600px}` + `.pw-cols{grid-template-columns:minmax(180px,220px) minmax(0,1fr)}` + `.pw-main/.pw-main-body{min-width:0}` + `.pw-item-name/.pw-gname/.pw-metrica-text` 四件套+`title` + `.pw-val` 单行横滚 + B-6 `.pw .tag` nowrap + `.pw-card{max-width:420px;max-height:90vh;overflow-y:auto}`）；浏览器 `getBoundingClientRect`/`scrollWidth` 实测留 QA

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/password-manager/index.js`（新增；可同目录拆辅助文件，须在卡内列明）
- `public/styles.css`（仅在末尾追加 `/* ---- FLOW-001 · password-manager 页 ---- */` 段；不改基线/既有段/其它页段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.7（API/错误码/鉴权头）、§4.2、§8、§9；以 `03-art-design.md` 为准；与 TASK-017 并行（本卡只动 `plugins-ui/password-manager/`）。
- 鉴权 token 仅存页面内存；`401`/`428` 清空视图回到解锁；`reveal` 显式请求；禁用态/加载态齐全。
- 视觉/状态/动效/文案以 `03-art-design.md`（reviewed）§3.7~§3.8 与 DECISION-006 为准（G-03/G-09/G-10/G-11 锁定确认文案/G-24/G-25/G-27/G-28/G-33 等）；共享基线 B-1~B-7 已在 TASK-031 落地。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（未手工提交；项目 commit_policy=auto，sha 由主控/自动提交记录） | `plugins-ui/password-manager/index.js`（新增，单文件 1670 行 / 55413 字节，无拆分辅助文件） | 页面插件（U6/U7）：`id:'password-manager'`、`title:'密码库'`、`navTitle:'密码'`、`order:77`、`mount(root, ctx)` 返回 `{destroy}`；状态机 `loading/unavailable/setup/unlock/unlocked`；readyz 分类、setup/unlock（loading/禁用/实时校验/BAD_PASSWORD 红描边+抖动）、双栏（分组/条目表/倒计时 mm:ss/锁定）、新增分组/新增条目/编辑条目弹窗、reveal/隐藏/复制/删除、401/428/到期统一切回解锁、`destroy` 清理（定时器/事件/AbortController/body 弹窗/DOM） |
| —（同上） | `public/styles.css`（仅在文件最末尾追加 175 行：1 空行 + 1 段 `/* ---- FLOW-001 · password-manager 页 ---- */` 173 行） | 仅追加 `pw-` 私有类/动效（全部 `pw-` 类选择器 + 4 个 keyframes `pw-msg-in`/`pw-card-in`/`pw-val-in`/`pw-dialog-in` + 1 个 `@media (max-width:900px)`，详见段内）：`.pw/.pw-body/.pw-head-actions/.pw .pl-msg/.pw-session/.pw-center/.pw-card/.pw-card-enter/.pw-card-title/.pw-card-desc/.pw-card-actions/.pw-form/.pw-field/.pw-input(:hover/:focus/:disabled/.pw-invalid)/.pw-error/.pw-submit/.pw-cols/.pw-side/.pw-side-head/.pw-groups/.pw-group(:hover/:active/.on/:disabled)/.pw-gname/.pw-group-select-wrap/.pw-group-select/.pw-main/.pw-main-head/.pw-current/.pw-main-body/.pw-main-skeleton/.pw-name-cell/.pw-item-name/.pw-val(.pw-val-shown/.pw-val-failed)/.pw-metrica/.pw-metrica-text/.pw-time/.pw-ops/.dialog.pw-dialog[open]/.pw-dialog-form/.pw-dialog .pl-dialog-error/.pw-dialog .pl-field-input/.pw-value-input`；复用 B-1/B-2/B-3/B-6/B-7 基线段，未改基线段/既有段/其它页段 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-018-ui-password-manager.md` | 本卡回填（自测证据/变更文件/耗时/发现与建议/状态日志） |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）。UNC 共享盘下 `npm run check:offline` 不可用；按派发词用 `node --check` + `.tmp/session-2026-12-19/task-018/` 沙箱/Fake DOM 验证（一次性脚本、沙箱实例均已清理，仅删本卡子目录）。未读取/打印 `.env` 真实主密码/令牌、未连接真实 `data/password-manager/vault.db`（测试全用假值与隔离沙箱）。浏览器实机走查与 `getBoundingClientRect` 断言留 QA（AC-47/48；`plugins-ui/manifest.json` 与 `app.js` 收录归 TASK-019，当前 `/ui/password-manager/index.js` 已可直接访问）。

### 1. 语法 / 模块可 import（AC-50）

```
$ node --check plugins-ui/password-manager/index.js
CHECK_OK
$ node -e "import('./plugins-ui/password-manager/index.js').then(m=>console.log(m.default.id, m.default.title, m.default.navTitle, m.default.order, typeof m.default.mount))"
password-manager 密码库 密码 77 function
$ node -e "import('./plugins-ui/password-manager/index.js').then(m=>console.log('import ok:', m.default.id, typeof m.default.mount, 'hasDocument=', typeof document))"
import ok: password-manager function hasDocument= undefined
```

（模块顶层不访问 `document`/`window`/`navigator`；仅 `el()`/`mountPasswordManager()` 内使用；导出默认 `{ id:'password-manager', title:'密码库', navTitle:'密码', order:77, mount }`，另具名导出 `mountPasswordManager`。）

### 2. CSS 追加检查（`public/styles.css` 末尾，接共享基线 + port-manager/port-panel/music-playlist 段之后）

- 仅追加：`git diff --numstat -- public/styles.css` → `457 0`（相对 HEAD 累计 = 既有 282 + 本卡 175）；`git diff -- public/styles.css | grep -E '^-[^-]'` → 无输出（0 删除/0 修改既有行）；本卡段为文件 3242 空行 + 3244 起 `/* ---- FLOW-001 · password-manager 页（S2B 03-art-design.md §3.7~§3.8） ---- */` 至 EOF（全文 3416 行，段 173 行含段首分隔注释）；共享基线/既有段/其它页段未动。
- 配平：段内 `{`/`}` = 87/87、`/*`/`*/` = 15/15；全文 1758/1758、212/212。
- 禁用项（本卡段）：`!important` 0、`@import` 0、`url(` 0、`https?://` 0。
- 动效时长（本卡段全部字面量）：`80ms`（按钮 `:active` 位移）、`.15s`（消息条/卡片/弹窗淡入、按钮既有过渡）、`.12s`（分组高亮/输入框描边）、`.1s`（值显隐淡入）→ 全部 ≤150ms、一次性、无循环动画/spinner（G-04）；`@keyframes pw-shake` 未重复定义（基线 B-7 已有，仅在注释引用）；`prefers-reduced-motion` 由既有全局规则归零。
- 选择器：本卡段全部为 `pw-` 前缀私有类/既有 `pl-*` 后代限定 + 4 个 `@keyframes`（`pw-msg-in`/`pw-card-in`/`pw-val-in`/`pw-dialog-in`）+ 1 个 `@media (max-width:900px)`；与追加前选择器比对无新增重复（唯一共享基线已定义的 `.pw-input.pw-shake`/`.pw-dialog`/`.pw-dialog-body`/`.pw-table*` 等未在本段重定义）；JS 用到的 69 个类名（去模板 `tone-${tone}` 后）在 `styles.css` 全部可命中（`missing in css: []`，脚本比对输出 70 含 `tone-` 假阳性）。
- 复用既有变量/色值：`--panel/--panel-2/--line/--brand/--brand-weak/--text/--muted` + 设计指定的 `#e5484d` 错误红；无外链/无新色值。

### 3. 沙箱 HTTP 检查（随机端口 + 隔离 config/data，未碰真实配置与真实 vault）

`WORKBENCH_CONFIG/DATA/TMP/SKILLS` 指向 `.tmp/session-2026-12-19/task-018/sandbox`，`HOME=.home / TMPDIR=.tmp / XDG_CACHE_HOME=.cache`，随机空闲端口启动 `server.mjs`；脚本结束 `SIGTERM` 停止子进程（`/api/health` 200 且插件列表含 `password-manager`）。

```
GET /ui/password-manager/index.js -> 200 bytes= 55413 hasId= true hasOrder= true
GET /api/password-manager/readyz -> 503 ok= false configured= false ready= false runtime.sqlite= true reason= NOT_CONFIGURED
/api/health -> 200 password-manager 出现在插件列表= true
HTTP CHECK PASSED
```

（沙箱 `readyz` 用空库返回 503/configured:false/runtime.sqlite:true/reason:NOT_CONFIGURED，证明未读到真实库。）

### 4. 页面逻辑行为烟测（Fake DOM + mock fetch，132/132 断言全通过）

```
$ node .tmp/session-2026-12-19/task-018/fake-dom-test.mjs
... ALL PASSED: 132 assertions
```

- **首屏 readyz 三形态**：① 503 `runtime.sqlite:false`/`NODE_SQLITE_UNAVAILABLE` → 不可用卡片 `.pw-card` 文案「当前 Node 运行时缺少 node:sqlite，密码库不可用」+ 无输入框 + `刷新` 按钮（G-27），非 unlocked 无会话胶囊；点刷新重拉 readyz 切设置态。② 503 `configured:false/runtime.sqlite:true/reason:NOT_CONFIGURED` → 设置卡片「首次使用：设置主密码」+ 说明文案 + 2 个 `type=password` + `autocomplete="new-password"`。③ 200 `configured:true, unlocked:true` → **仍先显示解锁卡片**「输入主密码解锁」+ `type=password` + `autocomplete="current-password"`（G-24）。
- **readyz 网络失败**：解锁壳（标题「密码库」、无输入框、`刷新`）+ 顶部 `.pl-msg.tone-warn`「读取失败：network boom」；刷新后进入解锁卡片并清旧 warn。
- **设置态**：初始按钮禁用；实时校验 1–7 位 → `.pw-error`「主密码至少 8 位」、两次不一致 →「两次输入不一致」、通过清空；按钮禁用同步；提交 loading 文案「设置中…」+ `disabled` + `aria-busy="true"`；POST `/auth/setup` 提交 `{masterPassword}`；成功进入已解锁（无额外成功条，G-25）、页头出现 `.tag.pw-session`「会话剩余 mm:ss」（12h TTL 显示 3 位分钟 `720:00`）与 `到期时间：` title、`锁定` 按钮；无分组空态「先建一个分组」+ `新增条目` 禁用。
- **解锁态错误/成功**：空密码按钮禁用；`BAD_PASSWORD` → 输入框 `.pw-invalid` 红描边 + `.pw-shake` 曾出现（约 200ms 后移除 class、红描边保留）+ `.pw-error`「主密码不对」+ 不弹消息条；成功后清空输入并进入已解锁、token 仅存模块内存（后续请求 `Authorization: Bearer <fake token>` 已断言，无任何 localStorage/sessionStorage 访问）。
- **U7 双栏渲染**：左栏 2 分组按钮（首项 `.on` + `aria-current="true"`、名称+itemCount 徽标、四件套+title）；窄屏下拉 2 options 同步选中；右栏头 `.pw-current` 当前分组名；条目表 2 行：`.pw-item-name`、值默认 `••••••••`、`.pw-metrica-text`（空值 `—`）带 title、`.pw-time` 本地 `YYYY-MM-DD HH:mm` 带完整 title、操作 4 个 `.btn.sm`（显示/复制/编辑/删除）。
- **显示/隐藏**：显示 → `GET /items/i1?reveal=true` 带 Bearer → `.pw-val.pw-val-shown` 显示明文、按钮「隐藏」`aria-pressed="true"`；隐藏 → 本地丢弃明文、不发请求、回 `••••••••`「显示」。
- **复制（G-09）**：`GET /items/i1/value` → `navigator.clipboard.writeText` 写入明文 → `.pl-msg.tone-ok`「已复制」；**不切换显示态**；写剪贴板抛错 → `.pl-msg.tone-warn`「复制失败：{message}」，显示态仍不变。
- **分组切换/弹窗/删除**：切分组高亮迁移、右栏头更新、空分组 `.empty`「这个分组还没有条目」；新增条目弹窗 `dialog.dialog.pw-dialog[open]` 标题「新增条目」3 字段、空表单保存禁用、POST `/groups/g2/items` payload `{name,value,metrica}`（空 metrica→null）、成功关闭并移除弹窗；编辑弹窗预填 name/metrica、value 为空且 `placeholder="留空表示不修改"`，PUT `/items/i1` 不含 `value` 且 `metrica:null`；新增分组弹窗 2 字段、POST `/groups` `{name,description}`（空描述→null）；删除确认（`title:'删除条目'`、`message:'删除条目 账号A？删了就找不回来了。'`、`okText:'删除'`）取消不发 DELETE、确认后 DELETE `/items/i1`。
- **锁定（G-11）**：`workbenchConfirm({title:'锁定密码库',message:'锁定后需要重新输入主密码才能查看条目。',okText:'锁定'})` → POST `/auth/lock` 带 Bearer → 条目区消失、切回解锁卡片、`.pl-msg.tone-ok`「已锁定」、页头操作清空。
- **401/428/到期**：reveal 返回 401 `UNAUTHORIZED` 或 428 `VAULT_LOCKED` → 统一切回解锁卡片 + `.pl-msg.tone-warn`「会话已锁定，请重新解锁」+ 清空条目区；`expiresAt` 已过期进入 unlocked 立即切回解锁并同文案。
- **其它错误映射**：`NOT_CONFIGURED`（unlock）→ 切设置态；`ALREADY_CONFIGURED`（setup）→ 切解锁态；`SETUP_LOCKED` → 错误行原样展示服务端 `error.message`；`503 RUNTIME_UNAVAILABLE`（groups）→ 切不可用视图并清空已解锁区/页头操作；`500 CRYPTO_AUTH_FAILED`（reveal）→ 值区显示 `—`（`.pw-val-failed`）+ warn 条「条目值解密失败（数据被改动或不属于该条目）」、条目名称等其余字段照常显示。
- **destroy**：清空 root 并移除 `.pw`；打开中的弹窗从 `document.body` 移除；定时器/监听/AbortController 清理（代码路径已覆盖，重复 destroy 幂等）。

### 5. 禁用项 grep（AC-50 / C7）

```
$ grep -nE "localStorage|sessionStorage|console\.|setInterval\s*\(|innerHTML|onclick=|https?://|document\.cookie|window\.confirm|window\.alert|\balert\(" plugins-ui/password-manager/index.js
11: * 安全：session token 与已显示明文只放本模块内存（不落 localStorage/sessionStorage/DOM 属性/URL）；
（无其它命中；setInterval 仅注释出现在第 12/323 行，代码仅用单次 setTimeout 递归倒计时）
```

（代码仅 `window.workbenchConfirm`（确认弹窗，C-4），无 `window.confirm/alert`；无 `innerHTML`、无 `console.*`、无内联事件属性、无外链、无第三方依赖/构建链；明文只在 `state.revealed`（内存 Map）与 `.pw-val` 的 textContent，不写 dataset/title/URL/存储。）

### 6. 改动范围自检

- `git status --short` 与开工前一致，仅新增 `?? plugins-ui/password-manager/`（本卡 1 文件）与 `M public/styles.css`（追加，0 删除；其余 `M`/`??` 为既有卡产物，未触碰）；未改 `.env`/`data/`/`README.md`/`plugins/`/`lib/`/`server.mjs`/`public/app.js`/`plugins-ui/manifest.json`。
- 一次性测试脚本与沙箱已从 `.tmp/session-2026-12-19/task-018/` 清理（仅删本卡子目录）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 2.5 小时（一次性子代理单会话：读 AGENTS/CONFIG/prog/lessons/任务卡/DECISION-006/美术 §1.4/§2/§3.7~§3.8/§4/§6~§9/设计 §3.7 与后端 `plugins/password-manager/index.mjs`+`server.mjs` 路由/参考页面 ~40min；实现 JS 1670 行 + CSS 段 173 行 ~50min；Fake DOM 测试脚本 132 断言 + 调试 ~40min；沙箱 HTTP 检查 + 禁用项/类名/CSS 静态检查 ~20min；回填与清理 ~20min）

## 发现与建议（卡外问题登记处，不顺手修）

- **【发现】后端 readyz 的 503 语义与美术 §3.7 字面口径冲突**：`plugins/password-manager/index.mjs` 的 `readyz()` 在「可用但未初始化」时也返回 HTTP 503 `{ok:false,error:{code:'NOT_READY'}, ready:false, configured:false, runtime:{sqlite:true}, reason:'NOT_CONFIGURED'}`（沙箱实测，见自测证据 §3）；美术 §3.7 写「503 `NOT_READY` / `reason==='NODE_SQLITE_UNAVAILABLE'` / `runtime.sqlite===false` → `unavailable`」，照字面会把「未设置主密码」误判为不可用。本页已按字段优先分类：`runtime.sqlite===false` 或 `reason ∈ NODE_SQLITE_UNAVAILABLE|DB_OPEN_FAILED` → `unavailable`；`configured===false` → `setup`；`configured===true` → `unlock`；非 JSON/网络错误 → 解锁兜底壳 + 刷新。建议把该分类口径补回美术/设计文档或 QA 断言，避免后续误改。
- **【发现】美术 §3.7 页头 `p.pl-sub` 未给文案**：布局示意含 `div(h2「密码库」+ p.pl-sub)`，但 §8 文案表无副标题文案，且兜底错误态明确「无副文案」；按 G-25「不新造文案」未渲染 `.pl-sub`（hub 内标题块本就被既有规则隐藏，视觉无差）。如需副标题请策划补 §8 文案后一行补上。
- **【发现】§3.8 新增条目字段与派发词摘要差异**：派发词写「字段名称/分组/值/备注 metrica」，美术 §3.8 弹窗字段为「名称、值、备注（metrica）」且接口为 `POST /groups/:id/items`（当前分组隐式归属）。按美术 §3.8 落地，未新增分组下拉（避免新增未定义 UI）；如确需弹窗内改分组（PUT 支持 `groupId`），需策划/美术补入口与文案。
- **【发现】新增分组 success 后是否自动选中新分组未定义**：当前实现创建成功后 `loadGroups()` 保留原选中（若原无分组则自动选首个/新分组）；如需创建后自动跳到新分组请在卡/设计补口径。
- **【发现】会话倒计时 `mm:ss` 的 mm 位宽**：默认 TTL 43200s=720 分钟，`mm` 会显示 3 位（`720:00`）；若要求固定 2 位或 `hh:mm:ss` 请美术/策划定稿（当前按 §3.8 `mm:ss` 语义未截断）。
- **【提示】`SETUP` 成功 loading 文案按美术批准稿采用「设置中…」**（§3.7 主按钮与 U6 总览表均为「设置中…」；`unlock` 为「解锁中…」）。
- **【提示】浏览器实机走查与 1280/1920 `getBoundingClientRect`/`scrollWidth` 断言未做**（派发词留 QA）；`#/system/password-manager` 入口依赖 TASK-019 收录 `manifest.json` 与 `HUBS`。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-016；与 TASK-017 并行） |
| 2026-12-19 | backlog → doing → done | prog-t18：实现 `plugins-ui/password-manager/index.js`（1670 行）+ `public/styles.css` 末尾追加 175 行 `pw-` 段；Fake DOM 132/132、沙箱 HTTP 检查通过、禁用项/类名/CSS 静态检查通过；浏览器走查/AC-48 实测留 QA（见自测证据与发现） |
