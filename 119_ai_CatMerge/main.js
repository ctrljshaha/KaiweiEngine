// ============================================================================
//  猫猫合成（合成大猫猫） - 开维游戏引擎
//  玩法：移动选点、点击放下猫猫；两只相同的猫猫撞在一起合成更大的猫猫；
//        猫猫堆高超过警戒线 2 秒，猫窝挤爆，游戏结束。
//  道具：撤回（回到上一步）、洗牌（重新落下所有猫猫）。
//  物理：使用引擎自带的物理引擎（PhysicsWorld / PhysicsBody / setOnCollision）
// ============================================================================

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
    // 网页端（含 PC 浏览器）：始终按实际视口逻辑尺寸初始化，
    // 这样浏览器窗口被拖成竖屏（高 > 宽）时会走竖屏布局，而不是固定 800×600 横屏
    var webInitW = 0, webInitH = 0;
    try {
        if (typeof document !== "undefined" && document && document.documentElement) {
            webInitW = document.documentElement.clientWidth || 0;
            webInitH = document.documentElement.clientHeight || 0;
        }
    } catch (e) { webInitW = 0; webInitH = 0; }
    if (!(webInitW > 0 && webInitH > 0)) {
        webInitW = canvas.width / webDpr;
        webInitH = canvas.height / webDpr;
    }
    game.initSize(webInitW, webInitH);
}

window = game.getWindow();
w = window.getWidth();
h = window.getHeight();
screenType = (w > h) ? "Landscape" : "Portrait";
game.setFPS(60);
window.setTitle("猫猫合成 - 开维游戏引擎");

// ============================================================================
//  基础工具
// ============================================================================
function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
}

// 新全字库 ASCII 32..126 的实测字宽表（单位 0.1em，"A" 表示 1.0em）
var ASCII_W = "555A5785335757565555555555558785A8777667834869876786787A886363355564643663363865664446686644244";

// 实测字宽：ASCII 查表，CJK 与中点号全角 1.0em
function textWidth(str, fs) {
    var tw = 0;
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c >= 32 && c <= 126) {
            var ch = ASCII_W.charAt(c - 32);
            var d = (ch == "A") ? 10 : (ch.charCodeAt(0) - 48);
            tw += fs * d / 10;
        } else if (c == 0xB7) {
            tw += fs * 1.0;
        } else if (c >= 0x2E80) {
            tw += fs * 1.0;
        } else {
            tw += fs * 0.6;
        }
    }
    return tw;
}

// 新建一个纯文字（透明底）标签
function makePlainLabel(scene, text, fs, r, g, b, a) {
    var lab = new Label();
    lab.setFont("font/st.ttf", fs);
    lab.setTextColor(r, g, b, a);
    lab.setColor(0, 0, 0, 0);
    lab.setText(text);
    lab.setSize(10, 10);
    scene.addNode(lab);
    return lab;
}

// 水平居中排版（可带最小宽高；宽度不够时两侧补空格撑开，用于按钮）
function layoutCentered(lab, text, cx, cy, fs, minW, minH) {
    minW = minW || 0;
    minH = minH || 0;
    var tw = textWidth(text, fs);
    var bear = 0.22 * fs;
    var sp = 0.5 * fs;
    var lw = Math.max(minW, tw + 2 * bear);
    var extra = lw - (tw + 2 * bear);
    if (extra > sp * 1.4) {
        var n = Math.round(extra / (2 * sp));
        if (n > 0) {
            var pad = "";
            for (var i = 0; i < n; i++) pad += " ";
            text = pad + text + pad;
            lw = tw + 2 * n * sp + 2 * bear;
        }
    }
    var lh = Math.max(minH, fs * 1.94);
    lab.setSize(lw, lh);
    lab.setPosition(cx - lw / 2, cy - lh / 2);
    lab.setText(text);
}

// 右对齐：文字视觉右边缘在 rightX
function layoutRight(lab, text, rightX, cy, fs) {
    var tw = textWidth(text, fs);
    var bear = 0.22 * fs;
    var lw = tw + 2 * bear;
    var lh = fs * 1.94;
    lab.setSize(lw, lh);
    lab.setPosition(rightX - tw - bear, cy - lh / 2);
    lab.setText(text);
}

// 左对齐：文字视觉左边缘在 leftX，标签顶部在 topY
function layoutLeft(lab, text, leftX, topY, fs) {
    var tw = textWidth(text, fs);
    var bear = 0.22 * fs;
    lab.setSize(tw + 2 * bear, fs * 1.94);
    lab.setPosition(leftX - bear, topY);
    lab.setText(text);
}

// 带底色的按钮标签（居中 + 点击回调）
function makeButton(scene, text, cx, cy, fs, tr, tg, tb, ta, br, bg, bb, ba, minW, minH, order, onTap, clickSound) {
    var lab = new Label();
    lab.setFont("font/st.ttf", fs);
    lab.setTextColor(tr, tg, tb, ta);
    lab.setColor(br, bg, bb, ba);
    lab.setText(text);
    lab.setSize(10, 10);
    scene.addNode(lab);
    layoutCentered(lab, text, cx, cy, fs, minW, minH);
    if (order !== null && order !== undefined) lab.setOrder(order);
    lab.click(function (type, x, y) {
        if (type != 0) return;
        if (clickSound !== null) audio.playSound(clickSound || "sound/ui.wav");
        if (onTap) onTap();
    });
    return lab;
}

// ============================================================================
//  资源 / 音频 / 存档
// ============================================================================
var res = game.getResource();
var texBg    = res.getTexture("img/bg_room.png");
var texFrame = res.getTexture("img/frame.png");
var texGlow  = res.getTexture("img/glow.png");
var texCard  = res.getTexture("img/card.png");
var CAT_COUNT = 11;
var catTex = [];
for (var ci = 0; ci < CAT_COUNT; ci++) catTex.push(res.getTexture("img/cat_" + ci + ".png"));
window.setIcon(catTex[10]);

var CAT_NAMES = ["小奶猫", "橘猫", "狸花猫", "三花猫", "黑猫", "蓝猫", "布偶猫", "暹罗猫", "缅因猫", "波斯猫", "猫神"];
// 各等级猫猫的物理半径（游戏单位：场地宽 360、高 520）
var RADII = [16, 22, 30, 38, 48, 59, 72, 86, 104, 126, 150];
// 可掉落的猫猫等级池（只会掉前 4 种，更大的靠合成）
var DROP_POOL = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3];

// 网页版 globals.js 把引擎音频类改名为 AudioEngine（避免覆盖浏览器内置 window.Audio）；
// exe / 微信小游戏环境仍使用引擎全局 Audio
var AudioClass = (typeof AudioEngine !== "undefined" && AudioEngine) ? AudioEngine : Audio;
var audio = new AudioClass();
if (typeof audio.setMusicVolume === "function") audio.setMusicVolume(0.40);
if (typeof audio.setSoundVolume === "function") audio.setSoundVolume(0.80);
audio.playMusic("sound/bgm_warm.wav");

var storage = new Storage();
var bestScore = 0;
try {
    bestScore = storage.getInt("bestScore", 0);
} catch (e) {
    bestScore = 0;
}
if (bestScore < 0) bestScore = 0;

// ============================================================================
//  场地布局（逻辑单位：宽 360 × 高 520）
// ============================================================================
var UW = 360, UH = 520;
var SPAWN_TOP = 14;       // 新猫顶部距场地顶部的单位数
var DANGER_Y = 104;       // 警戒线位置（单位，自场地顶部起）
var OVER_DELAY = 2.2;     // 猫猫超线持续时间后判负
var TEX_K = 2.56;         // 贴图显示尺寸 = 物理半径 * TEX_K（贴图中身体半径占 100/256）
var FRAME_PAD = 12;       // 木框边框宽度（单位），画在场地物理区域之外
var GRAV = 2350;          // 重力加速度（单位/秒²，交给引擎物理世界换算成像素）

var land = w > h;
var S = land ? Math.min((h * 0.84) / UH, (w * 0.44) / UW)
             : Math.min((h * 0.68) / UH, (w * 0.92) / UW);
var FW = UW * S, FH = UH * S;
var FX = (w - FW) / 2;
var FY = land ? (h - FH) / 2 : h * 0.185;

// 道具配置（每局数量）
var UNDO_MAX = 3;
var SHUFFLE_MAX = 2;
var UNDO_LIMIT = 10;

// 全局运行状态
var state = "menu";          // menu / playing / over
var balls = [];              // 场上的猫猫
var score = 0;
var curLevel = 0;            // 手上待放下的猫
var nextLevel = 1;           // 下一只
var cooldown = 0;            // 放下后的冷却
var pointerX = 0;            // 光标/手指 x（屏幕像素）
var gameT = 0;
var maxLvlThisRun = 0;
var menuT = 0;
var floaters = [];
var bursts = [];
var floaterFs = 16;

// 道具 / 物理状态
var props = { undo: UNDO_MAX, shuffle: SHUFFLE_MAX };
var undoStack = [];          // 每步操作前的快照
var shuffleQueue = [];       // 洗牌待重新落下的猫猫等级
var shuffleTimer = 0;
var shuffleSoundN = 0;
var mergingQueue = [];       // 碰撞回调里登记的待合成对
var ballByName = {};         // 节点名 -> 猫猫对象
var ballByPtr = {};          // 网页 WASM 版节点指针 -> 猫猫对象（碰撞回调传数值指针）
var ballSeq = 0;

// HUD 锚点
var H = {};

// 提前声明（在下面各段中赋值）
var menuScene;
var gameScene;
var menuShow = [];
var labBestMenu = null;
var menuBestCx = 0, menuBestCy = 0, menuBestFs = 18;
var labScoreCap = null, labScoreVal = null, labBest = null, labNextCap = null;
var labBtnUndo = null, labBtnShuffle = null;
var nextSprite = null, previewSprite = null, dangerLine = null, dashes = [];
var overMask = null, overCard = null, overTitle = null, overLines = [], overRestart = null, overMenu = null;

// ---------------------------------------------------------------------------
//  HUD 布局计算
// ---------------------------------------------------------------------------
(function computeHUD() {
    if (land) {
        var PL = FX;
        var lcx = PL / 2, rcx = w - FX / 2;
        var fsT = clamp(PL * 0.155, 22, 40);
        H.title = { cx: lcx, cy: h * 0.075, fs: Math.round(fsT) };
        H.score = { mode: "c", x: lcx, y: h * 0.185, fs: Math.max(13, Math.round(fsT * 0.42)) };
        H.scoreVal = { mode: "c", x: lcx, y: h * 0.255, fs: Math.round(fsT * 0.95) };
        H.best = { mode: "c", x: lcx, y: h * 0.325, fs: Math.max(12, Math.round(fsT * 0.44)) };
        H.nextLabel = { mode: "c", x: rcx, y: h * 0.075, fs: Math.max(13, Math.round(fsT * 0.50)) };
        H.nextPos = { x: rcx, y: h * 0.19 };
        var is = clamp(PL * 0.115, 18, 30);
        var nfs = Math.max(9, Math.round(is * 0.42));
        H.chain = { land: true, lcx: lcx, colDX: PL * 0.23, top: h * 0.375, is: is, nameFs: nfs, rowH: is + nfs * 1.4 + 5 };
        var bw = clamp(PL * 0.78, 110, 176);
        var bfs = Math.max(15, Math.round(fsT * 0.52));
        H.btnUndo = { cx: rcx, cy: h * 0.47, fs: bfs, w: bw, h: bfs * 2.35 };
        H.btnShuffle = { cx: rcx, cy: h * 0.61, fs: bfs, w: bw, h: bfs * 2.35 };
        H.btnRestart = { cx: rcx, cy: h - h * 0.255, fs: bfs, w: bw, h: bfs * 2.35 };
        var mfs = Math.max(14, Math.round(fsT * 0.46));
        H.btnMenu = { cx: rcx, cy: h - h * 0.135, fs: mfs, w: bw, h: mfs * 2.35 };
    } else {
        // 安卓/微信竖屏：顶部 HUD 压缩进 FY 以上，底部图鉴与按钮按剩余高度分配
        // 同时受高度约束（h * 0.0465），窗口接近正方形时顶部文字也不会压到场地
        var fsM = clamp(Math.min(w * 0.080, h * 0.0465), 26, 52);
        H.title = { cx: w / 2, cy: fsM * 0.62, fs: Math.round(fsM) };
        H.score = { mode: "l", x: w * 0.055, y: fsM * 1.42, fs: Math.round(fsM * 0.36) };
        H.scoreVal = { mode: "l", x: w * 0.055, y: fsM * 1.95, fs: Math.round(fsM * 0.74) };
        H.best = { mode: "l", x: w * 0.055, y: fsM * 3.30, fs: Math.round(fsM * 0.34) };
        // "下一个"文字放在预览左侧同一行，避免宽猫头压住文字
        H.nextLabel = { mode: "r", x: w * 0.66, y: fsM * 2.05, fs: Math.round(fsM * 0.36) };
        H.nextPos = { x: w * 0.875, y: fsM * 2.05 };
        var rem = h - (FY + FH);
        var icP = clamp(Math.min((w * 0.94 / CAT_COUNT) * 0.72, Math.max(14, rem * 0.28)), 14, 56);
        var nfsP = Math.max(9, Math.round(icP * 0.34));
        // 图鉴名字最多 3 个字，字号不超过格子宽度的 1/3.2，窄屏时相邻名字不挤在一起
        nfsP = Math.min(nfsP, Math.max(8, Math.floor((w * 0.94 / CAT_COUNT) / 3.2)));
        H.chain = { land: false, top: FY + FH + rem * 0.16, is: icP, nameFs: nfsP, rowH: 0 };
        var bfsP = clamp(Math.round(fsM * 0.44), 14, 28);
        var pvW = w * 0.215;
        var pvH = bfsP * 2.35;
        var rowY = FY + FH + rem * 0.72;
        H.btnUndo = { cx: w * 0.125, cy: rowY, fs: bfsP, w: pvW, h: pvH };
        H.btnShuffle = { cx: w * 0.375, cy: rowY, fs: bfsP, w: pvW, h: pvH };
        H.btnRestart = { cx: w * 0.625, cy: rowY, fs: bfsP, w: pvW, h: pvH };
        H.btnMenu = { cx: w * 0.875, cy: rowY, fs: bfsP, w: pvW, h: pvH };
    }
    floaterFs = Math.max(16, Math.round(10 * S));
})();

// ============================================================================
//  菜单场景
// ============================================================================
menuScene = new Scene();
game.pushScene(menuScene);
menuScene.setBg(texBg);

var mk = land ? Math.min(w / 800, h / 600) : Math.min(w / 430, h / 860);
var mox = land ? (w - 800 * mk) / 2 : (w - 430 * mk) / 2;
var moy = land ? (h - 600 * mk) / 2 : (h - 860 * mk) / 2;
function MX(x) { return mox + x * mk; }
function MY(y) { return moy + y * mk; }

(function buildMenu() {
    var midX = (land ? 800 : 430) / 2;

    // 标题
    var titleFs = Math.round((land ? 56 : 54) * mk);
    var title = makePlainLabel(menuScene, "猫 猫 合 成", titleFs, 0.86, 0.36, 0.20, 1);
    layoutCentered(title, "猫 猫 合 成", MX(midX), MY(land ? 56 : 86), titleFs);
    title.setOrder(-5);

    // 副标题
    var subFs = Math.round((land ? 17 : 16) * mk);
    var sub = makePlainLabel(menuScene, "", subFs, 0.64, 0.45, 0.32, 1);
    layoutCentered(sub, "C A T   M E R G E   ·   合成大猫猫", MX(midX), MY(land ? 110 : 136), subFs);
    sub.setOrder(-5);

    // 展示猫猫（上下浮动）
    var show = land
        ? [[268, 232, 86, 1], [350, 212, 100, 6], [444, 212, 100, 4], [528, 232, 86, 3]]
        : [[96, 286, 84, 1], [184, 262, 100, 6], [268, 262, 100, 4], [352, 286, 84, 3]];
    for (var i = 0; i < show.length; i++) {
        var it = show[i];
        var sz = it[2] * mk;
        var sp = new Sprite();
        sp.setTexture(catTex[it[3]]);
        sp.setSize(sz, sz);
        sp.setPosition(MX(it[0]) - sz / 2, MY(it[1]) - sz / 2);
        sp.setOrder(-2);
        menuScene.addNode(sp);
        menuShow.push({ node: sp, x: MX(it[0]), y: MY(it[1]), size: sz, phase: i * 1.3 });
    }

    // 开始按钮
    var btnFs = Math.round(30 * mk);
    makeButton(menuScene, "开 始 游 戏", MX(midX), MY(land ? 338 : 398), btnFs,
        1, 1, 1, 1, 1.0, 0.60, 0.28, 1, 250 * mk, 66 * mk, -5, function () {
            startGame();
        });

    // 操作说明
    var tipFs = Math.round(15 * mk);
    var tips = [
        "移动鼠标 / 手指选好位置，点击放下猫猫",
        "两只相同的猫猫撞在一起，就会合成更大的猫猫",
        "猫猫堆过警戒线 2 秒就挤爆 · 可撤回、洗牌救急"
    ];
    var tipY = land ? 392 : 472;
    var tipGap = land ? 26 : 33;
    for (var t = 0; t < tips.length; t++) {
        var tl = makePlainLabel(menuScene, tips[t], tipFs, 0.46, 0.33, 0.24, 1);
        layoutCentered(tl, tips[t], MX(midX), MY(tipY + t * tipGap), tipFs);
        tl.setOrder(-5);
    }

    // 猫咪图鉴（进化链）
    var ic, step, cx0, chY, nameFs;
    if (land) {
        ic = 40 * mk; step = 61 * mk; cx0 = MX(90); chY = MY(480); nameFs = Math.round(11 * mk);
    } else {
        step = (w * 0.94) / CAT_COUNT; ic = step * 0.72; cx0 = w * 0.03 + step / 2; chY = MY(590); nameFs = Math.round(step * 0.27);
    }
    for (var c = 0; c < CAT_COUNT; c++) {
        var ccx = cx0 + c * step;
        var icon = new Sprite();
        icon.setTexture(catTex[c]);
        icon.setSize(ic, ic);
        icon.setPosition(ccx - ic / 2, chY - ic / 2);
        icon.setOrder(-2);
        menuScene.addNode(icon);
        var nm = makePlainLabel(menuScene, CAT_NAMES[c], nameFs, 0.50, 0.36, 0.27, 0.95);
        layoutCentered(nm, CAT_NAMES[c], ccx, chY + ic / 2 + nameFs * 0.85, nameFs);
        nm.setOrder(-5);
    }

    // 历史最高分
    menuBestFs = Math.round(18 * mk);
    menuBestCx = MX(midX);
    menuBestCy = MY(land ? 556 : 688);
    labBestMenu = makePlainLabel(menuScene, "", menuBestFs, 0.82, 0.50, 0.10, 1);
    layoutCentered(labBestMenu, "历史最高分  " + bestScore, menuBestCx, menuBestCy, menuBestFs);
    labBestMenu.setOrder(-5);
})();

menuScene.upDate(function (dt) {
    if (dt > 0.05) dt = 0.05;
    if (state != "menu") return;
    menuT += dt;
    for (var i = 0; i < menuShow.length; i++) {
        var m = menuShow[i];
        var yy = m.y + Math.sin(menuT * 1.8 + m.phase) * 6 * mk;
        m.node.setPosition(m.x - m.size / 2, yy - m.size / 2);
    }
});

// ============================================================================
//  游戏场景搭建
// ============================================================================
gameScene = new Scene();
gameScene.setBg(texBg);

(function buildGame() {
    // 场地内底色（半透明浅色）
    var panel = new Node();
    panel.setSize(FW, FH);
    panel.setPosition(FX, FY);
    panel.setColor(1.0, 0.975, 0.94, 0.45);
    panel.setOrder(6);
    gameScene.addNode(panel);

    // 木框（画在物理区域之外）
    var fp = FRAME_PAD * S;
    var frame = new Sprite();
    frame.setTexture(texFrame);
    frame.setSize(FW + fp * 2, FH + fp * 2);
    frame.setPosition(FX - fp, FY - fp);
    frame.setOrder(-2);
    gameScene.addNode(frame);

    // 警戒线
    dangerLine = new Node();
    dangerLine.setSize(FW - 10 * S, 2.6 * S);
    dangerLine.setPosition(FX + 5 * S, FY + DANGER_Y * S - 1.3 * S);
    dangerLine.setColor(1.0, 0.42, 0.34, 0.55);
    dangerLine.setOrder(-1);
    gameScene.addNode(dangerLine);

    // 落点虚线
    for (var d = 0; d < 10; d++) {
        var dash = new Node();
        dash.setSize(2.4 * S, 11 * S);
        dash.setColor(1.0, 0.66, 0.36, 0.42);
        dash.setOrder(2);
        dash.setPosition(-100, -100);
        gameScene.addNode(dash);
        dashes.push(dash);
    }

    // 待落下的猫猫
    previewSprite = new Sprite();
    previewSprite.setTexture(catTex[0]);
    previewSprite.setSize(10, 10);
    previewSprite.setPosition(-200, -200);
    previewSprite.setOrder(0);
    gameScene.addNode(previewSprite);

    // ---- HUD：标题 / 得分 / 最高 -------------------------------------------
    var labTitle = makePlainLabel(gameScene, "猫 猫 合 成", H.title.fs, 0.86, 0.36, 0.20, 1);
    layoutCentered(labTitle, "猫 猫 合 成", H.title.cx, H.title.cy, H.title.fs);
    labTitle.setOrder(-5);

    labScoreCap = makePlainLabel(gameScene, "得 分", H.score.fs, 0.58, 0.42, 0.31, 1);
    labScoreVal = makePlainLabel(gameScene, "0", H.scoreVal.fs, 0.90, 0.38, 0.18, 1);
    labBest = makePlainLabel(gameScene, "", H.best.fs, 0.68, 0.48, 0.24, 1);
    labNextCap = makePlainLabel(gameScene, "下一个", H.nextLabel.fs, 0.58, 0.42, 0.31, 1);
    labScoreCap.setOrder(-5);
    labScoreVal.setOrder(-5);
    labBest.setOrder(-5);
    labNextCap.setOrder(-5);
    if (H.nextLabel.mode == "r") layoutRight(labNextCap, "下一个", H.nextLabel.x, H.nextLabel.y, H.nextLabel.fs);
    else layoutCentered(labNextCap, "下一个", H.nextLabel.x, H.nextLabel.y, H.nextLabel.fs);

    // 下一只预览
    nextSprite = new Sprite();
    nextSprite.setTexture(catTex[1]);
    nextSprite.setSize(10, 10);
    nextSprite.setPosition(H.nextPos.x, H.nextPos.y);
    nextSprite.setOrder(0);
    gameScene.addNode(nextSprite);

    // ---- 进化链图鉴 ----------------------------------------------------------
    var ch = H.chain;
    if (ch.land) {
        for (var i = 0; i < CAT_COUNT; i++) {
            var col = i % 2, row = Math.floor(i / 2);
            var ccx = ch.lcx + (col == 0 ? -ch.colDX : ch.colDX);
            var icy = ch.top + row * ch.rowH;
            var ic = new Sprite();
            ic.setTexture(catTex[i]);
            ic.setSize(ch.is, ch.is);
            ic.setPosition(ccx - ch.is / 2, icy - ch.is / 2);
            ic.setOrder(-2);
            gameScene.addNode(ic);
            var nm = makePlainLabel(gameScene, CAT_NAMES[i], ch.nameFs, 0.52, 0.37, 0.27, 0.95);
            layoutCentered(nm, CAT_NAMES[i], ccx, icy + ch.is / 2 + ch.nameFs * 0.85, ch.nameFs);
            nm.setOrder(-5);
        }
    } else {
        var stepP = (w * 0.94) / CAT_COUNT;
        var x0 = w * 0.03 + stepP / 2;
        for (var j = 0; j < CAT_COUNT; j++) {
            var cx2 = x0 + j * stepP;
            var icon = new Sprite();
            icon.setTexture(catTex[j]);
            icon.setSize(ch.is, ch.is);
            icon.setPosition(cx2 - ch.is / 2, ch.top - ch.is / 2);
            icon.setOrder(-2);
            gameScene.addNode(icon);
            var nm2 = makePlainLabel(gameScene, CAT_NAMES[j], ch.nameFs, 0.52, 0.37, 0.27, 0.95);
            layoutCentered(nm2, CAT_NAMES[j], cx2, ch.top + ch.is / 2 + ch.nameFs * 0.85, ch.nameFs);
            nm2.setOrder(-5);
        }
    }

    // ---- HUD 按钮 -------------------------------------------------------------
    labBtnUndo = makeButton(gameScene, "撤回 " + UNDO_MAX, H.btnUndo.cx, H.btnUndo.cy, H.btnUndo.fs,
        1, 1, 1, 1, 0.98, 0.72, 0.38, 1, H.btnUndo.w, H.btnUndo.h, -5, function () {
            useUndo();
        }, null);   // 撤回使用专属音效（在 useUndo 内播放），避免与通用点击音重叠
    labBtnShuffle = makeButton(gameScene, "洗牌 " + SHUFFLE_MAX, H.btnShuffle.cx, H.btnShuffle.cy, H.btnShuffle.fs,
        1, 1, 1, 1, 0.45, 0.75, 0.80, 1, H.btnShuffle.w, H.btnShuffle.h, -5, function () {
            useShuffle();
        }, null);   // 洗牌使用专属音效（在 useShuffle 内播放），避免与通用点击音重叠
    makeButton(gameScene, "重新开始", H.btnRestart.cx, H.btnRestart.cy, H.btnRestart.fs,
        1, 1, 1, 1, 0.98, 0.62, 0.30, 1, H.btnRestart.w, H.btnRestart.h, -5, function () {
            startGame();
        });
    makeButton(gameScene, "返回菜单", H.btnMenu.cx, H.btnMenu.cy, H.btnMenu.fs,
        0.92, 0.48, 0.30, 1, 1, 0.94, 0.84, 1, H.btnMenu.w, H.btnMenu.h, -5, function () {
            backToMenu();
        });

    // ---- 结算遮罩 -------------------------------------------------------------
    overMask = new Node();
    overMask.setSize(w, h);
    overMask.setPosition(0, 0);
    overMask.setColor(0.28, 0.15, 0.10, 0.55);
    overMask.setOrder(-9);
    overMask.setHide(true);
    gameScene.addNode(overMask);

    var cw = Math.min(w * (land ? 0.64 : 0.86), 560), chh = Math.min(h * 0.30, 220);
    var ccx0 = w / 2, ccy0 = h * 0.45;
    overCard = new Sprite();
    overCard.setTexture(texCard);
    overCard.setSize(cw, chh);
    overCard.setPosition(ccx0 - cw / 2, ccy0 - chh / 2);
    overCard.setOrder(-9);
    overCard.setHide(true);
    gameScene.addNode(overCard);

    var oTitleFs = land ? Math.round(clamp(h * 0.062, 28, 52))
                        : Math.round(clamp(Math.min(h * 0.062, w / 10.5), 22, 52));
    overTitle = makePlainLabel(gameScene, "猫 窝 挤 爆 啦 ！", oTitleFs, 1, 0.86, 0.55, 1);
    layoutCentered(overTitle, "猫 窝 挤 爆 啦 ！", w / 2, h * 0.235, oTitleFs);
    overTitle.setOrder(-10);
    overTitle.setHide(true);

    var oDefs = [
        { fs: Math.round(clamp(h * 0.046, 22, 38)), cy: h * 0.375, col: [0.42, 0.28, 0.20, 1], txt: "" },
        { fs: Math.round(clamp(h * 0.036, 18, 30)), cy: h * 0.450, col: [0.80, 0.46, 0.12, 1], txt: "" },
        { fs: Math.round(clamp(h * 0.034, 17, 28)), cy: h * 0.515, col: [0.50, 0.36, 0.26, 1], txt: "" }
    ];
    for (var oi = 0; oi < oDefs.length; oi++) {
        var ol = makePlainLabel(gameScene, "", oDefs[oi].fs, oDefs[oi].col[0], oDefs[oi].col[1], oDefs[oi].col[2], 1);
        ol.setOrder(-10);
        ol.setHide(true);
        overLines.push(ol);
    }

    var obFs1 = Math.round(clamp(h * 0.045, 22, 36));
    overRestart = makeButton(gameScene, "再 来 一 局", w / 2, h * 0.675, obFs1,
        1, 1, 1, 1, 1.0, 0.60, 0.28, 1, Math.min(w * 0.42, 280), obFs1 * 2.3, -10, function () {
            startGame();
        });
    overRestart.setHide(true);

    var obFs2 = Math.round(clamp(h * 0.036, 18, 30));
    overMenu = makeButton(gameScene, "返 回 菜 单", w / 2, h * 0.785, obFs2,
        0.92, 0.48, 0.30, 1, 1, 0.94, 0.84, 1, Math.min(w * 0.36, 230), obFs2 * 2.3, -10, function () {
            backToMenu();
        });
    overMenu.setHide(true);

    // ---- 飘字对象池 -----------------------------------------------------------
    for (var fi = 0; fi < 10; fi++) {
        var fl = makePlainLabel(gameScene, "+10", floaterFs, 0.96, 0.40, 0.10, 1);
        fl.setOrder(-6);
        fl.setHide(true);
        floaters.push({ node: fl, active: false, cx: 0, cy: 0, top: 0, left: 0, t: 0, dur: 0.8 });
    }

    // ---- 合成爆花粒子池 --------------------------------------------------------
    for (var bi = 0; bi < 6; bi++) {
        var ps = new ParticleSystem();
        ps.setTexture(texGlow);
        ps.setEmissionRate(0);
        ps.setDuration(0);
        ps.setLooping(false);
        ps.setAutoRemove(false);
        ps.setBlendAdditive(true);
        ps.setAngle(0, 360);
        ps.setGravity(0, -30);
        ps.setRotationSpeed(-180, 180);
        ps.setEmitShape("CircleFill");
        ps.setEmitRadius(4 * S);
        ps.setPosition(-400, -400);
        gameScene.addNode(ps);
        bursts.push({ ps: ps, busyUntil: 0 });
    }

    // ---- 引擎物理世界：重力 / 固定步长 / 碰撞回调 / 静态围栏 -------------------
    var pworld = gameScene.getPhysicsWorld();
    pworld.setGravity(0, GRAV * S);
    pworld.setFixedTimeStep(1 / 60);
    pworld.setMaxSubSteps(12);
    pworld.setOnCollision(onPhysicsCollision);

    var wallT = 400;
    makeWall(FX - wallT, FY - 800, wallT, FH + 800 + wallT + 200, "wallL");
    makeWall(FX + FW, FY - 800, wallT, FH + 800 + wallT + 200, "wallR");
    makeWall(FX - wallT, FY + FH, FW + wallT * 2, wallT + 200, "wallB");

})();

// ============================================================================
//  物理与猫猫对象（全部交给引擎物理引擎模拟）
// ============================================================================
function ballMass(r) {
    var k = r / 16;
    return 0.5 * k * k;
}

// 静态围栏（不可见的方形刚体，质量为 0）
function makeWall(x, y, ww, wh, nm) {
    var n = new Node();
    n.setSize(ww, wh);
    n.setPosition(x, y);
    n.setColor(0, 0, 0, 0);
    n.setOrder(4);
    n.setName(nm);
    var b = new PhysicsBody();
    b.setShapeBox();
    b.setMass(0);
    b.setFriction(0.5);
    b.setRestitution(0.02);
    n.setPhysicsBody(b);
    gameScene.addNode(n);
    return n;
}

// 桌面/微信引擎碰撞回调传 Node 对象；网页 WASM 版（含安卓 APK 容器）传节点指针数值，
// 因此同时按「节点名」和「getPtr() 指针」建索引，兼容两种运行时
function collisionBall(node) {
    if (!node) return null;
    if (typeof node.getName === "function") return ballByName[node.getName()] || null;
    if (typeof node === "number") return ballByPtr[node] || null;
    if (typeof node === "string") return ballByName[node] || null;
    if (typeof node === "object" && typeof node.name === "string") return ballByName[node.name] || null;
    return null;
}

// 碰撞回调：同级两只猫猫碰到一起 → 登记进合成队列（帧内只登记，不销毁节点）
function onPhysicsCollision(nodeA, nodeB, phase) {
    var a = collisionBall(nodeA);
    var b = collisionBall(nodeB);
    if (state != "playing") return;
    if (phase != "begin" && phase != "stay") return;
    if (!a || !b) return;
    if (a.dead || b.dead || a.merging || b.merging) return;
    if (a.lvl != b.lvl || a.lvl >= 10) return;
    if (a.age < 0.07 || b.age < 0.07) return;
    a.merging = true;
    b.merging = true;
    mergingQueue.push([a, b]);
}

function createBallSprite(lvl) {
    var sp = new Sprite();
    sp.setTexture(catTex[lvl]);
    sp.setSize(10, 10);
    gameScene.addNode(sp);
    return sp;
}

function syncBallVisual(b) {
    var D = b.rpx * TEX_K * b.pop;
    b.sp.setSize(D, D);
    b.sp.setPosition(b.cx - D / 2, b.cy - D / 2);
}

// 以像素中心坐标生成一只带球形刚体的猫猫
function spawnBallPx(lvl, cx, cy, vxPx, vyPx, age0) {
    var r = RADII[lvl];
    var rpx = r * S;
    var id = ++ballSeq;
    var nm = "b" + id;

    var node = new Node();
    node.setSize(rpx * 2, rpx * 2);
    node.setPosition(cx - rpx, cy - rpx);
    node.setColor(0, 0, 0, 0);
    node.setOrder(3);
    node.setName(nm);

    var body = new PhysicsBody();
    body.setShapeSphere();
    body.setMass(ballMass(r));
    body.setFriction(0.42);
    body.setRestitution(0.04);
    node.setPhysicsBody(body);
    gameScene.addNode(node);

    var handle = node.getPhysicsBody() || body;
    if (handle && (vxPx != 0 || vyPx != 0)) handle.setVelocity(vxPx, vyPx);

    var b = {
        id: id, name: nm, lvl: lvl, r: r, rpx: rpx,
        node: node, sp: createBallSprite(lvl),
        age: (age0 === undefined ? 0 : age0), overT: 0, pop: 1,
        dead: false, merging: false, cx: cx, cy: cy
    };
    ballByName[nm] = b;
    try {
        if (typeof node.getPtr === "function") { b.ptr = node.getPtr(); ballByPtr[b.ptr] = b; }
    } catch (e) {}
    balls.push(b);
    syncBallVisual(b);
    return b;
}

// 以场地单位坐标生成（vx, vy 为 单位/秒）
function spawnBall(lvl, ux, uy, vx, vy, age0) {
    return spawnBallPx(lvl, FX + ux * S, FY + uy * S, vx * S, vy * S, age0);
}

function removeBall(b) {
    if (!b || b.dead) return;
    b.dead = true;
    if (b.name && ballByName[b.name] == b) delete ballByName[b.name];
    if (b.ptr !== undefined && ballByPtr[b.ptr] == b) delete ballByPtr[b.ptr];
    if (b.sp) { gameScene.removeNode(b.sp); b.sp = null; }
    if (b.node) { gameScene.removeNode(b.node); b.node = null; }
}

function cleanupDead() {
    var changed = false;
    for (var i = 0; i < balls.length; i++) {
        if (balls[i].dead) { changed = true; break; }
    }
    if (!changed) return;
    var alive = [];
    for (var j = 0; j < balls.length; j++) {
        if (!balls[j].dead) alive.push(balls[j]);
    }
    balls = alive;
}

function clearAllBalls() {
    for (var i = 0; i < balls.length; i++) removeBall(balls[i]);
    balls = [];
    ballByName = {};
    ballByPtr = {};
    mergingQueue = [];
}

function randDropLevel() {
    return DROP_POOL[Math.floor(Math.random() * DROP_POOL.length)];
}

function updateNextPreview() {
    var D = RADII[nextLevel] * S * TEX_K;
    if (!land) D = Math.min(D, w * 0.24);   // 竖屏窄屏：预览不超出右上角
    nextSprite.setTexture(catTex[nextLevel]);
    nextSprite.setSize(D, D);
    nextSprite.setPosition(H.nextPos.x - D / 2, H.nextPos.y - D / 2);
}

function updateHUD() {
    var bestShown = Math.max(bestScore, score);
    if (H.score.mode == "c") {
        layoutCentered(labScoreCap, "得 分", H.score.x, H.score.y, H.score.fs);
        layoutCentered(labScoreVal, "" + score, H.scoreVal.x, H.scoreVal.y, H.scoreVal.fs);
        layoutCentered(labBest, "最高 " + bestShown, H.best.x, H.best.y, H.best.fs);
    } else {
        layoutLeft(labScoreCap, "得分", H.score.x, H.score.y, H.score.fs);
        layoutLeft(labScoreVal, "" + score, H.scoreVal.x, H.scoreVal.y, H.scoreVal.fs);
        layoutLeft(labBest, "最高 " + bestShown, H.best.x, H.best.y, H.best.fs);
    }
}

function updatePropsUI() {
    if (!labBtnUndo || !labBtnShuffle) return;
    layoutCentered(labBtnUndo, "撤回 " + props.undo, H.btnUndo.cx, H.btnUndo.cy, H.btnUndo.fs, H.btnUndo.w, H.btnUndo.h);
    layoutCentered(labBtnShuffle, "洗牌 " + props.shuffle, H.btnShuffle.cx, H.btnShuffle.cy, H.btnShuffle.fs, H.btnShuffle.w, H.btnShuffle.h);
    if (props.undo > 0) {
        labBtnUndo.setColor(0.98, 0.72, 0.38, 1);
        labBtnUndo.setTextColor(1, 1, 1, 1);
    } else {
        labBtnUndo.setColor(0.87, 0.81, 0.75, 1);
        labBtnUndo.setTextColor(1, 1, 1, 0.9);
    }
    if (props.shuffle > 0) {
        labBtnShuffle.setColor(0.45, 0.75, 0.80, 1);
        labBtnShuffle.setTextColor(1, 1, 1, 1);
    } else {
        labBtnShuffle.setColor(0.87, 0.81, 0.75, 1);
        labBtnShuffle.setTextColor(1, 1, 1, 0.9);
    }
}

function updatePreviewAndDashes() {
    if (state == "playing" && cooldown <= 0 && shuffleQueue.length == 0) {
        var lvl = curLevel, r = RADII[lvl];
        var ux = clamp((pointerX - FX) / S, r + 1, UW - r - 1);
        var bob = Math.sin(gameT * 4.2) * 1.6;
        var D = r * S * TEX_K;
        var px = FX + ux * S;
        var py = FY + (SPAWN_TOP + r + bob) * S;
        previewSprite.setTexture(catTex[lvl]);
        previewSprite.setSize(D, D);
        previewSprite.setPosition(px - D / 2, py - D / 2);
        previewSprite.setHide(false);

        // 落点虚线
        var y0 = py + D * 0.40 + 6 * S;
        var y1 = FY + FH - 4 * S;
        var n = dashes.length;
        for (var i = 0; i < n; i++) {
            var yy = y0 + (y1 - y0) * (i / (n - 1));
            dashes[i].setPosition(px - 1.2 * S, yy);
        }
    } else {
        previewSprite.setHide(true);
        for (var k = 0; k < dashes.length; k++) dashes[k].setPosition(-100, -100);
    }
}

function dropCat() {
    if (state != "playing" || cooldown > 0) return;
    if (shuffleQueue.length > 0) return;
    takeSnapshot();
    var lvl = curLevel, r = RADII[lvl];
    var ux = clamp((pointerX - FX) / S, r + 1, UW - r - 1);
    spawnBall(lvl, ux, SPAWN_TOP + r, 0, 150, 0);
    curLevel = nextLevel;
    nextLevel = randDropLevel();
    cooldown = 0.52;
    updateNextPreview();
    updatePreviewAndDashes();
    audio.playSound("sound/drop.wav");
}

// ---------------------------------------------------------------------------
//  合成（在碰撞回调之后统一处理）
// ---------------------------------------------------------------------------
function processMerges() {
    if (mergingQueue.length == 0) return;
    var q = mergingQueue;
    mergingQueue = [];
    var changed = false;
    for (var i = 0; i < q.length; i++) {
        var a = q[i][0], b = q[i][1];
        if (a.dead || b.dead) continue;
        var av = [0, 0], bv = [0, 0];
        if (a.node) { var ha = a.node.getPhysicsBody(); if (ha) av = ha.getVelocity() || av; }
        if (b.node) { var hb = b.node.getPhysicsBody(); if (hb) bv = hb.getVelocity() || bv; }

        var nl = a.lvl + 1;
        var nr = RADII[nl], nrpx = nr * S;
        var ncx = clamp((a.cx + b.cx) * 0.5, FX + nrpx + 0.5 * S, FX + FW - nrpx - 0.5 * S);
        var ncy = Math.min((a.cy + b.cy) * 0.5, FY + FH - nrpx - 1 * S);
        var nvx = (av[0] + bv[0]) * 0.5;
        var nvy = Math.min(av[1], bv[1]) * 0.45 - 30 * S;

        removeBall(a);
        removeBall(b);
        changed = true;

        var nb = spawnBallPx(nl, ncx, ncy, nvx, nvy, 0.25);
        nb.pop = 1.24;

        var ux = (ncx - FX) / S, uy = (ncy - FY) / S;
        var pts = 10 * nl;
        score += pts;
        if (nl > maxLvlThisRun) maxLvlThisRun = nl;
        if (score > bestScore) bestScore = score;

        spawnMergeFx(ux, uy, nr, nl);
        addFloater(ux, uy - nr - 6, "+" + pts);
        if (nl >= 10) {
            addFloater(ux, uy - nr - 34, "猫神降临！");
            spawnMergeFx(ux - nr * 0.6, uy + nr * 0.3, nr * 0.8, 8);
            spawnMergeFx(ux + nr * 0.6, uy + nr * 0.3, nr * 0.8, 8);
        }
        audio.playSound("sound/merge.wav");
    }
    if (changed) {
        cleanupDead();
        updateHUD();
    }
}

// ---------------------------------------------------------------------------
//  道具：撤回 / 洗牌
// ---------------------------------------------------------------------------
function takeSnapshot() {
    var list = [];
    for (var i = 0; i < balls.length; i++) {
        var b = balls[i];
        if (b.dead) continue;
        var v = [0, 0];
        if (b.node) {
            var hd = b.node.getPhysicsBody();
            if (hd) v = hd.getVelocity() || v;
        }
        list.push({ lvl: b.lvl, cx: b.cx, cy: b.cy, vx: v[0], vy: v[1] });
    }
    undoStack.push({
        balls: list, score: score, maxLvl: maxLvlThisRun,
        curLevel: curLevel, nextLevel: nextLevel
    });
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
}

function restoreSnapshot(snap) {
    clearAllBalls();
    for (var i = 0; i < snap.balls.length; i++) {
        var it = snap.balls[i];
        spawnBallPx(it.lvl, it.cx, it.cy, it.vx, it.vy, 0.3);
    }
    score = snap.score;
    maxLvlThisRun = snap.maxLvl;
    curLevel = snap.curLevel;
    nextLevel = snap.nextLevel;
}

function useUndo() {
    if (state != "playing") return;
    audio.playSound("sound/undo.wav");   // 撤回专属暖心音效（按钮与 Z 快捷键统一）
    if (props.undo <= 0) {
        addFloater(UW / 2, 150, "撤回次数用完啦");
        return;
    }
    if (undoStack.length == 0) {
        addFloater(UW / 2, 150, "还没有可以撤回的操作");
        return;
    }
    var snap = undoStack.pop();
    props.undo--;
    shuffleQueue = [];
    shuffleTimer = 0;
    restoreSnapshot(snap);
    cooldown = 0.35;
    updateNextPreview();
    updateHUD();
    updatePropsUI();
    addFloater(UW / 2, 150, "已撤回一步");
}

function useShuffle() {
    if (state != "playing") return;
    if (shuffleQueue.length > 0) return;
    audio.playSound("sound/shuffle.wav");   // 洗牌专属暖心音效（按钮与 X 快捷键统一）
    if (props.shuffle <= 0) {
        addFloater(UW / 2, 150, "洗牌次数用完啦");
        return;
    }
    if (balls.length == 0) {
        addFloater(UW / 2, 150, "猫窝里还没有猫猫");
        return;
    }
    takeSnapshot();
    props.shuffle--;
    var lvls = [];
    for (var i = 0; i < balls.length; i++) {
        if (!balls[i].dead) lvls.push(balls[i].lvl);
    }
    clearAllBalls();
    lvls.sort(function (a, b) { return b - a; });
    shuffleQueue = lvls;
    shuffleTimer = 0.08;
    shuffleSoundN = 0;
    cooldown = 0.25;
    updatePropsUI();
    addFloater(UW / 2, 150, "洗牌中…");
}

function updateShuffle(dt) {
    if (shuffleQueue.length == 0) return;
    shuffleTimer -= dt;
    while (shuffleTimer <= 0 && shuffleQueue.length > 0) {
        var lvl = shuffleQueue.shift();
        var r = RADII[lvl];
        var span = Math.max(1, UW - 2 * r - 8);
        var ux = r + 4 + Math.random() * span;
        spawnBall(lvl, ux, SPAWN_TOP + r + 1, (Math.random() * 2 - 1) * 30, 60, 0);
        shuffleTimer += 0.085;
        if ((shuffleSoundN % 3) == 0) audio.playSound("sound/drop.wav");
        shuffleSoundN++;
    }
}

// ---------------------------------------------------------------------------
//  合成爆花 / 飘字 / 判负
// ---------------------------------------------------------------------------
function getBurst() {
    var pick = null;
    for (var i = 0; i < bursts.length; i++) {
        if (bursts[i].busyUntil <= gameT) { pick = bursts[i]; break; }
        if (!pick || bursts[i].busyUntil < pick.busyUntil) pick = bursts[i];
    }
    if (!pick) return null;
    pick.busyUntil = gameT + 0.42;
    return pick.ps;
}

function spawnMergeFx(ux, uy, r, lvl) {
    var ps = getBurst();
    if (!ps) return;
    var px = FX + ux * S;
    var py = FY + uy * S;
    var big = lvl >= 6 ? 1.45 : 1.0;
    ps.setPosition(px, py);
    ps.setMaxParticles(72);
    ps.setBurstCount(Math.round((16 + Math.min(18, r * 0.30)) * big));
    ps.setDuration(0);
    ps.setLife(0.28, 0.62);
    ps.setSpeed(80 * S, (200 + r * 2.6) * S * big);
    var s0 = Math.max(9, r * S * 0.42);
    ps.setStartSize(s0, s0 * 1.8);
    ps.setEndSizeScale(0.25);
    ps.setDamping(2.2);
    ps.setStartColor(1.0, 0.62, 0.18, 1);
    ps.setEndColor(1.0, 0.30, 0.08, 0);
    ps.setBlendAdditive(false);
    ps.play();
}

function addFloater(ux, uy, text) {
    var f = null;
    for (var i = 0; i < floaters.length; i++) {
        if (!floaters[i].active) { f = floaters[i]; break; }
    }
    if (!f) return;
    f.active = true;
    f.t = 0;
    f.cx = FX + ux * S;
    f.cy = FY + uy * S;
    layoutCentered(f.node, text, f.cx, f.cy, floaterFs);
    f.node.setTextColor(0.96, 0.40, 0.10, 1);
    f.node.setHide(false);
    var p = f.node.getPosition();
    f.left = p.x;
    f.top = p.y;
}

function updateFloaters(dt) {
    for (var i = 0; i < floaters.length; i++) {
        var f = floaters[i];
        if (!f.active) continue;
        f.t += dt;
        var k = f.t / f.dur;
        if (k >= 1) {
            f.active = false;
            f.node.setHide(true);
            continue;
        }
        f.node.setPosition(f.left, f.top - 46 * S * k);
        var a = k < 0.6 ? 1 : (1 - (k - 0.6) / 0.4);
        f.node.setTextColor(0.96, 0.40, 0.10, a);
    }
}

function checkOver(dt) {
    var danger = false;
    var dangerPy = FY + DANGER_Y * S;
    for (var i = 0; i < balls.length; i++) {
        var b = balls[i];
        if (b.dead) continue;
        if (b.age > 1.25 && (b.cy - b.rpx) < dangerPy) {
            b.overT += dt;
            if (b.overT > OVER_DELAY) {
                gameOver();
                return;
            }
            if (b.overT > 0.08) danger = true;
        } else {
            b.overT = 0;
        }
    }
    if (danger) {
        var a2 = 0.62 + 0.30 * Math.sin(gameT * 14);
        dangerLine.setColor(1.0, 0.30, 0.22, a2);
    } else {
        dangerLine.setColor(1.0, 0.42, 0.34, 0.55);
    }
}

// ---------------------------------------------------------------------------
//  流程控制
// ---------------------------------------------------------------------------
function resetGame() {
    clearAllBalls();
    undoStack = [];
    shuffleQueue = [];
    shuffleTimer = 0;
    props.undo = UNDO_MAX;
    props.shuffle = SHUFFLE_MAX;
    for (var f = 0; f < floaters.length; f++) {
        floaters[f].active = false;
        floaters[f].node.setHide(true);
    }
    for (var b = 0; b < bursts.length; b++) {
        try { bursts[b].ps.stop(); } catch (e) {}
        bursts[b].busyUntil = 0;
    }
    score = 0;
    maxLvlThisRun = 0;
    cooldown = 0.25;
    curLevel = 0;
    nextLevel = randDropLevel();
    pointerX = w / 2;
    dangerLine.setColor(1.0, 0.42, 0.34, 0.55);
    overMask.setHide(true);
    overCard.setHide(true);
    overTitle.setHide(true);
    for (var o = 0; o < overLines.length; o++) overLines[o].setHide(true);
    overRestart.setHide(true);
    overMenu.setHide(true);
    updateNextPreview();
    updateHUD();
    updatePropsUI();
}

function startGame() {
    resetGame();
    state = "playing";
    gameScene.setPhysicsEnabled(true);
    game.replaceScene(gameScene);
    updatePreviewAndDashes();
}

function backToMenu() {
    state = "menu";
    resetGame();
    previewSprite.setHide(true);
    for (var k = 0; k < dashes.length; k++) dashes[k].setPosition(-100, -100);
    layoutCentered(labBestMenu, "历史最高分  " + bestScore, menuBestCx, menuBestCy, menuBestFs);
    game.replaceScene(menuScene);
}

function gameOver() {
    if (state == "over") return;
    state = "over";
    gameScene.setPhysicsEnabled(false);
    previewSprite.setHide(true);
    for (var k = 0; k < dashes.length; k++) dashes[k].setPosition(-100, -100);
    audio.playSound("sound/gameover.wav");   // 结算专属暖心收束音效
    if (score > bestScore) bestScore = score;
    try { storage.setInt("bestScore", bestScore); } catch (e) {}
    updateHUD();

    var texts = [
        "本局得分  " + score,
        "历史最高  " + bestScore,
        "最大猫咪  " + CAT_NAMES[maxLvlThisRun]
    ];
    for (var i = 0; i < overLines.length; i++) {
        layoutCentered(overLines[i], texts[i], w / 2, oLineCy(i), oLineFs(i));
        overLines[i].setHide(false);
    }
    overMask.setHide(false);
    overCard.setHide(false);
    overTitle.setHide(false);
    overRestart.setHide(false);
    overMenu.setHide(false);
}

function oLineFs(i) {
    var base = i == 0 ? clamp(h * 0.046, 22, 38) : (i == 1 ? clamp(h * 0.036, 18, 30) : clamp(h * 0.034, 17, 28));
    if (!land) base = Math.min(base, w / 8.6);   // 竖屏窄屏：长文案不超出屏幕
    return Math.round(base);
}
function oLineCy(i) {
    var ys = [h * 0.375, h * 0.450, h * 0.515];
    return ys[i];
}

// ---------------------------------------------------------------------------
//  输入
// ---------------------------------------------------------------------------
gameScene.onMove(function (x, y) {
    pointerX = x;
});

gameScene.onPress(function (x, y, btn) {
    if (btn != 0) return;
    if (state != "playing") return;
    // 触屏竖屏适配：点顶部 HUD、底部图鉴/道具按钮时不投放猫猫
    var pad = FRAME_PAD * S;
    if (x < FX - pad || x > FX + FW + pad || y < FY - pad || y > FY + FH + pad) return;
    pointerX = x;
    dropCat();
});

game.setKeyCallBack(function (vk, down) {
    if (!down) return;
    if (vk == 82) {            // R：重开（与按钮统一音效）
        if (state == "playing" || state == "over") { audio.playSound("sound/ui.wav"); startGame(); }
    } else if (vk == 90) {     // Z：撤回
        useUndo();
    } else if (vk == 88) {     // X：洗牌
        useShuffle();
    }
});

// ---------------------------------------------------------------------------
//  主循环
// ---------------------------------------------------------------------------
gameScene.upDate(function (dt) {
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0) dt = 0.016;
    gameT += dt;
    try {
        updateFloaters(dt);
        if (state == "playing") {
            if (cooldown > 0) cooldown -= dt;
            updateShuffle(dt);

            // 物理由引擎步进，这里只读取刚体写回后的节点位置并同步贴图
            for (var i = 0; i < balls.length; i++) {
                var b = balls[i];
                if (b.dead || !b.node) continue;
                b.age += dt;
                var p = b.node.getPosition();
                b.cx = p.x + b.rpx;
                b.cy = p.y + b.rpx;

                // 场地边界兜底：正常情况由引擎物理围栏挡住；当被挤压穿透超过容差时拉回场地内
                var minX = FX + b.rpx, maxX = FX + FW - b.rpx, maxY = FY + FH - b.rpx;
                var tol = 5 * S;
                var ncx = b.cx, ncy = b.cy, fixed = false;
                if (b.cx < minX - tol) { ncx = minX; fixed = true; }
                else if (b.cx > maxX + tol) { ncx = maxX; fixed = true; }
                if (b.cy > maxY + tol) { ncy = maxY; fixed = true; }
                if (fixed) {
                    b.node.setPosition(ncx - b.rpx, ncy - b.rpx);
                    var hfix = b.node.getPhysicsBody();
                    if (hfix) {
                        var vf = hfix.getVelocity() || [0, 0];
                        var fx = vf[0], fy = vf[1];
                        if (b.cx < minX - tol) fx = Math.max(0, fx) * 0.2;
                        else if (b.cx > maxX + tol) fx = Math.min(0, fx) * 0.2;
                        else fx = fx * 0.4;
                        if (b.cy > maxY + tol) fy = Math.min(0, fy) * 0.2;
                        else fy = fy * 0.4;
                        hfix.setVelocity(fx, fy);
                        hfix.syncFromNode();
                    }
                    b.cx = ncx; b.cy = ncy;
                }

                if (b.pop > 1) {
                    b.pop += (1 - b.pop) * Math.min(1, dt * 15);
                    if (b.pop < 1.004) b.pop = 1;
                }
                syncBallVisual(b);
                // 安全限速，避免求解器偶发冲量把猫猫弹飞
                var hd = b.node.getPhysicsBody();
                if (hd) {
                    var vv = hd.getVelocity();
                    if (vv) {
                        var sp2 = vv[0] * vv[0] + vv[1] * vv[1];
                        if (sp2 > 6760000) {
                            var kk = 2600 / Math.sqrt(sp2);
                            hd.setVelocity(vv[0] * kk, vv[1] * kk);
                        }
                    }
                }
            }

            processMerges();
            updatePreviewAndDashes();
            checkOver(dt);
        }
    } catch (e) {
        // 单帧异常不应中断整个主循环
    }
});

// ---------------------------------------------------------------------------
// 网页端窗口拖拽 / 屏幕旋转适配
// 引擎画布本身会随窗口变化（模板里的 resizeCanvas → _setWindowSize），
// 但场景节点的坐标是按启动时的 w/h 排好的，窗口尺寸/横竖变化后不会重排。
// 所以监听 resize / orientationchange：尺寸变化较大或横竖翻转时重新加载页面，
// 让游戏按新的视口尺寸重新排布（竖屏窗口走竖屏布局）。
// ---------------------------------------------------------------------------
(function watchViewport() {
    if (system != "WEB") return;
    if (typeof document === "undefined" || !document || !document.defaultView) return;
    var win = document.defaultView;
    // 安卓 APK 容器（CustomAPKContainer）里朝向是锁定的，不做重载
    try {
        if (typeof navigator !== "undefined" && navigator && navigator.userAgent &&
            navigator.userAgent.indexOf("CustomAPKContainer") >= 0) return;
    } catch (e) { return; }

    function curW() {
        if (document.documentElement && document.documentElement.clientWidth) return document.documentElement.clientWidth;
        return win.innerWidth || 0;
    }
    function curH() {
        if (document.documentElement && document.documentElement.clientHeight) return document.documentElement.clientHeight;
        return win.innerHeight || 0;
    }
    // 防止手机浏览器地址栏显隐造成的反复重载：记录上次重载时的视口尺寸，同一尺寸不再重载
    function loadVp() {
        try { return (win.sessionStorage && win.sessionStorage.getItem("catmerge_vp")) || ""; } catch (e) { return ""; }
    }
    function saveVp(s) {
        try { if (win.sessionStorage) win.sessionStorage.setItem("catmerge_vp", s); } catch (e) {}
    }
    // 注意：启动时不清记录，否则手机地址栏显隐导致“重载→地址栏复原→再重载”的死循环

    var timer = 0;
    function check() {
        var nw = curW(), nh = curH();
        if (nw <= 0 || nh <= 0) return;
        var flip = ((nw > nh) != land);
        var dw = Math.abs(nw - w);
        var dh = Math.abs(nh - h);
        // 横向 6% / 纵向 6% 以上（且至少 24px）才算“尺寸变了”，忽略滚动条之类的小抖动
        var big = (dw > Math.max(24, w * 0.06)) || (dh > Math.max(24, h * 0.06));
        if (!flip && !big) return;
        var key = nw + "x" + nh;
        if (loadVp() == key) return; // 该尺寸已经重载过一次，避免死循环
        saveVp(key);
        win.location.reload();
    }
    function onViewportChange() {
        if (timer) { try { win.clearTimeout(timer); } catch (e) {} }
        try { timer = win.setTimeout(check, 320); } catch (e) { check(); }
    }
    try {
        win.addEventListener("resize", onViewportChange);
        win.addEventListener("orientationchange", onViewportChange);
    } catch (e) {}
})();

game.run();
