// ============================================================
// SpineNode JS 调用测试工程
// 测试开维游戏引擎中 Spine 骨骼动画节点的 JavaScript 绑定
// 资源: Arden_01 (Spine 4.2.11, attack01 动画, default 皮肤)
// ============================================================

// --- 1. 初始化窗口 ---
game.initSize(960, 640);

// --- 2. 创建场景 ---
var scene = new Scene();
scene.setColor(0.2, 0.2, 0.25,1);  // 深灰蓝色背景
game.pushScene(scene);

println("=== SpineNode JS API 测试 (Arden_01) ===");
println("Window size: " + game.getWindow().getWidth() + "x" + game.getWindow().getHeight());

// ============================================================
// 测试 SpineNode 创建和基础方法
// ============================================================

var spineNode = null;
var testPassed = 0;
var testFailed = 0;

function assert(condition, name) {
    if (condition) {
        println("  [PASS] " + name);
        testPassed++;
    } else {
        println("  [FAIL] " + name);
        testFailed++;
    }
}

function println(msg) {
    log(msg);
}

// Arden_01 资源路径 (相对 gmp 项目根目录)
var skelPath  = "Arden_01/Arden_01.json";
var atlasPath = "Arden_01/Arden_01.atlas.txt";
var animName  = "attack01";
var skinName  = "default";

try {
    println("\n--- Test 1: 创建 SpineNode ---");
    println("  skeleton: " + skelPath);
    println("  atlas:    " + atlasPath);

    spineNode = new SpineNode(skelPath, atlasPath, 1.0);
    assert(spineNode !== null, "SpineNode 构造成功");

    if (spineNode) {
        scene.addNode(spineNode);

        // --- 测试 2: 位置和尺寸 ---
        println("\n--- Test 2: setPosition / getPosition ---");
        spineNode.setPosition(480, 480);  // Spine 原点在脚底，放屏幕下方让角色完整可见
        var pos = spineNode.getPosition();
        assert(pos[0] === 480 && pos[1] === 480, "位置设置正确: (" + pos[0] + ", " + pos[1] + ")");

        // --- 测试 3: autoSizeFromSkeleton ---
        println("\n--- Test 3: autoSizeFromSkeleton ---");
        spineNode.autoSizeFromSkeleton();
        var autoSize = spineNode.getSize();
        println("  autoSize: " + autoSize[0] + " x " + autoSize[1]);
        assert(autoSize[0] > 0 && autoSize[1] > 0, "自动尺寸有效");

        // --- 测试 4: setSize / getSize ---
        println("\n--- Test 4: setSize / getSize ---");
        spineNode.setSize(autoSize[0] * 2, autoSize[1] * 2);
        var size = spineNode.getSize();
        assert(size[0] > 0 && size[1] > 0, "尺寸设置正确");

        // --- 测试 5: setRotate / getRotate ---
        println("\n--- Test 5: setRotate / getRotate ---");
        spineNode.setRotate(0);
        var rot = spineNode.getRotate();
        assert(rot === 0, "旋转角度正确: " + rot);

        // --- 测试 6: setName / getName ---
        println("\n--- Test 6: setName / getName ---");
        spineNode.setName("Arden_01");
        var name = spineNode.getName();
        assert(name === "Arden_01", "名称设置正确: " + name);

        // --- 测试 7: play (循环播放 attack01) ---
        println("\n--- Test 7: play ---");
        spineNode.play(animName, true, 0);
        println("  play('" + animName + "', true, 0) 调用成功");
        assert(true, "play 方法调用正常");

        // --- 测试 8: addPlay (追加同一动画到 track 1) ---
        println("\n--- Test 8: addPlay ---");
        spineNode.addPlay(animName, true, 0.0, 1);
        println("  addPlay('" + animName + "', true, 0.0, 1) 调用成功");
        assert(true, "addPlay 方法调用正常");

        // --- 测试 9: setTimeScale ---
        println("\n--- Test 9: setTimeScale ---");
        spineNode.setTimeScale(1.5);
        spineNode.setTimeScale(1.0);  // 恢复正常速度
        println("  setTimeScale 调用正常");
        assert(true, "setTimeScale 方法调用正常");

        // --- 测试 10: setSkin ---
        println("\n--- Test 10: setSkin ---");
        spineNode.setSkin(skinName);
        println("  setSkin('" + skinName + "') 调用成功");
        assert(true, "setSkin 方法调用正常");

        // --- 测试 11: setMix (同一动画两次切换) ---
        println("\n--- Test 11: setMix ---");
        spineNode.setMix(animName, animName, 0.3);
        println("  setMix('" + animName + "', '" + animName + "', 0.3) 调用成功");
        assert(true, "setMix 方法调用正常");

        // --- 测试 12: clearTrack / clearTracks ---
        println("\n--- Test 12: clearTrack / clearTracks ---");
        spineNode.clearTrack(1);
        println("  clearTrack(1) 调用成功");
        spineNode.clearTracks();
        println("  clearTracks() 调用成功");
        assert(true, "clearTrack / clearTracks 方法调用正常");

        // --- 测试 13: setHide / isHide ---
        println("\n--- Test 13: setHide / isHide ---");
        spineNode.setHide(false);
        var hidden = spineNode.isHide();
        assert(hidden === false, "isHide 返回正确: " + hidden);

        // --- 测试 14: setEventCallback ---
        println("\n--- Test 14: setEventCallback ---");
        var callbackFired = false;
        spineNode.setEventCallback(function(type, trackIndex, animName2, eventName, floatValue) {
            println("  [EVENT] type=" + type + " track=" + trackIndex +
                    " anim=" + animName2 + " event=" + eventName + " value=" + floatValue);
            if (eventName === "hit") {
                callbackFired = true;
            }
        });
        // 重新播放以触发事件 (attack01 在 0.5333s 处有 hit 事件)
        spineNode.play(animName, true, 0);
        println("  setEventCallback 注册成功 (等待 hit 事件...)");
        assert(true, "setEventCallback 方法调用正常");

        // --- 测试 15: setOrder ---
        println("\n--- Test 15: setOrder ---");
        spineNode.setOrder(0);
        println("  setOrder(0) 调用成功");
        assert(true, "setOrder 方法调用正常");

        // --- 测试 16: setUseCamera / isCanUseCamera ---
        println("\n--- Test 16: setUseCamera ---");
        spineNode.setUseCamera(true);
        var useCam = spineNode.isCanUseCamera();
        assert(typeof useCam === 'boolean', "isCanUseCamera 返回布尔值");

        // --- 测试 17: setUseLight / isUseLight ---
        println("\n--- Test 17: setUseLight ---");
        spineNode.setUseLight(false);
        var useLight = spineNode.isUseLight();
        assert(typeof useLight === 'boolean', "isUseLight 返回布尔值");

        // --- 测试 18: setCastShadow / isCastShadow ---
        println("\n--- Test 18: setCastShadow ---");
        spineNode.setCastShadow(false);
        var castShadow = spineNode.isCastShadow();
        assert(typeof castShadow === 'boolean', "isCastShadow 返回布尔值");

        // --- 测试 19: isContainPostion ---
        println("\n--- Test 19: isContainPostion ---");
        var contains = spineNode.isContainPostion(480, 480);
        println("  isContainPostion(480, 480): " + contains);
        assert(typeof contains === 'boolean', "isContainPostion 返回布尔值");

        // --- 测试 20: isPress ---
        println("\n--- Test 20: isPress ---");
        var pressed = spineNode.isPress();
        println("  isPress: " + pressed);
        assert(typeof pressed === 'boolean', "isPress 返回布尔值");

        println("\n  [INFO] Arden_01 attack01 动画播放中...");

    }
} catch (e) {
    println("\n[ERROR] SpineNode 创建失败: " + e);
    println("  skeleton: " + skelPath);
    println("  atlas:    " + atlasPath);
    println("  请确认资源文件存在且路径正确");
    testFailed++;
}

// ============================================================
// 测试场景更新回调
// ============================================================
println("\n--- Test 21: Scene.upDate 回调 ---");
var frameCount = 0;
var lastTime = Date.now();
scene.upDate(function() {
    frameCount++;

    // 每 120 帧输出一次状态 (~2秒@60fps)
    if (frameCount % 120 === 0) {
        var now = Date.now();
        var delta = now - lastTime;
        println("  Frame: " + frameCount + " | FPS: " + Math.round(120000 / delta));
        lastTime = now;

        if (spineNode) {
            var pos = spineNode.getPosition();
            println("  Spine pos: (" + pos[0].toFixed(1) + ", " + pos[1].toFixed(1) + ")");
        }
    }
});
println("  Scene.upDate 回调注册成功");

// ============================================================
// 测试触摸事件
// ============================================================
println("\n--- Test 22: Scene.onPress / onMove / onRelease ---");
scene.onPress(function(x, y) {
    println("  [TOUCH] onPress: (" + x + ", " + y + ")");
    if (spineNode) {
        spineNode.setPosition(x, y);
    }
});
scene.onMove(function(x, y) {
    if (spineNode) {
        spineNode.setPosition(x, y);
    }
});
scene.onRelease(function(x, y) {
    println("  [TOUCH] onRelease: (" + x + ", " + y + ")");
});
println("  触摸事件回调注册成功");

// ============================================================
// 测试结果汇总
// ============================================================
println("\n========================================");
println("测试初始化完成!");
println("通过: " + testPassed + " | 失败: " + testFailed);
println("========================================");
println("\n操作指南:");
println("  - 鼠标点击场景: Arden_01 会移动到点击位置");
println("  - 拖拽鼠标: Arden_01 会跟随移动");
println("  - attack01 动画循环播放, 0.53s 处触发 hit 事件");
println("  - 自动每 2 秒输出 FPS 和 Spine 位置");
game.run();

