// ---------------------------------------------------------------------------
// 小红帽 —— 开维游戏引擎（KaiweiEngine）四幕童话动画
// 第一幕 走在乡间的小路上 / 第二幕 遇见大灰狼 / 第三幕 外婆的剪刀 / 第四幕 剧终
// 交互：点击画面进入下一幕；按 R 键从头重播
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 初始化引擎与环境
// ---------------------------------------------------------------------------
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

var res = game.getResource();
window.setTitle("小红帽");
window.setIcon(res.getTexture("img/logo.png"));

var scene = new Scene();
scene.setColor(0.10, 0.12, 0.20, 1);
game.pushScene(scene);

// ---------------------------------------------------------------------------
// 音频：背景音乐 / 旁白 / 对白 / 音效
// ---------------------------------------------------------------------------
// 网页端音频类叫 AudioEngine（避免覆盖浏览器内置的 window.Audio），原生端叫 Audio
var AudioClass = (typeof AudioEngine != "undefined" && AudioEngine) ? AudioEngine : Audio;
var audio = new AudioClass();
audio.setMusicVolume(0.26);
audio.setSoundVolume(0.85);

var bgmName = "";
var voiceDone = {};
var audioArmed = false;

function playBgm(name, force) {
    if (!name) return;
    if (bgmName == name && !force) return;
    bgmName = name;
    audio.playMusic("sound/" + name + ".ogg");
}

function voiceOnce(key, name) {
    if (!name || voiceDone[key]) return;
    voiceDone[key] = true;
    audio.playSound("sound/" + name + ".ogg");
}

function sfxOnce(key, name) {
    if (voiceDone[key]) return;
    voiceDone[key] = true;
    audio.playSound("sound/" + name + ".ogg");
}

// 浏览器禁止自动播放：首次点击或按键时重新起播背景音乐
function armAudio() {
    if (audioArmed) return;
    audioArmed = true;
    var cur = bgmName;
    bgmName = "";
    playBgm(cur);
}

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, k) { return a + (b - a) * k; }
function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }

function textWidth(str, size) {
    var total = 0;
    for (var i = 0; i < str.length; i++) {
        total += (str.charCodeAt(i) > 255) ? size : size * 0.55;
    }
    return total;
}

// 以“中心 x + 底部 y + 高度”摆放精灵
function put(spr, cx, bottom, hh, asp) {
    var wd = hh * asp;
    spr.setSize(wd, hh);
    spr.setPosition(Math.round(cx - wd / 2), Math.round(bottom - hh));
}

// 无障碍淡入淡出窗口
function lineAlpha(t, t0, t1) {
    if (t < t0 || t > t1) return 0;
    var a = 1;
    if (t < t0 + 0.4) a = (t - t0) / 0.4;
    if (t > t1 - 0.4) a = Math.min(a, (t1 - t) / 0.4);
    return clamp(a, 0, 1);
}

// ---------------------------------------------------------------------------
// 版式
// ---------------------------------------------------------------------------
var unit = Math.min(w, h);
var horizon = Math.round(h * 0.60);
var feetY = Math.round(h * 0.87);

var RED_ASP = 360 / 540;
var WOLF_ASP = 500 / 360;
var WOLFFAT_ASP = 540 / 400;
var WOLFSLEEP_ASP = 640 / 320;
var GMA_ASP = 360 / 540;
var TREE_ASP = 320 / 470;
var BUSH_ASP = 280 / 150;
var HEART_ASP = 150 / 140;
var BED_ASP = 580 / 340;
var SCIS_ASP = 1;

var redH = unit * 0.46;
var wolfH = unit * 0.26;
var gmaH = unit * 0.46;

var titleSize = Math.round(unit * 0.105);
var subSize = Math.round(unit * 0.042);
var narrSize = Math.max(13, Math.round(unit * 0.042));
var bubSize = Math.max(12, Math.round(unit * 0.039));
var zzzSize = Math.round(unit * 0.050);
var tipSize = Math.max(12, Math.round(unit * 0.032));
var chapSize = Math.max(11, Math.round(unit * 0.030));

// 字幕条
var narrH = Math.round(narrSize * 2.2);
var narrTop = Math.round(h - narrH - h * 0.014);
var narrCY = narrTop + narrH * 0.5;

// ---------------------------------------------------------------------------
// 背景 A：天空色带
// ---------------------------------------------------------------------------
var skyRows = 32;
var skyRowH = horizon / skyRows;
var skyBars = [];
for (var i = 0; i < skyRows; i++) {
    var bar = new Node();
    bar.setSize(w, Math.ceil(skyRowH) + 2);
    bar.setPosition(0, Math.round(i * skyRowH));
    bar.setColor(0.45, 0.68, 0.94, 1);
    scene.addNode(bar);
    skyBars.push(bar);
}

// 太阳 + 光晕
var sunSize = Math.round(unit * 0.11);
var sunCX = Math.round(w * 0.80);
var sunTopY = Math.round(h * 0.07);

var glow = new Sprite();
glow.setTexture(res.getTexture("img/glow.png"));
glow.setSize(sunSize * 2.4, sunSize * 2.4);
glow.setPosition(sunCX - sunSize * 1.2 + sunSize / 2, sunTopY - sunSize * 1.2 + sunSize / 2);
glow.setColor(1, 0.95, 0.78, 0.45);
scene.addNode(glow);

var sun = new Sprite();
sun.setTexture(res.getTexture("img/sun.png"));
sun.setSize(sunSize, sunSize);
sun.setPosition(sunCX - sunSize / 2, sunTopY);
sun.setColor(1, 0.94, 0.72, 1);
scene.addNode(sun);

// 云
var cloudCfg = [
    { y: 0.10, s: 1.00, sp: 10, a: 0.55 },
    { y: 0.20, s: 0.70, sp: 15, a: 0.45 },
    { y: 0.06, s: 0.55, sp: 20, a: 0.35 }
];
var clouds = [];
for (var c = 0; c < cloudCfg.length; c++) {
    var cfg = cloudCfg[c];
    var cw = w * 0.42 * cfg.s;
    var ch = cw * 180 / 420;
    var cl2 = new Sprite();
    cl2.setTexture(res.getTexture("img/cloud.png"));
    cl2.setSize(cw, ch);
    cl2.setPosition(Math.random() * w, h * cfg.y);
    cl2.setColor(1, 1, 1, cfg.a);
    scene.addNode(cl2);
    clouds.push({ n: cl2, w: cw, speed: cfg.sp, alpha: cfg.a });
}

// 远山、草地、小路（整屏纹理）
var hillSpr = new Sprite();
hillSpr.setTexture(res.getTexture("img/hill.png"));
hillSpr.setSize(w + 4, h + 4);
hillSpr.setPosition(-2, -2);
hillSpr.setColor(1, 1, 1, 1);
scene.addNode(hillSpr);

var grassSpr = new Sprite();
grassSpr.setTexture(res.getTexture("img/grass.png"));
grassSpr.setSize(w + 4, h + 4);
grassSpr.setPosition(-2, -2);
grassSpr.setColor(1, 1, 1, 1);
scene.addNode(grassSpr);

var pathSpr = new Sprite();
pathSpr.setTexture(res.getTexture("img/path.png"));
pathSpr.setSize(w + 4, h + 4);
pathSpr.setPosition(-2, -2);
pathSpr.setColor(1, 1, 1, 1);
scene.addNode(pathSpr);

// 外婆的小屋
var houseSpr = new Sprite();
houseSpr.setTexture(res.getTexture("img/house.png"));
put(houseSpr, w * 0.80, horizon + h * 0.16, h * 0.30, 480 / 420);
scene.addNode(houseSpr);

// 树与灌木
var treeCfg = [
    { cx: 0.14, base: 0.72, hh: 0.34, tint: [0.92, 0.98, 0.92] },
    { cx: 0.46, base: 0.71, hh: 0.46, tint: [1.00, 1.00, 1.00] },
    { cx: -0.02, base: 0.80, hh: 0.62, tint: [0.82, 0.90, 0.82] },
    { cx: 1.00, base: 0.80, hh: 0.58, tint: [0.86, 0.94, 0.86] }
];
var trees = [];
for (var t2 = 0; t2 < treeCfg.length; t2++) {
    var tc = treeCfg[t2];
    var tr = new Sprite();
    tr.setTexture(res.getTexture("img/tree.png"));
    put(tr, w * tc.cx, h * tc.base, h * tc.hh, TREE_ASP);
    tr.setColor(tc.tint[0], tc.tint[1], tc.tint[2], 1);
    scene.addNode(tr);
    trees.push(tr);
}

var bushCfg = [
    { cx: 0.08, base: 0.99, hh: 0.13 },
    { cx: 0.93, base: 0.98, hh: 0.12 },
    { cx: 0.60, base: 0.93, hh: 0.08 }
];
var bushes = [];
for (var b2 = 0; b2 < bushCfg.length; b2++) {
    var bc = bushCfg[b2];
    var bs = new Sprite();
    bs.setTexture(res.getTexture("img/bush.png"));
    put(bs, w * bc.cx, h * bc.base, h * bc.hh, BUSH_ASP);
    scene.addNode(bs);
    bushes.push(bs);
}

// ---------------------------------------------------------------------------
// 背景 B：外婆家（内景）
// ---------------------------------------------------------------------------
var roomSpr = new Sprite();
roomSpr.setTexture(res.getTexture("img/room.png"));
roomSpr.setSize(w + 4, h + 4);
roomSpr.setPosition(-2, -2);
roomSpr.setColor(1, 1, 1, 1);
roomSpr.setHide(true);
scene.addNode(roomSpr);

var bedSpr = new Sprite();
bedSpr.setTexture(res.getTexture("img/bed.png"));
put(bedSpr, w * 0.22, feetY + unit * 0.01, unit * 0.30, BED_ASP);
bedSpr.setHide(true);
scene.addNode(bedSpr);

// ---------------------------------------------------------------------------
// 角色
// ---------------------------------------------------------------------------
var red = new Sprite();
red.setTexture(res.getTexture("img/red.png"));
put(red, w * 0.44, feetY, redH, RED_ASP);
red.setHide(true);
scene.addNode(red);

var wolf = new Sprite();
wolf.setTexture(res.getTexture("img/wolf.png"));
put(wolf, w * 0.63, feetY, wolfH, WOLF_ASP);
wolf.setHide(true);
scene.addNode(wolf);

var grandma = new Sprite();
grandma.setTexture(res.getTexture("img/grandma.png"));
put(grandma, w * 0.72, feetY, gmaH, GMA_ASP);
grandma.setHide(true);
scene.addNode(grandma);

var scissors = new Sprite();
scissors.setTexture(res.getTexture("img/scissors.png"));
scissors.setSize(unit * 0.09, unit * 0.09);
scissors.setHide(true);
scene.addNode(scissors);

// 爱心
var HEART_N = 9;
var hearts = [];
for (var hh2 = 0; hh2 < HEART_N; hh2++) {
    var hspr = new Sprite();
    hspr.setTexture(res.getTexture("img/heart.png"));
    hspr.setSize(unit * 0.05, unit * 0.047);
    hspr.setHide(true);
    scene.addNode(hspr);
    hearts.push({ n: hspr, x: 0, y: 0, vy: 0, ph: 0 });
}
var heartsOn = false;

// ---------------------------------------------------------------------------
// 文字
// ---------------------------------------------------------------------------
function mkLab(size) {
    var l = new Label();
    l.setFont("font/simhei.ttf", size);
    l.setSize(w, Math.round(size * 2));
    l.setColor(0, 0, 0, 0);
    l.setHide(true);
    scene.addNode(l);
    return l;
}

var zzzLab = mkLab(zzzSize);
zzzLab.setText("Z  z  z");
zzzLab.setTextColor(0.28, 0.30, 0.42, 0.9);

var narrStrip = new Sprite();
narrStrip.setTexture(res.getTexture("img/white.png"));
narrStrip.setSize(w * 0.94, narrH);
narrStrip.setPosition(w * 0.03, narrTop);
narrStrip.setColor(1, 1, 1, 0);
narrStrip.setHide(true);
scene.addNode(narrStrip);

var narrLab = mkLab(narrSize);
var narrText = "";

var bubSpr = new Sprite();
bubSpr.setTexture(res.getTexture("img/bubble.png"));
bubSpr.setHide(true);
scene.addNode(bubSpr);

var bubLab = mkLab(bubSize);
var bubText = "";
var bubSz = 0;

var chapLab = mkLab(chapSize);
var chapText = "";

var titleShadow = mkLab(titleSize);
titleShadow.setText("小红帽");
titleShadow.setTextColor(0.18, 0.08, 0.06, 0);

var titleLab = mkLab(titleSize);
titleLab.setText("小红帽");
titleLab.setTextColor(1, 0.97, 0.86, 0);

var subLab = mkLab(subSize);
subLab.setText("格林童话 · 四幕动画");
subLab.setTextColor(1, 0.94, 0.80, 0);

var tipLab = mkLab(tipSize);
tipLab.setText("点击画面 · 再听一遍");
tipLab.setTextColor(1, 1, 1, 0);

// 闪光 / 幕布
var flash = new Sprite();
flash.setTexture(res.getTexture("img/white.png"));
flash.setSize(w + 4, h + 4);
flash.setPosition(-2, -2);
flash.setColor(1, 1, 1, 0);
scene.addNode(flash);

var curtain = new Sprite();
curtain.setTexture(res.getTexture("img/white.png"));
curtain.setSize(w + 4, h + 4);
curtain.setPosition(-2, -2);
curtain.setColor(0.04, 0.02, 0.06, 1);
scene.addNode(curtain);

// 标题等文字的水平居中摆放（只做一次）
function centerStatic(lab, txt, size, cy) {
    var tw = textWidth(txt, size);
    lab.setSize(Math.ceil(tw) + 40, Math.round(size * 2));
    lab.setPosition(Math.round((w - tw) / 2), Math.round(cy - size * 0.62));
}
centerStatic(titleLab, "小红帽", titleSize, h * 0.20);
centerStatic(titleShadow, "小红帽", titleSize, h * 0.20 + Math.max(2, unit * 0.006));
centerStatic(subLab, "格林童话 · 四幕动画", subSize, h * 0.30);
centerStatic(zzzLab, "Z  z  z", zzzSize, h * 0.4);
centerStatic(tipLab, "点击画面 · 再听一遍", tipSize, h * 0.90);

// ---------------------------------------------------------------------------
// 组显隐
// ---------------------------------------------------------------------------
function showFarm(v) {
    for (var i = 0; i < skyBars.length; i++) skyBars[i].setHide(!v);
    glow.setHide(!v); sun.setHide(!v);
    for (var i = 0; i < clouds.length; i++) clouds[i].n.setHide(!v);
    hillSpr.setHide(!v); grassSpr.setHide(!v); pathSpr.setHide(!v);
    houseSpr.setHide(!v);
    for (var i = 0; i < trees.length; i++) trees[i].setHide(!v);
    for (var i = 0; i < bushes.length; i++) bushes[i].setHide(!v);
}
function showRoom(v) {
    roomSpr.setHide(!v);
    bedSpr.setHide(!v);
}

// ---------------------------------------------------------------------------
// 旁白 / 对白
// ---------------------------------------------------------------------------
function say(txt, a) {
    if (a <= 0.01) {
        narrStrip.setHide(true);
        narrLab.setHide(true);
        narrText = "";
        return;
    }
    if (txt != narrText) {
        narrText = txt;
        var tw = textWidth(txt, narrSize);
        narrLab.setText(txt);
        narrLab.setSize(Math.ceil(tw) + 40, Math.round(narrSize * 2));
        narrLab.setPosition(Math.round((w - tw) / 2), Math.round(narrCY - narrSize * 0.62));
    }
    narrStrip.setHide(false);
    narrStrip.setColor(1, 1, 1, 0.80 * a);
    narrLab.setHide(false);
    narrLab.setTextColor(0.20, 0.12, 0.10, a);
}

function sayLines(list, t) {
    for (var i = 0; i < list.length; i++) {
        var L = list[i];
        if (L[3] && t >= L[4] && t <= L[4] + 0.5) voiceOnce("v" + act + "_" + i, L[3]);
        var a = lineAlpha(t, L[0], L[1]);
        if (a > 0) { say(L[2], a); return; }
    }
    say("", 0);
}

function bubble(txt, cx, bottomY, a) {
    if (a <= 0.01) {
        bubSpr.setHide(true);
        bubLab.setHide(true);
        bubText = "";
        return;
    }
    var size = bubSize;
    var tw = textWidth(txt, size);
    var bw = tw + size * 2.4;
    if (bw > w * 0.86) {
        size = size * (w * 0.86) / bw;
        tw = textWidth(txt, size);
        bw = tw + size * 2.4;
    }
    var bh = bw * 190 / 660;
    var bx = cx - bw / 2;
    var by = bottomY - bh;
    bubSpr.setSize(bw, bh);
    bubSpr.setPosition(Math.round(bx), Math.round(by));
    bubSpr.setColor(1, 1, 1, Math.min(1, a * 1.1));
    bubSpr.setHide(false);

    if (txt != bubText || bubSz != Math.round(size)) {
        bubText = txt;
        bubSz = Math.round(size);
        bubLab.setFont("font/simhei.ttf", bubSz);
        bubLab.setText(txt);
    }
    var lw = textWidth(txt, size);
    bubLab.setSize(Math.ceil(lw) + 30, Math.round(size * 2));
    bubLab.setPosition(Math.round(cx - lw / 2), Math.round(by + bh * 0.40 - size * 0.62));
    bubLab.setHide(false);
    bubLab.setTextColor(0.28, 0.16, 0.12, Math.min(1, a * 1.1));
}

function bubbleLines(list, t) {
    for (var i = 0; i < list.length; i++) {
        var L = list[i];
        if (L[5] && t >= L[6] && t <= L[6] + 0.5) voiceOnce("b" + act + "_" + i, L[5]);
        var a = lineAlpha(t, L[0], L[1]);
        if (a > 0) { bubble(L[2], L[3], L[4], a); return; }
    }
    bubble("", 0, 0, 0);
}

// ---------------------------------------------------------------------------
// 幕次状态
// ---------------------------------------------------------------------------
var DUR = [4.2, 9.6, 17.2, 19.8, 10.0];
var act = 0, actT = 0;
var trans = null;
var wolfFat = false;
var wolfOpen = false;
var flashA = 0;

function setWolfTex(name, isFat, isOpen) {
    wolf.setTexture(res.getTexture("img/" + name));
    wolfFat = isFat;
    wolfOpen = isOpen;
}

function startAct(i) {
    act = i;
    actT = 0;
    wolfFat = false;
    wolfOpen = false;

    if (i == 0 || i == 1 || i == 2) {
        showFarm(true);
        showRoom(false);
    } else {
        showFarm(false);
        showRoom(true);
    }

    // 角色默认隐藏，各幕按需开启
    red.setHide(true); red.setRotate(0); red.setColor(1, 1, 1, 1);
    wolf.setHide(true); wolf.setRotate(0); wolf.setColor(1, 1, 1, 1);
    grandma.setHide(true); grandma.setRotate(0);
    scissors.setHide(true); scissors.setRotate(0);
    zzzLab.setHide(true);
    bubSpr.setHide(true); bubLab.setHide(true); bubText = "";
    narrText = "";
    titleLab.setHide(true); titleShadow.setHide(true); subLab.setHide(true);
    tipLab.setHide(true);
    heartsOn = false;
    for (var k = 0; k < hearts.length; k++) hearts[k].n.setHide(true);

    if (i == 0) {
        titleLab.setHide(false);
        titleShadow.setHide(false);
        subLab.setHide(false);
        setWolfTex("wolf.png", false, false);
    }
    if (i == 1) {
        setWolfTex("wolf.png", false, false);
        red.setHide(false);
    }
    if (i == 2) {
        setWolfTex("wolf.png", false, false);
        red.setHide(false);
        wolf.setHide(false);
    }
    if (i == 3) {
        setWolfTex("wolf_sleep.png", false, false);
        wolf.setHide(false);
        grandma.setHide(false);
        scissors.setHide(false);
        zzzLab.setHide(false);
    }
    if (i == 4) {
        red.setHide(false);
        grandma.setHide(false);
        tipLab.setHide(false);
    }

    // 换幕：重置语音触发标记，切换背景音乐
    voiceDone = {};
    playBgm(i <= 2 ? "bgm_day" : (i == 3 ? "bgm_night" : "bgm_end"));
}

function goTo(i) {
    if (trans) return;
    trans = { t: 0, d1: 0.55, d2: 0.80, to: i, done: false };
}

function advance() {
    if (trans) return;
    if (act >= 4) goTo(0);
    else goTo(act + 1);
}

// ---------------------------------------------------------------------------
// 各幕脚本
// ---------------------------------------------------------------------------
var narr1 = [
    [0.2, 4.4, "清晨，小红帽提着篮子，走在乡间的小路上。", "n1_0", 0.2],
    [4.8, 9.4, "妈妈说：外婆病了，把这些点心给她送去吧。", "n1_1", 4.8]
];
var narr2 = [
    [0.2, 2.8, "忽然，树后闪出一只大灰狼！", "n2_0", 0.2],
    [10.6, 13.9, "“啊呜”一口，小红帽被吞进了肚子里！", "n2_2", 11.0],
    [13.6, 16.4, "大灰狼拍拍圆鼓鼓的肚子，摇摇晃晃地走了。", "", 0]
];
var narr3 = [
    [0.3, 3.9, "大灰狼吃得饱饱的，躺在外婆家的地板上睡着了。", "n3_0", 0.3],
    [3.95, 6.7, "外婆悄悄走过来，举起了大剪刀……", "n3_1", 3.95],
    [6.7, 9.6, "“咔嚓”一声，大灰狼的肚皮被剪开了！", "n3_2", 6.7],
    [9.9, 12.3, "小红帽从狼肚子里跳了出来。", "n3_3", 9.9],
    [12.5, 15.3, "大灰狼夹着尾巴，灰溜溜地逃走了。", "n3_4", 12.5],
    [15.9, 19.4, "外婆紧紧地抱住小红帽：好孩子，没事了。", "n3_5", 15.9]
];
var narr4 = [
    [0.9, 4.6, "从此，小红帽和外婆平平安安地生活在一起。", "n4_0", 0.9]
];
var bub2 = [
    [2.9, 5.6, "小姑娘，你要去哪儿呀？", 0, 0, "d2_0", 2.8],
    [5.65, 7.0, "我去看外婆。", 0, 0, "d2_1", 5.6],
    [7.05, 9.5, "嘿嘿，我知道一条近路……", 0, 0, "d2_2", 7.0],
    [13.9, 16.0, "嗝——真饱呀！", 0, 0, "d2_3", 13.9]
];

function act0(t) {
    var a = clamp(t / 0.9, 0, 1) * (1 - clamp((t - 3.0) / 0.9, 0, 1));
    titleLab.setTextColor(1, 0.97, 0.86, a);
    titleShadow.setTextColor(0.16, 0.06, 0.05, a * 0.55);
    subLab.setTextColor(1, 0.94, 0.80, a * 0.9);
    red.setHide(true);
}

function act1(t) {
    var p = smooth(clamp(t / 6.4, 0, 1));
    var cx = lerp(-redH * RED_ASP * 0.7, w * 0.44, p);
    var walking = t < 6.4;
    var bob = walking ? Math.abs(Math.sin(t * 7.5)) * unit * 0.012 : 0;
    put(red, cx, feetY - bob, redH, RED_ASP);
    red.setRotate(walking ? Math.sin(t * 7.5) * 1.6 : 0);
    red.setColor(1, 1, 1, 1);
    sayLines(narr1, t);
    bubble("", 0, 0, 0);
}

// 第二幕后半段节拍（随语音节奏延后）
var P = 9.8;             // 扑击开始
var EAT = P + 1.2;       // 吞下
var WALK = EAT + 2.6;    // 走开
var GONE = WALK + 2.8;   // 离场

function act2(t) {
    // ---- 小红帽：站定，被扑倒后淡出 ----
    var redA = 1 - clamp((t - (P + 1.0)) / 0.7, 0, 1);
    var redH2 = redH * lerp(1, 0.55, clamp((t - (P + 1.0)) / 0.9, 0, 1));
    put(red, w * 0.44, feetY, redH2, RED_ASP);
    red.setColor(1, 1, 1, redA);
    red.setHide(t > P + 2.2);
    red.setRotate(clamp((t - (P + 1.0)) / 0.4, 0, 1) * -14);

    // ---- 大灰狼 ----
    var wcx = w * 0.63, wbot = feetY, whei = wolfH, asp = WOLF_ASP;
    var bob = 0;
    if (t < 1.8) {
        wcx = lerp(w * 1.15, w * 0.63, smooth(t / 1.8));
        bob = Math.abs(Math.sin(t * 9)) * unit * 0.010;
    } else if (t < P) {
        bob = Math.abs(Math.sin(t * 2.2)) * unit * 0.004;
    } else if (t < EAT) {
        var p = clamp((t - P) / 1.2, 0, 1);
        wcx = lerp(w * 0.63, w * 0.48, smooth(p));
        whei = wolfH * lerp(1, 1.45, smooth(p));
        bob = Math.sin(p * Math.PI) * unit * 0.05;
    } else if (t < WALK) {
        if (!wolfFat) setWolfTex("wolf_fat.png", true, false);
        asp = WOLFFAT_ASP;
        var q = clamp((t - EAT) / 0.9, 0, 1);
        whei = wolfH * lerp(1.45, 1.15, smooth(q));
        wcx = lerp(w * 0.48, w * 0.52, smooth(q));
        bob = Math.abs(Math.sin(t * 2.6)) * unit * 0.005;
    } else if (t < GONE) {
        asp = WOLFFAT_ASP;
        whei = wolfH * 1.15;
        wcx = lerp(w * 0.52, -w * 0.25, smooth((t - WALK) / 2.8));
        bob = Math.abs(Math.sin(t * 8)) * unit * 0.010;
    }
    if (t < GONE) {
        put(wolf, wcx, wbot - bob, whei, asp);
        wolf.setHide(false);
        wolf.setRotate(Math.sin(t * 8) * (t > WALK ? 3 : 0));
    } else {
        wolf.setHide(true);
    }

    // 扑击时的呼噜声 + 吞下的闪光
    if (t > P) sfxOnce("a2growl", "growl");
    flashA = t > EAT - 0.05 ? Math.max(0, 0.85 - (t - EAT + 0.05) * 2.6) : 0;

    // 对白（换算气泡锚点）
    var blist = [];
    for (var bi = 0; bi < bub2.length; bi++) {
        var L = bub2[bi];
        var cxB, bottomB;
        if (bi == 1) {
            cxB = w * 0.44;
            bottomB = feetY - redH2 - unit * 0.05;
        } else {
            cxB = wolfFat ? wcx : (wcx - whei * asp * 0.24);
            bottomB = feetY - whei - unit * 0.04;
        }
        blist.push([L[0], L[1], L[2], cxB, bottomB, L[5], L[6]]);
    }
    bubbleLines(blist, t);
    sayLines(narr2, t);
}

function act3(t) {
    // ---- 大灰狼躺在地上 ----
    var wolfSleepH = unit * 0.30;
    var wcx = w * 0.40;
    var wolfAlive = t > 9.8 && t < 12.6;
    if (!wolfAlive) {
        if (t <= 6.5) {
            if (wolfFat || wolfOpen) setWolfTex("wolf_sleep.png", false, false);
        } else if (wolfOpen == false) {
            setWolfTex("wolf_open.png", false, true);
        }
    }

    if (t < 12.6) {
        if (!wolfAlive) {
            put(wolf, wcx, feetY + unit * 0.01, wolfSleepH, WOLFSLEEP_ASP);
            wolf.setHide(false);
            wolf.setColor(1, 1, 1, 1);
        } else {
            // 醒来逃跑：面向左，向左逃
            if (wolfOpen || wolfFat) setWolfTex("wolf.png", false, false);
            var p = clamp((t - 9.8) / 2.8, 0, 1);
            var cx2 = lerp(wcx, -w * 0.30, smooth(p));
            var hh3 = lerp(wolfH, wolfH * 0.85, p);
            if (t < 10.7) hh3 = wolfH * lerp(0.5, 1.0, clamp((t - 9.8) / 0.9, 0, 1));
            put(wolf, cx2, feetY - Math.abs(Math.sin(t * 11)) * unit * 0.02, hh3, WOLF_ASP);
            wolf.setHide(false);
            wolf.setRotate(Math.sin(t * 11) * 4);
        }
    } else {
        wolf.setHide(true);
    }

    // ---- ZZZ ----
    if (t < 6.6) {
        var wa = clamp(t / 0.5, 0, 1) * (1 - clamp((t - 6.0) / 0.6, 0, 1));
        var zw = wolfSleepH * WOLFSLEEP_ASP;
        var zx = wcx + zw * 0.32;
        var zy = feetY - wolfSleepH - unit * 0.02 - Math.sin(t * 2.2) * unit * 0.012;
        var tw = textWidth("Z  z  z", zzzSize);
        zzzLab.setPosition(Math.round(zx - tw / 2), Math.round(zy));
        zzzLab.setTextColor(0.24, 0.26, 0.40, wa * 0.9);
        zzzLab.setHide(wa <= 0.02);
    } else {
        zzzLab.setHide(true);
    }

    // ---- 外婆 ----
    var gcx;
    if (t < 4.0) {
        gcx = lerp(w * 1.10, w * 0.74, smooth(t / 4.0));
    } else if (t < 6.6) {
        gcx = lerp(w * 0.74, w * 0.62, smooth((t - 4.0) / 2.6));
    } else if (t < 12.6) {
        gcx = w * 0.62;
    } else {
        gcx = lerp(w * 0.62, w * 0.63, smooth((t - 12.6) / 2.0));
    }
    var gbob = (t < 6.6) ? Math.abs(Math.sin(t * 7)) * unit * 0.010 : 0;
    put(grandma, gcx, feetY - gbob, gmaH, GMA_ASP);
    grandma.setHide(t > 19.8);

    // ---- 剪刀 ----
    var scx = gcx + gmaH * GMA_ASP * 0.34;
    var scy = feetY - gmaH * 0.40 - gbob;
    scissors.setSize(unit * 0.085, unit * 0.085);
    scissors.setPosition(Math.round(scx), Math.round(scy - unit * 0.085 * 0.5));
    var snip = (t > 4.6 && t < 7.0) ? Math.sin(t * 14) * 16 : 0;
    scissors.setRotate(snip);
    scissors.setHide(!(t > 4.4 && t < 7.2));

    // 剪开瞬间闪光
    flashA = (t > 6.45) ? Math.max(0, 0.7 - (t - 6.45) * 2.2) : 0;
    if (t > 6.45) sfxOnce("a3snip", "snip");

    // ---- 小红帽从肚子里出来 ----
    if (t > 7.2) {
        var q = clamp((t - 7.2) / 1.6, 0, 1);
        var rcx = lerp(wcx + unit * 0.06, w * 0.44, smooth(q));
        var rh = redH * lerp(0.35, 1, smooth(q));
        var rbot = lerp(feetY - wolfSleepH * 0.35, feetY, smooth(q));
        put(red, rcx, rbot, rh, RED_ASP);
        red.setRotate(0);
        red.setColor(1, 1, 1, clamp((t - 7.2) / 0.5, 0, 1));
        red.setHide(false);
    } else {
        red.setHide(true);
    }

    // ---- 爱心 ----
    if (t > 12.4 && !heartsOn) resetHearts();
    if (t > 12.4) sfxOnce("a3heart", "sparkle");

    sayLines(narr3, t);
    bubble("", 0, 0, 0);
}

function act4(t) {
    // 结局定格
    var rcx = w * 0.33, gcx = w * 0.58;
    put(red, rcx, feetY, redH, RED_ASP);
    red.setColor(1, 1, 1, 1);
    red.setHide(false);
    red.setRotate(0);

    put(grandma, gcx, feetY, gmaH, GMA_ASP);
    grandma.setColor(1, 1, 1, 1);
    grandma.setHide(false);

    wolf.setHide(true);
    scissors.setHide(true);
    zzzLab.setHide(true);
    bubble("", 0, 0, 0);

    if (!heartsOn) resetHearts();

    // 标题
    var a = clamp((t - 0.6) / 1.0, 0, 1);
    titleLab.setTextColor(1, 0.97, 0.84, a);
    titleShadow.setTextColor(0.16, 0.06, 0.05, a * 0.5);
    titleLab.setHide(a <= 0.01);
    titleShadow.setHide(a <= 0.01);
    subLab.setTextColor(0.32, 0.20, 0.14, a * 0.95);
    subLab.setHide(a <= 0.01);

    var ta = (0.55 + 0.45 * Math.sin(t * 3.2)) * clamp((t - 1.6) / 0.8, 0, 1);
    tipLab.setTextColor(1, 1, 1, ta * 0.95);
    tipLab.setHide(false);
    if (t > 0.5) sfxOnce("a4heart", "sparkle");
    sayLines(narr4, t);
}

// ---------------------------------------------------------------------------
// 爱心动画
// ---------------------------------------------------------------------------
function resetHearts() {
    for (var i = 0; i < HEART_N; i++) {
        var hh3 = hearts[i];
        hh3.x = w * (0.28 + Math.random() * 0.44);
        hh3.y = feetY - unit * (0.05 + Math.random() * 0.45);
        hh3.vy = unit * (0.10 + Math.random() * 0.14);
        hh3.ph = Math.random() * 6.283;
        hh3.n.setHide(false);
    }
    heartsOn = true;
}

function updHearts(time, tt) {
    if (!heartsOn) return;
    for (var i = 0; i < HEART_N; i++) {
        var hh4 = hearts[i];
        hh4.y -= hh4.vy * time;
        if (hh4.y < -unit * 0.06) {
            hh4.y = feetY + unit * 0.02;
            hh4.x = w * (0.26 + Math.random() * 0.46);
        }
        var sway = Math.sin(tt * 1.8 + hh4.ph) * unit * 0.014;
        var sz = unit * (0.042 + 0.012 * Math.sin(tt * 2.4 + hh4.ph));
        hh4.n.setSize(sz, sz / HEART_ASP);
        hh4.n.setPosition(Math.round(hh4.x + sway - sz / 2), Math.round(hh4.y));
        hh4.n.setColor(1, 1, 1, clamp((feetY - hh4.y) / (unit * 0.35), 0.25, 0.95));
    }
}

// ---------------------------------------------------------------------------
// 天空 / 云
// ---------------------------------------------------------------------------
var skyTop = [0.44, 0.68, 0.94];
var skyBot = [0.90, 0.93, 0.90];

function updSky(mood) {
    var top = [lerp(skyTop[0], 0.30, mood), lerp(skyTop[1], 0.34, mood), lerp(skyTop[2], 0.54, mood)];
    var bot = [lerp(skyBot[0], 0.66, mood), lerp(skyBot[1], 0.56, mood), lerp(skyBot[2], 0.58, mood)];
    for (var i = 0; i < skyRows; i++) {
        var k = i / (skyRows - 1);
        skyBars[i].setColor(
            lerp(top[0], bot[0], k),
            lerp(top[1], bot[1], k),
            lerp(top[2], bot[2], k), 1);
    }
}

var tAll = 0;

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------
scene.upDate((time) => {
    if (time > 0.1) time = 0.016;
    tAll += time;
    actT += time;

    // ---------- 转场 ----------
    if (trans) {
        trans.t += time;
        var cur = 0;
        if (trans.t < trans.d1) {
            cur = trans.t / trans.d1;
        } else {
            if (!trans.done) {
                trans.done = true;
                startAct(trans.to);
            }
            var k2 = (trans.t - trans.d1) / trans.d2;
            cur = k2 >= 1 ? 0 : 1 - k2;
            if (k2 >= 1) trans = null;
        }
        curtain.setColor(0.04, 0.02, 0.06, clamp(cur, 0, 1));
    } else {
        curtain.setColor(0.04, 0.02, 0.06, 0);
    }

    // ---------- 背景动效 ----------
    for (var i = 0; i < clouds.length; i++) {
        var cl = clouds[i];
        var pos = cl.n.getPosition();
        var nx = pos.x + cl.speed * time;
        if (nx > w) nx = -cl.w;
        cl.n.setPosition(nx, pos.y);
    }
    var pulse = 1 + 0.05 * Math.sin(tAll * 1.4);
    var gs = sunSize * 2.4 * pulse;
    glow.setSize(gs, gs);
    glow.setPosition(sunCX - gs / 2 + sunSize / 2, sunTopY + sunSize / 2 - gs / 2);
    sun.setColor(1, lerp(0.92, 0.98, 0.5 + 0.5 * Math.sin(tAll * 0.9)), 0.72, 1);

    // 天空情绪：第二幕后半段转阴沉
    var mood = 0;
    if (act == 2) mood = smooth(clamp((actT - 6.4) / 2.0, 0, 1)) * 0.75;
    if (act == 1) mood = 0;
    updSky(mood);

    // ---------- 幕脚本 ----------
    if (act == 0) act0(actT);
    else if (act == 1) act1(actT);
    else if (act == 2) act2(actT);
    else if (act == 3) act3(actT);
    else act4(actT);

    updHearts(time, tAll);

    // ---------- 幕标 ----------
    var chapTxt = "";
    if (act == 1) chapTxt = "第一幕 · 乡间小路上";
    else if (act == 2) chapTxt = "第二幕 · 遇见大灰狼";
    else if (act == 3) chapTxt = "第三幕 · 外婆的剪刀";
    if (chapTxt != "") {
        var ca = clamp(actT / 0.7, 0, 1) * (1 - clamp((actT - (DUR[act] - 0.9)) / 0.8, 0, 1));
        if (ca > 0.02) {
            if (chapTxt != chapText) {
                chapText = chapTxt;
                chapLab.setText(chapTxt);
            }
            chapLab.setPosition(Math.round(w * 0.04), Math.round(h * 0.035));
            chapLab.setTextColor(0.16, 0.14, 0.20, ca * 0.55);
            chapLab.setHide(false);
        } else {
            chapLab.setHide(true);
        }
    } else {
        chapText = "";
        chapLab.setHide(true);
    }

    // ---------- 闪光 ----------
    flash.setColor(1, 1, 1, clamp(flashA, 0, 1));
    flashA = 0;

    // ---------- 自动推进 ----------
    if (!trans && actT > DUR[act]) goTo((act + 1) % 5);
});

// ---------------------------------------------------------------------------
// 交互
// ---------------------------------------------------------------------------
scene.onPress((x, y) => { armAudio(); advance(); });

game.setKeyCallBack((key, action) => {
    if (action == 0) {
        armAudio();
        if (key == 82) goTo(0);        // R 重播
        else if (key == 32) advance(); // 空格 下一幕
    }
});

startAct(0);

game.run();
