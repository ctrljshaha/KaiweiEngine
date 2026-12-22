// TileMap 瓦片地图示例：图集、地图数据、单格读写、物理碰撞
game.init();

var scene = new Scene();
scene.setColor(0.2, 0.2, 0.2, 1);
game.pushScene(scene);

// ----------------------------------------------------------------------------------------------
// 创建地图：图集路径、单瓦片宽高、图集列数/行数
// ----------------------------------------------------------------------------------------------
var map = new TileMap();
map.setTileSet("img/terrain_atlas.png", 40, 40, 3, 3);

// 地图数据：行优先 data[row][col]，瓦片 id 从 1 开始（0 或负数表示空格）
map.setMapData([
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 2, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
]);

map.setUseCamera(true);   // 世界空间，随相机移动
map.setOrder(-2);         // 数值小的显示在上层
scene.addNode(map);

// ----------------------------------------------------------------------------------------------
// 读取地图信息
// ----------------------------------------------------------------------------------------------
log("地图格数：" + map.getMapCols() + " x " + map.getMapRows());   // 5 x 5
log("瓦片尺寸：" + map.getTileWidth() + " x " + map.getTileHeight()); // 40 x 40

// 注意：TileMap 的 getPosition()/getSize() 返回 [x, y] 数组，不是 Vec2
var mapPos = map.getPosition();
var mapSize = map.getSize();
log("地图位置：" + mapPos[0] + "," + mapPos[1]);
log("地图尺寸：" + mapSize[0] + "x" + mapSize[1]);

// ----------------------------------------------------------------------------------------------
// 单格读写：(col, row) 从 0 开始，id 对应图集中的格子
// ----------------------------------------------------------------------------------------------
log("(2,2) 瓦片 ID：" + map.getTileData(2, 2));
map.setTileData(2, 2, 3);                  // 把中心格改成 id=3 的瓦片（自动重建网格）
log("修改后 (2,2) 瓦片 ID：" + map.getTileData(2, 2));

// ----------------------------------------------------------------------------------------------
// 物理碰撞：为所有非空瓦片创建静态碰撞体（碰撞定格于调用时刻）
// ----------------------------------------------------------------------------------------------
map.enablePhysics(scene);
// map.disablePhysics(scene); // 需要移除全部碰撞体时调用

// ----------------------------------------------------------------------------------------------
// 用鼠标点击把格子改成草地块（id=1）
// 命中测试用屏幕坐标，这里直接使用 onPress 的 x/y
// ----------------------------------------------------------------------------------------------
scene.onPress((x, y) => {
    if (!map.isContainPostion(x, y)) return; // 点击点不在瓦片地图范围内则忽略
    var col = Math.floor(x / map.getTileWidth());
    var row = Math.floor(y / map.getTileHeight());
    map.setTileData(col, row, 1);
});

// ----------------------------------------------------------------------------------------------
// 文档补充演示：TileMap 沿用的节点方法
// ----------------------------------------------------------------------------------------------

// 位置：getPosition() 返回 [x, y] 数组（不是 Vec2），演示后还原，避免影响上面的点击命中
var mapOrigin = map.getPosition();             // [x, y]
map.setPosition(0, 300);                       // 左上角坐标，Y 向下为正
log("移动后位置：" + map.getPosition()[0] + "," + map.getPosition()[1]);
map.setPosition(mapOrigin[0], mapOrigin[1]);   // 还原原位置

// 尺寸：getSize() 同样返回 [w, h] 数组（不是 Vec2）
var mapOldSize = map.getSize();                // 列数×瓦片宽、行数×瓦片高自动算出
map.setSize(mapOldSize[0], mapOldSize[1]);     // 一般无需手动设置，这里按原尺寸演示一次
log("节点尺寸：" + map.getSize()[0] + "x" + map.getSize()[1]);

// 名称与显隐
map.setName("level1");
log("名称：" + map.getName());
map.setHide(true);
log("是否隐藏：" + map.isHide());               // true
map.setHide(false);

// 是否被按住：由 onPress/onRelease 驱动，这里只查询当前状态
log("地图是否被按住：" + map.isPress());

// 相机 / 光照 / 阴影开关（setUseCamera 与 setOrder 已在上文设置过，这里只读相机的状态）
log("是否使用相机：" + map.isCanUseCamera());
map.setUseLight(true);
log("是否接受光照：" + map.isUseLight());
map.setCastShadow(true);
log("是否投射阴影：" + map.isCastShadow());
map.setUseLight(false);
map.setCastShadow(false);

// 物理刚体：新建 → 挂载 → 取回 → 移除
var groundBody = new PhysicsBody();
groundBody.setShapeBox();
groundBody.setMass(0);                         // 0 表示静态体
groundBody.setFriction(0.9);
map.setPhysicsBody(groundBody);                // 挂载到地图节点
var gotBody = map.getPhysicsBody();            // 取回刚体，未挂载返回 null
log("刚体是否挂载：" + (gotBody != null));
map.removePhysicsBody();                       // 移除并销毁刚体

// 角色控制器：同样新建 → 挂载 → 取回 → 移除
var heroBody = new CharacterBody();
heroBody.setJumpSpeed(1200);
heroBody.setMaxSlope(60);
map.setCharacterBody(heroBody);
var gotChar = map.getCharacterBody();
log("角色控制器是否挂载：" + (gotChar != null));
map.removeCharacterBody();

// 动画：先 new Tween() 配置位置补间，再 runAnim 播放，最后 stopAnim / stopAllAnims
var moveTween = new Tween();
moveTween.setProp("position");                 // 补间 position 属性
moveTween.setTo(0, 0);                         // 目标位置
moveTween.setDuration(0.5);                    // 时长 0.5 秒
moveTween.setLoop(true);                       // 循环播放才会长期存在，便于随后停止
map.runAnim(moveTween);                        // 播放动画
map.stopAnim(moveTween);                       // 停止该动画
map.stopAllAnims();                            // 停止节点上所有动画

// 注意：TileMap 只复制了 Node 的部分方法，没有 setRotate / setColor / upDate /
// addNode / removeNode / getNodes / click，需要这些能力请改用 Sprite 等完整节点

game.run();

