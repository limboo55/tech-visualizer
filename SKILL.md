---
name: tech-visualizer
description: 生成暖米色技术风、状态机驱动的交互式 HTML/SVG 原理动画并写入 demos/ 目录。当用户要求可视化技术概念、算法、网络协议、分布式系统流程或新建演示页面时触发。
---

# Tech Visualizer Skill

把技术原理拆成 4–8 个离散状态，用共享播放器 + 持久化 SVG 节点做丝滑的状态切换。

## 目录约定

```text
├── index.html                 # 首页：读取 manifest.json 渲染卡片
├── manifest.json              # 自动生成，禁止手改
├── shared/
│   ├── theme.css              # 配色变量、播放器、卡片、SVG 图元
│   └── player.js              # 共享播放引擎（非 ES Module）
├── demos/
│   └── <slug>.html            # 一个演示一个文件：META + SVG + DEMO_CONFIG
├── references/
│   └── base-template.html     # 新建演示时复制它
└── scripts/
    └── build.mjs              # 校验 + 生成 manifest + 打包 dist
```

## Workflow

1. 读取 `references/base-template.html` 与 `shared/theme.css` 中的配色变量；**不要**重写播放器控件和全局布局。
2. 将原理解构为 4–8 个离散状态，填入 `window.DEMO_CONFIG = { steps, renderStep }`。
3. 将文件写入 `demos/<slug>.html`。文件第一行必须是合法的 `<!-- META { ... } -->` JSON，必填 `slug`、`title`、`category`、`summary`，强烈建议填 `date`（`YYYY-MM-DD`）。`slug` 必须与文件名一致，只允许小写字母、数字和连字符。
4. **强制自检**：执行 `node scripts/build.mjs`。若校验报错，必须根据报错信息修复后重新执行，直到退出码为 `0`。
5. 需要看效果时执行 `npm run dev`，访问 `http://localhost:8080`（不要直接双击 `index.html`，`fetch` 会被 `file://` 的跨域策略拦截）。

## SVG Visual & Animation Rules

- 画布固定 `viewBox="0 0 1000 560"`，所有元素保留四边 `40px` 安全边距（有效区域 `x: 40..960, y: 40..520`）。
- 箭头统一在 `<defs>` 中声明 `<marker>`；同类节点尽量对齐网格坐标，文本标签预留充足宽高，禁止文字与连线重叠。
- 节点间距建议不小于 `140px`，圆形节点半径建议 `36–44px`；节点下方的说明文字与下一行保持至少 `16px` 间距。
- **丝滑过渡原则**：优先预声明持久化 SVG 元素，在 `renderStep(i)` 中通过切换 `class`、`opacity`、`transform` 或 `stroke-dashoffset` 实现状态切换（配合 CSS `transition`），避免在每一步销毁重建 `innerHTML`。
- 状态优先写在 `data-state` 上（如 `leader` / `candidate` / `follower` / `crashed`），样式由 `theme.css` 或演示内的局部 `<style>` 统一控制。
- `renderStep(i)` 必须严格幂等：无论从任意步骤跳到 `i`（前进、后退、重置、直达 `#step=i`），视觉状态必须完全一致。不要依赖“上一步是什么”。

## Hard Constraints

- 严禁外部 CDN 脚本、样式或网络图片；严禁嵌套 `setTimeout` 链（播放计时由 `shared/player.js` 统一接管）。
- 站内引用一律使用相对路径（`../shared/theme.css`、`../shared/player.js`），禁止 `/` 开头。
- 严禁在演示文件里复制播放器控制逻辑（快捷键、倍速、步骤条）；统一复用 `shared/player.js`。
- 配色统一使用 `shared/theme.css` 的 CSS 变量（暖纸色背景 + 陶土橙强调），禁止在演示里写死深色主题。
- 播放器控制条由 `shared/player.js` 固定挂载在视口底部；演示文件不要自行实现固定定位的控制条。
- 严禁手改 `manifest.json`；它由 `scripts/build.mjs` 生成。
- 不得引入任何 npm 运行时依赖；构建脚本只用 Node 内置模块。

## 常见失败与修复

| 报错 | 修复 |
| --- | --- |
| `缺少位于文件顶部的 <!-- META ... -->` | 把 META 注释移到第一行，前面不要放 doctype 或空行以外的内容 |
| `META JSON 解析失败` | 检查引号、逗号；META 必须是单行合法 JSON |
| `META.slug 与文件名不一致` | 重命名文件或修改 `slug` |
| `检测到外部 HTTP(S) ...` | 下载资源到本地，或改用内联 SVG/CSS |
| `检测到以 "/" 开头的绝对路径` | 改成 `./` 或 `../` 相对路径 |
| `未检测到 renderStep` | 在 `DEMO_CONFIG` 中实现 `renderStep(index)` |
