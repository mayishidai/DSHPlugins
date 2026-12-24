---
id: TASK-019
flow: FLOW-001-fastapi-plugins
name: P2 导航与清单整合（password-manager 页）
depends: [TASK-018]
parallel_group: G11
phase: P2
status: done
owner: prog-t19
created: 2026-12-19
updated: 2026-12-19
---

# TASK-019：P2 导航与清单整合（password-manager 页）

## 目标（做什么、做到什么程度）

在 `plugins-ui/manifest.json` 追加 `{ "path": "password-manager" }`；在 `public/app.js` 的 `HUBS` 的 `system.tabs` 追加 1 个 `kind:'page'` 切页（密码库）与 `LEGACY_ROUTES` 追加 `#/password-manager` → `system/password-manager` 重定向；不改既有导航项、其它 hub 与 P0 已有 3 个切页。

## 验收标准（逐条自测并留证据）

- [x] `plugins-ui/manifest.json` 含 4 个新 path（P0 三项 + `password-manager`），JSON 合法且既有项不变 ｜证据: 见「自测证据」§1/§2/§3（count=15、既有 14 项与顺序不变、`GET /ui/manifest.json` 200 且与本地字节一致）
- [x] `#/system/password-manager` 与旧路由 `#/password-manager` 均可挂载页面插件；既有路由/导航不回归（AC-46） ｜证据: 见「自测证据」§3（`/ui/password-manager/index.js` 200；下发 `/app.js` 抽取 `HUBS`/`LEGACY_ROUTES`/`canonicalRoute` 在 vm 执行，42/42 PASS：直开与旧路由均落到 `system/password-manager`、21 条既有路由回归一致）
- [x] `node --check public/app.js` 通过；不改后端/接口/依赖（AC-50/AC-3） ｜证据: 见「自测证据」§1（`NODE_CHECK_OK`）；本卡仅改 `plugins-ui/manifest.json` 与 `public/app.js` 两个前端文件，未动后端/接口/依赖

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins-ui/manifest.json`
- `public/app.js`（仅追加 system.tabs 1 项与 LEGACY_ROUTES 1 条）

## 实现要点（执行者自由记录）

- 设计依据：§3.2 第 12 条、§4.1。`public/app.js` 为共享文件，本卡独占（串行链保证）；只做目标区域追加，不重排。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未自行 commit（派发词未授权；commit 策略 auto 由主控/工作台处理） | `plugins-ui/manifest.json` | `pages` 末尾追加 `{"path":"password-manager"}`（14 → 15 项），既有 14 项与顺序不变；相对本卡前状态 +3 行 / -0；未加 `gp`（归 TASK-028） |
| 同上 | `public/app.js` | `HUBS.system.tabs` 末尾（「歌单」之后）追加 `{ id: 'password-manager', name: '密码库', kind: 'page' }`（8 → 9 项）；`LEGACY_ROUTES` 末尾追加 `'password-manager': 'system/password-manager'`（15 → 16 条）；只追加 2 行（+2/-0），无重排、无既有逻辑改动 |
| 同上 | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-019-p2-navigation.md` | 本卡回填（验收勾选、变更表、自测证据、耗时、发现、状态日志） |

## 自测证据

**1. 语法与清单合法性（本地 Node v22.23.2，`export PATH="/c/Install/node-portable/node:$PATH"`）**

```
$ node --check public/app.js
NODE_CHECK_OK
$ node -e "const fs=require('fs');const m=JSON.parse(fs.readFileSync('plugins-ui/manifest.json','utf8'));const paths=m.pages.map(p=>p.path);console.log('count='+paths.length);console.log('has_password_manager='+paths.includes('password-manager'));console.log(paths.join(','));"
count=15
has_password_manager=true
desktop,learn,integrations,nas,skills,plugins,life,xiaozhi,settings,lifeclock,arcade,port-manager,port-panel,music-playlist,password-manager
```

**2. diff 自检（只追加目标数组，0 删除/无重排）**

```
$ git diff --numstat -- public/app.js plugins-ui/manifest.json
12      0       plugins-ui/manifest.json
8       0       public/app.js
# 说明：工作区含 TASK-008 未提交改动（本卡开工前已核实：manifest +9/-0、app.js +6/-0，共 15 insertions）；
# 本卡落盘后为 manifest +12/-0、app.js +8/-0（20 insertions），即本卡增量 = manifest +3 行、app.js +2 行，0 删除。
$ git diff -- public/app.js plugins-ui/manifest.json
# manifest：唯一 hunk 在 arcade 之后；新增内容末尾为
+    },
+    {
+      "path": "password-manager"
     }
# public/app.js hunk 1（HUBS.system.tabs，music-playlist 之后）：
+      { id: 'password-manager', name: '密码库', kind: 'page' },
# public/app.js hunk 2（LEGACY_ROUTES，music-playlist 之后）：
+  'password-manager': 'system/password-manager',
# 全部为新增行，无重排、无既有项改动
```

**3. 沙箱实例（`.tmp/session-2026-12-19/task-019/`，已清理；`WORKBENCH_CONFIG`/`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME`/`TMPDIR`/`XDG_CACHE_HOME` 均指向沙箱子目录，`WORKBENCH_NO_AUTO_COMMIT=1`，`node server.mjs --host 127.0.0.1 --port 38941`）**

- 启动日志：`framework phase ready loaded:24 failed:0 skipped:0`，`工作台已启动: http://127.0.0.1:38941`。
- 验证脚本（一次性，置于沙箱子目录、随后随沙箱清理）做两层检查，最终 `RESULT: ALL PASS (42/42)`：
  - HTTP 资源层（11 项）：`GET /ui/manifest.json` → 200，下发内容与本地 `plugins-ui/manifest.json` 字节一致，count=15、末尾 `password-manager`、既有 14 项顺序不变；`GET /ui/password-manager/index.js` → 200（57320 B）；全部 15 个 `/ui/<path>/index.js` → 200（15/15）；`GET /ui/../server.mjs`（`http.request` 不规范化路径）→ 404（AC-46 越界仍拦）；`GET /app.js` → 200（122230 B）且含密码库切页行与 `LEGACY_ROUTES` 映射行。
  - 路由行为层（31 项，沿用 TASK-008 方式）：从**实际下发 `/app.js`** 用括号配平抽取 `const HUBS`、`const LEGACY_ROUTES`、`function canonicalRoute()` 源码，在 vm 中以真实函数执行（`location.hash`/`history.replaceState` 桩记录重定向），按 `route()`/`hubTabVisible` 同逻辑以 manifest 15 项为页面表求活动切页：
    - `system.tabs` 共 9 项 = `integrations,nas,skills,plugins,settings,port-manager,port-panel,music-playlist,password-manager`；第 9 项为 `{"id":"password-manager","name":"密码库","kind":"page"}` 且 `hubTabVisible` 为 true；全部 hub 的 `kind:'page'` 切页均可见。
    - `#/system/password-manager` 直开：`head=system`、`sub=password-manager`、`hubTab=password-manager`、无 `replaceState`。
    - 旧路由 `#/password-manager`：`replaceState('#/system/password-manager')`，`head=system`、`hubTab=password-manager`。
    - `LEGACY_ROUTES` 共 16 条（既有 12 + 新 4），`port-manager`/`port-panel`/`music-playlist`/`password-manager` → `system/<id>` 均正确。
    - 既有路由回归 20 个样本全部与改动前一致：`#/`、`#/home/overview`、`#/desktop`、`#/edu`、`#/daily`、`#/lifeclock`、`#/arcade`、`#/xiaozhi`、`#/integrations`、`#/nas`、`#/skills`、`#/plugins`、`#/settings`、`#/port-manager`、`#/port-panel`、`#/music-playlist`、`#/system/port-manager`、`#/system/music-playlist`、`#/apps/projects`、`#/weixin`、`#/conversations`（其中 `#/edu` 的 `hubTab=''` 属既有行为：`learn` 不是 HUBS 成员而是页面插件；首跑因脚本把期望写成 `edu` 计 1 项 FAIL，修正期望后重跑 42/42——失败属验证脚本期望错误，非代码回归）。
- 说明：未用真实浏览器点按（共享盘环境无浏览器自动化依赖），以「下发源码 + 真实 `canonicalRoute` 执行 + manifest 页面表 + `/ui/*` 200」组合覆盖 AC-46 路由/挂载面；未跑 `npm run check:offline`（派发词注明 UNC 不可用）；静态核对 `scripts/check.mjs` 相关断言（`const HUBS`/`function renderHub`/`LEGACY_ROUTES`；`pagePaths` 仅做 `includes` 断言，无计数/全等断言）不被本卡新增项破坏。

**4. 清理与工作区自检**

- 沙箱进程已停（后台任务 `fJ1wMT` 终止，`netstat` 端口 38941 仅剩 TIME_WAIT，无监听）；`rm -rf .tmp/session-2026-12-19/task-019` 已执行（`.tmp/session-2026-12-19/` 为空目录，未删他人目录）。
- `git status --porcelain` 中与本卡相关文件仅 `plugins-ui/manifest.json`、`public/app.js`（均已 `M`）与本卡任务文件；其余脏改动（`.env`、`.gitignore`、`.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`config.json`、`public/styles.css`、`scripts/check.mjs`、`server.mjs`、`data/port-manager/`、`plugins*/` 等）均为本卡开工前既有，未夹带、未提交。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.2d/0.5d ；实际：约 0.4h（一次性子代理单会话：读 AGENTS/CONFIG/prog/LESSON-009/任务卡/美术 §3.1/设计 §3.2-12、§4.1、AC-46/参考 TASK-008 证据格式 ~15min；2 文件 3 处追加 + 语法/清单/diff 校验 ~5min；沙箱搭建 + vm 路由验证脚本 42 项 + 调试 ~15min；回填与清理 ~5min）

## 发现与建议（卡外问题登记处，不顺手修）

- `.tmp/session-2026-12-19/` 目录为本会话共享目录，本卡只清理了自己的 `task-019/` 子目录，空目录保留。
- TASK-008 卡「发现与建议」预判验收口径：`system.tabs` 9 项、`LEGACY_ROUTES` 16 条、manifest 16 项（14 + `password-manager` + `gp`）。本卡落地后实际为 tabs 9 项、`LEGACY_ROUTES` 16 条、manifest 15 项；剩余 `gp`（manifest 第 16 项 + 侧栏兜底入口，不改 `app.js`）归 TASK-028，符合拆单。
- `public/app.js` 顶部 HUBS 注释（第 39 行 `system 系统：集成 / NAS / 技能库 / 插件 / 设置`）未随新切页更新——TASK-008 亦未改，属既有注释滞后，不在本卡 touches 范围（仅追加数组项），留待后续文档/注释整理卡决定是否同步。
- AC-46 的浏览器级走查（点击「密码库」切页、打开 `#/password-manager` 看地址栏替换与切页高亮）仍建议在 QA 阶段补真实浏览器实测；本卡只留下发源码 + 路由函数执行的命令级证据。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-018） |
| 2026-12-19 | doing → 完成（待主控收口置 done） | prog-t19：manifest +1 path（14→15）、app.js system.tabs +1（8→9）与 LEGACY_ROUTES +1（15→16），纯追加（本卡增量 +3/+2 行，0 删除）；`node --check` 通过；沙箱 HTTP 200 + vm 路由验证 42/42 ALL PASS；沙箱已清理，工作区仅含本卡 2 文件改动 |
