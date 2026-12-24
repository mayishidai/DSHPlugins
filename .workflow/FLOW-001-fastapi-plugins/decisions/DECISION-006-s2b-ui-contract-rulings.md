---
id: DECISION-006
flow: FLOW-001-fastapi-plugins
status: accepted
owner: 主控
created: 2026-12-19
updated: 2026-12-19
---

# DECISION-006：S2B 美术回流与 UI 契约裁定（含共享样式基线、gp 报价路由、跨卡字段契约）

## 背景

S2B `03-art-design.md`（1013 行）已产出并通过 G2' 自检，回报 33 条设计缺口（§8）与 6 条程序配合需求（§9）；同时 TASK-002 实现回报若干设计矛盾/边界（`GET /proxies?type=` 错误口径、`https` 证书校验、`readJson` 错误码、真实数据同名项）。为实现阶段不阻塞、且前后端契约唯一，主控裁定如下（用户已授权「剩余内容自动进行开发」，无需人工确认非 G5 事项）。

## 决定

### 1. 共享样式基线（P-1 / G-01 / P-6）

- 新增 **TASK-031**（P0）：按 `03-art-design.md` §1.4 把 **B-1~B-7 共享基线**追加到 `public/styles.css` 末尾 `/* ---- FLOW-001 共享基线 ---- */` 段，不改既有段、不新建 CSS 文件、不注入 `<style>`。
- 5 张页面卡（TASK-005/006/007/018/028）**只在 `public/styles.css` 末尾追加各自前缀段**（`pm-`/`pp-`/`mp-`/`pw-`/`gp-`），不改共享基线/既有段/其它页段；因共享 `public/styles.css`，P0 三页卡与 TASK-031 按依赖链串行（TASK-031 → TASK-005 → TASK-006 → TASK-007）；TASK-018/TASK-028 位于后续阶段，天然在先序页卡完成之后。
- 页面样式采用 `public/styles.css` 追加方案（P-6），无构建链、无外链资源。

### 2. 33 条 UI 缺口口径（G-01~G-33）

- **G-02**：U1/U8/U10 页内切页选中视觉采用 `.ln-tab.on` 同值（`--brand` 底 + 白字）；`.mk-tabs` 仅作尺寸参考。
- **G-03/G-04**：新动效统一 clamp 到 ≤150ms（抖动/闪/评分环均为 150ms）；无持续动画；繁忙态 = `disabled` + 文案切换 + `opacity:.55`（不做旋转动画）。
- **G-05**：按设计 §4.2/§9 的显式值落地「模拟盘绿盈红亏、买绿卖红、看多绿/看空红」，使用 gp 自有类（`.gp-pos/.gp-neg`、`.gp-side-buy/.gp-side-sell`），**不复用**既有 `.up/.down`（避免与投资页语义串用）。
- **G-06**：后端健康状态枚举不变（`healthy|unhealthy|timeout|unknown|error`）；前端 `error` 映射为 `.tag.warn`「不可用」，摘要计入不可用，`title` 显示 error 文本。
- **G-07**：编辑规则成功提示「已保存规则 <name>」。
- **G-08**：编辑态「名称」「类型」只读（`disabled`）；其余字段可改。
- **G-09**：密码库「复制」走 `GET /api/password-manager/items/:id/value` 取明文写剪贴板，不切换显示态。
- **G-10**：密码库值作为名称单元格第二行 `.pw-val` 展示（不单设列）。
- **G-11**：AC-47 的锁定确认按美术建议落地：`workbenchConfirm({title:'锁定密码库',message:'锁定后需要重新输入主密码才能查看条目。',okText:'锁定'})`。
- **G-12~G-14、G-17~G-33**：按 `03-art-design.md` §8 表内「美术建议口径」执行（含文案：G-12 暂用 §8 原文；G-13 页面优先展示服务端 `error.message`、兜底固定串；G-14 默认折叠 + 展开容器 `max-height:60vh` 内部滚动；G-17「添加节点」「添加连线」；G-18 condition 枚举 `always|true|false` + 标签 总是/条件成立/条件不成立；G-19 不做拖拽仅 ↑/↓；G-20 gp 导出 `hint:'模拟盘：不动真钱，行情用工作台现有报价，AI 用 DSH'`；G-22 截断文案 `{maxRows}` 用响应 `count`；G-23 优先服务端 `error.message`；G-24 configured 但页面无 token 时显示解锁卡片；G-25 成功以视图切换/关闭弹窗为反馈；G-26 进入不自动生成；G-27 复用「刷新」；G-28 本期不做分组编辑/删除 UI；G-29 无成交不渲染表格、截断用「已截断」；G-30 K 线无数据显示 `—` + `title="没有 K 线数据"`；G-31 不做未保存草稿守卫；G-32 写操作统一「<动词>失败：{message}」；G-33 健康检查结果不持久化）。
- 上述口径仅为 UI/交互/文案落地细则，**不修改 `01-design.md` 的 AC-1~AC-55 判定标准**；`03-art-design.md` frontmatter 置 `reviewed`（G2' 通过）。

### 3. gp 报价只读路由增量（P-4 / G-15）

- 采纳美术建议：**TASK-025（`gp-ledger`）新增 1 条只读路由** `GET /api/gp/quote?code=`：
  - 200 `{ok:true, code, name?, price:number|null, changePct:number|null, at}`；`code` 经 `toSymbol` 归一化，非法 → 400 `CODE_INVALID`；取价只用 `market-quote.quotes([symbol])`；缺价 `price:null` / `changePct:null`（不报 409）；不查/不写账本、不写 `config.json`；
  - 供 TASK-028 下单预估金额/手续费实时显示；路由总数 61→62，TASK-029 文档与 TASK-030 断言同步计数。
- **TASK-028** 通过 `/api/plugins` 读取 `gp-ledger.values` 中的 `feeRate/minFee/lotSize/maxPositionPct/maxPositions`，并用 `/api/gp/quote` 取所选代码现价；缺价时预估显示 `—` + `title="提交后按最新报价成交"`。

### 4. 跨卡字段契约（P-3 / G-16 / G-18）

- `stock-analysis` 的 `score` 结构固定为 `{total, parts:{trend,rsi,macd,momentum}, rating:'bullish'|'neutral'|'bearish'}`；`GET /api/stock-analysis/score` 响应另带 `thresholds:{buy,sell}`；`/analyze` 的 `score` 直接复用该结构。
- `gp-strategy.nodeTypes()` 的 `configFields` 项契约固定为 `{key, label, type, options?, placeholder?}`，其中 `type ∈ 'text'|'number'|'select'|'boolean'|'codes'`，`options` 为 `[{value,label}]`（`select` 用）；`codes` 以逗号分隔 ↔ 数组；未知类型前端回退文本框。
- 策略图 `condition` 枚举固定为 `'always' | 'true' | 'false'`（标签 总是/条件成立/条件不成立）。
- 以上契约写入 TASK-021/022/026/027/028 卡面，由消费侧按此实现。

### 5. TASK-002 实现回报的裁定

- `GET /api/port-manager/proxies?type=`：显式 `type` 不在 8 类 → **400 `TYPE_UNSUPPORTED`**（按 AC-11；设计 §3.3 表中「非法 → 空数组」一句以本裁定为准，空值 `type=` 按未过滤处理）。
- `https` 健康检查：保持 `fetch` 默认 TLS 证书校验（不照搬原 `ssl=False`）；自签证书服务按 `unhealthy/error` 处理，QA 的 AC-10 使用本地 `http`/`tcp` 验证；属已知限制。
- `readJson` 既有 helper 对畸形 JSON/超限体的响应为 `{ok:false,error:{message}}`（无 `code`）：**属框架既有行为，豁免 AC-55 的「畸形 JSON」抽样**；有效 JSON 的字段非法/缺参/插件停用仍必须带 `error.code`。
- 真实 `port_datas.json` 的 tcp 桶存在同名项 `fnos_https`：沿用原 `PortDatabase` 语义——同类型桶内首个命中，新建同名 409 `DUPLICATE`。

## 理由

1. 美术缺口多属落地细则，若逐条回改 G1 设计会阻塞开发；以 DECISION 固定口径并保留 AC 判定标准不变，可审计且不降低验收质量。
2. `public/styles.css` 是唯一跨页共享文件，不新增 TASK-031 并串行写会触发 LESSON-004/LESSON-009 并行撞车；基线卡 + 串行依赖是成本最低的解法。
3. gp 实时预估需要任意代码现价，工作台现有接口无通用报价端点；补一条只读 `/api/gp/quote` 复用 `market-quote` 最小且不破坏「以现有为基板」原则。
4. 跨卡字段契约（score/configFields/condition）在实现前固定，避免 TASK-021/022 与 026/027/028 各写一套导致返工（LESSON-030）。

## 影响面

- 任务板：新增 TASK-031（P0，`public/styles.css`）；TASK-005/006/007/018/028 增加 `TASK-031` 依赖并 touches-files 追加 `public/styles.css`（各自前缀段串行）；TASK-025 增加 `/api/gp/quote` 路由；TASK-021/022/026/027/028 卡面补字段契约。
- `03-art-design.md` frontmatter `status: reviewed`；`art-assets/` 保持空。
- 未改 `01-design.md` AC 判定；`docs/` 与 `README` 在 TASK-029 同步（路由 62 条、共享基线说明）。

## 关联

- 来源：`03-art-design.md` §8/§9；TASK-002 任务卡「发现与建议」；用户授权「剩下内容自动开发」。
- 相关：DECISION-001（插件映射）、DECISION-004（gp 基板复用）。
