# 兼容性

## 已实测

| 插件版本 | 宿主 / 平台 | 结论 |
|---|---|---|
| 0.2.1 | DSH 0.3.0-rc.2，Android proot | 安装；`skill_evolve status/check` 通过；`npm test` 通过 |
| 0.2.3 | DSH 0.3.0-rc.2，Android proot | 换名后重启加载；真实 skill 回滚演练（备份 → 注入测试标记 → rollback → sha256 与原文一致、标记消失）；`npm pack` 解包到干净临时目录安装，import 与 selftest 通过；全新临时 `DSH_HOME` 里 `dsh plugin --profile fresh add <tgz>` 初始化 profile 成功，`--dump-config` 含 `skill-evolve / dsh-skill-evolver`，profile 内 import 0.2.3 与 selftest 通过（未启动该 profile 的完整 App/Web 进程）；`npm test SELFTEST_OK` |
| 0.3.0 | DSH 0.2.1-alpha.4，干净的临时 DSH_HOME（Linux/Android proot） | `dsh plugin --profile fresh add <tgz>` 安装成功；`--dump-config` 含 `skill-evolve / dsh-skill-evolver`；把同包装进旧 `web` profile 后能启动并输出 Web URL（未做对话内工具调用实测） |
| 0.3.1 | 干净临时目录 + Node 单元验证 | `npm test`：`SELFTEST_OK`、`ASSETS_TEST_OK`（无 workspace 首次加载自动补齐 registry/ledger/元 skill；PROMPT/TEMPLATE 回落包内资产；scaffold 用包内模板）；真实 DSH 进程重载后待验 |
| 0.3.0 | DSH 0.3.0-rc.2，Android proot | 重启后 `skill_evolve split` 动作已加载，dryRun 通过且不落盘；真实父 skill 拆分演练（拆出 2 个子 skill）；`skill_evolve check` 全部 ok；`npm test SELFTEST_OK` |
| 0.3.3 | 干净临时目录 + Node 单元验证 | `npm test`：`SELFTEST_OK`、`ASSETS_TEST_OK`；包内 `PROMPT.md` 与 asset fallback 均含「新需求硬触发」；真实 DSH 进程重载后待验 |

## PC 端（Desktop / CLI / Web）

本插件是纯 host 插件，没有 web client 入口，也没有 dsh-go 原生 API 依赖。DSH Desktop App 与 CLI/Web 共用同一份 host 端逻辑：

- 路径只用 `node:path` 的 `join` / `dirname` 与 `node:os` 的 `homedir()`，不使用 `/` 拼接或 POSIX 专属命令。
- 默认路径：`DSH_WORKSPACE` 或 `DSH_HOME` 兄弟目录 `workspace`（存在时）或 `process.cwd()`；`DSH_HOME` 缺省 `~/.dsh`。
- Windows / macOS / Linux 上的 DSH Desktop 与 CLI **尚未实机验证**。如果发现平台问题，请附系统、DSH 版本与错误日志。

## 依赖的宿主 API

- `ctx.effect(dispose)`：插件清理挂载。
- `ctx.systemPrompt.section({ name, order, interpolate, text, retirement })`：注册常驻提示段。
- `ctx.tools.register(definition)`：注册 `skill_evolve`。
- 工具输出定义使用 `schema` + `render`（返回文本内容块）。

`package.json` 的 `engines.dsh` 当前为 `>=0.2.1-alpha.4`。这个下限不是凭类型定义猜的：旧 DSH 包 `dsh-app-boot` / `dsh-system-prompt` / `dsh-tools` 的 0.1.7-rc.2、0.2.0-rc.2、0.2.1-alpha.4 都提供本插件用到的 `dsh.bundle.patch`、`systemPrompt.section()` 与 `tools.register()`；0.2.1-alpha.4 自起才检查 `engines.dsh`，更早版本只看 peerDependencies（本插件没有 peerDependencies）。0.2.1-alpha.4 已做安装、配置合成与启动验证，工具调用仍待补测；Windows / macOS 仍未实机验证。

## 降低下限或扩版本矩阵的验证步骤

1. 在目标版本 DSH 的干净 profile 安装本插件。
2. 确认启动不报错，`SKILL_SELF_EVOLVE` 段实际进入系统提示。
3. 调用 `skill_evolve { "action": "status" }` 与 `check`，结果正常。
4. 在 PC 上分别用 Desktop App 和 CLI profile 各跑一次 `status/check`、`backup` 与 `scaffold dryRun`。
5. 只在以上通过后修改 `engines.dsh` 下限，并在本表登记版本、平台与日期。

## 一键跑兼容矩阵（`scripts/compat-test.mjs`）

```sh
node scripts/compat-test.mjs                       # 默认跑 5 个代表版本
node scripts/compat-test.mjs --versions 0.2.1-alpha.4,0.3.0-rc.4
node scripts/compat-test.mjs --tmp /path/to/temp --keep
```

每个版本会：下载 DSH 到临时目录 → `npm pack` 本插件 → 在干净的临时 `DSH_HOME` 里把插件装进 `fresh` 与 `web` profile → 检查 `--dump-config` 含 `skill-evolve` → 启动旧版 web 直到打印 URL → 运行已安装包的 `scripts/selftest.mjs`。脚本需要联网下载 DSH（首次较慢）与本地 `npm` / `pnpm`；全部通过退出码 0，否则列出失败版本与日志尾部。默认版本：`0.2.1-alpha.4`、`0.2.3-alpha.4`、`0.3.0-rc.2`、`0.3.0-rc.4`、`0.4.0-alpha.1`。
