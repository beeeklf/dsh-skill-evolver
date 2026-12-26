import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const root = mkdtempSync(join(tmpdir(), 'dsh-skill-evolve-selftest-'))
const workspace = join(root, 'workspace')
const skillsRoot = join(root, 'skills')
const promptFile = join(workspace, 'notes/skill-evolution/PROMPT.md')
const registryFile = join(workspace, 'notes/skill-evolution/registry.md')
const ledgerFile = join(workspace, 'notes/skill-evolution/ledger.md')
const templateFile = join(workspace, 'notes/skill-evolution/TEMPLATE-SKILL.md')

function writeSkill(dirName, frontmatter, body) {
  const dir = join(skillsRoot, dirName)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), `---\n${frontmatter}\n---\n\n${body}\n`)
}

function loadTool(config) {
  let tool
  let section
  const ctx = {
    effect(fn) {
      fn()
    },
    systemPrompt: {
      section(options) {
        section = options
        return () => {}
      },
    },
    tools: {
      register(definition) {
        tool = definition
        return () => {}
      },
    },
  }
  apply(ctx, config)
  return { tool, section }
}

try {
  mkdirSync(join(workspace, 'notes/skill-evolution'), { recursive: true })
  writeFileSync(promptFile, '遇到新内容先加载 skill-self-evolve 按协议判断。')
  writeFileSync(registryFile, [
    '# registry',
    '',
    '| skill | 归属 | 用途 |',
    '|---|---|---|',
    '| skill-self-evolve | 元技能 | 协议 |',
    '| alpha | 自有 | 测试 |',
    '| managed-one | 托管 | 测试 |',
    '',
  ].join('\n'))
  writeFileSync(ledgerFile, [
    '# ledger',
    '',
    '| 日期时间 | skill | 模式 | 来源 | 规则摘要 | 改动文件 | 验证 | 回滚 | 触发 |',
    '|---|---|---|---|---|---|---|---|---|',
    '| 2026-01-01 00:00 | skill-self-evolve | C | 自测 | 规则 | SKILL.md | ok | backup | 自测 |',
    '',
  ].join('\n'))
  writeFileSync(templateFile, [
    '---',
    'name: {{name}}',
    'description: "{{description}}"',
    '---',
    '',
    '# {{title}}',
    '',
    '## 自进化',
    '',
    '台账：{{ledgerPath}}',
    '',
  ].join('\n'))

  writeSkill('skill-self-evolve', 'name: skill-self-evolve\ndescription: 协议', '# 协议\n\n## 自进化\n\n自身。')
  writeSkill('alpha', 'name: alpha\ndescription: 测试技能', '# alpha\n\n## 自进化\n\n规则。')
  writeSkill('managed-one', '# dsh-go:managed\nname: managed-one\ndescription: 托管技能', '# managed\n\n只读。')

  const { tool, section } = loadTool({ workspaceRoot: workspace, skillsRoot, promptFile })
  assert.equal(section.name, 'SKILL_SELF_EVOLVE')
  assert.equal(section.order, 5900)
  assert.equal(section.interpolate, false)
  assert.equal(section.text(), readFileSync(promptFile, 'utf8'))
  assert.equal(tool.name, 'skill_evolve')

  let result = await tool.execute({ action: 'status' })
  assert.equal(result.ok, true)
  assert.equal(result.skills.total, 3)
  assert.deepEqual(result.skills.editable, ['alpha', 'skill-self-evolve'])
  assert.deepEqual(result.skills.managed, ['managed-one'])
  assert.deepEqual(result.skills.missingSelfEvolve, [])
  assert.equal(result.registryRows, 3)
  assert.equal(result.ledgerRows, 1)
  assert.deepEqual(result.errors, [])

  result = await tool.execute({ action: 'check' })
  assert.equal(result.ok, true, JSON.stringify(result.checks))

  const alphaFile = join(skillsRoot, 'alpha', 'SKILL.md')
  const alphaOriginal = readFileSync(alphaFile, 'utf8')
  writeFileSync(alphaFile, alphaOriginal.replace('## 自进化', '## 已删除的自进化'))
  result = await tool.execute({ action: 'check' })
  assert.equal(result.ok, false)
  assert.deepEqual(result.summary, { totalSkills: 3, editableSkills: 2, managedSkills: 1 })
  const footerCheck = result.checks.find((check) => check.name === 'editable skills have ## 自进化')
  assert.equal(footerCheck.ok, false)
  assert.match(footerCheck.detail, /alpha/)
  writeFileSync(alphaFile, alphaOriginal)

  result = await tool.execute({ action: 'check' })
  assert.equal(result.ok, true, JSON.stringify(result.checks))

  for (let i = 1; i <= 3; i += 1) {
    writeFileSync(alphaFile, alphaOriginal.replace('规则。', `规则 v${i}。`))
    result = await tool.execute({ action: 'backup', skill: 'alpha' })
    assert.equal(result.ok, true)
    assert.equal(result.removed.length, Math.max(0, i - 2))
    assert.equal(result.removeFailed.length, 0)
  }
  const backupDir = join(workspace, 'notes/skill-evolution/backups/alpha')
  const backups = readdirSync(backupDir).filter((entry) => entry.endsWith('.md')).sort().reverse()
  assert.equal(backups.length, 2)
  assert.match(readFileSync(join(backupDir, backups[0]), 'utf8'), /规则 v3。/)
  writeFileSync(alphaFile, alphaOriginal)

  result = await tool.execute({ action: 'backup', skill: '../alpha' })
  assert.equal(result.ok, false)
  assert.match(result.error, /skill not found or invalid name/)

  result = await tool.execute({ action: 'rollback', skill: 'managed-one' })
  assert.equal(result.ok, false)
  assert.match(result.error, /read-only/)

  result = await tool.execute({ action: 'rollback', skill: 'alpha', backup: '../alpha.md' })
  assert.equal(result.ok, false)
  assert.match(result.error, /invalid backup filename/)

  result = await tool.execute({ action: 'rollback', skill: 'alpha', backup: 'does-not-exist.md' })
  assert.equal(result.ok, false)
  assert.match(result.error, /backup not found/)

  result = await tool.execute({ action: 'rollback', skill: 'alpha' })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.restoredFrom, backups[0])
  const preRollbackBackup = result.preRollbackBackup
  assert.match(readFileSync(alphaFile, 'utf8'), /规则 v3。/)
  assert.equal(existsSync(preRollbackBackup), true)
  assert.equal(readdirSync(backupDir).filter((entry) => entry.endsWith('.md')).length, 2)
  result = await tool.execute({ action: 'check' })
  assert.equal(result.ok, true, JSON.stringify(result.checks))

  result = await tool.execute({
    action: 'rollback',
    skill: 'alpha',
    backup: preRollbackBackup.split(/[\\/]/).pop(),
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(readFileSync(alphaFile, 'utf8'), alphaOriginal)

  result = await tool.execute({ action: 'scaffold', name: '../evil', title: '坏名字', description: '测试' })
  assert.equal(result.ok, false)
  assert.match(result.error, /name must match/)

  result = await tool.execute({ action: 'scaffold', name: 'new-skill', title: '新技能', description: '测试脚手架', dryRun: true })
  assert.equal(result.ok, true)
  assert.equal(result.created, false)
  assert.equal(existsSync(join(skillsRoot, 'new-skill', 'SKILL.md')), false)

  result = await tool.execute({ action: 'scaffold', name: 'new-skill', title: '新技能', description: '测试脚手架' })
  assert.equal(result.ok, true)
  assert.equal(result.created, true)
  const scaffoldSkill = readFileSync(join(skillsRoot, 'new-skill', 'SKILL.md'), 'utf8')
  assert.match(scaffoldSkill, /^---\nname: new-skill\ndescription: "测试脚手架"/)
  assert.match(scaffoldSkill, /# 新技能/)
  assert.match(scaffoldSkill, /notes\/skill-learning\/new-skill\.md/)
  assert.equal(existsSync(join(workspace, 'notes/skill-learning/new-skill.md')), true)

  result = await tool.execute({ action: 'scaffold', name: 'new-skill', title: '新技能', description: '重复' })
  assert.equal(result.ok, false)
  assert.match(result.error, /already exists/)

  result = await tool.execute({
    action: 'split',
    skill: 'alpha',
    children: [
      { name: 'alpha-a', title: '子 skill A', description: '甲分支' },
      { name: 'alpha-b', title: '子 skill B', description: '乙分支' },
    ],
    dryRun: true,
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.created, false)
  assert.equal(result.parentUpdated, false)
  assert.equal(existsSync(join(skillsRoot, 'alpha-a', 'SKILL.md')), false)

  result = await tool.execute({ action: 'split', skill: 'alpha', children: [] })
  assert.equal(result.ok, false)
  assert.match(result.error, /non-empty/)

  result = await tool.execute({
    action: 'split',
    skill: 'alpha',
    children: [
      { name: 'alpha-a', title: 'A', description: '甲' },
      { name: 'alpha-a', title: 'A2', description: '重复' },
    ],
  })
  assert.equal(result.ok, false)
  assert.match(result.error, /duplicate child name/)

  result = await tool.execute({
    action: 'split',
    skill: 'alpha',
    children: [{ name: 'alpha', title: '父自己', description: '不行' }],
  })
  assert.equal(result.ok, false)
  assert.match(result.error, /cannot be the parent/)

  result = await tool.execute({
    action: 'split',
    skill: 'managed-one',
    children: [{ name: 'managed-child', title: '子', description: '托管只读' }],
  })
  assert.equal(result.ok, false)
  assert.match(result.error, /read-only/)

  result = await tool.execute({
    action: 'split',
    skill: 'alpha',
    children: [
      { name: 'alpha-a', title: '子 skill A', description: '甲分支' },
      { name: 'alpha-b', title: '子 skill B', description: '乙分支' },
    ],
  })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.created, true)
  assert.equal(result.parentUpdated, true)
  assert.equal(existsSync(result.backupPath), true)
  assert.equal(existsSync(join(skillsRoot, 'alpha-a', 'SKILL.md')), true)
  assert.equal(existsSync(join(skillsRoot, 'alpha-b', 'SKILL.md')), true)
  assert.equal(existsSync(join(workspace, 'notes/skill-learning/alpha-a.md')), true)
  const alphaAfterSplit = readFileSync(alphaFile, 'utf8')
  assert.match(alphaAfterSplit, /## 子 skill（路由）/)
  assert.match(alphaAfterSplit, /`alpha-a`（子 skill A）— 甲分支/)
  assert.match(alphaAfterSplit, /`alpha-b`（子 skill B）— 乙分支/)
  assert.match(alphaAfterSplit, /## 自进化/)

  result = await tool.execute({
    action: 'split',
    skill: 'alpha',
    children: [{ name: 'alpha-a', title: '重复', description: '已存在' }],
  })
  assert.equal(result.ok, false)
  assert.match(result.error, /already exists/)

  writeFileSync(registryFile, [
    '# registry',
    '',
    '| skill | 归属 | 用途 |',
    '|---|---|---|',
    '| skill-self-evolve | 元技能 | 协议 |',
    '| alpha | 自有 | 测试 |',
    '| alpha-a | 自有 | 甲分支 |',
    '| alpha-b | 自有 | 乙分支 |',
    '| managed-one | 托管 | 测试 |',
    '| new-skill | 自有 | 脚手架 |',
    '',
  ].join('\n'))
  result = await tool.execute({ action: 'check' })
  assert.equal(result.ok, true, JSON.stringify(result.checks))

  result = await tool.execute({ action: 'nope' })
  assert.equal(result.ok, false)

  const partial = loadTool({ workspaceRoot: workspace, skillsRoot })
  result = await partial.tool.execute({ action: 'status' })
  assert.equal(result.promptFile, promptFile)
  assert.equal(result.promptSource, 'file')

  const fallback = loadTool({ workspaceRoot: join(root, 'fallback-workspace'), skillsRoot: join(root, 'empty-skills') })
  result = await fallback.tool.execute({ action: 'status' })
  assert.equal(result.promptSource, 'asset')
  assert.equal(result.files.templateSource, 'asset')
  assert.equal(result.files.registry, true)
  assert.equal(result.files.ledger, true)
  assert.equal(result.files.metaSkill, true)
  assert.equal(result.errors.length, 0)
  assert.match(fallback.section.text(), /技能自进化/)
  assert.match(fallback.section.text(), /新需求硬触发/)

  console.log('SELFTEST_OK')
} finally {
  rmSync(root, { recursive: true, force: true })
}
