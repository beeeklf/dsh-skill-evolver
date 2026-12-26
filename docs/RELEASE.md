# 发布文案（dsh-skill-evolver）

> 用前核对版本与兼容性口径；没验证过的别写成已支持。

## 1. 标题

- 仓库/包名：`dsh-skill-evolver`
- 首屏主标题：**让技能自己进化。**
- GitHub About / npm 一句话预览：
  `给 DeepSeek Harness 的技能自进化插件：备份、校验、回滚、台账一条龙。`

### 视频标题矩阵（三角度）

| 角度 | 标题 | 封面字（≤15 字） |
|---|---|---|
| 悬念揭秘 | 技能会自己进化？给 DSH 装了 dsh-skill-evolver | 让技能自己进化 |
| 总结干货 | DSH 技能自进化插件：备份、校验、回滚一条龙 | 技能自进化插件 |
| 具体承诺 | 让技能越用越强：dsh-skill-evolver 0.2.3 | 越用越强的技能 |

主打关键词：`DeepSeek Harness`、`DSH`、`AI 技能`、`自进化`、`开源插件`。

## 2. 介绍

### 中文（README 开头）

> **让技能自己进化。**
>
> 给 DeepSeek Harness 用的技能自进化插件：常驻触发规则 + `skill_evolve` 工具（status / check / backup / rollback / scaffold）。每次改 skill 先备份、改完校验、可回滚、记台账；托管 skill 只读，不替你乱改。
>
> 它只管机械流程，要不要改、改成什么规则仍由模型按 `skill-self-evolve` 协议判断。

### 英文（npm / GitHub description）

`dsh-skill-evolver — let your skills evolve themselves: deterministic backup/check/rollback/scaffold tools for DeepSeek Harness.`

### 30 秒口播钩子（视频开场用）

> 你的 skill 学完新东西，是不是还得手动改？
> 我给它装了个进化器：新知识进来先过闸，改之前自动备份，改完校验，还能一键回滚。
> 它不管语义判断，只把“可回滚、可追溯”这套机械流程焊死——要不要改，还是模型按协议说了算。

## 3. 发布简介骨架

- 一句话：给 DSH 技能加一套可回滚、可校验的自进化流程。
- 看点：常驻触发规则 / `skill_evolve` 五动作 / 备份与回滚 / 托管只读 / 台账可追溯。
- 适合谁：用 DSH 管了大量 skill、想让学习结果稳定沉淀的人。
- 诚实口径：0.2.3 早期预览；本机 DSH `0.3.0-rc.2` 实测；Windows/macOS 未实机验证；npm 尚未发布。
- 标签：`#DeepSeekHarness` `#DSH` `#AI技能` `#自进化` `#开源`

## 4. 发布前别忘

- [ ] 先过「真实回滚演练 + 干净环境安装」再对外说稳定
- [ ] 去掉 `package.json` 的 `private: true`
- [ ] 仓库地址、README 链接、版本号与 CHANGELOG 对得上
- [ ] 明确写「0.2.3 早期预览 / 本机实测 DSH 0.3.0-rc.2」
