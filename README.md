# dsh-skill-evolver

> **让技能自己进化。**
>
> 给 DeepSeek Harness 用的技能自进化插件：常驻触发规则 + `skill_evolve` 工具（status / check / backup / rollback / scaffold / split）。每次改 skill 先备份、改完校验、可回滚、记台账；托管 skill 只读，不替你乱改。
>
> 它只管机械流程，要不要改、改成什么规则仍由模型按 `skill-self-evolve` 协议判断。

[English](README_EN.md) · 简体中文

**状态：0.3.3 Alpha 预览版（alpha preview）**。已在 DSH `0.3.0-rc.2` 实测；`0.2.1-alpha.4` 已验证安装/配置/启动与基础工具。插件代码没有平台专属依赖，但尚未在 Windows/macOS/Linux 实机验证。已发布 npm：`dsh-skill-evolver`（`npm i dsh-skill-evolver` / `dsh plugin --profile <profile> add dsh-skill-evolver`）。

## 它做什么

插件只做机械、确定性的事；有没有可验证的新规则、要不要改 skill 仍由模型按 `skill-self-evolve` 协议判断：

- **常驻触发规则**：向系统提示注入 `SKILL_SELF_EVOLVE` 段，每次装配时依次读取工作区的 `PROMPT.md`、插件包内 `assets/PROMPT.md`，两者都缺失/为空才用内置兜底。触发含**新内容**与**新需求**：新可复用需求先查 registry，缺对应 skill 时按模式 B 新建，不再只当一次性任务。
- **开箱即用**：插件自带 `assets/`（可改写的协议版 PROMPT、学习型 skill 模板、`skill-self-evolve` 元 skill）。首次加载自动补齐缺失的 `registry.md`、`ledger.md` 与 `<skillsRoot>/skill-self-evolve/SKILL.md`；已有文件不覆盖。
- **`skill_evolve` 工具**：`status` / `check` / `backup` / `rollback` / `scaffold` / `split` 六种操作。
- **可拆分**：一个父 skill 可以拆成多个子 skill——`split` 会先备份父 skill，逐个生成子 skill 与学习台账，并在父 skill 写入路由表；父 skill 保留触发条件、共享规则和默认兜底，子 skill 承载各自分支内容（流程见 `skill-self-evolve` 模式 D）。
- **可追溯**：每次改动先备份（每个 skill 保留最新 2 份），改完校验，并要求记 `ledger.md`。
- **只读托管 skill**：带 `dsh-go:managed` 的 skill 由 dsh-go 维护，规则只写 `notes/skill-evolution/overlays/`。
- **不自动改写**：不判断语义、不动 SOUL/人设、不改 profile、不创建定时任务。

## 安装

> 0.3.1 起已发布到 npm / GitHub，下面的 npm 与仓库安装命令可直接使用；从源码目录安装见「本地开发」。

### DSH Desktop App

1. 打开 **Plugins → Add plugin**（插件 → 添加插件）。
2. 粘贴仓库地址或 npm 包名，点击安装并启用。
3. 若未自动生效，重启 DSH Desktop。

### CLI / Web

```bash
dsh plugin --profile web add <包名或仓库地址>
```

把 `web` 换成你正在使用的 profile。安装后重启/重载引擎。

### 本地开发

把本目录链接到 profile 依赖（例如 `link:/path/to/dsh-skill-evolver`，并确保它在 profile 的 bundles 里），或通过插件管理器添加本地目录。修改源码后需要重载/重启才会生效。

## 配置

`apply(ctx, config)` 接受三个可选路径；默认值按跨平台方式推导：

| 配置键 | 默认值 |
|---|---|
| `workspaceRoot` | `DSH_WORKSPACE`，否则 `DSH_HOME` 的兄弟目录 `workspace`（存在时），否则 `process.cwd()` |
| `skillsRoot` | `DSH_SKILLS_ROOT`，否则 `<DSH_HOME>/skills`（`DSH_HOME` 缺省为 `~/.dsh`） |
| `promptFile` | `<workspaceRoot>/notes/skill-evolution/PROMPT.md` |

插件包的 `cordis.patch.yml` 不再写死任何本机路径。需要自定义路径时，在插件条目的 `config` 里传上表三个键（或在运行环境设置对应环境变量）。

## `skill_evolve` 工具

| action | 作用 |
|---|---|
| `status` | skill 数量、托管列表、提示文件/registry/ledger/template 状态、读取错误 |
| `check` | frontmatter、可编辑 skill 的 `## 自进化` 节、registry 覆盖、ledger 表头、模板占位符、托管警告 |
| `backup` | 备份指定 `SKILL.md`，每个 skill 只保留最新 2 份；准确报告 `kept` / `removed` / `removeFailed` |
| `rollback` | 从备份恢复指定 `SKILL.md`（缺省最新一份，可用 `backup` 指定文件名）；恢复前自动备份当前状态，托管 skill 只读 |
| `scaffold` | 按模板（工作区 `TEMPLATE-SKILL.md` 优先，缺失回落包内 `assets/TEMPLATE-SKILL.md`）生成学习型 skill 与台账；`dryRun: true` 只校验不写盘 |
| `split` | 把指定父 skill 拆成多个子 skill：`children` 传 `[{name, title, description}]`；逐个生成子 skill 与台账，并给父 skill 写入「子 skill（路由）」；先备份父 skill，失败自动回滚；`dryRun: true` 只校验不写盘 |

## 协议文件

默认位置：

- `<workspaceRoot>/notes/skill-evolution/PROMPT.md`
- `<workspaceRoot>/notes/skill-evolution/registry.md`
- `<workspaceRoot>/notes/skill-evolution/ledger.md`
- `<workspaceRoot>/notes/skill-evolution/TEMPLATE-SKILL.md`
- `<workspaceRoot>/notes/skill-evolution/overlays/`

协议本体在 `skill-self-evolve` skill 的 `SKILL.md`（通常在 `<skillsRoot>/skill-self-evolve/SKILL.md`）。

插件包自带 `assets/PROMPT.md`、`assets/TEMPLATE-SKILL.md` 和 `assets/skill-self-evolve/SKILL.md`：工作区的 PROMPT/TEMPLATE 缺失时自动回落到包内版本；首次加载自动补齐缺失的 registry、ledger 和元 skill（不覆盖已有文件）。

## PC 端兼容

- **纯 host 插件**：只用 `ctx.effect`、`ctx.systemPrompt.section`、`ctx.tools.register`，没有 dsh-go 原生 API、没有 web client 入口，因此 DSH Desktop 与 CLI/Web 共用同一份 host 端逻辑。
- **跨平台路径**：只使用 Node 的 `node:fs` / `node:os` / `node:path`，没有 shell 调用、POSIX 专属命令或写死的 `/root/...` 路径。
- **依赖**：Node `>=22`；DSH `>=0.2.1-alpha.4`。
- **验证状态**：DSH `0.3.0-rc.2` 完整实测；`0.2.1-alpha.4` 完成安装/配置/启动验证；Windows / macOS / Linux 的 Desktop 与 CLI 尚未实机验证。遇到平台问题请附上系统、DSH 版本与错误日志。
- 详见 [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)。

## 开发与测试

```bash
npm test
```

自测使用临时目录，不会碰真实 skill/registry/ledger；`npm test` 会依次跑 `selftest.mjs` 和干净环境的 `assets-test.mjs`。CI 见 `.github/workflows/test.yml`。

## 仓库结构

```text
.
├── index.js                  # Cordis host 插件：提示段 + skill_evolve 工具
├── assets/                   # 随包协议/模板/元 skill（缺省回落与首次补齐）
├── cordis.patch.yml          # bundle 注入入口（无本机路径）
├── package.json
├── locale/                   # 插件列表的中英文名称/描述
├── docs/
│   ├── DETAIL.md             # 使用与边界
│   └── COMPATIBILITY.md      # 兼容性矩阵与验证步骤
├── scripts/selftest.mjs      # 无依赖自测
├── scripts/assets-test.mjs   # 干净环境自带资产验收
├── .github/workflows/test.yml
├── README.md / README_EN.md
├── CHANGELOG.md
├── LICENSE
└── icon.svg
```

## 边界与限制

- `skill_evolve` 只读写配置路径下的文件；不碰插件包 `node_modules`、SOUL、人设、定时任务或其他 profile。
- `dsh-go:managed` 与插件自带 skill 只写 overlay。
- 语义判断与改写仍按 `skill-self-evolve` 执行；插件不会自动判断新内容或自动改 skill。
- 修改本插件源码不会热更新到已加载进程，需要重载/重启引擎。
- 各版本验证情况见 `docs/COMPATIBILITY.md`；未列出的版本不要默认可用。

## License

[MIT](LICENSE)
