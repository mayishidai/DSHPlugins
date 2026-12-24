/**
 * dsh-ai-capability-nav — 服务端半（host half）
 *
 * 职责只有两件：
 *   1. 扫描「AI 能力仓库」目录，把结果整理成面板能直接渲染的结构；
 *   2. 通过 DSH 自己的 webServer 暴露**只读** HTTP 接口给同源面板。
 *
 * 刻意不做的事（与原始诉求对应）：
 *   - 不引入模型 SDK、不读 API Key、不自己建会话：
 *     「使用 AI 能力」全部复用 DSH 本体（模型、凭据、工具、沙箱、技能、会话）；
 *   - 不写任何文件：仓库永远只读，安装/卸载仍由 dsh-plugin-repo-manager 负责。
 *
 * 目录约定（与 DSHPlugins 一致）：
 *   <root>/skills/<id>/  <root>/agents/<id>/  <root>/mcps/<id>/  <root>/panels/<id>/
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

export const name = 'dsh-ai-capability-nav'

/** 不强制依赖 webServer：它可能晚于本插件就绪，用 ctx.inject 等待（见 apply）。 */
export const inject = []

const API_PREFIX = '/api/ai-capability'
const MAX_READ_BYTES = 200 * 1024
const MAX_DESCRIPTION_CHARS = 600

/** 面板展示的能力类型；顺序即面板里的分组顺序。 */
const TYPES = [
  { key: 'skills', dir: 'skills', label: '技能' },
  { key: 'agents', dir: 'agents', label: '智能体' },
  { key: 'mcps', dir: 'mcps', label: 'MCP' },
  { key: 'panels', dir: 'panels', label: '面板' },
]

/** 面板允许读取的文件白名单（防止把能力目录当通用文件读取器）。 */
const READABLE_FILES = new Set(['SKILL.md', 'README.md', 'SOURCE.md', 'manifest.json', 'package.json'])

const DEFAULT_CONFIG = {
  root: '',
  profile: 'web',
  showSidebarButton: true,
  sidebarTitle: 'AI 能力',
}

function resolveDshHome() {
  const fromEnv = process.env['DSH_HOME']
  return fromEnv && fromEnv.trim() ? resolve(fromEnv) : join(homedir(), '.dsh')
}

/**
 * 解析能力仓库根目录。
 *
 * 不写死宿主路径（换机器就废）：按 config → 环境变量 → 家目录 → DSH_HOME 同级 逐级探测，
 * 取第一个真实存在的；都不存在时返回最后一个候选，让面板把「目录不存在」显示出来，
 * 而不是静默给一个空列表。
 */
function resolveRoot(config) {
  const candidates = []
  if (config && config.root) candidates.push(String(config.root))
  if (process.env['DSH_CAPABILITY_ROOT']) candidates.push(process.env['DSH_CAPABILITY_ROOT'])
  candidates.push(join(homedir(), 'DSHPlugins'))
  candidates.push(join(dirname(resolveDshHome()), 'DSHPlugins'))

  for (const candidate of candidates) {
    if (existsSync(candidate)) return resolve(candidate)
  }
  return resolve(candidates[candidates.length - 1])
}

function readJsonSafe(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** 极简 frontmatter 解析：只认 `key: value` 单行，够 SKILL.md 的 name/description 用。 */
function parseFrontMatter(text) {
  if (!text.startsWith('---')) return {}
  const end = text.indexOf('\n---', 3)
  if (end < 0) return {}
  const out = {}
  for (const line of text.slice(3, end).split('\n')) {
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.+)$/.exec(line.trim())
    if (!match) continue
    let value = match[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[match[1]] = value
  }
  return out
}

function clampText(value) {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()
  return text.length > MAX_DESCRIPTION_CHARS ? `${text.slice(0, MAX_DESCRIPTION_CHARS)}…` : text
}

/** 已安装判定：技能看 $DSH_HOME/skills，面板看 profile 的 node_modules；其余类型不猜。 */
function isInstalled(typeKey, id, displayName, dshHome, profile) {
  try {
    if (typeKey === 'skills') return existsSync(join(dshHome, 'skills', id))
    if (typeKey === 'panels') {
      const nodeModules = join(dshHome, 'profiles', profile, 'node_modules')
      return existsSync(join(nodeModules, displayName)) || existsSync(join(nodeModules, id))
    }
  } catch {
    /* 只读探测失败一律当作「未知」 */
  }
  return null
}

function describeItem(fullPath, dirName, typeKey, dshHome, profile) {
  const manifest = readJsonSafe(join(fullPath, 'manifest.json'))
  const pkg = readJsonSafe(join(fullPath, 'package.json'))
  const skillPath = join(fullPath, 'SKILL.md')
  const hasSkill = existsSync(skillPath)
  const frontMatter = hasSkill ? parseFrontMatter(readFileSync(skillPath, 'utf8')) : {}

  const displayName = manifest?.name || pkg?.name || frontMatter.name || dirName
  const description = clampText(
    manifest?.description || pkg?.description || frontMatter.description || '',
  )
  let mtime = 0
  try {
    mtime = statSync(fullPath).mtimeMs
  } catch {
    /* 目录被并发改动时忽略 */
  }

  return {
    id: dirName,
    name: displayName,
    type: typeKey,
    path: fullPath,
    description,
    version: manifest?.version || pkg?.version || '',
    hasSkill,
    installed: isInstalled(typeKey, dirName, displayName, dshHome, profile),
    mtime,
  }
}

function scan(root, dshHome, profile) {
  const groups = {}
  const items = []
  const warnings = []

  if (!existsSync(root)) {
    return { groups, items, warnings: [`能力仓库根目录不存在: ${root}`], total: 0 }
  }

  for (const type of TYPES) {
    const groupDir = join(root, type.dir)
    let entries = []
    try {
      entries = existsSync(groupDir)
        ? readdirSync(groupDir, { withFileTypes: true }).filter((entry) => entry.isDirectory())
        : []
    } catch (error) {
      warnings.push(`${type.dir}: ${error?.message || '读取失败'}`)
    }

    const groupItems = []
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      try {
        const item = describeItem(join(groupDir, entry.name), entry.name, type.key, dshHome, profile)
        groupItems.push(item)
        items.push(item)
      } catch (error) {
        warnings.push(`${type.dir}/${entry.name}: ${error?.message || '解析失败'}`)
      }
    }

    groupItems.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
    groups[type.key] = groupItems
  }

  return { groups, items, warnings, total: items.length }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * 把请求路径归一化成相对本插件前缀的子路径。
 *
 * 前缀路由的 handler 收到的是「剥掉前缀」还是「完整路径」，取决于宿主实现；
 * 两种都兼容，否则一旦猜错就会整片落进 404，而现象只是「面板空列表」。
 */
function normalizeSubPath(pathname, prefix = API_PREFIX) {
  let path = pathname || ''
  const queryIndex = path.indexOf('?')
  if (queryIndex >= 0) path = path.slice(0, queryIndex)
  if (path === prefix) return '/'
  if (path.startsWith(`${prefix}/`)) path = path.slice(prefix.length)
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path || '/'
}

function isInsideDir(base, target) {
  const rel = relative(resolve(base), resolve(target))
  if (!rel) return false
  if (rel.startsWith('..')) return false
  if (isAbsolute(rel)) return false
  return true
}

function buildContext(config) {
  const dshHome = resolveDshHome()
  return {
    root: resolveRoot(config),
    dshHome,
    profile: String(config?.profile || DEFAULT_CONFIG.profile),
  }
}

function handleRead(url, res, env) {
  const typeKey = url.searchParams.get('type') || ''
  const id = url.searchParams.get('id') || ''
  const file = url.searchParams.get('file') || 'SKILL.md'

  const type = TYPES.find((entry) => entry.key === typeKey)
  if (!type) return sendJson(res, 400, { ok: false, error: { code: 'BAD_TYPE', message: `未知类型: ${typeKey}` } })
  if (!/^[A-Za-z0-9._-]+$/.test(id) || id.startsWith('.')) {
    return sendJson(res, 400, { ok: false, error: { code: 'BAD_ID', message: '目录名不合法' } })
  }
  if (!READABLE_FILES.has(file)) {
    return sendJson(res, 400, {
      ok: false,
      error: { code: 'BAD_FILE', message: `只允许读取: ${[...READABLE_FILES].join(', ')}` },
    })
  }

  const target = join(env.root, type.dir, id, file)
  if (!isInsideDir(join(env.root, type.dir), target)) {
    return sendJson(res, 403, { ok: false, error: { code: 'OUTSIDE_ROOT', message: '路径越界' } })
  }
  if (!existsSync(target)) {
    return sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: `文件不存在: ${file}` } })
  }

  const raw = readFileSync(target)
  const truncated = raw.byteLength > MAX_READ_BYTES
  return sendJson(res, 200, {
    ok: true,
    file,
    path: target,
    truncated,
    content: raw.subarray(0, MAX_READ_BYTES).toString('utf8'),
  })
}

function createHandler(config) {
  return function handler(req, res) {
    try {
      const env = buildContext(config)
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      const subPath = normalizeSubPath(url.pathname)

      if (req.method !== 'GET') {
        return sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: '只支持 GET（只读接口）' } })
      }

      if (subPath === '/health') {
        return sendJson(res, 200, {
          ok: true,
          root: env.root,
          rootExists: existsSync(env.root),
          dshHome: env.dshHome,
          profile: env.profile,
          api: API_PREFIX,
        })
      }

      if (subPath === '/list') {
        const scanned = scan(env.root, env.dshHome, env.profile)
        return sendJson(res, 200, {
          ok: true,
          root: env.root,
          rootExists: existsSync(env.root),
          types: TYPES.map(({ key, label }) => ({ key, label })),
          total: scanned.total,
          groups: scanned.groups,
          items: scanned.items,
          warnings: scanned.warnings,
          scannedAt: Date.now(),
        })
      }

      if (subPath === '/read') {
        return handleRead(url, res, env)
      }

      return sendJson(res, 404, {
        ok: false,
        error: { code: 'NOT_FOUND', message: `接口不存在: ${subPath}` },
      })
    } catch (error) {
      return sendJson(res, 500, {
        ok: false,
        error: { code: 'INTERNAL_ERROR', message: error?.message || String(error) },
      })
    }
  }
}

export function apply(ctx) {
  // 行配置来自加载器注入的 `config` 服务；`aiCapabilityConfig` 是本插件自己提供的
  // 兼容名（客户端半读它）。两者都没有时用默认值 —— 不能因为配置缺失就不出面板。
  const config = {
    ...DEFAULT_CONFIG,
    ...(ctx.get?.('config') || {}),
    ...(ctx.get?.('aiCapabilityConfig') || {}),
  }
  const env = buildContext(config)

  // 客户端半通过同名服务读取展示配置（与现有面板插件的做法一致）。
  ctx.provide?.('aiCapabilityConfig', {
    root: env.root,
    profile: env.profile,
    showSidebarButton: config.showSidebarButton !== false,
    sidebarTitle: config.sidebarTitle || DEFAULT_CONFIG.sidebarTitle,
  })

  let registered = false
  const register = (webServer) => {
    if (registered || !webServer || typeof webServer.register !== 'function') return
    registered = true
    webServer.register({ kind: 'prefix', path: API_PREFIX, handler: createHandler(config) })
  }

  // webServer 可能晚于 apply 就绪：先同步取一次，取不到就等它出现（只注册一次）。
  const webServer = ctx.get?.('webServer')
  if (webServer) register(webServer)
  else ctx.inject?.(['webServer'], (webCtx) => register(webCtx?.webServer ?? webCtx?.get?.('webServer')))
}

export default { name, inject, apply }
