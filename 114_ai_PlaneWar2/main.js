// ---------------------------------------------------------------------------
// 雷霆战机 2（飞机大战增强版）—— 开维游戏引擎 KaiweiEngine
// 特性：两种敌机 + 敌机弹幕 / P 火力升级（1→3 路）/ B 炸弹清屏 /
//       每波 Boss（血条、三连弹幕）/ 3 条命 / 最高分 / 暂停 / 触屏拖动
// 适配：横屏 / 竖屏（手机浏览器竖屏打开时按竖屏排布），旋转手机或窗口尺寸
//       大幅变化时自动按新尺寸重开，不会出现横屏画面被拉伸到竖屏的情况
// 操作：方向键 / WASD 移动（自动开火）；空格暂停或开始；R 重开；
//       X 或 J 释放炸弹；触屏拖动战机，右下角炸弹按钮，顶部“暂停”
// ---------------------------------------------------------------------------

var system = game.getSystemName();
var webOS = game.getOS();
var webDeviceType = game.getDeviceType();
var webDpr = game.getDpr();
var w, h;
var gameWin;
var screenType;

if (system == "WINDOWS")
    game.init();
else if (system == "WEIXIN")
    game.initSize(canvas.width, canvas.height);
else if (system == "WEB") {
    // 网页端：index.html 已把画布适配成浏览器视口大小。
    // 这里按“视口逻辑尺寸”初始化，竖屏浏览器（高 > 宽）才能拿到竖屏的宽高，
    // 而不是 game.init() 默认的 800x600 横屏窗口。
    var webDprNow = (webDpr && webDpr > 0) ? webDpr : 1;
    var vw = Math.round(canvas.width / webDprNow);
    var vh = Math.round(canvas.height / webDprNow);
    if (!(vw > 0 && vh > 0)) { vw = 800; vh = 600; }
    game.initSize(vw, vh);
}

gameWin = game.getWindow();
w = gameWin.getWidth();
h = gameWin.getHeight();
screenType = (w > h) ? "Landscape" : "Portrait";
game.setFPS(60);

// ---------------------------------------------------------------------------
// 网页 / 安卓：首屏遮罩不要提前淡出（否则会露出几秒黑屏），
// 由这里在引擎真正渲染出第一帧后再关闭
// ---------------------------------------------------------------------------
var hasBootSplash = false;
if (system == "WEB" && typeof BootSplash != "undefined" && BootSplash && BootSplash.finish) hasBootSplash = true;

var coverEl = null, coverGone = false;
function dropCover() {
    if (coverGone || !coverEl) return;
    coverGone = true;
    coverEl.style.opacity = "0";
    var el = coverEl;
    coverEl = null;
    (function () {
        if (typeof setTimeout == "undefined") return;
        setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, 520);
    })();
}
// 第一帧渲染完成后关闭所有加载遮罩
function dismissLoading() {
    if (hasBootSplash) { try { BootSplash.finish(); } catch (e) { } }
    dropCover();
}
// 没有首屏遮罩机制时（个别浏览器/容器），自己补一层，避免黑屏
if (system == "WEB" && !hasBootSplash && typeof document != "undefined" && document.body) {
    try {
        coverEl = document.createElement("div");
        coverEl.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;z-index:9998;" +
            "background:radial-gradient(120% 90% at 50% 42%,#14243f 0%,#0a1120 55%,#05080f 100%);" +
            "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
            "transition:opacity .5s ease;";
        var t1 = document.createElement("div");
        t1.style.cssText = "color:#8fd8ff;font-family:sans-serif;font-size:22px;letter-spacing:6px;";
        t1.textContent = "雷霆战机 2";
        var t2 = document.createElement("div");
        t2.style.cssText = "margin-top:14px;color:#5f7ea8;font-family:sans-serif;font-size:13px;letter-spacing:3px;";
        t2.textContent = "载入中...";
        coverEl.appendChild(t1);
        coverEl.appendChild(t2);
        document.body.appendChild(coverEl);
    } catch (e) { coverEl = null; }
}

var res = game.getResource();
gameWin.setTitle("雷霆战机2");
try { gameWin.setIcon(res.getTexture("img/logo.png")); } catch (e) { }

var scene = new Scene();
scene.setColor(0.04, 0.06, 0.14, 1);
game.pushScene(scene);

// 音频（网页端类名 AudioEngine，原生端 Audio）— 延迟安全初始化 + 用户交互解锁
var audio = null;
var audioUnlocked = false;
function ensureAudio() {
    if (audio) return audio;
    try {
        var AudioClass = (typeof AudioEngine != "undefined" && AudioEngine)
            ? AudioEngine
            : (typeof Audio != "undefined" ? Audio : null);
        if (!AudioClass) return null;
        audio = new AudioClass();
        if (audio && audio.setMusicVolume) audio.setMusicVolume(0.34);
        if (audio && audio.setSoundVolume) audio.setSoundVolume(0.8);
    } catch (e) {
        audio = null;
    }
    return audio;
}
// 安卓 WebView 首次启动往往要求在用户点击/按键手势后才能真正播放音频
function unlockAudio() {
    var a = ensureAudio();
    if (!a) return;
    audioUnlocked = true;
    try {
        if (typeof a.resume === "function") a.resume();
    } catch (e) { }
}
function sfx(name) {
    var a = ensureAudio();
    if (!a) return;
    try { a.playSound("sound/" + name + ".ogg"); } catch (e) { }
}

// 背景音乐（代码合成的 16 秒可循环太空电子乐，循环播放）
var musicOn = false;
function startMusic() {
    var a = ensureAudio();
    if (!a) return;
    if (musicOn) return;
    musicOn = true;
    try { a.playMusic("sound/bgm.ogg"); } catch (e) { musicOn = false; }
}
function stopMusic() {
    if (!musicOn) return;
    musicOn = false;
    if (!audio) return;
    try { audio.stopMusic(); } catch (e) { }
}

// 触屏设备（手机 / 平板 / 微信小游戏）用拖动提示，PC 用键盘提示
var touchMode = (system == "WEIXIN") || (system == "WEB" && webDeviceType != "PC");

// ---------------------------------------------------------------------------
// 尺寸与排布（横屏 / 竖屏自适应）
// ---------------------------------------------------------------------------
var skyRows = 26;

var portrait = (h > w);
var unit = Math.min(w, h);
var pw = 0, ph = 0, ew = 0, eh = 0, bw = 0, bh = 0, ebS = 0, pwSz = 0, boomH = 0;
var bossW = 0, bossH = 0;
var minX = 0, maxX = 0, minY = 0, maxY = 0;
var titleSize = 20, scoreSize = 14, statSize = 12, tipSize = 12, overSize = 18;
var warnSize = 20, pauseSize = 14, bossNameSize = 12;
var barW = 0, barH = 0, barX = 0, barY = 0;
var opW = 0, opH = 0, opY = 0;
var pauseBoxX = 0, pauseBoxY = 0, pauseBoxW = 0, pauseBoxH = 0;
var bombBtnX = 0, bombBtnY = 0, bombBtnS = 0;

function textWidth(str, size) {
    var total = 0;
    for (var i = 0; i < str.length; i++)
        total += (str.charCodeAt(i) > 255) ? size : size * 0.55;
    return total;
}
// 文字过长时按可用宽度缩小字号，保证竖屏（窄屏）也不出界
function fitSize(str, size, maxW) {
    var tw = textWidth(str, size);
    if (tw > maxW && tw > 0) size = Math.max(9, Math.floor(size * maxW / tw));
    return size;
}

function computeMetrics() {
    portrait = h > w;
    unit = Math.min(w, h);

    ph = unit * 0.150; pw = ph * 240 / 260;
    eh = unit * 0.128; ew = eh;
    bh = unit * 0.060; bw = bh * 28 / 72;
    ebS = unit * 0.034;
    pwSz = unit * 0.075;
    boomH = unit * 0.24;
    bossH = unit * 0.235; bossW = bossH * 340 / 260;

    minX = pw * 0.5 + w * 0.02;
    maxX = w - pw * 0.5 - w * 0.02;
    minY = h * 0.12 + ph * 0.5;
    maxY = h - ph * 0.5 - unit * 0.10;

    // 竖屏以宽度为基准，字号略放大一点，方便手机上阅读
    titleSize = Math.max(18, Math.round(unit * 0.080));
    scoreSize = Math.max(12, Math.round(unit * (portrait ? 0.042 : 0.038)));
    statSize = Math.max(11, Math.round(unit * (portrait ? 0.033 : 0.030)));
    tipSize = Math.max(10, Math.round(unit * (portrait ? 0.032 : 0.029)));
    overSize = Math.max(15, Math.round(unit * (portrait ? 0.058 : 0.052)));
    warnSize = Math.max(15, Math.round(unit * (portrait ? 0.050 : 0.055)));
    pauseSize = Math.max(12, Math.round(unit * 0.032));
    bossNameSize = Math.max(11, Math.round(unit * 0.028));

    barW = Math.round(w * (portrait ? 0.74 : 0.62));
    barH = Math.max(8, Math.round(unit * 0.018));
    barX = Math.round((w - barW) / 2);
    barY = Math.round(h * (portrait ? 0.108 : 0.085));

    opW = Math.round(w * (portrait ? 0.88 : 0.80));
    opH = Math.round(h * (portrait ? 0.26 : 0.30));
    opY = Math.round(h * (portrait ? 0.24 : 0.30));

    pauseBoxW = Math.round(unit * 0.18);
    pauseBoxH = Math.round(pauseSize * 2.4);
    pauseBoxX = Math.round(w * 0.5 - pauseBoxW / 2);
    pauseBoxY = Math.round(h * 0.012);

    bombBtnS = Math.round(unit * 0.115);
    bombBtnX = Math.round(w - unit * 0.135);
    bombBtnY = Math.round(h - unit * 0.135);
}
computeMetrics();

// ---------------------------------------------------------------------------
// 文字工具
// ---------------------------------------------------------------------------
function newLab() {
    var l = new Label();
    l.setFont("font/simhei.ttf", Math.max(10, titleSize));
    l.setSize(10, 10);
    l.setPosition(0, 0);
    l.setColor(0, 0, 0, 0); // Label 节点底板透明，只显示文字
    l.setTextColor(1, 1, 1, 1);
    scene.addNode(l);
    return l;
}
// 设置文字内容 + 字号 + 位置（align: left / center / right）
function putLab(l, str, size, x, y, align) {
    size = Math.max(9, Math.round(size));
    l.setFont("font/simhei.ttf", size);
    l.setText(str);
    var tw = textWidth(str, size);
    l.setSize(Math.ceil(tw) + 20, Math.round(size * 2));
    var px = x;
    if (align == "center") px = x - tw / 2;
    else if (align == "right") px = x - tw - 10;
    l.setPosition(Math.round(px), Math.round(y));
}

// ---------------------------------------------------------------------------
// 背景：夜空渐变 + 星星 + 白闪
// ---------------------------------------------------------------------------
var skyBands = [];
for (var i = 0; i < skyRows; i++) {
    var band = new Node();
    band.setSize(w, Math.ceil(h / skyRows) + 2);
    band.setPosition(0, 0);
    var k = i / (skyRows - 1);
    band.setColor(0.03 + 0.05 * k, 0.05 + 0.07 * k, 0.13 + 0.13 * k, 1);
    scene.addNode(band);
    skyBands.push(band);
}

var STARN = 44;
var stars = [];
for (var si = 0; si < STARN; si++) {
    var st = new Sprite();
    st.setTexture(res.getTexture("img/star.png"));
    st.setSize(3, 3);
    st.setPosition(Math.random() * w, Math.random() * h);
    st.setColor(1, 1, 1, 0.6);
    scene.addNode(st);
    stars.push({
        n: st,
        sz: 3,
        sp: 1,
        sk: 0.006 + Math.random() * 0.010,
        spk: 0.012 + Math.random() * 0.03,
        rx: Math.random(), ry: Math.random(),
        a: 0.3 + Math.random() * 0.6
    });
}

// 炸弹白闪
var flash = new Node();
flash.setSize(w, h);
flash.setPosition(0, 0);
flash.setColor(1, 0.95, 0.8, 0);
scene.addNode(flash);
var flashT = 0;

// ---------------------------------------------------------------------------
// 文字节点
// ---------------------------------------------------------------------------
var titleLab = newLab();
titleLab.setText("雷霆战机 2");
titleLab.setTextColor(0.55, 0.92, 1, 1);

var subLab = newLab();
subLab.setTextColor(0.88, 0.94, 1, 0.92);

var scoreLab = newLab();
var bestLab = newLab();
bestLab.setTextColor(0.62, 0.72, 0.88, 1);
var statLab = newLab();
statLab.setTextColor(1, 0.88, 0.55, 1);

var tipLab = newLab();
var tipStr = "";
var tipAlpha = 0.68;

// 暂停按钮（点击热区在 scene.onPress 里统一处理，这里不再绑 click，
// 否则一次点击会触发两次切换，导致“点了没反应”）
var pauseLab = newLab();
pauseLab.setText("暂停");
pauseLab.setTextColor(0.85, 0.92, 1, 0.9);

// 警告
var warnLab = newLab();
warnLab.setTextColor(1, 0.45, 0.35, 1);
warnLab.setHide(true);

// Boss 血条
var barBg = new Node();
barBg.setColor(0.12, 0.05, 0.06, 0.9);
barBg.setHide(true);
scene.addNode(barBg);

var barFill = new Node();
barFill.setColor(0.95, 0.25, 0.30, 1);
barFill.setHide(true);
scene.addNode(barFill);

var bossNameLab = newLab();
bossNameLab.setTextColor(1, 0.7, 0.6, 1);
bossNameLab.setHide(true);

// 生命图标
var livesMax = 3;
var lifeIcons = [];
for (var li = 0; li < livesMax; li++) {
    var icon = new Sprite();
    icon.setTexture(res.getTexture("img/player.png"));
    scene.addNode(icon);
    lifeIcons.push(icon);
}

// 炸弹按钮
var bombBtn = new Sprite();
bombBtn.setTexture(res.getTexture("img/powerB.png"));
scene.addNode(bombBtn);
var bombLab = newLab();
bombLab.setTextColor(1, 0.85, 0.8, 0.95);

// ---------------------------------------------------------------------------
// 节点池
// ---------------------------------------------------------------------------
var player = new Sprite();
player.setTexture(res.getTexture("img/player.png"));
scene.addNode(player);

var PBULLETN = 40, EBULLETN = 40, ENEMYN = 16, POWERN = 6, BOOMN = 14;
var pBullets = [], eBullets = [], enemies = [], powers = [], booms = [];

for (var a = 0; a < PBULLETN; a++) {
    var s1 = new Sprite();
    s1.setTexture(res.getTexture("img/bullet.png"));
    s1.setHide(true);
    scene.addNode(s1);
    pBullets.push({ n: s1, on: false, x: 0, y: 0, vx: 0, vy: 0 });
}
for (var b = 0; b < EBULLETN; b++) {
    var s2 = new Sprite();
    s2.setTexture(res.getTexture("img/ebullet.png"));
    s2.setHide(true);
    scene.addNode(s2);
    eBullets.push({ n: s2, on: false, x: 0, y: 0, vx: 0, vy: 0 });
}
for (var c = 0; c < ENEMYN; c++) {
    var s3 = new Sprite();
    s3.setTexture(res.getTexture("img/enemy.png"));
    s3.setHide(true);
    scene.addNode(s3);
    enemies.push({ n: s3, on: false, x: 0, y: 0, vx: 0, vy: 0, hp: 1, kind: 0, fireT: 0, ph2: Math.random() * 6.28 });
}
for (var d = 0; d < POWERN; d++) {
    var s4 = new Sprite();
    s4.setTexture(res.getTexture("img/powerP.png"));
    s4.setHide(true);
    scene.addNode(s4);
    powers.push({ n: s4, on: false, x: 0, y: 0, vy: 0, kind: "P" });
}
for (var e2 = 0; e2 < BOOMN; e2++) {
    var s5 = new Sprite();
    s5.setTexture(res.getTexture("img/boom.png"));
    s5.setHide(true);
    scene.addNode(s5);
    booms.push({ n: s5, on: false, x: 0, y: 0, t: 0, sc: 1 });
}

// Boss
var boss = new Sprite();
boss.setTexture(res.getTexture("img/boss.png"));
boss.setHide(true);
scene.addNode(boss);
var bossState = { on: false, x: 0, y: 0, hp: 0, maxHp: 1, t: 0, fireT: 1.2, pat: 0 };

// 结算面板
var overPanel = new Node();
overPanel.setColor(0.05, 0.06, 0.10, 0.92);
overPanel.setHide(true);
scene.addNode(overPanel);
var overTitle = newLab();
var overInfo = newLab();
var overTip = newLab();
overTitle.setHide(true);
overInfo.setHide(true);
overTip.setHide(true);

// ---------------------------------------------------------------------------
// 状态
// ---------------------------------------------------------------------------
var READY = 0, PLAY = 1, OVER = 2, PAUSE = 3;
var state = READY;
var px = w * 0.5, py = h * 0.78;
var score = 0, best = 0, lives2 = 3, weapon = 1, bombs = 2;
var kills = 0, wave = 1, killsToBoss = 12;
var fireTimer = 0, spawnTimer = 1.0, spawnGap = 1.15;
var invuln = 0, nowT = 0;
var warnT = 0;
var keys = {};
var dragging = false, dragOX = 0, dragOY = 0;
var lastScoreStr = "", lastBestStr = "", lastStat = "";

// ---------------------------------------------------------------------------
// 排布：把上面建好的节点按当前 w/h 摆好（初始化与窗口变化时调用）
// ---------------------------------------------------------------------------
function layoutTip() {
    var s = fitSize(tipStr, tipSize, w * 0.94);
    // 竖屏时底部右侧有炸弹按钮，提示文字放到按钮上方，避免互相压字
    var y = portrait ? (bombBtnY - Math.round(s * 5.4)) : (h - s * 2.3);
    putLab(tipLab, tipStr, s, portrait ? Math.round(w * 0.5) : Math.round(w * 0.42), y, "center");
    tipLab.setTextColor(1, 1, 1, tipAlpha);
}
function setTip(str, alpha) {
    // 触屏端（手机 / 安卓 / 微信）不显示底部操作提示行，避免压住画面
    if (touchMode) { hideTip(); return; }
    tipStr = str;
    tipAlpha = (alpha === undefined) ? 0.68 : alpha;
    layoutTip();
    tipLab.setHide(false);
}
// 游戏进行中隐藏底部操作提示，避免压住画面
function hideTip() { tipLab.setHide(true); }

function layoutReady() {
    var t = "雷霆战机 2";
    var s = fitSize(t, titleSize, w * 0.9);
    var ty = Math.round(h * (portrait ? 0.22 : 0.26));
    putLab(titleLab, t, s, Math.round(w * 0.5), ty, "center");
    titleLab.setTextColor(0.55, 0.92, 1, 1);

    var t2 = touchMode ? "点击画面开始 · 拖动战机飞行" : "点击画面或按空格开始";
    var s2 = fitSize(t2, scoreSize, w * 0.92);
    putLab(subLab, t2, s2, Math.round(w * 0.5), ty + Math.round(s * 1.8), "center");
    subLab.setTextColor(0.88, 0.94, 1, 0.92);
}

function layoutResult() {
    if (state != OVER) return;
    overPanel.setSize(opW, opH);
    overPanel.setPosition(Math.round((w - opW) / 2), opY);

    var t1 = "战 机 被 击 落";
    var s1 = fitSize(t1, overSize, opW * 0.88);
    putLab(overTitle, t1, s1, Math.round(w * 0.5), opY + Math.round(opH * 0.12), "center");
    overTitle.setTextColor(1, 0.62, 0.52, 1);

    var t2 = "得分 " + score + "    最高 " + best + "    抵达第 " + wave + " 波";
    var s2 = fitSize(t2, scoreSize, opW * 0.92);
    putLab(overInfo, t2, s2, Math.round(w * 0.5), opY + Math.round(opH * 0.44), "center");
    overInfo.setTextColor(0.88, 0.94, 1, 0.95);

    var t3 = touchMode ? "点击画面再来一局" : "按 R / 空格 或点击画面，再来一局";
    var s3 = fitSize(t3, tipSize, opW * 0.92);
    putLab(overTip, t3, s3, Math.round(w * 0.5), opY + Math.round(opH * 0.68), "center");
    overTip.setTextColor(1, 1, 1, 0.8);
}

function layoutAll() {
    computeMetrics();

    // 夜空色带 + 星星
    var bandH = Math.ceil(h / skyRows) + 2;
    for (var i = 0; i < skyBands.length; i++) {
        skyBands[i].setSize(w, bandH);
        skyBands[i].setPosition(0, Math.round(i * h / skyRows));
    }
    for (var s = 0; s < stars.length; s++) {
        var o = stars[s];
        o.sz = Math.max(3, Math.round(unit * o.sk));
        o.sp = unit * o.spk;
        o.n.setSize(o.sz, o.sz);
        o.n.setPosition(Math.round(o.rx * w), Math.round(o.ry * h));
        o.n.setColor(1, 1, 1, o.a);
    }
    flash.setSize(w, h);
    flash.setPosition(0, 0);

    // 暂停按钮
    pauseLab.setFont("font/simhei.ttf", Math.max(9, Math.round(pauseSize)));
    pauseLab.setText("暂停");
    pauseLab.setSize(pauseBoxW, pauseBoxH);
    pauseLab.setPosition(pauseBoxX, pauseBoxY);

    // 警告文字
    var ws = fitSize("警 告 ：Boss 来 袭", warnSize, w * 0.94);
    putLab(warnLab, "警 告 ：Boss 来 袭", ws, Math.round(w * 0.5), Math.round(h * 0.30), "center");

    // Boss 血条
    barBg.setSize(barW + 4, barH + 4);
    barBg.setPosition(barX - 2, barY - 2);
    barFill.setSize(barW, barH);
    barFill.setPosition(barX, barY);
    putLab(bossNameLab, "BOSS  第 " + wave + " 波", bossNameSize,
        Math.round(w * 0.5), barY - Math.round(bossNameSize * 1.9), "center");

    // 生命图标（右上角）
    for (var li2 = 0; li2 < lifeIcons.length; li2++) {
        var iw = pw * 0.40;
        lifeIcons[li2].setSize(iw, iw);
        lifeIcons[li2].setPosition(
            Math.round(w - (li2 + 1) * (iw + w * 0.018) - w * 0.02),
            Math.round(h * 0.018));
    }

    // 炸弹按钮 + 文字
    bombBtn.setSize(bombBtnS, bombBtnS);
    bombBtn.setPosition(bombBtnX, bombBtnY);
    var bl = "炸弹 x" + bombs;
    var bls = fitSize(bl, Math.max(10, Math.round(unit * (portrait ? 0.030 : 0.026))), unit * 0.26);
    putLab(bombLab, bl, bls,
        Math.round(bombBtnX + bombBtnS / 2),
        Math.round(bombBtnY - bls * 1.9), "center");

    // 玩家与各类精灵尺寸
    player.setSize(pw, ph);
    px = clampX(px); py = clampY(py);
    player.setPosition(Math.round(px - pw / 2), Math.round(py - ph / 2));

    for (var p1 = 0; p1 < pBullets.length; p1++) pBullets[p1].n.setSize(bw, bh);
    for (var p2 = 0; p2 < eBullets.length; p2++) eBullets[p2].n.setSize(ebS, ebS);
    for (var p3 = 0; p3 < enemies.length; p3++) enemies[p3].n.setSize(ew, eh);
    for (var p4 = 0; p4 < powers.length; p4++) powers[p4].n.setSize(pwSz, pwSz);
    boss.setSize(bossW, bossH);

    // 结算面板
    overPanel.setSize(opW, opH);
    overPanel.setPosition(Math.round((w - opW) / 2), opY);
    layoutResult();

    // 标题 / 提示 / HUD
    layoutReady();
    layoutTip();
    refreshHud(true);
}

function clampX(v) { return v < minX ? minX : (v > maxX ? maxX : v); }
function clampY(v) { return v < minY ? minY : (v > maxY ? maxY : v); }

// ---------------------------------------------------------------------------
// 逻辑
// ---------------------------------------------------------------------------
function freeOf(arr) {
    for (var i = 0; i < arr.length; i++) if (!arr[i].on) return arr[i];
    return null;
}
function addBoom(x, y, scale) {
    var bm = freeOf(booms);
    if (!bm) return;
    bm.on = true; bm.x = x; bm.y = y; bm.t = 0; bm.sc = (scale === undefined ? 1 : scale);
    var sz0 = boomH * bm.sc;
    bm.n.setSize(sz0, sz0);
    bm.n.setPosition(Math.round(x - sz0 / 2), Math.round(y - sz0 / 2));
    bm.n.setColor(1, 1, 1, 1);
    bm.n.setHide(false);
}
function spawnPower(x, y, kind) {
    var p = freeOf(powers);
    if (!p) return;
    p.on = true; p.x = x; p.y = y; p.vy = h * 0.16; p.kind = kind;
    p.n.setTexture(res.getTexture(kind == "P" ? "img/powerP.png" : "img/powerB.png"));
    p.n.setSize(pwSz, pwSz);
    p.n.setHide(false);
}

function refreshHud(force) {
    if (force) { lastScoreStr = ""; lastBestStr = ""; lastStat = ""; }
    var s1 = "分数 " + score;
    if (s1 != lastScoreStr) {
        lastScoreStr = s1;
        putLab(scoreLab, s1, scoreSize, Math.round(w * 0.04), Math.round(h * 0.015), "left");
        scoreLab.setTextColor(1, 1, 1, 1);
    }
    var s2 = "最高 " + best;
    if (s2 != lastBestStr) {
        lastBestStr = s2;
        putLab(bestLab, s2, scoreSize, Math.round(w * 0.04),
            Math.round(h * 0.015 + scoreSize * 1.5), "left");
        bestLab.setTextColor(0.62, 0.72, 0.88, 1);
    }
    var st = "火力 Lv" + weapon + "    第 " + wave + " 波";
    if (st != lastStat) {
        lastStat = st;
        putLab(statLab, st, statSize, Math.round(w * 0.04),
            Math.round(h * 0.015 + scoreSize * 1.5 * 2), "left");
        statLab.setTextColor(1, 0.88, 0.55, 1);
    }
    var bl = "炸弹 x" + bombs;
    var bls = fitSize(bl, Math.max(10, Math.round(unit * (portrait ? 0.030 : 0.026))), unit * 0.26);
    putLab(bombLab, bl, bls, Math.round(bombBtnX + bombBtnS / 2),
        Math.round(bombBtnY - bls * 1.9), "center");
    bombLab.setTextColor(1, 0.85, 0.8, 0.95);
    for (var i = 0; i < lifeIcons.length; i++) lifeIcons[i].setHide(i >= lives2);
}

function resetPools() {
    var all = [pBullets, eBullets, enemies, powers, booms];
    for (var a = 0; a < all.length; a++)
        for (var i = 0; i < all[a].length; i++) {
            all[a][i].on = false;
            all[a][i].n.setHide(true);
        }
    bossState.on = false;
    boss.setHide(true);
    barBg.setHide(true); barFill.setHide(true); bossNameLab.setHide(true);
    warnLab.setHide(true);
    flashT = 0;
    flash.setColor(1, 0.95, 0.8, 0);
}

function startGame() {
    resetPools();
    px = w * 0.5; py = h * 0.78;
    score = 0; lives2 = livesMax; weapon = 1; bombs = 2;
    kills = 0; wave = 1; killsToBoss = 12;
    fireTimer = 0; spawnTimer = 0.9; spawnGap = 1.15;
    invuln = 1.0; warnT = 0; dragging = false;
    titleLab.setHide(true); subLab.setHide(true);
    overPanel.setHide(true); overTitle.setHide(true); overInfo.setHide(true); overTip.setHide(true);
    player.setHide(false);
    player.setPosition(Math.round(px - pw / 2), Math.round(py - ph / 2));
    state = PLAY;
    pauseLab.setText("暂停");
    unlockAudio();
    startMusic();
    hideTip();
    refreshHud(true);
}

function gameOver() {
    state = OVER;
    if (score > best) best = score;
    stopMusic();
    overPanel.setHide(false);
    overTitle.setHide(false); overInfo.setHide(false); overTip.setHide(false);
    layoutResult();
    hideTip();
    refreshHud(true);
    sfx("over");
    player.setHide(true);
}

function togglePause() {
    if (state == PLAY) {
        state = PAUSE;
        pauseLab.setText("继续"); // 触屏端没有提示行，按钮文字直接提示可继续
        setTip("已暂停 · 空格继续", 0.85);
    } else if (state == PAUSE) {
        state = PLAY;
        pauseLab.setText("暂停");
        hideTip();
    }
}

function useBomb() {
    if (state != PLAY || bombs <= 0) return;
    bombs--;
    refreshHud();
    flashT = 0.35;
    sfx("bomb");
    for (var i = 0; i < eBullets.length; i++) { eBullets[i].on = false; eBullets[i].n.setHide(true); }
    for (var j = 0; j < enemies.length; j++) {
        var en = enemies[j];
        if (!en.on) continue;
        en.hp -= 5;
        addBoom(en.x, en.y, 0.8);
        if (en.hp <= 0) killEnemy(j, false);
    }
    if (bossState.on) {
        bossState.hp -= 8;
        addBoom(bossState.x, bossState.y, 1.2);
        if (bossState.hp <= 0) killBoss();
    }
}

function killEnemy(idx, reward) {
    var en = enemies[idx];
    if (!en.on) return;
    en.on = false;
    en.n.setHide(true);
    addBoom(en.x, en.y, en.kind == 1 ? 1.05 : 0.85);
    if (reward === false) return;
    score += en.kind == 1 ? 150 : 100;
    kills++;
    if (Math.random() < 0.16) spawnPower(en.x, en.y, Math.random() < 0.62 ? "P" : "B");
    sfx("boom");
    refreshHud();
}

function killBoss() {
    if (!bossState.on) return;
    var bx = bossState.x, by = bossState.y;
    bossState.on = false;
    boss.setHide(true);
    barBg.setHide(true); barFill.setHide(true); bossNameLab.setHide(true);
    for (var i = 0; i < 5; i++) addBoom(bx + (Math.random() - 0.5) * bossW, by + (Math.random() - 0.5) * bossH, 1.4);
    score += 1000 * wave;
    spawnPower(bx - pwSz * 0.8, by, "P");
    spawnPower(bx + pwSz * 0.8, by, "B");
    wave++;
    kills = 0;
    killsToBoss = 12 + (wave - 1) * 4;
    spawnGap = Math.max(0.5, 1.15 - (wave - 1) * 0.12);
    sfx("boom");
    refreshHud();
}

function hurtPlayer() {
    if (invuln > 0 || state != PLAY) return;
    lives2--;
    weapon = Math.max(1, weapon - 1);
    invuln = 1.5;
    addBoom(px, py, 1.1);
    sfx("hit");
    refreshHud();
    if (lives2 <= 0) gameOver();
}

// ---------------------------------------------------------------------------
// 开火 / 生成
// ---------------------------------------------------------------------------
function firePlayer() {
    var sp = h * 1.25;
    function one(ox, vx) {
        var b = freeOf(pBullets);
        if (!b) return;
        b.on = true;
        b.x = px + ox; b.y = py - ph * 0.48;
        b.vx = vx || 0; b.vy = -sp;
        b.n.setSize(bw, bh);
        b.n.setPosition(Math.round(b.x - bw / 2), Math.round(b.y - bh / 2));
        b.n.setHide(false);
    }
    if (weapon == 1) one(0, 0);
    else if (weapon == 2) { one(-pw * 0.18, 0); one(pw * 0.18, 0); }
    else { one(0, 0); one(-pw * 0.24, -h * 0.16); one(pw * 0.24, h * 0.16); }
    sfx("shoot");
}

function enemyFire(en) {
    var sp = h * 0.34;
    function eb(vx, vy) {
        var b = freeOf(eBullets);
        if (!b) return;
        b.on = true; b.x = en.x; b.y = en.y + eh * 0.35; b.vx = vx; b.vy = vy;
        b.n.setSize(ebS, ebS);
        b.n.setPosition(Math.round(b.x - ebS / 2), Math.round(b.y - ebS / 2));
        b.n.setHide(false);
    }
    var dx = px - en.x, dy = py - en.y;
    var dd = Math.sqrt(dx * dx + dy * dy) || 1;
    if (en.kind == 1) {
        eb(-h * 0.10, sp * 0.9); eb(0, sp); eb(h * 0.10, sp * 0.9);
    } else {
        eb(dx / dd * sp, dy / dd * sp);
    }
}

function spawnEnemy() {
    var en = freeOf(enemies);
    if (!en) return;
    var kind = (wave >= 1 && Math.random() < 0.28) ? 1 : 0;
    en.on = true;
    en.kind = kind;
    en.hp = kind == 1 ? 2 + Math.floor(wave / 3) : 1;
    en.x = ew * 0.7 + Math.random() * (w - ew * 1.4);
    en.y = -eh;
    en.vx = (Math.random() - 0.5) * w * 0.10;
    en.vy = h * (0.24 + Math.min(0.30, (wave - 1) * 0.05) + Math.random() * 0.06);
    en.fireT = 1.0 + Math.random() * 1.8;
    en.n.setTexture(res.getTexture(kind == 1 ? "img/enemy2.png" : "img/enemy.png"));
    en.n.setSize(ew, eh);
    en.n.setPosition(Math.round(en.x - ew / 2), Math.round(en.y - eh / 2));
    en.n.setHide(false);
}

function spawnBossNow() {
    var hp = 30 + (wave - 1) * 18;
    bossState.on = true;
    bossState.x = w * 0.5;
    bossState.y = -bossH;
    bossState.hp = hp;
    bossState.maxHp = hp;
    bossState.t = 0;
    bossState.fireT = 1.4;
    bossState.pat = 0;
    boss.setSize(bossW, bossH);
    boss.setPosition(Math.round(bossState.x - bossW / 2), Math.round(bossState.y - bossH / 2));
    boss.setHide(false);
    barBg.setHide(false); barFill.setHide(false); bossNameLab.setHide(false);
    putLab(bossNameLab, "BOSS  第 " + wave + " 波", bossNameSize,
        Math.round(w * 0.5), barY - Math.round(bossNameSize * 1.9), "center");
    bossNameLab.setTextColor(1, 0.7, 0.6, 1);
}

function fireBoss() {
    var sp = h * 0.30;
    function eb(ang) {
        var b = freeOf(eBullets);
        if (!b) return;
        b.on = true;
        b.x = bossState.x; b.y = bossState.y + bossH * 0.30;
        b.vx = Math.sin(ang) * sp; b.vy = Math.cos(ang) * sp;
        b.n.setSize(ebS * 1.15, ebS * 1.15);
        b.n.setPosition(Math.round(b.x - ebS * 0.575), Math.round(b.y - ebS * 0.575));
        b.n.setHide(false);
    }
    bossState.pat = (bossState.pat + 1) % 2;
    if (bossState.pat == 0) { eb(-0.32); eb(0); eb(0.32); }
    else { eb(-0.5); eb(-0.22); eb(0.22); eb(0.5); }
}

// ---------------------------------------------------------------------------
// 更新
// ---------------------------------------------------------------------------
function update(dt) {
    // 星空
    for (var i = 0; i < stars.length; i++) {
        var o = stars[i];
        var p = o.n.getPosition();
        var ny = p.y + o.sp * dt;
        if (ny > h) { ny = -o.sz; o.n.setPosition(Math.random() * w, ny); }
        else o.n.setPosition(p.x, ny);
        o.n.setColor(1, 1, 1, o.a * (0.6 + 0.4 * Math.sin(nowT * 2 + i)));
    }
    // 白闪
    if (flashT > 0) {
        flashT -= dt;
        flash.setColor(1, 0.95, 0.8, Math.max(0, flashT / 0.35) * 0.7);
    }
    // 爆炸
    for (var q = 0; q < booms.length; q++) {
        var bm = booms[q];
        if (!bm.on) continue;
        bm.t += dt;
        if (bm.t > 0.42) { bm.on = false; bm.n.setHide(true); continue; }
        var kk = bm.t / 0.42;
        var sz = boomH * bm.sc * (0.55 + 0.85 * kk);
        bm.n.setSize(sz, sz);
        bm.n.setPosition(Math.round(bm.x - sz / 2), Math.round(bm.y - sz / 2));
        bm.n.setColor(1, 1, 1, 1 - kk);
    }

    if (state != PLAY) return;

    // 玩家移动
    var spd = unit * 1.12;
    if (keys[37] || keys[65]) px -= spd * dt;
    if (keys[39] || keys[68]) px += spd * dt;
    if (keys[38] || keys[87]) py -= spd * dt;
    if (keys[40] || keys[83]) py += spd * dt;
    px = clampX(px); py = clampY(py);
    player.setPosition(Math.round(px - pw / 2), Math.round(py - ph / 2));
    if (invuln > 0) {
        invuln -= dt;
        player.setColor(1, 1, 1, 0.4 + 0.5 * Math.abs(Math.sin(nowT * 16)));
    } else player.setColor(1, 1, 1, 1);

    // 自动开火
    fireTimer += dt;
    while (fireTimer >= 0.16) { fireTimer -= 0.16; firePlayer(); }

    // 玩家子弹
    for (var a = 0; a < pBullets.length; a++) {
        var bu = pBullets[a];
        if (!bu.on) continue;
        bu.x += bu.vx * dt; bu.y += bu.vy * dt;
        if (bu.y < -bh || bu.x < -bw || bu.x > w + bw) { bu.on = false; bu.n.setHide(true); continue; }
        bu.n.setPosition(Math.round(bu.x - bw / 2), Math.round(bu.y - bh / 2));
    }

    // 道具下落
    for (var pi = 0; pi < powers.length; pi++) {
        var pw2 = powers[pi];
        if (!pw2.on) continue;
        pw2.y += pw2.vy * dt;
        pw2.n.setPosition(Math.round(pw2.x - pwSz / 2), Math.round(pw2.y - pwSz / 2));
        if (pw2.y > h + pwSz) { pw2.on = false; pw2.n.setHide(true); continue; }
        var ddx = pw2.x - px, ddy = pw2.y - py;
        if (ddx * ddx + ddy * ddy < (pwSz * 0.55 + pw * 0.3) * (pwSz * 0.55 + pw * 0.3)) {
            if (pw2.kind == "P") weapon = Math.min(3, weapon + 1);
            else bombs = Math.min(5, bombs + 1);
            score += 50;
            sfx("power");
            pw2.on = false; pw2.n.setHide(true);
            refreshHud();
        }
    }

    // Boss 阶段
    if (!bossState.on) {
        if (warnT > 0) {
            warnT -= dt;
            warnLab.setHide(false);
            warnLab.setTextColor(1, 0.45, 0.35, 0.55 + 0.45 * Math.abs(Math.sin(nowT * 8)));
            if (warnT <= 0) { warnLab.setHide(true); spawnBossNow(); }
        } else if (kills >= killsToBoss) {
            var anyE = false;
            for (var ce = 0; ce < enemies.length; ce++) if (enemies[ce].on) { anyE = true; break; }
            if (!anyE) warnT = 1.8;
        } else {
            spawnTimer -= dt;
            if (spawnTimer <= 0) { spawnTimer = spawnGap; spawnEnemy(); }
        }
    } else {
        // Boss 移动
        bossState.t += dt;
        var targetY = h * (portrait ? 0.19 : 0.17) + Math.sin(bossState.t * 1.3) * unit * 0.015;
        if (bossState.y < targetY) bossState.y += h * 0.10 * dt;
        else bossState.x = w * 0.5 + Math.sin(bossState.t * 0.9) * w * (portrait ? 0.30 : 0.26);
        boss.setPosition(Math.round(bossState.x - bossW / 2), Math.round(bossState.y - bossH / 2));
        // 血条
        var ratio = Math.max(0, bossState.hp / bossState.maxHp);
        barFill.setSize(Math.round(barW * ratio), barH);
        barFill.setPosition(barX, barY);
        // 开火
        bossState.fireT -= dt;
        if (bossState.fireT <= 0 && bossState.y > 0) {
            bossState.fireT = Math.max(0.55, 1.25 - (wave - 1) * 0.10);
            fireBoss();
        }
        // 撞玩家
        var bdx = bossState.x - px, bdy = bossState.y - py;
        var br = bossW * 0.30 + pw * 0.28;
        if (bdx * bdx + bdy * bdy < br * br) hurtPlayer();
    }

    // 敌机
    for (var ei = 0; ei < enemies.length; ei++) {
        var en = enemies[ei];
        if (!en.on) continue;
        en.y += en.vy * dt;
        en.x += en.vx * dt + Math.sin(nowT * 2 + en.ph2) * w * 0.02 * dt;
        if (en.x < ew * 0.5 || en.x > w - ew * 0.5) en.vx = -en.vx;
        if (en.y > h + eh) { en.on = false; en.n.setHide(true); continue; }
        en.n.setPosition(Math.round(en.x - ew / 2), Math.round(en.y - eh / 2));

        // 敌机开火
        en.fireT -= dt;
        if (en.fireT <= 0 && en.y > 0 && en.y < h * 0.55) {
            en.fireT = 1.4 + Math.random() * 1.8;
            enemyFire(en);
        }

        // 撞玩家
        var pdx = en.x - px, pdy = en.y - py;
        var pr = ew * 0.34 + pw * 0.28;
        if (pdx * pdx + pdy * pdy < pr * pr) {
            addBoom(en.x, en.y, 1);
            en.on = false; en.n.setHide(true);
            hurtPlayer();
            continue;
        }

        // 玩家子弹命中
        for (var bj = 0; bj < pBullets.length; bj++) {
            var bb = pBullets[bj];
            if (!bb.on) continue;
            var dx = bb.x - en.x, dy = bb.y - en.y;
            var rr = ew * 0.36 + bw * 0.45;
            if (dx * dx + dy * dy < rr * rr) {
                bb.on = false; bb.n.setHide(true);
                en.hp--;
                if (en.hp <= 0) killEnemy(ei, true);
                else sfx("shoot");
                break;
            }
        }
    }

    // 敌机子弹
    for (var z = 0; z < eBullets.length; z++) {
        var eb = eBullets[z];
        if (!eb.on) continue;
        eb.x += eb.vx * dt; eb.y += eb.vy * dt;
        if (eb.y < -ebS || eb.y > h + ebS || eb.x < -ebS || eb.x > w + ebS) {
            eb.on = false; eb.n.setHide(true);
            continue;
        }
        eb.n.setPosition(Math.round(eb.x - ebS / 2), Math.round(eb.y - ebS / 2));
        var ex = eb.x - px, ey = eb.y - py;
        var er = ebS * 0.42 + pw * 0.26;
        if (ex * ex + ey * ey < er * er) {
            eb.on = false; eb.n.setHide(true);
            hurtPlayer();
        }
    }

    // 玩家子弹打 Boss
    if (bossState.on) {
        for (var k2 = 0; k2 < pBullets.length; k2++) {
            var pb = pBullets[k2];
            if (!pb.on) continue;
            var ddx2 = pb.x - bossState.x, ddy2 = pb.y - bossState.y;
            var rr2 = bossW * 0.30 + bw * 0.4;
            if (ddx2 * ddx2 + ddy2 * ddy2 < rr2 * rr2) {
                pb.on = false; pb.n.setHide(true);
                bossState.hp--;
                if (Math.random() < 0.25) addBoom(pb.x, pb.y, 0.45);
                if (bossState.hp <= 0) killBoss();
                break;
            }
        }
    }
}

// ---------------------------------------------------------------------------
// 输入
// ---------------------------------------------------------------------------
var edgeAt = {};
game.setKeyCallBack(function (key, action) {
    if (action == 0) { keys[key] = false; return; }
    keys[key] = true;
    if (action == 2) return; // 系统长按重复，不当作一次新按下
    // 部分 Web 后端把长按重复也报成 1，这里按时间间隔判断是否为“新按下”，
    // 不依赖按键抬起事件（网页端抬起事件可能丢失，会导致空格暂停后无法继续）
    var nowMs = Date.now();
    if (edgeAt[key] && nowMs - edgeAt[key] < 320) return;
    edgeAt[key] = nowMs;

    if (key == 32 || key == 13) {
        if (state == READY || state == OVER) startGame();
        else if (state == PLAY || state == PAUSE) togglePause();
    } else if (key == 82) {
        startGame();
    } else if (key == 88 || key == 74) {
        useBomb();
    }
});

scene.onPress(function (x, y) {
    if (state == READY || state == OVER) { startGame(); return; }
    // 暂停按钮热区（避免被敌机精灵遮挡时点不到）
    if (x >= pauseBoxX && x <= pauseBoxX + pauseBoxW &&
        y >= pauseBoxY && y <= pauseBoxY + pauseBoxH) {
        togglePause();
        return;
    }
    // 炸弹按钮热区
    var bcx = bombBtnX + bombBtnS / 2, bcy = bombBtnY + bombBtnS / 2, br = bombBtnS * 0.75;
    var bdx = x - bcx, bdy = y - bcy;
    if (bdx * bdx + bdy * bdy <= br * br) {
        useBomb();
        return;
    }
    dragging = true;
    dragOX = x - px;
    dragOY = y - py;
});
scene.onMove(function (x, y) {
    if (!dragging || state != PLAY) return;
    px = clampX(x - dragOX);
    py = clampY(y - dragOY);
});
scene.onRelease(function () { dragging = false; });

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------
var firstFrameDone = false;
var frameCount = 0;
scene.upDate(function (time) {
    frameCount++;
    // 等前 2 帧完成实际绘制后再关闭加载遮罩，避免 PC/安卓 WebView 闪黑屏
    if (!firstFrameDone && frameCount >= 2) {
        firstFrameDone = true;
        dismissLoading();
    }
    if (time > 0.1) time = 0.016;
    nowT += time;
    update(time);
});
// 兜底：万一迟迟没有渲染帧，也不要一直盖着
if (typeof setTimeout != "undefined") setTimeout(dismissLoading, 12000);

// 初始画面
layoutAll();
titleLab.setHide(false);
setTip(touchMode
    ? "击落 12 架敌机挑战 Boss · 拾取 P 升级火力 · B 补充炸弹"
    : "击落 12 架敌机挑战 Boss · P 升级火力 · B 获得炸弹", 0.66);
refreshHud(true);

// ---------------------------------------------------------------------------
// 网页端：手机旋转（横竖屏切换）或浏览器窗口尺寸大幅变化时重新加载
// 说明：网页端引擎窗口尺寸在初始化后不随 resize 改变，直接重排布会被拉伸，
//       重新加载可以让引擎按新尺寸重新建立窗口，画面比例才是正确的
// ---------------------------------------------------------------------------
var viewTimer = 0;
function onViewportChange() {
    if (system != "WEB") return;
    if (typeof setTimeout == "undefined") return;
    if (viewTimer) clearTimeout(viewTimer);
    viewTimer = setTimeout(function () {
        viewTimer = 0;
        var iw = gRoot.innerWidth, ih = gRoot.innerHeight;
        if (!(iw > 0 && ih > 0)) return;
        var flipped = ((iw > ih) != (vw > vh));
        var resized = (Math.abs(iw / vw - 1) > 0.25) || (Math.abs(ih / vh - 1) > 0.25);
        if (!flipped && !resized) return;
        // 安卓 APK 容器内禁止通过 reload 重建窗口，避免首次启动因状态栏/导航栏微调触发反复退出重载
        var isAndroidUA = /android/i.test((gRoot.navigator && gRoot.navigator.userAgent) || "");
        if (isAndroidUA) {
            vw = iw; vh = ih; w = iw; h = ih;
            try { layoutAll(); } catch (e) { }
            return;
        }
        try { gRoot.location.reload(); } catch (e) { }
    }, 200);
}
var gRoot = (typeof globalThis != "undefined") ? globalThis : null;
if (gRoot && gRoot.addEventListener && system == "WEB") {
    gRoot.addEventListener("resize", onViewportChange);
    gRoot.addEventListener("orientationchange", onViewportChange);
}

try { game.run(); } catch (e) { dismissLoading(); if (typeof console != 'undefined') console.error('game.run failed:', e); }
