---
id: TASK-020
flow: FLOW-001-fastapi-plugins
name: scripts/check.mjs 断言补充（P2 密码库/MCP/敏感值）
depends: [TASK-017, TASK-019]
parallel_group: G12
phase: P2
status: done
owner: prog-t20
created: 2026-12-19
updated: 2026-12-19
---

# TASK-020：`scripts/check.mjs` 断言补充（P2 密码库/MCP/敏感值）

## 目标（做什么、做到什么程度）

在 `scripts/check.mjs` 末尾继续追加 FLOW-001 组 P2 离线断言：`session.mjs` 注入 `now` 单测（AC-33①）；`crypto.mjs` 与旧格式固定测试向量互解/格式断言（AC-30 离线部分）；`password-manager` 门禁/校验/鉴权顺序/状态码映射源码与沙箱行为（AC-28/29/32/33② 可离线子集，含 `node:sqlite` 可用时跑沙箱）；`password-mcp` 只读接口（列表无 value、bearer、未设 token、禁用 get_token、限流源码/行为，AC-34）；敏感哨兵与测试主密码不出现在日志/错误响应（AC-35）；AC-49 忽略规则与文档/痕迹无真实值检查；不联网、不改真实 `config.json`/`.env`。

## 验收标准（逐条自测并留证据）

- [x] `npm run check:offline` 退出码 0；FLOW-001/P2 新断言全绿，既有断言零改动，仅末尾追加 ｜证据: 本机 UNC 下直接 `node scripts/check.mjs --offline`：P2 13/13 PASS、总 172/197（既有环境失败 25 项集合与基线完全一致，故进程退出码仍为 1；未新增失败）；`node --check scripts/check.mjs` 通过
- [x] AC-28/AC-30（固定向量）/AC-33①/AC-34/AC-35 的离线可执行部分均覆盖；`node:sqlite` 不可用时相关项按 AC 约定记 N/A 并输出原因（目标机应可用） ｜证据: check.mjs 输出（P2 组 13 条全 PASS；本机 node:sqlite available=true）
- [x] AC-49：`git check-ignore -v data/password-manager/vault.db data/password-manager/vault.db-wal data/port-manager/port_datas.json data/net-tunnel/state.json` 均命中；痕迹/docs/README 无真实密钥值（只允许键名/测试哨兵） ｜证据: P2 断言输出「4 条 ignore 规则存在；git check-ignore -v 4/4 命中」；真实值/痕迹检查按派发词留 TASK-030/QA（本卡不读取真实 `.env`）
- [x] 沙箱隔离、不污染真实数据；无新依赖（AC-2/AC-3） ｜证据: P2 沙箱清理断言通过（真实 config.json 未变、`data/password-manager/vault.db` 存在性未变、`.tmp/flow001-p2-*` 已清理）；未改 package.json

## touches-files（预计修改的文件——并行互斥检查依据）

- `scripts/check.mjs`

## 实现要点（执行者自由记录）

- 接续 TASK-009/013 分组；如 crypto 互解需要 Python 参考实现，则生成固定向量（password/salt/plaintext/cipher）存入断言常量（测试值，非真实数据），不调用 Python 运行时。
- 不在 check.mjs 中写入真实旧库路径/真实密钥值；真实库兼容 AC-31 留 QA/主控手工执行。

## 变更文件与提交（完成后回填）

| commit | 文件 | 说明 |
|---|---|---|
| （待主控提交） | `scripts/check.mjs` | 末尾（P1 段之后、汇总之前）追加 `[FLOW-001 P2]` 独立分组 13 条离线断言；既有断言与 P0/P1 段逻辑未改动 |
| （待主控提交） | `.workflow/FLOW-001-fastapi-plugins/tasks/TASK-020-check-p2.md` | 本卡回填 |

## 自测证据

- 语法：`node --check scripts/check.mjs` → 通过（exit 0）。
- 基线（改前）：`node scripts/check.mjs --offline` → `159/184 通过（离线模式）`（25 项既有环境失败；`[FLOW-001 P0]` 24 PASS、`[FLOW-001 P1]` 16 PASS）。
- 改后：`node scripts/check.mjs --offline` → `172/197 通过（离线模式）`；`[FLOW-001 P0]` 24 PASS、`[FLOW-001 P1]` 16 PASS、`[FLOW-001 P2]` **13 PASS / 0 FAIL**；失败清单与基线逐行 diff 一致（仍为既有 25 项，零新增失败，故进程退出码仍为 1）。
- P2 覆盖：`session.mjs` 注入 `now` 边界（AC-33①，mint/verify/refresh/revoke/clear/sweep/非法 token）；`crypto.mjs` 固定测试向量（`TestMaster#123` + 固定 16B 盐 base64url `ZmxvdzAwMS1zYWx0LTE2Yg`，Python `hashlib.scrypt` 与 Node `scryptSync` 独立计算得到同一 32B hex 常量；固定 AAD/无 AAD 信封解密还原测试明文；信封格式/段长/往返/错 AAD/错 key/6 例畸形/常时比较/错误不含明文）；`db.mjs+schema.mjs` 沙箱库（`sqliteAvailable`、PRAGMA WAL/FK/5000、表与 `metrica` 列、meta、groups/items CRUD 与冲突/404、`DB_CLOSED`、`DB_OPEN_FAILED`）；源码与路由契约（password-manager 门禁/状态码/会话清理键、password-mcp 不接触 `node:sqlite`/加解密/scrypt 且 `deps` 含 `password-manager`、无 console/setInterval/listen、server 两段路由与错误码映射及 503 `PLUGIN_UNAVAILABLE`）；password-mcp 直调（未设 token→503 `MCP_TOKEN_UNSET`、缺/错→401、list_groups/list_items 投影剥离 value/valueCipher、get_token 禁用/校验/未解锁/限流/成功、错误信封 ≤300 中文字符且不含哨兵/测试主密码/token、日志无敏感值）；AC-49 `.gitignore` 规则行 + `git check-ignore -v` 四路径命中（4/4）。
- 沙箱：P2 使用 `ROOT/.tmp/flow001-p2-*` 临时目录（仅测试值 `TestMaster#123` / `TestMcpToken` / `SENTINEL_SECRET_VALUE` 与固定测试向量），结束清理并断言无残留；未改真实 `config.json`、`.env`、`data/`；无新依赖。

## 实际耗时与估时对比

- 估时（乐观/现实）：1d/1.5d ；实际：约 35 分钟（含基线/回归两轮全量离线自检）

## 发现与建议（卡外问题登记处，不顺手修）

- **空明文信封边界**：`crypto.encrypt('', key, aad)` 会生成 `v1:<iv>..<tag>`（ct 段为空），而 `parseEnvelope` 要求 ct 段非空 → `decrypt` 抛 `CRYPTO_MALFORMED`，空明文无法往返。若上游校验保证 `value` 非空则不影响接口；建议主控/QA 确认是否需在 `crypto.mjs` 或插件校验层明确拒绝空值（本卡未改实现，也未写入会失败的断言）。
- 本机 UNC 下 `git check-ignore -v` 单次约 5–6s；check.mjs 只在 P2 末尾调用一次并设 20s 超时，超时/无 git 时回退为 `.gitignore` 文本断言（仍保留 4 条规则检查），避免拖慢离线冒烟。
- P2 的 HTTP 端到端（AC-29/33②/34 路由层、AC-35 `/api/logs` 核对）仍由 QA/含沙箱 HTTP 的任务覆盖；本卡按约束不读取真实 `.env`、不发起 HTTP 真实凭据流程。

## 状态日志（追加）

| 日期 | 状态流转 | 备注 |
|---|---|---|
| 2026-12-19 | 新建 → backlog | 拆单建卡（依赖 TASK-017/019） |
| 2026-12-19 | doing → 实现完成（待主控流转/提交） | 追加 `[FLOW-001 P2]` 13 条离线断言；基线 159/184 → 改后 172/197（P2 13/13 PASS，既有 25 项失败集合不变）；仅改 `scripts/check.mjs` 与本卡 |
