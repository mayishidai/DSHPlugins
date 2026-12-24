---
id: TASK-007
flow: FLOW-001-fastapi-plugins
name: 页面插件 plugins-ui/music-playlist
depends: [TASK-004, TASK-031, TASK-006]
parallel_group: G3
phase: P0
status: done
owner: prog-t07
created: 2026-12-19
updated: 2026-12-19
---

# TASK-007：页面插件 `plugins-ui/music-playlist`

## 目标（做什么、做到什么程度）

按设计 §4.2/§8/§9 与 S2B `03-art-design.md` 实现 `plugins-ui/music-playlist/index.js`：未配置 `musicRoot` 空态与禁用按钮、生成歌单（`扫描中…`）、歌单卡片列表（名称/曲目数/曲目行/下载链接）、空目录/超时/未配置错误文案、截断胶囊；仅调用 `/api/music-playlist/*`。

## 验收标准（逐条自测并留证据）

- [ ] 页面可经 `/ui/music-playlist/index.js` 加载，manifest/导航接入后从 `#/system/music-playlist` 打开（与 TASK-008 联调） ｜证据: 沙箱实例 `GET /ui/music-playlist/index.js` → 200 + 与本地文件字节一致（§3）；manifest/导航未收录属 TASK-008 范围（`GET /ui/manifest.json` 暂无 `music-playlist`，INFO 已记录），浏览器从 `#/system/music-playlist` 打开留 TASK-008/QA
- [x] §4.2 反馈全覆盖：未配置提示文案与禁用态；点击生成按钮 disabled「扫描中…」；成功渲染歌单卡片；空目录 `.empty`「目录里没有歌曲」；504 超时提示；409 未配置/不存在提示；截断胶囊「已截断」；下载链接指向 `downloadBaseUrl?path=` ｜证据: Fake DOM 142/142（§4）+ 沙箱 20/20（§3，真实后端 200/409/下载链接）+ 静态走查（§6）；浏览器截图走查留 QA（AC-47）
- [x] 元素状态列全；沿用既有样式；无外链/无构建/无第三方库/无 `localStorage`/无 `console.*`；`node --check` 通过（AC-50） ｜证据: §1/§2/§5/§6（禁用项 grep 无命中；新增 CSS 仅 `mp-` 前缀 + 既有变量/色值；无外链/无构建）
- [ ] 1280×800 与 1920×1080 无横向溢出，长歌单名/长曲名截断不撑破卡片（AC-48 依据） ｜证据: 静态依据见 §6（卡片网格 auto-fill `minmax(300px,1fr)` + `.mp-card/.mp-title/.mp-track-name` 四件套 + `min-width:0` + `.mp-tracks{max-height:60vh;overflow-y:auto}` + 徽标 B-6 nowrap）；浏览器 `getBoundingClientRect`/`scrollWidth` 实测留 QA

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/music-playlist/index.js`（新增；可同目录拆辅助文件，须在卡内列明）
- `public/styles.css`（仅在末尾追加 `/* ---- FLOW-001 · music-playlist 页 ---- */` 段；接 TASK-006 之后串行追加，不改基线/既有段/其它页段）

## 实现要点（执行者自由记录）

- 读 `01-design.md` §3.5（接口/错误码）、§4.2、§8、§9；以 `03-art-design.md` 为准。
- 不把 `musicRoot`/`downloadBaseUrl` 硬编码进前端；状态字段来自 `/api/music-playlist/status` 或响应。
- 视觉/状态/动效/文案以 `03-art-design.md`（reviewed）§3.6 与 DECISION-006 为准（G-12/G-13/G-14/G-26/G-29/G-33 等）；共享基线 B-1~B-7 已在 TASK-031 落地。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（未手工提交；项目 commit_policy=auto，sha 由主控/自动提交记录） | `plugins-ui/music-playlist/index.js`（新增，单文件 561 行 / 20638 字节，无拆分辅助文件） | 页面插件（U5）：`id:'music-playlist'`、`title:'歌单'`、`navTitle:'歌单'`、`order:76`、`mount(root)` 返回 `{destroy}`；页头「生成歌单」+ `.mp-status` 状态条（根目录/下载基址：点+文字）+ `.mp-note` 摘要 + `.mp-cards` 歌单卡（折叠/展开曲目行）+ 空/未配置/错误/加载 3 骨架；只调 `GET /api/music-playlist/status` 与 `GET /api/music-playlist/playlists?refresh=1`（下载链接直接用响应 `music.url`，页面不拼接/不 encode） |
| —（同上） | `public/styles.css`（仅在文件最末尾追加 75 行：1 空行分隔 + 74 行 `/* ---- FLOW-001 · music-playlist 页 ---- */` 段） | 仅追加 `mp-` 私有类/动效（29 个选择器 + 2 keyframes + 1 媒体查询）：`.mp/.mp-body/.mp-head-actions(.btn:active/:disabled)/@keyframes mp-msg-in/.mp .pl-msg/.mp-status/.mp-kv/.mp-dot(.gray/.ok)/.mp-path/.mp-note/.mp-cards/.mp-card(:hover)/.mp-card-head/.mp-title/.mp-card-head .btn(:active)/@keyframes mp-tracks-in/.mp-tracks([hidden])/.mp-track(:last-child)/.mp-track-name/.mp-dl(:hover)/@media(max-width:420px)`；复用 B-1/B-6 基线段，未改基线段/既有段/port-manager/port-panel 段 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-007-ui-music-playlist.md` | 本卡回填（自测证据/变更文件/耗时/发现与建议/状态日志） |

## 自测证据

> 环境：`export PATH="/c/Install/node-portable/node:$PATH"`（Node v22.23.2）。UNC 共享盘下 `npm run check:offline` 不可用；按派发词用 `node --check` + `.tmp/session-2026-12-19/task-007/` 沙箱/Fake DOM 验证（一次性脚本、沙箱实例、fixture 均已清理，仅删本卡子目录）。浏览器实机走查与 `getBoundingClientRect` 断言留 QA（AC-47/48；`plugins-ui/manifest.json` 与 `app.js` HUBS 收录归 TASK-008，当前 `/ui/music-playlist/index.js` 已可直接访问）。

### 1. 语法 / 模块可 import（AC-50）

```
$ node --check plugins-ui/music-playlist/index.js
SYNTAX_OK
$ node -e "import('./plugins-ui/music-playlist/index.js').then(m=>console.log(m.default.id, typeof m.default.mount))"
music-playlist function
```

（模块顶层不访问 `document`/`window`/`AbortController`；`document` 仅在 `el()` 内、`AbortController` 仅在 `mount()` 内使用；导出默认 `{ id:'music-playlist', title:'歌单', navTitle:'歌单', order:76, mount }`，另具名导出 `mountMusicPlaylist`。）

### 2. CSS 追加检查（`public/styles.css`，TASK-031 基线 + TASK-005 pm- 段 + TASK-006 pp- 段之后）

- 仅追加：`git diff --numstat -- public/styles.css` → `282 0`（相对 HEAD 累计；TASK-006 收尾时累计 207，本卡新增 75 行 = 1 空行分隔 + 74 行 mp- 段）；`git diff -- public/styles.css | grep -cE '^-[^-]'` → `0`（无删除/修改既有行）。追加前后前缀逐字节一致（`after.startsWith(before) === true`，before 为追加前备份）；文件末尾 marker `/* ---- FLOW-001 · music-playlist 页（S2B 03-art-design.md §3.6 U5） ---- */`（行 3169，全文 3241 行）；共享基线 8 处 marker、port-manager、port-panel 段 marker 均在。
- 配平：追加前 `{`/`}` = 1633/1633、`/*`/`*/` = 183/183；追加后 = 1671/1671、196/196（本卡段增量 +38/+38 花括号、+13/+13 注释，含 2 个 keyframes 与 1 个 media query）；行尾全部 CRLF（`loneLF = 0`）。
- 禁用项（本卡追加段）：`!important` 0、`@import` 0、`url(` 0、`https?://` 0。
- 动效时长（本卡追加段全部时长字面量）：`80ms`（生成按钮/折叠按钮 `:active` 位移，M5 同值）、`.15s`（按钮既有过渡/消息条淡入 M-16）、`150ms`（仅在注释中）；`@keyframes mp-msg-in`（opacity 0→1）、`@keyframes mp-tracks-in`（opacity 0→1 + translateY(-2px)→0，M-6）均一次性 → 全部 ≤150ms；无循环动画/spinner（G-04）；reduced-motion 由既有全局规则归零。
- 选择器：本卡段 29 个选择器（`.mp/.mp-body/.mp-head-actions/.mp-head-actions .btn(:active/:disabled)/.mp .pl-msg/.mp-status/.mp-kv/.mp-dot(.gray/.ok)/.mp-path/.mp-note/.mp-cards/.mp-card(:hover)/.mp-card-head/.mp-title/.mp-card-head .btn(:active)/.mp-tracks([hidden])/.mp-track(:last-child)/.mp-track-name/.mp-dl(:hover)` + `@media (max-width:420px) .mp-cards`）；与追加前全部选择器比对 `dup with existing: []`；段内重复仅 `.mp-cards`（媒体查询内单列安全网，非冲突）；追加前仅 B-6 基线出现 `.mp .tag` 后代选择器，`.mp { min-width:0 }` 为新建。
- JS 用到的类名与 `styles.css` 对照：`all JS classes missing in css: []`；CSS 定义但 JS 未用的 `mp-` 类仅 `mp`（由 `root.classList.add('mp')` 运行时添加，非字面量）→ `[]` 实质无冗余；无新增色值（仅既有变量 + art §1.2 已列硬编码 `#b9bfcc`/`#1d9f5f` + 基线同款 `color-mix`）。

### 3. 沙箱服务端联动 smoke（20/20；3 个独立实例 + 随机端口；`WORKBENCH_CONFIG/DATA/TMP/SKILLS/HOME/DSH_HOME/TMPDIR/XDG_CACHE_HOME` 全指向 `.tmp/session-2026-12-19/task-007/sandbox`，`WORKBENCH_NO_AUTO_COMMIT=1`）

fixture：`sandbox/music/{A目录/c.mp3, B目录/a.mp3, B目录/b.flac, B目录/note.txt, 空目录/}`；沙箱 config 复制真实 `config.json` 后仅改 `plugins['music-playlist']`。

```
PASS  A 沙箱 server up (/api/health)  -- http://127.0.0.1:61050
PASS  A GET /ui/music-playlist/index.js → 200 + javascript  -- status=200 type=text/javascript; charset=utf-8
PASS  A 页面脚本与本地文件一致（字节级）  -- bytes=20638
PASS  A 页面脚本含 id/order 契约
INFO  manifest 收录 music-playlist（TASK-008 负责）: false
PASS  A GET /styles.css → 200 且含 music-playlist 段与关键类
PASS  A GET /api/music-playlist/status → 200 契约字段  -- {"ok":true,"configured":true,"root":"...\\sandbox\\music","exists":true,"downloadBaseUrlSet":true}
PASS  A status.root 指向沙箱 fixture
PASS  A GET /playlists?refresh=1 → 200 ok + 2 歌单（空目录不生成）  -- ["A目录歌单","B目录歌单"]
PASS  A totals={playlists:2,tracks:3} + truncated=false + scannedAt 数值
PASS  A B目录只收音频（a/b，不含 note.txt）  -- ["a","b"]
PASS  A 下载链接 = downloadBaseUrl?path=<encodeURIComponent(相对路径)>  -- http://127.0.0.1:61050/api/music-playlist/download?path=B%E7%9B%AE%E5%BD%95%2Fa.mp3
PASS  A 同响应二跳：refresh=1 再次扫描 scannedAt 递增
PASS  A 下载链接 → 200 且内容与文件一致  -- status=200 ct=audio/mpeg
PASS  A 未知 /api/music-playlist/* → 404 NOT_FOUND
PASS  B status → configured:false, exists:false, downloadBaseUrlSet:false
PASS  B playlists → 409 MUSIC_ROOT_UNSET + error 信封  -- {"ok":false,"error":{"code":"MUSIC_ROOT_UNSET","message":"musicRoot 未配置"}}
PASS  C status → configured:true, exists:false  -- {"ok":true,"configured":true,"root":"...\\sandbox\\no-such-music-dir","exists":false,"downloadBaseUrlSet":true}
PASS  C playlists → 409 MUSIC_ROOT_NOT_FOUND + error 信封  -- {"ok":false,"error":{"code":"MUSIC_ROOT_NOT_FOUND","message":"musicRoot 目录不存在"}}
SUMMARY total=20 pass=20 fail=0
```

（B/C 实例分别验证页面「未配置」「根目录不存在」两条分支的真实响应形态；真实 `config.json`/`data/` 未触碰；每实例 `SIGTERM` 停止。）

### 4. 页面逻辑行为烟测（Fake DOM + mock fetch，142 项全通过）

```
SUMMARY total=142 pass=142 fail=0
```

- **挂载 / 静态壳**：host 加 `.mp`；直接子节点顺序 `head → status → body`（msg/note 条件插入）；`.pl-head` 为 host 直接子节点（命中 hub 标题块隐藏规则），标题 `h2「歌单」`、无 `.pl-sub`、`.mp-head-actions > button.btn.primary「生成歌单」`；`div.mp-status[role=group][aria-label]` 两段 `.mp-kv`（灰点 + `根目录`/`下载基址` + `—`，`i.mp-dot` 带 `aria-hidden="true"`）；首屏仅 1 次 `GET /api/music-playlist/status`（`cache:'no-store'` + AbortSignal），不自动生成（G-26）；status 未返回前按钮 `disabled`。
- **status 四态**：① 未配置 → `.empty` + warn 条均 `还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）`（msg 位于 `.pl-head` 之后、状态条之前，`role=status aria-live=polite`），灰点 `未配置`，按钮 disabled，禁用态点击不发请求；② `downloadBaseUrlSet=false` → warn 条 `先在插件配置里填 downloadBaseUrl`，根目录绿点+`code.mp-path`、下载基址灰点 `未配置`，按钮 disabled，列表区不渲染；③ `configured && !exists` → warn 条 `歌单根目录不存在：/music`，根目录灰点保留路径，按钮 disabled，列表区无内容（不新造空态文案）；④ 全部就绪 → 无 msg、按钮可用、仍不自动生成。
- **未生成态（G-26）**：已配置未点生成时列表区不渲染内容（`body.dataset.state='idle'`，无 `.empty` 新文案）。
- **点击生成**：按钮 `disabled` + 文案「扫描中…」+ `aria-busy="true"`；请求 `GET /api/music-playlist/playlists?refresh=1`；列表区替换为 3 张 `.skeleton.skeleton-card`（容器 `aria-busy="true" aria-hidden="true"`，每卡 4 条 `.skeleton-bar` 宽 55/30/80/70%）；扫描中无摘要；状态条保留；扫描中连点被拦（请求数不变）。
- **成功渲染**：`.mp-cards` 内 `article.card.mp-card[data-idx]`；`header.mp-card-head` = `h3.mp-title`（`title` 全文）+ `span.tag「N 首」` + `button.btn.sm.ghost[data-act="toggle"][data-idx][aria-expanded="false"]「展开曲目」`；`div.mp-tracks[hidden]` 默认折叠且**不渲染曲目行**；`.mp-note`「2 个歌单 · 3 首」位于状态条之后、body 之前；成功后按钮恢复「生成歌单」、`aria-busy` 移除、warn 清空。
- **展开/收起（M-6）**：点折叠按钮 → `tracks.hidden=false`，首次构建 `.mp-track > span.mp-track-name(title) + a.mp-dl「下载」`，`href` 与响应 `music.url` **逐字符相等**、`target="_blank"`、`rel="noreferrer"`；按钮「收起曲目」+ `aria-expanded="true"`；收起瞬时 hidden + 按钮复位且**节点保留**；再展开复用节点不重建；多卡片互不影响。
- **重新生成**：再次点击 → 第 3 次请求带 `refresh=1`；扫描中旧卡片被骨架替换（非叠加）+ 旧摘要移除；成功后重建卡片且**全部回折叠态**、曲目行未构建、摘要更新；展开状态清空。
- **空目录**：`playlists:[]` → `.empty`「目录里没有歌曲」、无卡片/摘要/错误条、按钮可用。
- **截断胶囊**：歌单级 `truncated:true` → `.tag.warn「已截断」`（`title` 说明 `maxFilesPerDir`）；顶层 `truncated:true` → 可见卡片也出「已截断」（`title` 说明 `maxDirs`）；胶囊在卡片头内、折叠按钮之前；无截断（两者 false）不出胶囊。
- **504 `SCAN_TIMEOUT`**：服务端 `message` 无配置值（「歌单扫描超时」）→ 固定串「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」；服务端 `message` 含配置值（「扫描超时（>10000ms）…」）→ 优先服务端文案（G-13）；无历史结果时列表区留空、按钮恢复可用；有历史结果时保留上次卡片+摘要；新一轮生成开始即清 warn（C-2）。
- **409**：`MUSIC_ROOT_UNSET` → warn 未配置原文 + `.empty` 未配置态 + 按钮 disabled + 状态条根目录灰点/未配置 + 无摘要；`MUSIC_ROOT_NOT_FOUND` → warn「歌单根目录不存在：{status.root}」+ 列表区清空（无内容）+ 摘要移除 + 按钮 disabled + 根目录灰点保留路径。
- **其它错误映射（C-5）**：503 `PLUGIN_UNAVAILABLE` → 固定文案「插件未启用或装载失败，去 系统 → 插件 查看」；500 `INTERNAL` → 「读取失败：music-playlist 扫描异常」；HTTP 200 + `ok:false` 也按错误；`fetch` 抛错 → 「读取失败：Failed to fetch」；按钮均恢复可用。
- **status 失败 + 恢复**：warn「读取失败：Failed to fetch」、状态条 `—` 灰点、按钮保持可用（补充口径，见发现与建议）；随后生成成功 → 卡片/摘要渲染、warn 清除、状态推断为根目录绿点但 root 与 downloadBaseUrlSet 显示 `—`（不误报）。
- **容错**：脏条目（`null`/字符串）过滤；缺 `url`/空 `url` 曲目 → 无 `a.mp-dl`，右侧 `span.muted「—」`（C-9）；长歌单名/长曲目名 `title` 保留全文；`totals` 缺失按数组回退；`musics` 内 `null` 过滤。
- **destroy**：root 清空 + 移除 `.mp`；在途请求 `AbortController.abort()`（扫描中/status 在途两种）；事件解绑（旧按钮点击不再发请求）；延迟响应被忽略且不报错。

（Fake DOM 不验证 CSS 像素/布局与真实浏览器动画；浏览器实机走查与 AC-48 断言留 QA。）

### 5. 禁用项 grep（AC-50 / C7）

```
$ grep -nE "localStorage|sessionStorage|document\.cookie|console\.|setInterval\(|onclick=|oninput=|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function|workbenchToast|flashNotice|window\.confirm|window\.alert|#page-title|#page-hint|https?://|\.src=|import\(|<style|@import" plugins-ui/music-playlist/index.js
→ 无命中（exit=1）
```

- `/api/music-playlist` 仅出现在路由字面量 `'/api/music-playlist/status'`（1 处）、`'/api/music-playlist/playlists?refresh=1'`（1 处）与注释；无外链/无第三方 import/无构建/无 `<style>`。
- `fetch(` 1 处（统一 `request()`：GET + `cache:'no-store'` + AbortController signal）；`addEventListener(` 1 处（`on()` 封装，登记 disposers，destroy 统一解绑）；`setTimeout(` **0 处**（本页无定时器：warn 停留至下次操作，无 ok 条，无防抖）；`setInterval` 0；`AbortController` 仅 `request()` 内。
- `document.` 仅 `el()` 内 `createElement`/`createTextNode`；`window.` 0 处；`rel:"noreferrer"` 1 处；用户数据全走 `textContent`（`el()`/`text`/setter），无 `innerHTML`。
- 不写 `#page-title`/`#page-hint`；交互全走原生 `button`/`a` + `addEventListener`；折叠按钮委托在 `bodyEl` 一个 click 监听（`closest('[data-act="toggle"]')`），卡片数多不留 N 个监听器。

### 6. 静态走查 03-art-design §3.6 / §7.3 / §7.4（U5 要点）

- 布局/文案逐项对齐 §3.6 与 §8 原文：`歌单` / `生成歌单` / `扫描中…` / `还没有配置歌单根目录（config.json → 插件 → music-playlist → musicRoot）` / `歌单根目录不存在：{root}` / `先在插件配置里填 downloadBaseUrl` / `目录里没有歌曲` / `扫描超时（>10s），可调大 scanTimeoutMs 或减少目录` / `已截断` / `展开曲目` / `收起曲目` / `下载` / `{n} 个歌单 · {m} 首` / `已配置` / `未配置` / `根目录` / `下载基址`；C-5 固定文案与「读取失败：{message}」。
- 动效（§4）：曲目展开 `mp-tracks-in` 150ms ease-out（opacity 0→1 + translateY(-2px)→0，M-6；收起 0ms）；消息条淡入 `mp-msg-in` 150ms（M-16）；生成/折叠按钮 `:active` translateY(1px) 80ms（M-5 同值）；忙态仅 `disabled` + 文案 + 既有 `opacity:.55`（C-3/G-04，无 spinner/无循环动画）；无 `setInterval`。
- AC-48 静态依据：`.mp/.mp-body/.mp-kv/.mp-path/.mp-card/.mp-title/.mp-track/.mp-track-name` 均 `min-width:0`；卡片网格 `repeat(auto-fill, minmax(300px, 1fr))`（1280 内容宽 980 → 3 列；内容宽不足自动降列，`≤420px` 视口强制 `minmax(0,1fr)` 安全网）；长歌单名/长曲名四件套 + `title`；曲目容器 `max-height:60vh; overflow-y:auto`（G-14）；状态条 `flex-wrap` + `.mp-path{max-width:420px}` 四件套 + `title`；胶囊 nowrap 由 B-6；`.mp-card:hover` 关掉既有 `.card:hover` 上移/品牌边（卡片不可点）；忙态不改 padding/高度。
- 可访问性：`role="status" aria-live="polite"`（msg）、`aria-busy`（生成按钮/骨架容器）、`aria-hidden="true"`（状态圆点/骨架）、`aria-expanded`（折叠按钮）、`aria-label`（状态条 `role="group"`）、原生 `button`/`a`（下载链接 `target="_blank" rel="noreferrer"`）、状态双编码（点 + 文字 + `title`，C-12）。
- 截断四件套 + `title`：`.mp-title`、`.mp-track-name`、`.mp-path` 均 `overflow:hidden; text-overflow:ellipsis; white-space:nowrap` + `min-width:0`，值为全文 `title`。

### 7. git 自检

- 本卡产出：`plugins-ui/music-playlist/index.js`（新增，单文件）、`public/styles.css`（仅末尾追加 75 行；相对 HEAD 累计 `282 0`）、本任务卡；未触碰 `config.json`/`.env`/`server.mjs`/`plugins/*`/`lib/*`/`public/app.js`/`plugins-ui/manifest.json`/`scripts/check.mjs`/`README.md`/其它任务卡与设计文档（`git status` 其余 M/?? 为其它并行卡既有改动；`server.mjs` 的 177 行改动为 TASK-001/TASK-004 既有）。
- `.tmp/session-2026-12-19/task-007/`（一次性脚本、沙箱、fixture、styles 备份）已清理，仅删本卡子目录；`.tmp/` 已在 `.gitignore`。
- 未引入依赖/构建/新端口；`package.json` 未改。
- 验收标准 4 条对应证据：① `/ui/music-playlist/index.js` 200 已验证（§3），`#/system/music-playlist` 导航联调待 TASK-008 收录 manifest/HUBS（未收录属预期）；②§3+§4+§6（逻辑面全操作反馈，已勾选；浏览器截图走查留 QA）；③§1/§2/§5/§6（已勾选）；④§6 静态规则面（浏览器 1280×800/1920×1080 实测留 QA，未勾选）。验收条勾选留主控/QA 复核。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/1d ；实际：约 1.6 小时（单次会话：读 AGENTS/美术 §3.6/§7/§8/§9、设计 §3.5/§4.2、DECISION-006 与参考页 ~35min；实现 JS 561 行 + CSS 段 ~30min；CSS/类名/禁用项静态检查 ~15min；Fake DOM 142 项 + 沙箱 3 实例 20 项 + 调试 ~30min；回填与清理 ~15min）

## 发现与建议（卡外问题登记处，不顺手修）

- **G-13 落地口径（后端 SCAN_TIMEOUT message 未按 §8 模板填值）**：后端 `plugins/music-playlist/scan.mjs` 当前返回 `message:'歌单扫描超时'`（不含配置值）。本卡按 G-13 原文「服务端 `error.message` 非空且**含配置值**才优先；否则用 §4.2 固定串」实现：`/(\d|scanTimeoutMs|\bms\b)/i` 命中才展示服务端文案 → 当前实测 504 展示固定串「扫描超时（>10s），可调大 scanTimeoutMs 或减少目录」（符合 AC-47 期望）；若 TASK-004 后续按 §8 模板填 `scanTimeoutMs`（如「扫描超时（>10000ms）…」）页面会自动优先展示。建议主控知会后端（TASK-004 已 done，可不改）。
- **顶层 `truncated:true` 的胶囊落点（美术口径补充）**：§3.6 写「顶层 `truncated` 或歌单 `truncated` → 对应卡片右上「已截断」胶囊」；`maxDirs` 截断时被丢弃的目录没有卡片，本卡对 `playlist.truncated || 顶层 truncated` 的可见卡片均出胶囊，`title` 区分原因（`maxFilesPerDir` / `maxDirs`），避免截断状态无可见反馈。若 QA 期望顶层截断只标某一类卡片需统一口径。
- **status 请求失败时的按钮口径（补充）**：§3.6 只规定「首次 status 未返回前 disabled」。本卡在 status 请求失败（网络/5xx）后**保持「生成歌单」可用**作为恢复路径：点击成功即渲染卡片并推断状态（`configured/exists=true`，`root`/`downloadBaseUrlSet` 未知显示 `—` 不误报）；若仍失败则 409 回显对应文案并切状态（例如 `MUSIC_ROOT_UNSET` → 未配置空态 + 按钮 disabled）。若主控希望失败后也禁用需另给重试入口（G-27 未适用于本页）。
- **生成失败但已有上次结果时保留旧卡片**：§3.6 其它失败只写 `读取失败：{message}`，本卡保留上次成功卡片+摘要并显示 warn（类似 port-panel「保留上一次数据」）；无历史结果时列表区留空（不新造空态文案）。超时 504 同理。
- **未配置时 warn 条与 `.empty` 同文案**：§3.6「未配置 → `.empty` +（未配置时）提示条」与 §7.3「未配置/不存在 `.pl-msg.tone-warn` 对应文案」叠加 → 本卡在未配置态同时渲染 `.empty` 与同文案 warn 条（C-2 单槽位）；若认为重复，删 `statusPrompt` 的未配置分支即可，空态文案仍在。
- **展开动画重放**：M-6 写「首次显示 `.mp-tracks`」；CSS 实现为 `.mp-tracks` 解除 `hidden` 即重放 150ms（收起 0ms），再次展开也有 150ms 过渡（非阻塞、可跳过、reduced-motion 归零）。如需严格「仅首次」需 JS 加一次性 class（未做，避免额外状态）。
- **折叠按钮 `:active` 位移时长**：§3.6 写折叠按钮按下 `translateY(1px)`，§4 未单列时长；本卡取 M5 同值 80ms ease-out（≤150ms），生成按钮同理。
- **CSS 单列断点**：§3.6 写「≤640 内容宽单列」是内容宽口径，纯 CSS 无法查询容器宽；本卡用 `auto-fill minmax(300px,1fr)` 按内容宽自然降列（内容宽 <612 → 单列），另加 `@media (max-width:420px)` 强制 `minmax(0,1fr)` 防超窄屏 300px 最小宽溢出（不新增 940px 之类视口断点，以免与 820px 侧栏折叠后的内容宽口径冲突）。
- **manifest/导航未收录（预期）**：`/ui/music-playlist/index.js` 已 200 且与本地字节一致，但 `plugins-ui/manifest.json` 与 `public/app.js` HUBS 未加 `music-playlist`（归 TASK-008），当前无法从 `#/system/music-playlist` 打开；浏览器实机走查（AC-47 截图 / AC-48 `getBoundingClientRect`）须等 TASK-008 联调。
- **`npm run check:offline` 未作为本卡门禁**：按派发词 UNC 下不可用；本卡未改 `scripts/check.mjs`（TASK-009/030 若要加页面脚本断言可参考本卡 §1/§5 的 `node --check` + 禁用项 grep 口径；AC-50 已列 `plugins-ui/*/index.js` 可纳入语法组）。
- **无 ok 消息条**：§3.6/§4.2 未要求「生成成功」提示文案（C-2 ok 条 3s 自动消失）；本卡以卡片/摘要渲染为可见反馈，仅 warn 场景用 `.pl-msg.tone-warn`（因此本页无 `setTimeout`，destroy 无定时器清理项）。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-004） |
| 2026-12-19 | doing（实现完成，待主控/QA 验收） | prog-t07：新增 `plugins-ui/music-playlist/index.js`（561 行）+ 末尾追加 `public/styles.css` mp- 段（75 新增行）；`node --check`/import（§1）、CSS 配平与禁用项/选择器去重/类名对照（§2）、沙箱 3 实例 smoke 20/20（§3）、Fake DOM 行为烟测 142/142（§4）、禁用项 grep 无命中（§5）、静态走查（§6）全通过；验收条勾选 ②③，①（TASK-008 联调）④（浏览器测量）留 QA；发现与建议见上（G-13 后端 message 当前走固定串、顶层 truncated 胶囊落点、status 失败可生成恢复路径、未配置 warn 与 empty 同文案、M-6 展开动画重放、CSS 单列断点口径、manifest 未收录属 TASK-008） |
