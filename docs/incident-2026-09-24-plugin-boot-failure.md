# 事故报告：重装后 GUI 打不开 —— `invalid plugin … received undefined`（2026-09-24）

> **一句话**：重新安装面板插件时，profile 里**已修复的 `client.js` 被上游生成物覆盖**，
> 而该版本工厂缺 `return module.exports;` → 客户端加载期模块导出为 `undefined`
> → DSH boot 中止，页面显示 `Failed to load plugins`，整个 GUI 进不去。

---

## 1. 现象

安装完成后访问 DSH，页面只剩一行报错，无法进入：

```
HARNESS
Failed to load plugins
invalid plugin, expect function or object with an "apply" method, received undefined
```

- 影响面：**全部 GUI**（不只面板插件，整个 web 前端 boot 失败）
- 发生时机：`重新安装插件之后`，重启 DSH 首次加载即出现
- 与历史事故（2026-09-18 落点/包名不一致）**症状相同、根因不同**，见第 3 节

---

## 2. 根因

### 2.1 失败链条

```
client/client.js 的模块工厂（__ModuleLoader__.define 的第三个参数）末尾
没有 return module.exports;
        ↓
工厂执行完返回 undefined → 该模块的导入结果 = undefined
        ↓
cordis 客户端 entries 初始化：registry.plugin(undefined)
        ↓
抛错：invalid plugin, expect function or object with an "apply" method, received undefined
        ↓
ClientEntries.start() 的 Promise.all 无 try/catch 兜底 —— 单个插件失败即整体中止
        ↓
页面显示 “Failed to load plugins”，GUI 完全无法进入
```

> 关键点：这条报错**不代表 `apply` 写错了**，它的真实含义是
> 「加载器拿到的值就是 `undefined`」。`undefined` 有两个来源，
> 分别是 A 类（包没解析到）和 B 类（工厂没 return），见第 3 节。

### 2.2 证据

| 证据 | 命令 | 结果 |
|---|---|---|
| 文件被重装覆盖 | `stat -c '%y' …/dsh-plugin-repo-manager/client/client.js` | `2026-09-24 06:48:18`（本次重装时刻） |
| 工厂缺 return | `grep -c 'return module.exports' …/client/client.js` | **0** |
| 全盘唯一命中 | 扫描 profile 内所有 client bundle | 仅 repo-manager 一个模块存在此缺陷 |
| 上游无修复 | `git status --porcelain` | `panels/dsh-plugin-repo-manager/*` 当日被更新（pull） |

### 2.3 为什么「一重装就坏」

```
上游源码（无修复）
   │  git pull（update-and-install.sh）
   ▼
panels/dsh-plugin-repo-manager/          ← 源工程（生成物的产地）
   │  install-to-profile.sh（复制到 profile）
   ▼
profiles/web/node_modules/dsh-plugin-repo-manager/   ← DSH 实际加载的那份
   │  重启 DSH
   ▼
boot 崩溃
```

**profile 里是「独立副本」，不是软链接** —— 修好副本只能保一时；
只要源工程/上游仍是旧版，每次重装都会把缺陷重新带进来（本次即为回归）。

---

## 3. 两类 `received undefined` 的区分（新增判据）

| | A 类：包没解析到（历史事故 2026-09-18） | B 类：工厂没 return（本次事故） |
|---|---|---|
| 值为何是 undefined | Node 找不到包，导入空 | 模块解析成功，但工厂返回空 |
| 报错阶段 | 服务端启动早期 | **客户端加载期**（页面已渲染到 boot 过程） |
| 典型原因 | 落点与包名不一致 / `node_modules` 链接失效 / 入口无 `apply` 导出 | client bundle 生成物缺 `return module.exports;` |
| 排查入口 | `ls -d <profile>/node_modules/<包名>`、`cordis.patch.yml` 的 `name` | `grep -c 'return module.exports' <插件>/client/client.js` |
| 修法 | 重跑 `scripts/install-to-profile.sh` | 跑 `scripts/patch-repo-manager-client.py`（已内置进安装流程） |

> 速记：**看栈**。栈里出现 `_init` / `registry.plugin`（客户端 entries）→ 查 B 类；
> 服务端起不来、日志里有 module not found → 查 A 类。

---

## 4. 本次处理

### 4.1 立即修复：4 处缺陷（token 级补丁，三份文件同步）

| # | 缺陷 | 后果 | 修法 |
|---|---|---|---|
| ① | 工厂缺 `return module.exports;` | **本次 boot 崩溃的直接原因** | 末尾补 `return module.exports;` |
| ② | 缺 jsx 兼容层 | 打开面板时崩溃（`jsx(type, config, ...children)` 多参 children 不被 react/jsx-runtime 接受） | 用 `__jsxRaw` 包装 `jsx/jsxs`，把多参 children 归入 `props.children`，`config` 为 null 时兜底 `{}` |
| ③ | 侧边栏注册到 `'sidebar'` | `'sidebar'` 是 **single 插槽**，会挤掉官方侧边栏 | 改注册到 `'sidebar.panellist'`（inject 与 name 两处） |
| ④ | 缺 `inject` 声明 | `apply` 可能在 `slots`/`locale` 服务就绪前执行 | 导出 `inject = ['slots', 'locale']` |

**修补的三份文件**（缺一不可）：

```bash
# ① DSH 实际加载的副本（最关键）
/root/.dsh/profiles/web/node_modules/dsh-plugin-repo-manager/client/client.js
# ② 源工程副本（下次安装的产地）
/root/DSHPlugins/panels/dsh-plugin-repo-manager/client/client.js
# ③ 生成器模板（保证再生成时不再产出缺陷）
/root/DSHPlugins/panels/dsh-plugin-repo-manager/generate-client.mjs
```

### 4.2 防回归机制（重点）

**新增 `scripts/patch-repo-manager-client.py`** —— 幂等补丁脚本：

- token 级字符串匹配，**不依赖缩进/上下文**，上游小改版也能命中
- 已修复的文件自动跳过（打印 `[跳过-已修复]`），可反复执行
- 退出码：`0` 可继续，`1` 有未匹配项（提示人工检查）
- **路径规则**（与仓库 2.10「宿主路径必须运行时探测」一致）：
  仓库内路径由脚本自身位置**运行时推导**，不写死；已安装副本属宿主数据区，一律**显式传参**
- 用法：不带参数 = 修仓库内源工程两份；安装脚本以显式传参方式修已安装副本（见下）

**已挂入 `scripts/install-to-profile.sh` 第 4.5 步**：

- 每次安装/更新后自动修补 **profile 内已安装的副本** → **「重装即自愈」**
- 只动 profile 副本，**不修改 git 工作区**，避免影响后续 `git pull`
- 修补失败仅告警，不阻断安装

### 4.3 验证结果

重启 DSH 后全新加载（CDP 探针，含模块导入结果拦截 + 页面文本比对）：

```json
{
  "cerrors": [],          // 控制台错误 0 条
  "nullishImports": [],   // undefined 导入 0 个
  "threws": [],           // 异常抛出 0 次
  "pageText": "🧩 Into the Unknown Preview DSHPlugins …"   // 应用界面完整渲染
}
```

修复前同位置可捕获到 `@zhangfengshun/dsh-remote-ssh => undefined` 的导入记录；
修复后为空，页面正常进入。

仓库自带校验器 `python3 scripts/validate_repo.py` 复跑：**101 通过 / 0 失败 / 1 警告**
（警告为已登记豁免），即本次改动（新增补丁脚本 + 安装脚本第 4.5 步）通过仓库自身门禁。

---

## 5. 遗留事项（上游待办）

本地补丁与安装脚本只能保住「本机运行时」；**根治必须回到上游源码**，
否则每次 `git pull` 后仓库源码再次回到旧版本（运行时由 4.5 步兜底，但仓库/测试仍会暴露缺陷）：

- [ ] 生成器模板末尾确保输出 `return module.exports;`
- [ ] `react/jsx-runtime` 调用处兼容多参 children（兼容层代码见 `scripts/patch-repo-manager-client.py`）
- [ ] 侧边栏注册改为 `'sidebar.panellist'`（inject 与 name 两处）
- [ ] 导出 `inject = ['slots', 'locale']`
- [ ] 本仓库当前工作区的修复（`panels/.../client.js`、`generate-client.mjs`、
      `install-to-profile.sh`、新增补丁脚本）**建议 commit**，否则下次 `git pull` 会被覆盖/报冲突；
      新脚本入库用 `git add --chmod=+x`（仓库可执行位检查只读 git 索引，
      **未入库的新文件是盲区**，2026-09-18 已实测漏过 25 个脚本）
- [ ] **补测试（本次暴露的门禁缺口）**：现有 10 个 `test-*.mjs` 对本次缺陷**零覆盖**
      （`__ModuleLoader__` / `return module.exports` / `sidebar.panellist` 命中数全为 0）。
      建议新增断言（可并入 `test-sidebar.mjs` 或新开 `test-client-bundle.mjs`）：
      ① client bundle 必须含 `return module.exports;`
      ② 侧边栏注册必须是 `'sidebar.panellist'`（`'sidebar'` 为 single 插槽）
- [ ] 如有 CI：把 `python3 scripts/patch-repo-manager-client.py` 作为检查项
      （修复齐全时输出「跳过-已修复」、退出码 0，可作通过判据）

---

## 6. 附录

### 6.1 诊断命令速查

```bash
# ① 症状确认：模块工厂是否缺 return（0 = 有病）
grep -c 'return module.exports' <插件>/client/client.js

# ② 全盘扫描：profile 内所有 client bundle 的同一缺陷
find /root/.dsh/profiles -name "*.js" \( -path "*/client/*" -o -name "client.js" \) \
  -not -path "*/.pnpm/*" | while read f; do
    grep -q "__ModuleLoader__" "$f" && ! grep -q "return module.exports" "$f" \
      && echo "⚠️ 缺 return: $f"
  done

# ③ 修补（幂等）：默认修仓库内源工程两份
python3 /root/DSHPlugins/scripts/patch-repo-manager-client.py
#    已安装副本（DSH 实际加载的那份，宿主路径显式传参）：
python3 /root/DSHPlugins/scripts/patch-repo-manager-client.py \
  <profile>/node_modules/dsh-plugin-repo-manager/client/client.js

# ④ 语法自检（修补后必做，防止字符串替换破坏文件）
node --check <插件>/client/client.js && echo OK
```

### 6.2 相关文件

| 文件 | 角色 |
|---|---|
| `panels/dsh-plugin-repo-manager/client/client.js` | 源工程客户端产物（需补丁） |
| `panels/dsh-plugin-repo-manager/generate-client.mjs` | 客户端产物生成器（需补丁，根治点） |
| `profiles/web/node_modules/dsh-plugin-repo-manager/client/client.js` | DSH 实际加载的副本 |
| `scripts/patch-repo-manager-client.py` | 幂等补丁脚本（本次新增） |
| `scripts/install-to-profile.sh` | 安装脚本（本次新增第 4.5 步自动修补） |
| `docs/FAQ.md` Q4b | 同类报错的排查入口（已补充 B 类根因） |

### 6.3 时间线

| 时间 | 事件 |
|---|---|
| 2026-09-23 | 首次修复 4 处缺陷（当时结论：修复后可用） |
| 2026-09-24 06:48 | 上游更新 + 重新安装 → profile 副本被覆盖为无修复版本 |
| 2026-09-24 | GUI 打不开（本报告第 1 节报错）→ 定位、再修复、加防回归、验证通过 |
