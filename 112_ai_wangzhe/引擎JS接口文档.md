# 开维 引擎 JS 接口参考文档

> 供编写 JS 程序时查阅。内容提取自引擎绑定层源码（gameEngine/**/*），全局注册表见。
> 最后核对日期：2026-12-15

---

## 目录

1. [通用约定（先读这节）](#一通用约定先读这节)
2. [Game / Window](#二game--window)
3. [Scene 场景](#三scene-场景)
4. [Node 节点](#四node-节点)
5. [Sprite 精灵](#五sprite-精灵)
6. [TileMap 瓦片地图](#六tilemap-瓦片地图)
7. [UI 控件](#七ui-控件)
8. [粒子系统 ParticleSystem](#八粒子系统-particlesystem)
9. [Spine 骨骼动画 SpineNode](#九spine-骨骼动画-spinenode)
10. [Resource / Textrue 资源](#十resource--textrue-资源)
11. [物理系统](#十一物理系统)
12. [物理约束](#十二物理约束)
13. [Light 光源](#十三light-光源)
14. [Audio 音频](#十四audio-音频)
15. [Storage 本地存储](#十五storage-本地存储)
16. [Vec2 / Vec4 向量](#十六vec2--vec4-向量)
17. [动画 Tween / FrameAnim](#十七动画-tween--frameanim)
18. [网络 Http / SocketIO](#十八网络-http--socketio)
19. [3D 模块](#十九3d-模块)
20. [工程组织与 ESM 模块](#二十工程组织与-esm-模块)
21. [陷阱速查表](#二十一陷阱速查表)

---

## 一、通用约定（先读这节）

| 约定 | 说明 |
|---|---|
| 构造 | 除 **SpineNode**（必须传两个路径）和 **Textrue**（必须传路径）外，所有类 `new XXX()` **均无构造参数**（传了也被忽略）；不用 new 调用返回 null |
| 继承 | **JS 侧无原型链继承**。Sprite/Label 等的方法是复制注册的，`sprite instanceof Node` 为 false，但方法集等价；TileMap/ParticleSystem/SpineNode 只复制了 Node 的**子集** |
| 类型还原 | `scene.getChilds()` / `node.getNodes()` 只把 **Label/Edit/ProgressBar/ScrollBar/ScrollView/Slide/Sprite** 还原为对应 JS 类，TileMap/ParticleSystem/SpineNode 等一律返回 **Node 包装**（专有方法丢失） |
| 颜色 | RGBA 一律 **0~1 浮点**（`setColor(1, 0.5, 0, 0.5)`），不是 0-255；3 参时 alpha 默认 1 |
| 坐标 | 2D 像素坐标，**左上原点，Y 向下为正** |
| order | `setOrder(n)`：**数值小的后画、显示在上层**；默认 0；同序稳定；修改下帧生效 |
| 回调 | 所有回调（upDate/click/onPress…）**无法注销**，重复注册覆盖旧回调 |
| upDate | `upDate(cb)` 每逻辑帧调用，`cb(t)` 的 t = 距上一逻辑帧的**秒数（dt）**。例外：`ParticleSystem.upDate(dt)` 是**参数形式**，传函数会抛 TypeError |
| 返回对象 | `getPosition()` 等返回 Vec2/Vec4 **新对象**，每次调用都是新实例，不能比较引用；**TileMap/SpineNode 的 getPosition/getSize 返回 `[x, y]` 数组** |
| 参数校验 | 大部分 setter 参数类型不符会抛 `TypeError`；Audio/Http/SocketIO 等老绑定则是**静默忽略** |
| 物理 | 对外 API 一律像素（内部 Bullet 米制，换算 1m=100px）；质量 kg；时间 s |
| 日志 | 全局函数 `log(...)` 打印到控制台（引擎 debug 模式） |

### 全局构造器一览（V8Game.cpp 注册）

| 全局名 | 说明 |
|---|---|
| `game` / `Game` | 引擎已创建的全局实例（无需 new） |
| `Window` / `Textrue` / `Resource` | 窗口、纹理、资源（`Resource` 一般用 `game.getResource()`） |
| `Scene` / `Node` / `Sprite` / `TileMap` | 2D 基础 |
| `ParticleSystem` | 2D 粒子发射器 |
| `SpineNode` | Spine 骨骼动画节点（`new SpineNode(skeletonPath, atlasPath[, scale])`） |
| `Label` / `Edit` / `Slide` / `ScrollView` / `ScrollBar` / `ProgressBar` | UI 控件 |
| `Http` / `SocketIO` | 网络 |
| `Vec2` / `Vec4` | 向量（`Vec3` **未注册**） |
| `Audio` / `Light` | 音频、2D 光源 |
| `BulletPoint2Point` / `BulletSlider` / `BulletHinge` / `BulletConeTwist` | 物理约束 |
| `Tween` / `FrameAnim` | 动画 |
| `PhysicsBody` / `CharacterBody` | 物理刚体 / 角色控制器 |
| `PhysicsWorld` | **不可 new**（物理世界由 scene 拥有，用 `scene.getPhysicsWorld()`；构造会抛 TypeError） |
| （无全局名）`PhysicsDebugNode` | 不能 new、也不在全局注册，只能由 `world.getDebugNode()` 返回 |
| `Storage` | 键值本地存储 |
| `Scene3d` / `Node3d` / `Light3d` / `Camera3d` | 3D 模块（粗糙，见 3D 章节） |

---

## 二、Game / Window

### game（JSGame.cpp，全局单例包装）

`game` 由引擎创建，无需 new。

| 方法 | 说明 |
|---|---|
| `init()` | 创建 800×600 默认窗口 |
| `initSize(w, h)` | 指定宽高建窗（**第一参必须是整数**，否则静默回退 init()；第二参不校验，小数会被截断） |
| `run()` | 阻塞主循环（脚本最后一行） |
| `setFPS(n)` | 逻辑帧率，默认 60（参数非数字抛 TypeError） |
| `getWindow()` | → Window |
| `getResource()` | → Resource（每次返回新包装，内部同一单例） |
| `pushScene(scene)` | 场景压栈，仅栈顶被更新/绘制 |
| `popScene()` | 弹出栈顶（不销毁） |
| `replaceScene(scene)` | **注意语义**：目标已在栈中则旋转到栈顶，否则压栈；**不会移除原栈顶** |
| `setKeyCallBack(cb)` | `cb(key, action)`：key 为 **HTML 键码**（A=65、D=68、W=87、S=83、空格=32…）；action：0=松开、1=按下、2=长按重复 |
| `getSystemName() / getOS() / getDeviceType()` | PC 上均返回 `"WINDOWS"` |
| `getDeviceId()` | 设备唯一标识：PC 上取首个物理网卡 MAC 的 SHA256 十六进制串 |
| `getDpr()` | 设备像素比，PC 返回 1 |

### window = game.getWindow()

| 方法 | 说明 |
|---|---|
| `setTitle(str)` | 标题（UTF-8 自动转 GBK，中文可用） |
| `setIcon(texture)` | 传 Textrue 对象 |
| `getWidth() / getHeight()` | 窗口宽高（像素） |

---

## 三、Scene 场景

`new Scene()`。**Scene 不是 Node**，没有 position/order/addNode 到别的节点等概念。相机初始位置=屏幕中心，zoom=1。

```js
let scene = new Scene();
scene.setColor(0.3, 0.5, 0.8);          // 背景色
game.pushScene(scene);
scene.upDate((dt) => { /* 每帧逻辑 */ });
```

### 生命周期与子节点

| 方法 | 说明 |
|---|---|
| `upDate(cb(t))` | 每逻辑帧回调，t=dt 秒；帧内顺序：物理 step → 场景回调 → 子节点 upDate |
| `addNode(node) / removeNode(node)` | 增删子节点 |
| `getChilds()` | → 子节点数组（仅 Label/Edit/ProgressBar/ScrollBar/ScrollView/Slide/Sprite 还原为对应 JS 类；TileMap/ParticleSystem/SpineNode 返回 Node 包装） |
| `setBg(texture) / setBgPlist(plistPath, frameName)` | 全屏背景图 |
| `setColor(r, g, b[, a])` | 背景清屏色 |
| `setFlipHorizontal(bool) / setFlipVertical(bool)` | 背景翻转 |

### 输入事件（坐标均为屏幕坐标）

| 方法 | 说明 |
|---|---|
| `onPress(cb(x, y, btn))` | 按下。btn：**0=左键、1=右键**。左键命中带 click 回调的 Sprite 时场景回调被抑制；右键必触发 |
| `onRelease(cb(x, y, btn))` | 松开，必触发 |
| `onMove(cb(x, y))` | **每帧都触发**（携带当前光标位置），不是仅移动时 |

### 相机

| 方法 | 说明 |
|---|---|
| `setCameraPosition(x, y)` | 视口中心的世界坐标 |
| `getCameraPosition()` | → Vec2 |
| `setCameraSpeed(x, y) / getCameraSpeed()` | 相机每秒移动的世界像素（自动漫游） |
| `setZoom(z) / getZoom()` | z 越大视野越大（物体越小）；<1 放大 |

### 物理（详见物理系统章节）

`getPhysicsWorld() / setPhysicsEnabled(bool) / isPhysicsEnabled() / setDebugDraw(bool) / isDebugDraw()`
`addPointConstraint(c) / addSliderConstraint(c) / addHingeConstraint(c) / addConTwistConstraint(c)`

### 光照（详见 Light 章节）

`addLight(light) / removeLight(light) / getLights() / setUseLightOverlay(bool) / isUseLightOverlay()`

---

## 四、Node 节点

`new Node()`。位置相对父节点；子级继承父的位置+旋转。

### 变换与外观

| 方法 | 说明 |
|---|---|
| `setPosition(x, y) / getPosition()` | 位置（相对父节点），get → Vec2 |
| `setSize(w, h) / getSize()` | 尺寸（像素） |
| `setRotate(deg) / getRotate()` | 旋转，**角度制**，绕枢轴 |
| `setRotatePosition(x, y) / getRotatePosition()` | 旋转枢轴偏移，默认 (0,0)=左上角 |
| `setColor(r, g, b[, a]) / getColor()` | 颜色 0~1，get → Vec4（xyzw=rgba） |
| `setName(str) / getName()` | 节点名 |

### 层级与子节点

| 方法 | 说明 |
|---|---|
| `addNode(node) / removeNode(node) / getNodes()` | 子节点管理（子树继承宿主物理世界）；getNodes 的类型还原规则同 `scene.getChilds()` |
| `setOrder(int)` | 渲染层级，**小者在上** |
| `setHide(bool) / isHide()` | 显隐 |
| `getScenePosition()` | → Vec2 世界坐标 |
| `setEnableCut(bool) / isCutEnable()` | 裁剪子节点到自身区域（默认 true） |

### 更新与交互

| 方法 | 说明 |
|---|---|
| `upDate(cb(t))` | 每帧回调（先本回调，再子节点递归，再动画 tick） |
| `isContainPostion(x, y)` | 点是否在节点范围内（**注意拼写**；**入参为屏幕坐标**，节点内部自动换算世界坐标） |
| `isPress()` | 是否正被按下 |
| `setUseCamera(bool) / isCanUseCamera()` | **true=世界空间**（随相机移动/缩放/视口剔除），false=屏幕空间 UI 固定；子节点强制继承父值 |

### 光照

`setUseLight(bool) / isUseLight()`（受光）、`setCastShadow(bool) / isCastShadow()`（遮挡光源）

### 动画（详见动画章节）

`runAnim(anim) / stopAnim(anim) / stopAllAnims()`

### 物理挂载（详见物理章节）

| 方法 | 说明 |
|---|---|
| `setPhysicsBody(body \| null)` | 挂刚体（new PhysicsBody()）；null=移除并销毁；重挂自动销毁旧体 |
| `getPhysicsBody() / removePhysicsBody()` | |
| `setCharacterBody(ch \| null)` | 挂角色控制器（new CharacterBody()），与刚体互斥 |
| `getCharacterBody() / removeCharacterBody()` | |

Unity 式自动化：挂载后节点进/出场景树自动注册/注销物理世界。

---

## 五、Sprite 精灵

`new Sprite()`。拥有 Node 全套方法（复制注册，见通用约定），另加：

| 方法 | 说明 |
|---|---|
| `setTexture(texture)` | 设置纹理；**不自动设置尺寸**——默认 size(0,0) 不可见，必须手动 `setSize(w, h)`（纹理拉伸至 size） |
| `setTexturePlist(plistPath, frameName)` | 从 plist 图集取帧 |
| `setFlipHorizontal(bool) / setFlipVertical(bool)` | 翻转 |
| `click(cb(type, x, y))` | 点击回调：type **0=左键、1=右键**，x/y=按下屏幕坐标；按下 600ms 内松开触发 |
| `longClick(cb(type, x, y))` | 按住超 600ms 松开触发，与 click 互斥 |

```js
let sp = new Sprite();
sp.setTexture(game.getResource().getTexture("img/hero.png"));
sp.setSize(50, 60);
sp.setPosition(100, 100);
sp.setUseCamera(true);              // 世界内物体
sp.setOrder(-2);
scene.addNode(sp);
sp.click((type, x, y) => { log("点击 type=" + type); });
```

命中规则：左键按下只派发给命中测试最顶层节点（order 小者优先）；注册了 click/longClick 的 Sprite 会抑制场景同帧左键 onPress。

---

## 六、TileMap 瓦片地图

`new TileMap()`。**只注册了 Node 方法子集**：有 setPosition/getPosition/setSize/getSize/setName/getName/setHide/isHide/setOrder/isContainPostion/isPress/setUseCamera/isCanUseCamera/setUseLight/isUseLight/setCastShadow/isCastShadow/runAnim/stopAnim/stopAllAnims/物理挂载 6 个；**没有** setRotate/setColor/upDate/addNode/removeNode/getNodes/getScenePosition/setEnableCut/setRotatePosition/click。注意 `getPosition()/getSize()` 返回 **[x,y] 数组**（非 Vec2）。节点大小按地图数据自动设置。

| 方法 | 说明 |
|---|---|
| `setTileSet(path, tileW, tileH, cols, rows)` | 图集路径、单瓦片像素宽高、图集列数/行数（5 个参数，类型不符抛 TypeError） |
| `setMapData(twoDimArray)` | 行优先 `data[row][col]`=瓦片 id；**id 从 1 开始**（对应图集格），0 或负数=空 |
| `setTileData(col, row, id)` | 改单格（自动重建网格） |
| `getTileData(col, row)` | → int |
| `getMapCols() / getMapRows() / getTileWidth() / getTileHeight()` | 地图尺寸信息 |
| `enablePhysics(scene)` | 为所有非空瓦片创建静态碰撞体（chunk 复合刚体，32×32 格一块，行内连续实心段合并）；入参必须是 Scene 实例；**碰撞定格于调用时刻**，之后移动地图节点不同步刚体 |
| `disablePhysics(scene)` | 移除全部碰撞体 |

```js
let tm = new TileMap();
tm.setTileSet("img/terrain_atlas.png", 40, 40, 3, 3);
tm.setMapData([[1,1,2],[0,3,0],[1,1,1]]);
tm.setUseCamera(true);
tm.setOrder(-2);
scene.addNode(tm);
tm.enablePhysics(scene);
```

碰撞事件以 **TileMap 节点粒度**上报（不分具体哪格）。

> 从 `scene.getChilds()` 取回的 TileMap 会变成 Node 包装（专有方法丢失），需要继续操作地图时自己保留 TileMap 引用。

---

## 七、UI 控件

以下控件（Label/Edit/Slide/ScrollView/ScrollBar/ProgressBar）**共享一套基础方法**（与 Node 方法集基本一致）：setTexture/setPosition/getPosition/setSize/getSize/setRotate/getColor/setName/getName/addNode/removeNode/getNodes/setHide/isHide/upDate/isContainPostion/isPress/setOrder/setTexturePlist/setFlipHorizontal/setFlipVertical/setUseLight/setCastShadow/runAnim 系/物理挂载系；除 Edit 外都有 `setUseCamera/isCanUseCamera`。

### Label 文本

| 方法 | 说明 |
|---|---|
| `setFont(path, size)` | 字体路径（资源根相对，如 `"font/st.ttf"`）+ 字号（像素） |
| `setText(str)` | 设置文本（**无 getText**） |
| `setTextColor(r, g, b[, a])` | 文字颜色 0~1 |
| `click(cb(type,x,y)) / longClick(cb(type,x,y))` | 同 Sprite |

### Edit 输入框

| 方法 | 说明 |
|---|---|
| `setFont(path, size)` | 同 Label |
| `getText()` | 获取输入内容（**无 setText**，内容由用户键入） |
| `setPadding(n)` | 内边距（像素） |
| `setPassword(bool) / isPassword()` | 密码模式：开启后按掩码显示，`getText()` 仍返回真实内容 |

### Slide 滑动条

| 方法 | 说明 |
|---|---|
| `setBarTexture(tex)` | 滑块纹理（setTexture 为轨道纹理） |
| `setBarColor(r, g, b[, a])` | 滑块颜色 |
| `setMax(v) / getValue() / setValue(v) / getMax()` | 值域刻度（float，非百分比） |
| `valueChange(cb(value))` | 拖动回调 |

### ScrollView 滚动视图

| 方法 | 说明 |
|---|---|
| `setContentSize(w, h)` | 内容区尺寸（决定滚动范围；可见区用 setSize） |
| `setScrollOffsetX(x) / setScrollOffsetY(y)` | 滚动偏移（像素） |
| `getOffsetX() / getOffsetY()` | 读当前偏移 |
| `setHBarHeight(h) / setVBarWidth(w)` | 条高度/宽度 |
| `setShowHBar(bool) / setShowVBar(bool)` | 条显隐 |
| `getHScrollBar() / getVScrollBar()` | → 内部 ScrollBar 对象 |

### ScrollBar 滚动条

| 方法 | 说明 |
|---|---|
| `setBarTexture(tex) / setBarColor(r,g,b[,a])` | 滑块纹理/颜色 |
| `setMax(v) / getMax() / setValue(v) / getValue()` | 刻度 |
| `setOrientation(str)` | **仅接受** `"horizontal"` 或 `"vertical"`，其他值静默忽略（Slide 没有此方法） |

### ProgressBar 进度条

| 方法 | 说明 |
|---|---|
| `setTexture(tex)` | **前景**进度条纹理 |
| `setBgTexture(tex) / setBgColor(r,g,b[,a])` | 背景纹理/颜色 |
| `setMax(v) / setValue(v) / getValue() / getMax()` | 进度 = value/max（无变化回调） |

---

## 八、粒子系统 ParticleSystem

`new ParticleSystem()`（KWParticleSystem）。挂到 scene 后由引擎**每帧自动更新与绘制**，无需手动驱动。

**关键限制**：绑定层没有暴露 `setUseCamera`，节点默认屏幕空间（`mIsUseCamera=false`），因此粒子**固定在屏幕坐标**、不随相机移动；粒子大小只由 `setStartSize / setEndSizeScale` 决定，**节点 `setSize` 不参与粒子渲染**。

### 发射器控制

| 方法 | 说明 |
|---|---|
| `play()` | 开始发射（重置运行时间，并立即触发一次爆发 burst） |
| `stop([clearParticles = true])` | 停止；默认清空已存活粒子 |
| `pause() / resume()` | 暂停 / 继续 |
| `isPlaying() / isPaused()` | → bool |

### 发射参数

| 方法 | 默认值 | 说明 |
|---|---|---|
| `setEmissionRate(rate)` | 10 | 持续发射速率（个/秒），负数按 0 |
| `setBurstCount(n)` | 0 | `play()` 时一次性爆发数量 |
| `setDuration(sec)` | 5 | 发射器持续时间（秒）；循环时到点后重置计时 |
| `setLooping(bool)` | true | 是否循环发射 |
| `setMaxParticles(n)` | 500 | 存活粒子上限（<1 按 1） |

### 运动参数

| 方法 | 默认值 | 说明 |
|---|---|---|
| `setLife(min, max)` | 1 ~ 3 | 生命周期范围（秒） |
| `setSpeed(min, max)` | 50 ~ 150 | 初始速度范围（像素/秒） |
| `setAngle(min, max)` | 0 ~ 360 | 发射角度范围（度；0=向右，90=向下，Y 轴向下） |
| `setGravity(gx, gy)` | (0, -98) | 重力加速度（像素/秒²）——**默认负 Y 即向上飘**；做下落火星要传 (0, 300) 之类 |
| `setDamping(d)` | 0 | 阻力系数（每秒衰减比例，0=无阻力） |

### 外观参数

| 方法 | 默认值 | 说明 |
|---|---|---|
| `setStartSize(min, max)` | 8 ~ 16 | 初始尺寸范围（像素） |
| `setEndSizeScale(scale)` | 0 | 结束时尺寸相对初始的缩放（0=缩到消失，1=不变） |
| `setStartColor(r, g, b[, a])` | (1,1,1,1) | 起始颜色 |
| `setEndColor(r, g, b[, a])` | (1,1,1,0) | 结束颜色（默认淡出到透明） |
| `setRotationSpeed(min, max)` | 0 ~ 0 | 角速度范围（度/秒） |

### 发射形状与渲染

| 方法 | 说明 |
|---|---|
| `setEmitShape(shape)` | `"Point"` / `"CircleEdge"` / `"CircleFill"` / `"Rect"`，或整数 0~3；其他值抛 TypeError |
| `setEmitRadius(r)` | 圆形/圆环发射半径（像素） |
| `setEmitRect(w, h)` | 矩形发射区域尺寸（以发射器中心为原点） |
| `setTexture(tex)` | 粒子贴图；**必须传 Textrue 对象**（传 null 抛 TypeError）。不调用则绘制无纹理纯色四边形 |
| `setBlendAdditive(bool)` | 加色混合（火焰/光效），默认 false |
| `setAutoRemove(bool)` | 非循环播放完毕且无存活粒子时自动从父节点移除并销毁，默认 false |
| `getAliveCount()` | → int 当前存活粒子数 |

### 节点基础方法（子集）

`setPosition(x,y) / getPosition()→Vec2 / setSize(w,h) / getSize()→Vec2 / setRotate(deg) / getRotate() / setColor(r,g,b[,a]) / getColor()→Vec4 / setName / getName / addNode / removeNode / setHide / isHide / upDate(dt) / setOrder`

**没有**：getNodes / isContainPostion / click / setUseCamera / setEnableCut / runAnim 系 / 物理挂载。

```js
let ps = new ParticleSystem();
ps.setTexture(game.getResource().getTexture("img/spark.png"));
ps.setPosition(400, 300);
ps.setEmitShape("CircleEdge");
ps.setEmitRadius(16);
ps.setLife(0.4, 0.8);
ps.setSpeed(80, 160);
ps.setStartSize(6, 10);
ps.setEndSizeScale(0);
ps.setStartColor(1, 0.8, 0.2, 1);
ps.setEndColor(1, 0.2, 0.0, 0);
ps.setBlendAdditive(true);
ps.setOrder(-3);
scene.addNode(ps);
ps.play();
```

---

## 九、Spine 骨骼动画 SpineNode

`new SpineNode(skeletonPath, atlasPath[, scale])`（KWSpineNode）。**构造必须传两个路径**：骨架文件（.json/.skel）与 atlas 文件；路径相对**资源根目录**（内部拼 `getResPath()`）。创建失败抛 Error，参数类型不对抛 TypeError。可选 `scale` 缩放，默认 1。

| 方法 | 说明 |
|---|---|
| `play(name[, loop = true[, track = 0]])` | 播放动画（会顶掉该轨道当前动画） |
| `addPlay(name[, loop = true[, delay = 0[, track = 0]]])` | 追加动画（当前动画结束后延迟 delay 秒播放） |
| `clearTrack([track = 0]) / clearTracks()` | 清空单条 / 全部轨道 |
| `setMix(from, to, duration)` | 两个动画之间的混合过渡时长（秒） |
| `setTimeScale(scale)` | 播放速度倍率（1=正常，0=暂停） |
| `setSkin(name)` | 切换皮肤 |
| `setEventCallback(cb(type, trackIndex, animName, eventName, floatValue))` | 动画事件回调。type：0=Start、1=Interrupt、2=End、3=Complete、4=Dispose、5=Event；重复注册覆盖旧回调（旧回调对象不回收） |
| `autoSizeFromSkeleton()` | 按骨骼包围盒自动设置节点 size（初始化时已自动调用一次，换皮肤/缩放后可手动再调） |

### 节点基础方法（子集）

`setPosition / getPosition()→[x,y] 数组 / setSize / getSize()→[x,y] 数组 / setRotate / getRotate / setName / getName / setHide / isHide / setOrder / isContainPostion / isPress / setUseCamera / isCanUseCamera / setUseLight / isUseLight / setCastShadow / isCastShadow`

**没有**：setColor/getColor、addNode/removeNode/getNodes、upDate、click/longClick、runAnim 系、物理挂载。

```js
let spine = new SpineNode("spine/hero/hero.json", "spine/hero/hero.atlas", 0.8);
spine.setUseCamera(true);            // 默认屏幕空间，世界内角色必须开
spine.setPosition(300, 200);
spine.setOrder(-2);
spine.play("idle", true);
spine.setMix("idle", "run", 0.2);
spine.setEventCallback((type, track, anim, evt, value) => {
    if (type === 5) log("事件 " + evt);
});
scene.addNode(spine);                // 场景树会自动每帧驱动动画
```

---

## 十、Resource / Textrue 资源

### 资源获取（推荐方式）

```js
let tex = game.getResource().getTexture("img/a.png");   // 自动拼资源根目录
```

`game.getResource()` 返回 Resource 包装（内部同一单例），唯一方法 `getTexture(path) → Textrue`，path 为**资源根目录相对路径**（非字符串抛 TypeError）。底层 GL 纹理按路径缓存，但 JS 侧每次返回**新的包装对象**（引用不相等）。

### Textrue 纹理句柄

- 全局名拼写就是 **`Textrue`**（引擎拼写错误，必须照抄）
- `new Textrue(path)`：path **不拼接资源根目录**（需完整路径），参数必须是字符串；一般优先用 `getTexture`
- 方法：`getWidth() / getHeight()` → 纹理像素尺寸
- 也可作为 `setTexture/setBarTexture/setBgTexture/setBg/setIcon/setTexture(ParticleSystem)` 的参数

---

## 十一、物理系统

物理世界由 Scene 拥有：`scene.getPhysicsWorld()`。总开关 `scene.setPhysicsEnabled(bool)`（默认开）。调试线框 `scene.setDebugDraw(bool)`（order=-1000 置顶，Bullet 官方配色，可反复开关）。

### PhysicsBody 刚体

```js
let node = new Node();
node.setSize(40, 40);
let body = new PhysicsBody();
body.setShapeBox();
body.setMass(1);              // 0=静态体
node.setPhysicsBody(body);    // 挂载即自动注册物理
scene.addNode(node);
```

| 方法 | 说明 |
|---|---|
| `setShapeBox() / setShapeSphere() / setShapeCapsule()` | 形状取自 **owner 节点 size**：球半径=size.x/2；胶囊半径=size.x/2、柱高=size.y-size.x；任意时刻可切换 |
| `getShapeType()` | → "box" / "sphere" / "capsule" |
| `setMass(m) / getMass()` | **0=静态体**（不受力、不写回位置）；默认 0 |
| `setFriction(f) / getFriction()` | 摩擦，默认 0.5 |
| `setRestitution(f) / getRestitution()` | 弹性 0~1，默认 0 |
| `applyForce(fx, fy)` | 持续力（仅本次步进有效，连续力需每帧调或用 setCentralForce） |
| `applyImpulse(fx, fy)` | 瞬时冲量 |
| `setCentralForce(fx, fy) / getCentralForce()` | 每步自动施加的持续力，清零即停 |
| `setVelocity(vx, vy) / getVelocity()` | 线速度 px/s |
| `activate()` | 唤醒休眠刚体 |
| `syncFromNode()` | 节点当前变换 → 刚体（手动移动静态平台后调用） |

要点：
- 动态体（mass>0）每步自动写回节点 setPosition（节点左上角 ↔ 刚体中心自动换算；旋转绕节点盒中心）
- 静态体永不写回，仅 syncFromNode 单向同步
- 已移除的 body 调方法抛 "body is not available"

### CharacterBody 角色控制器

胶囊运动学体（btKinematicCharacterController）：不受力驱动、可爬台阶、可跳跃、**不推挤刚体**。胶囊内接节点盒：宽=size.x、总高=size.y。

```js
let role = new Sprite();
role.setSize(30, 50);
let cb = new CharacterBody();
cb.setStepHeight(3);
cb.setJumpSpeed(1000);
role.setCharacterBody(cb);
scene.addNode(role);
// 每帧: cb.setMoveSpeed(200, 0); 跳跃: cb.jump();
```

| 方法 | 说明 |
|---|---|
| `setStepHeight(v) / getStepHeight()` | 可跨台阶高（**像素**，默认 35）；**仅创建控制器时生效**，进世界后改需重挂（getStepHeight 返回记录值） |
| `setJumpSpeed(v) / getJumpSpeed()` | 跳跃初速度 px/s，默认 1000 |
| `setFallSpeed(v) / getFallSpeed()` | 最大下落速度 px/s，默认 5500 |
| `setMaxSlope(deg) / getMaxSlope()` | 可爬最大坡度（角度），默认 45 |
| `setGravity(x, y) / getGravity() / resetGravity()` | 自定义重力 px/s²（Y 向下为正）；默认跟随世界重力；resetGravity 恢复跟随 |
| `setMoveSpeed(x, y) / getMoveSpeed()` | 持续移动速度 px/s |
| `jump()` | 请求跳跃（step 内着地才生效） |
| `onGround()` | → bool 是否着地 |
| `syncFromNode()` | 节点变换 → 控制器 |

### PhysicsWorld（scene.getPhysicsWorld() 获取，不可 new）

| 方法 | 说明 |
|---|---|
| `addBody(b) / removeBody(b) / removeAllBodies() / hasBody(b) / getBodyCount()` | 刚体注册（removeBody 不销毁 body） |
| `addCharacter(c) / removeCharacter(c) / removeAllCharacters() / getCharacterCount()` | 角色控制器 |
| `addConstraint(c) / removeConstraint(c) / getConstraintCount()` | 约束（4 种约束类实例） |
| `setGravity(x, y) / getGravity()` | 默认 **(0, 980)** px/s²（Y 向下） |
| `setTimeScale(s)` | >1 加速、<1 慢动作、0 冻结，默认 1 |
| `setFixedTimeStep(s) / getFixedTimeStep()` | 固定步长秒，默认 1/60 |
| `setMaxSubSteps(n)` | 默认 10 |
| `setOnCollision(cb)` | `cb(nodeA, nodeB, phase)`，phase="begin"/"stay"/"end"；**节点粒度**上报（body 与 character 统一）；主线程派发，回调内 removeBody/setMoveSpeed 安全，**不要销毁节点** |
| `setDebugDraw(bool) / isDebugDraw()` | 世界级开关（与 scene 级区别：不自动挂树，需手动 addNode(world.getDebugNode())） |
| `getDebugNode()` | → **PhysicsDebugNode**（懒创建，引擎拥有）：`setLineThickness(n) / getLineThickness()` 调线宽 |

`new PhysicsWorld()` 会抛 TypeError（世界由场景拥有）。

---

## 十二、物理约束

用法模式：`let c = new XxxConstraint(); c.setData(...); scene.addXxxConstraint(c);`（或 world.addConstraint(c)）。约束的是**节点的物理刚体**；两端刚体未就绪时每帧自动重试；A 端必须是动态刚体；约束两刚体间碰撞默认禁用。锚点 ox,oy 为刚体局部坐标系偏移（像素）。

### BulletPoint2Point 点对点（钟摆）

- `setData(nodeA, ox, oy)` — 单体（另一端为世界固定点）
- `set2Data(nodeA, ox, oy, nodeB, ox1, oy1)` — 双体

### BulletSlider 滑块（沿轴平移）

- `setData(nodeA, ox, oy, nodeB, ox1, oy1, isA)` — isA=true 用 A 的坐标系作滑轴
- `setLowerLinLimit(l) / setUpperLinLimit(l)` — 平移限位（**默认下限 1 > 上限 -1，即默认锁定**，必须手动设置才会滑动）
- `setPoweredLinMotor(bool)` — 启用线性电机
- `setTargetLinMotorVelocity(v) / setMaxLinMotorForce(f)` — 电机速度/力

### BulletHinge 铰链（旋转门）

- `setData(nodeA, ox, oy, nodeB, ox1, oy1)` — 双体必填
- `setLimit(min, max)` — 角度限位（默认 ±361 即不限位）
- `getMin() / getMax()`

### BulletConeTwist 锥扭（肩关节）

- `setData(nodeA, ox, oy) / set2Data(...)` — 单体/双体
- `setLimit(swing1, swing2, twist)` — **弧度**（Y/Z 轴摆动 + X 轴扭曲）
- `setDamping(d)` — 角阻尼，默认 0
- `enableMotor(bool) / setMaxMotorImpulse(f)` — X 轴电机（setMotorTarget 未实现，电机功能不完整）
- `setDbgDrawSize(s)` — 调试可视化大小

---

## 十三、Light 光源

`new Light()`。纯数据对象（无 sun/torch 等类型区分，统一点光模型）。

| 方法 | 说明 |
|---|---|
| `setEnabled(bool) / isEnabled()` | 开关 |
| `setPosition(x, y) / getPosition()` | 世界坐标 |
| `setColor(r, g, b)` | 颜色（无 getColor） |
| `setIntens(f) / getIntens()` | 强度 0~1 |
| `setRadius(f) / getRadius()` | 影响半径（像素） |

配合 Scene：`scene.addLight(light) / removeLight(light) / getLights() / setUseLightOverlay(bool)`；节点侧 `setUseLight(true)` 受光、`setCastShadow(true)` 遮挡。

> **状态说明**：光照罩（overlay）源码实现存在（isUseLight 节点先画→全屏乘法罩，上限 8 光源/64 遮挡 AABB），但 2026-10 实测运行时未生效，引擎侧处于半成品状态。需要 2D 光照时目前建议在 JS 层自建网格光照（参考 testgame 的 TerrariaLight 实现）。

---

## 十四、Audio 音频

`new Audio()`，基于 OpenAL。支持 WAV/OGG/MP3/FLAC。参数类型不符时**静默忽略**（不抛异常）。

| 方法 | 说明 |
|---|---|
| `playMusic(path)` | 背景音乐，**循环**播放 |
| `playMusicOne(path)` | 单曲播一次 |
| `stopMusic()` | 停止 |
| `setMusicVolume(v) / getMusicVolume()` | 音乐音量 |
| `playSound(path)` | 音效（可多实例叠加，自动清理） |
| `setSoundVolume(v) / getSoundVolume()` | 音效音量 |

---

## 十五、Storage 本地存储

`new Storage()`（KWStorage）。键值存储：桌面端在工作目录下持久化为 `kw_storage.dat`（每行 `key=value`），**构造时读取、每次写操作立即落盘**；Web 端走 localStorage，微信端走 wx StorageSync。

| 方法 | 说明 |
|---|---|
| `setItem(key, value)` | → bool 写入字符串 |
| `getItem(key)` | → string，不存在返回 `""` |
| `removeItem(key)` | 删除键 |
| `clear()` | 清空全部 |
| `contains(key)` | → bool（实现为 getItem 非空，**存空串等同于不存在**） |
| `size()` | → int 键数量 |
| `getKeys()` | → string[] 全部键 |
| `setInt(key, v) / getInt(key[, def = 0])` | 整数（内部按字符串存） |
| `setBool(key, v) / getBool(key[, def = false])` | 布尔（存 "1"/"0"；读取时**只有 "1" 为 true**） |
| `setFloat(key, v) / getFloat(key[, def = 0])` | 浮点；解析失败返回默认值 |

```js
let store = new Storage();
store.setInt("highScore", 1200);
log(store.getInt("highScore"));
```

> 每个实例持有独立内存缓存：**同时使用多个 Storage 实例会互相覆盖**（A 的写入不会进 B 的缓存，B 再写文件时会丢掉 A 的键）。推荐全局只用一个实例。

---

## 十六、Vec2 / Vec4 向量

**仅有 x/y(/z/w) 属性访问器**，无任何方法、运算符、静态成员（没有 length/normalize/dot/add 等）。

| 类 | 说明 |
|---|---|
| `Vec2` | 属性 x/y。**底层是 int，赋小数会被截断**！`new Vec2()` 忽略参数且 x/y 未初始化（垃圾值），必须先赋值再用 |
| `Vec4` | 属性 x/y/z/w（float）。构造同样忽略参数、未初始化 |
| `Vec3` | **未注册到全局**（不能 new）——所有 3D 类返回 Vec3 的 getter 实际会崩溃，见 3D 章节 |

由于属性对象每次新建，常见写法是直接解构：`let p = node.getPosition(); p.x + p.y`。

---

## 十七、动画 Tween / FrameAnim

统一模式：创建动画对象 → 配置 → `node.runAnim(anim)`。**不支持链式调用**。动画播完（或被 stop）后**引擎销毁对象，JS 包装作废**，再调任何方法抛 "animation is not available"——不要复用播完的动画对象。

### Tween 补间

```js
let t = new Tween();
t.setProp("position");        // "position"/"size"/"rotate"/"opacity"
t.setEase("easeInOut");       // "linear"/"easeIn"/"easeOut"/"easeInOut"
t.setTo(400, 300);            // 目标（vec2 属性传 x,y；rotate/opacity 传单值）
t.setDuration(0.5);           // 秒
t.setFinishCallback(() => { log("完成"); });
node.runAnim(t);
```

| 方法 | 说明 |
|---|---|
| `setProp(p)` | "position"/"size"/"rotate"/"opacity"（或整数 0-3） |
| `setEase(e)` | 缓动名（或整数 0-3） |
| `setTo(...) / setFrom(...)` | 两数字=vec2 值；单数字=float 值；也可传 Vec2 实例。setFrom 可省略（自动捕获起始状态） |
| `setDuration(sec)` | 时长秒，默认 1 |
| `setLoop(bool)` | 循环，默认 false |
| `play() / pause() / isPlaying() / isDone()` | 控制 |
| `setFinishCallback(fn)` | 播完回调，**无参** |

同属性补间互斥：对同一节点 runAnim 同属性的 Tween 会顶掉旧的。

### FrameAnim 帧动画

```js
let f = new FrameAnim();
f.setPlist("img/hero.plist");
f.setFrames("walk_", 0, 8, 3);   // 帧名 walk_000 ~ walk_007（3 位补零）
f.setFps(12);
f.setLoop(true);
node.runAnim(f);
```

| 方法 | 说明 |
|---|---|
| `setPlist(name)` | plist 图集（帧数据全局缓存） |
| `setFrames(...)` | 两种形式：`["a_0","a_1",...]` 帧名数组；或 `(prefix, start, count[, digits=2])` 便利形式 |
| `setFps(n) / getFps()` | 帧率，默认 12；周期=帧数/fps |
| `makeNames(prefix, start, count[, digits])` | → 帧名数组（注册在原型上，需实例调用） |
| setDuration/setLoop/play/pause/isPlaying/isDone/setFinishCallback | 同 Tween |

所有 FrameAnim 互斥（共享同一顶点缓冲，同时只能跑一个）。未调 setFrames 时开播自动取 plist 全部帧（按名排序）。切帧与合批兼容。

---

## 十八、网络 Http / SocketIO

### Http

`new Http()`。

| 方法 | 说明 |
|---|---|
| `get(url)` → string | **同步阻塞**，返回响应体 |
| `get(url, cb)` | `cb(body: string)`——仍阻塞 JS 线程至响应到达，仅代码组织上是回调 |
| `post(url, data)` → string | 同步 POST，data 为原始字符串 body |
| `post(url, data, cb)` | 回调形式 |

限制：回调槽与响应缓冲全局单例，**并发多请求互相覆盖**；无超时/取消/请求头。

### SocketIO（JSNetty.cpp，类名 SocketIO）

`new SocketIO()`——所有实例共享引擎级同一连接（socket.io C++ 客户端）。

| 方法 | 说明 |
|---|---|
| `initIO(appid?)` | 初始化，appid 可省略 |
| `connectIO(url, obj)` | url 服务器地址；obj 连接参数（JSON 字符串） |
| `emitMsg(event, msg)` | 发送事件（两字符串） |
| `disConnect()` | 断开 |
| `isOpened()` | → bool |
| `on(event, cb)` | `cb(data: string)`；保留事件名 "connect"/"connect_error"/"disconnect"/"reconnect" 映射生命周期 |

限制：**同名事件重复 on 时新回调不生效**（保留旧的）。

---

## 十九、3D 模块

> **注意**：3D 模块整体较粗糙，以下已知问题务必留意。

### Scene3d

`new Scene3d()`：upDate(cb(dt)) / setBg(texture) / setColor(r,g,b[,a]) / addNode/removeNode（挂 2D 节点）/ getChilds() / onPress(cb(x,y)) / onRelease / onMove / add3DNode(n) / remove3DNode(n) / addPointConstraint 等约束四件套 / getCamera()→Camera3d / getLight()→Light3d。**get3DChilds() 已坏（内部用空 FunctionTemplate，调用即崩溃）**。

### Node3d

`new Node3d()`：
- 变换：setPosition(x,y,z)（世界坐标）/ setMode(path) 加载模型 / setModelScale(s) / setRotate(x,y,z)（欧拉角，度）/ setColor(r,g,b)
- 刚体：useBoxBody() / useSphereBody() / removeBody() / setMass / setRestitution / setFriction / setSpeed(x,y,z) / setCentralForce(x,y,z) / setCentralImpulse(x,y,z)
- 角色控制器：useCapsuleShape() / setStepHeight / setJumpSpeed / setFallSpeed / setMoveSpeed(x,y,z) / setMaxSlope / onGround() / jump()
- **getPosition()/getRotate()/getSpeed() 等返回 Vec3 的 getter 会崩溃**（Vec3 未注册）；getName/setName/upDate/addNode/getNodes 等注册语句在源码中被注释，实际未实现

### Light3d

`new Light3d()`：setPosition(x,y,z)；`setUp(x,y,z)` **名不副实——实际是 setColor（灯光颜色）**，getUp() 返回的也是颜色；getPosition/getUp 有 Vec3 崩溃风险。

### Camera3d

场景实际相机用 `scene3d.getCamera()` 获取。方法：setPosition/setUp/setFront/setYaw(deg)/setPitch(deg)/processKeyboard(direction 0-3 前后左右, dt)。**getPitch() 有 bug（误返回 yaw）**；processMouseMovement 参数校验错误**不可用**；所有 get 向量有 Vec3 崩溃风险。

---

## 二十、工程组织与 ESM 模块

工程由 `.gmp` 描述，加载逻辑见 ProjectLoader.cpp / JSModule.cpp：

| gmp 字段 | 说明 |
|---|---|
| `version` | **≥ 2 启用 ES Module**（每个 js 文件独立编译执行，支持 import/export）；缺省或 <2 沿用老逻辑（按 scene/*.js → file 树 → main.js 顺序拼成一段脚本） |
| `entry` | ESM 入口文件，默认 `main.js` |

ESM 规则：
- `import "./a.js"`、`"../b.js"` 相对当前文件目录解析；`"/sub/c.js"` 相对工程根目录（gmp 所在目录）
- **只支持路径形式说明符**，不支持 npm 裸包名（`import "lodash"` 会被当作同级文件路径）
- 模块按绝对路径缓存，循环依赖安全；同一文件只编译执行一次
- 加载时把工程内 js 按相对路径读入内存；`import` 时先查内存源码（ProjectLoader::findSource），未命中再回退磁盘读取
- debug 模式（`V8Game.exe xxx.gmp debug` / `esmdebug`）对 ESM 工程同样可断点，断点可停在 main.js 首条语句

非 ESM 工程中所有文件共享同一全局作用域，**不能用 import/export 语法**。

---

## 二十一、陷阱速查表

写 JS 程序前过一遍这张表，能省大量调试时间：

| # | 陷阱 | 说明 |
|---|---|---|
| 1 | `Textrue` 拼写 | 纹理类全局名就是 Textrue（引擎拼写错误），写 Texture 报未定义 |
| 2 | `isContainPostion` 拼写 | 就是 Postion；且入参是**屏幕坐标** |
| 3 | Sprite.setTexture 不设尺寸 | 默认 size(0,0) 不可见，必须手动 setSize |
| 4 | order 越小越在上 | 想盖住别的节点要用**更小**的 order（如 UI 常用 -10） |
| 5 | 颜色是 0~1 浮点 | setColor(255,0,0) 会得到白色（越界截断） |
| 6 | Y 向下 | 重力默认 (0, 980) 即向下；粒子默认重力 (0, -98) 反而是向上飘 |
| 7 | onPress/onMove 是屏幕坐标 | 要转世界坐标需减去相机偏移（参考 testgame getUserCameraDiff 用法） |
| 8 | onMove 每帧触发 | 不是只在鼠标移动时，回调内要自己做变化检测 |
| 9 | 回调不可注销 | upDate/click/onPress 一旦注册永久生效，重复注册=覆盖 |
| 10 | 键码是 HTML 键码 | setKeyCallBack 的 key：A=65、空格=32（不是 GLFW 码） |
| 11 | click 的 type | 0=左键、1=右键（与 btn 参数相同约定） |
| 12 | Vec2 是 int | 赋小数截断；new Vec2() 不初始化，必须先赋 x/y |
| 13 | PhysicsBody 默认静态 | setMass 默认 0=静态体，不掉落 |
| 14 | setStepHeight 仅挂载前生效 | CharacterBody 进世界后改 stepHeight 需重挂 |
| 15 | 动画对象一次性 | Tween/FrameAnim 播完即作废，不可复用；FrameAnim 同时只能跑一个 |
| 16 | BulletSlider 默认锁定 | 下限 1 > 上限 -1，必须 setLowerLinLimit/setUpperLinLimit 才能滑 |
| 17 | Http 同步阻塞 | get/post 阻塞 JS 线程；并发请求互相覆盖 |
| 18 | SocketIO.on 不覆盖 | 同名事件重复注册时新回调不生效 |
| 19 | TileMap/SpineNode 坐标返回数组 | getPosition()/getSize() 返回 [x,y] 数组而非 Vec2 |
| 20 | TileMap 物理定格 | enablePhysics 后移动地图节点，碰撞不跟随 |
| 21 | initSize 首参要整数 | 第一参非整数会静默回退 800×600；第二参小数被截断 |
| 22 | 2D 光照 overlay 未生效 | 引擎 Light/setUseLightOverlay 实测无效，光照需 JS 自建 |
| 23 | 3D getter 崩溃 | 所有返回 Vec3 的 3D getter 因 Vec3 未注册会崩溃 |
| 24 | Edit 无 setText | 输入框内容只能用户键入，只有 getText |
| 25 | replaceScene 不替换 | 实际是"旋转到栈顶或压栈"，不移除原栈顶 |
| 26 | ParticleSystem 不会跟随相机 | 绑定未暴露 setUseCamera，默认屏幕空间；粒子大小由 setStartSize 控制，节点 setSize 无效 |
| 27 | ParticleSystem.upDate 不是回调 | 签名是 upDate(dt)，传函数会抛 TypeError；每帧由场景自动驱动 |
| 28 | SpineNode 构造要两参 | `new SpineNode(skeletonPath, atlasPath[, scale])`，少参/类型错直接抛异常 |
| 29 | getChilds/getNodes 丢类型 | TileMap/ParticleSystem/SpineNode 取回后是 Node 包装，专有方法不可用，需自己保留引用 |
| 30 | Storage.contains 空串陷阱 | 实现为 getItem 非空，存空字符串等于"不存在"；多实例会互相覆盖 kw_storage.dat |
| 31 | ESM 需要 version≥2 | gmp 的 `version` 不足 2 时 import/export 语法直接报错（走老拼接逻辑） |

---

## 附：典型程序骨架

```js
// main.js —— 最小可运行结构
let scene = new Scene();
scene.setColor(0.2, 0.3, 0.5);

// 世界节点
let sp = new Sprite();
sp.setTexture(game.getResource().getTexture("img/hero.png"));
sp.setSize(30, 50);
sp.setPosition(400, 300);
sp.setUseCamera(true);
sp.setOrder(-2);
scene.addNode(sp);

// 物理角色
let body = new CharacterBody();
body.setJumpSpeed(1000);
sp.setCharacterBody(body);

// 输入
let keys = {};
game.setKeyCallBack((key, action) => { keys[key] = action; });

scene.upDate((dt) => {
    if (keys[65]) body.setMoveSpeed(-200, 0);       // A
    else if (keys[68]) body.setMoveSpeed(200, 0);   // D
    else body.setMoveSpeed(0, 0);
    if (keys[87] && body.onGround()) body.jump();   // W
    scene.setCameraPosition(sp.getScenePosition().x, sp.getScenePosition().y);
});

scene.onPress((x, y, btn) => {
    if (btn === 0) log("左键 " + x + "," + y);
});

game.pushScene(scene);
game.run();
```
