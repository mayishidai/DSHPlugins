---
id: TASK-005
flow: FLOW-001-fastapi-plugins
name: 页面插件 plugins-ui/port-manager
depends: [TASK-002, TASK-031]
parallel_group: G3
phase: P0
status: done
owner: prog-t05
created: 2026-12-19
updated: 2026-12-19
---

# TASK-005：页面插件 `plugins-ui/port-manager`

## 目标（做什么、做到什么程度）

按设计 §4、§8、§9（UI 需求点表对应界面）与 S2B `03-art-design.md` 实现 `plugins-ui/port-manager/index.js`：`id:'port-manager'`、`title:'端口转发'`、`navTitle:'端口'`、`order:74`，`mount(root, ctx)` 返回 `{destroy}`；提供类型切页/统计、规则列表、新建/编辑弹窗、删除确认（`window.workbenchConfirm`）、健康检查（单条/全部）、加载/空/错误/截断/禁用态与消息条反馈。

## 验收标准（逐条自测并留证据）

- [ ] 页面可经 `/ui/port-manager/index.js` 访问、`manifest` 注册后可从 `#/system/port-manager` 打开（与 TASK-008 联调）；页面只调用 `/api/port-manager/*` 接口，不写死数据 ｜证据: 浏览器/命令输出
- [ ] §4.2 操作→反馈全部可感知：进入加载/空态/错误条；新建保存中 disabled；成功关闭弹窗+`.pl-msg tone-ok`+列表刷新；冲突 400 列出 `conflicts[].message`；重名 409 文案；删除确认；健康检查 spinning→状态胶囊/`ms`/全量汇总+截断提示 ｜证据: 走查记录（AC-47）
- [ ] 元素状态列全（普通/悬停/按下/禁用/选中/空态/加载/错误）沿用 `public/styles.css` 既有类与变量；无外链/无构建/无第三方库/无 `localStorage`/无 `console.*`；`node --check` 通过 ｜证据: 检查命令（AC-50）
- [ ] 1280×800 与 1920×1080 无横向溢出，长名称/多行时表格/容器不挤压塌陷（AC-48 依据） ｜证据: 浏览器测量或走查记录
- [ ] 文案与设计 §8/§4.2 一致（错误码映射：`PLUGIN_UNAVAILABLE`/`DATA_CORRUPT`/`CONFLICT`/`DUPLICATE` 等有中文提示） ｜证据: 走查记录

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/port-manager/index.js`（新增；可同目录拆辅助文件，须在卡内列明）
- `public/styles.css`（仅在末尾追加 `/* ---- FLOW-001 · port-manager 页 ---- */` 段；不改 TASK-031 共享基线/既有段/其它页段）

## 实现要点（执行者自由记录）

- 读 `01-design.md` §3.3（接口/字段/错误码）、§4.2（反馈）、§5（数值钳制提示）、§8（文案）、§9（UI 需求点）；以 `03-art-design.md`（S2B）为准做视觉/状态/动效落地。
- 仅原生 DOM + `public/styles.css`；弹窗壳/确认沿用现有 `workbenchConfirm`；不持久化任何前端偏好。
- 视觉/状态/动效/文案以 `03-art-design.md`（reviewed）§3.2~§3.4 与 DECISION-006 为准（G-02/G-03/G-04/G-06/G-07/G-08/G-21/G-22/G-33 等口径）；共享基线 B-1~B-7 已在 TASK-031 落地。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（未手工提交；项目 commit_policy=auto，sha 由主控/自动提交记录） | `plugins-ui/port-manager/index.js`（新增，单文件，无拆分辅助文件） | 页面插件：U1 页头/类型切页/统计 + U2 规则表/空·加载·错误态/单条与全量健康检查 + U3 新建/编辑弹窗 + 删除确认/消息条；`id:'port-manager'`、`title:'端口转发'`、`navTitle:'端口'`、`order:74`、`mount(root, ctx)` 返回 `{destroy}` |
| —（同上） | `public/styles.css`（末尾仅追加 58 行：1 空行分隔 + 57 行 `/* ---- FLOW-001 · port-manager 页 ---- */` 段） | `pm-` 私有类/动效：`.pm-body/.pm-head-actions/.pm-bar/.pm-skeleton/.pm-name/.pm-addr/.pm-domains/.pm-domain/.pm-health/.pm-hms/.pm-ops/.pm-dialog-close/.pm-form/.pm-field*`、`@keyframes pm-dialog-in`/`pm-msg-in`、`@media (max-width:560px)`；复用 B-1~B-7 基线，未改基线段/既有段/其它页段 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-005-ui-port-manager.md` | 本卡回填（自测证据/耗时/发现与建议/状态日志） |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）。UNC 共享盘下 `npm run check:offline` 不可用、`node scripts/check.mjs --offline` 有既有环境失败（非本卡门禁，未改既有断言）；按派发词用 `node --check` + `.tmp/session-2026-12-19/` 沙箱验证。一次性脚本与沙箱实例均已清理。浏览器实机走查与 `getBoundingClientRect` 断言留 QA（AC-47/48；页面需 TASK-008 加入 `plugins-ui/manifest.json` + `app.js` HUBS 后才可从导航打开，当前 `/ui/port-manager/index.js` 已可直接访问）。

### 1. 语法 / 模块可 import（AC-50）

```
$ node --check plugins-ui/port-manager/index.js
SYNTAX_OK
$ node -e "import('./plugins-ui/port-manager/index.js').then(m=>console.log(m.default.id, m.default.navTitle, m.default.order, typeof m.default.mount))"
port-manager 端口 74 function
```

（模块顶层不访问 `document`/`window`；仅 `mount()` 内使用。）

### 2. CSS 追加检查（`public/styles.css`，TASK-031 共享基线之后）

- `git diff --numstat -- public/styles.css` → `151 0`（TASK-031 基线 93 行 + 本卡 58 行 = 1 空行分隔 + 57 行 pm- 段，含段内空行）；`git diff -- public/styles.css | grep -cE '^-[^-]'` → `0`（仅新增，无删除/修改既有行）。
- 追加段 marker：`/* ---- FLOW-001 · port-manager 页（S2B 03-art-design.md §3.2~§3.4） ---- */`；基线 B-1~B-7 段保持原样，未重复定义基线选择器（`.skeleton`/`.pm-dialog[open]`/`.pm-table-wrap`/`.pm-tabs`/`.pm-tab`/`.tag.danger`/`.pm .tag` 等；逐选择器比对 `(none)`）。
- 配平/禁用项实测：全文大括号 `1610/1610`、注释 `172/172` 配平；追加段 `!important: 0`、`@import: 0`、`url(: 0`；追加段动效时长仅 `.15s/.15s/.15s/.12s`（全 ≤150ms）；无新增色值（只用 `--line/--panel/--panel-2/--text/--muted/--brand` 等既有变量 + `#fff` + 基线同款 `color-mix`）；无外链。
- 关键类齐：`.pm-head-actions/.pm-bar/.pm-skeleton/.pm-name/.pm-addr/.pm-domains/.pm-domain/.pm-health/.pm-hms/.pm-ops/.pm-dialog-close/.pm-form/.pm-field/.pm-field-full/.pm-field-check/.pm-field .pl-field-input:disabled/.pm-dialog .pl-dialog-error/@keyframes pm-dialog-in/@keyframes pm-msg-in/@media (max-width:560px)`。

### 3. 沙箱服务端联动 smoke（独立实例 + 随机端口；`WORKBENCH_CONFIG/DATA/TMP/SKILLS/HOME/DSH_HOME` 与 `TMPDIR` 全指向 `.tmp/` 沙箱，`WORKBENCH_NO_AUTO_COMMIT=1`）

```
PASS  sandbox server up (/api/health)  -- http://127.0.0.1:56492
PASS  GET /ui/port-manager/index.js → 200  -- status=200 type=text/javascript; charset=utf-8
PASS  页面脚本内容含 id/export
INFO  manifest 收录 port-manager（TASK-008 负责）: false
PASS  GET /styles.css 含 pm- 段
PASS  插件 port-manager 已装载  -- status=running
PASS  GET proxies/types → 8 类  -- ["tcp","udp","http","https","stcp","xtcp","sudp","tcpmux"]
PASS  GET proxies → ok/total/proxies/typeCounts  -- total=0
PASS  POST proxies → 201 + proxy  -- status=201
PASS  proxy 字段与前端列一致  -- {"type":"tcp","localIP":"127.0.0.1","localPort":18099,"remotePort":17099,"active":true}
PASS  GET proxies?type=tcp → total=1, typeCounts.tcp=1  -- counts={"tcp":1,"udp":0,...}
PASS  冲突 → 400 CONFLICT + conflicts[].message  -- code=CONFLICT msg=远程端口 17099 已被代理「pm-ui-smoke」使用
PASS  重名 → 409 DUPLICATE  -- status=409 code=DUPLICATE
PASS  http 缺域名 → 400 VALIDATION + 中文 message  -- msg=http 类型至少需要 1 个 customDomains
PASS  PUT → 200 更新 remotePort/active  -- remotePort=17097 active=false
PASS  POST health-check/tcp/:name → data{status,target,checkedAt,ms}  -- {"status":"unhealthy","target":"127.0.0.1:18099","ms":2}
PASS  POST health-check-all?type=tcp → data[] + truncated  -- len=1 truncated=false status=unhealthy
PASS  DELETE → 200
PASS  删除后 total=0
PASS  停用插件（沙箱 config plugins.port-manager.enabled=false）→ 503 PLUGIN_UNAVAILABLE  -- status=503 code=PLUGIN_UNAVAILABLE msg=port-manager 插件未装载
SUMMARY total=19 pass=19 fail=0
```

（`stop(child)` SIGTERM；真实 `config.json`/`data/` 未触碰。）

### 4. 页面逻辑行为烟测（最小 Fake DOM 挂载 `mount(root)` + 真实沙箱 `/api/port-manager/*`，覆盖 §4.2 操作→反馈逻辑面 / AC-47）

```
PASS  挂载即渲染骨架 .skeleton.pm-skeleton（6 行）
PASS  页头 .pl-head 标题/副标题 + 「新建规则」.btn.primary
PASS  9 个类型切页（全部0 | tcp0 | ... | tcpmux0）+ 选中态 .on/aria-selected/data-type=all + .pm-count
PASS  空态文案「还没有转发规则，点右上角新建」；无行可查时「全部检查」disabled
PASS  新建弹窗 dialog.dialog.pm-dialog 打开；标题「新建规则」+ aria-labelledby；
      表单 7 个字段标签（§8 原文，DOM 顺序 = 焦点顺序）；.pm-dialog-body/.dialog-actions/.pl-dialog-error[role=alert]
PASS  新建焦点落「名称」；类型联动 aria-required（tcp→remotePort / http→域名）
PASS  保存中：按钮 disabled + 文案「保存中…」+ aria-busy
PASS  保存成功：弹窗关闭移除；.pl-msg.tone-ok「已创建规则 pm-ui-dom」（role=status）
PASS  列表刷新出 1 行 8 列：pm-ui-dom | tcp | 127.0.0.1:19001 | 19002 | — | 启用 | 未检查 | 检查/编辑/删除
PASS  切页计数更新：全部1、tcp1；有行后「全部检查」可用
PASS  单条检查中：按钮 disabled + 「检查中…」+ aria-busy
PASS  健康回填：不可用（.tag.warn）+ 2ms；title 含 目标/检查时间/错误；按钮恢复「检查」
PASS  全部检查中：disabled + 「检查中…」；摘要「已检查 1 条：健康 0 / 不可用 1 / 超时 0 / 未知 0」+ tone-warn；按钮恢复
PASS  编辑弹窗：标题「编辑规则」；预填 name/type/localIP/localPort/remotePort/active；名称/类型 disabled（G-08）；焦点落「保存」
PASS  编辑成功：弹窗关闭 + 「已保存规则 pm-ui-dom」(tone-ok)；启用 → .tag「停用」
PASS  冲突 400：弹窗错误行 = conflicts[].message（本地地址 127.0.0.1:19001 已被代理「pm-ui-dom」（tcp）使用）；按钮恢复；取消关闭不发请求
PASS  重名 409：错误行「同名规则已存在」；× 按钮 aria-label=关闭 / 文案「×」可关窗
PASS  删除弹 workbenchConfirm {"title":"删除规则","message":"删除 pm-ui-dom？","okText":"删除"}
PASS  删除成功：「已删除规则 pm-ui-dom」(tone-ok)；空态 + 计数归 0 + 全部检查禁用
PASS  ok 消息条 3s 后自动移除
PASS  切页：加载中切页 disabled → udp 选中 .on / data-type=udp / 恢复可用
PASS  udp 新建成功（已创建规则 pm-ui-keep）；确认返回 false → 不发 DELETE、行保留
PASS  destroy：清空 root 内容并移除 .pm 类
SUMMARY total=60 pass=60 fail=0
```

（Fake DOM 不验证 CSS 布局/像素与真实浏览器动画；浏览器实际走查、截图与 AC-48 `getBoundingClientRect` 断言留 QA。）

### 5. 静态走查 03-art-design §3.2~§3.4 / §7.3 / §7.4（U1~U3 逐项类名/文案/状态/布局规则）

```
SUMMARY total=72 pass=72 fail=0   （C1 4 · U1 10 · U2 20 · U3 14 · C4/C6/C7/C8/C10/C11/C12 8 · CSS 16）
```

- **U1**：`.pl-head`（h2「端口转发规则」+`.pl-sub`「FRP 代理规则，改完记得跑一次自动同步链」）+`.pm-head-actions`「新建规则」`.btn.primary`；`.pm-bar` > `.pm-tabs[role=tablist][aria-label=规则类型][data-type]`（9×`button.pm-tab[role=tab][aria-selected]`：`全部`+8 类，`.pm-count` 徽标）+`.spacer`+「全部检查」`.btn.sm`；切页加载中 disabled；新建按钮首屏加载/加载失败/DATA_CORRUPT disabled；「全部检查」忙态「检查中…」/无行/错误 disabled；类型来自 `GET /proxies/types`，失败退回固定 8 类并可下次 load 重试。
- **U2**：`.pm-table-wrap > table.pm-table[aria-label=端口转发规则]`，8 列表头「名称/类型/本地地址/远程端口(`.num`)/域名/启用/健康/操作」；`.pm-name`（四件套+title）、`.pm-addr`、`.pm-domain`（≥2 条第 1 条+`.tag`「+N」，title 全量换行）、启用 `.tag.ok`「启用」/`.tag`「停用」、健康 5 态（`error`→`.tag.warn`「不可用」+title error G-06）、`.pm-hms`（仅检查后出现）、`.pm-ops` 3×`.btn.sm`（检查/编辑/删除；删除不用 `.btn.danger`）；`tbody` 单一 click 委托（`button[data-act]`）；骨架 6 行（22/8/16/8/16/8/10/14%）；空态 `.empty`；错误条 `读取规则失败：{message}`，`PLUGIN_UNAVAILABLE`→固定文案，`DATA_CORRUPT`→warn 条 + `.empty`「规则文件损坏，已停止读写，请检查数据文件」+ 按钮禁用；单条检查只回填该行胶囊/`ms`/按钮（`applyHealth`，不重绘整表）；全量：「已检查 N 条：健康 a / 不可用 b / 超时 c / 未知 d」+`（已截断至 200 条）`，`b+c>0`→tone-warn 否则 tone-ok；健康结果仅内存 `Map`（刷新/切页回「未检查」G-33）。
- **U3**：`dialog.dialog.pm-dialog[aria-labelledby=pm-dlg-title]` + `form.dialog-inner[method=dialog]` + `.dialog-head`（h2「新建规则/编辑规则」+`.btn.ghost.sm`× `aria-label=关闭`）+`.pm-dialog-body`（`.pm-form` 2 列 + `.pl-dialog-error[role=alert]`）+`.dialog-actions`（`.spacer`/取消/保存）；字段顺序 = 焦点顺序「名称→类型→本地 IP→本地端口→远程端口（tcp/udp 必填）→自定义域名（http/https，一行一个）→启用→保存」；编辑态名称/类型 disabled（G-08）；打开焦点：新建→名称、编辑→保存；保存中 `disabled`+「保存中…」+`aria-busy`，取消/×/Esc 保存中不可关；错误行：`DUPLICATE`→「同名规则已存在」、`CONFLICT`→`conflicts[].message` 逐行、`PLUGIN_UNAVAILABLE`→固定文案、其余服务端 `message` 优先；成功关闭 +「已创建规则 <name>」/「已保存规则 <name>」（G-07）+ 重新拉列表；≤560px `.pm-form` 单列。
- **动效（§4）**：切页 120ms（B-4/M-1）、行悬停 120ms（B-3/M-2）、健康胶囊颜色过渡 150ms（`.pm-health .tag`，M-3）、弹窗打开 150ms 淡入+上移 2px（`@keyframes pm-dialog-in`，关闭瞬时，M-4）、消息条出现 150ms 淡入（`@keyframes pm-msg-in`，M-16）；全部 ≤150ms，无 spinner/无持续动画（G-04），reduced-motion 由全局规则归零。
- **C7 禁做项（grep 实测）**：`grep -nE "localStorage|sessionStorage|document\.cookie|console\.|setInterval\(|onclick=|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function|workbenchToast|flashNotice|window\.confirm|window\.alert|#page-title|#page-hint" plugins-ui/port-manager/index.js` → 无命中；`setTimeout(` 1 处（ok 消息 3s 自动消失，`destroy` 清句柄）；`addEventListener(` 11 处（无内联事件属性）；全部 `/api/` 字面量均为 `/api/port-manager/*`；无 `https?://` 外链。
- **根类与 hub 隐藏**：`root.classList.add('pm')`（host `#port-manager-root` 自身即根 `.pm`，不额外包层）→ 命中 `styles.css:2887-2889` 的 `.hub-panel > div > .pl-head > div:first-child{display:none}` 与 `justify-content:flex-end`；不写 `#page-title/#page-hint`。

### 6. 终检（当前文件，CRLF 与仓库一致后）

```
PASS  sandbox server up  -- http://127.0.0.1:50302
PASS  GET /ui/port-manager/index.js 200 且与本地文件一致  -- sha=95fa8d0863908c3b bytes=30901
INFO manifest 收录 port-manager: false（TASK-008 负责；未收录时导航不可达属预期）
PASS  GET /styles.css 200 且含 pm- 段 marker 与关键类
PASS  GET /api/port-manager/proxies → {ok:true,total,proxies,typeCounts}
SUMMARY total=4 pass=4 fail=0
```

### 7. git 自检

- 本卡产出：`plugins-ui/port-manager/`（新增 `index.js`）、`public/styles.css`（仅追加 `151 0`）、本任务卡；未夹带 `data/`、`.tmp/`、`config.json`、`.env`、`server.mjs`、`plugins/*`、`lib/*` 等改动（工作区其余 M/?? 为其它并行卡既有改动）。
- 未引入依赖/构建/新端口；`package.json` 未改；未改 `scripts/check.mjs`。
- 验收标准 5 条对应证据：①§3/§6（页面可访问 + 仅调 `/api/port-manager/*`；manifest/导航联调归 TASK-008，未收录属预期）；②§4 + §5 U2/U3（逻辑面全操作反馈）；③§1/§2/§5（无禁用项、无外链、沿用既有类与变量）；④§2/§5（静态规则面；浏览器 `getBoundingClientRect` 留 QA）；⑤§4/§5（文案与错误码映射）。验收条勾选留主控/QA 复核。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 1.5 小时（单次会话：读设计与存量代码 ~25min、实现 JS+CSS ~35min、三轮沙箱/静态/Fake DOM 验证与回填 ~30min）

## 发现与建议（卡外问题登记处，不顺手修）

- **类型联动字段 vs §3.4 固定布局（需主控口径）**：派发词写「tcp/udp 显示 remotePort，http/https 显示 customDomains 等」，但 `03-art-design.md §3.4` 的布局/焦点顺序/预填都固定含 7 个字段（两条必填说明写在标签里）；若真隐藏字段，编辑非 http 规则时已存的 `customDomains`（或 tcp 规则的 `remotePort`）会在保存时丢失，也破坏静态布局/焦点顺序核对。本卡按 `03-art-design.md`（唯一 UI 输入）保持字段始终可见，落地**非破坏式联动**：切换类型只更新 `aria-required` 与标签 `data-req="1"`（tcp/udp → 远程端口，http/https → 自定义域名），校验仍由后端 400 文案回显（§3.4「不前端做业务校验」）。若主控要真隐藏/置灰，请走设计变更裁定后另开卡。
- **删除确认文案两处不一致（需主控统一）**：`01-design.md §8` 正文为「删除 <name>？删除后自动同步链会重新生成 frpc/rathole 配置。」，`§4.2` 与派发词为 `message:'删除 <name>？'`；本卡按 §4.2/派发词落地（`{title:'删除规则', message:'删除 <name>？', okText:'删除'}`）。若 QA 按 §8 长文案断言需同步改本页与 §4.2。
- **C1「根 `<div class="pm">`」与 hub 隐藏规则冲突已解**：`styles.css:2887-2889` 的 `.hub-panel > div > .pl-head > div:first-child{display:none}` 要求 `.pl-head` 是 host 直接子节点；本卡给 host（`#port-manager-root`）加 `.pm` 类（不额外包一层），两处规则同时满足（`app.js:587-589` 挂载链已核对）。后续 4 个页面卡若沿用 C1 写法建议同法，避免 hub 内标题重复显示。
- **DATA_CORRUPT 空态文案（美术 §3.3 内部两说）**：同一句既给固定文案又写「以服务端 `error.message` 为准」；本卡落地为 warn 条「读取规则失败：{服务端 message}」+ 列表区 `.empty`「规则文件损坏，已停止读写，请检查数据文件」（`title` = 服务端 message），两处都可被断言命中。
- **前端数字字段转换（正确性优先的微偏差）**：派发词写 `localPort/remotePort → Number`；若直接 `Number('abc')` 得 `NaN`，`JSON.stringify` 会变 `null`，后端按「未填」处理（`localPort` 非法输入会被静默保存为无 localPort）。本卡对非有限数字发送原始字符串，让后端 400 `VALIDATION`（含中文原因）回显；仍属「不前端做业务校验」的范围。
- **后端字段核对结论（与设计 §3.3 一致，无需改后端）**：`GET /proxies` 的 `typeCounts` 恒返回 8 类（切页徽标 `?? 0` 可用）；`health-check-all` 的 `data[]` 项含 `{name,type,status,target,checkedAt,ms,httpStatus?,error?}`；冲突错误 `error.conflicts[].message` 为中文（含「已被代理」）；重名 409 `DUPLICATE` 的服务端 message 是「代理名称已存在：type/name」，前端按 §3.4 固定显示「同名规则已存在」（G-23 优先级在此处让位 §3.4 明确文案）；`PLUGIN_UNAVAILABLE` 503 响应 `message` 为「port-manager 插件未装载」，前端按 C-5 显示固定文案。
- **`manifest`/导航未收录（预期）**：`GET /ui/port-manager/index.js` 已 200，但 `plugins-ui/manifest.json` 与 `app.js` HUBS 未加 `port-manager`（归 TASK-008），当前无法从 `#/system/port-manager` 打开，浏览器实机走查须等 TASK-008 联调。
- **并行会话清理 `.tmp/session-2026-12-19/` 的现象**：实现中途本会话的 `.tmp/session-2026-12-19/` 被整体删除一次（疑为其它并行卡按「用完清理」删了公共 session 目录），已改在 `.tmp/session-2026-12-19/prog-t05/` 重建并完成验证；建议并行卡各自只删自己的子目录（`prog-xx/`）。
- **`npm run check:offline` 未作为本卡门禁**：按派发词，UNC 共享盘下不可用且 `node scripts/check.mjs --offline` 有既有环境失败；本卡未改 `scripts/check.mjs` 既有断言。TASK-030 若要加页面脚本断言，可参考本卡第 1/5 节的 `node --check` + 禁用项 grep 口径。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-002；可与 TASK-003/004 并行） |
| 2026-12-19 | doing（实现完成，待主控/QA 验收） | prog-t05：新增 `plugins-ui/port-manager/index.js` + 末尾追加 `public/styles.css` pm- 段（58 新增行 = 1 空行 + 57 行段，仅新增）；`node --check`/import、沙箱 smoke 19/19、Fake DOM 行为烟测 60/60、静态走查 72/72、终检 4/4 全通过；浏览器实机走查与 AC-48 测量留 QA（待 TASK-008 收录 manifest/导航）；发现与建议见上（类型联动口径/删除确认文案/hub 根类解法/DATA_CORRUPT 空态文案） |
