---
id: TASK-014
flow: FLOW-001-fastapi-plugins
name: P2 前置：密码库 .env 旧值迁入 + vault.db 三件套拷贝
depends: [TASK-013]
parallel_group: G9
phase: P2
status: done
owner: 主控
created: 2026-12-19
updated: 2026-12-19
---

# TASK-014：P2 前置：密码库 `.env` 旧值迁入 + `vault.db` 三件套拷贝

## 目标（做什么、做到什么程度）

按用户答复（`01-design.md` §13.1 未决 2）与 §7：
1. 根 `.env` 新增/更新 `PASSWORD_MANAGER_MASTER_PASSWORD`（取旧 fastapi 同名键旧值，必须与既有 `vault.db` setup 时一致）与 `PASSWORD_MANAGER_MCP_TOKEN`（取旧 `MCP_BACKEND_TOKEN` 旧值）；值只写 `.env`，任何输出/痕迹/卡面不打印值；
2. 将源 `V:\fastapi\data\password_manager\vault.db`、`vault.db-wal`、`vault.db-shm` 三件套拷贝到 `data/password-manager/`（若目标已存在先备份到 `.tmp/backups/data/`；拷贝保持三件套一致；目标已被 `.gitignore` 忽略）。

## 验收标准（逐条自测并留证据）

- [ ] 根 `.env` 中 `PASSWORD_MANAGER_MASTER_PASSWORD`、`PASSWORD_MANAGER_MCP_TOKEN` 键存在（不打印值）；`lib/envfile.mjs` 可读取 ｜证据: 仅键名/存在性输出（AC-49/AC-55 口径）
- [ ] `data/password-manager/vault.db` + `-wal` + `-shm` 三件套存在、大小与源一致（输出脱敏仅列文件名/大小）；`git check-ignore -v data/password-manager/vault.db data/password-manager/vault.db-wal` 命中（AC-49）｜证据: 脱敏 ls/stat + `git check-ignore`
- [ ] 不修改源目录、不打印主密码/MCP token/密文；痕迹/卡面/日志无任何真实值 ｜证据: 自查 grep（仅键名）
- [ ] 为 AC-31 真实库兼容提供前置（TASK-016 完成后由 QA/主控执行解锁与条目比对；本卡只做迁移准备）

## touches-files（预计修改的文件——并行互斥检查依据）

- `.env`（追加/更新 2 个键）
- `data/password-manager/vault.db`、`vault.db-wal`、`vault.db-shm`（拷贝，gitignored）

## 实现要点（执行者自由记录）

- 用户授权依据：2026-12-19「env新增的值可以先用旧值，当前项目也是我的私有项目，可以直接记录」；设计 §13.1 未决 2。
- 旧值来源：旧 fastapi 根 `.env`（`PASSWORD_MANAGER_MASTER_PASSWORD`、`MCP_BACKEND_TOKEN`）；只读旧目录，不修改。
- 若目标数据库已存在新数据，备份后再覆盖并记录到卡（不打印内容）。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| | | |

## 自测证据

- 2026-12-19 主控执行（值/密文均未打印）：
  - 根 `.env`：`PASSWORD_MANAGER_MASTER_PASSWORD`（长度 13，取自旧 fastapi `.env` 同名键）、`PASSWORD_MANAGER_MCP_TOKEN`（长度 23，取自旧 `MCP_BACKEND_TOKEN`）；`lib/envfile.mjs` 可读取。
  - `data/password-manager/`：已拷贝 `vault.db`（4096B）、`vault.db-wal`（131872B）、`vault.db-shm`（32768B）三件套；gitignore 命中（`data/password-manager/vault.db*`）。
  - 真实主密码/MCP token/密文/明文均未出现在输出、痕迹、卡面。

## 实际耗时与估时对比

- 估时（乐观/现实）：0.5d/0.5d ；实际：约 0.2h

## 发现与建议（卡外问题登记处，不顺手修）

-

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-013；P2 开工前置） |
| 2026-12-19 | doing → done | 主控：`.env` 旧值迁入 + vault 三件套拷贝完成，证据见上（值未打印） |
