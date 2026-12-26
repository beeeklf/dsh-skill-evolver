# dsh-skill-evolver

> **Let your skills evolve themselves.**
>
> A skill self-evolution plugin for DeepSeek Harness (DSH): an always-on trigger section plus `skill_evolve` tools (status / check / backup / rollback / scaffold / split). Every skill edit is backed up first, verified after, rollback-safe, and recorded in the ledger; managed skills are read-only and it never rewrites skills on its own.
>
> It only handles the deterministic mechanics — whether a rule should change and what it should be remains a model decision under the `skill-self-evolve` protocol.

[简体中文](README.md) · English

**Status: 0.3.3 alpha preview.** Fully tested on DSH `0.3.0-rc.2`; install/config/boot + basic tool verification passed on `0.2.1-alpha.4`. The host half has no platform-specific dependency, but it has not yet been runtime-tested on Windows/macOS/Linux. Published on npm as `dsh-skill-evolver` (`npm i dsh-skill-evolver` / `dsh plugin --profile <profile> add dsh-skill-evolver`).

## What it does

The plugin only performs deterministic mechanics. Whether there is a verifiable new rule and whether a skill should change remain model decisions under the `skill-self-evolve` protocol:

- **Always-on trigger section**: injects `SKILL_SELF_EVOLVE` into the system prompt; at each assembly it reads the workspace `PROMPT.md`, then falls back to the packaged `assets/PROMPT.md`, then to a built-in fallback. Triggers cover **new content** and **new needs**: check the registry for a reusable need, and create a domain skill via Mode B when none exists instead of treating it as a one-off.
- **Works out of the box**: the package bundles `assets/` (protocol PROMPT, learning-skill template, `skill-self-evolve` meta skill). On first load it creates any missing `registry.md`, `ledger.md`, and `<skillsRoot>/skill-self-evolve/SKILL.md`; existing files are never overwritten.
- **`skill_evolve` tool**: `status`, `check`, `backup`, `rollback`, `scaffold`, `split`.
- **Splittable**: one parent skill can split into multiple child skills — `split` backs up the parent, scaffolds each child and its learning ledger, and writes a routing section into the parent; the parent keeps trigger conditions, shared rules and fallback, while children carry branch content (see Mode D in `skill-self-evolve`).
- **Traceability**: back up before edits (latest 2 copies per skill), verify after edits, and record the change in `ledger.md`.
- **Read-only managed skills**: skills marked `dsh-go:managed` keep their rules in `notes/skill-evolution/overlays/`.
- **No automatic rewriting**: no semantic judgment, no SOUL/persona edits, no profile edits, no scheduled tasks.

## Install

> Since 0.3.1 the package is published on npm / GitHub; the npm and repository install commands below are available now. For installing from a source checkout, see Local development.

### DSH Desktop App

1. Open **Plugins → Add plugin**.
2. Paste the repository URL or npm package name, install and enable it.
3. Restart DSH Desktop if it does not take effect automatically.

### CLI / Web

```bash
dsh plugin --profile web add <package-name-or-repository-url>
```

Replace `web` with your active profile, then restart/reload the engine.

### Local development

Link this directory into your profile dependencies (for example `link:/path/to/dsh-skill-evolver`, and make sure it is listed in the profile bundles), or add the local directory through the plugin manager. Source changes require a reload/restart to take effect.

## Configuration

`apply(ctx, config)` accepts three optional paths with cross-platform defaults:

| Key | Default |
|---|---|
| `workspaceRoot` | `DSH_WORKSPACE`, else the sibling `workspace` directory of `DSH_HOME` if it exists, else `process.cwd()` |
| `skillsRoot` | `DSH_SKILLS_ROOT`, else `<DSH_HOME>/skills` (`DSH_HOME` defaults to `~/.dsh`) |
| `promptFile` | `<workspaceRoot>/notes/skill-evolution/PROMPT.md` |

The packaged `cordis.patch.yml` contains no machine-specific paths. To customize paths, pass the three keys in the plugin entry's `config` (or set the corresponding environment variables).

## `skill_evolve` tool

| action | Purpose |
|---|---|
| `status` | Skill counts, managed list, prompt/registry/ledger/template status, and read errors |
| `check` | Frontmatter, editable skills' `## 自进化` section, registry coverage, ledger header, template placeholders, managed warnings |
| `backup` | Back up a `SKILL.md`, keeping the latest 2 per skill; accurately reports `kept` / `removed` / `removeFailed` |
| `rollback` | Restore a `SKILL.md` from a backup (latest by default; pass `backup` to pick a file); snapshots the current state first; managed skills are read-only |
| `scaffold` | Create a learning skill and ledger from the template (workspace `TEMPLATE-SKILL.md` first, else the packaged `assets/TEMPLATE-SKILL.md`); `dryRun: true` validates without writing |
| `split` | Split a parent skill into multiple child skills: pass `children` as `[{name, title, description}]`; backs up the parent, scaffolds each child and its ledger, writes `## 子 skill（路由）` into the parent, rolls back on write failure; `dryRun: true` validates without writing |

## Protocol files

Default locations:

- `<workspaceRoot>/notes/skill-evolution/PROMPT.md`
- `<workspaceRoot>/notes/skill-evolution/registry.md`
- `<workspaceRoot>/notes/skill-evolution/ledger.md`
- `<workspaceRoot>/notes/skill-evolution/TEMPLATE-SKILL.md`
- `<workspaceRoot>/notes/skill-evolution/overlays/`

The protocol itself lives in the `skill-self-evolve` skill's `SKILL.md` (usually `<skillsRoot>/skill-self-evolve/SKILL.md`).

The package bundles `assets/PROMPT.md`, `assets/TEMPLATE-SKILL.md`, and `assets/skill-self-evolve/SKILL.md`: a missing workspace PROMPT/TEMPLATE falls back to the packaged copy, and first load creates any missing registry, ledger, and meta skill without overwriting existing files.

## PC compatibility

- **Host-only plugin**: uses only `ctx.effect`, `ctx.systemPrompt.section`, and `ctx.tools.register`; no dsh-go-native API and no web client entry, so DSH Desktop and CLI/Web share the same host logic.
- **Cross-platform paths**: only Node's `node:fs` / `node:os` / `node:path`; no shell calls, no POSIX-only commands, and no hard-coded `/root/...` paths.
- **Requirements**: Node `>=22`; DSH `>=0.2.1-alpha.4`.
- **Verification status**: fully runtime-tested on Android proot with DSH `0.3.0-rc.2`; DSH `0.2.1-alpha.4` passed install/config/boot verification; Windows / macOS / Linux Desktop and CLI are not yet verified. Please include the OS, DSH version, and error log in any compatibility report.
- See [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

## Development and tests

```bash
npm test
```

The self-test uses temporary directories and never touches real skills/registry/ledger; `npm test` runs `selftest.mjs` followed by `assets-test.mjs` in a clean environment. See CI in `.github/workflows/test.yml`.

## Repository layout

```text
.
├── index.js                  # Cordis host plugin: prompt section + skill_evolve tool
├── assets/                   # Packaged protocol/template/meta skill (fallback and bootstrap)
├── cordis.patch.yml          # Bundle entry (no machine-specific paths)
├── package.json
├── locale/                   # Plugin list names/descriptions (zh/en)
├── docs/
│   ├── DETAIL.md             # Usage and boundaries
│   └── COMPATIBILITY.md      # Compatibility matrix and verification steps
├── scripts/selftest.mjs      # Dependency-free self-test
├── scripts/assets-test.mjs   # Clean-environment assets acceptance test
├── .github/workflows/test.yml
├── README.md / README_EN.md
├── CHANGELOG.md
├── LICENSE
└── icon.svg
```

## Boundaries and limitations

- `skill_evolve` only reads/writes files under the configured paths; it does not touch `node_modules`, SOUL, persona, scheduled tasks, or other profiles.
- `dsh-go:managed` and plugin-bundled skills are overlay-only.
- Semantic judgment and edits still follow `skill-self-evolve`; the plugin does not automatically judge new content or rewrite skills.
- Plugin source changes are not hot-reloaded into a loaded process; reload/restart the engine.
- Compatibility is currently verified on DSH `0.3.0-rc.2` and `0.2.1-alpha.4`; see `docs/COMPATIBILITY.md` for details and do not assume unlisted versions work.

## License

[MIT](LICENSE)
