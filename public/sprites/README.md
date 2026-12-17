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
---

# 武器精灵（第三批）

追加在 `public/sprites/`，与角色精灵同一目录：

- `weapon-<id>.png`：待机（32×32，RGBA，透明背景，已像素化）
- `weapon-<id>-swing.png`：挥击（32×32）
- `hd/weapon-<id>.png`、`hd/weapon-<id>-swing.png`：128×128 最近邻 4× 放大（同一像素网格）
- `manifest.json` 的 `weapons` 字段：每把的调色板、描边色、像素包围盒等

| id | 名称 | 说明 |
|---|---|---|
| staff | 奥术法杖 | 木杆金箍 + 粉色发光法球（白色高光 + 青色小星点） |
| bow | 游侠长弓 | 木弓臂 + 弓弦 + 箭（待机搭箭；挥击带速度线） |
| warhammer | 战锤 | 粗木柄 + 银锤头 + 金边金钉 |
| dagger | 双匕 | 一上一下两把短匕（钢刃 + 金护手） |
| longsword | 长剑 | 银刃 + 金护手（青宝石）+ 紫皮革握把 + 金柄头 |
| scythe | 巨镰 | 深色长柄 + 紫色弯月镰刃（青色刃光） |
| spear | 长枪 | 长木杆 + 红缨金箍 + 银色矛头 |
| rapier | 细剑 | 金色杯形护手 + 细长剑身 + 圆头配重 |
| voidfang | 深渊之牙 | 紫黑弯獠牙刃 + 品红锯齿/柄头 + 青色能量脊线 |

## 规格

- 尺寸 32×32（1 像素格 = 1 像素；游戏内按 32 逻辑像素显示，与角色一致 1 格 = 1 逻辑像素）；透明背景、无落地阴影。
- 朝向：水平向右（+X），武器从握把向右延伸。
- 旋转支点 / 握把：画布像素 (9.5, 22.5)（像素格 (9, 22) 的中心），约 (30%, 70%)，归一化 (0.296875, 0.703125)。
- 相机 / 灯光：与角色同一套（俯角 55°、方位角 0°、FOV 30°、四灯中性白主光 + 冷暖轮廓光、Khronos PBR Neutral）；1 世界单位 = 1 最终像素，所有武器同一比例。
- 像素化：32×32 网格众数采样 + 调色板量化（约 14~20 色）+ 1 格深色描边，最近邻输出；**不要再次量化或降采样**。
- 挥击帧：武器绕握把上抬 10°~30°（战锤 30°、长剑 28°、双匕/深渊之牙 26°、巨镰 22°、法杖 16°、长枪 12°、长弓/细剑 10°）并带白色/主题色弧光或速度线；与待机共用同一支点。

## 绘制建议（逻辑像素坐标系）

```js
ctx.imageSmoothingEnabled = false;
ctx.save();
ctx.translate(pivotX, pivotY);
ctx.rotate(angle);      // 0 = 指向右
ctx.drawImage(img, -9.5, -22.5, 32, 32);
ctx.restore();
```

idle 与 swing 用同一支点、同一尺寸；挥击时把 `img` 换成 `-swing` 帧即可（支点不变）。

## 源与复现

- 建模计划（几何、相机、灯光）：`D:\Arachne\work\weapons\<id>\idle.json`、`swing.json`
- 原始 256×256 透明渲染：`D:\Arachne\work\weapons\<id>\<pose>-raw.png`
- 像素化脚本：`D:\Arachne\work\weapons\pixelate_weapons.py`；输出 `D:\Arachne\work\weapons\final\`（32×32 与 `hd\` 128×128）及 `weapon-report.json`
- 工程 ID：`D:\Arachne\work\weapons\projects.json`