# 精灵资产 · 像素化预渲染版（第二批，已覆盖第一批）

交付目录：`E:\Game\pixel-delve\public\`

## 这一版改了什么

- 造型更夸张、特征更大（大眼、大帽、大武器），颜色更亮更饱和，中性白主光 + 冷暖轮廓光。
- **PNG 已经像素化**：48~64 方向渲染的透明 HD 图 → 映射调色板 → 按像素格取众数（保住眼睛等小特征）→ 1 格深色描边 → 最近邻输出。
- **请不要再二次降采样或量化**。绘制时 `ctx.imageSmoothingEnabled = false`，按 `displayLogicalPx` 的尺寸画：1 像素格 = 1 游戏逻辑像素。

## 文件

- `sprites/<name>.png`：最终尺寸 128/96/256，每格 4px；**推荐载入这一套**
- `sprites/hd/<name>.png`：4× 最近邻放大（512/384/1024），每格 16px，同一像素网格
- `models/<name>.glb`：同造型的未像素化源模型（glTF 2.0，Y 向上、米、+Z 朝镜头；纯色 PBR；节点名保留）
- `sprites/manifest.json`：每个资产的像素格、调色板、描边色、推荐显示尺寸、脚底比例、节点名

## 推荐显示尺寸（逻辑像素；游戏逻辑画布 384×216，内部 2× = 768×432）

| 文件 | 像素格 | 1x PNG | 显示尺寸 | 说明 |
|---|---|---|---|---|
| player-rogue | 32×32 | 128² | 32 | 潜行者：紫兜帽 + 披风 + 青眼 + 大匕首 |
| player-guardian | 32×32 | 128² | 32 | 守卫：绿重甲 + 银盔黄眼 + 盾 + 战锤 |
| player-warlock | 32×32 | 128² | 32 | 术士：品红尖顶帽 + 长袍 + 白胡子 + 法杖 |
| player-ranger | 32×32 | 128² | 32 | 游侠：青色羽帽 + 皮衣 + 箭袋 |
| player-berserker | 32×32 | 128² | 32 | 狂战士：红发红须 + 红色战纹 + 毛肩 + 大剑 |
| enemy-slime | 24×24 | 96² | 24 | 史莱姆：荧光绿 + 黑白大眼 + 粉舌 |
| enemy-bat | 24×24 | 96² | 24 | 蝙蝠：亮紫展翅 + 黄眼 + 白牙 |
| boss-eye | 64×64 | 256² | 64 | 凝视之眼：红瞳金环 + 骨角 + 红珠触须 |

## 统一规格

- 视角：俯视 3/4，相机仰角 55°、方位角 0°、垂直 FOV 30°；所有资产一致。
- 朝向：面向镜头（+Z / 画面下方）；左右方向在代码里水平翻转。
- 取景：旧版 62% 内容高 + 80% 脚底；本版像素格描边后内容高约 62%~71%，脚底约在画布 81%~84% 处，水平居中。
- 背景透明、无落地阴影（需要影子可在引擎里画椭圆）。
- 光源：自定义 4 灯（白主光 + 冷暖轮廓光 + 补光），Khronos PBR Neutral，128 samples + OIDN。
- GLB：无骨骼/动画，部件为独立命名节点，可用于 three.js 程序化动画。

## 源与复现

- 建模 plan：`D:\Arachne\work\characters\<slug>-v4|v5\plan.json`
- 原始透明渲染：`D:\Arachne\work\characters\<slug>-v4|v5\*-raw.png`
- 像素化脚本：`D:\Arachne\work\characters\pixelate4.py`；输出目录 `D:\Arachne\work\pixel-v5\`（含 pixel-report.json）
- 建模/渲染：Arachne CLI `D:\Arachne\bin\arachne.exe`（需本机工作台运行）。