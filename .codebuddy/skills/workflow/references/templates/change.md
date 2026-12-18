---
id: CHANGE-###
flow: FLOW-001-<slug>
status: DRAFT           # DRAFT / ASSESSED / DECIDED / APPLIED / REJECTED
owner: <主控>
created: yyyy-mm-dd
updated: yyyy-mm-dd
---

# CHANGE-###：<一句话变更标题>

## 1. 变更原话与来源

<原样保留用户/需求变更输入；来源链接；提出人与时间。>

## 2. 变更前快照说明

- 基线版本指针：<commit / 01-design.md 更新时间 / 任务板状态摘要>
- 已交付/进行中任务：<TASK-### 列表与状态>
- 若为已冻结设计，注明原设计所在小节。

## 3. 影响评估

| 对象 | 影响判定（UNCHANGED / AMENDED / SUPERSEDED / NEW） | 理由与涉及范围 |
|---|---|---|
| TASK-### / 子项 | | |

- 影响摘要：<一句话>
- 风险与回退：<回退方案 / 受影响验证范围>

## 4. 决策门

- 决策：<ACCEPT / REJECT / DEFER>
- 需要新建 DECISION-xxx：<无 / DECISION-xxx>
- 用户确认记录：<日期 + 原话摘要>

## 5. 落地记录

- 已更新文档：<01-design.md / 02-task-board.md / tasks/TASK-### / timeline.md>
- 已废弃任务（保留编号不复用）：<TASK-### 移入 tasks/_deprecated/ 或标记 superseded>
- 需重跑的验证范围：<QA 用例 / 检查命令>

## 6. 验证与收口

- 验证证据：<命令/报告路径/结果>
- 状态更新：<APPLIED / REJECTED / DEFERRED>
