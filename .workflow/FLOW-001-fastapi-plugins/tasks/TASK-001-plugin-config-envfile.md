---
id: TASK-001
flow: FLOW-001-fastapi-plugins
name: 公共框架助手与忽略规则
depends: []
parallel_group: G1
phase: P0
status: done
owner: prog-t01
created: 2026-12-19
updated: 2026-12-19
---

# TASK-001：公共框架助手与忽略规则

## 目标（做什么、做到什么程度）

新增 `lib/plugin-config.mjs`（`pluginConfig(ctx, name, schema)`：按插件 `configSchema` 合并默认值、类型校验、`min`/`max` 钳制、返回冻结对象，§3.2 第 10 条）与 `lib/envfile.mjs`（根 `.env` 读/写助手，与 `plugins/s805/index.mjs:43-58` 行为一致但集中一份）；更新 `.gitignore` 忽略敏感/生成物；新增 `data/port-manager/port_datas.example.json` 空结构模板。

## 验收标准（逐条自测并留证据）

- [ ] `lib/plugin-config.mjs`：`undefined`/`null`/类型不符/非有限数回退 `field.default`；`number` 越界钳到 `min`/`max`；`boolean` 只认 `true/false/'true'`；`text/textarea` 转字符串；`channels` 原样；返回对象冻结；每次调用读 `ctx.getConfig()` 最新值 ｜证据: node 单测命令输出
- [ ] `lib/envfile.mjs`：`readEnv/readEnvKey/writeEnvKey` 保留注释行、更新已有键不重复追加、新增键写入、文件权限 0600（新文件/写入后）；不在任何返回/错误中打印无关键值 ｜证据: 沙箱 `.env` 读写单测输出
- [ ] `.gitignore` 追加 `data/password-manager/vault.db*`、`data/port-manager/port_datas.json`、`data/net-tunnel/`，`git check-ignore -v` 四项均命中（AC-49）；`data/port-manager/port_datas.example.json` 为空结构（`common/proxies{8 类空数组}/metadata/other_sections:{}`，无 token）｜证据: `git check-ignore -v` 输出 + 文件内容检查
- [ ] `node --check` 两个新文件通过、可被 import；`package.json` 无改动（AC-3/AC-50）｜证据: 命令输出
- [ ] 不写 `console.*`、不 `setInterval`、不新增监听端口（AC-5/AC-50）

## touches-files（预计修改的文件——并行互斥检查依据）

- `lib/plugin-config.mjs`（新增）
- `lib/envfile.mjs`（新增）
- `.gitignore`
- `data/port-manager/port_datas.example.json`（新增）

## 实现要点（执行者自由记录）

- 设计依据：`01-design.md` §3.2 第 5/10 条、§3.3 数据格式、§7（`.gitignore` 行）、§5 数值钳制约定。
- `pluginConfig` 不得修改传入 schema/默认值对象；只允许 schema 类型集合 `number/text/textarea/boolean/channels`。
- `envfile` 写入失败抛错由调用方处理；本卡不写真实 `.env` 值。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| 未手动提交（项目 autoCommit 开启，提交 sha 待主控录得时回填） | `lib/plugin-config.mjs`（新增） | 导出 `pluginConfig(ctx, name, schema)`：现读 `getConfig()`、按 schema 合并默认/类型校验/min-max 钳制、channels 浅拷贝、返回 frozen 对象；不打印日志/不访问文件 |
| 同上 | `lib/envfile.mjs`（新增） | 导出 `readEnv/readEnvKey/writeEnvKey`：解析注释/空行/`export`/成对引号；写已有键替换不重复、保留注释与顺序、追加新键、同目录 tmp+rename 原子写、0600（chmod 失败忽略） |
| 同上 | `.gitignore` | 末尾追加 3 条忽略行（保留全部既有行，根 `.env` 既有规则未动） |
| 同上 | `data/port-manager/port_datas.example.json`（新增） | §3.3 空结构模板（`common:{}`/8 类空数组/`metadata` 全 0/`other_sections:{}`，无 token） |

## 自测证据

环境：`export PATH="/c/Install/node-portable/node:$PATH"`；Node v22.23.2；沙箱脚本与日志曾置于 `.tmp/session-2026-12-19/`，验完已清理。

1. 语法与导入：
   - `node --check lib/plugin-config.mjs` / `node --check lib/envfile.mjs` → 均退出 0（无输出）。
   - `node -e "Promise.all([import('./lib/plugin-config.mjs'),import('./lib/envfile.mjs')]).then(...)"` → `import ok: pluginConfig | readEnv,readEnvKey,writeEnvKey`。
2. 沙箱单测（`.tmp/session-2026-12-19/test-task001.mjs`，`node` 运行，退出 0，`ALL PASS (18 checks)`）：
   - pluginConfig：空配置/缺 plugins/非对象 raw → schema 默认；`ctx.config` 回退；number 上/下越界钳到 `max`/`min`；字符串/`NaN`/`Infinity`/`null` 回退 default；boolean 只认 `true`/`false`/`'true'`（`'falseBogus'` 回退 false）；text 数字转字符串、对象回退默认；default 缺省 number/text → `''`、boolean → `false`；channels 浅拷贝保护 default/raw；返回对象 `Object.isFrozen===true` 且写入抛 `TypeError`；不修改传入 schema/raw；改 `cfgState` 后第二次调用读到新值。
   - envfile：文件不存在 `readEnv()`→`{}`、`readEnvKey()`→`''`；`writeEnvKey` 创建新文件；解析注释/空行/`export`/单双引号/首个 `=`/重复键首次生效；更新已有键保留注释/其它键/顺序且不重复；重复键只保留首次更新行；追加新键且再次更新不增行；空值/首尾空白/引号值往返无损；非法键/含换行值抛错（错误信息不含值）；win32/SMB 上 `stat mode=666` 不反映 POSIX 权限位（`chmodSync` 未抛错，记录说明跳过严格 0600 断言；POSIX 上写入用 `mode:0o600` + `chmodSync(0o600)`）。
   - 附加发现：SMB 共享盘上对已 chmod 的 `.env` 原地 `open('w')` 会 `EPERM`，故 `writeEnvKey` 改为同目录 tmp（0600）→ `renameSync` 覆盖（已验证 rename 覆盖正常，且失败会清理 tmp）。
   - 单测同时确认无 `console.*`/`setInterval`/`listen`（`grep -nE "console\.|setInterval\(|createServer|\.listen\(" lib/plugin-config.mjs lib/envfile.mjs` 无命中，exit 1）。
3. 忽略规则与模板：
   - `git check-ignore -v data/password-manager/vault.db data/password-manager/vault.db-wal data/port-manager/port_datas.json data/net-tunnel/state.json`（exit 0）→
     `.gitignore:44:data/password-manager/vault.db*` 命中两项；`.gitignore:45:data/port-manager/port_datas.json`；`.gitignore:46:data/net-tunnel/`。
   - `port_datas.example.json`：JSON 合法，顶层键 `common/proxies/metadata/other_sections`，8 类空数组与 `type_counts` 全 0，`total_proxies:0/analysis_time:''/source_file:''`，全文无 `token` 字样（脚本校验 `example structure ok: true`）。
4. `npm run check:offline`：
   - `npm run check:offline` 在本机 UNC 工作目录下失败于环境：`npm` 经 `cmd.exe` 启动不支持 UNC，回退 `C:\Windows` → `Cannot find module 'C:\Windows\scripts\check.mjs'`（MODULE_NOT_FOUND，非本卡代码问题）。
   - 改用 `node scripts/check.mjs --offline` 直跑：退出码 1，摘要 `113/138 通过（离线模式）`。
     - 语法段：`PASS lib/envfile.mjs`、`PASS lib/plugin-config.mjs`（两新文件语法均过）。
     - 25 项失败均为既有环境/平台原因，与本卡新增文件无关：20 项为 `lib/*.mjs 可导入`/依赖导入断言对全部 19 个 `lib/*.mjs` 报 `Invalid module "\\192.168.100.3\...\lib\x.mjs" is not a valid package name`（check.mjs 传 UNC 路径给动态 import，Windows UNC 环境问题，既有 17 个模块同样失败）；另 5 项为缺小智桥接脚本、Windows 路径非绝对路径校验等既有环境失败。未改既有断言（按卡外问题登记）。
5. 变更自检：
   - `git status --short`：本卡新增/改动仅 `.gitignore`、`lib/plugin-config.mjs`、`lib/envfile.mjs`、`data/port-manager/port_datas.example.json`（另含任务卡自身回填）；工作区既有未提交的 `.workflow/ESSENCE.md`、`.workflow/INDEX.md`、`.workflow/FLOW-001-fastapi-plugins/`、`.workflow/STUDY-001-fnos-fastapi/` 非本卡改动，未触碰。
   - `git diff --stat`：`.gitignore | 5 ++`（追加 3 行忽略 + 1 行注释 + 1 空行）；`package.json` 无改动；`.tmp/session-2026-12-19/` 已清理。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/1d ；实际：约 0.3h（含网络盘读写与 `check.mjs` 离线运行约 1.6 分钟；远低于估时）

## 发现与建议（卡外问题登记处，不顺手修）

- `npm run check:offline` 在 UNC 工作目录（`\\192.168.100.3\ai\Project\AIWorkbench`）下无法执行：npm 经 cmd.exe 启动、CMD 不支持 UNC 回退 `C:\Windows`，报 `Cannot find module 'C:\Windows\scripts\check.mjs'`。需在映射盘符/本地路径运行，或后续优化脚本；当前可用 `node scripts/check.mjs --offline` 等价直跑。建议主控/TASK-009 记录基线时注明。
- `scripts/check.mjs:121-125` 的 `lib/*.mjs 可导入` 断言在 Windows UNC 路径下全部失败（`import(join(ROOT,'lib',file))` 传 UNC 路径被判定为非法包名）；建议后续改成 `pathToFileURL(...).href`（卡外，未改）。
- 离线下 `check.mjs` 另有 5 项既有环境失败（缺小智桥接脚本、`/api/projects/*` 对 Windows 路径要求「绝对路径」校验不通过、全局存放目录默认值等），与 FLOW-001 无关，建议 TASK-009 记录为既有基线。
- SMB 共享盘对已 `chmod` 的 `.env` 原地 `open('w')` 会 `EPERM`；已用同目录 tmp+rename 规避，后续凡是直接写根 `.env` 的代码（除 `lib/envfile.mjs` 外）若仍用原地写需注意。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → ready | 拆单建卡（无依赖，首波次） |
| 2026-12-19 | doing → done（待主控复核/提交） | prog-t01：四件 touches-files 落盘，18 项沙箱单测 + git check-ignore 四项命中 + 模板校验通过；`node scripts/check.mjs --offline` 113/138（25 项均为既有环境失败，已登记）；自测临时目录已清理 |
