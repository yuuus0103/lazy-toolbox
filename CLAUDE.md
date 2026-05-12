# CLAUDE.md — 懒人娱乐工具箱

## 项目简介

懒人娱乐工具箱 — 纯静态 PWA 小工具集合。转盘、运势、答案书、硬币、骰子、随机数六个工具，离线可用，支持安装到手机桌面。

## 技术栈

- 纯静态 HTML + CSS + JS，零依赖，零构建
- Canvas 2D（转盘绘制）、CSS 3D Transform（骰子立方体、运势翻牌）
- Web Audio API（合成音效）、Vibration API（震动反馈）
- Service Worker（离线缓存）、Notification API（每日推送）
- localStorage（数据持久化）

## 文件结构

```
index.html          — 入口，所有 inline onclick 事件
css/style.css       — 全局样式 + 4 套皮肤 + 全部 CSS 动画
js/shared.js        — LazyTools 命名空间（音效/存储/粒子/皮肤/分享/时间线）
js/tools.js         — Tools 命名空间（6 个工具模块）
js/app.js           — App 调度中心（工具切换/PWA/键盘快捷键/弹窗）
sw.js               — Service Worker
manifest.json       — PWA 配置
```

## 命名空间

- `window.LazyTools` — 共享模块：`sounds`, `storage`, `particles`, `theme`, `shareCard`, `timeline`, `canvasUtil`, `easterEgg`
- `window.Tools` — 工具模块：`wheel`, `fortune`, `answerBook`, `coin`, `dice`, `randomNum`
- `window.App` — 调度方法：`switchTool()`, `showModal()`, `showTimeline()`, `showSharePreview()`, `triggerAction()`

## 重要约定

- **所有按钮 onclick 内联在 HTML**，不通过 JS 绑定事件（这是多次调试后的可靠性决策）
- **Canvas 指针画在 `_draw()` 里**，不依赖 CSS 定位
- **音效模块用独立闭包函数 `_audioCtx` / `_makeSynth`**，不依赖 `this`（曾因 `this._getCtx()` 作用域错误导致全线瘫痪）
- **`css/style.css` 使用 `var(--xxx)` 变量实现 4 套皮肤**，修改皮肤只需改 CSS 变量
- **`spin()` 内有 try/catch** 保护 rAF 动画回调解锁 `_spinning` 状态

## 已知坑

- `_getCtx()` 不能挂在对象方法上用 `this` 调用（闭包内 `this` 指向调用者而非定义者）
- `requestAnimationFrame` 回调中抛异常会被浏览器静默吞掉，必须 try/catch
- Canvas `dpiScale` 用 `setTransform` 而非 `scale`，否则变换矩阵叠加
- `border-radius: 50%` 要求 Canvas 是正方形，否则变椭圆
- 文件协议 `file://` 打开时浏览器可能缓存旧 JS，改文件名才能强制刷新

## 已安装 Skill

| Skill | 用途 | 命令示例 |
|-------|------|---------|
| **Impeccable** | UI 设计审计/优化/反 AI 塑料感 | `/impeccable:audit` `/impeccable:polish` `/impeccable:critique` |
| **gstack** | QA 测试/发布/监控 | `/qa` `/ship` `/browse` |
| **Superpowers** | 思考/计划/TDD/审查 | `/superpowers:brainstorming` `/superpowers:writing-plans` |

## 运行方式

```bash
cd F:/Cursor/program/01 && python -m http.server 8080
# 浏览器打开 http://localhost:8080
```
