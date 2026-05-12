# Skill 命令速查

## gstack — 浏览器验证 & 发布

### 规划 & 评审
| 命令 | 说明 |
|------|------|
| `/office-hours` | YC 办公时间 — 挑战你的产品想法 |
| `/plan-ceo-review` | CEO 视角 — 产品策略与范围评审 |
| `/plan-eng-review` | 工程经理视角 — 架构与技术计划评审 |
| `/plan-design-review` | 设计师视角 — 设计系统审计 |
| `/plan-devex-review` | 开发者体验评审 |
| `/autoplan` | 自动运行全部四项评审 |

### 设计
| 命令 | 说明 |
|------|------|
| `/design-consultation` | 设计咨询 — 生成设计系统方案 |
| `/design-shotgun` | 设计霰弹 — 同时生成多个设计变体供比较 |
| `/design-review` | 设计审查 — 视觉一致性、间距、交互问题 |
| `/design-html` | 设计落地 — 生成生产级 HTML/CSS |

### QA 测试
| 命令 | 说明 |
|------|------|
| `/qa` | 系统测试 + 自动修复发现的 bug |
| `/qa-only` | 仅生成测试报告，不做修复 |
| `/browse` | 无头浏览器 — 导航、截图、验证页面状态 |

### 代码审查 & 安全
| 命令 | 说明 |
|------|------|
| `/review` | PR 提交前审查 |
| `/cso` | 首席安全官 — OWASP + STRIDE 安全审计 |
| `/codex` | OpenAI Codex 第二意见审查 |
| `/investigate` | 系统调试 — 四阶段根因分析 |
| `/health` | 代码质量仪表盘 — 综合评分 |

### 发布流程
| 命令 | 说明 |
|------|------|
| `/ship` | 一键创建 PR（测试→版本→提交→推送→PR） |
| `/land-and-deploy` | 合并 PR → 等待 CI → 部署 → 验证 |
| `/landing-report` | 查看当前发布队列状态 |
| `/canary` | 部署后金丝雀监控 |
| `/document-release` | 发布后自动更新文档 |

### 安全管控
| 命令 | 说明 |
|------|------|
| `/careful` | 危险命令警告（rm -rf、DROP TABLE 等） |
| `/freeze` | 限制编辑范围到指定目录 |
| `/guard` | 完整安全模式（careful + freeze） |
| `/unfreeze` | 解除 freeze 限制 |

### 会话语境
| 命令 | 说明 |
|------|------|
| `/context-save` | 保存当前工作上下文 |
| `/context-restore` | 恢复之前保存的上下文 |

### 浏览器
| 命令 | 说明 |
|------|------|
| `/open-gstack-browser` | 启动 AI 控制的 Chromium 浏览器 |
| `/setup-browser-cookies` | 从真实浏览器导入 Cookie |

### 抓取 & 自动化
| 命令 | 说明 |
|------|------|
| `/scrape` | 从网页提取数据 |
| `/skillify` | 将成功的抓取流程固化到本地脚本 |

### 性能
| 命令 | 说明 |
|------|------|
| `/benchmark` | 页面性能基准测试 |
| `/benchmark-models` | 跨模型对比测试 |

### 管理 & 协作
| 命令 | 说明 |
|------|------|
| `/retro` | 每周工程回顾 |
| `/learn` | 管理项目经验教训 |
| `/pair-agent` | 配对远程 AI 代理共用浏览器 |
| `/plan-tune` | 调整 gstack 提问敏感度 |
| `/setup-deploy` | 配置部署设置 |
| `/setup-gbrain` | 安装配置 gbrain |
| `/sync-gbrain` | 同步 gbrain 索引 |
| `/gstack-upgrade` | 升级 gstack 到最新版 |

---

## Superpowers — 思考 & 计划

### 开发流程
| 命令 | 说明 |
|------|------|
| `/superpowers:brainstorming` | 写代码前理清需求和设计 |
| `/superpowers:writing-plans` | 生成可执行任务清单 |
| `/superpowers:executing-plans` | 按任务清单逐步实现 |
| `/superpowers:test-driven-development` | 强制执行 RED-GREEN-REFACTOR 循环 |
| `/superpowers:systematic-debugging` | 四阶段根因调查 |
| `/superpowers:requesting-code-review` | 请求代码审查 |
| `/superpowers:receiving-code-review` | 接收处理审查反馈 |
| `/superpowers:subagent-driven-development` | 子代理驱动开发 |
| `/superpowers:dispatching-parallel-agents` | 并行派发子代理 |
| `/superpowers:verification-before-completion` | 完成前验证 |
| `/superpowers:finishing-a-development-branch` | 分支收尾、合并、清理 |
| `/superpowers:using-git-worktrees` | Git Worktree 隔离工作 |
| `/superpowers:writing-skills` | 编写新的 skill |
| `/superpowers:using-superpowers` | Superpowers 使用指南 |

---

## 典型工作流

```
需求讨论 → 计划 → 实现 → 审查 → 测试 → 发布 → 监控
   │        │      │      │      │      │      │
   ▼        ▼      ▼      ▼      ▼      ▼      ▼
brain-  writing-  exe-  request  qa    ship  canary
storm   plans   cuting  -code-        land-
        + eng-  -plans  review        and-
        review                     deploy
```
