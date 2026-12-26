# 技能自进化

这个插件只做两件事：

1. 在系统提示里加入常驻规则段 `SKILL_SELF_EVOLVE`，每次装配提示词时读取
   `<workspaceRoot>/notes/skill-evolution/PROMPT.md`，缺失或为空时回落到包内 `assets/PROMPT.md`，仍缺失才用内置兜底文案。
2. 注册宿主工具 `skill_evolve`，把备份、校验和新学习型 skill 脚手架做成确定性操作。

## 用法

- `skill_evolve { "action": "status" }`：查看 skill 数量、受托管数量、规则/台账文件状态。
- `skill_evolve { "action": "check" }`：校验 frontmatter、可编辑 skill 的 `## 自进化` 节、
  registry 覆盖、ledger 与元技能文件；返回逐项结果。
- `skill_evolve { "action": "backup", "skill": "pet-theme" }`：备份指定 skill，每个 skill 只保留最新 2 份。
- `skill_evolve { "action": "rollback", "skill": "pet-theme" }`：从最新备份恢复；可用 `backup` 指定备份文件名。
  恢复前会先备份当前状态；带 `dsh-go:managed` 的 skill 只读，拒绝恢复。
- `skill_evolve { "action": "scaffold", "name": "my-skill", "title": "标题", "description": "一句话用途", "dryRun": true }`：
  按模板（工作区 `TEMPLATE-SKILL.md` 优先，缺失回落包内 `assets/TEMPLATE-SKILL.md`）生成学习型 skill 与台账；`dryRun: true` 只校验不写盘。
- `skill_evolve { "action": "split", "skill": "parent-skill", "children": [{ "name": "child-a", "title": "标题", "description": "一句话用途" }], "dryRun": true }`：
  把父 skill 拆成多个子 skill：先备份父 skill，逐个按模板生成子 skill 与学习台账，并给父 skill 写入 `## 子 skill（路由）` 节；子 skill 写入失败时回滚本次已写文件并恢复父 skill；托管 skill 只读，拒绝拆分。

## 父 skill 拆分为多个子 skill

用 `skill_evolve { "action": "split", "skill": "<父 skill>", "children": [...] }` 一次完成：备份父 skill → 生成子 skill 与学习台账 → 父 skill 写入路由节。工具只做机械部分；子 skill 正文的分支内容仍由模型补齐，`registry.md` 里每个子 skill 单独登记并注明父级，最后跑 `check` 并记 ledger。完整步骤见 `skill-self-evolve` 的模式 D。

## 配置

`apply(ctx, config)` 的三个路径配置（`workspaceRoot`、`skillsRoot`、`promptFile`）都有默认值，
见 README 的配置表；可按需在插件条目的 `config` 中覆盖。`cordis.patch.yml` 不带本机路径。配置文件缺失或异常时
`skill_evolve status/check` 会报告，而不是静默通过。

首次加载时插件会自动补齐缺失的 `notes/skill-evolution/registry.md`、`notes/skill-evolution/ledger.md` 和 `<skillsRoot>/skill-self-evolve/SKILL.md`（从包内 `assets/` 复制；已有文件不覆盖）。写入失败会记入 status/check 的 errors/warnings。

## 边界

- 工具只读写配置文件指定的 `workspaceRoot` / `skillsRoot` 下的对应文件；不修改插件包内的
  `node_modules` 资源，不碰 SOUL、人设、定时任务或其他 profile。
- 带有 `dsh-go:managed` 标记的 skill 由 dsh-go 更新，插件不强制要求它们带 `## 自进化`，
  这类 skill 的进化规则应写到 `notes/skill-evolution/overlays/<skill>.md`。
- `rollback` 只接受 `backups/<skill>/` 下的 `.md` 文件名，拒绝路径分隔符与 `..`；恢复前先备份当前
  `SKILL.md`，因此回滚本身也可再找回；托管 skill 不允许通过 `rollback` 改写。
- 触发规则的语义判断仍由模型完成：插件只负责把常驻规则真正放进引擎提示词，
  不自动判断新内容、不自动改写 skill。
- 修改本插件代码（`index.js` 等）不会自动生效，需重新安装并验证。
