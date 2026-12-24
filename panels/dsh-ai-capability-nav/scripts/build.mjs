#!/usr/bin/env node
/**
 * 零依赖构建：把 src/ 同步到产物位置，并做语法校验。
 *
 * 为什么没有 tsc：本仓库的设计前提是「产物已入库，目标机没有 Node 工具链」。
 * 这个面板刻意只用纯 ESM + React.createElement，不含 TS 语法，因此构建只剩
 * 「同步 + 校验」两件事；多引一层编译器只会让换机器部署更容易失败。
 *
 * 用法：
 *   node scripts/build.mjs          同步 + 校验
 *   node scripts/build.mjs --check  只校验产物与源码是否一致（CI/提交前）
 */

import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const checkOnly = process.argv.includes('--check')

const pairs = [
  { from: join(root, 'src', 'index.js'), to: join(root, 'dist', 'index.js') },
  { from: join(root, 'src', 'client.js'), to: join(root, 'client', 'client.js') },
]

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

for (const { from, to } of pairs) {
  if (!existsSync(from)) fail(`源码缺失: ${from}`)
  const source = readFileSync(from, 'utf8')
  if (checkOnly) {
    if (!existsSync(to)) fail(`产物缺失: ${to}`)
    if (readFileSync(to, 'utf8') !== source) fail(`产物与源码不一致: ${to}（执行 node scripts/build.mjs 重新生成）`)
    continue
  }
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
  console.log(`✓ ${to}`)
}

// 服务端：真的 import 一次（模块顶层没有副作用，能同时抓到语法与解析错误）。
try {
  execFileSync(process.execPath, ['-e', `import(${JSON.stringify('file://' + join(root, 'dist', 'index.js'))}).then(m => { if (typeof m.apply !== 'function') { console.error('missing apply'); process.exit(1) } })`], {
    stdio: 'inherit',
  })
} catch {
  fail('dist/index.js 无法被加载（语法或导出有问题）')
}

// 浏览器端：只解析不执行（执行需要 window 与加载器）。
const clientCode = readFileSync(join(root, 'client', 'client.js'), 'utf8')
try {
  // eslint-disable-next-line no-new-func
  new Function(clientCode)
} catch (error) {
  fail(`client/client.js 语法错误: ${error.message}`)
}

// 仓库守卫：ESM 产物里不允许出现 require(
if (/^\s*require\s*\(/m.test(clientCode)) {
  fail('client/client.js 含 require( 调用；浏览器加载器里不可用')
}

console.log(checkOnly ? '✓ check 通过' : '✓ build 完成')
