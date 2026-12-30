// ---------------------------------------------------------------------------
// 雷霆战机 2（飞机大战增强版）—— 开维游戏引擎 KaiweiEngine
// 特性：两种敌机 + 敌机弹幕 / P 火力升级（1→3 路）/ B 炸弹清屏 /
//       每波 Boss（血条、三连弹幕）/ 3 条命 / 最高分 / 暂停 / 触屏拖动
// 操作：方向键 / WASD 移动（自动开火）；空格暂停或开始；R 重开；
//       X 或 J 释放炸弹；触屏拖动战机，右下角炸弹按钮，右上角暂停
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
window.setTitle("雷霆战机2");
window.setIcon(res.getTexture("img/logo.png"));

var scene = new Scene();
scene.setColor(0.04, 0.06, 0.14, 1);
game.pushScene(scene);

// 音频（网页端类名 AudioEngine，原生端 Audio）
var AudioClass = (typeof AudioEngine != "undefined" && AudioEngine) ? AudioEngine : Audio;
var audio = new AudioClass();
audio.setMusicVolume(0.25);
audio.setSoundVolume(0.8);
function sfx(name) { audio.playSound("sound/" + name + ".ogg"); }

// ---------------------------------------------------------------------------
// 背景：夜空渐变 + 星星
// ---------------------------------------------------------------------------
var unit = Math.min(w, h);
var skyRows = 26;
for (var i = 0; i < skyRows; i++) {
    var k = i / (skyRows - 1);
    var band = new Node();
    band.setSize(w, Math.ceil(h / skyRows) + 2);
    band.setPosition(0, Math.round(i * h / skyRows));
    band.setColor(0.03 + 0.05 * k, 0.05 + 0.07 * k, 0.13 + 0.13 * k, 1);
    scene.addNode(band);
}

var STARN = 44;
var stars = [];
for (var si = 0; si < STARN; si++) {
    var st = new Sprite();
    st.setTexture(res.getTexture("img/star.png"));
    var ss = Math.max(3, Math.round(unit * (0.006 + Math.random() * 0.010)));
    st.setSize(ss, ss);
    st.setPosition(Math.random() * w, Math.random() * h);
    st.setColor(1, 1, 1, 0.3 + Math.random() * 0.6);
    scene.addNode(st);
    stars.push({ n: st, sz: ss, sp: unit * (0.012 + Math.random() * 0.03), a: 0.3 + Math.random() * 0.6 });
}

// 炸弹白闪
var flash = new Node();
flash.setSize(w, h);
flash.setPosition(0, 0);
flash.setColor(1, 0.95, 0.8, 0);
scene.addNode(flash);
var flashT = 0;

// ---------------------------------------------------------------------------
// 尺寸
// ---------------------------------------------------------------------------
var ph = unit * 0.150, pw = ph * 240 / 260;
var eh = unit * 0.128, ew = eh;
var bh = unit * 0.060, bw = bh * 28 / 72;
var ebS = unit * 0.034;
var pwSz = unit * 0.075;
var boomH = unit * 0.24;
var bossH = unit * 0.235, bossW = bossH * 340 / 260;

var minX = pw * 0.5 + w * 0.02;
var maxX = w - pw * 0.5 - w * 0.02;
var minY = h * 0.12 + ph * 0.5;
var maxY = h - ph * 0.5 - unit * 0.10;

// ---------------------------------------------------------------------------
// 文字
// ---------------------------------------------------------------------------
function textWidth(str, size) {
    var total = 0;
    for (var i = 0; i < str.length; i++)
        total += (str.charCodeAt(i) > 255) ? size : size * 0.55;
    return total;
}
function mkLab(size) {
    var l = new Label();
    l.setFont("font/simhei.ttf", size);
    l.setSize(w, Math.round(size * 2));
    l.setColor(0, 0, 0, 0); // Label 节点底板透明，只显示文字
    l.setTextColor(1, 1, 1, 1);
    scene.addNode(l);
    return l;
}

var titleSize = Math.max(20, Math.round(unit * 0.080));
var scoreSize = Math.max(13, Math.round(unit * 0.038));
var tipSize = Math.max(11, Math.round(unit * 0.029));
var overSize = Math.max(16, Math.round(unit * 0.052));

var titleLab = mkLab(titleSize);
titleLab.setText("雷霆战机 2");
titleLab.setTextColor(0.55, 0.92, 1, 1);
titleLab.setPosition(Math.round((w - textWidth("雷霆战机 2", titleSize)) / 2), Math.round(h * 0.26));

var subLab = mkLab(scoreSize);
subLab.setTextColor(0.88, 0.94, 1, 0.92);

var scoreLab = mkLab(scoreSize);
var bestLab = mkLab(scoreSize);
bestLab.setTextColor(0.62, 0.72, 0.88, 1);
var statLab = mkLab(Math.max(11, Math.round(unit * 0.030)));
statLab.setTextColor(1, 0.88, 0.55, 1);

var tipLab = mkLab(tipSize);
function setTip(str, alpha) {
    var tw = textWidth(str, tipSize);
    tipLab.setText(str);
    tipLab.setSize(Math.ceil(tw) + 30, Math.round(tipSize * 2));
    tipLab.setPosition(Math.round(w * 0.40 - tw / 2), Math.round(h - tipSize * 2.3));
    tipLab.setTextColor(1, 1, 1, alpha === undefined ? 0.68 : alpha);
}

// 暂停按钮（可点）
var pauseLab = mkLab(Math.max(12, Math.round(unit * 0.032)));
pauseLab.setText("暂停");
pauseLab.setSize(Math.round(unit * 0.14), Math.round(unit * 0.06));
pauseLab.setPosition(Math.round(w * 0.5 - unit * 0.07), Math.round(h * 0.012));
pauseLab.setTextColor(0.85, 0.92, 1, 0.9);
pauseLab.click(function () { if (state == PLAY || state == PAUSE) togglePause(); });

// 警告
var warnLab = mkLab(Math.max(18, Math.round(unit * 0.055)));
warnLab.setText("警 告 ：Boss 来 袭");
warnLab.setSize(w, Math.round(unit * 0.1));
warnLab.setPosition(0, Math.round(h * 0.30));
warnLab.setTextColor(1, 0.45, 0.35, 1);
warnLab.setHide(true);

// Boss 血条
var barW = Math.round(w * 0.62), barH = Math.max(8, Math.round(unit * 0.018));
var barX = Math.round((w - barW) / 2), barY = Math.round(h * 0.085);
var barBg = new Node();
barBg.setSize(barW + 4, barH + 4);
barBg.setPosition(barX - 2, barY - 2);
barBg.setColor(0.12, 0.05, 0.06, 0.9);
barBg.setHide(true);
scene.addNode(barBg);
var barFill = new Node();
barFill.setSize(barW, barH);
barFill.setPosition(barX, barY);
barFill.setColor(0.95, 0.25, 0.30, 1);
barFill.setHide(true);
scene.addNode(barFill);
var bossNameLab = mkLab(Math.max(11, Math.round(unit * 0.028)));
bossNameLab.setText("BOSS");
bossNameLab.setSize(barW, Math.round(unit * 0.05));
bossNameLab.setPosition(barX, barY - Math.round(unit * 0.045));
bossNameLab.setTextColor(1, 0.7, 0.6, 1);
bossNameLab.setHide(true);

// 生命图标
var livesMax = 3;
var lifeIcons = [];
for (var li = 0; li < livesMax; li++) {
    var icon = new Sprite();
    icon.setTexture(res.getTexture("img/player.png"));
    icon.setSize(pw * 0.40, ph * 0.40);
    icon.setPosition(w - (li + 1) * (pw * 0.40 + w * 0.018) - w * 0.02, h * 0.018);
    scene.addNode(icon);
    lifeIcons.push(icon);
}

// 炸弹按钮
var bombBtn = new Sprite();
bombBtn.setTexture(res.getTexture("img/powerB.png"));
bombBtn.setSize(unit * 0.115, unit * 0.115);
bombBtn.setPosition(w - unit * 0.135, h - unit * 0.135);
scene.addNode(bombBtn);
bombBtn.click(function () { useBomb(); });
var bombLab = mkLab(Math.max(10, Math.round(unit * 0.026)));
bombLab.setText("炸弹 x2");
bombLab.setSize(Math.round(unit * 0.20), Math.round(unit * 0.04));
bombLab.setPosition(w - unit * 0.178, h - unit * 0.155);
bombLab.setTextColor(1, 0.85, 0.8, 0.95);

// ---------------------------------------------------------------------------
// 节点池
// ---------------------------------------------------------------------------
var player = new Sprite();
player.setTexture(res.getTexture("img/player.png"));
player.setSize(pw, ph);
scene.addNode(player);

var PBULLETN = 40, EBULLETN = 40, ENEMYN = 16, POWERN = 6, BOOMN = 14;
var pBullets = [], eBullets = [], enemies = [], powers = [], booms = [];

for (var a = 0; a < PBULLETN; a++) {
    var s1 = new Sprite();
    s1.setTexture(res.getTexture("img/bullet.png"));
    s1.setSize(bw, bh);
    s1.setHide(true);
    scene.addNode(s1);
    pBullets.push({ n: s1, on: false, x: 0, y: 0, vx: 0, vy: 0 });
}
for (var b = 0; b < EBULLETN; b++) {
    var s2 = new Sprite();
    s2.setTexture(res.getTexture("img/ebullet.png"));
    s2.setSize(ebS, ebS);
    s2.setHide(true);
    scene.addNode(s2);
    eBullets.push({ n: s2, on: false, x: 0, y: 0, vx: 0, vy: 0 });
}
for (var c = 0; c < ENEMYN; c++) {
    var s3 = new Sprite();
    s3.setTexture(res.getTexture("img/enemy.png"));
    s3.setSize(ew, eh);
    s3.setHide(true);
    scene.addNode(s3);
    enemies.push({ n: s3, on: false, x: 0, y: 0, vx: 0, vy: 0, hp: 1, kind: 0, fireT: 0, ph2: Math.random() * 6.28 });
}
for (var d = 0; d < POWERN; d++) {
    var s4 = new Sprite();
    s4.setTexture(res.getTexture("img/powerP.png"));
    s4.setSize(pwSz, pwSz);
    s4.setHide(true);
    scene.addNode(s4);
    powers.push({ n: s4, on: false, x: 0, y: 0, vy: 0, kind: "P" });
}
for (var e2 = 0; e2 < BOOMN; e2++) {
    var s5 = new Sprite();
    s5.setTexture(res.getTexture("img/boom.png"));
    s5.setSize(boomH, boomH);
    s5.setHide(true);
    scene.addNode(s5);
    booms.push({ n: s5, on: false, x: 0, y: 0, t: 0 });
}

// Boss
var boss = new Sprite();
boss.setTexture(res.getTexture("img/boss.png"));
boss.setSize(bossW, bossH);
boss.setHide(true);
scene.addNode(boss);
var bossState = { on: false, x: 0, y: 0, hp: 0, maxHp: 1, t: 0, fireT: 1.2, pat: 0 };

// 结算面板
var opW = Math.round(w * 0.80), opH = Math.round(h * 0.30);
var overPanel = new Node();
overPanel.setSize(opW, opH);
overPanel.setPosition(Math.round((w - opW) / 2), Math.round(h * 0.30));
overPanel.setColor(0.05, 0.06, 0.10, 0.92);
overPanel.setHide(true);
scene.addNode(overPanel);
var overTitle = mkLab(overSize);
var overInfo = mkLab(scoreSize);
var overTip = mkLab(tipSize);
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
var lastS = -1, lastB = -1, lastStat = "";

function freeOf(arr) {
    for (var i = 0; i < arr.length; i++) if (!arr[i].on) return arr[i];
    return null;
}
function addBoom(x, y, scale) {
    var bm = freeOf(booms);
    if (!bm) return;
    bm.on = true; bm.x = x; bm.y = y; bm.t = 0;
    bm.sz0 = boomH * (scale || 1);
    bm.n.setSize(bm.sz0, bm.sz0);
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

function refreshHud() {
    if (score != lastS) {
        lastS = score;
        var s1 = "分数 " + score;
        scoreLab.setText(s1);
        scoreLab.setSize(textWidth(s1, scoreSize) + 20, scoreSize * 2);
        scoreLab.setPosition(w * 0.04, h * 0.015);
    }
    if (best != lastB) {
        lastB = best;
        var s2 = "最高 " + best;
        bestLab.setText(s2);
        bestLab.setSize(textWidth(s2, scoreSize) + 20, scoreSize * 2);
        bestLab.setPosition(w * 0.04, h * 0.015 + scoreSize * 1.3);
    }
    var st = "火力 Lv" + weapon + "    第 " + wave + " 波";
    if (st != lastStat) {
        lastStat = st;
        statLab.setText(st);
        statLab.setSize(textWidth(st, Math.round(unit * 0.030)) + 20, Math.round(unit * 0.06));
        statLab.setPosition(w * 0.04, h * 0.015 + scoreSize * 2.55);
    }
    bombLab.setText("炸弹 x" + bombs + " (X)");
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
    flashT = 0; flash.setColor(1, 0.95, 0.8, 0);
}

function startGame() {
    resetPools();
    px = w * 0.5; py = h * 0.78;
    score = 0; lives2 = livesMax; weapon = 1; bombs = 2;
    kills = 0; wave = 1; killsToBoss = 12;
    fireTimer = 0; spawnTimer = 0.9; spawnGap = 1.15;
    invuln = 1.0; warnT = 0;
    titleLab.setHide(true); subLab.setHide(true);
    overPanel.setHide(true); overTitle.setHide(true); overInfo.setHide(true); overTip.setHide(true);
    player.setHide(false);
    state = PLAY;
    setTip("方向键 / WASD 移动 · 自动开火 · X 炸弹 · 空格暂停", 0.68);
    refreshHud();
}

function gameOver() {
    state = OVER;
    if (score > best) best = score;
    overPanel.setHide(false);
    overTitle.setHide(false); overInfo.setHide(false); overTip.setHide(false);
    var t1 = "战 机 被 击 落";
    overTitle.setText(t1);
    overTitle.setSize(textWidth(t1, overSize) + 30, overSize * 2);
    overTitle.setPosition((w - textWidth(t1, overSize)) / 2, h * 0.335);
    overTitle.setTextColor(1, 0.62, 0.52, 1);
    var t2 = "得分 " + score + "    最高 " + best + "    抵达第 " + wave + " 波";
    overInfo.setText(t2);
    overInfo.setSize(textWidth(t2, scoreSize) + 30, scoreSize * 2);
    overInfo.setPosition((w - textWidth(t2, scoreSize)) / 2, h * 0.43);
    var t3 = "按 R / 空格 或点击画面，再来一局";
    overTip.setText(t3);
    overTip.setSize(textWidth(t3, tipSize) + 30, tipSize * 2);
    overTip.setPosition((w - textWidth(t3, tipSize)) / 2, h * 0.51);
    setTip("游戏结束 · 得分 " + score, 0.85);
    refreshHud();
    sfx("over");
    player.setHide(true);
}

function togglePause() {
    if (state == PLAY) { state = PAUSE; setTip("已暂停 · 空格继续", 0.85); }
    else if (state == PAUSE) { state = PLAY; setTip("方向键 / WASD 移动 · 自动开火 · X 炸弹 · 空格暂停", 0.68); }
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
    bossNameLab.setText("BOSS  第 " + wave + " 波");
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
        var sz = bm.sz0 * (0.55 + 0.85 * kk);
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
    if (px < minX) px = minX;
    if (px > maxX) px = maxX;
    if (py < minY) py = minY;
    if (py > maxY) py = maxY;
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
            warnLab.setColor(1, 0.45, 0.35, 0.55 + 0.45 * Math.abs(Math.sin(nowT * 8)));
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
        var targetY = h * 0.17 + Math.sin(bossState.t * 1.3) * unit * 0.015;
        if (bossState.y < targetY) bossState.y += h * 0.10 * dt;
        else bossState.x = w * 0.5 + Math.sin(bossState.t * 0.9) * w * 0.26;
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
    // action 1=按下 2=长按重复；部分 Web 后端重复事件也报 1，用 keys 状态去重
    var fresh = !keys[key];
    keys[key] = true;
    if (action == 2 || !fresh) return;
    // 边沿事件（带 220ms 去抖，避免重复事件把“开始”立刻变成“暂停”）
    var nowMs = Date.now();
    if (edgeAt[key] && nowMs - edgeAt[key] < 220) return;
    edgeAt[key] = nowMs;

    if (key == 32 || key == 13) {
        if (state == READY || state == OVER) startGame();
        else togglePause();
    } else if (key == 82) {
        startGame();
    } else if (key == 88 || key == 74) {
        useBomb();
    }
});

scene.onPress(function (x, y) {
    if (state == READY || state == OVER) { startGame(); return; }
    // 暂停按钮热区（避免被敌机精灵遮挡时点不到）
    if (x >= w * 0.5 - unit * 0.08 && x <= w * 0.5 + unit * 0.08 &&
        y >= h * 0.008 && y <= h * 0.075) {
        togglePause();
        return;
    }
    // 炸弹按钮热区
    var bcx = w - unit * 0.0775, bcy = h - unit * 0.0775, br = unit * 0.085;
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
    px = x - dragOX; py = y - dragOY;
    if (px < minX) px = minX;
    if (px > maxX) px = maxX;
    if (py < minY) py = minY;
    if (py > maxY) py = maxY;
});
scene.onRelease(function () { dragging = false; });

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------
scene.upDate(function (time) {
    if (time > 0.1) time = 0.016;
    nowT += time;
    update(time);
});

// 初始画面
titleLab.setHide(false);
var s0 = "点击画面或按空格开始";
subLab.setText(s0);
subLab.setSize(textWidth(s0, scoreSize) + 30, scoreSize * 2);
subLab.setPosition((w - textWidth(s0, scoreSize)) / 2, h * 0.26 + titleSize * 1.7);
subLab.setTextColor(0.88, 0.94, 1, 0.92);
setTip("击落 12 架敌机挑战 Boss · P 升级火力 · B 获得炸弹", 0.66);
refreshHud();
player.setPosition(Math.round(px - pw / 2), Math.round(py - ph / 2));

game.run();
