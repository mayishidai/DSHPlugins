---
id: TASK-004
flow: FLOW-001-fastapi-plugins
name: music-playlist 插件（scan 纯模块 + 后端 + 路由）
depends: [TASK-003]
parallel_group: G2
phase: P0
status: done
owner: prog-t04
created: 2026-12-19
updated: 2026-12-19
---

# TASK-004：`music-playlist` 插件（scan 纯模块 + 后端 + `/api/music-playlist/*` 路由）

## 目标（做什么、做到什么程度）

按设计 §3.5 实现 `plugins/music-playlist/scan.mjs`（`scanPlaylists({root, options, deadline})` 纯异步函数，可离线单测、无测试后门）与 `plugins/music-playlist/index.mjs`（`listPlaylists/status/resolveDownload`，配置化 `musicRoot`/`downloadBaseUrl`/截断/超时/缓存）；在 `server.mjs` 追加 `/api/music-playlist/{playlists,download,status}` 3 条路由（含文件流与路径安全校验）。

## 验收标准（逐条自测并留证据）

- [x] AC-16 未配置/不存在：`musicRoot` 空 → 409 `MUSIC_ROOT_UNSET`；目录不存在 → 409 `MUSIC_ROOT_NOT_FOUND`；`status` 返回配置状态 ｜证据: 沙箱输出（§2-C1~C4）
- [x] AC-17 生成与结构兼容：fixture `{B目录/a.mp3,b.flac,note.txt},{A目录/c.mp3},{空目录/}` 返回歌单按 `zh-CN` 排序、空目录不生成、`totals` 正确、`name="<dir>歌单"`、`url=downloadBaseUrl+'?path='+encodeURIComponent(posix 相对路径)`、`audioExtensions` 过滤生效（`note.txt` 不进） ｜证据: 沙箱输出（§2-B1~B10）
- [x] AC-18 下载安全：合法相对路径 200 且 `Content-Type`/字节一致；`../../.env`、绝对路径、盘符、NUL、符号链接越界 → 400 `PATH_INVALID`/403 `PATH_OUTSIDE`/404 不等码；越界不读取 ｜证据: 沙箱输出（§2-D1~D16）；⚠️ 符号链接越界分支本机 UNC 共享盘无法创建 symlink/junction（EPERM），留待 Linux QA 复验（见发现与建议）
- [x] AC-19 截断与超时：`maxDirs=1`/`maxFilesPerDir=1` 截断语义与 `truncated` 正确；直接 import `scan.mjs` 传已过期 `deadline` → `{ok:false,error:{code:'SCAN_TIMEOUT'}}` 且无 `playlists`；传未过期 → `{ok:true}`；`server.mjs` 含 `SCAN_TIMEOUT` 分支 `json(res, 504` ｜证据: 沙箱输出（§2-E1~E2）+ 直连输出（§3）+ grep（§1）
- [x] 通用：`name:'music-playlist'`、`deps:[]`、`configSchema` 按 §3.5、`pluginConfig` 合并默认；无 console/setInterval/监听端口；错误信封统一（AC-5/AC-50/AC-55）；无持久化（不写 `data/music-playlist/`） ｜证据: 源码/输出（§1、§2-A/G/H、§4）

## touches-files（预计修改的文件——并行互斥检查依据）

- `plugins/music-playlist/scan.mjs`（新增）
- `plugins/music-playlist/index.mjs`（新增）
- `server.mjs`（仅追加 `/api/music-playlist/*` 路由段；不改既有段）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.5、§5 数值（`scanTimeoutMs`/`maxDirs`/`maxFilesPerDir`/`cacheTtlMs` 等）、§6 边界、§10。
- `scan.mjs` 在读取目录前、每子目录后、每文件 stat 前检查 `Date.now() > deadline`；目录遍历用 `fs/promises` 并 `await setImmediate()` 让出事件循环；不把 `deadline`/`clock` 暴露到 HTTP。
- 对齐 ESSENCE-006：目录即歌单/相对路径转 URL/结构兼容；原硬编码下载前缀不得照搬，全部走配置；下载用 `realpath` 前缀校验。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| —（依派发词不自行 commit） | `plugins/music-playlist/scan.mjs`（新增，165 行） | 纯异步 `scanPlaylists({root, options, deadline})`：目录即歌单、扩展名过滤/`localeCompare('zh-CN')` 排序、`maxDirs`/`maxFilesPerDir` 截断、`deadline` 超时返回 `SCAN_TIMEOUT`（无 `playlists` 键）、每个子目录间 `setImmediate` 让出事件循环；只 import `node:fs/promises` + `node:path`；不写盘/不联网 |
| —（同上） | `plugins/music-playlist/index.mjs`（新增，约 300 行） | 插件对象 `name:'music-playlist'`、`description`（≤120）、`version:'1.0.0'`、`deps:[]`、`configSchema` 8 字段；`setup(ctx)` 返回 `{listPlaylists, status, resolveDownload}`；每次 `pluginConfig(ctx,'music-playlist',configSchema)`；`musicRoot` 相对路径按 `ctx.ROOT` 解析；内存缓存 `cacheTtlMs`+`force`、`scannedAt` 严格递增；下载 `PATH_INVALID`/`MUSIC_ROOT_UNSET`/`MUSIC_ROOT_NOT_FOUND`/`PATH_OUTSIDE`/`NOT_FOUND` 校验（含 realpath 前缀）与 `Content-Type` 表；无持久化、仅 `ctx.log` |
| —（同上） | `server.mjs`（仅追加 6768–6851，共 84 行） | `/api/music-playlist/{playlists,download,status}` 3 条路由：缺位 503 `PLUGIN_UNAVAILABLE`；`SCAN_TIMEOUT` 分支 `json(res, 504`、`MUSIC_ROOT_*`→409；下载 400/403/404 映射 + `createReadStream`（走 `await import('node:fs')`，不改既有 import 行）流式返回（`Content-Type`/`Content-Length`/`Cache-Control: no-store`，流错误处理）；位于 `/api/` 404 兜底之前、port-panel 段之后 |
| —（同上） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-004-music-playlist.md` | 本卡回填（自测证据/变更/发现/状态日志） |

## 自测证据

环境：Windows 本机（UNC 共享盘），Node v22.23.2（`PATH=/c/Install/node-portable/node:$PATH`）；沙箱 `.tmp/session-2026-12-19/sandbox/`（`WORKBENCH_CONFIG`=config.json 副本、`WORKBENCH_DATA`/`WORKBENCH_TMP`/`HOME`/`TMPDIR`/`XDG_CACHE_HOME` 全部指向沙箱，`WORKBENCH_NO_AUTO_COMMIT=1`，随机端口起独立实例；沙箱内停用 notify/gold/gold-watch/price-alert/instabox 以隔离网络与定时器）。沙箱脚本/进程/临时文件已清理（`.tmp/session-2026-12-19/` 已删除）。

### 1. 静态检查

```
$ node --version                              → v22.23.2
$ node --check plugins/music-playlist/scan.mjs  → exit 0
$ node --check plugins/music-playlist/index.mjs → exit 0
$ node --check server.mjs                     → exit 0
$ grep -nE "console\.|setInterval\(|\.listen\(" plugins/music-playlist/*.mjs → NO_MATCH
$ git diff --numstat -- server.mjs            → 177  0  server.mjs
$ git diff -- server.mjs | grep -c "^-[^-]"   → 0（纯新增，零删除；177 行含 TASK-002/003 既有未提交段 + 本卡 6768–6851 共 84 行）
$ grep -n "SCAN_TIMEOUT" server.mjs           → 6783:        if (code === 'SCAN_TIMEOUT') return json(res, 504, { ok: false, error })
$ grep -n "json(res, 504" server.mjs          → 6783（同上，同一行）
$ grep -n "api/music-playlist" server.mjs     → 6768/6769/6773/6792/6828（playlists/download/status）
```

### 2. 沙箱 HTTP（selftest 52 项断言全绿：`SUMMARY passed=52 failed=0`）

**A. 插件装载与 schema**
- A1 `GET /api/plugins` → 200，`failed: []`；`music-playlist`：`status:"running"`、`enabled:true`；
- A2 `entry.schema.length === 8`（musicRoot/downloadBaseUrl/playlistSuffix/audioExtensions/maxDirs/maxFilesPerDir/scanTimeoutMs/cacheTtlMs）；
- A3 `maxDirs` schema：`default:200, min:1, max:2000`（其余字段默认值按 §3.5：`1000/10000`、`10000/60000`、`30000/600000`、`audioExtensions` 默认 `.mp3,.flac,.wav,.m4a,.aac,.ogg,.ape`）；
- A4 `GET /api/music-playlist/status`（正常配置）→ 200 `{ok:true, configured:true, exists:true, downloadBaseUrlSet:true, root:"<沙箱>/musicRoot"}`（`root` 为解析后的绝对路径）。

**B. AC-17 生成与结构**（fixture `musicRoot/{B目录/a.mp3,b.flac,note.txt},{A目录/c.mp3},{空目录/}`，`downloadBaseUrl=http://127.0.0.1:9/download`，配置落在沙箱 config.json 副本）
```json
200 {"ok":true,"playlists":[
  {"name":"A目录歌单","musics":[{"name":"c","url":"http://127.0.0.1:9/download?path=A%E7%9B%AE%E5%BD%95%2Fc.mp3"}],"truncated":false},
  {"name":"B目录歌单","musics":[
    {"name":"a","url":"http://127.0.0.1:9/download?path=B%E7%9B%AE%E5%BD%95%2Fa.mp3"},
    {"name":"b","url":"http://127.0.0.1:9/download?path=B%E7%9B%AE%E5%BD%95%2Fb.flac"}],"truncated":false}
 ],"totals":{"playlists":2,"tracks":3},"truncated":false,"scannedAt":1797678630373}
```
- B1 200 `ok:true`；B2 `playlists.length===2`（`空目录` 不生成歌单）；B3 顺序 `A目录歌单, B目录歌单`；
- B4 A目录 musics 1 条（`name:"c"`）+ url 精确匹配 `downloadBaseUrl + '?path=' + encodeURIComponent('A目录/c.mp3')`；
- B5 B目录 musics 只有 `a`/`b`（`note.txt` 被 `audioExtensions` 过滤）；B6 B目录 two 条顺序 a→b、`name` 为去扩展名文件名；
- B7 url 精确匹配 `encodeURIComponent('B目录/a.mp3')`（posix 相对路径）；B8 `totals={playlists:2,tracks:3}`；
- B9 `truncated:false`（顶层与歌单）；B10 `scannedAt` 为正整数（epoch ms）。

**F. 缓存 / refresh**
- F1 同一配置 TTL 内连续两次 `GET /api/music-playlist/playlists`（无 refresh）→ 两次 `scannedAt` 相同（`1797678630373` → `1797678630373`）；
- F2 `GET /api/music-playlist/playlists?refresh=1` → 重新扫描，`scannedAt` 严格递增（`1797678630373` → `1797678630460`）。

**C. AC-16 未配置 / 不存在（config.json 热改，无需重启）**
- C1 `musicRoot=""` → `GET /api/music-playlist/playlists` → 409 `{"ok":false,"error":{"code":"MUSIC_ROOT_UNSET","message":"musicRoot 未配置"}}`；
- C2 同时 `GET /api/music-playlist/status` → 200 `{"ok":true,"configured":false,"root":"","exists":false,"downloadBaseUrlSet":true}`；
- C3 `musicRoot=<sandbox>/no-such-dir` → `GET .../playlists` → 409 `{"ok":false,"error":{"code":"MUSIC_ROOT_NOT_FOUND",...}}`；
- C4 同时 `GET .../status` → 200 `{"ok":true,"configured":true,"root":"<sandbox>/no-such-dir","exists":false,"downloadBaseUrlSet":true}`（`configured`=musicRoot 非空；`exists` 单独判目录存在，见发现与建议）。

**D. AC-18 下载安全**（越界哨兵文件 `<session>/outside/secret.mp3` 内容 `SENTINEL_OUTSIDE_FLOW001_TASK004`，各拒绝响应体均不含哨兵）
- D1 `path=encodeURIComponent('B目录/a.mp3')` → 200，`Content-Type: audio/mpeg`，`Cache-Control: no-store`，响应字节 7 bytes 与源文件一致；
- D2 `path=encodeURIComponent('B目录/b.flac')` → 200，`Content-Type: audio/flac`，字节一致；
- D3 空 `path=` → 400 `PATH_INVALID`；D4 缺 `path` → 400 `PATH_INVALID`；
- D5 `path=encodeURIComponent('../../.env')` → 400 `PATH_INVALID`；
- D6 `path=%2e%2e%2f%2e%2e%2f.env`（编码穿越）→ 400 `PATH_INVALID`；
- D7 `path=%252e%252e%252f.env`（双重编码）→ 400 `PATH_INVALID`；
- D8 `path=encodeURIComponent('/etc/passwd')` → 400 `PATH_INVALID`；
- D9 `path=encodeURIComponent('C:\Windows\win.ini')` → 400 `PATH_INVALID`；
- D10 含明文 NUL → 400 `PATH_INVALID`；D11 `path=B%E7%9B%AE%E5%BD%95%2Fa.mp3%00.txt`（编码 NUL）→ 400 `PATH_INVALID`；
- D12 `path=%E0%A4%A`（非法编码）→ 400 `PATH_INVALID`；
- D13 `path=encodeURIComponent('B目录/zzz.mp3')`（不存在）→ 404 `NOT_FOUND`；
- D14 ⚠️ 符号链接越界（`B目录/link-out.mp3` → 外部哨兵文件 / 目录 junction 回退）：本机 UNC 共享盘 `symlinkSync` 报 `EPERM`（文件 symlink 与 junction 均 EPERM，SMB 不支持 reparse point），**本机无法构造，已跳过**；代码路径（`stat(candidate)` 成功后 `realpath(candidate)` 不在 `realpath(root)+sep` 前缀内 → `PATH_OUTSIDE` 403）走查确认，留待 Linux 沙箱 QA 复验；
- D15 `POST /api/music-playlist/download?...`（只允许 GET）→ 404 `{"ok":false,"error":{"code":"NOT_FOUND",...}}`；
- D16 `musicRoot=""` 时下载合法相对路径 → 400 `{"ok":false,"error":{"code":"MUSIC_ROOT_UNSET",...}}`。

**E. AC-19 截断（HTTP）**
- E1 `maxDirs=1`（`cacheTtlMs=0` 强刷）→ 200 `{"playlists":[{"name":"A目录歌单",...1 首}],"truncated":true,"totals":{"playlists":1,"tracks":1}}`（截断后 `playlists.length===1`、顶层 `truncated===true`）；
- E2 `maxFilesPerDir=1`（`maxDirs=200`）→ 200，`B目录歌单.musics.length===1`（`a`）、该歌单 `truncated===true`、顶层 `truncated===true`、`totals={playlists:2,tracks:2}`（截断后计数）；`A目录歌单` 不受影响（`truncated:false`）。

**G. 其他**
- G1 `GET /api/music-playlist/nope` → 404 `{"ok":false,"error":{"code":"NOT_FOUND","message":"未知接口: /api/music-playlist/nope"}}`（AC-55 错误信封含 `error.code`）；
- G2 沙箱 `data/music-playlist` 未创建（无持久化；本次沙箱 `data/` 下无该目录）。

### 3. 直连 `scan.mjs` 单测（`import(scan.mjs)`，与 HTTP 同一进程外脚本）
```
scanPlaylists({root:<fixture>, options:{playlistSuffix:'歌单',audioExtensions:'.mp3,.flac,.wav,.m4a,.aac,.ogg,.ape',maxDirs:200,maxFilesPerDir:1000,downloadBaseUrl:'http://127.0.0.1:9/download'}, deadline: Date.now()-1})
  → {"ok":false,"error":{"code":"SCAN_TIMEOUT","message":"歌单扫描超时"}}（无 playlists 键）
同参数 deadline: Date.now()+60000
  → ok:true，playlists 2 个，totals {playlists:2, tracks:3}
root:'' → MUSIC_ROOT_UNSET；root:<不存在> → MUSIC_ROOT_NOT_FOUND
audioExtensions:''（空）→ B目录歌单收 3 个普通文件 ["a","b","note"]（空=收全部普通文件）
audioExtensions:'.MP3'（大小写）→ 命中 a.mp3，totals {playlists:2, tracks:2}
```

### 4. AC-4 插件缺位（实例 2：随机端口，独立 sandbox-disabled；沙箱 config `plugins['music-playlist'].enabled=false`）
```
GET /api/music-playlist/playlists → 503 {"ok":false,"error":{"code":"PLUGIN_UNAVAILABLE","message":"music-playlist 插件未装载"}}
GET /api/music-playlist/status    → 503 同上
GET /api/music-playlist/download?path=... → 503 同上
GET /api/plugins → failed: []；music-playlist: enabled:false, running:false, status:"disabled"
```

### 5. 离线冒烟（非门禁，仅回归对照）
`node scripts/check.mjs --offline`（TMPDIR 指向 `.tmp/session-2026-12-19/tmpcheck`）→ `115/141 通过（离线模式）`，exit=1。失败全为既有 UNC/Windows 环境问题（`lib/*.mjs 可导入 — Invalid module "\\192.168.100.3\..." is not a valid package name`、项目根/模型源 EPERM、`/etc` 路径假定等），**无 music-playlist 相关失败**；新增 1 条 `PASS 语法 plugins/music-playlist/index.mjs`；插件装载 `failed: []`、无 `plugin setup failed` 日志。未改任何既有断言。

### 6. 清理与边界自检
- `.tmp/session-2026-12-19/` 整体删除；测试子进程已退出（`ps -W` 无残留 node server）；`git status --short`：本卡新增仅 `?? plugins/music-playlist/`，修改仅 `server.mjs`（纯追加，含 TASK-002/003 既有未提交段）；真实 `data/` 无本卡改动；`plugins-ui/port-manager/` 等为并行卡产物，非本卡。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 1h（单次会话：读设计/既有插件 → 实现 scan/index/路由 → 沙箱 selftest 52 项 + 直连单测 → 离线对照 → 回填）

## 发现与建议（卡外问题登记处，不顺手修）

- **`maxDirs` 语义（CLDR zh-CN 排序差异，TASK-009/QA 请对齐）**：Node 22 的 `localeCompare('zh-CN')` 实测把汉字排在拉丁字母之前（`['A目录','B目录','空目录']` → `['空目录','A目录','B目录']`；`'空目录'.localeCompare('A目录','zh-CN') === -1`）。若严格「目录排序后先切片 `maxDirs` 再跳过空目录」，AC-17 fixture 下 `maxDirs=1` 会选中 `空目录` → `playlists.length===0`，与 AC-19 断言 `playlists.length===1` 冲突。实现取「`maxDirs` 限额只计真正产出歌单的非空目录，空目录不占名额；后续再有非空目录时置 `truncated:true`」——AC-17/AC-19 同时成立（E1/E2）。请 TASK-009/QA 按此对齐；若设计本意是「先按目录数切片」，需要同步修正 AC-19 fixture 或断言。
- **`status().configured` 语义**：实现为 `configured = musicRoot 非空`、`exists = musicRoot 目录存在`、`downloadBaseUrlSet = downloadBaseUrl 非空`（三者正交）。因此「配置了 musicRoot 但目录不存在」时 status 是 `configured:true, exists:false`（AC-16 的 `configured:false, exists:false` 对应 `musicRoot` 为空场景，已验 C2）。若前端/TASK-007 期望 configured 表示「可扫描」，需另行对齐。
- **`path` 解码与二次解码**：路由用 `url.searchParams.get('path')`（已解码一次）传给 `resolveDownload`；插件内仅在字符串仍含 `%` 时再 `decodeURIComponent` 一次（正常路径幂等；直接调用传 `%2e%2e%2f` 与双重编码 `%252e...` 均被拒，D6/D7 已验；非法编码 → `PATH_INVALID`，D12）。已知边界：真实文件名含字面 `%XX` 序列（如 `100%20.mp3`）会被二次解码误判——如需支持，建议后续在路由改传原始 query 值、插件只解一次。
- **`Content-Type` 取值（TASK-007/QA 对齐）**：`.mp3→audio/mpeg`、`.flac→audio/flac`、`.wav→audio/wav`、`.m4a→audio/mp4`、`.aac→audio/aac`、`.ogg→audio/ogg`、`.ape→audio/x-ape`、兜底 `application/octet-stream`。下载响应含 `Content-Type`/`Content-Length`/`Cache-Control: no-store`，未加 `Content-Disposition`（设计未要求）。
- **符号链接越界本机不可验**：UNC 共享盘对 symlink/junction 均返回 EPERM，AC-18 的 `PATH_OUTSIDE` 分支仅完成代码走查（stat → realpath → 与 `realpath(musicRoot)+sep` 前缀比较，Windows 下大小写不敏感比较）；建议 QA 在 Linux 沙箱补测（含 `musicRoot` 外 symlink 文件 → 403 且不读取）。
- **空子目录歌单**：`空目录` 不生成歌单（B2）；`scan.mjs` 对不存在的 `root` 先判 `MUSIC_ROOT_NOT_FOUND` 再判超时（避免把配置错误报成 `SCAN_TIMEOUT`）。
- **流式下载的 `createReadStream`**：为保持 `server.mjs` 零改既有行（`git diff` 纯新增），路由内用 `await import('node:fs')` 取 `createReadStream`，未改既有顶部 import 行；流 `error` 时未发头回 500 JSON、已发头 `res.destroy()`，`res` 关闭时销毁流。
- **离线对照**：`node scripts/check.mjs --offline` 115/141（失败全为 UNC/Windows 既有环境问题，详见 §5）；本卡未改 `scripts/check.mjs`，建议 TASK-009 将 AC-16~19 断言（含直接 import `scan.mjs` 的超时用例）补入。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-003：server.mjs 串行） |
| 2026-12-19 | doing（主控置） → done（实现完成，待主控流转） | prog-t04：新增 `plugins/music-playlist/scan.mjs` + `index.mjs`，`server.mjs` 追加 `/api/music-playlist/*`（6768–6851，纯新增 84 行）；沙箱 HTTP 52 项 + 直连 scan 单测全绿，AC-4 503、AC-16/17/18/19 验证；符号链接越界因 UNC EPERM 留待 Linux 复验；证据见上 |
