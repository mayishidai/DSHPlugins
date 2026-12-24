# dsh-ai-capability-nav

DSH web 面板插件：**主界面左侧竖条按钮 + 「AI 能力」导航面板**。

面板只做导航与说明，**不自己接 AI**：模型、凭据、工具、沙箱、技能与会话全部复用 DSH 本体，
所以能力仓库（技能 / 智能体 / MCP / 面板）不再各自重复接入一遍 AI。

## 能力范围

- 只读扫描能力仓库根目录下的 `skills/` `agents/` `mcps/` `panels/`，按类型分组展示
- 搜索（名称 / 描述 / 目录名）+ 类型筛选
- 卡片详情：读取 `SKILL.md` / `README.md` 预览（白名单，路径穿越防护，200KB 截断）
- 每张卡片可「新建 DSH 会话」：只把能力目录作为会话 cwd，其余交给 DSH
- 已安装状态：技能看 `$DSH_HOME/skills/<id>`，面板看 `profiles/<profile>/node_modules/<name>`

**不做**安装 / 卸载 / 写文件 —— 这些仍由 `dsh-plugin-repo-manager` 负责，本插件对仓库永远只读。

## 安装

```bash
cd panels/dsh-ai-capability-nav
node scripts/build.mjs        # 同步 src/ → dist/、client/，并校验
```

随后把整个目录复制到目标 profile 的 `node_modules/<包名>`，在 profile 的
`package.json` 里登记 `dependencies` 与 `dsh.profile.bundles`，重启 `dsh web` 即可。

四处名字必须一致（加载成败问题，不是风格问题）：

1. `package.json` 的 `name` = `dsh-ai-capability-nav`
2. `cordis.patch.yml` 里 loader entry 的 `name`
3. profile `package.json` 的 `dependencies` key
4. 物理目录 `node_modules/<name>`

## 配置（`cordis.patch.yml`）

| 字段 | 默认 | 说明 |
|---|---|---|
| `showSidebarButton` | `true` | 是否注册左侧竖条按钮；`false` 时整个不注册（不是渲染空占位） |
| `sidebarTitle` | `AI 能力` | 按钮 hover 提示与无障碍标签 |
| `profile` | `web` | 判断面板型能力是否已安装时使用的 profile 名 |
| `root` | 空 | 能力仓库根目录；留空则按 `DSH_CAPABILITY_ROOT` → `~/DSHPlugins` → `$DSH_HOME` 同级 逐级探测 |

## HTTP 接口（只读，GET）

面板与同源脚本共用，前缀 `/api/ai-capability`：

| 路径 | 说明 |
|---|---|
| `/list` | 分组后的能力清单（含 root、warnings、scannedAt） |
| `/read?type=&id=&file=` | 读取白名单文件（`SKILL.md` / `README.md` / `SOURCE.md` / `manifest.json` / `package.json`） |
| `/health` | 根目录、DSH_HOME、profile、前缀自检 |

## 目录

```
src/index.js      服务端半（扫描 + 只读 API）
src/client.js     浏览器半（侧栏按钮 + 面板）
dist/index.js     产物（由 build 同步，入库）
client/client.js  产物（由 build 同步，入库）
```
