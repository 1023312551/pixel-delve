# 深潜 · 开发与部署

这是一个 TypeScript + Vite 的纯前端像素肉鸽项目，没有后端依赖。

## 本地开发

```bash
npm install
npm run dev        # 启动 Vite 开发服务器（热更新）
npm run typecheck  # 只做类型检查
npm test           # 运行冒烟测试（在仓库根目录执行 node --test）
npm run build      # 类型检查 + 生产构建，产物在 dist/
npm run preview    # 预览生产构建
```

## 项目结构

```
pixel-delve/
  index.html          入口页面（HUD / 各类界面 DOM）
  style.css           全局样式
  src/
    game.ts           装配入口与主循环
    state.ts          全局游戏状态
    core/             常量、数学工具、输入、音效
    entities/         玩家、实体类型
    world/            地牢生成、碰撞、摄像机
    systems/          敌人 AI、战斗、商店、特效、掉落
    render/           画布、角色绘制、世界渲染
    ui/               DOM 界面
  legacy/             早期单文件版本（已归档，仅供参考）
  test/               冒烟测试
```

## 部署

### 方式一：GitHub Pages（推荐，免费）

1. 在 GitHub 新建空仓库（例如 `pixel-delve`）。
2. 推送代码：
   ```bash
   git remote add origin https://github.com/<你的用户名>/pixel-delve.git
   git branch -M main
   git push -u origin main
   ```
3. 构建产物 `dist/` 是用相对路径（`base: './'`）打包的，可以直接部署。
   - 简单做法：把 `dist/` 的内容推到 `gh-pages` 分支。
   - 或使用 GitHub Actions 自动构建并发布。
4. 打开仓库 **Settings → Pages**，Source 选对应分支、目录选根，保存。
5. 一两分钟后访问 `https://<你的用户名>.github.io/pixel-delve/`。

### 方式二：Netlify / Vercel / Cloudflare Pages

连接仓库，配置：
- **Build command**：`npm run build`
- **Output directory**：`dist`

### 方式三：临时本地 / 局域网分享

```bash
npm run build
npx vite preview --host
```

然后同一局域网内用 `http://<本机IP>:4173` 打开。

> 注意：因为使用了 ES 模块，直接双击 `index.html`（file://）不会被浏览器加载，必须通过 http 服务器或部署后访问。
