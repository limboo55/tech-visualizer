# Tech Visualizer

暖米色技术风、状态机驱动的交互式 HTML/SVG 原理动画集合。零运行时依赖，纯静态部署。

## 快速开始

```bash
npm run dev     # http://localhost:8080 （python3 -m http.server）
npm run check   # 校验 demos/ 并生成 manifest.json
npm run build   # 校验 + 打包 dist/
```

> 不要直接双击 `index.html`：首页用 `fetch('./manifest.json')`，`file://` 下会被跨域策略拦截。

## 新增一个演示

1. 复制 `references/base-template.html` 到 `demos/<slug>.html`。
2. 修改第一行 `<!-- META { ... } -->`（`slug` 必须与文件名一致）。
3. 在 `window.DEMO_CONFIG.steps` 里写 4–8 个状态，在 `renderStep(index)` 里幂等地切换 SVG 状态。
4. 运行 `npm run check`，按报错修到退出码为 0。
5. `npm run dev` 预览，满意后提交。

## 目录结构

```text
├── index.html                 # 首页：读取 manifest.json 渲染卡片
├── manifest.json              # 由 scripts/build.mjs 生成，禁止手改
├── shared/
│   ├── theme.css              # 配色变量、播放器、卡片、SVG 图元
│   └── player.js              # 共享播放引擎（非 ES Module）
├── demos/
│   └── raft-consensus.html    # 一个演示一个文件
├── references/
│   └── base-template.html     # 新建演示时复制它
└── scripts/
    └── build.mjs              # 校验 + 生成索引 + 打包 dist
```

## 播放器能力

- 步骤条 / 上一步 / 下一步 / 重置 / 播放暂停 / 0.5×–2× 倍速
- 控制条固定在视口底部（dock），滚动查看长图时不会丢掉操作
- 快捷键：`Space` 播放暂停、`←` `→` 切换、`R` 重置、`Home` `End` 首尾
- 深链：`#step=3` 直接定位到第 3 步
- 嵌入：`?embed=1` 隐藏顶部导航，适合 `<iframe>`
- 窗口失焦或标签页隐藏时自动暂停

## 部署

推送到 `main` 后，GitHub Actions 会校验并只把 `dist/` 发布到 GitHub Pages。
公网不会暴露 `scripts/`、`.github/` 或任何内部配置。
