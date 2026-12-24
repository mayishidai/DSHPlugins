---
id: TASK-008
flow: FLOW-001-fastapi-plugins
name: P0 导航与清单整合
depends: [TASK-005, TASK-006, TASK-007]
parallel_group: G4
phase: P0
status: done
owner: prog-t08
created: 2026-12-19
updated: 2026-12-19
---

# TASK-008：P0 导航与清单整合（manifest + app.js）

## 目标（做什么、做到什么程度）

在 `plugins-ui/manifest.json` 追加 `port-manager`/`port-panel`/`music-playlist` 三个 page path；在 `public/app.js` 的 `HUBS` 的 `system.tabs` 追加 3 个 `kind:'page'` 切页（端口转发 / 端口占用 / 歌单，文案按设计 §4.1），`LEGACY_ROUTES` 追加 `#/port-manager`、`#/port-panel`、`#/music-playlist` → `system/<id>` 重定向；不改既有 11 页与其他 hub。

## 验收标准（逐条自测并留证据）

- [x] `plugins-ui/manifest.json` 含 3 个新 path，既有项不变且 JSON 合法 ｜证据: 校验输出
- [x] `public/app.js` 导航出现 3 个 system 切页，访问 `#/system/port-manager`/`#/system/port-panel`/`#/system/music-playlist` 与旧路由 `#/port-manager` 等均正确挂载对应页面插件；既有路由/导航不回归 ｜证据: 浏览器走查/命令输出（AC-46）
- [x] `node --check public/app.js` 通过；不改变后端/接口/依赖（AC-3/AC-50） ｜证据: 命令输出

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/manifest.json`
- `public/app.js`（仅追加 system.tabs 3 项与 LEGACY_ROUTES 3 条）

## 实现要点（执行者自由记录）

- 设计依据：§3.2 第 12 条、§4.1。注意 `public/app.js` 为共享文件，本卡独占（依赖链保证）；只做目标区域追加，不重排。
- `gp` 入口不进 HUBS（P4 TASK-028 只加 manifest 走侧栏兜底）；`password-manager` 切页由 TASK-019 追加。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未自行 commit（派发词未授权，commit 策略 auto 由主控/工作台处理） | `plugins-ui/manifest.json` | `pages` 末尾追加 `port-manager` / `port-panel` / `music-playlist` 3 项（11 → 14），既有 11 项与顺序不变 |
| 同上 | `public/app.js` | `HUBS.system.tabs` 末尾（「设置」之后）追加 3 个 `kind:'page'` 切页（端口转发 / 端口占用 / 歌单）；`LEGACY_ROUTES` 末尾追加 `'port-manager'→'system/port-manager'`、`'port-panel'→'system/port-panel'`、`'music-playlist'→'system/music-playlist'`；纯新增行（+6/-0），无重排、无其它改动 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-008-p0-navigation.md` | 本卡回填 |

## 自测证据

**1. 语法与清单合法性（本地 Node v22.23.2）**

```
$ node --check public/app.js
NODE_CHECK_OK
$ node -e "const fs=require('fs');const m=JSON.parse(fs.readFileSync('plugins-ui/manifest.json','utf8'));const paths=m.pages.map(p=>p.path);console.log('count='+paths.length);console.log(paths.join(','));"
count=14
desktop,learn,integrations,nas,skills,plugins,life,xiaozhi,settings,lifeclock,arcade,port-manager,port-panel,music-playlist
$ node --check plugins-ui/{port-manager,port-panel,music-playlist}/index.js
PLUGIN_SYNTAX_OK
```

**2. diff 自检（只新增行，既有项零改动）**

```
$ git diff --stat -- public/app.js plugins-ui/manifest.json
 plugins-ui/manifest.json | 9 +++++++++
 public/app.js            | 6 ++++++
 2 files changed, 15 insertions(+)

# public/app.js hunk 1（HUBS.system.tabs，settings 之后）：
+      { id: 'port-manager', name: '端口转发', kind: 'page' },
+      { id: 'port-panel', name: '端口占用', kind: 'page' },
+      { id: 'music-playlist', name: '歌单', kind: 'page' },
# public/app.js hunk 2（LEGACY_ROUTES，settings 之后）：
+  'port-manager': 'system/port-manager',
+  'port-panel': 'system/port-panel',
+  'music-playlist': 'system/music-playlist',
# manifest：arcade 之后追加 {port-manager}{port-panel}{music-playlist}；无任何删除行（15 insertions, 0 deletions）
```

**3. 沙箱实例（`.tmp/session-2026-12-19/task-008/`，已清理；`WORKBENCH_CONFIG`/`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME`/`TMPDIR`/`XDG_CACHE_HOME` 均指向沙箱子目录，`WORKBENCH_NO_AUTO_COMMIT=1`，`node server.mjs --host 127.0.0.1 --port 38917`）**

- 启动日志：`framework phase ready loaded:21 failed:0`（含 `port-manager` / `port-panel` / `music-playlist` 装载成功），`工作台已启动: http://127.0.0.1:38917`。
- `GET /ui/manifest.json` → HTTP 200，JSON 含既有 11 + `port-manager`/`port-panel`/`music-playlist`（共 14 项）。
- `GET /ui/port-manager/index.js` → HTTP 200（32456 B）；`/ui/port-panel/index.js` → 200（17762 B）；`/ui/music-playlist/index.js` → 200（20638 B）；既有 11 页 `/ui/<path>/index.js` 逐项 200。
- `GET /` → 200；`GET /app.js` → 200（122112 B），下发源码含第 74-76 行 `{ id: 'port-manager', name: '端口转发' … }` 等 3 切页与第 95-97 行 3 条 `LEGACY_ROUTES` 映射；`GET /ui/../server.mjs`（`--path-as-is`）→ 404（AC-46 越界仍拦）。
- 路由行为验证：沙箱内写一次性脚本从**实际下发的 `/app.js`** 抽取 `HUBS`、`LEGACY_ROUTES`、`canonicalRoute` 源码在 vm 中以真实函数执行（`history.replaceState` 桩记录重定向），按 `renderHub`/`hubTabVisible` 同逻辑求活动切页（`getUiPage` 以 manifest 14 项为页面表）。结果 `RESULT: ALL PASS`（20 项）：
  - `system.tabs` = `integrations,nas,skills,plugins,settings,port-manager,port-panel,music-playlist`，后 3 项 `name/kind` 为 `端口转发/端口占用/歌单` + `page`；
  - `#/system/port-manager|port-panel|music-playlist` 直开：`head=system`、`hubTab=<id>`、无重定向；
  - 旧路由 `#/port-manager|port-panel|music-playlist`：重定向到 `#/system/<id>` 且 `hubTab=<id>`；
  - 既有回归样本 `#/`、`#/desktop`、`#/integrations`、`#/nas`、`#/skills`、`#/plugins`、`#/settings`、`#/xiaozhi`、`#/arcade`、`#/lifeclock` 解析与重定向结果均与改动前一致；`LEGACY_ROUTES` 共 15 条（既有 12 + 新 3），manifest 共 14 项且既有 11 项仍在。
- 说明：未用真实浏览器点按（共享盘环境无浏览器自动化依赖），以「下发源码 + 真实 `canonicalRoute` 执行 + manifest 页面表 + `/ui/*` 200」组合覆盖 AC-46 的路由/挂载面；未跑 `npm run check:offline`（派发词注明 UNC 不可用）。既有 `scripts/check.mjs` 相关断言静态核对仍成立（`const HUBS`、`function renderHub`、`LEGACY_ROUTES` 均在；manifest `pagePaths` 仍含 `settings`、仍不含 `weixin`/`conversations`）。

**4. 清理与工作区自检**

- `rm -rf .tmp/session-2026-12-19/task-008` 已执行（沙箱及其临时脚本/校验输出已删除）。
- 沙箱进程已停（监听 38917 的 PID 15404 已结束）。
- `git status --porcelain -- public/app.js plugins-ui/manifest.json .tmp` 仅 `M plugins-ui/manifest.json`、`M public/app.js`；其余脏改动（`.gitignore`、`.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`public/styles.css`、`server.mjs`、其它任务未跟踪目录）均为本卡前既有，未夹带。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.3d/0.5d ；实际：约 0.5h（读码对齐 HUBS/LEGACY_ROUTES/renderHub/`ui-plugins.js` + 2 处追加 + 沙箱与路由仿真验证 + 回填）

## 发现与建议（卡外问题登记处，不顺手修）

- `plugins-ui/port-manager/index.js` 导出 `title:'端口转发'`、`navTitle:'端口'`；`navTitle` 只在页面未归入任何 hub 时的侧栏兜底入口使用（`public/app.js` `renderChrome`），本卡把 3 页归入 `system.tabs` 后侧栏不再出现兜底项，属预期行为（页面插件本身未改，符合 touches-files）。
- AC-46 还要求 `password-manager` 切页与 `gp` 独立入口，按拆单分别由 TASK-019（切页）/ TASK-028（manifest + `#/gp` 直开）补齐；本卡只落 P0 三页，验收时 `system.tabs` 应为 9 项、`LEGACY_ROUTES` 应为 16 条、manifest 为 16 项（14 + password-manager + gp）。
- 建议 TASK-019/TASK-028 落地后在 QA 阶段补一次真实浏览器走查（点击切页 + 打开 `#/port-manager` 看地址栏替换为 `#/system/port-manager` 且「端口转发」切页高亮），本卡只留下发源码 + 路由函数执行的命令级证据。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-005/006/007） |
| 2026-12-19 | doing → 完成（待主控收口置 done） | prog-t08：manifest +3 path、app.js HUBS/LEGACY_ROUTES 各 +3（纯新增 +15/-0）；`node --check` 通过；沙箱 HTTP 200 + 路由仿真 20 项 ALL PASS；沙箱已清理，工作区仅含本卡 2 文件改动 |
