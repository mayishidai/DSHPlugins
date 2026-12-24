---
id: TASK-010
flow: FLOW-001-fastapi-plugins
name: P1 前置：net-tunnel 旧参数转录 + NET_TUNNEL .env 旧值迁入 + port_datas 拷贝
depends: [TASK-009]
parallel_group: G6
phase: P1
status: done
owner: 主控
created: 2026-12-19
updated: 2026-12-19
---

# TASK-010：P1 前置：`net-tunnel` 旧参数转录 + `NET_TUNNEL_*` 旧 `.env` 值迁入 + `port_datas.json` 拷贝

## 目标（做什么、做到什么程度）

按用户答复（`01-design.md` §13.1 未决 2/3）与设计 §3.6/§7：
1. 从旧 fnOS fastapi 的 `config/platform_linux_global_config.ini` 只读转录非密钥运行参数到当前项目 `config.json` 的 `plugins['net-tunnel']`：`luckiesJson`（各 Lucky 实例 `id/baseUrl/ruleName/listenPort/enableTls/network/defaultProxy`）、`onePanelJson`（`baseUrl/savePath/composeFile/containers`）、`dockerContainers`（FnOS 容器名列表）、`dockerSocket`、`portFile`、`frpFile`、`ratholeFile` 等（字段名以设计 §3.6 `configSchema` 为准；不修改其它插件配置与既有字段）；
2. 从旧环境取旧值迁入根 `.env`：`NET_TUNNEL_LUCKY_<ID>_TOKEN`（各实例旧 `OpenToken`）、`NET_TUNNEL_ONEPANEL_API_KEY`（旧 `AliOnePanel.ApiKey`），值只写 `.env`（私有仓库允许记录，但不打印、不写入任何痕迹/卡面/日志）；
3. 将源 `config/production/portmanager/port_datas.json` 拷贝到 `data/port-manager/port_datas.json`（目标已存在先备份到 `.tmp/backups/data/`；该文件已被 `.gitignore` 忽略）。

## 验收标准（逐条自测并留证据）

- [ ] `config.json` 中 `plugins['net-tunnel']` 按设计 §3.6 字段名写入实际非密钥参数（JSON 合法、其它顶层键与既有 plugins 不变）；写入后向用户报告转录摘要（不含密钥值）并请确认 ｜证据: 键名/数量/脱敏摘要（不打印外网地址与 token）
- [ ] 根 `.env` 新增 `NET_TUNNEL_LUCKY_<ID>_TOKEN`、`NET_TUNNEL_ONEPANEL_API_KEY`（`.env` 中键存在且格式正确；不打印值）；`lib/envfile.mjs` 可读到 ｜证据: 仅键名/存在性检查输出
- [ ] `data/port-manager/port_datas.json` 存在且结构含 `common/proxies/metadata`（token 值不打印）；`git check-ignore -v data/port-manager/port_datas.json` 命中（AC-49）｜证据: 脱敏统计 + `git check-ignore`
- [ ] 痕迹/卡面/日志/对话无任何 token/API key 明文（AC-49/AC-55 口径）；不修改 `docs/`、`README.md` ｜证据: 自查 grep（哨兵/关键字）

## touches-files（预计修改的文件——并行互斥检查依据）

- `config.json`（仅追加/更新 `plugins['net-tunnel']` 段）
- `.env`（追加 `NET_TUNNEL_*` 键）
- `data/port-manager/port_datas.json`（拷贝，gitignored）

## 实现要点（执行者自由记录）

- 用户授权依据：2026-12-19 答复「env新增的值可以先用旧值，当前项目也是我的私有项目，可以直接记录」「转录参数」；设计 §13.1。
- 转录来源只读旧目录（本地映射 `V:\fastapi`）；不读取/打印其它无关密钥；不修改旧目录。
- 写入 `config.json` 用现有原子写/锁约定（或 `updateConfig` 机制）；`.env` 用 `lib/envfile.mjs`（若其尚未实现则先行使用后由 TASK-001 供应，但 TASK-001 已完成）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| | | |

## 自测证据

- 2026-12-19 主控执行（Node v22.23.2，脚本仅输出键名/数量/长度，不打印任何 token/API key/地址值）：
  - `config.json`：已写入 `plugins['net-tunnel']` = `luckiesJson`（1 个实例，字段 `id/baseUrl/ruleName/listenPort/enableTls/network/defaultProxy`）、`onePanelJson`（`baseUrl/savePath/composeFile/containers`，1 个容器）、`dockerContainers`（1 个容器名）；config 写入前通过「解析→重序列化 byte 级一致」守卫，仅该插件段变化，其它配置零改动。
  - 根 `.env`：通过 `lib/envfile.mjs writeEnvKey` 写入 `NET_TUNNEL_LUCKY_ALILUCKY_TOKEN`（长度 32；**［更正 2026-12-19］** 初写误漏 `_TOKEN` 后缀，已按 DECISION-005/设计键名规范重命名，值不变未打印）、`NET_TUNNEL_ONEPANEL_API_KEY`（长度 32）（值来自旧 ini 的 `AliLucky.OpenToken` / `AliOnePanel.ApiKey`，未打印、未写入痕迹）。
  - `data/port-manager/port_datas.json`：已从源 `V:/fastapi/config/production/portmanager/port_datas.json` 拷贝（24836 字节；78 条：tcp 8 / http 46 / https 24；`other_sections` 键 `serverAddr/serverPort/auth.method/auth.token/transport.proxyURL`，值未打印）；`git check-ignore` 命中。
  - 旧值/参数来源未修改旧目录；未改动其它插件配置/代码。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/0.5d ；实际：约 0.2h

## 发现与建议（卡外问题登记处，不顺手修）

-

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-009；P1 开工前置） |
| 2026-12-19 | doing → done | 主控：参数转录/`.env` 旧值迁入/port_datas 拷贝完成，证据见上（值未打印） |
