#!/usr/bin/env node
/**
 * workflow 自检守卫（零依赖，Node.js >= 20）。
 *
 * 检查：
 *   - manifest / SKILL 名称、config.yaml 版本一致
 *   - commands/workflow.md 路由表 == SKILL.md §6 == commands/workflow/*.md
 *   - workflow.md description 覆盖全部指令；模板数量引用与实际一致
 *   - 命令文件路径/<SKILL> 引用存在、无旧品牌/错误措辞残留
 *   - wf.sh / gf.sh 可执行且 bash 语法通过；普通项目附加上 .workflow 结构/模板对齐/CONFIG 检查
 *
 * 用法：
 *   node .codebuddy/skills/workflow/scripts/check-workflow.mjs [--project <项目根>]
 * 退出码：0 通过；1 存在失败项。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_ROOT = path.resolve(HERE, '..');
const args = process.argv.slice(2);
let projectArg = null;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--project' && args[i + 1]) { projectArg = args[i + 1]; i += 1; }
}
const PROJECT_ROOT = path.resolve(projectArg || path.resolve(SKILL_ROOT, '../../../..'));
const COMMANDS_DIR = path.resolve(SKILL_ROOT, '../../commands');
const WORKFLOW_CMD = path.join(COMMANDS_DIR, 'workflow.md');
const SUB_CMDS_DIR = path.join(COMMANDS_DIR, 'workflow');

let failures = 0;
let passes = 0;
const ok = (msg) => { passes += 1; console.log(`  [OK]   ${msg}`); };
const fail = (msg) => { failures += 1; console.log(`  [FAIL] ${msg}`); };
const check = (cond, okMsg, failMsg) => { if (cond) ok(okMsg); else fail(failMsg); return cond; };
const read = (p) => fs.readFileSync(p, 'utf8');

function listFiles(dir, pred = () => true) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(p, pred));
    else if (entry.isFile() && pred(p)) out.push(p);
  }
  return out.sort();
}

function frontmatter(text) {
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 4);
  if (end < 0) return null;
  return text.slice(4, end);
}

function parseCmdTable(text, startMarker, endMarker) {
  const s = startMarker ? text.indexOf(startMarker) : 0;
  if (s < 0) return [];
  const e = endMarker ? text.indexOf(endMarker, s + startMarker.length) : text.length;
  const block = text.slice(s, e < 0 ? text.length : e);
  const names = [];
  for (const line of block.split(/\r?\n/)) {
    const m = /^\|\s*`([a-z][a-z0-9-]*)`\s*\|/.exec(line);
    if (m && !names.includes(m[1])) names.push(m[1]);
  }
  return names.sort();
}

console.log(`== workflow 自检守卫 ==`);
console.log(`skill:   ${SKILL_ROOT}`);
console.log(`project: ${PROJECT_ROOT}\n`);

// 1. manifest + SKILL + config
let manifest = null;
try {
  manifest = JSON.parse(read(path.join(SKILL_ROOT, 'manifest.json')));
  check(manifest.name === 'workflow', `manifest.name = workflow (${manifest.version})`, `manifest.name 不是 workflow: ${manifest.name}`);
} catch (error) {
  fail(`manifest.json 无法解析: ${error.message}`);
}
const skillMd = read(path.join(SKILL_ROOT, 'SKILL.md'));
const skillFm = frontmatter(skillMd);
check(Boolean(skillFm && /^name:\s*workflow\s*$/m.test(skillFm)), 'SKILL.md frontmatter name = workflow', 'SKILL.md frontmatter name 不是 workflow');
const cfgPath = path.join(SKILL_ROOT, 'config.yaml');
if (check(fs.existsSync(cfgPath), 'skill config.yaml 存在', '缺 skill config.yaml')) {
  const cfg = read(cfgPath);
  const m = /^version:\s*([^\s#]+)/m.exec(cfg);
  if (check(Boolean(m), `config.yaml version = ${m && m[1]}`, 'config.yaml 缺 version')) {
    check(!manifest || m[1] === manifest.version, 'config.yaml 与 manifest 版本一致', `版本不一致: config=${m[1]} manifest=${manifest && manifest.version}`);
  }
}

// 2. 路由表 / 命令文件 / 描述
const cmdFiles = fs.existsSync(SUB_CMDS_DIR)
  ? fs.readdirSync(SUB_CMDS_DIR).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort()
  : [];
check(cmdFiles.length > 0, `发现 ${cmdFiles.length} 个命令文件`, '未发现 commands/workflow/*.md');
const cmdMd = read(WORKFLOW_CMD);
const routeCmds = parseCmdTable(cmdMd, '**指令 → 文件 → runbook 对照**', '\n---');
const skillCmds = parseCmdTable(skillMd, '## 6. 操作指令路由表', '## 7.');
const sameSet = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
check(sameSet(routeCmds, cmdFiles), `workflow.md 路由表 = 命令文件（${routeCmds.length} 个）`, `workflow.md 路由表(${routeCmds.join(',')}) != 命令文件(${cmdFiles.join(',')})`);
check(sameSet(skillCmds, cmdFiles), `SKILL.md §6 路由表 = 命令文件（${skillCmds.length} 个）`, `SKILL.md §6(${skillCmds.join(',')}) != 命令文件(${cmdFiles.join(',')})`);
const wfFm = frontmatter(cmdMd) || '';
const missingDesc = cmdFiles.filter((name) => !new RegExp(`(^|[^a-z0-9-])${name}([^a-z0-9-]|$)`, 'i').test(wfFm));
check(missingDesc.length === 0, 'workflow.md description 覆盖全部指令', `workflow.md description 缺少指令: ${missingDesc.join(', ')}`);

// 3. 命令文件基础格式
const expectedDirectives = ['SKILL.md', 'options'];
for (const name of cmdFiles) {
  const text = read(path.join(SUB_CMDS_DIR, `${name}.md`));
  const fm = frontmatter(text);
  if (!fm || !/^description:\s*\S+/m.test(fm)) fail(`commands/workflow/${name}.md 缺 frontmatter description`);
  if (!text.includes('<SKILL>/references/operations.md')) fail(`commands/workflow/${name}.md 未引用 <SKILL>/references/operations.md`);
  if (/下面列出的绝对路径文件|ask_followup_question/.test(text)) fail(`commands/workflow/${name}.md 含已废弃措辞`);
}
if (failures === 0) ok('命令文件 frontmatter / 必读路径检查通过');

// 3b. 每个命令引用的 operations §N 必须与 operations.md 小节标题匹配
const opsMd = fs.existsSync(path.join(SKILL_ROOT, 'references', 'operations.md'))
  ? read(path.join(SKILL_ROOT, 'references', 'operations.md')) : '';
const opsHeadings = new Map();
for (const m of opsMd.matchAll(/^## §(\d+)\s+`([a-z][a-z0-9-]*)`/gm)) opsHeadings.set(m[2], m[1]);
const secMismatch = [];
for (const name of cmdFiles) {
  const text = read(path.join(SUB_CMDS_DIR, `${name}.md`));
  const m = /operations\.md`?\s*§(\d+)/.exec(text);
  if (!m) { secMismatch.push(`${name}: 未引用 operations.md §N`); continue; }
  if (opsHeadings.get(name) !== m[1]) secMismatch.push(`${name}: 引用 §${m[1]} ≠ operations §${opsHeadings.get(name) || '?'}`);
}
if (opsHeadings.size !== cmdFiles.length) secMismatch.push(`operations.md 命令小节数 ${opsHeadings.size} ≠ 命令文件数 ${cmdFiles.length}`);
check(secMismatch.length === 0, `命令与 operations.md 小节一一匹配（${cmdFiles.length} 个）`, `命令/小节不匹配: ${secMismatch.join('; ')}`);

// 4. 模板数量声明一致
const tplDir = path.join(SKILL_ROOT, 'references', 'templates');
const templates = fs.existsSync(tplDir) ? fs.readdirSync(tplDir).filter((f) => fs.statSync(path.join(tplDir, f)).isFile()).sort() : [];
check(templates.length > 0, `模板目录共 ${templates.length} 个模板`, '模板目录为空');
const activeDocs = [
  path.join(SKILL_ROOT, 'SKILL.md'),
  path.join(SKILL_ROOT, 'README.md'),
  path.join(SKILL_ROOT, 'references', 'operations.md'),
  path.join(SKILL_ROOT, 'references', 'trace-spec.md'),
  path.join(SKILL_ROOT, 'references', 'pipeline.md'),
  ...listFiles(SUB_CMDS_DIR, (p) => p.endsWith('.md')),
];
for (const doc of activeDocs) {
  if (!fs.existsSync(doc)) continue;
  const text = read(doc);
  for (const m of text.matchAll(/(\d+)\s*(?:份|个)(?:文档)?模板/g)) {
    const n = Number(m[1]);
    if (n !== templates.length) fail(`${path.relative(PROJECT_ROOT, doc)} 声称 ${n} 个模板，实际 ${templates.length} 个`);
  }
}
if (!failures) ok('模板数量声明与实际一致');

// 5. 旧品牌 / 宿主绝对路径 / 错误措辞扫描（跳过历史 CHANGELOG 与 lessons）
const scanRoots = [SKILL_ROOT, COMMANDS_DIR, path.join(SKILL_ROOT, '../../rules')];
const historical = new Set(['CHANGELOG.md', 'lessons.md']);
const badPatterns = [
  ['旧品牌', /game-dev-workflow|gameflow|Game-Dev-Workflow|Game Dev Workflow|\.gameflow/g],
  ['宿主绝对路径', /\/root\/(?:Work|DSHPlugins)|\/data\/workspace/g],
  ['错误措辞', /下面列出的绝对路径文件|ask_followup_question|自动提交并推送/g],
  ['旧编号前缀', /(?<![A-Za-z0-9])(?:WS-|ST-\d|DS-|QA-R|T\d{2}\b|D-\d{2}\b|L-\d{3}\b|E-\d{3}\b|R\d{2}\b|CHANGE-N\b|DEFECT-##(?!#))/g],
];
const badHits = [];
for (const root of scanRoots) {
  if (!fs.existsSync(root)) continue;
  for (const file of listFiles(root, (p) => /\.(md|mdc|json|yaml|sh|mjs)$/.test(p))) {
    if (historical.has(path.basename(file)) || path.basename(file) === 'check-workflow.mjs') continue;
    const text = read(file);
    for (const [label, re] of badPatterns) {
      re.lastIndex = 0;
      const m = re.exec(text);
      if (m) badHits.push(`${path.relative(PROJECT_ROOT, file)} [${label}] ${m[0]}`);
    }
  }
}
if (badHits.length === 0) ok('无旧品牌 / 宿主绝对路径 / 废弃措辞残留');
else for (const hit of badHits.slice(0, 12)) fail(`残留: ${hit}`);

// 6. <SKILL>/path 引用存在性
const refRoots = [SKILL_ROOT, ...listFiles(SUB_CMDS_DIR, (p) => p.endsWith('.md')).map((p) => path.dirname(p))];
const brokenRefs = new Set();
for (const root of refRoots) {
  for (const file of listFiles(root, (p) => p.endsWith('.md') && !historical.has(path.basename(p)))) {
    const text = read(file);
    for (const m of text.matchAll(/<SKILL>\/([A-Za-z0-9_./-]+)/g)) {
      const rel = m[1].replace(/[.,;:]+$/, '');
      if (rel.includes('*') || rel.includes('$') || rel.endsWith('/')) continue;
      if (!fs.existsSync(path.join(SKILL_ROOT, rel))) brokenRefs.add(`${path.relative(PROJECT_ROOT, file)} -> <SKILL>/${rel}`);
    }
  }
}
if (brokenRefs.size === 0) ok('<SKILL>/ 路径引用全部存在');
else for (const b of [...brokenRefs].slice(0, 12)) fail(`断链引用: ${b}`);

// 7. 脚本可用性
const wfSh = path.join(HERE, 'wf.sh');
const gfSh = path.join(HERE, 'gf.sh');
if (check(fs.existsSync(wfSh), 'scripts/wf.sh 存在', '缺 scripts/wf.sh')) {
  check(Boolean(fs.statSync(wfSh).mode & 0o111), 'scripts/wf.sh 可执行', 'scripts/wf.sh 不可执行');
  check(!read(wfSh).includes('\r\n'), 'scripts/wf.sh 为 LF 换行', 'scripts/wf.sh 含 CRLF');
  const r = spawnSync('bash', ['-n', wfSh], { encoding: 'utf8' });
  if (r.error) ok('未找到 bash，跳过 wf.sh 语法检查');
  else check(r.status === 0, 'scripts/wf.sh bash -n 通过', `scripts/wf.sh 语法错误: ${r.stderr}`);
}
if (check(fs.existsSync(gfSh), 'scripts/gf.sh 兼容入口存在', '缺 scripts/gf.sh 兼容入口')) {
  check(Boolean(fs.statSync(gfSh).mode & 0o111), 'scripts/gf.sh 兼容入口可执行', 'scripts/gf.sh 不可执行');
}

// 8. 项目级 .workflow 检查
const wfDir = path.join(PROJECT_ROOT, '.workflow');
if (fs.existsSync(wfDir)) {
  for (const f of ['CONFIG.md', 'INDEX.md', 'LESSONS.md', 'ESSENCE.md']) {
    check(fs.existsSync(path.join(wfDir, f)), `.workflow/${f} 存在`, `缺 .workflow/${f}`);
  }
  const projTpl = path.join(wfDir, '.templates');
  if (fs.existsSync(projTpl)) {
    const projFiles = fs.readdirSync(projTpl).filter((f) => fs.statSync(path.join(projTpl, f)).isFile()).sort();
    const missing = templates.filter((f) => !projFiles.includes(f));
    const extra = projFiles.filter((f) => !templates.includes(f));
    const drifted = templates.filter((f) => projFiles.includes(f) && !fs.readFileSync(path.join(projTpl, f)).equals(fs.readFileSync(path.join(tplDir, f))));
    check(missing.length === 0 && extra.length === 0 && drifted.length === 0,
      `.workflow/.templates 与 skill 模板一致（${templates.length} 个）`,
      `.workflow/.templates 漂移: 缺[${missing.join(',')}] 多[${extra.join(',')}] 改动[${drifted.join(',')}]`);
  } else {
    fail('缺 .workflow/.templates/');
  }
  const projectCfg = fs.existsSync(path.join(wfDir, 'CONFIG.md')) ? read(path.join(wfDir, 'CONFIG.md')) : '';
  const indexText = fs.existsSync(path.join(wfDir, 'INDEX.md')) ? read(path.join(wfDir, 'INDEX.md')) : '';
  check(/\|\s*FLOW\s*\|/.test(indexText) && /\|\s*STUDY\s*\|/.test(indexText), '.workflow/INDEX.md 使用 FLOW/STUDY 表头', '.workflow/INDEX.md 表头未使用 FLOW/STUDY');
  for (const key of ['workflow_version', 'test_command', 'commit_policy', 'temp_dir']) {
    check(new RegExp(`(^|\\n)[-*]?\\s*${key}\\s*:`).test(projectCfg), `.workflow/CONFIG.md 含 ${key}`, `.workflow/CONFIG.md 缺 ${key}`);
  }
  const policyMatch = /commit_policy\s*:\s*([a-z-]+)/.exec(projectCfg);
  check(!policyMatch || ['card-prefixed', 'auto'].includes(policyMatch[1]), `commit_policy = ${policyMatch ? policyMatch[1] : '默认'}`, `commit_policy 非法: ${policyMatch && policyMatch[1]}`);
  // 可选 digest 守卫：若总账文件存在，则校验其中包含 INDEX 全部 FLOW/STUDY ID
  const digestPath = /digest_path\s*:\s*([^\s]+)/.exec(projectCfg);
  if (digestPath) {
    const digestFile = path.join(PROJECT_ROOT, digestPath[1]);
    const indexFile = path.join(wfDir, 'INDEX.md');
    if (fs.existsSync(digestFile) && fs.existsSync(indexFile)) {
      const ids = [...new Set((read(indexFile).match(/(?:FLOW|STUDY)-\d{3,}-[a-z0-9-]+/g) || []))];
      const digestText = read(digestFile);
      const missingIds = ids.filter((id) => !digestText.includes(id));
      check(missingIds.length === 0, `总账 ${digestPath[1]} 覆盖 INDEX 全部条目`, `总账缺条目: ${missingIds.join(', ')}`);
    } else {
      ok('总账文件尚未生成（按需执行 /workflow:digest 生成）');
    }
  }
} else {
  ok('未发现项目 .workflow/（仅检查 skill 自身）');
}

console.log(`\n结果：通过 ${passes}，失败 ${failures}`);
if (failures) process.exit(1);
console.log('workflow 自检通过');
