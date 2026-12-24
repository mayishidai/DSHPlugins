# panels/ — 运行时 / 面板型插件

放 **带 UI 的运行时插件**（DSH extensions 的 Cordis 双半包：host + client）。
它们不是被「调用」的技能，而是作为扩展动态包加载后出现在 Web GUI 里。

## 目录约定

```
panels/<name>/
├── src/                    # host 半（服务端逻辑）
│   ├── index.ts
│   └── client/             # client 半源码
├── client/                 # 预编译客户端 bundle
├── cordis.patch.yml        # Cordis 配置（含 repoDir 等运行时配置）
├── package.json
├── generate-client.mjs     # client bundle 生成脚本
├── scripts/
│   ├── install.sh          # 转发桩 → 仓库根 scripts/install-to-profile.sh（唯一实现）
│   └── test-*.mjs          # 插件自测
└── README.md / INSTALL.md / IMPLEMENTATION.md / FINAL.md
```

## 与 skills/ 的本质区别

| | skills/ | panels/ |
|---|---|---|
| 机制 | `dsh-skill-filesystem` 扫描 | DSH extensions（Cordis 双半包） |
| 形态 | 指令型能力 | 有 UI 的运行时扩展 |
| 安装 | 复制到 `$DSH_HOME/skills/` | 复制到 profile 的 `node_modules/<包名>/`（**必须与包名一致**） |
| 生效 | 自动发现，通常无需重启 | 需重启 DSH + 配 `cordis.patch.yml` |

## 当前收录

| 面板 | 说明 |
|---|---|
| [dsh-plugin-repo-manager](dsh-plugin-repo-manager/) | 侧边栏入口行（`sidebar.panellist`，New Session 下方）打开主界面工作区面板：列技能、装/卸、版本检测与一键更新 |
| [dsh-ai-capability-nav](dsh-ai-capability-nav/) | 左侧栏「AI 能力」入口行：只读浏览本仓库四类能力，并可一键在能力目录新建 DSH 会话 |

## 无编译链面板（本仓库允许的第二种形态）

`dsh-ai-capability-nav` 不使用 `tsc`：`src/` 里是纯 ESM + `React.createElement`，
`node scripts/build.mjs` 只做「同步到 dist/ 与 client/ + 语法/导出校验」。

理由：本仓库的前提是**产物已入库、目标机没有 Node 工具链**。能不用编译器就不用 ——
少一层依赖，就少一类「换机器构建失败」。新增此类面板时遵守同样的硬约束：
`dist/index.js` 与 `client/client.js` 必须入库、`main` 指向 `dist/index.js`、
入口同时提供具名与默认导出。

## 注意

`dsh-plugin-repo-manager` 的扫描目录 `repoDir` 指向本仓库的 **`skills/`**：

```yaml
repoDir: '/vol1/1000/AI/DSHPlugin/skills'
```

仓库目录结构调整后必须同步这个值，否则管理面板会扫不到技能（列表变空）。
详见 `panels/dsh-plugin-repo-manager/cordis.patch.yml`。
