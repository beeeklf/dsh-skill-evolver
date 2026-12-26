# 兼容性

## 已实测

| 插件版本 | 宿主 / 平台 | 结论 |
|---|---|---|
| 0.2.1 | DSH 0.3.0-rc.2，Android proot | 本机安装；`skill_evolve status/check` 通过；`npm test` 通过 |
| 0.2.3 | DSH 0.3.0-rc.2，Android proot | 换名后重启加载；真实 skill 回滚演练（channels-download：备份 → 注入测试标记 → rollback → sha256 与原文一致、标记消失）；`npm pack` 解包到干净临时目录安装，import 与 selftest 通过；全新临时 `DSH_HOME` 里 `dsh plugin --profile fresh add <tgz>` 初始化 profile 成功，`--dump-config` 含 `skill-evolve / dsh-skill-evolver`，profile 内 import 0.2.3 与 selftest 通过（未启动该 profile 的完整 App/Web 进程）；`npm test SELFTEST_OK` |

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

`package.json` 的 `engines.dsh` 当前为 `>=0.3.0-rc.2`。更早的 DSH 版本**未实测**，不要只凭类型定义把下限调低。

## 降低下限或扩版本矩阵的验证步骤

1. 在目标版本 DSH 的干净 profile 安装本插件。
2. 确认启动不报错，`SKILL_SELF_EVOLVE` 段实际进入系统提示。
3. 调用 `skill_evolve { "action": "status" }` 与 `check`，结果正常。
4. 在 PC 上分别用 Desktop App 和 CLI profile 各跑一次 `status/check`、`backup` 与 `scaffold dryRun`。
5. 只在以上通过后修改 `engines.dsh` 下限，并在本表登记版本、平台与日期。

## 发布约定

- npm 主渠道、GitHub Releases 兜底；不按 DSH 大版本维护多个分支，优先单包 + 下限 + 兼容矩阵。
- 预发布使用 dist-tag（如 `next` / `beta`）；`latest` 只放已验证版本。
- 发布前确认 `npm test` 通过，并在干净 profile 与 PC 端各做一次安装验收。
