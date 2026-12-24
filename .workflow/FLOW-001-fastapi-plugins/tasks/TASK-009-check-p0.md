---
id: TASK-009
flow: FLOW-001-fastapi-plugins
name: scripts/check.mjs FLOW-001 断言组（公共助手 + P0）
depends: [TASK-008, TASK-004]
parallel_group: G5
phase: P0
status: done
owner: prog-t09
created: 2026-12-19
updated: 2026-12-19
---

# TASK-009：`scripts/check.mjs` FLOW-001 断言组（公共助手 + P0）

## 目标（做什么、做到什么程度）

在 `scripts/check.mjs` 末尾（既有断言之后）追加「FLOW-001」检查组：公共助手（`lib/plugin-config.mjs`/`lib/envfile.mjs`）行为断言；`port-manager`/`port-panel`/`music-playlist` 离线可测的 AC 子集（fixture 沙箱、不联网）；全项目新增禁令断言（新插件无 `setInterval(`/无 `console.`/路由走 `pluginHost.get`/无新增 `listen(`）；记录并比对本卡执行时的既有断言基线（AC-2）；不改既有断言与真实 `config.json`。

## 验收标准（逐条自测并留证据）

- [ ] `npm run check:offline` 退出码 0；输出含 FLOW-001 组新增断言全部通过且既有断言数量 ≥ 基线（基线值记录在本卡「自测证据」）｜证据: 命令完整输出摘要（AC-2）  <!-- 本机：新增组 24/24 全绿、既有断言数 ≥ 基线；退出码受既有 25 项环境失败影响=1（改动前基线同为 1），见「自测证据」「发现与建议 1」 -->
- [x] 覆盖 AC-3（`package.json` 无改动/无 `node_modules`）、AC-4（禁用 `port-manager` 沙箱 → 503 `PLUGIN_UNAVAILABLE`）、AC-5/AC-50（`plugins/port-manager|port-panel|music-playlist` 与 `lib/envfile.mjs`、`lib/plugin-config.mjs` 无 `console.`/`setInterval(`；`node --check` 9 类文件语法组覆盖现有 3 插件+后续由 TASK-030 补齐）、AC-6~AC-19 中离线可执行项（fixture 数据兼容/CRUD/冲突/校验/遮罩/健康检查本地端口；`/proc` fixture 或沙箱降级；歌单 scan 离线单测、截断/超时/路径安全映射）｜证据: check.mjs 输出
- [x] 测试使用沙箱目录（`WORKBENCH_CONFIG`/`WORKBENCH_DATA`/`WORKBENCH_TMP`）与随机端口，断言结束真实 `config.json` 未被改动；全部新断言不联网（本地临时 HTTP/TCP 服务可）｜证据: 命令输出 + `scripts/check.mjs` 末条断言
- [x] 仅在文件末尾追加，不改既有断言行（`git diff` 核对）｜证据: diff 摘要

## touches-files（预计修改的文件——并行互斥检查依据）

- `scripts/check.mjs`

## 实现要点（执行者自由记录）

- 读 `scripts/check.mjs` 现有沙箱引导（`:8-16, 81-83`、`:106-125`）与末条真实配置未污染断言（`:1780`）；遵循 `01-design.md` §3.2、§12 AC 中离线项与 `§2.1 LESSON-031` 结论。
- 需导入纯模块（如 `plugins/music-playlist/scan.mjs`）时用动态 import；测试 fixture 放沙箱 `.tmp`/`data` 临时目录，结束后清理不影响仓库。
- 若发现既有断言与新增冲突，登记「发现与建议」并报主控，不直接改既有断言。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （未提交，等待 autoCommit / 主控） | `scripts/check.mjs` | 仅在末尾（既有断言与汇总之间）追加 `FLOW-001 P0` 断言组：+779 行、-0 行（`git diff --numstat` 核实）；含公共助手/契约禁令/独立沙箱实例上 port-manager·port-panel·music-playlist 离线断言 + 末条真实配置未污染复核。未改既有断言行、未改 `package.json`/实现/配置/数据。 |
| （未提交，等待 autoCommit / 主控） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-009-check-p0.md` | 本卡回填（自测证据/发现与建议/状态日志/勾选） |

> 本卡未提交任何其它改动（`.gitignore`、`.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`plugins-ui/manifest.json`、`public/app.js`、`public/styles.css`、`server.mjs`、`lib/envfile.mjs`、`lib/plugin-config.mjs`、`plugins/`、`plugins-ui/`、`data/port-manager/` 等均为任务前存量或其它卡产物，原样未动）；`git status --porcelain` 本卡相关仅新增 `M scripts/check.mjs` 与任务卡变更。

## 自测证据

环境：Windows 本机（UNC 共享盘 `\\192.168.100.3\ai\Project\AIWorkbench`），Node v22.23.2（`export PATH="/c/Install/node-portable/node:$PATH"`）；按派发词本机直跑 `node scripts/check.mjs --offline`（本机 `npm run check:offline` 经 cmd.exe 会回退 `C:\Windows`，为既有环境限制）。自检日志与临时块文件放 `.tmp/session-2026-12-19/task-009/`（`baseline.txt` / `after.txt` / `after-run2.txt` / `flow-block.mjs`，结束前清理）；测试沙箱为 `os.tmpdir()/workbench-flow001-*`（`finally` 中 `rmSync`，实测无残留）；全部离线（仅本机回环临时 HTTP/TCP 服务），不碰真实 `config.json` / `data/` / `.env`。

### 1. 基线（改动前运行一次 `node scripts/check.mjs --offline`）
- 结果：`116/141 通过（离线模式）`，`EXIT=1`，FAIL=25 条（均为本机既有环境失败，与本卡无关）：
  - `lib/*.mjs 可导入` 16 条（含 `lib/plugin-config.mjs`、`lib/envfile.mjs`）：动态 import UNC 路径报 `Invalid module "\\\\192.168.100.3\\..."`；
  - `AI 错误分类` / `技能：占位符替换` / `配置路径兼容` 3 条：同上 import 失败；
  - `投资分析 markdown 渲染` 1 条：缺小智桥接脚本；
  - `全局存放目录` / `拉取 Git 项目` / `建项目自带 AGENTS.md` / `旧规则文件能升级` 等 5 条：Windows 路径校验（`必须是绝对路径，例如 /root/Projects` 等）。
- 断言总数基线：141（PASS 116 / FAIL 25 / EXIT 1）。

### 2. 改动后（运行 `node scripts/check.mjs --offline`，连续两次）
- 第 1 次（`after.txt`）：`140/165 通过（离线模式）`，`EXIT=1`；FAIL=25，与基线 FAIL 集合逐条一致（脚本比对 `identical=true`）。
- 第 2 次（`after-run2.txt`）：`140/165 通过（离线模式）`，`EXIT=1`；FAIL=25 与基线一致；`[FLOW-001 P0]` 组 `24 PASS / 0 FAIL`（脚本统计 `checks=24 PASS=24 FAIL=0`）。
- 断言总数：141 → 165（+24 条全部属于新增 `[FLOW-001 P0]` 组）；通过数：116 → 140（+24）；既有断言数量与通过/失败集合零变化（零新增失败）。
- 新增组逐条结果（两次运行均 PASS，输出节选）：
```
[FLOW-001 P0]
  PASS  公共助手/plugin-config：默认值/钳制/类型回退/frozen/现读最新配置 — 默认/钳制/类型回退/冻结/现读/ctx.config 回退 均符合
  PASS  公共助手/envfile：读写保留注释/更新不重复/新键追加/往返/非法入参抛错 — 解析/注释保留/更新不重复/新键追加/往返/非法入参 均通过
  PASS  契约/禁令：公共助手与 3 个 P0 插件源码无 console. / setInterval( / .listen( — 6 个文件无命中
  PASS  契约：3 个 P0 插件经 lib/plugin-config.mjs 显式合并默认配置 — 3/3 使用 pluginConfig()
  PASS  契约：server.mjs 新路由段走 pluginHost.get + 503 PLUGIN_UNAVAILABLE（源码断言） — 3 段均走 pluginHost.get + 503；SCAN_TIMEOUT→504 存在
  PASS  契约/AC-3：package.json 无依赖、无 node_modules、server.mjs 仅 1 处 .listen( — 无依赖、无 node_modules、.listen( = 1
  PASS  契约/AC-50：新增纯模块与 3 个 P0 页面脚本语法通过 + manifest 已注册 — 4 个新文件语法通过；manifest 含 3 个 P0 页面
  PASS  契约/沙箱：独立 FLOW-001 实例启动（随机端口） — http://127.0.0.1:4058
  PASS  装载：/api/plugins 无 failed 且 3 个 P0 插件 running；/ui 页面 200 — failed=0；port-manager/port-panel/music-playlist running；/ui 3 页 200
  PASS  port-manager（AC-6/AC-9）：fixture 兼容/计数/metadata/类型/哨兵不回显 — total=2（tcp=1/http=1）、active 注入、types=8；哨兵在响应/日志/config 均不回显且磁盘保留
  PASS  port-manager（AC-7）：新建 201/冲突 remote·local·domain/DUPLICATE/NAME_IMMUTABLE/编辑自身/DELETE — 201 → remote/local/domain 冲突 400 → 409 DUPLICATE → 编辑自身/NAME_IMMUTABLE → DELETE；metadata 计数 +1/-1 正确
  PASS  port-manager（AC-11）：校验 400 VALIDATION / 未知类型 400 TYPE_UNSUPPORTED + 错误信封 — 7 例校验符合，错误信封 {ok:false,error:{code,message}}
  PASS  port-manager（AC-10）：本地 HTTP/TCP 健康检查 healthy/unhealthy/udp unknown/全量 — healthy(60091) / unhealthy(60092) / udp unknown / 全量 5 条
  PASS  port-panel（AC-12/AC-13）：fixture /proc 解析/字段/升序/服务名/来源 — 3 行（udp/53、tcp/80、tcp/8080）字段齐全、升序、服务名/来源正确
  PASS  port-panel（AC-13 降级）：procPath 不存在 → 200 available:false reason:NO_PROC（非 500） — HTTP 200 {ok:true,available:false,reason:'NO_PROC',count:0}
  PASS  port-panel（AC-14）：cacheMs 内同 at / 并发单飞同 at / refresh 递增 — 缓存同 at=1797682315576；refresh 递增到 1797682315617；并发 5 次共享 at
  PASS  port-panel（AC-15）：maxRows=100 截断（120 行 fixture）→ 恢复 2000 不截断 — maxRows=100 → count=100/truncated=true（3000..3099）；maxRows=2000 → count=120/truncated=false
  PASS  music-playlist（AC-16）：未配置 409 MUSIC_ROOT_UNSET / 不存在 409 MUSIC_ROOT_NOT_FOUND + status — 409 MUSIC_ROOT_UNSET / 409 MUSIC_ROOT_NOT_FOUND；status configured/exists 正确
  PASS  music-playlist（AC-17）：生成/排序/过滤/url/totals/缓存与 refresh — 2 歌单/3 曲目（A目录歌单、B目录歌单），过滤 note.txt、url 精确匹配；缓存同 scannedAt 且 refresh 递增
  PASS  music-playlist（AC-18）：受控下载 200 字节/类型一致 + 越界/绝对/空路径 400 + 不存在 404 — 200 字节/类型一致；6 类非法路径 400 PATH_INVALID；不存在 404 NOT_FOUND
  PASS  music-playlist（AC-19 截断·HTTP）：maxDirs=1 / maxFilesPerDir=1 → truncated + totals 按截断后计数 — maxDirs=1 → 1 歌单/1 曲目/truncated；maxFilesPerDir=1 → B目录 1 首/truncated/totals=2,2
  PASS  music-playlist（AC-19 超时·纯模块）：scan.mjs 过期 deadline → SCAN_TIMEOUT（无 playlists）/未来 deadline → ok — 过期 deadline→SCAN_TIMEOUT（无 playlists 键）；未来 deadline→ok 2 歌单/3 曲目；空/不存在 root 错误码正确
  PASS  port-manager/port-panel/music-playlist（AC-4）：沙箱禁用插件 → 503 PLUGIN_UNAVAILABLE — 3/3 插件禁用路由 503 PLUGIN_UNAVAILABLE
  PASS  沙箱/清理：FLOW-001 独立沙箱未污染真实 config.json（末条复核） — 真实 config.json 自选 2 / 持仓 32 未变
```

### 3. 语法 / diff / 清理自检
```
$ node --check scripts/check.mjs        → CHECK_SYNTAX_OK（flow-block.mjs 先单独 --check 通过后再插入）
$ git diff --stat -- scripts/check.mjs  → 1 file changed, 779 insertions(+)
$ git diff --numstat -- scripts/check.mjs → 779  0  scripts/check.mjs
$ git diff -- scripts/check.mjs | grep -c "^-[^-]" → 0（零删除，既有断言行未改）
$ os.tmpdir() 残留 workbench-flow001-*  → 0 个
$ 沙箱端口 4058/4158 二次探测           → closed（子进程已随 SIGTERM 退出）
$ git status --short                    → 本卡仅新增 M scripts/check.mjs（其余为任务前存量/其它卡产物）
```
- 插入位置：原末条 `写入` 断言之后、`/* ---------------- 汇总 ---------------- */` 之前；既有断言行与汇总/退出逻辑未改；本组末尾追加「末条复核」真实配置未污染断言，`scripts/check.mjs` 末条断言仍为真实 `config.json` 未污染复核（原 `写入` 断言保留且通过）。
- 覆盖口径说明（离线可执行子集）：`port-manager` 用沙箱 `data/port-manager/port_datas.json` fixture（含 `other_sections.auth.token` 哨兵、缺 `active` 注入、缺桶补齐、metadata 口径），覆盖 AC-6/7/9/10/11（AC-8 并发原子写由 TASK-002 自测，本卡未重复）；`port-panel` 用跨平台 `/proc` fixture（IPv4 小端/状态映射/services/排序/字段）+ 120 行 `maxRows` 截断 + 缓存/单飞/refresh + `NO_PROC` 降级，覆盖 AC-12/13/14/15（Linux 真 `/proc` 由 QA 复验）；`music-playlist` 覆盖 AC-16/17/18/19（含 `scan.mjs` 纯模块超时/无 `playlists` 键）；AC-4 用独立禁用插件沙箱验证 3 条路由 503；AC-3/5/50 用源码/package.json/manifest/`node --check` 断言（`public/*.js`、`plugins/*/index.mjs` 仍由既有语法组覆盖，本组补 `scan.mjs` 与 3 个 `plugins-ui` 页面脚本）。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 40 分钟（单次会话：读设计/存量 + 写 779 行断言组 + 基线/两次全量离线自检约 4 分钟等待）
- 差异原因：设计 §3.2/§3.3~3.5 与 TASK-001~004「自测证据」已把契约、错误码与 fixture 口径写清；既有 check.mjs 的沙箱/`record`/`check` 风格可直接复用；估时含 QA/跨平台复验余量而本卡只追加离线断言。

## 发现与建议（卡外问题登记处，不顺手修）

1. **本机（UNC 路径）离线自检退出码仍为 1（既有环境失败 25 项，与本卡无关）**：改动前基线 `116/141`、`EXIT=1`；改动后两次运行均 `140/165`、`EXIT=1`，FAIL 集合与基线逐条一致（`lib/*.mjs 可导入` 因动态 import UNC 路径失败 16 条、直接 import `lib/ai.mjs|skills|compat-paths` 3 条、缺小智桥接脚本 1 条、Windows 路径校验/默认目录/建项目 5 条）。新增 `[FLOW-001 P0]` 24 项两次均全 PASS；但本卡 AC-1 的「退出码 0」在本机无法满足，需在 Linux/目标机复验或由主控裁决是否将上述既有环境失败列为基线豁免；本卡未触既有断言、未顺手修。
2. **`port-panel` 缓存命中不按配置变化失效（实现口径，非本卡范围）**：`plugins/port-panel/index.mjs` 的 `cache` 命中条件仅 `Date.now() - cache.atMs < cfg.cacheMs`，未像 `music-playlist` 那样把配置纳入 cacheKey；热改 `procPath`/`servicesFile` 后若 `cacheMs>0` 且不带 `refresh=1`，缓存期内仍返回旧结果（check.mjs 断言均带 `?refresh=1` 规避；首轮 fixture 测试前建议强制刷新）。是否按配置变化失效缓存请主控/设计确认（卡外，未改实现）。
3. **`plugin-config` 的 `channels` 类型不符时原样返回（口径记录）**：`resolveChannels` 对非数组 raw 原样返回（与设计 §3.2 第 10 条「`channels` 原样返回」一致），与 `lib/plugin-config.mjs` 头注释「channels 缺省回退 default」表述略有差异；本卡断言只测数组浅拷贝与缺省回退，不涉及该歧义，建议设计/实现文档统一口径（卡外）。
4. **后续 P1~P4 断言组建议沿用独立分组名**：本卡使用顶层 `flowGroup = 'FLOW-001 P0'` 与 `flow*` 前缀标识符；TASK-013/020/023/030 追加时建议沿用 `FLOW-001 P1/...` 分组名（避免与既有组重名）并同样只在汇总前追加、末尾保留真实配置未污染复核断言。
5. **覆盖边界备忘（供 QA/主控）**：AC-8（并发 5 写+锁+备份）、AC-10 的不可达 IP TCP 超时（本机透明代理环境差异，见 TASK-002 发现 1）、AC-18 符号链接越界（UNC 不支持 symlink，见 TASK-004 发现 D14）、AC-12 的 Linux 真 `/proc` 扫描未在 check.mjs 重复，留给 QA/目标机复验；本卡新增断言仅覆盖离线确定性可执行子集。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-008/004） |
| 2026-12-19 | doing（实现完成，待主控验收） | prog-t09：`scripts/check.mjs` 末尾追加 `FLOW-001 P0` 断言组（+779 行、-0 行，既有断言行未改）；基线 `116/141` → 改动后两次运行均 `140/165`（新增 24 项两次均 24 PASS / 0 FAIL，既有 25 项本机环境失败集合不变、退出码仍 1）；`node --check` 通过；未提交；遗留见「发现与建议」1-5 |
