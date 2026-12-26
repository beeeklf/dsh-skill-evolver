import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const root = mkdtempSync(join(tmpdir(), 'dsh-skill-evolve-assets-'))
const workspaceRoot = join(root, 'workspace')
const skillsRoot = join(root, 'skills')
const promptFile = join(workspaceRoot, 'notes/skill-evolution/PROMPT.md')
const registryFile = join(workspaceRoot, 'notes/skill-evolution/registry.md')
const ledgerFile = join(workspaceRoot, 'notes/skill-evolution/ledger.md')
const templateFile = join(workspaceRoot, 'notes/skill-evolution/TEMPLATE-SKILL.md')
const metaFile = join(skillsRoot, 'skill-self-evolve/SKILL.md')

let tool
let section
const ctx = {
  effect(fn) { fn() },
  systemPrompt: { section(options) { section = options; return () => {} } },
  tools: { register(definition) { tool = definition; return () => {} } },
}

try {
  apply(ctx, { workspaceRoot, skillsRoot, promptFile })

  if (!existsSync(registryFile)) throw new Error('bootstrap: registry missing')
  if (!existsSync(ledgerFile)) throw new Error('bootstrap: ledger missing')
  if (!existsSync(metaFile)) throw new Error('bootstrap: meta skill missing')

  const status = await tool.execute({ action: 'status' })
  if (status.promptSource !== 'asset') throw new Error(`promptSource expected asset, got ${status.promptSource}`)
  if (status.files.templateSource !== 'asset') throw new Error(`templateSource expected asset, got ${status.files.templateSource}`)
  if (!status.files.metaSkill) throw new Error('metaSkill should exist')
  if (typeof section?.text === 'function') {
    const prompt = section.text()
    if (!/skill-self-evolve/.test(prompt)) throw new Error('prompt section should contain skill-self-evolve')
    if (!/新需求硬触发/.test(prompt)) throw new Error('prompt section should contain new-need hard trigger')
  }

  const dry = await tool.execute({ action: 'scaffold', name: 'asset-test-skill', title: '资产测试', description: '测试自带模板', dryRun: true })
  if (!dry.ok) throw new Error(`scaffold dryRun failed: ${dry.error}`)

  const created = await tool.execute({ action: 'scaffold', name: 'asset-test-skill', title: '资产测试', description: '测试自带模板' })
  if (!created.ok) throw new Error(`scaffold failed: ${created.error}`)
  const skillText = readFileSync(created.paths.skill, 'utf8')
  if (!skillText.includes('name: asset-test-skill') || !skillText.includes('asset-test-skill')) throw new Error('scaffolded skill missing name')

  const check = await tool.execute({ action: 'check' })
  // registry isn't auto-updated by scaffold; template/prompt/meta checks must still pass.
  const failed = check.checks.filter((c) => !c.ok && c.name !== 'registry covers all skills')
  if (failed.length) throw new Error(`unexpected check failures: ${failed.map((c) => `${c.name}:${c.detail}`).join(', ')}`)

  console.log('ASSETS_TEST_OK')
} finally {
  rmSync(root, { recursive: true, force: true })
}
