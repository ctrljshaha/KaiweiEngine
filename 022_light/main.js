// Light 2D 光源示例：开关、位置、颜色、强度、半径，以及与场景/节点的配合
// 注意：2D 光照罩在当前引擎中仍属半成品，运行时可能看不到效果，接口调用本身是有效的
game.init();

var scene = new Scene();
scene.setColor(0.1, 0.1, 0.1, 1); // 偏暗的背景更容易看出光照
game.pushScene(scene);

// ----------------------------------------------------------------------------------------------
// 创建光源：纯数据对象，添加到场景后参与光照计算
// ----------------------------------------------------------------------------------------------
var light = new Light();
light.setEnabled(true);           // 开关
light.setPosition(400, 300);      // 世界坐标
light.setColor(1, 0.9, 0.6);      // 颜色（0~1，无 getColor）
light.setIntens(0.8);             // 强度 0~1
light.setRadius(300);             // 影响半径（像素）
scene.addLight(light);            // 添加到场景

// 读取光源状态
log("光源开关：" + light.isEnabled());
log("光源强度：" + light.getIntens());
log("光源半径：" + light.getRadius());
var lp = light.getPosition();     // 返回 Vec2
log("光源位置：" + lp.x + "," + lp.y);

// ----------------------------------------------------------------------------------------------
// 场景光照总开关与光源列表
// ----------------------------------------------------------------------------------------------
scene.setUseLightOverlay(true);   // 开启光照罩
log("是否开启光照罩：" + scene.isUseLightOverlay());
log("场景光源数量：" + scene.getLights().length);

// ----------------------------------------------------------------------------------------------
// 节点侧：受光与遮挡投影
// ----------------------------------------------------------------------------------------------
var sp = new Sprite();
sp.setTexture(game.getResource().getTexture("img/box.png"));
sp.setSize(80, 80);
sp.setPosition(400, 300);
sp.setUseLight(true);             // 受光
sp.setCastShadow(true);           // 遮挡光源，产生阴影
scene.addNode(sp);

log("节点是否受光：" + sp.isUseLight());
log("节点是否投影：" + sp.isCastShadow());

// ----------------------------------------------------------------------------------------------
// 鼠标移动跟随：光源位置跟随鼠标（onMove 每帧都会回调，携带当前鼠标位置）
// ----------------------------------------------------------------------------------------------
scene.onMove((x, y) => {
    light.setPosition(x, y);
});

// 关闭与移除
// light.setEnabled(false);       // 关闭光源
// scene.removeLight(light);      // 从场景移除

game.run();

