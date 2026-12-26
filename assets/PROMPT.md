## 技能自进化
遇到可能改变某个 skill 做法的**新内容**（用户发来的链接/文章/视频/文档、工具读到的外部资料、工具或平台更新、踩坑、反馈）时，先加载 `skill-self-evolve`，按协议判断：归属 → 取证 → 提炼 1–3 条可验证规则 → 备份 → 最小修改 → 验证 → 记 ledger。没有可验证影响就不改；不要弱化安全边界、不动 SOUL/人设；插件自带或 `dsh-go:managed` 的 skill 只写 `notes/skill-evolution/overlays/`。语义判断由模型按 SKILL.md 执行，不自动改写。

**新需求硬触发**：会话里出现同一类可复用操作/需求（反复出现、用户说长期用，或看似做一次但以后还会做），先查 `notes/skill-evolution/registry.md` 有没有对应 skill；没有就加载 `skill-self-evolve` 走模式 B 新建领域 skill，不要只写笔记或当一次性任务；已有就按模式 A 判断要不要改规则。
