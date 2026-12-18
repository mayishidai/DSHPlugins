---
id: 02-task-board
flow: FLOW-001-<slug>
status: active
owner: <主控>
created: yyyy-mm-dd
updated: yyyy-mm-dd
---

# 任务板：<功能名>

状态列仅主控更新。任务状态机：backlog → ready → doing → review → done（可 blocked/cancelled）。

## 任务汇总

| 卡 | 名称 | 并行组 | 依赖 | 估时(乐观/现实) | 状态 | 执行者 |
|---|---|---|---|---|---|---|
| TASK-001 | 公共底座：配置表 | G1 | - | 0.5d/1d | done | 程序-agent-1 |
| TASK-002 | 数据层 | G2 | TASK-001 | 1d/1.5d | ready | |
| TASK-003 | 逻辑层 | G2 | TASK-001 | 1d/2d | ready | |
| TASK-004 | UI 绑定（表现） | G3 | TASK-002,TASK-003 | 1d/1.5d | backlog | |

## 依赖图（DAG）

```
TASK-001 ──▶ TASK-002 ──┐
       └──────┴──▶ TASK-004 ──▶ TASK-005(接入准备)
TASK-001 ──▶ TASK-003 ──┘
```

## 派发波次（拓扑就绪层 + touches-files 互斥检查）

- 波次1：TASK-001（公共底座，串行）
- 波次2：TASK-002 ∥ TASK-003（文件无交集，已核对）
- 波次3：TASK-004

## 补卡记录（增量拆单留痕）

| 日期 | 新卡 | 原因 |
|---|---|---|
