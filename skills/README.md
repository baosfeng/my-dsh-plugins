# skills/

所有 Skill 放在这里，**一个 Skill 一个文件夹**，文件夹名用 kebab-case。

## 编写规范

```text
skills/<skill-name>/
├── SKILL.md          # 必需：触发描述与决策流程
├── scripts/          # 可选：Skill 自有脚本
└── references/       # 可选：按需加载的详细事实
```

`SKILL.md` frontmatter：

```markdown
---
name: skill-name
description: 一句话说明做什么、何时触发，以及重要的只读/写入边界。
---
```

- `name` 与文件夹名一致；`description` 同时说明操作与触发场景。
- 主文件只保留决策流程，详细材料放 `references/`；单文件正文 ≤200 行。
- 一个 Skill 聚焦一项用户目标；同一目标有只读/写入模式时先显式分流。
- 写操作必须先展示计划并取得确认。
- 文档写法遵守 [docs/开发指南/文档规范.md](../docs/开发指南/文档规范.md)（精简、不保留历史）。

## 收录清单（仅 3 个）

| Skill | 说明 |
| --- | --- |
| [development-lifecycle](development-lifecycle/) | 本仓库需求 → 开发 → 验证 → 发版 → 收尾的主线流程编排 |
| [dsh-plugin-development](dsh-plugin-development/) | 五种插件形态、目录结构、开发/调试；命名规范与查重（references + scripts）；运行时排障（references/runtime-debug.md） |
| [plugin-upgrade](plugin-upgrade/) | 只读检查更新 / 升级已安装插件 / 宿主兼容迁移 / 两版本间审计 |

> 发版、测试分层、人工自测、e2e 盲测、GitHub 分诊、资源预算等流程文档已收拢到 [docs/开发指南](../docs/开发指南/)（由 [docs/索引.md](../docs/索引.md) 导航）；新增流程优先落 docs，只有需要 agent 按步骤执行的独立能力才新建 skill。
