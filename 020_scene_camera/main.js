// Scene 相机示例：相机位置、自动移动速度、缩放
game.init();

var scene = new Scene();
scene.setColor(0.2, 0.3, 0.5, 1); // 背景色（0~1）
game.pushScene(scene);

// 世界内物体：setUseCamera(true) 才会随相机移动和缩放
var player = new Sprite();
player.setTexture(game.getResource().getTexture("img/hero.png"));
player.setSize(40, 60);
player.setPosition(400, 300);
player.setUseCamera(true);
scene.addNode(player);

// ----------------------------------------------------------------------------------------------
// 相机位置：视口中心对应的世界坐标
// ----------------------------------------------------------------------------------------------
scene.setCameraPosition(400, 300);          // 相机对准玩家
var cam = scene.getCameraPosition();        // 返回 Vec2
log("相机位置：" + cam.x + "," + cam.y);

// ----------------------------------------------------------------------------------------------
// 相机自动移动速度：每秒移动的世界像素
// ----------------------------------------------------------------------------------------------
scene.setCameraSpeed(20, 0);                // 相机每秒向右移动 20 像素
var camSpeed = scene.getCameraSpeed();      // 返回 Vec2
log("相机速度：" + camSpeed.x + "," + camSpeed.y);
scene.setCameraSpeed(0, 0);                 // 停止自动移动

// ----------------------------------------------------------------------------------------------
// 相机缩放：z 越大视野越大（物体越小），z 小于 1 时放大
// ----------------------------------------------------------------------------------------------
scene.setZoom(1);                           // 原始大小
log("当前缩放：" + scene.getZoom());
scene.setZoom(1.5);                         // 视野变大，物体变小
scene.setZoom(0.2);                         // 视野变小，物体放大

// ----------------------------------------------------------------------------------------------
// 键盘控制相机移动（A/D/W/S 每次移动 5 像素）
// ----------------------------------------------------------------------------------------------
game.setKeyCallBack((key, action) => {
    var pos = scene.getCameraPosition();
    if (key == 65)      scene.setCameraPosition(pos.x - 5, pos.y); // A 左移
    else if (key == 68) scene.setCameraPosition(pos.x + 5, pos.y); // D 右移
    else if (key == 87) scene.setCameraPosition(pos.x, pos.y - 5); // W 上移
    else if (key == 83) scene.setCameraPosition(pos.x, pos.y + 5); // S 下移
});

// ----------------------------------------------------------------------------------------------
// 相机跟随：每帧把相机中心设置为玩家所在的世界坐标
// ----------------------------------------------------------------------------------------------
scene.upDate((dt) => {
    var p = player.getScenePosition();      // 节点的世界坐标（Vec2）
    scene.setCameraPosition(p.x, p.y);
});

game.run();
 