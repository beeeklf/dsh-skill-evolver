/**
 * dsh-skill-evolver — 技能自进化（host 插件）
 *
 * 只做两件事：
 *   1. 向系统提示注入常驻触发规则（文本来自 PROMPT.md，改文件即生效）
 *   2. 注册 skill_evolve 工具：status / check / backup / rollback / scaffold / split
 *
 * 具体协议在 skill-self-evolve 的 SKILL.md 里；
 * 这里不放语义判断，也不自动改写任何 skill。
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-skill-evolve'
export const inject = ['systemPrompt', 'tools']

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh')
const WORKSPACE_FROM_HOME = join(dirname(DSH_HOME), 'workspace')
const DEFAULTS = {
  workspaceRoot: process.env.DSH_WORKSPACE || (existsSync(WORKSPACE_FROM_HOME) ? WORKSPACE_FROM_HOME : process.cwd()),
  skillsRoot: process.env.DSH_SKILLS_ROOT || join(DSH_HOME, 'skills'),
}

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/
const PROMPT_MAX_CHARS = 6000
const PLUGIN_DIR = dirname(fileURLToPath(import.meta.url))
const ASSETS_DIR = join(PLUGIN_DIR, 'assets')
const ASSET_PROMPT = join(ASSETS_DIR, 'PROMPT.md')
const ASSET_TEMPLATE = join(ASSETS_DIR, 'TEMPLATE-SKILL.md')
const ASSET_META_SKILL = join(ASSETS_DIR, 'skill-self-evolve', 'SKILL.md')
const REGISTRY_TEMPLATE = `# 技能自进化 registry

> 每个 skill 一行：名字 | 归属 | 用途 | 依据/落点 | 登记

| skill | 归属 | 用途 | 依据/落点 | 登记 |
|---|---|---|---|---|
| skill-self-evolve | 元技能 | 技能自进化协议 | 插件自带 | 初始化 |
`
const LEDGER_TEMPLATE = `# 技能自进化 ledger

| 日期时间 | skill | 模式 | 来源 | 规则摘要 | 改动文件 | 验证 | 回滚 | 触发 |
|---|---|---|---|---|---|---|---|---|
`

const FALLBACK_PROMPT = `## 技能自进化
遇到可能改变某个 skill 做法的**新内容**（链接、文章、视频、文档、工具输出、平台更新、踩坑或反馈）时，先加载 \`skill-self-evolve\` 按协议判断：取证 → 提炼 1–3 条可验证规则 → 备份 → 最小修改 → 验证 → 记 ledger。没有可验证影响就不改 skill。不要弱化安全边界、不要动 SOUL/人设；插件或 dsh-go 托管的 skill 只写 overlay。触发由你按内容语义判断，插件不自动改写任何文件。
**新需求硬触发**：同一类可复用操作/需求反复出现或用户要长期用，先查 registry 有没有对应 skill；没有就按模式 B 新建领域 skill，不要只写笔记或当一次性任务；已有就按模式 A 判断要不要改规则。`

function readPromptText(file, source) {
  try {
    const raw = readFileSync(file, 'utf8').trim()
    if (!raw) return { text: '', source, file, error: `empty prompt file: ${file}` }
    return { text: raw, source, file, error: null }
  } catch (error) {
    return { text: '', source, file, error: String(error?.message ?? error) }
  }
}

function promptStateOf(settings) {
  const candidates = [
    { file: settings.promptFile, source: 'file' },
    { file: ASSET_PROMPT, source: 'asset' },
  ]
  const errors = []
  for (const candidate of candidates) {
    if (!candidate.file) continue
    const state = readPromptText(candidate.file, candidate.source)
    if (state.text) {
      return {
        text: state.text.length > PROMPT_MAX_CHARS ? `${state.text.slice(0, PROMPT_MAX_CHARS)}\n…(truncated)` : state.text,
        source: state.source,
        file: state.file,
        error: errors.length ? errors.join('; ') : null,
      }
    }
    errors.push(state.error)
  }
  return { text: FALLBACK_PROMPT, source: 'fallback', file: null, error: errors.join('; ') }
}

function templateSourceOf(settings) {
  const workspaceTemplate = join(settings.workspaceRoot, 'notes/skill-evolution/TEMPLATE-SKILL.md')
  if (existsSync(workspaceTemplate)) return { file: workspaceTemplate, source: 'workspace' }
  if (existsSync(ASSET_TEMPLATE)) return { file: ASSET_TEMPLATE, source: 'asset' }
  return { file: workspaceTemplate, source: 'missing' }
}

function bootstrapOf(settings) {
  const created = []
  const errors = []
  const ensureFile = (file, content) => {
    if (existsSync(file)) return
    try {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, content, { encoding: 'utf8', flag: 'wx' })
      created.push(file)
    } catch (error) {
      if (error?.code !== 'EEXIST') errors.push(`${file}: ${String(error?.message ?? error)}`)
    }
  }
  ensureFile(join(settings.workspaceRoot, 'notes/skill-evolution/registry.md'), REGISTRY_TEMPLATE)
  ensureFile(join(settings.workspaceRoot, 'notes/skill-evolution/ledger.md'), LEDGER_TEMPLATE)
  const metaFile = join(settings.skillsRoot, 'skill-self-evolve', 'SKILL.md')
  if (!existsSync(metaFile)) {
    try {
      const asset = readFileSync(ASSET_META_SKILL, 'utf8')
      mkdirSync(dirname(metaFile), { recursive: true })
      writeFileSync(metaFile, asset, { encoding: 'utf8', flag: 'wx' })
      created.push(metaFile)
    } catch (error) {
      if (error?.code !== 'EEXIST') errors.push(`${metaFile}: ${String(error?.message ?? error)}`)
    }
  }
  return { created, errors }
}

function safeReadText(file) {
  try {
    return { text: readFileSync(file, 'utf8'), error: null }
  } catch (error) {
    return { text: '', error: String(error?.message ?? error) }
  }
}

function normalizeSettings(config) {
  const input = config && typeof config === 'object' ? config : {}
  const pick = (value) => (typeof value === 'string' && value.trim() ? value : '')
  const workspaceRoot = pick(input.workspaceRoot) || DEFAULTS.workspaceRoot
  const skillsRoot = pick(input.skillsRoot) || DEFAULTS.skillsRoot
  const promptFile = pick(input.promptFile) || join(workspaceRoot, 'notes/skill-evolution/PROMPT.md')
  return { workspaceRoot, skillsRoot, promptFile }
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) return { name: '', description: '', block: '' }
  const block = match[1]
  return {
    name: yamlField(block, 'name'),
    description: yamlField(block, 'description'),
    block,
  }
}

function yamlField(block, key) {
  const lines = block.split(/\r?\n/)
  const matcher = new RegExp(`^${key}:\\s*(.*)$`)
  for (let i = 0; i < lines.length; i += 1) {
    const hit = lines[i].match(matcher)
    if (!hit) continue
    let value = hit[1].trim()
    if (!value || value === '>' || value === '|' || value === '>-' || value === '|-') {
      const parts = []
      for (let j = i + 1; j < lines.length; j += 1) {
        if (/^\s+/.test(lines[j])) parts.push(lines[j].trim())
        else if (!lines[j].trim()) continue
        else break
      }
      value = parts.join(' ').trim()
    }
    value = value.replace(/^["']|["']$/g, '').trim()
    return value
  }
  return ''
}

function discoverSkills(skillsRoot) {
  let entries
  try {
    entries = readdirSync(skillsRoot, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dirName = entry.name
      const file = join(skillsRoot, dirName, 'SKILL.md')
      if (!existsSync(file)) return null
      let content = ''
      let readError = null
      try {
        content = readFileSync(file, 'utf8')
      } catch (error) {
        content = ''
        readError = String(error?.message ?? error)
      }
      const fm = parseFrontmatter(content)
      return {
        dirName,
        id: fm.name || dirName,
        file,
        name: fm.name,
        description: fm.description,
        managed: fm.block.includes('dsh-go:managed'),
        hasSelfEvolve: /^##\s+自进化\s*$/m.test(content),
        readError,
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.dirName.localeCompare(b.dirName))
}

function resolveSkill(skillsRoot, input) {
  if (typeof input !== 'string' || !NAME_RE.test(input)) return null
  return discoverSkills(skillsRoot).find((skill) => skill.dirName === input || skill.id === input) ?? null
}

function parseRegistryIds(text) {
  const ids = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue
    const cell = line.split('|')[1]?.trim().replace(/^`+|`+$/g, '').trim()
    if (!cell || /^[-: ]+$/.test(cell) || cell === 'skill') continue
    ids.push(cell)
  }
  return ids
}

function countLedgerRows(text) {
  let count = 0
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue
    const cell = line.split('|')[1]?.trim() ?? ''
    if (!cell || /^[-: ]+$/.test(cell) || cell === '日期时间') continue
    count += 1
  }
  return count
}

function stampOf(date) {
  const pad = (n, width = 2) => String(n).padStart(width, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`
}

function statusOf(settings) {
  const skills = discoverSkills(settings.skillsRoot)
  const editable = skills.filter((skill) => !skill.managed)
  const managed = skills.filter((skill) => skill.managed)
  const registryFile = join(settings.workspaceRoot, 'notes/skill-evolution/registry.md')
  const ledgerFile = join(settings.workspaceRoot, 'notes/skill-evolution/ledger.md')
  const templateState = templateSourceOf(settings)
  const errors = []
  const registry = existsSync(registryFile) ? safeReadText(registryFile) : { text: '', error: null }
  const ledger = existsSync(ledgerFile) ? safeReadText(ledgerFile) : { text: '', error: null }
  if (registry.error) errors.push(`registry read failed: ${registry.error}`)
  if (ledger.error) errors.push(`ledger read failed: ${ledger.error}`)
  const promptState = promptStateOf(settings)
  return {
    ok: true,
    action: 'status',
    workspaceRoot: settings.workspaceRoot,
    skillsRoot: settings.skillsRoot,
    promptFile: promptState.file ?? settings.promptFile,
    promptSource: promptState.source,
    promptChars: promptState.text.length,
    templateSource: templateState.source,
    bootstrap: settings.bootstrap ?? null,
    files: {
      registry: existsSync(registryFile),
      ledger: existsSync(ledgerFile),
      template: templateState.source !== 'missing',
      templateSource: templateState.source,
      metaSkill: existsSync(join(settings.skillsRoot, 'skill-self-evolve', 'SKILL.md')),
    },
    skills: {
      total: skills.length,
      editable: editable.map((skill) => skill.id),
      managed: managed.map((skill) => skill.id),
      missingSelfEvolve: editable.filter((skill) => !skill.hasSelfEvolve).map((skill) => skill.id),
      dirNameMismatch: skills.filter((skill) => skill.name && skill.name !== skill.dirName).map((skill) => `${skill.dirName}->${skill.name}`),
    },
    registryRows: parseRegistryIds(registry.text).length,
    ledgerRows: countLedgerRows(ledger.text),
    errors,
  }
}

function checkOf(settings) {
  const checks = []
  const warnings = []
  const add = (name, ok, detail = '') => {
    checks.push({ name, ok: Boolean(ok), detail })
  }
  const registryFile = join(settings.workspaceRoot, 'notes/skill-evolution/registry.md')
  const ledgerFile = join(settings.workspaceRoot, 'notes/skill-evolution/ledger.md')
  const templateState = templateSourceOf(settings)
  const promptState = promptStateOf(settings)
  const skills = discoverSkills(settings.skillsRoot)
  const editable = skills.filter((skill) => !skill.managed)
  const managed = skills.filter((skill) => skill.managed)
  const unreadable = skills.filter((skill) => skill.readError)
  if (unreadable.length > 0) {
    warnings.push(`SKILL.md read failed: ${unreadable.map((skill) => `${skill.dirName} (${skill.readError})`).join(', ')}`)
  }

  add('prompt file', promptState.source !== 'fallback' && /skill-self-evolve/.test(promptState.text), promptState.error ? `${promptState.source}: ${promptState.error}` : `${promptState.source}: ${promptState.file}`)
  add('registry file', existsSync(registryFile), registryFile)
  add('ledger file', existsSync(ledgerFile), ledgerFile)
  add('template file', templateState.source !== 'missing', `${templateState.source}: ${templateState.file}`)

  const metaExists = skills.some((skill) => skill.dirName === 'skill-self-evolve' || skill.id === 'skill-self-evolve')
  add('meta skill', metaExists, 'skill-self-evolve')

  const badFrontmatter = skills.filter((skill) => !skill.name || !skill.description).map((skill) => skill.dirName)
  add('frontmatter name+description', badFrontmatter.length === 0, badFrontmatter.join(', '))

  const missingFooters = editable.filter((skill) => !skill.hasSelfEvolve).map((skill) => skill.id)
  add('editable skills have ## 自进化', missingFooters.length === 0, missingFooters.join(', '))

  let registryIds = []
  let ledgerText = ''
  if (existsSync(registryFile)) {
    const registry = safeReadText(registryFile)
    if (registry.error) warnings.push(`registry read failed: ${registry.error}`)
    else registryIds = parseRegistryIds(registry.text)
  }
  const uncovered = skills
    .filter((skill) => !registryIds.includes(skill.id) && !registryIds.includes(skill.dirName))
    .map((skill) => skill.id)
  add('registry covers all skills', skills.length > 0 && uncovered.length === 0, uncovered.join(', '))

  if (existsSync(ledgerFile)) {
    const ledger = safeReadText(ledgerFile)
    if (ledger.error) warnings.push(`ledger read failed: ${ledger.error}`)
    else ledgerText = ledger.text
  }
  const ledgerOk = /日期时间/.test(ledgerText) && /规则摘要/.test(ledgerText)
  add('ledger header', ledgerOk, ledgerOk ? 'ok' : 'missing 日期时间 / 规则摘要 columns')

  let templateOk = false
  let templateText = ''
  if (templateState.source !== 'missing') {
    const template = safeReadText(templateState.file)
    if (template.error) warnings.push(`template read failed: ${template.error}`)
    else {
      templateText = template.text
      templateOk = ['{{name}}', '{{title}}', '{{description}}', '{{ledgerPath}}'].every((token) => templateText.includes(token))
    }
  }
  add('template placeholders', templateOk, templateOk ? 'ok' : 'missing required placeholders')

  const mismatched = skills.filter((skill) => skill.name && skill.name !== skill.dirName)
  if (mismatched.length > 0) {
    warnings.push(`dir/name mismatch: ${mismatched.map((skill) => `${skill.dirName}->${skill.name}`).join(', ')}`)
  }
  if (managed.length > 0) {
    warnings.push(`managed skills are overlay-only: ${managed.map((skill) => skill.id).join(', ')}`)
  }

  return {
    ok: checks.every((check) => check.ok),
    action: 'check',
    checks,
    warnings,
    summary: {
      totalSkills: skills.length,
      editableSkills: editable.length,
      managedSkills: managed.length,
    },
  }
}

function backupOf(settings, input) {
  const skill = resolveSkill(settings.skillsRoot, input)
  if (!skill) return { ok: false, action: 'backup', error: `skill not found or invalid name: ${String(input ?? '')}` }
  const dir = join(settings.workspaceRoot, 'notes/skill-evolution/backups', skill.dirName)
  mkdirSync(dir, { recursive: true })
  let stamp = Date.now()
  let target = ''
  do {
    target = join(dir, `${stampOf(new Date(stamp))}-SKILL.md`)
    stamp += 1
  } while (existsSync(target))
  copyFileSync(skill.file, target)
  const files = readdirSync(dir)
    .filter((entry) => entry.endsWith('.md'))
    .sort()
    .reverse()
  const kept = files.slice(0, 2)
  const removed = []
  const removeFailed = []
  for (const file of files.slice(2)) {
    try {
      unlinkSync(join(dir, file))
      removed.push(file)
    } catch (error) {
      removeFailed.push({ file, error: String(error?.message ?? error) })
    }
  }
  return {
    ok: true,
    action: 'backup',
    skill: skill.id,
    dirName: skill.dirName,
    backupPath: target,
    kept,
    removed,
    removeFailed,
    retained: kept.length,
  }
}

function rollbackOf(settings, args) {
  const skill = resolveSkill(settings.skillsRoot, args?.skill)
  if (!skill) return { ok: false, action: 'rollback', error: `skill not found or invalid name: ${String(args?.skill ?? '')}` }
  if (skill.managed) {
    return { ok: false, action: 'rollback', error: `managed skill is read-only (overlay-only): ${skill.id}` }
  }
  const dir = join(settings.workspaceRoot, 'notes/skill-evolution/backups', skill.dirName)
  let files = []
  try {
    files = readdirSync(dir).filter((entry) => entry.endsWith('.md')).sort().reverse()
  } catch {
    files = []
  }
  if (files.length === 0) {
    return { ok: false, action: 'rollback', error: `no backup found for skill: ${skill.dirName}` }
  }
  const requested = typeof args?.backup === 'string' && args.backup.trim() ? args.backup.trim() : files[0]
  if (!/^[^/\\]+\.md$/.test(requested) || requested.includes('..')) {
    return { ok: false, action: 'rollback', error: `invalid backup filename: ${requested}` }
  }
  if (!files.includes(requested)) {
    return { ok: false, action: 'rollback', error: `backup not found: ${requested}` }
  }
  const backupPath = join(dir, requested)
  const backup = safeReadText(backupPath)
  if (backup.error) return { ok: false, action: 'rollback', error: `backup read failed: ${backup.error}` }

  // 先备份当前状态，再恢复；rollback 本身也可被下一次备份找回。
  const preRollback = backupOf(settings, skill.dirName)
  if (!preRollback.ok) return { ok: false, action: 'rollback', error: preRollback.error }

  const tempFile = join(dirname(skill.file), `.SKILL.md.rollback-${process.pid}.tmp`)
  try {
    writeFileSync(tempFile, backup.text, { encoding: 'utf8' })
    renameSync(tempFile, skill.file)
  } catch (error) {
    try {
      unlinkSync(tempFile)
    } catch {
      // 清理失败不掩盖原始错误
    }
    return { ok: false, action: 'rollback', error: String(error?.message ?? error) }
  }
  return {
    ok: true,
    action: 'rollback',
    skill: skill.id,
    dirName: skill.dirName,
    restoredFrom: requested,
    backupPath,
    preRollbackBackup: preRollback.backupPath,
    kept: preRollback.kept,
    removed: preRollback.removed,
    removeFailed: preRollback.removeFailed,
    note: '已恢复 SKILL.md；请运行 check，并在 ledger.md 记一行（注明恢复来源）。',
  }
}

function renderSkillFromTemplate(settings, skillName, title, description) {
  const skillDir = join(settings.skillsRoot, skillName)
  const skillFile = join(skillDir, 'SKILL.md')
  const learningRoot = join(settings.workspaceRoot, 'notes/skill-learning')
  const ledgerFile = join(learningRoot, `${skillName}.md`)
  const templateState = templateSourceOf(settings)
  if (templateState.source === 'missing') return { error: `template not found: ${templateState.file}` }
  const ledgerRelative = `notes/skill-learning/${skillName}.md`
  const template = readFileSync(templateState.file, 'utf8')
  const skillContent = template
    .replaceAll('{{name}}', skillName)
    .replaceAll('{{title}}', title)
    .replaceAll('{{description}}', description)
    .replaceAll('{{ledgerPath}}', ledgerRelative)
  if (/\{\{[^}]+\}\}/.test(skillContent)) {
    return { error: 'template still has unknown placeholders' }
  }
  const ledgerContent = `# ${title} · 学习台账\n\n> 记录本 skill 的进化：来源、规则、改动、验证和回滚。\n\n| 日期时间 | skill | 模式 | 来源 | 规则摘要 | 改动文件 | 验证 | 回滚 | 触发 |\n|---|---|---|---|---|---|---|---|---|\n`
  return { skillDir, skillFile, learningRoot, ledgerFile, skillContent, ledgerContent }
}

function upsertChildRouter(parentText, children) {
  const marker = '## 子 skill（路由）'
  const section = [
    marker,
    '',
    '父 skill：共享规则与边界留在此文；命中下列分支时加载对应子 skill，匹配不到按本文原流程做。',
    '',
    ...children.map((child) => `- \`${child.name}\`（${child.title}）— ${child.description}`),
    '',
  ].join('\n')
  const headingRe = /^## 子 skill（路由）\s*$/m
  const hit = headingRe.exec(parentText)
  if (hit) {
    const start = hit.index
    const afterHeading = start + hit[0].length
    const nextMatch = /^## /m.exec(parentText.slice(afterHeading))
    const end = nextMatch ? afterHeading + nextMatch.index : parentText.length
    const suffix = nextMatch ? `\n${parentText.slice(end)}` : ''
    return parentText.slice(0, start) + section + suffix
  }
  const selfIdx = /^## 自进化\s*$/m.exec(parentText)?.index ?? -1
  if (selfIdx !== -1) {
    return `${parentText.slice(0, selfIdx)}${section}\n${parentText.slice(selfIdx)}`
  }
  return `${parentText.replace(/\s*$/, '')}\n\n${section}`
}

function splitOf(settings, args) {
  const parent = resolveSkill(settings.skillsRoot, args?.skill)
  if (!parent) return { ok: false, action: 'split', error: `parent skill not found or invalid name: ${String(args?.skill ?? '')}` }
  if (parent.managed) {
    return { ok: false, action: 'split', error: `managed skill is read-only (overlay-only): ${parent.id}` }
  }
  if (parent.readError) return { ok: false, action: 'split', error: `parent SKILL.md read failed: ${parent.readError}` }
  const rawChildren = Array.isArray(args?.children) ? args.children : []
  if (rawChildren.length === 0) return { ok: false, action: 'split', error: 'children must be a non-empty array' }
  if (rawChildren.length > 20) return { ok: false, action: 'split', error: 'too many children (max 20)' }

  const existing = discoverSkills(settings.skillsRoot)
  const seen = new Set()
  const specs = []
  for (const raw of rawChildren) {
    const skillName = typeof raw?.name === 'string' ? raw.name.trim() : ''
    const title = typeof raw?.title === 'string' ? raw.title.trim().replace(/\s+/g, ' ') : ''
    const description = typeof raw?.description === 'string' ? raw.description.trim().replace(/\s+/g, ' ') : ''
    if (!skillName || !NAME_RE.test(skillName) || skillName.length > 64) {
      return { ok: false, action: 'split', error: `child name must match ^[a-z0-9][a-z0-9-]*$ and be <= 64 chars: ${String(raw?.name ?? '')}` }
    }
    if (!title || !description) return { ok: false, action: 'split', error: `child title and description are required: ${skillName}` }
    if (skillName === parent.dirName || skillName === parent.id) {
      return { ok: false, action: 'split', error: `child cannot be the parent skill itself: ${skillName}` }
    }
    if (seen.has(skillName)) return { ok: false, action: 'split', error: `duplicate child name: ${skillName}` }
    seen.add(skillName)
    const conflict = existing.find((skill) => skill.dirName === skillName || skill.id === skillName)
    if (conflict) return { ok: false, action: 'split', error: `skill already exists: ${conflict.dirName}` }
    const skillDir = join(settings.skillsRoot, skillName)
    const skillFile = join(skillDir, 'SKILL.md')
    const ledgerFile = join(settings.workspaceRoot, 'notes/skill-learning', `${skillName}.md`)
    if (existsSync(skillDir) || existsSync(skillFile) || existsSync(ledgerFile)) {
      return { ok: false, action: 'split', error: `target skill or learning ledger already exists: ${skillName}` }
    }
    const rendered = renderSkillFromTemplate(settings, skillName, title, description)
    if (rendered.error) return { ok: false, action: 'split', error: rendered.error }
    specs.push({ name: skillName, title, description, ...rendered })
  }

  const parentBefore = readFileSync(parent.file, 'utf8')
  const parentAfter = upsertChildRouter(parentBefore, specs)
  const result = {
    ok: true,
    action: 'split',
    dryRun: Boolean(args?.dryRun),
    parent: parent.id,
    parentDirName: parent.dirName,
    children: specs.map((spec) => ({
      name: spec.name,
      title: spec.title,
      description: spec.description,
      skillPath: spec.skillFile,
      ledgerPath: spec.ledgerFile,
    })),
    parentUpdated: false,
  }
  if (args?.dryRun) {
    return { ...result, created: false, note: 'dryRun: 未写盘；正式执行会生成子 skill 并在父 skill 写入路由' }
  }

  const parentBackup = backupOf(settings, parent.dirName)
  if (!parentBackup.ok) return { ok: false, action: 'split', error: parentBackup.error }

  const createdSkillFiles = []
  const createdLedgerFiles = []
  const createdDirs = []
  try {
    for (const spec of specs) {
      if (!existsSync(spec.skillDir)) {
        mkdirSync(spec.skillDir, { recursive: true })
        createdDirs.push(spec.skillDir)
      }
      writeFileSync(spec.skillFile, spec.skillContent, { encoding: 'utf8', flag: 'wx' })
      createdSkillFiles.push(spec.skillFile)
      mkdirSync(spec.learningRoot, { recursive: true })
      writeFileSync(spec.ledgerFile, spec.ledgerContent, { encoding: 'utf8', flag: 'wx' })
      createdLedgerFiles.push(spec.ledgerFile)
    }
    const tempFile = join(dirname(parent.file), `.SKILL.md.split-${process.pid}.tmp`)
    try {
      writeFileSync(tempFile, parentAfter, { encoding: 'utf8' })
      renameSync(tempFile, parent.file)
    } catch (error) {
      try {
        unlinkSync(tempFile)
      } catch {
        // 清理失败不掩盖原始错误
      }
      throw error
    }
  } catch (error) {
    try {
      for (const file of createdLedgerFiles) unlinkSync(file)
      for (const file of createdSkillFiles) unlinkSync(file)
      for (const dir of createdDirs) rmdirSync(dir)
      copyFileSync(parentBackup.backupPath, parent.file)
    } catch {
      // 回滚失败时仍返回原始错误与备份路径
    }
    return {
      ok: false,
      action: 'split',
      error: String(error?.message ?? error),
      rolledBack: true,
      backupPath: parentBackup.backupPath,
    }
  }

  return {
    ...result,
    created: true,
    parentUpdated: true,
    backupPath: parentBackup.backupPath,
    kept: parentBackup.kept,
    removed: parentBackup.removed,
    removeFailed: parentBackup.removeFailed,
    note: '已生成子 skill 与学习台账，并在父 skill 写入「## 子 skill（路由）」；请给每个子 skill 在 registry.md 追加一行，跑 check 并记 ledger。',
  }
}

function scaffoldOf(settings, args) {
  const skillName = typeof args?.name === 'string' ? args.name.trim() : ''
  const title = typeof args?.title === 'string' ? args.title.trim().replace(/\s+/g, ' ') : ''
  const description = typeof args?.description === 'string' ? args.description.trim().replace(/\s+/g, ' ') : ''
  if (!skillName || !NAME_RE.test(skillName) || skillName.length > 64) {
    return { ok: false, action: 'scaffold', error: 'name must match ^[a-z0-9][a-z0-9-]*$ and be <= 64 chars' }
  }
  if (!title || !description) return { ok: false, action: 'scaffold', error: 'title and description are required' }

  const existing = discoverSkills(settings.skillsRoot).find((skill) => skill.dirName === skillName || skill.id === skillName)
  if (existing) return { ok: false, action: 'scaffold', error: `skill already exists: ${existing.dirName}` }

  const skillDir = join(settings.skillsRoot, skillName)
  const skillFile = join(skillDir, 'SKILL.md')
  const learningRoot = join(settings.workspaceRoot, 'notes/skill-learning')
  const ledgerFile = join(learningRoot, `${skillName}.md`)
  if (existsSync(skillDir) || existsSync(skillFile) || existsSync(ledgerFile)) {
    return { ok: false, action: 'scaffold', error: 'target skill or learning ledger already exists' }
  }
  const templateState = templateSourceOf(settings)
  if (templateState.source === 'missing') return { ok: false, action: 'scaffold', error: `template not found: ${templateState.file}` }

  const ledgerRelative = `notes/skill-learning/${skillName}.md`
  const template = readFileSync(templateState.file, 'utf8')
  const skillContent = template
    .replaceAll('{{name}}', skillName)
    .replaceAll('{{title}}', title)
    .replaceAll('{{description}}', description)
    .replaceAll('{{ledgerPath}}', ledgerRelative)
  if (/\{\{[^}]+\}\}/.test(skillContent)) {
    return { ok: false, action: 'scaffold', error: 'template still has unknown placeholders' }
  }
  const ledgerContent = `# ${title} · 学习台账\n\n> 记录本 skill 的进化：来源、规则、改动、验证和回滚。\n\n| 日期时间 | skill | 模式 | 来源 | 规则摘要 | 改动文件 | 验证 | 回滚 | 触发 |\n|---|---|---|---|---|---|---|---|---|\n`

  const result = {
    ok: true,
    action: 'scaffold',
    dryRun: Boolean(args?.dryRun),
    skill: skillName,
    paths: { skill: skillFile, ledger: ledgerFile },
  }
  if (args?.dryRun) {
    return { ...result, created: false, note: 'dryRun: 未写盘；请在 registry.md 登记新 skill' }
  }

  let createdDir = false
  let createdSkill = false
  let createdLedger = false
  try {
    if (!existsSync(skillDir)) {
      mkdirSync(skillDir, { recursive: true })
      createdDir = true
    }
    writeFileSync(skillFile, skillContent, { encoding: 'utf8', flag: 'wx' })
    createdSkill = true
    mkdirSync(learningRoot, { recursive: true })
    writeFileSync(ledgerFile, ledgerContent, { encoding: 'utf8', flag: 'wx' })
    createdLedger = true
  } catch (error) {
    try {
      if (createdLedger) unlinkSync(ledgerFile)
      if (createdSkill) unlinkSync(skillFile)
      if (createdDir) rmdirSync(skillDir)
    } catch {
      // 清理失败不掩盖原始错误
    }
    return { ok: false, action: 'scaffold', error: String(error?.message ?? error), partial: { createdDir, createdSkill, createdLedger } }
  }
  return { ...result, created: true, note: '已生成 SKILL.md 与学习台账；请在 registry.md 追加该 skill 的行' }
}

function makeTool(settings) {
  const output = {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        action: { type: 'string' },
      },
      required: ['ok', 'action'],
      additionalProperties: true,
    },
    render: (_args, value) => [{
      type: 'text',
      text: JSON.stringify(value, null, 2),
    }],
  }
  return {
    name: 'skill_evolve',
    description: '技能自进化工具：status 查看状态，check 校验 skill/registry/ledger，backup 备份指定 SKILL.md（每个 skill 保留最新 2 份），rollback 从备份恢复指定 SKILL.md（恢复前自动再备份当前状态，托管 skill 只读），scaffold 按模板生成学习型 skill（支持 dryRun），split 把一个父 skill 拆成多个子 skill（逐个 scaffold 并在父 skill 写入路由，支持 dryRun）。语义判断与改写仍按 skill-self-evolve 执行。',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'check', 'backup', 'rollback', 'scaffold', 'split'],
          description: '操作类型',
        },
        skill: { type: 'string', description: 'backup / rollback / split 用：skill 目录名或 frontmatter name；split 时为父 skill' },
        backup: { type: 'string', description: 'rollback 用：备份文件名（缺省最新一份）' },
        name: { type: 'string', description: 'scaffold 用：新 skill 的 kebab-case 名称' },
        title: { type: 'string', description: 'scaffold 用：标题' },
        description: { type: 'string', description: 'scaffold 用：一句话用途' },
        children: {
          type: 'array',
          description: 'split 用：子 skill 列表，每项包含 name / title / description',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: '子 skill 的 kebab-case 目录名' },
              title: { type: 'string', description: '子 skill 标题' },
              description: { type: 'string', description: '子 skill 一句话用途' },
            },
            required: ['name', 'title', 'description'],
            additionalProperties: false,
          },
        },
        dryRun: { type: 'boolean', description: 'scaffold / split 用：true 只校验不写盘' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output,
    async execute(args) {
      const input = args && typeof args === 'object' ? args : {}
      const action = String(input.action ?? '')
      try {
        if (action === 'status') return statusOf(settings)
        if (action === 'check') return checkOf(settings)
        if (action === 'backup') return backupOf(settings, input.skill)
        if (action === 'rollback') return rollbackOf(settings, input)
        if (action === 'scaffold') return scaffoldOf(settings, input)
        if (action === 'split') return splitOf(settings, input)
        return { ok: false, action, error: `unknown action: ${action}` }
      } catch (error) {
        return { ok: false, action, error: String(error?.message ?? error) }
      }
    },
  }
}

export function apply(ctx, config = {}) {
  const settings = normalizeSettings(config)
  settings.bootstrap = bootstrapOf(settings)
  ctx.effect(() => ctx.systemPrompt.section({
    name: 'SKILL_SELF_EVOLVE',
    order: 5900,
    interpolate: false,
    text: () => promptStateOf(settings).text,
    retirement: 'The skill self-evolution trigger rule is no longer active.',
  }))
  ctx.effect(() => ctx.tools.register(makeTool(settings)))
}
