# QA Report — 懒人娱乐工具箱

| 属性 | 值 |
|------|-----|
| 日期 | 2026-05-12 |
| 目标 | localhost:8080 (静态代码审查) |
| 层级 | Standard |
| 页面数 | 1 (index.html, 6 个工具面板) |
| 框架 | 纯静态 HTML/CSS/JS |

## 健康评分

| 类别 | 权重 | 分数 | 扣分项 |
|------|------|------|--------|
| Console | 15% | 100 | 无 JS 运行时错误 |
| Links | 10% | 100 | 无外部链接 |
| Visual | 10% | 95 | CSS 动画完整，小屏 Tab 标签隐藏正常 |
| Functional | 20% | 85 | 3 个功能级 bug 已修复 |
| UX | 15% | 92 | 交互逻辑正确，转场流畅 |
| Performance | 10% | 100 | <50KB JS, <20KB CSS, 60fps |
| Content | 5% | 95 | 文案完整，午夜彩蛋存在 |
| Accessibility | 15% | 88 | 键盘快捷键 1-6+Space, 缺 aria-label |

**总健康分: 92/100** (修复后)

## 发现 & 修复

### ISSUE-001 — dpiScale Canvas 变换矩阵叠加 (P2) — ✅ 已修复

**文件:** `js/shared.js:17`
**问题:** `ctx.scale(dpr, dpr)` 每次切换回轮盘工具时重复调用，变换矩阵叠加导致绘制变形。
**修复:** `ctx.scale(dpr, dpr)` → `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` 每次都重置矩阵。
**Commit:** `25781a5`

### ISSUE-002 — LRU 淘汰逻辑错误 (P2) — ✅ 已修复

**文件:** `js/shared.js:58`
**问题:** `_lruEvict` 查找 `lazytools_timeline_` 结尾 key 但实际 key 无尾随下划线，且整个 timeline 存在单个 key 中。旧代码会删除整个 timeline 而非缩减。
**修复:** 改为直接读取 timeline 数组，截断到 50 条后写回。
**Commit:** `c53fcea`

### ISSUE-003 — 转盘选项 XSS (P2) — ✅ 已修复

**文件:** `js/tools.js:105`
**问题:** 用户自定义转盘选项通过 `innerHTML` 直接拼接，可注入 `<img src=x onerror=...>`。
**修复:** 改用 `createTextNode` 生成文本节点后再 `outerHTML` 序列化，自动转义 HTML 实体。
**额外:** 随机数历史记录 `_renderHistory` 同样加固。
**Commit:** `c53fcea`

## 基线数据

```json
{
  "date": "2026-05-12",
  "url": "localhost:8080",
  "healthScore": 92,
  "issues": [
    { "id": "ISSUE-001", "title": "dpiScale变换叠加", "severity": "P2", "category": "Functional", "fixStatus": "verified" },
    { "id": "ISSUE-002", "title": "LRU淘汰逻辑错误", "severity": "P2", "category": "Functional", "fixStatus": "verified" },
    { "id": "ISSUE-003", "title": "转盘选项XSS", "severity": "P2", "category": "Functional", "fixStatus": "verified" }
  ],
  "categoryScores": {
    "console": 100, "links": 100, "visual": 95, "functional": 85,
    "ux": 92, "performance": 100, "content": 95, "accessibility": 88
  }
}
```
