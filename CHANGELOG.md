# Changelog

## 0.3.3 — 2026-12-26

- Synced the **new-need hard trigger** into the packaged `assets/PROMPT.md` and the built-in fallback prompt: check the skill registry for recurring reusable needs, and create a domain skill via Mode B when none exists instead of only taking notes or treating it as a one-off.
- Added tests covering the packaged prompt and the asset fallback for the new trigger text.
- README / README_EN updated with the new trigger behavior and version.

## 0.3.2 — 2026-12-26

- Published `dsh-skill-evolver@0.3.1` to npm (`latest`); removed package `private` flag.
- README / README_EN updated: npm availability and install commands are now active (0.3.1+).
- Docs-only release to make the corrected npm install status available on npm.

## 0.3.1 — 2026-12-26

- Bundled protocol assets (`assets/PROMPT.md`, `assets/TEMPLATE-SKILL.md`, `assets/skill-self-evolve/SKILL.md`) and added `assets` to package `files`.
- Prompt and template resolution now fall back to packaged assets; `apply` bootstraps missing `registry.md`, `ledger.md`, and the meta skill from packaged assets without overwriting existing files.
- Added clean-environment `scripts/assets-test.mjs`; `npm test` runs selftest + assets-test; selftest now expects asset fallback in an empty workspace.
- Docs updated for bundled assets and first-run bootstrap.

## Unreleased

- Added `scripts/compat-test.mjs` (`npm run test:compat`): one-command cross-version install / config / web-boot / selftest check.
- Compatibility: lowered `engines.dsh` from `>=0.3.0-rc.2` to `>=0.2.1-alpha.4`; `0.2.1-alpha.4` installs, composes into the profile and boots (web profile) with the plugin present. Older versions (`<=0.2.1-alpha.3`) ignore `engines.dsh`; full tool-call verification on older hosts still pending.

## 0.3.0 — 2026-12-26

- Docs: document splitting a parent skill into multiple child skills (Mode D in `skill-self-evolve`, plus README / README_EN / docs/DETAIL.md).
- Added `skill_evolve` `split`: split a parent skill into multiple child skills (back up parent, scaffold children + learning ledgers, write `## 子 skill（路由）` into parent, rollback on write failure, `dryRun` support, managed skills rejected). Selftest covers dryRun, validation, duplicate/conflict rejection, managed parent, split result and router content.
- Version bump 0.2.3 → 0.3.0; first GitHub release that includes the full documented feature set (status / check / backup / rollback / scaffold / split).

## 0.2.3 — 2026-12-26

- Renamed the package from the local placeholder `@local/dsh-skill-evolve` to the public name `dsh-skill-evolver` (unclaimed on npm as of 2026-12-26).
- Updated the Cordis patch, README/English README title & tagline, package description, and local profile link references.
- Tightened the README/English README opening into a single release intro.
- No runtime behavior change; requires reload/restart to take effect.

## 0.2.2 — 2026-12-26

- Added `skill_evolve` `rollback`: restore a skill's `SKILL.md` from its latest backup (or a named backup file), snapshotting the current state first. Managed skills are read-only and rejected. Backup filenames are validated against path traversal.
- Self-tests cover rollback default/named restore, managed read-only, missing/traversal paths, invalid skill names, and prompt fallback when the prompt file is absent.
- Needs reload/restart to take effect.

## 0.2.1 — 2026-12-26

- PC portability: removed hard-coded local paths from `cordis.patch.yml`; default paths now resolve via `DSH_HOME` / `DSH_WORKSPACE` / `DSH_SKILLS_ROOT` and `node:path`.
- Docs: bilingual README, PC compatibility notes, repository layout, install notes; package keywords and `files` updated.
- Added `CHANGELOG.md`, `.gitignore`, and `.github/workflows/test.yml`.
- Runtime behavior unchanged from 0.2.0; needs reload/restart to take effect.

## 0.2.0 — 2026-12-26

Three self-evolution rounds:

- Round 1 — portability: environment-based defaults, config normalization, README/LICENSE/docs.
- Round 2 — robustness: safe file reads, `status` error list, unreadable `SKILL.md` warnings, accurate backup `removed` / `removeFailed` reporting.
- Round 3 — verification: `scripts/selftest.mjs`, `npm test`, compatibility docs, version 0.1.0 → 0.2.0.

## 0.1.0 — 2026-12-24

- Initial local version: system prompt section + `skill_evolve` (`status`, `check`, `backup`, `scaffold`).
