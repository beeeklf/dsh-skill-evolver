---
name: skill-self-evolve
description: 技能自进化协议：遇到可能改变某个 skill 做法的新内容时，走五道闸判断是否落规则；支持进化已有 skill、生成新的学习型 skill、以及改进本协议自身。任何领域通用，不只视频。
---

# 技能自进化（skill-self-evolve）

## 用途

让任何学习型 skill 像视频学习 skill 一样，在接触新内容后持续进化：
- 已有 skill 有新方法/新门禁/踩坑 → 走 **模式 A** 加规则或修流程。
- 遇到一个领域但没有对应 skill → 走 **模式 B** 生成学习型 skill。
- 本协议自己收到规则改进 → 走 **模式 C** 改进自身。
- 一个父 skill 已经包含多个明显独立的分支 → 走 **模式 D** 拆成多个子 skill。

插件 `dsh-skill-evolver` 已把触发规则注进系统提示，并提供工具 `skill_evolve`（`status / check / backup / rollback / scaffold`）。
路径约定：工作区 `${DSH_WORKSPACE:-~/workspace}`；自有 skill 根 `${DSH_HOME:-~/.dsh}/skills/`；本协议笔记 `<工作区>/notes/skill-evolution/`。

## 0 何时使用 / 不用

**用**：新内容（链接、文章、视频、文档、工具输出）、平台/工具更新、踩坑、用户反馈、复盘发现，或一个长期无对应 skill 的领域。
**新需求硬触发**：同一类可复用操作/需求在会话里反复出现（哪怕只是大任务的一环，如发 GitHub、写发布、做报表），或用户明确提出要长期用，而 registry 里没有对应 skill → 必须走 **模式 B** 先建领域 skill；不要把具体领域规则塞进本协议。
**不用**：一次性闲聊、传闻、没有可验证影响的内容、已有 skill 已经覆盖且没有新信息的内容。
**加载 ≠ 必须改文件**。判断后没有落点，就只在必要时给用户一句说明或跳过。

## 1 五道闸（每次改动前按顺序过）

1. **归属**：查 `notes/skill-evolution/registry.md`，确定归属哪一个 skill（只认一个主 skill；涉及多个时按主次记录）。不存在的领域走模式 B，不往不相关的 skill 里硬塞。
2. **取证**：来源 / 日期 / 证据片段或时间码。区分「作者主张 / 已验证 / 推断（标我猜） / 待验证」；来源冲突就并列，不强行统一；没自己跑通的标「待验证」。
3. **提炼**：最多 1–3 条规则，格式 `条件 → 动作 → 阈值或检查`；能验证的才算规则，不抄大段原文，不写泛泛正确的废话。
4. **落点**：核心流程改目标 skill 的 `SKILL.md`；模板/清单改 `notes/`；机器判定改 `tools/`；学习进度改课表；插件自带或 `dsh-go:managed` 的 skill **只写** `notes/skill-evolution/overlays/<skill>.md`。SOUL、人设、安全边界、插件源码不自动改，只提建议。
5. **验证 + 记账**：改前备份，改后跑文本检索 / 脚本 PASS+FAIL 样例 / 预览；结果写成台账一行（`notes/skill-evolution/ledger.md`）+ `.memory/log.md` 一行；汇报 3–4 行：改了什么、证据是什么、怎么验证、怎么回滚。

## 2 模式 A：进化已有 skill

1. 读目标 `SKILL.md` 与 `ledger.md`，先用 `skill_evolve {action:"status"}` 或 `check` 了解现状；同一规则已存在则不重复追加。
2. `skill_evolve {action:"backup", skill:"<skill 目录名或 name>"}` 备份（保留最新 2 份）。
3. `apply_patch` 最小修改：每条规则写清条件、动作、阈值/检查；标来源与「待验证」。
4. 验证：能文本 grep 的 grep 到；有脚本/工具的跑 PASS 与 FAIL 样例；改了流程的检查目录与链接有效。
5. 追加 ledger 行 + `.memory/log.md`。回滚方式写备份路径或 `git`/实际路径；不要写不存在的回滚通道。

## 3 模式 B：生成新的学习型 skill

1. 确认 registry 里没有对应 skill，且不是一次性任务。
2. 用 `skill_evolve {action:"scaffold", name:"kebab-case", title:"标题", description:"一句话用途", dryRun:true}` 干跑校验路径。
3. 去掉 `dryRun` 生成 `<DSH_HOME>/skills/<name>/SKILL.md` 和 `<工作区>/notes/skill-learning/<name>.md`（不覆盖已有 skill）。
4. 填写正文：学习闭环、规则卡、落地地图、验收与反模式；在 `registry.md` 追加一行。
5. 跑 `skill_evolve {action:"check"}`；新 skill 在下个会话进入技能目录。

## 4 模式 C：自进化（本 skill 自己）

目标 `skill-self-evolve` 本身；流程与模式 A 相同，但多几条边界：

- **可自动改**：`PROMPT.md`、本 SKILL.md 的例子/措辞/非边界规则/模板字段（每次 ≤3 条、最小 diff），改后 `skill_evolve {action:"check"}` + 自检。
- **必须用户明确同意（L4）**：删/弱安全边界、删闸门、改触发范围、改递归或确认规则、改插件源码、改 SOUL/人设。
- **递归保护**：一次触发只走一轮；在推进其他 skill 时不要把「刚改了别的 skill」当作触发本协议自改的理由，除非确实有关于本协议自身的新证据。
- **验证**：至少确认 `PROMPT.md` 仍能让新会话加载本 skill、`check` 通过、registry/ledger 链接存在；失败就回滚备份。
- 自改后如实说「改了协议哪一条、依据什么、下次装填生效」；不要声称插件已自动应用新逻辑。

## 5 模式 D：拆分父 skill → 多个子 skill

当父 skill 里已经出现明显独立的分支（领域、题型、平台、流程阶段），混在一起会干扰触发或维护时，可把父 skill 拆成多个子 skill：

1. 先列出「共享规则 / 分支独有的规则 / 各自的触发条件」；共享规则和安全边界留在父 skill，不复制到子 skill 里；分支内容才搬进子 skill。
2. 备份父 skill（`skill_evolve {action:"backup", skill:"<父 skill>"}`）。
3. 用 `skill_evolve {action:"split", skill:"<父 skill>", children:[{name,title,description}, ...], dryRun:true}` 干跑；确认后去掉 `dryRun`：它会备份父 skill、按模板逐个生成子 skill 与学习台账，并在父 skill 写入 `## 子 skill（路由）`。之后把子 skill 的「何时使用」写清调用条件，正文只写该分支的流程、规则卡、验收与反模式。
4. 父 skill 保留触发条件、共享规则、边界、子 skill 路由与默认兜底（匹配不到子 skill 时仍按父 skill 原流程做）；不要删掉父 skill，除非用户明确同意。
5. `registry.md` 里父 skill 与每个子 skill 各占一行，子 skill 的用途注明「父：<父 skill>」。
6. 跑 `skill_evolve {action:"check"}`，验证子 skill 能被索引、父 skill 仍有 `## 自进化`，记录 ledger 与 log。

一个父 skill 可以按需要拆成任意多个子 skill（一个分支一个子 skill）；子 skill 也可以继续再拆，但不要为了层级而拆。拆分后的入口仍走父 skill，原来调用父 skill 的方式保持可用。

## 6 边界与反模式

- 自有且未托管的 skill 可直接改（先备份）；`dsh-go:managed` 与插件 node_modules 里的 skill 只读，写 overlay。
- 领域教训只写领域 skill；还没有就先按模式 B 建，不写进 `skill-self-evolve`。
- 不写密码/密钥/敏感个人信息；不把长原文整段搬进 skill；同规则不重复追加；过期规则标日期或移除。
- 不因为「看了很多」就写很多；一次最多 1–3 条真正可验证规则。
- 回滚：只写实际存在的备份/版本控制路径。`skill_evolve backup` 的保留上限是最新 2 份。
- 文件默认 CRLF？不，按目标文件现有格式编辑；改完检查编码和空行。

## 自进化

本 skill 自己也在进化：按模式 C 走五道闸；台账记 `<工作区>/notes/skill-evolution/ledger.md`。
