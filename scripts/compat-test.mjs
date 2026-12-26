#!/usr/bin/env node
// One-command compatibility check for dsh-skill-evolver against DSH versions.
// For each version: install DSH in a temp dir, pack this plugin, install into a
// clean DSH_HOME profile, verify --dump-config, boot the old web app, and run
// the plugin selftest from the installed package.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_VERSIONS = ['0.2.1-alpha.4', '0.2.3-alpha.4', '0.3.0-rc.2', '0.3.0-rc.4', '0.4.0-alpha.1']

function usage() {
  console.log(`Usage: node scripts/compat-test.mjs [options]
  --versions <v1,v2,...>   DSH versions to test (default: ${DEFAULT_VERSIONS.join(', ')})
  --tmp <dir>              temp root (default: $DSH_COMPAT_TMP or os.tmpdir())
  --skip-install           reuse <tmp>/dsh-<version> installs
  --keep                   keep temp files
  --timeout <ms>           web boot timeout (default 180000)
  --help                   show this help`)
}

function parseArgs(argv) {
  const options = { versions: DEFAULT_VERSIONS, tmp: process.env.DSH_COMPAT_TMP || '', skipInstall: false, keep: false, timeout: 180000 }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') { usage(); process.exit(0) }
    if (arg === '--skip-install') options.skipInstall = true
    else if (arg === '--keep') options.keep = true
    else if (arg === '--versions') { options.versions = String(argv[++i] || '').split(',').map((v) => v.trim()).filter(Boolean) }
    else if (arg === '--tmp') options.tmp = argv[++i] || ''
    else if (arg === '--timeout') options.timeout = Number(argv[++i]) || options.timeout
    else throw new Error(`Unknown option: ${arg}`)
  }
  if (!options.versions.length) throw new Error('No DSH versions given')
  return options
}

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { encoding: 'utf8', ...opts })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const out = [result.stdout, result.stderr].filter(Boolean).join('\n').trim()
    throw new Error(`${cmd} ${args.join(' ')} exited ${result.status}${out ? `\n${out.slice(-2000)}` : ''}`)
  }
  return String(result.stdout || '')
}

function tail(text, max = 1200) {
  return text.length > max ? text.slice(-max) : text
}

function bootWeb(nodeBin, env, timeoutMs) {
  return new Promise((resolveBoot, rejectBoot) => {
    const child = spawn(process.execPath, [nodeBin, '--profile', 'web', '--host', '127.0.0.1', '--port', '0', '--no-open'], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    let settled = false
    let timer
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.kill('SIGTERM')
      setTimeout(() => { if (child.exitCode === null) child.kill('SIGKILL') }, 3000).unref()
      fn(value)
    }
    const collect = (chunk) => {
      output += chunk.toString('utf8')
      if (/dsh web: (https?:\/\/\S+)/.test(output)) finish(resolveBoot, true)
    }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)
    child.on('error', (error) => finish(rejectBoot, error))
    child.on('exit', (code) => {
      if (!settled) finish(rejectBoot, new Error(`web profile exited early (${code})\n${tail(output)}`))
    })
    timer = setTimeout(() => finish(rejectBoot, new Error(`web profile did not print a URL in ${timeoutMs}ms\n${tail(output)}`)), timeoutMs)
  })
}

async function testVersion(version, options, tgz, tempRoot) {
  const dir = join(tempRoot, `dsh-${version}`)
  const bin = join(dir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')
  if (!options.skipInstall) {
    console.log(`[${version}] installing @deepseek-ai/dsh@${version} ...`)
    mkdirSync(dir, { recursive: true })
    if (!existsSync(join(dir, 'package.json'))) writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: `compat-${version}`, private: true }, null, 2))
    run('npm', ['install', `@deepseek-ai/dsh@${version}`, '--no-audit', '--no-fund', '--loglevel=error'], { cwd: dir, timeout: 600000 })
    console.log(`[${version}] installed`)
  }
  if (!existsSync(bin)) throw new Error(`DSH binary not found: ${bin}`)

  const home = join(tempRoot, `home-${version}`)
  const env = { ...process.env, DSH_HOME: home }
  run(process.execPath, [bin, 'plugin', '--profile', 'fresh', 'add', tgz], { env, timeout: 120000 })
  const dump = run(process.execPath, [bin, '--profile', 'fresh', '--dump-config'], { env, timeout: 60000 })
  if (!dump.includes('dsh-skill-evolver') || !dump.includes('skill-evolve')) throw new Error('fresh profile dump-config does not contain skill-evolve')

  run(process.execPath, [bin, 'plugin', '--profile', 'web', 'add', tgz], { env, timeout: 120000 })
  await bootWeb(bin, env, options.timeout)

  const installed = join(home, 'profiles', 'web', 'node_modules', 'dsh-skill-evolver')
  if (!existsSync(installed)) throw new Error(`installed plugin not found: ${installed}`)
  run(process.execPath, ['scripts/selftest.mjs'], { cwd: realpathSync(installed), env: { ...env, DSH_HOME: join(tempRoot, `selftest-home-${version}`) }, timeout: 120000 })
  return 'install=ok config=ok web-boot=ok selftest=ok'
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const tempRoot = options.tmp ? resolve(options.tmp) : mkdtempSync(join(tmpdir(), 'dsh-skill-evolver-compat-'))
  mkdirSync(tempRoot, { recursive: true })
  console.log(`temp: ${tempRoot}`)
  try {
    console.log('packing plugin ...')
    const tgzName = run('npm', ['pack', '--pack-destination', tempRoot, '--silent'], { cwd: repoRoot }).trim().split(/\r?\n/).pop()
    const tgz = join(tempRoot, tgzName)
    if (!existsSync(tgz)) throw new Error(`npm pack did not produce ${tgz} (got: ${tgzName})`)

    const results = []
    for (const version of options.versions) {
      try {
        const detail = await testVersion(version, options, tgz, tempRoot)
        results.push({ version, ok: true, detail })
        console.log(`PASS ${version} ${detail}`)
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error)
        results.push({ version, ok: false, detail })
        console.log(`FAIL ${version} ${detail.split('\n')[0]}`)
      }
    }
    console.log('')
    for (const result of results) console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.version}${result.ok ? ` ${result.detail}` : `\n  ${result.detail.split('\n').join('\n  ')}`}`)
    const failed = results.filter((r) => !r.ok)
    console.log(`\n${results.length - failed.length}/${results.length} versions passed`)
    process.exitCode = failed.length ? 1 : 0
  } finally {
    if (options.keep) console.log(`kept: ${tempRoot}`)
    else {
      try { rmSync(tempRoot, { recursive: true, force: true }) } catch { /* best effort on Windows/FUSE */ }
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error)
  process.exitCode = 1
})
