// ---------------------------------------------------------------------------
// 六点大逃亡（Off-Work Escape）—— 职场爆笑互动短剧 · 开维游戏引擎
// 三幕剧情：
//   第一幕「17:58 的工位」倒计时下班 + 摸鱼/躲领导巡视
//   第二幕「冲锋！大门」三车道躲避障碍 + 捡金币
//   第三幕「领导的来电」剧情选择，三个结局（含隐藏反卷结局）
// 操作：空格/点击=主行动（开始/摸鱼/推进剧情/选择）；A/D 或 ←/→ 移动；
//       触屏拖动；P 暂停；1/2/3 选结局；R 回到标题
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
window.setTitle("六点大逃亡");
window.setIcon(res.getTexture("img/logo.png"));

var scene = new Scene();
scene.setColor(0.07, 0.05, 0.12, 1);
game.pushScene(scene);

var AudioClass = (typeof AudioEngine != "undefined" && AudioEngine) ? AudioEngine : Audio;
var audio = new AudioClass();
audio.setMusicVolume(0.16);
audio.setSoundVolume(0.85);
function sfx(name) { try { audio.playSound("sound/" + name + ".ogg"); } catch (e) { } }
var bgmStarted = false;
function startBgm() {
    if (bgmStarted) return;
    bgmStarted = true;
    try { audio.playMusic("sound/bgm.ogg"); } catch (e) { }
}

// ---------------------------------------------------------------------------
// 竖屏舞台居中：宽屏（PC 浏览器）时中间为 9:16 舞台，两侧留白
// ---------------------------------------------------------------------------
var VW = Math.min(w, h * 9 / 16);
var VH = h;
var OX = (w - VW) / 2;
function PX(fx) { return OX + VW * fx; }
function PY(fy) { return VH * fy; }
function FS(n) { return Math.max(12, Math.round(VW * n)); }
var FONT = "font/simhei.ttf";

var C = {
    white: [1, 1, 1, 1], black: [0, 0, 0, 1],
    gold: [1, 0.86, 0.42, 1], orange: [1, 0.62, 0.24, 1],
    red: [1, 0.42, 0.36, 1], green: [0.42, 0.92, 0.55, 1],
    blue: [0.45, 0.78, 1, 1], pale: [0.78, 0.84, 0.96, 1],
    dark: [0.12, 0.09, 0.18, 1], yellow: [1, 0.82, 0.28, 1]
};
function rgba(c, a) { return [c[0], c[1], c[2], (a === undefined ? c[3] : a)]; }

// ---------------------------------------------------------------------------
// 节点工具
// ---------------------------------------------------------------------------
var G = { title: [], a1: [], a2: [], a3: [], end: [], card: [], pause: [] };

function addNodeTo(n, group) { scene.addNode(n); if (group) group.push(n); return n; }

function addRect(x, y, rw, rh, c, group, alpha) {
    var n = new Node();
    n.setSize(Math.max(1, rw), Math.max(1, rh));
    n.setPosition(x, y);
    n.setColor(c[0], c[1], c[2], (alpha === undefined ? c[3] : alpha));
    return addNodeTo(n, group);
}
function addSprite(tex, x, y, sw, sh, group) {
    var s = new Sprite();
    s.setTexture(res.getTexture(tex));
    s.setSize(sw, sh);
    s.setPosition(x, y);
    return addNodeTo(s, group);
}
function textWidth(str, size) {
    var total = 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
        var code = str.charCodeAt(i);
        if (str.charAt(i) == "\n") { continue; }
        total += (code > 255) ? size : size * 0.56;
    }
    return total;
}
function mkLabel(size, color, group) {
    var l = new Label();
    l.setFont(FONT, size);
    l.setColor(0, 0, 0, 0);
    l.setTextColor(color[0], color[1], color[2], color[3]);
    return addNodeTo(l, group);
}
// 单行文字，align: center 时 cxOrX 为中心点，right 时为右边界，否则为左边界
function place(l, text, size, cxOrX, y, align, color) {
    if (color) l.setTextColor(color[0], color[1], color[2], color[3]);
    l.setText(text);
    var tw = textWidth(text, size);
    var bw = Math.max(tw + 10, size * 1.6);
    l.setSize(bw, Math.round(size * 1.45));
    var x = (align === "center") ? (cxOrX - bw / 2)
        : (align === "right" ? (cxOrX - bw) : cxOrX);
    l.setPosition(x, y);
    return { x: x, y: y, w: bw, h: size * 1.45 };
}
// 固定宽多行
function placeML(l, text, size, x, y, width, lines) {
    l.setText(text);
    l.setSize(width, Math.round(size * 1.5 * lines + 6));
    l.setPosition(x, y);
}
function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
function showOnly(name) {
    var keys = ["title", "a1", "a2", "a3", "end"];
    for (var i = 0; i < keys.length; i++) {
        var arr = G[keys[i]];
        for (var j = 0; j < arr.length; j++) arr[j].setHide(keys[i] !== name);
    }
}

// 飘字池
function makeFloatPool(group, n, size) {
    var arr = [];
    for (var i = 0; i < n; i++) {
        var l = mkLabel(size, C.white, group);
        l.setHide(true);
        arr.push({ lab: l, t: 0, life: 0.9, x: 0, y: 0 });
    }
    return arr;
}
function spawnFloat(pool, text, cx, y, color) {
    for (var i = 0; i < pool.length; i++) {
        var f = pool[i];
        if (f.t > 0) continue;
        f.t = 0.0001; f.life = 0.95; f.x = cx; f.y = y; f.col = color || C.gold;
        f.lab.setHide(false);
        var info = place(f.lab, text, FS(0.034), cx, y, "center", f.col);
        f.w = info.w;
        return;
    }
}
function updateFloats(pool, dt) {
    for (var i = 0; i < pool.length; i++) {
        var f = pool[i];
        if (f.t <= 0) continue;
        f.t += dt;
        if (f.t >= f.life) { f.t = 0; f.lab.setHide(true); continue; }
        f.y -= VH * 0.07 * dt;
        var a = Math.max(0, 1 - f.t / f.life);
        f.lab.setPosition(f.x - (f.w || 40) / 2, f.y);
        f.lab.setTextColor(f.col[0], f.col[1], f.col[2], a);
    }
}

// 彩纸粒子
function makeConfetti(group, n) {
    var palette = [
        [1, 0.84, 0.35, 1], [1, 0.45, 0.55, 1], [0.4, 0.85, 1, 1],
        [0.55, 0.95, 0.6, 1], [0.8, 0.6, 1, 1]
    ];
    var arr = [];
    for (var i = 0; i < n; i++) {
        var s = addSprite("img/star.png", 0, 0, VW * 0.028, VW * 0.028, group);
        var c = palette[i % palette.length];
        s.setColor(c[0], c[1], c[2], 1);
        s.setHide(true);
        arr.push({ s: s, x: 0, y: 0, spd: 0, drift: 0, ph: Math.random() * 6.28, rot: 0 });
    }
    return arr;
}
function burstConfetti(arr) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.x = OX + Math.random() * VW;
        p.y = PY(-0.05) - Math.random() * VH * 0.3;
        p.spd = VH * (0.10 + Math.random() * 0.16);
        p.drift = VW * (0.02 + Math.random() * 0.05);
        p.rot = Math.random() * 360;
        p.s.setHide(false);
        p.s.setPosition(p.x, p.y);
    }
}
function updateConfetti(arr, dt) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        if (p.s.isHide()) continue;
        p.ph += dt * 3;
        p.y += p.spd * dt;
        p.x += Math.sin(p.ph) * p.drift * dt * 6;
        p.rot += dt * 180;
        p.s.setPosition(p.x, p.y);
        p.s.setRotate(p.rot);
        if (p.y > VH + 30) p.s.setHide(true);
    }
}

// ---------------------------------------------------------------------------
// 全局状态
// ---------------------------------------------------------------------------
var state = "TITLE";           // TITLE / CARD / A1 / A2 / A3 / END
var paused = false;
var titleT = 0;
var cardT = 0, cardDur = 2.2, cardNext = "";
var seenEndings = { 1: false, 2: false, 3: false };

// 第一幕
var clockSec = 17 * 3600 + 58 * 60;
var a1T = 0, tickAcc = 0;
var hope = 0, caught = 0, fishCd = 0, fishPress = 0;
var bossState = "wait", bossT = 3.0, bossCaughtThisRound = false, bossSayT = 0;
var BOSS_LINES = ["小周，我看你很闲啊？", "这个方案，不急是吧？", "下班这么积极，活儿干完了？"];

// 第二幕
var a2T = 0, dist = 0, coins = 0, hits = 0;
var runnerFX = 0.5, dragFrac = 0.5, dragging = false;
var stunT = 0, spawnT = 1.0, coinT = 1.8, toastIdx = -1;
var a2FlashA = 0;

// 第三幕
var a3T = 0, phoneRingT = 0;
var phoneShown = false, boss3Shown = false, choiceShown = false, canEnd3 = false;

// 结局
var endingId = 0;

// ---------------------------------------------------------------------------
// 标题屏
// ---------------------------------------------------------------------------
addRect(0, 0, w, h, [0.05, 0.03, 0.10, 1], G.title);
addSprite("img/bg_outside.png", OX, 0, VW, VH, G.title);
addRect(OX, 0, VW, VH, [0.06, 0.04, 0.12, 0.45], G.title);
addSprite("img/logo.png", PX(0.06), PY(0.085), VW * 0.88, VW * 0.44, G.title);

var titleTag = mkLabel(FS(0.040), C.gold, G.title);
place(titleTag, "一个关于下班、自由与加班的互动短剧", FS(0.040), PX(0.5), PY(0.345), "center");

var startLab = mkLabel(FS(0.052), C.white, G.title);
place(startLab, "【 点击 / 按空格 开始 】", FS(0.052), PX(0.5), PY(0.445), "center");

var featLab = mkLabel(FS(0.030), C.pale, G.title);
placeML(featLab, "第一幕：倒数下班 · 极限摸鱼\n第二幕：冲锋大门 · 躲避障碍\n第三幕：领导来电 · 命运选择",
    FS(0.030), PX(0.14), PY(0.545), VW * 0.72, 3);

var seenLabTitle = mkLabel(FS(0.028), C.green, G.title);
place(seenLabTitle, "结局收集 0 / 3", FS(0.028), PX(0.5), PY(0.72), "center");

var footLab = mkLabel(FS(0.023), [0.7, 0.74, 0.86, 0.7], G.title);
place(footLab, "KaiweiEngine 互动短剧 · 建议开启声音 · 全程约 3 分钟", FS(0.023), PX(0.5), PY(0.905), "center");

// ---------------------------------------------------------------------------
// 第一幕：办公室
// ---------------------------------------------------------------------------
addSprite("img/bg_office.png", OX, 0, VW, VH, G.a1);

// 顶部 HUD
addRect(PX(0.03), PY(0.018), VW * 0.94, VH * 0.108, [0.16, 0.10, 0.08, 0.55], G.a1);
var timeLab = mkLabel(FS(0.066), C.gold, G.a1);
place(timeLab, "17:58:00", FS(0.066), PX(0.065), PY(0.030), "left");
var remainLab = mkLabel(FS(0.030), C.white, G.a1);
place(remainLab, "距离下班 02:00", FS(0.030), PX(0.068), PY(0.088), "left");
var caughtLab = mkLabel(FS(0.032), C.red, G.a1);
place(caughtLab, "被抓 0 次", FS(0.032), PX(0.972), PY(0.048), "right");

// 归心值（深色衬底保证对比度）
addRect(PX(0.045), PY(0.130), VW * 0.91, VH * 0.034, [0.14, 0.09, 0.06, 0.42], G.a1);
var hopeTitleLab = mkLabel(FS(0.032), C.white, G.a1);
place(hopeTitleLab, "归心值", FS(0.032), PX(0.062), PY(0.134), "left");
addRect(PX(0.205), PY(0.143), VW * 0.56, VH * 0.020, [0, 0, 0, 0.45], G.a1);
var hopeFill = addRect(PX(0.205), PY(0.143), VW * 0.002, VH * 0.020, C.gold, G.a1);
var hopeValLab = mkLabel(FS(0.030), C.gold, G.a1);
place(hopeValLab, "0", FS(0.030), PX(0.945), PY(0.134), "right");

// 警告
var warnLab = mkLabel(FS(0.044), C.yellow, G.a1);
place(warnLab, "", FS(0.044), PX(0.5), PY(0.185), "center");
warnLab.setHide(true);

// 领导 + 气泡
var bossSprite = addSprite("img/boss.png", PX(1.05), PY(0.205), VW * 0.28, VW * 0.317, G.a1);
var bossBubble = addRect(PX(0.50), PY(0.150), VW * 0.46, VH * 0.062, [1, 0.97, 0.92, 0.96], G.a1);
var bossSayLab = mkLabel(FS(0.028), [0.45, 0.12, 0.12, 1], G.a1);
placeML(bossSayLab, "", FS(0.028), PX(0.515), PY(0.158), VW * 0.43, 2);
bossBubble.setHide(true); bossSayLab.setHide(true); bossSprite.setHide(true);

// 主角 + 前景工位
var workerSprite = addSprite("img/worker.png", PX(0.33), PY(0.330), VW * 0.34, VW * 0.464, G.a1);
addSprite("img/desk_front.png", OX, PY(0.545), VW, VW * 0.574, G.a1);

// 摸鱼按钮
var fishBtn = addSprite("img/btn_o.png", PX(0.24), PY(0.648), VW * 0.52, VW * 0.170, G.a1);
var fishLab = mkLabel(FS(0.066), C.white, G.a1);
place(fishLab, "摸 鱼 !", FS(0.066), PX(0.5), PY(0.690), "center");
var FISH_RECT = { x: PX(0.24), y: PY(0.648), w: VW * 0.52, h: VW * 0.170 };

// 对白框
addRect(PX(0.05), PY(0.782), VW * 0.90, VH * 0.158, [0.07, 0.05, 0.12, 0.82], G.a1);
var nameBox1Node = addRect(PX(0.07), PY(0.760), VW * 0.20, VH * 0.034, C.orange, G.a1);
var dlg1Name = mkLabel(FS(0.028), C.white, G.a1);
place(dlg1Name, "旁白", FS(0.028), PX(0.17), PY(0.763), "center");
var dlg1Text = mkLabel(FS(0.036), C.white, G.a1);
placeML(dlg1Text, "", FS(0.036), PX(0.08), PY(0.792), VW * 0.84, 3);
var dlg1Hint = mkLabel(FS(0.023), [0.78, 0.82, 0.94, 0.9], G.a1);
place(dlg1Hint, "点击 / 空格 继续 >>", FS(0.023), PX(0.972), PY(0.915), "right");

var a1Float = makeFloatPool(G.a1, 10, FS(0.034));
var a1Flash = addRect(OX, 0, VW, VH, [0.9, 0.12, 0.1, 0], G.a1);
var flash1A = 0;

// ---------------------------------------------------------------------------
// 第二幕：冲刺
// ---------------------------------------------------------------------------
addSprite("img/bg_hall.png", OX, 0, VW, VH, G.a2);
// 地毯滚动条
var dashes = [];
for (var di = 0; di < 16; di++) {
    var dy = (di / 15) * VH;
    var dnode = addRect(PX(0.30), dy, VW * 0.40, 7, [1, 1, 1, 0.16], G.a2);
    dashes.push({ n: dnode, y: dy });
}
// HUD
addRect(PX(0.03), PY(0.018), VW * 0.94, VH * 0.098, [0.06, 0.10, 0.18, 0.55], G.a2);
var distLab = mkLabel(FS(0.032), C.white, G.a2);
place(distLab, "大门距离", FS(0.032), PX(0.06), PY(0.026), "left");
addRect(PX(0.06), PY(0.066), VW * 0.56, VH * 0.018, [0, 0, 0, 0.45], G.a2);
var distFill = addRect(PX(0.06), PY(0.066), VW * 0.002, VH * 0.018, C.green, G.a2);
var coinLab2 = mkLabel(FS(0.038), C.gold, G.a2);
place(coinLab2, "¥ 0", FS(0.038), PX(0.66), PY(0.024), "left");
var hitLab2 = mkLabel(FS(0.028), C.red, G.a2);
place(hitLab2, "踉跄 0", FS(0.028), PX(0.66), PY(0.068), "left");
var pauseLab = mkLabel(FS(0.028), [1, 1, 1, 0.9], G.a2);
place(pauseLab, "暂停 P", FS(0.028), PX(0.972), PY(0.042), "right");
var PAUSE_RECT = { x: PX(0.84), y: PY(0.018), w: VW * 0.15, h: VH * 0.06 };

// 提示条
addRect(PX(0.08), PY(0.132), VW * 0.84, VH * 0.058, [0, 0, 0, 0.55], G.a2);
var toastLab = mkLabel(FS(0.032), C.white, G.a2);
place(toastLab, "", FS(0.032), PX(0.5), PY(0.145), "center");

// 奔跑主角
var runnerSprite = addSprite("img/runner.png", PX(0.415), PY(0.76), VW * 0.17, VW * 0.232, G.a2);

// 障碍池
var OBS_TYPES = [
    { tex: "img/chair.png", w: 0.150, h: 0.167, r: 0.060 },
    { tex: "img/box.png", w: 0.140, h: 0.140, r: 0.058 },
    { tex: "img/colleague.png", w: 0.150, h: 0.210, r: 0.062 }
];
var obstacles = [];
for (var oi = 0; oi < 10; oi++) {
    var os = addSprite("img/chair.png", -400, -400, VW * 0.15, VW * 0.167, G.a2);
    os.setHide(true);
    obstacles.push({ s: os, active: false, x: 0, y: 0, w: 0, h: 0, r: 0, v: 1 });
}
var coinPool = [];
for (var ci = 0; ci < 8; ci++) {
    var cs = addSprite("img/coin.png", -400, -400, VW * 0.075, VW * 0.075, G.a2);
    cs.setHide(true);
    coinPool.push({ s: cs, active: false, x: 0, y: 0, r: VW * 0.05 });
}
var a2Float = makeFloatPool(G.a2, 10, FS(0.032));
var a2Flash = addRect(OX, 0, VW, VH, [0.9, 0.15, 0.1, 0], G.a2);

// 暂停层
addRect(0, 0, w, h, [0.03, 0.02, 0.07, 0.62], G.pause);
var pauseTitle = mkLabel(FS(0.075), C.white, G.pause);
place(pauseTitle, "已暂停", FS(0.075), PX(0.5), PY(0.40), "center");
var pauseHint = mkLabel(FS(0.034), C.pale, G.pause);
place(pauseHint, "按 P 或点击画面继续", FS(0.034), PX(0.5), PY(0.50), "center");
for (var pi = 0; pi < G.pause.length; pi++) G.pause[pi].setHide(true);

// ---------------------------------------------------------------------------
// 第三幕：门外 + 领导来电
// ---------------------------------------------------------------------------
addSprite("img/bg_outside.png", OX, 0, VW, VH, G.a3);
var act3Chapter = mkLabel(FS(0.038), C.white, G.a3);
place(act3Chapter, "第三幕 · 领导的来电", FS(0.038), PX(0.5), PY(0.035), "center");

var confetti3 = makeConfetti(G.a3, 24);
var happyWorker = addSprite("img/worker.png", PX(0.34), PY(0.115), VW * 0.32, VW * 0.436, G.a3);
var phoneSprite = addSprite("img/phone.png", PX(0.40), PY(0.235), VW * 0.20, VW * 0.20, G.a3);
phoneSprite.setHide(true);
var boss3Sprite = addSprite("img/boss.png", PX(0.35), PY(0.130), VW * 0.30, VW * 0.34, G.a3);
boss3Sprite.setHide(true);

addRect(PX(0.05), PY(0.498), VW * 0.90, VH * 0.148, [0.07, 0.05, 0.12, 0.85], G.a3);
addRect(PX(0.07), PY(0.476), VW * 0.20, VH * 0.030, [0.55, 0.20, 0.24, 1], G.a3);
var dlg3Name = mkLabel(FS(0.027), C.white, G.a3);
place(dlg3Name, "领导", FS(0.027), PX(0.17), PY(0.4785), "center");
var dlg3Text = mkLabel(FS(0.035), C.white, G.a3);
placeML(dlg3Text, "", FS(0.035), PX(0.08), PY(0.508), VW * 0.84, 3);

// 三个选择按钮
var choiceRects = [];
var choiceBtns = [];
var choiceLabs = [];
var CHOICE_YS = [0.652, 0.758, 0.864];
var CHOICE_TEX = ["img/btn_o.png", "img/btn_b.png", "img/btn_g.png"];
var CHOICE_TXT = [
    "① 好的领导，我马上回来…",
    "② 假装信号不好：喂？喂？",
    "③ 跟领导谈加班费！"
];
for (var chi = 0; chi < 3; chi++) {
    var bx = PX(0.23), by = PY(CHOICE_YS[chi]), bw = VW * 0.54, bh = VW * 0.176;
    var bsp = addSprite(CHOICE_TEX[chi], bx, by, bw, bh, G.a3);
    var blab = mkLabel(FS(0.030), C.white, G.a3);
    place(blab, CHOICE_TXT[chi], FS(0.030), bx + bw / 2, by + bh / 2 - FS(0.030) * 0.72, "center");
    bsp.setHide(true); blab.setHide(true);
    choiceBtns.push(bsp); choiceLabs.push(blab);
    choiceRects.push({ x: bx, y: by, w: bw, h: bh, id: chi + 1 });
}
var choiceHint = mkLabel(FS(0.024), [0.8, 0.84, 0.96, 0.8], G.a3);
place(choiceHint, "也可以按键盘 1 / 2 / 3", FS(0.024), PX(0.5), PY(0.965), "center");
choiceHint.setHide(true);

// ---------------------------------------------------------------------------
// 结局屏
// ---------------------------------------------------------------------------
addSprite("img/bg_outside.png", OX, 0, VW, VH, G.end);
var endOverlay = addRect(OX, 0, VW, VH, [0.05, 0.04, 0.12, 0.55], G.end);
var confettiEnd = makeConfetti(G.end, 18);
var endTag = mkLabel(FS(0.044), C.gold, G.end);
place(endTag, "", FS(0.044), PX(0.5), PY(0.075), "center");
var endTitle = mkLabel(FS(0.072), C.white, G.end);
place(endTitle, "", FS(0.072), PX(0.5), PY(0.145), "center");
var endLine1 = mkLabel(FS(0.036), C.pale, G.end);
place(endLine1, "", FS(0.036), PX(0.5), PY(0.265), "center");
var endLine2 = mkLabel(FS(0.036), C.pale, G.end);
place(endLine2, "", FS(0.036), PX(0.5), PY(0.325), "center");
var endLine3 = mkLabel(FS(0.036), C.pale, G.end);
place(endLine3, "", FS(0.036), PX(0.5), PY(0.385), "center");
var statsLab = mkLabel(FS(0.031), C.gold, G.end);
place(statsLab, "", FS(0.031), PX(0.5), PY(0.485), "center");
var seenLabEnd = mkLabel(FS(0.029), C.green, G.end);
place(seenLabEnd, "", FS(0.029), PX(0.5), PY(0.545), "center");
var restartBtn = addSprite("img/btn_b.png", PX(0.24), PY(0.655), VW * 0.52, VW * 0.170, G.end);
var restartLab = mkLabel(FS(0.042), C.white, G.end);
place(restartLab, "再演一次 (R)", FS(0.042), PX(0.5), PY(0.697), "center");
var endTip = mkLabel(FS(0.027), [0.82, 0.86, 0.97, 0.85], G.end);
place(endTip, "点击画面 / 空格 回到标题", FS(0.027), PX(0.5), PY(0.82), "center");

// ---------------------------------------------------------------------------
// 幕间卡片
// ---------------------------------------------------------------------------
addRect(0, 0, w, h, [0.05, 0.03, 0.10, 0.78], G.card);
var cardTitleLab = mkLabel(FS(0.085), C.gold, G.card);
place(cardTitleLab, "", FS(0.085), PX(0.5), PY(0.38), "center");
var cardSubLab = mkLabel(FS(0.044), C.white, G.card);
place(cardSubLab, "", FS(0.044), PX(0.5), PY(0.49), "center");
var cardHintLab = mkLabel(FS(0.027), [0.7, 0.74, 0.9, 0.7], G.card);
place(cardHintLab, "（点击 / 空格 跳过）", FS(0.027), PX(0.5), PY(0.59), "center");
for (var ci2 = 0; ci2 < G.card.length; ci2++) G.card[ci2].setHide(true);

showOnly("title");

// ---------------------------------------------------------------------------
// 对白系统（打字机 + 自动推进）
// ---------------------------------------------------------------------------
var DLG = { ui: null, items: [], i: 0, n: 0, t: 0, active: false, cb: null };
var NAME_STYLE = {
    "旁白": [0.30, 0.36, 0.50, 1],
    "手机": [0.10, 0.55, 0.62, 1],
    "领导": [0.69, 0.20, 0.24, 1],
    "我": [0.20, 0.55, 0.32, 1]
};
function dlgRun(ui, items, cb) {
    DLG.ui = ui; DLG.items = items; DLG.i = 0; DLG.cb = cb; DLG.active = true;
    dlgShowItem();
}
function dlgShowItem() {
    var it = DLG.items[DLG.i];
    DLG.n = 0; DLG.t = 0;
    DLG.ui.nameLab.setText(it.who);
    var nc = NAME_STYLE[it.who] || NAME_STYLE["旁白"];
    DLG.ui.nameBox.setColor(nc[0], nc[1], nc[2], 1);
    DLG.ui.textLab.setText("");
    if (it.evt) { try { it.evt(); } catch (e) { } }
}
function dlgUpdate(dt) {
    if (!DLG.active || !DLG.ui) return;
    var it = DLG.items[DLG.i];
    DLG.t += dt;
    var full = it.t;
    DLG.n = Math.min(full.length, Math.floor(DLG.t * 38));
    DLG.ui.textLab.setText(full.substring(0, DLG.n));
    if (DLG.n >= full.length && DLG.t > full.length / 38 + (it.hold || 1.6)) dlgNext();
}
function dlgNext() {
    if (!DLG.active) return;
    var it = DLG.items[DLG.i];
    if (DLG.n < it.t.length) { DLG.n = it.t.length; DLG.ui.textLab.setText(it.t); return; }
    DLG.i++;
    if (DLG.i >= DLG.items.length) {
        DLG.active = false;
        if (DLG.cb) { var cb = DLG.cb; DLG.cb = null; cb(); }
    } else {
        dlgShowItem();
    }
}

// ---------------------------------------------------------------------------
// 流程切换
// ---------------------------------------------------------------------------
function gotoTitle() {
    state = "TITLE";
    paused = false;
    for (var i = 0; i < G.pause.length; i++) G.pause[i].setHide(true);
    for (var j = 0; j < G.card.length; j++) G.card[j].setHide(true);
    showOnly("title");
    seenLabTitle.setText("结局收集 " + countSeen() + " / 3");
}
function countSeen() { return (seenEndings[1] ? 1 : 0) + (seenEndings[2] ? 1 : 0) + (seenEndings[3] ? 1 : 0); }

function startGame() {
    startBgm();
    showOnly("a1");
    initAct1();
    state = "A1";
}

function goCard(title, sub, next) {
    state = "CARD";
    cardT = 0; cardDur = 2.3; cardNext = next;
    place(cardTitleLab, title, FS(0.085), PX(0.5), PY(0.38), "center");
    place(cardSubLab, sub, FS(0.044), PX(0.5), PY(0.49), "center");
    for (var i = 0; i < G.card.length; i++) G.card[i].setHide(false);
}
function leaveCard() {
    for (var i = 0; i < G.card.length; i++) G.card[i].setHide(true);
    if (cardNext === "A2") { showOnly("a2"); initAct2(); state = "A2"; }
    else if (cardNext === "A3") { showOnly("a3"); initAct3(); state = "A3"; }
    else gotoTitle();
}

// ---- 第一幕初始化 ----------------------------------------------------------
function initAct1() {
    clockSec = 17 * 3600 + 58 * 60;
    a1T = 0; tickAcc = 0;
    hope = 0; caught = 0; fishCd = 0; fishPress = 0;
    bossState = "wait"; bossT = 3.4; bossCaughtThisRound = false; bossSayT = 0;
    warnLab.setHide(true);
    bossSprite.setHide(true); bossBubble.setHide(true); bossSayLab.setHide(true);
    workerSprite.setPosition(PX(0.33), PY(0.330));
    workerSprite.setRotate(0);
    hopeFill.setSize(Math.max(2, VW * 0.002), VH * 0.020);
    place(hopeValLab, "0", FS(0.030), PX(0.945), PY(0.134), "right");
    place(caughtLab, "被抓 0 次", FS(0.032), PX(0.972), PY(0.048), "right");
    a1Flash.setColor(0.9, 0.12, 0.1, 0);
    flash1A = 0;
    for (var i = 0; i < a1Float.length; i++) { a1Float[i].t = 0; a1Float[i].lab.setHide(true); }
    dlgRun({ nameLab: dlg1Name, textLab: dlg1Text, nameBox: nameBox1Node }, [
        { who: "旁白", t: "17:58。距离下班，还有两分钟。" },
        { who: "旁白", t: "你的人在工位，心已经挤上了地铁。" },
        { who: "我", t: "今天的目标：准点冲刺，绝不加班！" },
        { who: "旁白", t: "就在这时，老板办公室的门……动了一下。" }
    ], null);
}

function fmtClock(sec) {
    var hh = Math.floor(sec / 3600);
    var mm = Math.floor((sec % 3600) / 60);
    var ss = Math.floor(sec % 60);
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    return p2(hh) + ":" + p2(mm) + ":" + p2(ss);
}

function doFish() {
    if (state !== "A1") return;
    if (fishCd > 0) return;
    fishPress = 0.14;
    if (bossState === "warn" || bossState === "watch") {
        // 被领导抓包
        fishCd = 0.85;
        if (!bossCaughtThisRound) {
            bossCaughtThisRound = true;
            caught++;
            a1Flash.setColor(0.9, 0.12, 0.1, 0.42);
            flash1A = 0.42;
            sfx("boss");
            var line = BOSS_LINES[(caught - 1) % BOSS_LINES.length];
            bossSayLab.setText(line);
            bossSayLab.setSize(VW * 0.43, FS(0.028) * 3);
            bossSayLab.setPosition(PX(0.515), PY(0.158));
            bossBubble.setHide(false); bossSayLab.setHide(false);
            bossSayT = 1.5;
            place(caughtLab, "被抓 " + caught + " 次", FS(0.032), PX(0.972), PY(0.048), "right");
            spawnFloat(a1Float, "被抓包！", PX(0.5), PY(0.56), C.red);
            if (caught === 3) spawnFloat(a1Float, "领导已经盯上你了…", PX(0.5), PY(0.50), C.orange);
        }
        return;
    }
    hope = Math.min(100, hope + 5);
    fishCd = 0.16;
    sfx("fish");
    spawnFloat(a1Float, "+5 归心", PX(0.42 + Math.random() * 0.16), PY(0.60), C.gold);
}

function finishAct1() {
    if (state !== "A1") return;
    sfx("bell");
    DLG.active = false;
    goCard("六点整！下班！", "第一幕 完 · 冲锋穿过办公区", "A2");
}

function updateA1(dt) {
    a1T += dt;
    // 加速时钟：现实 1 秒 = 游戏 4 秒，约 30 秒到 18:00
    clockSec = Math.min(18 * 3600, clockSec + dt * 4);
    place(timeLab, fmtClock(clockSec), FS(0.066), PX(0.155), PY(0.030), "left",
        clockSec >= 18 * 3600 ? C.gold : C.white);
    var remain = Math.max(0, 18 * 3600 - clockSec);
    place(remainLab, "距离下班 " + (remain > 0 ? fmtClock(remain).substring(3) : "00:00"),
        FS(0.030), PX(0.158), PY(0.088), "left");
    if (clockSec >= 18 * 3600) { finishAct1(); return; }

    tickAcc += dt;
    if (tickAcc >= 1) { tickAcc -= 1; sfx("tick"); }

    hope = Math.min(100, hope + dt * 1.1);
    hopeFill.setSize(Math.max(2, VW * 0.56 * hope / 100), VH * 0.020);
    place(hopeValLab, String(Math.floor(hope)), FS(0.030), PX(0.945), PY(0.134), "right");

    if (fishCd > 0) fishCd -= dt;
    if (fishPress > 0) fishPress -= dt;
    var pressK = Math.max(0, fishPress / 0.14);
    fishBtn.setSize(VW * 0.52 * (1 + 0.05 * pressK), VW * 0.170 * (1 + 0.05 * pressK));

    // 领导巡视 FSM
    var targetBX = PX(0.685), offBX = PX(1.06);
    if (bossState === "wait") {
        bossT -= dt;
        if (bossT <= 0) {
            bossState = "warn"; bossT = 1.15; bossCaughtThisRound = false;
            warnLab.setHide(false);
            place(warnLab, "！领导起身了，快装忙！", FS(0.044), PX(0.5), PY(0.185), "center", C.yellow);
            bossSprite.setHide(false);
            sfx("warn");
        }
    } else if (bossState === "warn") {
        bossT -= dt;
        var k = 1 - Math.max(0, bossT / 1.15);
        bossSprite.setPosition(offBX + (targetBX - offBX) * k, PY(0.205));
        if (bossT <= 0) {
            bossState = "watch"; bossT = 1.35;
            place(warnLab, "领导正在扫视…千万别点！", FS(0.044), PX(0.5), PY(0.185), "center", C.red);
        }
    } else if (bossState === "watch") {
        bossT -= dt;
        bossSprite.setPosition(targetBX, PY(0.205));
        if (bossT <= 0) {
            bossState = "leave"; bossT = 0.45;
            warnLab.setHide(true);
            bossBubble.setHide(true); bossSayLab.setHide(true); bossSayT = 0;
        }
    } else if (bossState === "leave") {
        bossT -= dt;
        var k2 = 1 - Math.max(0, bossT / 0.45);
        bossSprite.setPosition(targetBX + (offBX - targetBX) * k2, PY(0.205));
        if (bossT <= 0) {
            bossState = "wait"; bossT = 2.6 + Math.random() * 2.2;
            bossSprite.setHide(true);
        }
    }
    if (bossSayT > 0) {
        bossSayT -= dt;
        if (bossSayT <= 0) { bossBubble.setHide(true); bossSayLab.setHide(true); }
    }

    // 主角轻微焦虑抖动
    var wob = Math.sin(a1T * 6) * 1.2;
    workerSprite.setPosition(PX(0.33) + wob, PY(0.330));

    if (flash1A > 0) {
        flash1A = Math.max(0, flash1A - dt * 1.4);
        a1Flash.setColor(0.9, 0.12, 0.1, flash1A);
    }
    updateFloats(a1Float, dt);
}

// ---- 第二幕初始化 ----------------------------------------------------------
function initAct2() {
    a2T = 0; dist = 0; coins = 0; hits = 0;
    runnerFX = 0.5; dragFrac = 0.5; dragging = false;
    stunT = 0; spawnT = 1.1; coinT = 1.6; toastIdx = -1; a2FlashA = 0;
    runnerSprite.setPosition(PX(0.415), PY(0.76));
    runnerSprite.setRotate(0);
    distFill.setSize(Math.max(2, VW * 0.002), VH * 0.018);
    place(coinLab2, "¥ 0", FS(0.038), PX(0.66), PY(0.024), "left");
    place(hitLab2, "踉跄 0", FS(0.028), PX(0.66), PY(0.068), "left");
    place(toastLab, "← → / A D 换道，躲开障碍！", FS(0.032), PX(0.5), PY(0.145), "center");
    for (var i = 0; i < obstacles.length; i++) { obstacles[i].active = false; obstacles[i].s.setHide(true); }
    for (var j = 0; j < coinPool.length; j++) { coinPool[j].active = false; coinPool[j].s.setHide(true); }
    for (var k = 0; k < a2Float.length; k++) { a2Float[k].t = 0; a2Float[k].lab.setHide(true); }
    for (var d = 0; d < dashes.length; d++) { dashes[d].y = (d / 15) * VH; dashes[d].n.setPosition(PX(0.30), dashes[d].y); }
}
function spawnObstacle() {
    for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        if (o.active) continue;
        var ty = OBS_TYPES[Math.floor(Math.random() * OBS_TYPES.length)];
        var lane = [0.24, 0.5, 0.76][Math.floor(Math.random() * 3)];
        o.active = true;
        o.x = PX(lane) - VW * ty.w / 2;
        o.y = -VH * ty.h - 10;
        o.w = VW * ty.w; o.h = VW * ty.h; o.r = VW * ty.r;
        o.s.setTexture(res.getTexture(ty.tex));
        o.s.setSize(o.w, o.h);
        o.s.setPosition(o.x, o.y);
        o.s.setHide(false);
        return;
    }
}
function spawnCoin() {
    for (var i = 0; i < coinPool.length; i++) {
        var c = coinPool[i];
        if (c.active) continue;
        var lane = [0.24, 0.5, 0.76][Math.floor(Math.random() * 3)];
        c.active = true;
        c.x = PX(lane) - VW * 0.0375;
        c.y = -VW * 0.075 - 10;
        c.s.setPosition(c.x, c.y);
        c.s.setHide(false);
        return;
    }
}
function finishAct2() {
    if (state !== "A2") return;
    for (var i = 0; i < obstacles.length; i++) { obstacles[i].active = false; obstacles[i].s.setHide(true); }
    for (var j = 0; j < coinPool.length; j++) { coinPool[j].active = false; coinPool[j].s.setHide(true); }
    sfx("bell");
    goCard("打卡成功！", "第二幕 完 · 自由的空气", "A3");
}
function togglePause() {
    if (state !== "A2") return;
    paused = !paused;
    for (var i = 0; i < G.pause.length; i++) G.pause[i].setHide(!paused);
}
function updateA2(dt) {
    a2T += dt;
    // 教学提示轮换
    if (a2T < 4.2) { if (toastIdx !== 0) { toastIdx = 0; place(toastLab, "← → / A D 换道，躲开障碍！", FS(0.032), PX(0.5), PY(0.145), "center"); } }
    else if (a2T < 8.0) { if (toastIdx !== 1) { toastIdx = 1; place(toastLab, "捡金币 +10 分，撞椅子会踉跄！", FS(0.032), PX(0.5), PY(0.145), "center"); } }
    else if (toastIdx !== 2) { toastIdx = 2; place(toastLab, "大门就在前方，冲啊！", FS(0.032), PX(0.5), PY(0.145), "center"); }

    if (stunT > 0) stunT -= dt;
    var speedMul = stunT > 0 ? 0.35 : 1;
    var scrollV = VH * 0.46 * speedMul;

    // 距离
    dist = Math.min(100, dist + dt * (100 / 26) * speedMul);
    distFill.setSize(Math.max(2, VW * 0.56 * dist / 100), VH * 0.018);
    if (dist >= 100) { finishAct2(); return; }

    // 滚动条
    for (var i = 0; i < dashes.length; i++) {
        var dd = dashes[i];
        dd.y += scrollV * dt;
        if (dd.y > VH + 20) dd.y = -20;
        dd.n.setPosition(PX(0.30), dd.y);
    }

    // 主角移动
    var move = 0;
    if (keys[37] || keys[65]) move -= 1;
    if (keys[39] || keys[68]) move += 1;
    if (move !== 0) { runnerFX += move * 1.15 * dt; dragging = false; }
    else if (dragging) { runnerFX += (dragFrac - runnerFX) * Math.min(1, dt * 14); }
    runnerFX = Math.max(0.12, Math.min(0.88, runnerFX));
    var rw = VW * 0.17, rh = VW * 0.232;
    var rx = PX(runnerFX) - rw / 2;
    var ry = PY(0.76) + (stunT > 0 ? Math.sin(a2T * 40) * 3 : Math.abs(Math.sin(a2T * 12)) * -5);
    runnerSprite.setPosition(rx, ry);
    runnerSprite.setRotate(stunT > 0 ? Math.sin(a2T * 30) * 10 : Math.sin(a2T * 12) * 3);

    // 生成
    spawnT -= dt;
    var interval = Math.max(0.55, 1.18 - a2T * 0.024) * (caught >= 2 ? 0.85 : 1);
    if (spawnT <= 0) { spawnT = interval; spawnObstacle(); }
    coinT -= dt;
    if (coinT <= 0) { coinT = 1.5 + Math.random() * 1.2; spawnCoin(); }

    var pcx = PX(runnerFX), pcy = ry + rh * 0.5, pr = VW * 0.060;

    // 障碍移动 + 碰撞
    for (var o = 0; o < obstacles.length; o++) {
        var ob = obstacles[o];
        if (!ob.active) continue;
        ob.y += scrollV * dt;
        ob.s.setPosition(ob.x, ob.y);
        if (ob.y > VH + 60) { ob.active = false; ob.s.setHide(true); continue; }
        var ocx = ob.x + ob.w / 2, ocy = ob.y + ob.h / 2;
        var dx = ocx - pcx, dy = ocy - pcy;
        if (dx * dx + dy * dy < (pr + ob.r) * (pr + ob.r)) {
            ob.active = false; ob.s.setHide(true);
            hits++;
            stunT = 0.85;
            a2FlashA = 0.4;
            sfx("hit");
            place(hitLab2, "踉跄 " + hits, FS(0.028), PX(0.66), PY(0.068), "left");
            spawnFloat(a2Float, "踉跄！", pcx, ry - 10, C.red);
        }
    }
    // 金币
    for (var c = 0; c < coinPool.length; c++) {
        var cn = coinPool[c];
        if (!cn.active) continue;
        cn.y += scrollV * dt;
        cn.s.setPosition(cn.x, cn.y);
        cn.s.setRotate((cn.s.getRotate() || 0) + dt * 200);
        if (cn.y > VH + 40) { cn.active = false; cn.s.setHide(true); continue; }
        var ccx = cn.x + VW * 0.0375, ccy = cn.y + VW * 0.0375;
        var ddx = ccx - pcx, ddy = ccy - pcy;
        if (ddx * ddx + ddy * ddy < (pr + cn.r) * (pr + cn.r)) {
            cn.active = false; cn.s.setHide(true);
            coins += 10;
            sfx("coin");
            place(coinLab2, "¥ " + coins, FS(0.038), PX(0.66), PY(0.024), "left");
            spawnFloat(a2Float, "+10", ccx, cn.y, C.gold);
        }
    }
    if (a2FlashA > 0) { a2FlashA = Math.max(0, a2FlashA - dt * 1.5); a2Flash.setColor(0.9, 0.15, 0.1, a2FlashA); }
    updateFloats(a2Float, dt);
}

// ---- 第三幕初始化 ----------------------------------------------------------
function initAct3() {
    a3T = 0; phoneRingT = 0;
    phoneShown = false; boss3Shown = false; choiceShown = false;
    canEnd3 = (hope >= 60 && coins >= 30 && hits <= 2);
    phoneSprite.setHide(true); phoneSprite.setRotate(0);
    boss3Sprite.setHide(true);
    burstConfetti(confetti3);
    sfx("happy");
    // 第三选项状态
    if (canEnd3) {
        choiceBtns[2].setTexture(res.getTexture("img/btn_g.png"));
        place(choiceLabs[2], "③ 跟领导谈加班费！", FS(0.030), PX(0.5), PY(CHOICE_YS[2]) + VW * 0.088 - FS(0.030) * 0.72, "center");
    } else {
        choiceBtns[2].setTexture(res.getTexture("img/btn_gray.png"));
        place(choiceLabs[2], "③ 隐藏结局（归心60/金币30/踉跄≤2）", FS(0.025), PX(0.5), PY(CHOICE_YS[2]) + VW * 0.088 - FS(0.025) * 0.72, "center");
    }
    for (var i = 0; i < 3; i++) { choiceBtns[i].setHide(true); choiceLabs[i].setHide(true); }
    choiceHint.setHide(true);

    dlgRun({ nameLab: dlg3Name, textLab: dlg3Text, nameBox: { setColor: function (r, g, b, a) { /* 固定红色名牌 */ } } }, [
        { who: "旁白", t: "18:01。公司门外，晚风里都是自由的味道。" },
        { who: "旁白", t: "火锅、可乐、沙发、电影，完美夜晚就在眼前。" },
        { who: "手机", t: "铃——铃—— 来电：领导", evt: function () { phoneShown = true; phoneSprite.setHide(false); phoneRingT = 0; } },
        { who: "领导", t: "小周啊，甲方刚改了需求，今晚加个班！", evt: function () { phoneShown = false; phoneSprite.setHide(true); boss3Shown = true; boss3Sprite.setHide(false); sfx("boss"); } },
        { who: "领导", t: "方案明早就要，我在公司等你，快点啊。" }
    ], function () { showChoices(); });
}
function showChoices() {
    choiceShown = true;
    for (var i = 0; i < 3; i++) { choiceBtns[i].setHide(false); choiceLabs[i].setHide(false); }
    choiceHint.setHide(false);
}
function chooseEnding(id) {
    if (state !== "A3" || !choiceShown) return;
    if (id === 3 && !canEnd3) { sfx("warn"); return; }
    sfx("click");
    endingId = id;
    seenEndings[id] = true;
    state = "END";
    showOnly("end");
    setupEnding(id);
}
function setupEnding(id) {
    endingId = id;
    burstConfetti(confettiEnd);
    var overlayA = 0.55, title = "", lines = ["", "", ""], tag = "结局 0" + id;
    if (id === 1) {
        overlayA = 0.62;
        title = "打工人的宿命";
        lines = ["你转身走回写字楼，电梯镜子里的自己", "胸前的工牌，闪着微弱的光。", "—— 明日复明日，明日何其多。"];
        sfx("sad");
    } else if (id === 2) {
        overlayA = 0.42;
        title = "人间消失术";
        lines = ["你把手机调成飞行模式，塞进背包最深处。", "那晚的火锅，格外香。", "（领导的未接来电：17 个）"];
        sfx("happy");
    } else {
        overlayA = 0.30;
        title = "反卷先锋";
        lines = ["你深吸一口气，回拨电话：", "“加班可以——三倍工资、调休、打车报销，", "现在发邮件确认。” 电话那头，沉默了很久。"];
        sfx("happy");
    }
    endOverlay.setColor(0.05, 0.04, 0.12, overlayA);
    place(endTag, tag, FS(0.044), PX(0.5), PY(0.075), "center");
    place(endTitle, title, FS(0.072), PX(0.5), PY(0.145), "center", id === 3 ? C.gold : C.white);
    place(endLine1, lines[0], FS(0.035), PX(0.5), PY(0.265), "center");
    place(endLine2, lines[1], FS(0.035), PX(0.5), PY(0.325), "center");
    place(endLine3, lines[2], FS(0.035), PX(0.5), PY(0.385), "center");
    place(statsLab, "归心值 " + Math.floor(hope) + " · 被抓 " + caught + " 次 · 金币 " + coins + " · 踉跄 " + hits,
        FS(0.030), PX(0.5), PY(0.485), "center");
    place(seenLabEnd, "本局结局收集 " + countSeen() + " / 3", FS(0.029), PX(0.5), PY(0.545), "center");
}
function updateA3(dt) {
    a3T += dt;
    updateConfetti(confetti3, dt);
    // 主角雀跃
    happyWorker.setPosition(PX(0.34), PY(0.115) + Math.abs(Math.sin(a3T * 4)) * -10);
    happyWorker.setRotate(Math.sin(a3T * 3) * 2);
    if (phoneShown) {
        phoneRingT += dt;
        phoneSprite.setRotate(Math.sin(a3T * 22) * 8);
        if (phoneRingT >= 1.05) { phoneRingT = 0; sfx("phone"); }
    }
    if (boss3Shown) {
        boss3Sprite.setPosition(PX(0.35) + Math.sin(a3T * 2.2) * 3, PY(0.130));
    }
    dlgUpdate(dt);
}
function updateEnd(dt) {
    updateConfetti(confettiEnd, dt);
}

// ---------------------------------------------------------------------------
// 输入：键盘（边沿锁存 + 去抖，避免重复事件把“开始”变成“暂停”）
// ---------------------------------------------------------------------------
var keys = {};
var edgeAt = {};
game.setKeyCallBack(function (key, action) {
    if (action == 0) { keys[key] = false; return; }
    var fresh = !keys[key];
    keys[key] = true;
    if (action == 2 || !fresh) return;
    var nowMs = Date.now();
    if (edgeAt[key] && nowMs - edgeAt[key] < 180) return;
    edgeAt[key] = nowMs;

    if (key == 32 || key == 13) primaryAction();
    else if (key == 82) gotoTitle();
    else if (key == 80) togglePause();
    else if (key == 49) chooseEnding(1);
    else if (key == 50) chooseEnding(2);
    else if (key == 51) chooseEnding(3);
});

function primaryAction() {
    if (state === "TITLE") { startGame(); return; }
    if (state === "CARD") { cardT = cardDur; return; }
    if (state === "A1") { dlgNext(); doFish(); return; }
    if (state === "A3") { if (!choiceShown) dlgNext(); return; }
    if (state === "END") { gotoTitle(); return; }
}

scene.onPress(function (x, y) {
    if (state === "TITLE") { startGame(); return; }
    if (state === "CARD") { cardT = cardDur; return; }
    if (state === "END") { gotoTitle(); return; }
    if (state === "A1") {
        if (inRect(x, y, FISH_RECT)) { doFish(); }
        else { dlgNext(); }
        return;
    }
    if (state === "A2") {
        if (paused) { togglePause(); return; }
        if (inRect(x, y, PAUSE_RECT)) { togglePause(); return; }
        dragging = true;
        dragFrac = (x - OX) / VW;
        return;
    }
    if (state === "A3") {
        if (choiceShown) {
            for (var i = 0; i < choiceRects.length; i++) {
                if (inRect(x, y, choiceRects[i])) { chooseEnding(choiceRects[i].id); return; }
            }
        } else { dlgNext(); }
        return;
    }
});
scene.onMove(function (x, y) {
    if (state === "A2" && dragging && !paused) dragFrac = (x - OX) / VW;
});
scene.onRelease(function () { dragging = false; });

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------
scene.upDate(function (t) {
    var dt = (typeof t === "number" && t > 0) ? Math.min(0.05, t) : 0.016;
    if (state === "TITLE") {
        titleT += dt;
        var a = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(titleT * 4));
        startLab.setTextColor(1, 1, 1, a);
    } else if (state === "CARD") {
        cardT += dt;
        if (cardT >= cardDur) leaveCard();
    } else if (state === "A1") {
        updateA1(dt);
        dlgUpdate(dt);
    } else if (state === "A2") {
        if (!paused) updateA2(dt);
    } else if (state === "A3") {
        updateA3(dt);
    } else if (state === "END") {
        updateEnd(dt);
    }
});

game.run();
