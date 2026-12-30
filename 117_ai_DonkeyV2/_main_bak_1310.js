/**
 * 《抬驴》· 开维游戏引擎（KaiweiEngine）V2 重制版
 * 水墨剪纸风 Spine 骨骼 + 66 秒纯播放时间轴 + 完整故事旁白 + 民乐 BGM + 物理断木片
 * 纯视频，无交互；只使用 KaiweiEngine-api.md / KaiweiEngine-example.md 中已出现的 API
 */

// ==================== 引擎初始化（固定模板） ====================
var system = game.getSystemName();
var webOS = game.getOS();
var webDeviceType = game.getDeviceType();
var webDpr = game.getDpr();
var w, h;
var window;
var screenType;

if (system == "WINDOWS")
    game.init();
else if (system == "WEIXIN")
    game.initSize(canvas.width, canvas.height);
else if (system == "WEB") {
    if (webDeviceType == "PC")
        game.init();
    else if (webDeviceType == "Phone" || webDeviceType == "Pad")
        game.initSize(canvas.width / webDpr, canvas.height / webDpr);
}

window = game.getWindow();
w = window.getWidth();
h = window.getHeight();
screenType = (w > h) ? "Landscape" : "Portrait";
game.setFPS(60);
window.setTitle("抬驴 · 致敬上海美术电影制片厂");

// ==================== 舞台与常量 ====================
var TS = 1.5;          // 全局节奏系数：整片（画面/字幕/配音触发）放慢 1.5 倍
var DURATION = 79.0;
var STAGE_W = 800, STAGE_H = 600;
var GROUND_Y = 478;      // 路面
var BRIDGE_Y = 470;      // 桥面
var WATER_Y = 512;       // 水面线
var RIVER_X = 505;       // 河左岸
var BRIDGE_LEFT = 482;   // bridge.png 左上角
var BRIDGE_TOP = 398;    // 72px 处为桥面 → 470

var scaleX = w / STAGE_W;
var scaleY = h / STAGE_H;
var stageScale = Math.min(scaleX, scaleY);
var ox = (w - STAGE_W * stageScale) / 2;
var oy = (h - STAGE_H * stageScale) / 2;
function X(v) { return ox + v * stageScale; }
function Y(v) { return oy + v * stageScale; }
function S(v) { return v * stageScale; }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
function fadeInOut(t, a, b, fin, fout) {
    if (t <= a || t >= b) return 0;
    return Math.min(clamp((t - a) / fin, 0, 1), clamp((b - t) / fout, 0, 1));
}

// ==================== 资源与场景 ====================
var res = game.getResource();
var audio = new Audio();
audio.setMusicVolume(0.42);
audio.setSoundVolume(0.72);

var scene = new Scene();
scene.setColor(0.955, 0.93, 0.87, 1);
game.pushScene(scene);

// 太阳点光源（参考引擎 Light 类；引擎文档标注 2D 光照罩为半成品，发光观感由下方光晕/光柱精灵稳定呈现）
var sunLight = null;
try {
    sunLight = new Light();
    sunLight.setPosition(X(668), Y(92));
    sunLight.setColor(1.0, 0.86, 0.62);
    sunLight.setIntens(0.85);
    sunLight.setRadius(S(300));
    sunLight.setEnabled(true);
    scene.addLight(sunLight);
} catch (e) {
    sunLight = null;
}

var tex = {
    sky: res.getTexture("img/bg_sky.png"),
    mid: res.getTexture("img/bg_mid.png"),
    fg: res.getTexture("img/bg_fg.png"),
    cloudA: res.getTexture("img/cloud_a.png"),
    cloudB: res.getTexture("img/cloud_b.png"),
    bird: res.getTexture("img/bird.png"),
    bridge: res.getTexture("img/bridge.png"),
    bridgeBroken: res.getTexture("img/bridge_broken.png"),
    pole: res.getTexture("img/pole.png"),
    chip: res.getTexture("img/pole_chip.png"),
    shadow: res.getTexture("img/shadow.png"),
    dust: res.getTexture("img/dust.png"),
    leaf: res.getTexture("img/leaf.png"),
    splash: res.getTexture("img/splash.png"),
    ripple: res.getTexture("img/ripple.png"),
    waterOver: res.getTexture("img/water_over.png"),
    passerA: res.getTexture("img/passer_a.png"),
    passerB: res.getTexture("img/passer_b_r.png"),
    seal: res.getTexture("img/seal.png"),
    sunGlow: res.getTexture("img/sun_glow.png"),
    sunRays: res.getTexture("img/sun_rays.png"),
    waterStreak: res.getTexture("img/water_streak.png"),
    willow1: res.getTexture("img/willow_1.png"),
    willow2: res.getTexture("img/willow_2.png"),
    willow3: res.getTexture("img/willow_3.png")
};
var WILLOW_X = [16, 62, 112];

// ==================== 背景层 ====================
var sky = new Sprite();
sky.setTexture(tex.sky);
sky.setSize(S(800), S(600));
sky.setPosition(X(0), Y(0));
scene.addNode(sky);

// 太阳发光：呼吸光晕 + 慢转光柱
var sunGlow = new Sprite();
sunGlow.setTexture(tex.sunGlow);
sunGlow.setSize(S(300), S(300));
sunGlow.setPosition(X(668 - 150), Y(92 - 150));
sunGlow.setColor(1.0, 0.96, 0.86, 0.72);
scene.addNode(sunGlow);
var sunRays = new Sprite();
sunRays.setTexture(tex.sunRays);
sunRays.setSize(S(420), S(420));
sunRays.setRotatePosition(S(210), S(210)); // 枢轴放在光柱中心 = 太阳圆心，绕太阳居中旋转
sunRays.setPosition(X(668 - 210), Y(92 - 210));
sunRays.setColor(1.0, 0.95, 0.82, 0.55);
scene.addNode(sunRays);

// 云
var cloudA = new Sprite();
cloudA.setTexture(tex.cloudA);
cloudA.setSize(S(240), S(72));
cloudA.setPosition(X(60), Y(78));
cloudA.setColor(1, 1, 1, 0.85);
scene.addNode(cloudA);
var cloudB = new Sprite();
cloudB.setTexture(tex.cloudB);
cloudB.setSize(S(160), S(56));
cloudB.setPosition(X(430), Y(150));
cloudB.setColor(1, 1, 1, 0.8);
scene.addNode(cloudB);
var cloudC = new Sprite();
cloudC.setTexture(tex.cloudA);
cloudC.setSize(S(150), S(45));
cloudC.setPosition(X(300), Y(38));
cloudC.setColor(1, 1, 1, 0.55);
scene.addNode(cloudC);

// 飞鸟
var birds = [];
for (var bi = 0; bi < 3; bi++) {
    var bd = new Sprite();
    bd.setTexture(tex.bird);
    bd.setSize(S(24), S(12));
    bd.setPosition(X(360 + bi * 60), Y(120 + bi * 24));
    scene.addNode(bd);
    birds.push({ node: bd, x: 360 + bi * 60, y: 120 + bi * 24, sp: 9 + bi * 3, ph: bi * 1.7 });
}

var mid = new Sprite();
mid.setTexture(tex.mid);
mid.setSize(S(800), S(600));
mid.setPosition(X(0), Y(0));
scene.addNode(mid);

// 垂柳枝条（3 条独立图层，随风摆动）
var willows = [];
for (var wi = 0; wi < 3; wi++) {
    var ws = new Sprite();
    ws.setTexture(wi === 0 ? tex.willow1 : (wi === 1 ? tex.willow2 : tex.willow3));
    ws.setSize(S(76), S(152));
    ws.setRotatePosition(S(38), 0); // 枢轴在枝条顶端中点
    ws.setPosition(X(WILLOW_X[wi]), Y(280));
    scene.addNode(ws);
    willows.push({ node: ws, x: WILLOW_X[wi], ph: wi * 2.1 });
}

// 河面流光（自右向左漂移，表现水在流动）
var streaks = [];
for (var ki = 0; ki < 18; ki++) {
    var stn = new Sprite();
    stn.setTexture(tex.waterStreak);
    var skY = 486 + Math.random() * 108;
    var skW = 26 + (skY - 486) * 0.42 + Math.random() * 16;
    stn.setSize(S(skW), S(Math.max(5, skW * 0.12)));
    stn.setPosition(X(500 + Math.random() * 300), Y(skY));
    stn.setColor(1, 1, 1, 0.5);
    scene.addNode(stn);
    streaks.push({ node: stn, x: 500 + Math.random() * 300, y: skY, w: skW, sp: 18 + Math.random() * 26, ph: Math.random() * 6.28, fr: 1.1 + Math.random() * 1.6 });
}

// 木桥（好 / 断）
var bridge = new Sprite();
bridge.setTexture(tex.bridge);
bridge.setSize(S(300), S(108));
bridge.setPosition(X(BRIDGE_LEFT), Y(BRIDGE_TOP));
scene.addNode(bridge);
var bridgeBroken = new Sprite();
bridgeBroken.setTexture(tex.bridgeBroken);
bridgeBroken.setSize(S(300), S(108));
bridgeBroken.setPosition(X(BRIDGE_LEFT), Y(BRIDGE_TOP));
bridgeBroken.setHide(true);
scene.addNode(bridgeBroken);

// 扁担（在人物身后）
var pole = new Sprite();
pole.setTexture(tex.pole);
pole.setSize(S(260), S(10));
pole.setPosition(X(0), Y(0));
pole.setHide(true);
scene.addNode(pole);

// 影子
function makeShadow() {
    var sp = new Sprite();
    sp.setTexture(tex.shadow);
    sp.setSize(S(96), S(26));
    sp.setPosition(X(0), Y(0));
    scene.addNode(sp);
    return sp;
}
var shadowF = makeShadow(), shadowS = makeShadow(), shadowD = makeShadow();

// 静态碰撞地面（隐藏刚体）：地面 + 河底水面
var floorBody = new Node();
floorBody.setPosition(X(0), Y(GROUND_Y));
floorBody.setSize(S(800), S(16));
floorBody.setColor(0, 0, 0, 0);
var fbPhy = new PhysicsBody();
fbPhy.setShapeBox();
fbPhy.setMass(0);
fbPhy.setFriction(0.85);
fbPhy.setRestitution(0.05);
floorBody.setPhysicsBody(fbPhy);
scene.addNode(floorBody);
var waterFloor = new Node();
waterFloor.setPosition(X(505), Y(524));
waterFloor.setSize(S(295), S(16));
waterFloor.setColor(0, 0, 0, 0);
var wfPhy = new PhysicsBody();
wfPhy.setShapeBox();
wfPhy.setMass(0);
wfPhy.setFriction(0.9);
wfPhy.setRestitution(0.02);
waterFloor.setPhysicsBody(wfPhy);
scene.addNode(waterFloor);

// ==================== Spine 角色 ====================
var father = null, son = null, donkey = null;
var fatherAnim = "", sonAnim = "", donkeyAnim = "";
try {
    father = new SpineNode("spine/father.json", "spine/father.atlas.txt", stageScale);
    son = new SpineNode("spine/son.json", "spine/son.atlas.txt", stageScale);
    donkey = new SpineNode("spine/donkey.json", "spine/donkey.atlas.txt", stageScale);
    scene.addNode(donkey);
    scene.addNode(father);
    scene.addNode(son);
    father.play("idle", true, 0); fatherAnim = "idle";
    son.play("idle", true, 0); sonAnim = "idle";
    donkey.play("idle", true, 0); donkeyAnim = "idle";
    father.setMix("idle", "walk", 0.14); father.setMix("walk", "carry", 0.14);
    father.setMix("sit", "sitTalk", 0.12); father.setMix("sit", "sitShock", 0.12);
    son.setMix("idle", "walk", 0.12); son.setMix("walk", "carry", 0.12);
    son.setMix("sit", "sitShock", 0.12);
    donkey.setMix("walk", "struggle", 0.12); donkey.setMix("struggle", "fall", 0.1); donkey.setMix("idle", "tied", 0.14); donkey.setMix("tied", "fall", 0.1);
    // 骨骼动画同步放慢，与整体节奏保持一致
    father.setTimeScale(1 / TS); son.setTimeScale(1 / TS); donkey.setTimeScale(1 / TS);
} catch (e) {
    log("Spine 加载失败: " + e);
}
function playAnim(sp, name, who) {
    if (!sp) return;
    var cur = who === "father" ? fatherAnim : (who === "son" ? sonAnim : donkeyAnim);
    if (cur === name) return;
    sp.play(name, true, 0);
    if (who === "father") fatherAnim = name;
    else if (who === "son") sonAnim = name;
    else donkeyAnim = name;
}
function setSpine(sp, x, y) { if (sp) sp.setPosition(X(x), Y(y)); }

// 水面覆盖层（在角色之上，制造落水半沉）
var waterOver = new Sprite();
waterOver.setTexture(tex.waterOver);
waterOver.setSize(S(296), S(88));
waterOver.setPosition(X(RIVER_X), Y(WATER_Y));
scene.addNode(waterOver);

// 路人（剪纸小人贴图）
var passerA = new Sprite();
passerA.setTexture(tex.passerA);
passerA.setSize(S(76), S(150));
passerA.setPosition(X(900), Y(GROUND_Y - 148));
passerA.setHide(true);
scene.addNode(passerA);
var passerB = new Sprite();
passerB.setTexture(tex.passerB);
passerB.setSize(S(76), S(150));
passerB.setPosition(X(-200), Y(GROUND_Y - 148));
passerB.setHide(true);
scene.addNode(passerB);

// ==================== 物理断木片 ====================
var chips = [];
function spawnChips(cx, cy) {
    for (var i = 0; i < 3; i++) {
        var chip = new Sprite();
        chip.setTexture(tex.chip);
        chip.setSize(S(46), S(13));
        chip.setPosition(X(cx + (i - 1) * 10), Y(cy - i * 6));
        var cb = new PhysicsBody();
        cb.setShapeBox();
        cb.setMass(1);
        cb.setRestitution(0.35);
        cb.setFriction(0.6);
        chip.setPhysicsBody(cb);
        scene.addNode(chip);
        var hb = chip.getPhysicsBody();
        if (hb) {
            hb.setVelocity((i === 1 ? -30 : (i === 0 ? -130 : 140)) * stageScale, (-190 - i * 30) * stageScale);
            hb.activate();
        }
        chips.push(chip);
    }
}
function clearChips() {
    for (var i = 0; i < chips.length; i++) {
        if (chips[i].removePhysicsBody) chips[i].removePhysicsBody();
        scene.removeNode(chips[i]);
    }
    chips = [];
}

// ==================== 粒子池（水花 / 尘土 / 涟漪 / 落叶） ====================
var splashes = [];
for (var si = 0; si < 30; si++) {
    var spn = new Sprite();
    spn.setTexture(tex.splash);
    spn.setSize(S(12), S(12));
    spn.setPosition(X(0), Y(0));
    spn.setHide(true);
    scene.addNode(spn);
    splashes.push({ node: spn, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 12, active: false });
}
function burstSplash(cx, cy, n, power) {
    var made = 0;
    for (var i = 0; i < splashes.length && made < n; i++) {
        var p = splashes[i];
        if (p.active) continue;
        var ang = -Math.PI * (0.12 + Math.random() * 0.76);
        var spd = (60 + Math.random() * 150) * (power || 1);
        p.x = cx + (Math.random() - 0.5) * 24;
        p.y = cy + (Math.random() - 0.5) * 8;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd * 1.35;
        p.max = 0.55 + Math.random() * 0.55;
        p.life = p.max;
        p.size = 7 + Math.random() * 11;
        p.active = true;
        p.node.setHide(false);
        made++;
    }
}
var dusts = [];
for (var di = 0; di < 18; di++) {
    var dn = new Sprite();
    dn.setTexture(tex.dust);
    dn.setSize(S(18), S(18));
    dn.setPosition(X(0), Y(0));
    dn.setHide(true);
    scene.addNode(dn);
    dusts.push({ node: dn, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 16, active: false });
}
function puffDust(cx, cy, n, spread) {
    var made = 0;
    for (var i = 0; i < dusts.length && made < n; i++) {
        var p = dusts[i];
        if (p.active) continue;
        p.x = cx + (Math.random() - 0.5) * 26;
        p.y = cy - 4 + (Math.random() - 0.5) * 6;
        p.vx = (Math.random() - 0.5) * (spread || 26) - 12;
        p.vy = -8 - Math.random() * 18;
        p.max = 0.5 + Math.random() * 0.45;
        p.life = p.max;
        p.size = 12 + Math.random() * 14;
        p.active = true;
        p.node.setHide(false);
        made++;
    }
}
var ripples = [];
function spawnRipple(cx, cy, w0, w1) {
    var sp = new Sprite();
    sp.setTexture(tex.ripple);
    sp.setSize(S(w0), S(w0 * 0.32));
    sp.setPosition(X(cx - w0 / 2), Y(cy - w0 * 0.16));
    sp.setColor(1, 1, 1, 0.9);
    scene.addNode(sp);
    ripples.push({ node: sp, cx: cx, cy: cy, t: 0, dur: 1.5, w0: w0, w1: w1 || 150 });
}
var leaves = [];
for (var li = 0; li < 7; li++) {
    var ln = new Sprite();
    ln.setTexture(tex.leaf);
    ln.setSize(S(16), S(10));
    ln.setRotatePosition(S(8), S(5));
    ln.setPosition(X(0), Y(0));
    scene.addNode(ln);
    leaves.push({ node: ln, x: Math.random() * 820, y: 120 + Math.random() * 260, sp: 22 + Math.random() * 26, ph: Math.random() * 6, sw: 14 + Math.random() * 20 });
}

// 前景层（草石 + 暗角）
var fg = new Sprite();
fg.setTexture(tex.fg);
fg.setSize(S(800), S(600));
fg.setPosition(X(0), Y(0));
scene.addNode(fg);

// ==================== 物理断木片（在角色之上） ====================
// （chips 在 spawnChips 时动态加入场景，保证绘制在角色上层）

// ==================== UI 文本层 ====================
// 旁白条：放在画面底部居中，浅米色半透明底（不挡画面），宽度按文字实际宽度自适应
var NAR_Y = 540;        // 底栏顶边 y
var NAR_H = 44;         // 底栏高
// 每句旁白文字在 font/st.ttf 19px 下的像素宽度（0 表示对话句，不用旁白条）
var NAR_W = [456, 0, 0, 0, 0, 0, 247, 266, 266, 247, 228, 323, 0, 323, 342, 323];
var narBg = new Node();
narBg.setSize(S(500), S(NAR_H));
narBg.setPosition(X(150), Y(NAR_Y));
narBg.setColor(0.985, 0.955, 0.895, 0.62);
narBg.setHide(true);
scene.addNode(narBg);
var narAccent = new Node();
narAccent.setSize(S(5), S(NAR_H));
narAccent.setPosition(X(150), Y(NAR_Y));
narAccent.setColor(0.78, 0.55, 0.28, 0.85);
narAccent.setHide(true);
scene.addNode(narAccent);
var narLabel = new Label();
narLabel.setFont("font/st.ttf", 19);
narLabel.setSize(S(460), S(34));
narLabel.setPosition(X(168), Y(NAR_Y + 5));
narLabel.setColor(0, 0, 0, 0);
narLabel.setTextColor(0.21, 0.16, 0.12, 1);
narLabel.setHide(true);
scene.addNode(narLabel);

// 对话气泡
var dlgShadow = new Node();
dlgShadow.setSize(S(326), S(46));
dlgShadow.setColor(0.1, 0.08, 0.06, 0.28);
dlgShadow.setHide(true);
scene.addNode(dlgShadow);
var dlgBg = new Node();
dlgBg.setSize(S(326), S(46));
dlgBg.setColor(0.985, 0.955, 0.875, 0.97);
dlgBg.setHide(true);
scene.addNode(dlgBg);
var dlgLine = new Node();
dlgLine.setSize(S(4), S(46));
dlgLine.setColor(0.72, 0.36, 0.24, 0.95);
dlgLine.setHide(true);
scene.addNode(dlgLine);
var dlgLabel = new Label();
dlgLabel.setFont("font/st.ttf", 16);
dlgLabel.setSize(S(300), S(38));
dlgLabel.setColor(0, 0, 0, 0);
dlgLabel.setTextColor(0.18, 0.15, 0.12, 1);
dlgLabel.setHide(true);
scene.addNode(dlgLabel);

// 片头题字
var titleObj = new Label();
titleObj.setFont("font/simhei.ttf", 66);
titleObj.setText("抬  驴");
titleObj.setSize(S(420), S(96));
titleObj.setPosition(X(190), Y(82));
titleObj.setColor(0, 0, 0, 0);
titleObj.setTextColor(0.17, 0.14, 0.11, 0);
scene.addNode(titleObj);
var titleSub = new Label();
titleSub.setFont("font/st.ttf", 17);
titleSub.setText("水墨剪纸动画  ·  致敬上海美术电影制片厂");
titleSub.setSize(S(560), S(32));
titleSub.setPosition(X(120), Y(180));
titleSub.setColor(0, 0, 0, 0);
titleSub.setTextColor(0.34, 0.28, 0.22, 0);
scene.addNode(titleSub);
var titleSub2 = new Label();
titleSub2.setFont("font/st.ttf", 14);
titleSub2.setText("开维游戏引擎制作  代码短剧");
titleSub2.setSize(S(360), S(26));
titleSub2.setPosition(X(232), Y(213));
titleSub2.setColor(0, 0, 0, 0);
titleSub2.setTextColor(0.46, 0.40, 0.33, 0);
scene.addNode(titleSub2);
var seal = new Sprite();
seal.setTexture(tex.seal);
seal.setSize(S(54), S(54));
seal.setPosition(X(506), Y(98));
seal.setColor(1, 1, 1, 0);
scene.addNode(seal);

// 片尾题字
var endTitle = new Label();
endTitle.setFont("font/simhei.ttf", 58);
endTitle.setText("抬  驴");
endTitle.setSize(S(380), S(86));
endTitle.setPosition(X(210), Y(168));
endTitle.setColor(0, 0, 0, 0);
endTitle.setTextColor(0.17, 0.14, 0.11, 0);
endTitle.setHide(true);
scene.addNode(endTitle);
var endSub = new Label();
endSub.setFont("font/st.ttf", 16);
endSub.setText("致 敬 上 海 美 术 电 影 制 片 厂");
endSub.setSize(S(460), S(30));
endSub.setPosition(X(170), Y(258));
endSub.setColor(0, 0, 0, 0);
endSub.setTextColor(0.36, 0.30, 0.24, 0);
endSub.setHide(true);
scene.addNode(endSub);
var endSeal = new Sprite();
endSeal.setTexture(tex.seal);
endSeal.setSize(S(48), S(48));
endSeal.setPosition(X(404), Y(212));
endSeal.setColor(1, 1, 1, 0);
endSeal.setHide(true);
scene.addNode(endSeal);

// 闪白层（断桥瞬间）
var flash = new Node();
flash.setSize(S(800), S(600));
flash.setPosition(X(0), Y(0));
flash.setColor(1, 0.97, 0.9, 0);
scene.addNode(flash);

// ==================== 台词 / 音效时刻表 ====================
var LINES = [
    { t0: 3.00, t1: 10.02, kind: "nar", f: "sound/voice/v01.wav", vd: 6.72, text: "从前，父子俩赶着一头驴进城。父亲骑驴，儿子牵缰。" },
    { t0: 10.70, t1: 13.00, kind: "dlg", who: "路人甲", x: 560, y: 246, f: "sound/voice/v02.wav", vd: 2.24, text: "当爹的骑驴，让娃走路？" },
    { t0: 13.30, t1: 16.10, kind: "dlg", who: "父亲", x: 292, y: 196, f: "sound/voice/v03.wav", vd: 2.56, text: "说得对，让娃骑吧。" },
    { t0: 19.35, t1: 22.03, kind: "dlg", who: "路人乙", x: 168, y: 246, f: "sound/voice/v04.wav", vd: 2.38, text: "儿子骑驴，老爹跟着跑？" },
    { t0: 22.30, t1: 25.20, kind: "dlg", who: "父亲", x: 330, y: 246, f: "sound/voice/v05.wav", vd: 2.70, text: "这也不是，那也不是……" },
    { t0: 27.00, t1: 29.45, kind: "dlg", who: "儿子", x: 520, y: 236, f: "sound/voice/v06.wav", vd: 2.18, text: "爹，要不咱俩抬着它走吧？" },
    { t0: 29.70, t1: 33.00, kind: "nar", f: "sound/voice/v07.wav", vd: 3.00, text: "没了主意，干脆把驴抬起来！" },
    { t0: 34.20, t1: 37.52, kind: "nar", f: "sound/voice/v08.wav", vd: 3.02, text: "父子俩一前一后，抬着驴赶路。" },
    { t0: 38.50, t1: 42.15, kind: "nar", f: "sound/voice/v09.wav", vd: 3.35, text: "有人笑他们傻，有人夸他们孝。" },
    { t0: 43.30, t1: 46.45, kind: "nar", f: "sound/voice/v10.wav", vd: 2.85, text: "河边一座独木桥，又窄又晃。" },
    { t0: 47.20, t1: 50.22, kind: "nar", f: "sound/voice/v11.wav", vd: 2.72, text: "扁担咯吱响，驴儿直扑腾。" },
    { t0: 51.00, t1: 55.70, kind: "nar", f: "sound/voice/v12.wav", vd: 4.40, text: "咔嚓一声，扁担断了！驴儿落进河里。" },
    { t0: 56.40, t1: 59.65, kind: "dlg", who: "父亲", x: 432, y: 246, f: "sound/voice/v13.wav", vd: 2.99, text: "唉，都怪咱们没主见！" },
    { t0: 59.90, t1: 64.95, kind: "nar", f: "sound/voice/v14.wav", vd: 4.75, text: "父子面面相觑。驴儿却已沉进了河底。" },
    { t0: 67.40, t1: 71.63, kind: "nar", f: "sound/voice/v15.wav", vd: 3.93, text: "听人议论，自己没主意，连驴也留不住。" },
    { t0: 72.50, t1: 76.80, kind: "nar", f: "sound/voice/v16.wav", vd: 4.00, text: "凡事须有主见，不然连驴也抬不回家。" }
];
var SFX = [
    { t: 0.2,   f: "sound/gong.wav" },
    { t: 17.9,  f: "sound/chime.wav" },
    { t: 26.3,  f: "sound/donkey.wav" },
    { t: 30.8,  f: "sound/whoosh.wav" },
    { t: 32.95, f: "sound/chime.wav" },
    { t: 33.4,  f: "sound/donkey.wav" },
    { t: 44.2,  f: "sound/creak.wav" },
    { t: 46.1,  f: "sound/creak.wav" },
    { t: 48.0,  f: "sound/creak.wav" },
    { t: 49.5,  f: "sound/creak.wav" },
    { t: 50.6,  f: "sound/crack.wav" },
    { t: 50.65, f: "sound/whoosh.wav" },
    { t: 51.8,  f: "sound/splash.wav" },
    { t: 54.2,  f: "sound/thud.wav" },
    { t: 55.85, f: "sound/donkey.wav" },
    { t: 67.0,  f: "sound/gong.wav" },
    { t: 67.2,  f: "sound/chime.wav" }
];

// ==================== 运行状态 ====================
var tl = 0;
var fired = [];
var started = false;
var lastNar = "", lastDlg = "";
var footTimer = 0, dustTimer = 0, rippleTimer = 0;
var splashDone = false, broke = false;
var vfired = [];
var shake = 0;
var flashA = 0;

// 扁担压在父子肩上的支点（相对各自 root，x 向右为正、y 向上为正）
var CARRY_F_HAND = { dx: -11, dy: 124 };
var CARRY_S_HAND = { dx: -11, dy: 104 };
var POLE_BACK = 56;     // 扁担后端伸出支点长度
var POLE_FRONT = 50;    // 扁担前端伸出支点长度
var HANG_OFFSET = 86;
var HANG_FLIP = 8;

function resetCycle() {
    tl = 0;
    fired = [];
    lastNar = ""; lastDlg = "";
    footTimer = 0; dustTimer = 0; rippleTimer = 0;
    splashDone = false; broke = false;
    vfired = [];
    shake = 0; flashA = 0;
    clearChips();
    for (var i = 0; i < ripples.length; i++) scene.removeNode(ripples[i].node);
    ripples = [];
    bridge.setHide(false);
    bridge.setRotate(0);
    bridge.setPosition(X(BRIDGE_LEFT), Y(BRIDGE_TOP));
    bridgeBroken.setHide(true);
    donkey.setRotate(0);
    if (donkey) donkey.setHide(false);
    flash.setColor(1, 0.97, 0.9, 0);
}

function showSubtitles(t) {
    var nar = "", dlg = "", dx = 0, dy = 0, narW = 300;
    for (var i = 0; i < LINES.length; i++) {
        var L = LINES[i];
        if (t >= L.t0 && t < L.t1) {
            var chars = Math.floor((t - L.t0) / 0.05);
            var shown = L.text.substring(0, Math.min(L.text.length, chars + 1));
            if (L.kind === "nar") { nar = shown; narW = Math.round(L.text.length * 19.4) + 6; }
            else { dlg = L.who + "：" + shown; dx = L.x; dy = L.y; }
        }
    }
    if (nar !== lastNar) {
        narLabel.setText(nar);
        lastNar = nar;
        if (nar) {
            narBg.setHide(false); narAccent.setHide(false); narLabel.setHide(false);
            var nw = clamp(narW + 48, 190, 780);
            var nx = 400 - nw / 2;
            narBg.setSize(S(nw), S(NAR_H));
            narBg.setPosition(X(nx), Y(NAR_Y));
            narAccent.setSize(S(5), S(NAR_H));
            narAccent.setPosition(X(nx), Y(NAR_Y));
            narLabel.setSize(S(nw - 34), S(34));
            narLabel.setPosition(X(nx + 17), Y(NAR_Y + 5));
        }
        else { narBg.setHide(true); narAccent.setHide(true); narLabel.setHide(true); }
    }
    if (dlg !== lastDlg) {
        if (dlg) { dlgShadow.setHide(false); dlgBg.setHide(false); dlgLine.setHide(false); dlgLabel.setHide(false); dlgLabel.setText(dlg); }
        else { dlgShadow.setHide(true); dlgBg.setHide(true); dlgLine.setHide(true); dlgLabel.setHide(true); }
        lastDlg = dlg;
    }
    if (dlg) {
        var bw = 326, bh = 46;
        var bx = clamp(X(dx) - S(bw / 2), 8, w - S(bw) - 8);
        var by = clamp(Y(dy), 70, h - S(bh) - 10);
        dlgShadow.setPosition(bx + S(4), by + S(4));
        dlgBg.setPosition(bx, by);
        dlgLine.setPosition(bx, by);
        dlgLabel.setPosition(bx + S(14), by + S(8));
    }
}

function showTitles(t) {
    var a1 = fadeInOut(t, 0.15, 3.5, 0.7, 0.55);
    var a2 = fadeInOut(t, 67.0, 79.0, 0.7, 0.8);
    titleObj.setTextColor(0.17, 0.14, 0.11, a1);
    titleSub.setTextColor(0.34, 0.28, 0.22, a1 * 0.95);
    titleSub2.setTextColor(0.46, 0.40, 0.33, a1 * 0.9);
    seal.setColor(1, 1, 1, a1);
    if (a2 > 0) {
        endTitle.setHide(false); endSub.setHide(false); endSeal.setHide(false);
        endTitle.setTextColor(0.17, 0.14, 0.11, a2);
        endSub.setTextColor(0.36, 0.30, 0.24, a2 * 0.95);
        endSeal.setColor(1, 1, 1, a2);
    } else {
        endTitle.setHide(true); endSub.setHide(true); endSeal.setHide(true);
    }
}

function voicing(t) {
    for (var i = 0; i < LINES.length; i++) {
        if (LINES[i].f && t >= LINES[i].t0 - 0.1 && t < LINES[i].t0 + LINES[i].vd) return true;
    }
    return false;
}
function playVoice(t) {
    for (var i = 0; i < LINES.length; i++) {
        if (LINES[i].f && t >= LINES[i].t0 && vfired[i] !== true) {
            vfired[i] = true;
            audio.playSound("sound/silent.wav");
            audio.playSound(LINES[i].f);
        }
    }
}
function playSfx(t) {
    for (var i = 0; i < SFX.length; i++) {
        if (t >= SFX[i].t && fired[i] !== true) {
            fired[i] = true;
            if (!voicing(t) || (SFX[i].f.indexOf("talk") < 0 && SFX[i].f.indexOf("foot") < 0)) {
                audio.playSound("sound/silent.wav");
                audio.playSound(SFX[i].f);
            }
        }
    }
}

function carryPole(fx, fy, sx, sy) {
    var x1 = fx - CARRY_F_HAND.dx, y1 = fy - CARRY_F_HAND.dy;   // 父亲肩上支点
    var x2 = sx + CARRY_S_HAND.dx, y2 = sy - CARRY_S_HAND.dy;   // 儿子肩上支点
    var ddx = x2 - x1, ddy = y2 - y1;
    var L = Math.sqrt(ddx * ddx + ddy * ddy);
    var ux = ddx / L, uy = ddy / L;
    var ax = x1 - ux * POLE_BACK, ay = y1 - uy * POLE_BACK;     // 扁担后端
    var bx = x2 + ux * POLE_FRONT, by = y2 + uy * POLE_FRONT;   // 扁担前端
    return { mx: (ax + bx) / 2, my: (ay + by) / 2, len: L + POLE_BACK + POLE_FRONT,
             ang: Math.atan2(ddy, ddx) * 180 / Math.PI };
}

// ==================== 主时间轴 ====================
function updateTimeline(dt) {
    if (!started) {
        audio.playMusic("sound/bgm.mp3");
        audio.setMusicVolume(0.5);
        audio.setSoundVolume(1.0);
        started = true;
    }
    tl += dt / TS;
    if (tl >= DURATION) { resetCycle(); return; }
    playSfx(tl);
    playVoice(tl);
    showSubtitles(tl);
    showTitles(tl);

    var fx = 420, fy = GROUND_Y, fAnim = "idle";
    var sx = 492, sy = GROUND_Y, sAnim = "idle";
    var dx = 300, dy = GROUND_Y, dAnim = "idle", dRot = 0;
    var poleVis = false;
    var dHide = false;
    var walking = false;
    var walker = 0;
    var poleData = null;
    passerA.setHide(true);
    passerB.setHide(true);

    if (tl < 16.4) {
        // ---------- 第一幕：父亲骑驴，儿子牵缰 ----------
        dx = 118 + 182 * smooth(seg(tl, 3.4, 9.4));
        dy = GROUND_Y;
        dAnim = tl < 9.4 ? "walk" : "idle";
        fx = dx - 6; fy = GROUND_Y - 16;
        fAnim = "sit";
        if (tl >= 9.9 && tl < 10.7) fAnim = "sitShock";
        else if (tl >= 12.9 && tl < 15.95) fAnim = "sitTalk";
        sx = dx + 92; sy = GROUND_Y;
        sAnim = tl < 9.4 ? "walk" : "idle";
        walking = tl < 9.4;
        walker = 3;
        if (tl >= 9.6 && tl < 15.4) {
            var pax = tl < 10.8 ? lerp(840, 560, smooth(seg(tl, 9.6, 10.8)))
                : (tl < 14.4 ? 560 : lerp(560, 830, smooth(seg(tl, 14.4, 15.4))));
            var bobA = (tl < 10.8 || tl > 14.4) ? Math.sin(tl * 11) * 2 : 0;
            passerA.setHide(false);
            passerA.setPosition(X(pax - 38), Y(GROUND_Y - 150 + bobA));
        }
    } else if (tl < 18.2) {
        // ---------- 换骑：父亲下驴，儿子上驴 ----------
        dx = 300; dy = GROUND_Y; dAnim = "idle";
        var u1 = smooth(seg(tl, 16.4, 17.4));
        fx = lerp(294, 232, u1); fy = GROUND_Y;
        fAnim = tl < 17.5 ? "walk" : "idle";
        var u2 = smooth(seg(tl, 17.2, 18.0));
        var walkSX = lerp(392, 294, smooth(seg(tl, 16.4, 17.7)));
        sx = lerp(walkSX, dx - 6, u2);
        sy = lerp(GROUND_Y, GROUND_Y - 31, u2);
        sAnim = u2 < 0.55 ? "walk" : "sit";
        walking = tl < 17.7;
        walker = 1;
        if (tl < 17.7) puffDust(fx, GROUND_Y, 1, 18);
    } else if (tl < 26.0) {
        // ---------- 第二幕：儿子骑驴，父亲步行 ----------
        dx = 300 + 90 * smooth(seg(tl, 18.2, 24.2));
        dy = GROUND_Y;
        dAnim = tl < 24.2 ? "walk" : "idle";
        sx = dx - 6; sy = GROUND_Y - 31; sAnim = "sit";
        if (tl >= 19.3 && tl < 20.2) sAnim = "sitShock";
        fx = dx - 94; fy = GROUND_Y;
        fAnim = tl < 24.2 ? "walk" : "idle";
        if (tl >= 19.3 && tl < 20.1) fAnim = "shock";
        else if (tl >= 22.15 && tl < 24.7) fAnim = "talk";
        walking = tl < 24.2;
        walker = 1;
        if (tl >= 18.8 && tl < 24.8) {
            var pbx = tl < 20.0 ? lerp(-70, 150, smooth(seg(tl, 18.8, 20.0)))
                : (tl < 23.6 ? 150 : lerp(150, -80, smooth(seg(tl, 23.6, 24.8))));
            var bobB = (tl < 20.0 || tl > 23.6) ? Math.sin(tl * 11) * 2 : 0;
            passerB.setHide(false);
            passerB.setPosition(X(pbx - 38), Y(GROUND_Y - 150 + bobB));
        }
    } else if (tl < 33.8) {
        // ---------- 第三幕：停步发愁，儿子提议，把驴抬起来 ----------
        dx = 390; dy = GROUND_Y;
        fx = dx - 94; fy = GROUND_Y;
        var u3 = smooth(seg(tl, 26.0, 26.8));
        sx = lerp(dx - 6, dx + 92, u3);
        sy = lerp(GROUND_Y - 31, GROUND_Y, u3);
        if (tl < 30.6) {
            dAnim = "idle";
            fAnim = (tl >= 26.5 && tl < 27.5) ? "shock" : "idle";
            if (u3 < 0.5) sAnim = "sit";
            else if (tl < 26.95) sAnim = "walk";
            else if (tl < 29.25) sAnim = "talk";
            else sAnim = "idle";
        } else {
            var u4 = smooth(seg(tl, 30.6, 31.4));
            fx = lerp(dx - 94, dx - 112, u4);
            sx = lerp(dx + 92, dx + 112, u4);
            var up = smooth(seg(tl, 31.2, 32.6));
            var pd = carryPole(fx, fy, sx, sy);
            poleVis = tl >= 31.0;
            if (tl >= 31.0) {
                fAnim = "carry"; sAnim = "carry";
            } else {
                fAnim = u4 < 0.95 ? "walk" : "idle";
                sAnim = u4 < 0.95 ? "walk" : "idle";
            }
            if (up > 0.02) {
                dAnim = "tied";
                dRot = up * 180;
                dy = lerp(GROUND_Y, pd.my + HANG_FLIP, up);
                dustTimer += dt;
                if (dustTimer > 0.16 && up < 0.9) { dustTimer = 0; puffDust(dx + 30, GROUND_Y, 2, 30); }
            } else {
                dAnim = "idle"; dy = GROUND_Y;
            }
            walking = u4 < 0.95;
            walker = walking ? 1 : 0;
            poleData = pd;
            if (tl >= 32.5) {
                dy += Math.sin((tl - 32.5) * 16) * 1.6 * Math.exp(-(tl - 32.5) * 4);
            }
        }
    } else if (tl < 43.0) {
        // ---------- 第四幕：抬驴赶路 ----------
        var gx = 390 + 170 * smooth(seg(tl, 33.8, 43.0));
        fx = gx - 112; fy = GROUND_Y; fAnim = "carry";
        sx = gx + 112; sy = GROUND_Y; sAnim = "carry";
        var pd2 = carryPole(fx, fy, sx, sy);
        poleVis = true;
        dx = gx;
        dy = pd2.my + HANG_FLIP + Math.sin(tl * 5.2) * 1.6;
        dAnim = "tied";
        dRot = 180 + Math.sin(tl * 5.2 + 0.6) * 3.0;
        poleData = pd2;
        walking = true; walker = 1;
        dustTimer += dt;
        if (dustTimer > 0.3) { dustTimer = 0; puffDust(fx, GROUND_Y, 1, 16); }
    } else if (tl < 50.6) {
        // ---------- 第五幕：上独木桥 ----------
        var gx2 = 560 + 72 * smooth(seg(tl, 43.0, 50.6));
        fx = gx2 - 112; fy = lerp(GROUND_Y, BRIDGE_Y, smooth(seg(fx, 468, 486))); fAnim = "carry";
        sx = gx2 + 112; sy = lerp(GROUND_Y, BRIDGE_Y, smooth(seg(sx, 468, 486))); sAnim = "carry";
        var bridgeWob = clamp((gx2 - 556) / 28, 0, 1);
        var wob = Math.sin(tl * 11.5) * bridgeWob;
        bridge.setRotate(wob * 1.2);
        bridge.setPosition(X(BRIDGE_LEFT), Y(BRIDGE_TOP + Math.abs(wob) * 2.2));
        var wobF = clamp((fx - 470) / 30, 0, 1) * bridgeWob;
        var wobS = clamp((sx - 470) / 30, 0, 1) * bridgeWob;
        fy += Math.abs(Math.sin(tl * 11.5)) * 1.6 * wobF;
        sy += Math.abs(Math.sin(tl * 11.5) + 0.6) * 1.6 * wobS;
        var pd3 = carryPole(fx, fy, sx, sy);
        poleVis = true;
        dx = gx2;
        dy = pd3.my + HANG_FLIP + Math.sin(tl * 5.2) * 1.8;
        dAnim = "tied";
        dRot = 180 + Math.sin(tl * 5.2 + 0.6) * 3.4;
        poleData = pd3;
        walking = true; walker = 1;
        dustTimer += dt;
        if (dustTimer > 0.32) { dustTimer = 0; puffDust(fx, GROUND_Y, 1, 14); }
    } else if (tl < 56.0) {
        // ---------- 第六幕：扁担断裂，驴落水 ----------
        if (!broke) {
            broke = true;
            bridge.setHide(true);
            bridgeBroken.setHide(false);
            bridgeBroken.setRotate(0);
            shake = 1;
            flashA = 0.85;
            spawnChips(640, 352);
        }
        fx = 420; fy = GROUND_Y; fAnim = (tl < 52.0) ? "shock" : "idle";
        sx = 492; sy = GROUND_Y; sAnim = (tl < 52.0) ? "shock" : "idle";
        dx = 652;
        if (tl < 51.8) {
            var uf = seg(tl, 50.6, 51.8);
            dx = lerp(640, 652, uf);
            dy = lerp(348, 576, uf * uf) - Math.sin(uf * Math.PI) * 24;
            dAnim = "fall";
            dRot = 180 * (1 - smooth(seg(tl, 50.6, 51.5)));
        } else {
            if (!splashDone) {
                splashDone = true;
                burstSplash(652, WATER_Y, 26, 1.25);
                spawnRipple(652, WATER_Y + 2, 46, 168);
                spawnRipple(652, WATER_Y + 4, 22, 120);
            }
            dy = 576 + Math.sin(tl * 3.4) * 2.2;
            dAnim = (tl > 52.6) ? "float" : "fall";
            rippleTimer += dt;
            if (rippleTimer > 1.7) { rippleTimer = 0; spawnRipple(650 + Math.sin(tl) * 8, WATER_Y + 3, 30, 132); }
        }
        pole.setHide(true);
    } else if (tl < 67.0) {
        // ---------- 第七幕：父子呆立，父亲自责，驴浮片刻后缓缓沉入河底消失 ----------
        fx = 420; fy = GROUND_Y;
        fAnim = (tl >= 56.2 && tl < 59.6) ? "talk" : "idle";
        sx = 492; sy = GROUND_Y; sAnim = "idle";
        dx = 652;
        var sink = smooth(seg(tl, 56.2, 58.8));           // 0→1 缓缓下沉
        dy = 576 + sink * 150 + Math.sin(tl * 3.4) * 2.2 * (1 - sink);
        dAnim = "float";
        if (tl >= 58.9) { dHide = true; }                  // 沉出画面后隐藏
        if (tl < 58.8) {
            rippleTimer += dt;
            if (rippleTimer > 1.8) { rippleTimer = 0; spawnRipple(650 + Math.sin(tl) * 8, WATER_Y + 3, 30, 132); }
        }
    } else {
        // ---------- 片尾 ----------
        fx = 420; fy = GROUND_Y; fAnim = "idle";
        sx = 492; sy = GROUND_Y; sAnim = "idle";
        dx = 652; dy = 726; dAnim = "float"; dHide = true;
    }

    // ---------- 应用角色状态 ----------
    setSpine(father, fx, fy);
    setSpine(son, sx, sy);
    donkey.setRotate(dRot);
    setSpine(donkey, dx, dy);
    if (donkey) donkey.setHide(dHide);
    playAnim(father, fAnim, "father");
    playAnim(son, sAnim, "son");
    playAnim(donkey, dAnim, "donkey");

    // 影子
    shadowF.setPosition(X(fx - 34), Y(GROUND_Y - 12));
    shadowS.setPosition(X(sx - 30), Y(GROUND_Y - 11));
    shadowD.setPosition(X(dx - 44), Y(GROUND_Y - 12));
    shadowF.setSize(S(68), S(18)); shadowS.setSize(S(60), S(16)); shadowD.setSize(S(96), S(24));
    shadowF.setColor(1, 1, 1, (fy < GROUND_Y - 40 || fx > 500) ? 0.25 : 0.85);
    shadowS.setColor(1, 1, 1, (sy < GROUND_Y - 40 || sx > 500) ? 0.25 : 0.85);
    shadowD.setColor(1, 1, 1, dy > 500 ? 0.0 : 0.85);

    // 扁担
    if (poleVis && poleData) {
        pole.setHide(false);
        pole.setSize(S(poleData.len), S(9));
        pole.setRotatePosition(S(poleData.len / 2), S(4.5)); // 绕扁担中点旋转，保证两端对准肩膀
        pole.setPosition(X(poleData.mx - poleData.len / 2), Y(poleData.my - 4.5));
        pole.setRotate(poleData.ang);
    } else if (!broke) {
        pole.setHide(true);
    }

    // 片头/片尾期间隐藏路人
    if (tl < 3.4 || tl > 67.0) {
        passerA.setHide(true);
        passerB.setHide(true);
    }

    // 闪白与震屏
    if (flashA > 0) {
        flashA = Math.max(0, flashA - dt * 2.6);
        flash.setColor(1, 0.97, 0.9, flashA);
    } else {
        flash.setColor(1, 0.97, 0.9, 0);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);

    // 脚步音效 + 尘土
    if (walking) {
        footTimer += dt;
        if (footTimer >= 0.34) {
            footTimer = 0;
            /* 脚步声不再播放，避免挤占配音通道 */
            if (walker === 1) puffDust(fx, fy, 1, 14);
            else if (walker === 3) puffDust(dx - 20, GROUND_Y, 1, 16);
        }
    } else {
        footTimer = 0.2;
    }
}

// ==================== 每帧更新：太阳 / 云 / 柳 / 水 / 鸟 / 落叶 / 粒子 / 涟漪 ====================
function updateAmbient(dt) {
    // 云：自左向右匀速飘动，出右边界后从左侧循环进入
    cloudA.setPosition(X(((tl * 13 + 40) % 1040) - 240), Y(78));
    cloudB.setPosition(X(((tl * 9 + 560) % 960) - 160), Y(150));
    cloudC.setPosition(X(((tl * 6.5 + 300) % 950) - 150), Y(38));

    // 太阳发光：光晕呼吸 + 光柱慢转（并与 Light 点光源同步呼吸）
    var sp2 = 0.5 + 0.5 * Math.sin(tl * 1.15);
    var sp3 = 0.5 + 0.5 * Math.sin(tl * 2.3 + 1.1);
    var gs = 284 + 36 * sp2 + 8 * sp3;
    sunGlow.setSize(S(gs), S(gs));
    sunGlow.setPosition(X(668 - gs / 2), Y(92 - gs / 2));
    sunGlow.setColor(1.0, 0.96, 0.86, 0.50 + 0.28 * sp2 + 0.06 * sp3);
    sunRays.setRotate(tl * 3.4);
    sunRays.setColor(1.0, 0.95, 0.82, 0.50 + 0.12 * Math.sin(tl * 0.9 + 0.4));
    if (sunLight) {
        sunLight.setIntens(0.72 + 0.24 * sp2);
        sunLight.setRadius(S(280 + 46 * sp2));
    }

    // 垂柳枝条：随风轻摆
    for (var wi2 = 0; wi2 < willows.length; wi2++) {
        var wl = willows[wi2];
        wl.node.setRotate(Math.sin(tl * 1.25 + wl.ph) * 1.9 + Math.sin(tl * 0.62 + wl.ph * 1.7) * 0.9);
        wl.node.setPosition(X(wl.x + Math.sin(tl * 1.05 + wl.ph) * 1.6), Y(280));
    }

    // 河水流动：波光自右向左漂移 + 水面覆层明暗闪动
    for (var ki2 = 0; ki2 < streaks.length; ki2++) {
        var sk = streaks[ki2];
        sk.x -= sk.sp * dt;
        if (sk.x < 494) {
            sk.x = 800 + Math.random() * 24;
            sk.y = 486 + Math.random() * 108;
        }
        var fadeL = clamp((sk.x - 494) / 16, 0, 1);
        var fadeR = clamp((808 - sk.x) / 22, 0, 1);
        var sa = (0.28 + 0.58 * (0.5 + 0.5 * Math.sin(tl * sk.fr + sk.ph))) * fadeL * fadeR;
        sk.node.setPosition(X(sk.x), Y(sk.y));
        sk.node.setColor(1, 1, 1, sa);
    }
    waterOver.setColor(1, 1, 1, 0.86 + 0.09 * Math.sin(tl * 2.1));

    for (var i = 0; i < birds.length; i++) {
        var b = birds[i];
        b.x += b.sp * dt;
        if (b.x > 830) b.x = -30;
        var by = b.y + Math.sin(tl * 0.9 + b.ph) * 10;
        b.node.setPosition(X(b.x), Y(by));
        var flap = 0.65 + Math.abs(Math.sin(tl * 6 + b.ph)) * 0.5;
        b.node.setSize(S(24), S(12 * flap));
    }

    for (var k = 0; k < leaves.length; k++) {
        var lf = leaves[k];
        lf.x += lf.sp * dt;
        if (lf.x > 830) { lf.x = -30; lf.y = 100 + Math.random() * 260; }
        var ly = lf.y + Math.sin(tl * 1.1 + lf.ph) * lf.sw;
        lf.node.setPosition(X(lf.x), Y(ly));
        lf.node.setRotate(Math.sin(tl * 1.3 + lf.ph) * 28);
    }

    for (var s = 0; s < splashes.length; s++) {
        var p = splashes[s];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; p.node.setHide(true); continue; }
        p.vy += 560 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        var a = clamp(p.life / p.max, 0, 1);
        var sz = p.size * (0.5 + 0.5 * a);
        p.node.setPosition(X(p.x - sz / 2), Y(p.y - sz / 2));
        p.node.setSize(S(sz), S(sz));
        p.node.setColor(1, 1, 1, a);
    }

    for (var d = 0; d < dusts.length; d++) {
        var q = dusts[d];
        if (!q.active) continue;
        q.life -= dt;
        if (q.life <= 0) { q.active = false; q.node.setHide(true); continue; }
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vy *= 0.985;
        var qa = clamp(q.life / q.max, 0, 1) * 0.75;
        var qs = q.size * (1 + (1 - qa) * 0.8);
        q.node.setPosition(X(q.x - qs / 2), Y(q.y - qs / 2));
        q.node.setSize(S(qs), S(qs));
        q.node.setColor(1, 1, 1, qa);
    }

    for (var r = ripples.length - 1; r >= 0; r--) {
        var rp = ripples[r];
        rp.t += dt;
        if (rp.t >= rp.dur) {
            scene.removeNode(rp.node);
            ripples.splice(r, 1);
            continue;
        }
        var u = rp.t / rp.dur;
        var wcur = lerp(rp.w0, rp.w1, u);
        rp.node.setSize(S(wcur), S(wcur * 0.32));
        rp.node.setPosition(X(rp.cx - wcur / 2), Y(rp.cy - wcur * 0.16));
        rp.node.setColor(1, 1, 1, (1 - u) * 0.9);
    }
}

// ==================== 帧循环 ====================
scene.upDate(function (dt) {
    if (dt > 0.05) dt = 0.05;
    updateTimeline(dt);
    updateAmbient(dt);
});

game.run();
