#!/usr/bin/env node
/**
 * 冒烟测试：不启动 DSH，直接用一个假 ctx 挂载宿主半，
 * 再用假 req/res 打真实 handler。覆盖：
 *   /health、/list、/read、白名单外文件、路径穿越、未知接口、非 GET。
 */

import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const plugin = await import('file://' + join(resolve(here, '..'), 'dist', 'index.js'))

const routes = []
const ctx = {
  get(name) {
    if (name === 'webServer') return { register: (route) => routes.push(route) }
    return undefined
  },
  provide() {},
}

plugin.apply(ctx)

if (routes.length !== 1) throw new Error(`期望注册 1 条路由，实际 ${routes.length}`)
const route = routes[0]
if (route.path !== '/api/ai-capability') throw new Error(`前缀不对: ${route.path}`)

function call(method, url) {
  return new Promise((resolveCall, reject) => {
    const res = {
      status: 0,
      headers: {},
      body: '',
      writeHead(status, headers) {
        this.status = status
        this.headers = headers || {}
      },
      end(chunk) {
        this.body = chunk || ''
        try {
          resolveCall({ status: this.status, json: JSON.parse(this.body) })
        } catch {
          reject(new Error(`响应不是 JSON: ${this.body.slice(0, 80)}`))
        }
      },
    }
    try {
      route.handler({ method, url }, res)
    } catch (error) {
      reject(error)
    }
  })
}

const checks = []
function check(name, condition, detail) {
  checks.push({ name, ok: !!condition, detail })
  console.log(`${condition ? '✓' : '✗'} ${name}${condition ? '' : '  ← ' + detail}`)
}

const health = await call('GET', '/api/ai-capability/health')
check('health: 200 且 ok', health.status === 200 && health.json.ok === true, JSON.stringify(health.json).slice(0, 200))
check('health: 解析到根目录', typeof health.json.root === 'string' && health.json.root.length > 0, health.json.root)

const list = await call('GET', '/api/ai-capability/list')
check('list: 200 且 ok', list.status === 200 && list.json.ok === true, JSON.stringify(list.json).slice(0, 200))
check('list: 有分组结构', list.json.groups && typeof list.json.groups === 'object', '缺 groups')
check('list: 条目数与 total 一致', (list.json.items || []).length === list.json.total, `${(list.json.items || []).length} vs ${list.json.total}`)
console.log(`  根目录=${list.json.root} 条目=${list.json.total} 告警=${(list.json.warnings || []).length}`)

const firstSkill = (list.json.groups.skills || [])[0]
if (firstSkill) {
  const read = await call('GET', `/api/ai-capability/read?type=skills&id=${encodeURIComponent(firstSkill.id)}&file=SKILL.md`)
  check('read: 读取 SKILL.md', read.status === 200 && read.json.ok === true && read.json.content.length > 0, JSON.stringify(read.json).slice(0, 120))
  check('read: 带截断标记', 'truncated' in read.json, '缺 truncated')
}

const badFile = await call('GET', '/api/ai-capability/read?type=skills&id=whatever&file=../../etc/passwd')
check('read: 白名单外文件被拒', badFile.status === 400 && badFile.json.ok === false, `status=${badFile.status}`)

const traversal = await call('GET', '/api/ai-capability/read?type=skills&id=..&file=SKILL.md')
check('read: 目录名穿越被拒', traversal.status === 400 || traversal.status === 403, `status=${traversal.status}`)

const unknown = await call('GET', '/api/ai-capability/nope')
check('未知接口: 404 JSON', unknown.status === 404 && unknown.json.ok === false, `status=${unknown.status}`)

const post = await call('POST', '/api/ai-capability/list')
check('非 GET: 405', post.status === 405, `status=${post.status}`)

const failed = checks.filter((entry) => !entry.ok)
if (failed.length) {
  console.error(`\n✗ ${failed.length} 项失败`)
  process.exit(1)
}
console.log(`\n✓ 全部 ${checks.length} 项通过`)
