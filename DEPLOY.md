# GitHub Pages 部署指南

这个目录是**纯静态**前端游戏，不需要构建、没有后端依赖，任何静态托管都能跑。

## 方式一：GitHub Pages（推荐，免费）

1. 在 GitHub 新建一个空仓库（例如 `pixel-delve`）。
2. 在本目录执行（把 URL 换成你的仓库地址）：

   ```bash
   git remote add origin https://github.com/<你的用户名>/pixel-delve.git
   git branch -M main
   git push -u origin main
   ```

3. 打开仓库的 **Settings → Pages**，Source 选择 `main` 分支、目录选 `/ (root)`，保存。
4. 一两分钟后访问 `https://<你的用户名>.github.io/pixel-delve/`。

> 因为入口文件就叫 `index.html`，`style.css` / `game.js` 又都是相对路径引用，放在根目录即可直接访问，无需额外配置。

## 方式二：Netlify / Vercel / Cloudflare Pages

把整个目录拖进去（或连接仓库），**构建命令留空**，输出目录设为该目录根即可。入口同样是 `index.html`。

## 方式三：临时本地 / 局域网分享

```bash
python -m http.server 8080
```

然后同一局域网内用 `http://<本机IP>:8080` 打开。

> 直接双击 `index.html` 也能玩（file:// 协议），但部署成网页链接更方便分享。
