// ---------------------------------------------------------------------------
// 唐王遊地府（纯视频互动短剧 · 无操作自动放映）
// 开维游戏引擎 KaiweiEngine · 参考上海美术电影制片厂《大闹天宫》美术风格
// 角色采用 Spine 骨骼动画：唐王 / 魏征 / 崔判官 / 阎罗王 / 秦琼 / 尉迟恭 / 冤魂 / 泾河龙王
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
window.setTitle("唐王遊地府");
try { window.setIcon(res.getTexture("img/logo.png")); } catch (e) { }

var scene = new Scene();
scene.setColor(0.02, 0.01, 0.04, 1);
game.pushScene(scene);

var AudioClass = (typeof AudioEngine != "undefined" && AudioEngine) ? AudioEngine : Audio;
var audio = new AudioClass();
try { audio.setMusicVolume(0.30); audio.setSoundVolume(0.95); } catch (e) { }
function sfx(n) { try { audio.playSound("sound/" + n + ".ogg"); } catch (e) { } }

// ---------------------------------------------------------------------------
// 舞台：竖屏 9:16，设计分辨率 1080x1920
// ---------------------------------------------------------------------------
var VW = Math.min(w, h * 9 / 16);
var VH = h;
var OX = (w - VW) / 2;
var K = VW / 1080;
function SX(x) { return OX + x * K; }
function SY(y) { return y * K; }

var FONT = "font/simkai.ttf";
var C = {
    gold: [1, 0.86, 0.46, 1], pale: [0.84, 0.86, 0.92, 1],
    white: [1, 1, 1, 1], dim: [0.72, 0.72, 0.80, 1]
};
function textWidth(str, size) {
    var t = 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
        var ch = str.charAt(i);
        if (ch == "\n") continue;
        t += (str.charCodeAt(i) > 255) ? size : size * 0.56;
    }
    return t;
}

// ---------------------------------------------------------------------------
// 场景分组与节点工具
// 注意：本引擎 SpineNode.setHide 不干涉渲染，隐藏统一采用移出屏幕(OFF_SCREEN)实现
// ===========================================================================
var G = { title: [], s1: [], s2: [], s3: [], s4: [], s5: [], s6: [], end: [] };
var GROUP_KEYS = ["title", "s1", "s2", "s3", "s4", "s5", "s6", "end"];
var OFF_SCREEN = -60000;
function isSpineNode(n) { return n && typeof n.play === "function" && typeof n.setPosition === "function" && typeof n.setTexture !== "function"; }
function hideAllGroups() {
    for (var i = 0; i < GROUP_KEYS.length; i++) {
        var arr = G[GROUP_KEYS[i]];
        for (var j = 0; j < arr.length; j++) {
            var nd = arr[j];
            if (isSpineNode(nd)) spShow(nd, false);
            else { try { nd.setHide(true); } catch (e) { } }
        }
    }
    hideAllSpines();
}
function showGroup(key) {
    var arr = G[key]; if (!arr) return;
    for (var j = 0; j < arr.length; j++) {
        var nd = arr[j];
        if (isSpineNode(nd)) spShow(nd, true);
        else { try { nd.setHide(false); } catch (e) { } }
    }
}
function addRect(g, x, y, ww, hh, col, alpha) {
    var n = new Node();
    n.setSize(Math.max(1, ww), Math.max(1, hh));
    n.setPosition(x, y);
    var a = (alpha === undefined) ? (col.length > 3 ? col[3] : 1) : alpha;
    n.setColor(col[0], col[1], col[2], a);
    scene.addNode(n); g.push(n);
    return n;
}
function addImg(g, tex, x, y, ww, hh) {
    var s = new Sprite();
    s.setTexture(res.getTexture(tex));
    s.setSize(ww, hh);
    s.setPosition(x, y);
    scene.addNode(s); g.push(s);
    return s;
}
function addLab(g, size, color, x, y, text, align) {
    var l = new Label();
    l.setFont(FONT, Math.round(size));
    l.setColor(0, 0, 0, 0);
    l.setTextColor(color[0], color[1], color[2], color[3]);
    if (text !== undefined) setLab(l, size, color, x, y, text, align);
    scene.addNode(l); g.push(l);
    return l;
}
function setLab(l, size, color, x, y, text, align) {
    if (color) l.setTextColor(color[0], color[1], color[2], color[3]);
    l.setText(text);
    var tw = textWidth(text, size);
    var bw = Math.max(tw + 12, size * 1.6);
    l.setSize(bw, Math.round(size * 1.35));
    var px = (align === "center") ? (x - bw / 2) : (align === "right" ? (x - bw) : x);
    l.setPosition(px, y);
    return { x: px, y: y, w: bw, h: size * 1.35 };
}
function addBG(g, tex) { return addImg(g, tex, OX, 0, VW, VH); }

// 通用：加载 Spine 节点（失败不中断短剧）
function safeLog(msg) { try { if (typeof log === "function") log(msg); } catch (e0) { } }
var SP_NODES = [];
var SP_META = [];
function spIdx(sp) {
    if (!sp) return -1;
    for (var i = 0; i < SP_NODES.length; i++) if (SP_NODES[i] === sp) return i;
    return -1;
}
function spSet(sp, x, y) {
    var i = spIdx(sp); if (i < 0) return;
    var m = SP_META[i]; m.x = x; m.y = y;
    if (!m.hide) { try { sp.setPosition(x, y); } catch (e) { } }
}
function spShow(sp, show) {
    var i = spIdx(sp); if (i < 0) return;
    var m = SP_META[i]; m.hide = !show;
    try { sp.setPosition(m.hide ? OFF_SCREEN : m.x, m.hide ? OFF_SCREEN : m.y); } catch (e) { }
}
function addSpine(g, skel, atlas, scale, px, py) {
    var sp = null;
    try {
        sp = new SpineNode(skel, atlas, scale);
        scene.addNode(sp);
        if (g) g.push(sp);
    } catch (e) {
        safeLog("SpineNode 加载失败: " + skel + " :: " + e);
        return null;
    }
    SP_NODES.push(sp);
    SP_META.push({ hide: true, x: px, y: py });
    try { sp.setPosition(OFF_SCREEN, OFF_SCREEN); } catch (e) { }
    return sp;
}
function hideAllSpines() {
    for (var i = 0; i < SP_NODES.length; i++) spShow(SP_NODES[i], false);
}
function sPlay(sp, name, loop) {
    if (!sp) return;
    try { sp.play(name, loop !== false, 0); } catch (e) { }
}
function sHide(sp, hide) {
    if (!sp) return;
    if (isSpineNode(sp)) spShow(sp, !hide);
    else { try { sp.setHide(hide); } catch (e) { } }
}
function sPos(sp, px, py) { spSet(sp, px, py); }

// 人物路径
function charFiles(name) { return { skel: "spine/" + name + "/" + name + ".json", atlas: "spine/" + name + "/" + name + ".atlas.txt" }; }
function addChar(g, name, designScale, dx, groundY) {
    var f = charFiles(name);
    return addSpine(g, f.skel, f.atlas, K * designScale, SX(dx), SY(groundY));
}
// 安全创建（任何异常都只记录日志并返回 null，绝不让初始化中断）
function safeChar(name, designScale) {
    try { return addChar(null, name, designScale, 0, 0); }
    catch (e) { safeLog("角色创建失败 " + name + ": " + e); return null; }
}
function safeSpine(skel, atlas, scale) {
    try { return addSpine(null, skel, atlas, scale, 0, 0); }
    catch (e) { safeLog("Spine 创建失败 " + skel + ": " + e); return null; }
}
function useActor(sp, px, py, anim, loop) {
    spShow(sp, true);
    spSet(sp, px, py);
    if (anim) sPlay(sp, anim, loop !== false);
}

// 环境粒子（花瓣）
function makePetals(g, n, colorKind) {
    var arr = [];
    for (var i = 0; i < n; i++) {
        var s = addImg(g, "img/petal.png", -100, -100, VW * 0.032, VW * 0.032);
        if (colorKind === 1) s.setColor(1, 0.9, 0.7, 0.9);
        arr.push({ s: s, x: 0, y: 0, vx: 0, vy: 0, sw: 0, ph: 0, rot: 0, sz: 0 });
    }
    return arr;
}
function seedPetals(arr, warm) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.x = OX + Math.random() * VW;
        p.y = SY(-0.05) - Math.random() * VH * 0.9;
        p.vy = VH * (0.035 + Math.random() * 0.045);
        p.vx = VW * (0.008 + Math.random() * 0.02) * (warm ? 0 : (Math.random() > 0.5 ? 1 : -1));
        p.sw = VW * (0.02 + Math.random() * 0.03);
        p.ph = Math.random() * 6.28;
        p.rot = Math.random() * 360;
        p.sz = VW * (0.022 + Math.random() * 0.022);
        p.s.setSize(p.sz, p.sz);
        p.s.setPosition(p.x, p.y);
    }
}
function updatePetals(arr, dt) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.ph += dt * 2.2;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.ph) * p.sw * dt * 4);
        p.rot += dt * 90;
        if (p.y > VH + 20) { p.y = -VW * 0.05; p.x = OX + Math.random() * VW; }
        if (p.x < OX - 30) p.x = OX + VW + 20;
        if (p.x > OX + VW + 30) p.x = OX - 20;
        p.s.setPosition(p.x, p.y);
        p.s.setRotate(p.rot);
    }
}
// 环境粒子（鬼火）
function makeWisps(g, n) {
    var arr = [];
    for (var i = 0; i < n; i++) {
        var s = addImg(g, "img/wisp.png", -100, -100, VW * 0.055, VW * 0.077);
        arr.push({ s: s, x: 0, y: 0, ph: 0, sp: 0, baseY: 0, amp: 0 });
    }
    return arr;
}
function seedWisps(arr) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.x = OX + VW * (0.08 + Math.random() * 0.84);
        p.baseY = SY(0.38 + Math.random() * 0.34);
        p.ph = Math.random() * 6.28;
        p.sp = 0.9 + Math.random() * 0.9;
        p.amp = VH * (0.018 + Math.random() * 0.02);
        p.s.setPosition(p.x, p.baseY);
    }
}
function updateWisps(arr, dt) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.ph += dt * p.sp;
        p.s.setPosition(p.x + Math.sin(p.ph * 0.7) * VW * 0.012, p.baseY + Math.sin(p.ph) * p.amp);
    }
}
// 飘云
function makeClouds(g, n, alpha) {
    var arr = [];
    for (var i = 0; i < n; i++) {
        var s = addImg(g, "img/cloud.png", -600, -300, VW * 0.42, VW * 0.21);
        s.setColor(1, 1, 1, alpha);
        arr.push({ s: s, x: 0, y: 0, sp: 0, ww: VW * 0.42 });
    }
    return arr;
}
function seedClouds(arr, y0, y1) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.x = OX - Math.random() * VW * 0.3;
        p.y = SY(y0 + Math.random() * (y1 - y0));
        p.sp = VW * (0.012 + Math.random() * 0.020);
        p.s.setPosition(p.x, p.y);
    }
}
function updateClouds(arr, dt) {
    for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        p.x += p.sp * dt;
        if (p.x > OX + VW + 10) p.x = OX - p.ww - 10;
        p.s.setPosition(p.x, p.y);
    }
}

// ===========================================================================
// 一、标题场景
// ===========================================================================
addBG(G.title, "img/bg_title.png");
var titleClouds = makeClouds(G.title, 3, 0.55);
addImg(G.title, "img/title_big.png", SX(40), SY(400), 1000 * K, 520 * K);
var tSub1 = addLab(G.title, 44 * K, [1, 0.95, 0.82, 1], SX(540), SY(950), "据《西游记》第十回 · 第十一回", "center");
var tSub2 = addLab(G.title, 30 * K, [0.86, 0.88, 0.95, 0.86], SX(540), SY(1024), "致敬上海美术电影制片厂《大闹天宫》美术风格", "center");
var tHint = addLab(G.title, 28 * K, [1, 0.88, 0.55, 0.9], SX(540), SY(1078), "纯视频自动放映 · 无需操作", "center");
var titleWisp1 = addImg(G.title, "img/wisp.png", SX(150), SY(1330), VW * 0.05, VW * 0.07);
var titleWisp2 = addImg(G.title, "img/wisp.png", SX(890), SY(1220), VW * 0.04, VW * 0.056);

// ===========================================================================
// 二、第一幕 太极殿夜话
// ===========================================================================
addBG(G.s1, "img/bg_palace.png");
addImg(G.s1, "img/board.png", SX(430), SY(1452), 212 * K, 187 * K);

// ===========================================================================
// 三、第二幕 梦斩泾河龙王
// ===========================================================================
addBG(G.s2, "img/bg_dream.png");
var s2Clouds = makeClouds(G.s2, 3, 0.42);

// ===========================================================================
// 四、第三幕 宫门惊魂
// ===========================================================================
addBG(G.s3, "img/bg_gate.png");

// ===========================================================================
// 五、第四幕 黄泉引路
// ===========================================================================
addBG(G.s4, "img/bg_under.png");
var s4Wisps = makeWisps(G.s4, 5);
var s4Petals = makePetals(G.s4, 14, 0);

// ===========================================================================
// 六、第五幕 森罗殿对案
// ===========================================================================
addBG(G.s5, "img/bg_court.png");

// ===========================================================================
// 七、第六幕 还阳
// ===========================================================================
addBG(G.s6, "img/bg_return.png");
var s6Clouds = makeClouds(G.s6, 2, 0.6);
var s6Petals = makePetals(G.s6, 10, 1);

// ===========================================================================
// 八、片尾
// ===========================================================================
addBG(G.end, "img/bg_title.png");
addRect(G.end, OX, 0, VW, VH, [0.03, 0.02, 0.07, 0.55]);
var endClouds = makeClouds(G.end, 2, 0.4);
addImg(G.end, "img/title_big.png", SX(170), SY(180), 740 * K, 385 * K);
var endZhong = addLab(G.end, 124 * K, [1, 0.86, 0.46, 1], SX(540), SY(660), "终", "center");
var endC1 = addLab(G.end, 33 * K, [0.88, 0.90, 0.96, 1], SX(540), SY(880), "领衔出演：唐王 · 魏征 · 崔判官 · 阎罗王 · 泾河龙王", "center");
var endC2 = addLab(G.end, 33 * K, [0.88, 0.90, 0.96, 1], SX(540), SY(950), "秦琼 · 尉迟恭 · 冤魂（Spine 骨骼动画）", "center");
var endC3 = addLab(G.end, 32 * K, [0.82, 0.84, 0.92, 0.92], SX(540), SY(1050), "编剧 · 美术 · 动画 · 配乐：开维游戏引擎 KaiweiEngine 生成", "center");
var endC4 = addLab(G.end, 38 * K, [1, 0.86, 0.46, 1], SX(540), SY(1120), "纯视频自动放映 · 即将循环重播", "center");

// ===========================================================================
// 共享 Spine 角色实例（在背景之后创建，保证绘制在场景之上）
// 引擎对同一骨架文件的重复实例只渲染一个，故每类角色仅建一个节点，各幕复用
// ===========================================================================
var CH = {
    tang: safeChar("tangwang", 1.04),
    wei: safeChar("weizheng", 1.04),
    cui: safeChar("cuipan", 1.00),
    yan: safeChar("yanwang", 0.80),
    qin: safeChar("qin", 1.02),
    yuchi: safeChar("yuchi", 1.02),
    ghost: safeChar("ghost", 0.76),
    dragon: safeSpine("spine/dragon/dragon_v2.json", "spine/dragon/dragon.atlas.txt", K * 0.62),
    dragonGhost: safeSpine("spine/dragon/dragon_ghost_v2.json", "spine/dragon/dragon_ghost.atlas.txt", K * 0.46)
};

// 第五幕道具（在角色之后创建，保证生死簿与改簿字位于人物前景）
var s5EditLab = addLab(G.s5, 50 * K, [1, 0.9, 0.5, 1], SX(540), SY(408), "「贞观一十三年」  →  「三十三年」", "center");
var s5Book = addImg(G.s5, "img/book.png", SX(318), SY(1008), 330 * K, 236 * K);

// ===========================================================================
// 字幕 UI（全局）
// ===========================================================================
var subBox = addRect(G.$sub || (G.$sub = []), OX + 40 * K, SY(1548), 1000 * K, 332 * K, [0.05, 0.03, 0.10, 0.72]);
var subTag = addRect(G.$sub, OX + 66 * K, SY(1508), 200 * K, 62 * K, [0.30, 0.36, 0.50, 1]);
var subName = addLab(G.$sub, 36 * K, [1, 1, 1, 1], 0, 0, "", "left");
var subL1 = addLab(G.$sub, 47 * K, [1, 1, 1, 1], 0, 0, "", "center");
var subL2 = addLab(G.$sub, 47 * K, [1, 1, 1, 1], 0, 0, "", "center");
var subHidden = false;
var lastVoiceCue = "";
function hideSubtitle() {
    if (subHidden) return;
    subHidden = true;
    subBox.setHide(true); subTag.setHide(true); subName.setHide(true); subL1.setHide(true); subL2.setHide(true);
}
function showSubtitle() {
    if (!subHidden) return;
    subHidden = false;
    subBox.setHide(false); subTag.setHide(false); subName.setHide(false); subL1.setHide(false); subL2.setHide(false);
}
var SPK = {
    "旁白": [0.36, 0.42, 0.58, 1], "唐王": [0.84, 0.56, 0.16, 1], "魏征": [0.20, 0.50, 0.40, 1],
    "崔判官": [0.68, 0.20, 0.18, 1], "阎王": [0.40, 0.22, 0.58, 1], "龙王": [0.10, 0.48, 0.50, 1],
    "秦琼": [0.22, 0.40, 0.64, 1], "尉迟恭": [0.28, 0.26, 0.32, 1]
};
function updateSubtitle(t) {
    var cues = SCENES[curKey] ? SCENES[curKey].cues : null;
    var active = null;
    if (cues) {
        for (var i = 0; i < cues.length; i++) {
            if (t >= cues[i].t0 && t < cues[i].t1) { active = cues[i]; break; }
        }
    }
    if (!active) { hideSubtitle(); return; }
    showSubtitle();
    // 每句台词开始播放对应配音
    if (lastVoiceCue !== active.id) {
        lastVoiceCue = active.id;
        try { audio.playSound(active.voice); } catch (e) { }
    }
    var col = SPK[active.who] || SPK["旁白"];
    var nameW = textWidth(active.who, 36 * K) + 44 * K;
    subTag.setSize(nameW, 62 * K);
    subTag.setPosition(OX + 66 * K, SY(1508));
    subTag.setColor(col[0], col[1], col[2], 1);
    setLab(subName, 36 * K, [1, 1, 1, 1], OX + 66 * K + nameW / 2, SY(1520), active.who, "center");
    // 打字机显示
    var revealed = Math.min(active.text.length, Math.floor((t - active.t0) * 28) + 1);
    var shown = active.text.substring(0, revealed);
    var nl = shown.indexOf("\n");
    if (nl < 0) {
        setLab(subL1, 47 * K, [1, 1, 1, 1], SX(540), SY(1604), shown, "center");
        setLab(subL2, 47 * K, [1, 1, 1, 1], SX(540), SY(1682), "", "center");
    } else {
        setLab(subL1, 47 * K, [1, 1, 1, 1], SX(540), SY(1604), shown.substring(0, nl), "center");
        setLab(subL2, 47 * K, [1, 1, 1, 1], SX(540), SY(1682), shown.substring(nl + 1), "center");
    }
}

// 闪光遮罩（场景内特效，位于字幕之下）
var flashRect = addRect(G.$flash || (G.$flash = []), OX, 0, VW, VH, [1, 0.95, 0.75, 0]);
var flashA = 0;
function doFlash(r, gg, b, a) {
    flashA = a;
    flashRect.setColor(r, gg, b, a);
}

// 黑场遮罩（位于字幕之上）
var fadeRect = addRect(G.$fade || (G.$fade = []), 0, 0, w, h, [0.02, 0.01, 0.04, 1]);
fadeRect.setHide(false);

// 幕间题字卡片（位于黑场之上）
var cardLine1 = addRect(G.$card || (G.$card = []), SX(240), SY(880), 600 * K, 4 * K, [0.95, 0.78, 0.4, 1]);
var cardTitle = addLab(G.$card, 86 * K, [1, 0.86, 0.46, 1], SX(540), SY(742), "第一幕", "center");
var cardSub = addLab(G.$card, 46 * K, [0.92, 0.90, 0.86, 1], SX(540), SY(918), "", "center");
var cardLine2 = addRect(G.$card, SX(240), SY(1010), 600 * K, 4 * K, [0.95, 0.78, 0.4, 1]);
for (var ci = 0; ci < G.$card.length; ci++) G.$card[ci].setHide(true);

// 左上角小水印（场景中显示）
var markLab = addLab(G.$mark || (G.$mark = []), 30 * K, [1, 0.88, 0.55, 0.62], SX(40), SY(34), "唐王遊地府", "left");
markLab.setHide(true);

// ===========================================================================
// 场景脚本
// ===========================================================================
var SCENES = {};

// 每句台词配音时长（秒，TTS 合成实测）
var VOICE_DUR = {
    "s1_1": 3.65, "s1_2": 6.71, "s1_3": 5.95, "s1_4": 4.06, "s1_5": 4.96,
    "s2_1": 7.03, "s2_2": 4.52, "s2_3": 3.23, "s2_4": 3.92, "s2_5": 6.26, "s2_6": 5.8,
    "s3_1": 4.64, "s3_2": 5.13, "s3_3": 4.75, "s3_4": 4.89, "s3_5": 6.24,
    "s4_1": 5.89, "s4_2": 5.57, "s4_3": 3.17, "s4_4": 6.06, "s4_5": 4.51,
    "s5_1": 4.71, "s5_2": 4.9, "s5_3": 7.83, "s5_4": 2.3, "s5_5": 4.47, "s5_6": 6.29, "s5_7": 7.08,
    "s6_1": 6.4, "s6_2": 7.01, "s6_3": 8.16, "s6_4": 5.44, "s6_5": 4.01
};
var S2S = { ghostOn: false, ghostT0: 0 };
var S5S = { bookT0: 0 };

// 按配音时长排布字幕时间轴，并把表演事件锚定到对应台词
function layoutScenes() {
    for (var key in SCENES) {
        var sc = SCENES[key];
        if (!sc.beats) continue;
        var t = 0.5, cues = [], evs = [];
        for (var i = 0; i < sc.beats.length; i++) {
            var b = sc.beats[i];
            var id = key + "_" + (i + 1);
            var vd = VOICE_DUR[id] || 3.0;
            var dur = Math.max(2.0, vd + 0.55);
            cues.push({ t0: t, t1: t + dur, who: b.who, text: b.text, voice: "sound/voice/" + id + ".ogg", id: id });
            if (b.ev) {
                for (var j = 0; j < b.ev.length; j++) {
                    var e = b.ev[j];
                    var et = (e.at === "end") ? (t + dur - 0.12) : (t + e.at);
                    evs.push({ t: et, fn: e.fn });
                }
            }
            t += dur + 0.1;
        }
        evs.sort(function (e1, e2) { return e1.t - e2.t; });
        sc.cues = cues; sc.ev = evs;
        sc.dur = t + (sc.tail !== undefined ? sc.tail : 0.45);
    }
}

// ---------------- TITLE ----------------
SCENES.title = {
    dur: 7.6,
    cues: [],
    enter: function () {
        seedClouds(titleClouds, 1250, 1780);
        useActor(CH.tang, SX(540), SY(1880), "idle", true);
        markLab.setHide(true);
    },
    update: function (t, dt) {
        updateClouds(titleClouds, dt);
        titleWisp1.setPosition(SX(150) + Math.sin(t * 1.4) * 10 * K, SY(1330) + Math.sin(t * 1.1) * 14 * K);
        titleWisp2.setPosition(SX(890) + Math.sin(t * 1.2 + 1) * 10 * K, SY(1220) + Math.sin(t * 1.5) * 12 * K);
        var blink = 0.55 + 0.45 * Math.sin(t * 3.2);
        tHint.setTextColor(1, 0.88, 0.55, blink);
    },
    ev: [
        { t: 3.6, fn: function () { sPlay(CH.tang, "talk", true); } },
        { t: 5.4, fn: function () { sPlay(CH.tang, "idle", true); } }
    ]
};

// ---------------- S1 太极殿夜话 ----------------
SCENES.s1 = {
    beats: [
        { who: "旁白", text: "贞观十三年，长安宫城，夜。" },
        { who: "旁白", text: "泾河龙王私改雨数，触犯天条，\n玉帝降旨，命人曹官魏征监斩。" },
        { who: "唐王", text: "魏卿！朕已许龙王一条生路，\n你且手下留情……", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "shock", false); } },
            { at: 1.15, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "idle", true); } }
        ] },
        { who: "魏征", text: "陛下，天命难违。臣……尽力周全。", ev: [
            { at: 0, fn: function () { sPlay(CH.wei, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.wei, "bow", true); } }
        ] },
        { who: "旁白", text: "君臣对弈，棋局未终，\n魏征却伏案沉沉睡去。" }
    ],
    enter: function () {
        useActor(CH.tang, SX(268), SY(1548), "idle", true);
        useActor(CH.wei, SX(836), SY(1548), "idle", true);
        flashRect.setColor(1, 0.95, 0.75, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) { }
};

// ---------------- S2 梦斩泾河龙王 ----------------
SCENES.s2 = {
    beats: [
        { who: "旁白", text: "太极殿中，魏征伏案入梦。\n梦里，他身披天旨，立于云海之上。" },
        { who: "魏征", text: "泾河龙王，私改雨数，触犯天条，\n今日当斩！", ev: [
            { at: 0, fn: function () { sPlay(CH.wei, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.wei, "idle", true); } }
        ] },
        { who: "龙王", text: "魏征！饶我一命——！", ev: [
            { at: 0, fn: function () { sPlay(CH.dragon, "roar", false); sfx("roar"); } },
            { at: "end", fn: function () { sPlay(CH.dragon, "swim", true); } }
        ] },
        { who: "旁白", text: "魏征梦中挥剑，\n一道金光破开云海。", ev: [
            { at: 0, fn: function () { sPlay(CH.wei, "action", false); } },
            { at: 0.42, fn: function () { sPlay(CH.dragon, "cut", false); doFlash(1, 0.94, 0.72, 0.8); sfx("slash"); sfx("gong"); } },
            { at: 1.35, fn: function () { sPlay(CH.wei, "idle", true); } }
        ] },
        { who: "旁白", text: "龙首落地，龙王含恨而亡。\n一道冤魂，直奔长安宫门……", ev: [
            { at: 0, fn: function () {
                S2S.ghostOn = true; S2S.ghostT0 = curT;
                sHide(CH.dragon, true);
                useActor(CH.dragonGhost, SX(140), SY(640), "wail", true);
                sfx("whoosh"); sfx("wail");
            } }
        ] },
        { who: "龙王", text: "李世民！你许救反杀，\n我定要到阴司告你一状！", ev: [
            { at: 0, fn: function () { sfx("wail"); } }
        ] }
    ],
    enter: function () {
        seedClouds(s2Clouds, 150, 500);
        useActor(CH.dragon, SX(540), SY(700), "swim", true);
        useActor(CH.wei, SX(812), SY(1562), "idle", true);
        S2S.ghostOn = false; S2S.ghostT0 = 0;
        flashRect.setColor(1, 0.95, 0.75, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) {
        updateClouds(s2Clouds, dt);
        if (!S2S.ghostOn) {
            sPos(CH.dragon, SX(540 + Math.sin(t * 0.6) * 40), SY(690 + Math.sin(t * 0.9) * 26));
        } else {
            var dur = SCENES.s2.dur - 0.5 - S2S.ghostT0; if (dur < 0.8) dur = 0.8;
            var k = Math.min(1, Math.max(0, (t - S2S.ghostT0) / dur));
            sPos(CH.dragonGhost, SX(140 + k * 300), SY(640 + Math.sin(t * 2.0) * 20));
        }
    }
};

// ---------------- S3 宫门惊魂 ----------------
SCENES.s3 = {
    beats: [
        { who: "旁白", text: "是夜，泾河龙王阴魂叩响宫门，\n阴风阵阵。" },
        { who: "唐王", text: "门外何人喧哗！\n朕……朕心甚是不安。", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "shock", false); } },
            { at: 1.2, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "idle", true); } }
        ] },
        { who: "旁白", text: "秦叔宝、尉迟恭披甲执兵，\n怒目镇守宫门。", ev: [
            { at: 0.15, fn: function () { sPlay(CH.qin, "action", false); sfx("drum"); } },
            { at: 0.85, fn: function () { sPlay(CH.yuchi, "action", false); sfx("drum"); } },
            { at: 2.0, fn: function () { sPlay(CH.qin, "idle", true); sPlay(CH.yuchi, "idle", true); } }
        ] },
        { who: "秦琼", text: "陛下勿忧！有臣等在，\n魑魅魍魉，休想近前！", ev: [
            { at: 0, fn: function () { sPlay(CH.qin, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.qin, "idle", true); } }
        ] },
        { who: "旁白", text: "阴司鬼差持勾魂牌而至。\n唐王魂魄离体，往幽冥对案。", ev: [
            { at: 0.1, fn: function () { doFlash(0.55, 0.82, 1.0, 0.6); sfx("whoosh"); sfx("wail"); } },
            { at: 0.7, fn: function () { sPlay(CH.tang, "shock", false); sPlay(CH.ghost, "action", true); } }
        ] }
    ],
    enter: function () {
        useActor(CH.ghost, SX(150), SY(1080), "action", true);
        useActor(CH.tang, SX(540), SY(1556), "idle", true);
        useActor(CH.qin, SX(182), SY(1584), "idle", true);
        useActor(CH.yuchi, SX(898), SY(1584), "idle", true);
        flashRect.setColor(0.5, 0.8, 1.0, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) {
        sPos(CH.ghost, SX(140 + Math.sin(t * 1.0) * 20), SY(1040 + Math.sin(t * 1.6) * 22));
    }
};

// ---------------- S4 黄泉引路 ----------------
SCENES.s4 = {
    beats: [
        { who: "旁白", text: "阴风惨惨，黄泉路远。\n唐王孤魂独立，四顾茫然。", ev: [
            { at: 2.0, fn: function () { sPos(CH.cui, SX(286), SY(1548)); sPlay(CH.cui, "idle", true); } }
        ] },
        { who: "崔判官", text: "陛下莫惊。臣乃大唐礼部侍郎崔珏，\n今为酆都判官，特来迎驾。", ev: [
            { at: 0, fn: function () { sPlay(CH.cui, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.cui, "idle", true); } }
        ] },
        { who: "唐王", text: "崔卿……朕怎会到了此处？", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "shock", false); } },
            { at: 1.05, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "idle", true); } }
        ] },
        { who: "崔判官", text: "泾河龙王已在森罗殿递状，\n告陛下许救反杀。十殿阎罗正等候对案。", ev: [
            { at: 0, fn: function () { sPlay(CH.cui, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.cui, "idle", true); } }
        ] },
        { who: "旁白", text: "黄泉尽头，奈何桥下，\n尽是枉死冤魂……", ev: [
            { at: 0, fn: function () { sfx("wail"); sPlay(CH.ghost, "action", true); sPlay(CH.tang, "shock", false); } }
        ] }
    ],
    enter: function () {
        seedWisps(s4Wisps); seedPetals(s4Petals, false);
        useActor(CH.ghost, SX(470), SY(1300), "action", true);
        useActor(CH.cui, SX(40), SY(1548), "walk", true);
        useActor(CH.tang, SX(780), SY(1548), "idle", true);
        flashRect.setColor(1, 0.95, 0.75, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) {
        updateWisps(s4Wisps, dt);
        updatePetals(s4Petals, dt);
        // 崔判官走入画面
        if (t < 2.0) {
            var k = t / 2.0;
            sPos(CH.cui, SX(40 + k * 246), SY(1548));
        }
        sPos(CH.ghost, SX(470 + Math.sin(t * 1.1) * 30), SY(1280 + Math.sin(t * 1.5) * 26));
    }
};

// ---------------- S5 森罗殿对案 ----------------
SCENES.s5 = {
    beats: [
        { who: "旁白", text: "森罗殿上，十殿阎罗端坐高台，\n鬼火幽幽。" },
        { who: "阎王", text: "李世民，泾河龙王告你许救反杀，\n可有此事？", ev: [
            { at: 0, fn: function () { sPlay(CH.yan, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.yan, "idle", true); } }
        ] },
        { who: "唐王", text: "阎君明鉴！朕确曾应允救他，\n奈何魏征梦中斩之，实非朕本愿。", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "shock", false); } },
            { at: 1.1, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "idle", true); } }
        ] },
        { who: "阎王", text: "既非陛下本意……", ev: [
            { at: 0, fn: function () { sPlay(CH.yan, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.yan, "idle", true); } }
        ] },
        { who: "崔判官", text: "臣查生死簿：贞观一十三年……\n陛下阳寿，当止于此。", ev: [
            { at: 0, fn: function () { sPlay(CH.cui, "action", true); s5Book.setHide(false); S5S.bookT0 = curT; sfx("whoosh"); } },
            { at: 1.6, fn: function () { doFlash(1, 0.9, 0.55, 0.55); sfx("magic"); } },
            { at: 2.4, fn: function () { s5EditLab.setHide(false); } }
        ] },
        { who: "崔判官", text: "……臣一时手滑，添了两笔。\n贞观三十三年，陛下还阳，再享二十年江山。", ev: [
            { at: "end", fn: function () { s5EditLab.setHide(true); s5Book.setHide(true); sPlay(CH.cui, "idle", true); } }
        ] },
        { who: "阎王", text: "既是天命如此，放还阳间。\n回去之后，劝化世人，莫再杀生。", ev: [
            { at: 0, fn: function () { sPlay(CH.yan, "talk", true); } },
            { at: 0.8, fn: function () { sPlay(CH.tang, "bow", true); sPlay(CH.cui, "bow", true); } },
            { at: "end", fn: function () { sPlay(CH.yan, "idle", true); } }
        ] }
    ],
    enter: function () {
        useActor(CH.yan, SX(540), SY(1030), "idle", true);
        useActor(CH.cui, SX(190), SY(1574), "idle", true);
        useActor(CH.tang, SX(900), SY(1574), "idle", true);
        s5Book.setHide(true);
        s5EditLab.setHide(true);
        S5S.bookT0 = 0;
        flashRect.setColor(1, 0.95, 0.75, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) {
        if (!s5Book.isHide()) {
            var k = Math.min(1, Math.max(0, (t - S5S.bookT0) / 0.6));
            var bw = 330 * K * (0.6 + 0.4 * k), bh = 236 * K * (0.6 + 0.4 * k);
            s5Book.setSize(bw, bh);
            s5Book.setPosition(SX(318) - (bw - 330 * K) * 0.1, SY(1008) - (bh - 236 * K) * 0.2 + Math.sin(t * 2.2) * 6 * K);
            s5Book.setRotate(Math.sin(t * 1.6) * 2.0);
        }
        if (!s5EditLab.isHide()) {
            var pulse = 0.7 + 0.3 * Math.sin(t * 6);
            s5EditLab.setTextColor(1, 0.9, 0.5, pulse);
        }
    }
};

// ---------------- S6 还阳 ----------------
SCENES.s6 = {
    beats: [
        { who: "旁白", text: "唐王魂魄归返长安，如梦初醒。\n窗外，已是朝阳满天。" },
        { who: "唐王", text: "传朕旨意：大赦天下，减免赋税，\n超度亡魂，广修善缘！", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "idle", true); } }
        ] },
        { who: "旁白", text: "魏征奏请：遣刘全进瓜，与亡妻翠莲阴司相会；\n又诏修相国寺，设水陆大会。", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "happy", true); } },
            { at: 1.0, fn: function () { sHide(CH.cui, true); sfx("whoosh"); } }
        ] },
        { who: "唐王", text: "朕要亲赴水陆大会，拈香礼佛，\n劝善天下。", ev: [
            { at: 0, fn: function () { sPlay(CH.tang, "talk", true); } },
            { at: "end", fn: function () { sPlay(CH.tang, "happy", true); } }
        ] },
        { who: "旁白", text: "自此，大唐四海升平，天下归心。" }
    ],
    enter: function () {
        seedClouds(s6Clouds, 180, 420);
        seedPetals(s6Petals, true);
        useActor(CH.tang, SX(400), SY(1548), "idle", true);
        useActor(CH.cui, SX(808), SY(1548), "bow", true);
        flashRect.setColor(1, 0.95, 0.75, 0); flashA = 0;
        markLab.setHide(false);
    },
    update: function (t, dt) {
        updateClouds(s6Clouds, dt);
        updatePetals(s6Petals, dt);
    }
};

// ---------------- END ----------------
SCENES.end = {
    dur: 9.0,
    cues: [],
    enter: function () {
        seedClouds(endClouds, 1500, 1800);
        useActor(CH.tang, SX(540), SY(1910), "idle", true);
        markLab.setHide(true);
    },
    update: function (t, dt) {
        updateClouds(endClouds, dt);
        var blink = 0.6 + 0.4 * Math.sin(t * 3.0);
        endC4.setTextColor(1, 0.86, 0.46, blink);
    },
    ev: [
        { t: 1.0, fn: function () { sPlay(CH.tang, "happy", true); } }
    ]
};

// ===========================================================================
// 导演：场景切换 / 黑场 / 题字 / 配乐
// ===========================================================================
var curKey = "";
var curT = 0;
var evIdx = 0;
var curBgm = "";
var nextInfo = { key: "s1", title: "第一幕", sub: "太极殿夜话" };
var SCRIPT_ORDER = [
    { key: "title", next: { key: "s1", title: "第一幕", sub: "太极殿夜话" } },
    { key: "s1", next: { key: "s2", title: "第二幕", sub: "梦斩泾河龙王" } },
    { key: "s2", next: { key: "s3", title: "第三幕", sub: "宫门惊魂" } },
    { key: "s3", next: { key: "s4", title: "第四幕", sub: "黄泉引路" } },
    { key: "s4", next: { key: "s5", title: "第五幕", sub: "森罗殿对案" } },
    { key: "s5", next: { key: "s6", title: "第六幕", sub: "还阳" } },
    { key: "s6", next: { key: "end", title: "", sub: "" } },
    { key: "end", next: { key: "title", title: "", sub: "" } }
];
function findNext(key) {
    for (var i = 0; i < SCRIPT_ORDER.length; i++) {
        if (SCRIPT_ORDER[i].key === key) return SCRIPT_ORDER[i].next;
    }
    return { key: "title", title: "", sub: "" };
}
function setBgm(which) {
    if (curBgm === which) return;
    curBgm = which;
    try {
        audio.stopMusic();
        if (which === "main") audio.playMusic("sound/bgm_main.ogg");
        else audio.playMusic("sound/bgm_under.ogg");
    } catch (e) { }
}
function enterScene(key) {
    hideAllGroups();
    curKey = key; curT = 0; evIdx = 0;
    lastVoiceCue = "";
    hideSubtitle();
    showGroup(key);
    if (key === "s3" || key === "s4" || key === "s5") setBgm("under");
    else setBgm("main");
    var sc = SCENES[key];
    if (sc && sc.enter) { try { sc.enter(); } catch (e) { safeLog("enter " + key + " err: " + e); } }
}

var trans = { active: false, state: 0, t: 0, fadeDur: 0.55, cardHold: 2.0, pending: null, cardOn: false };
function startTransition(next) {
    if (trans.active) return;
    trans.active = true; trans.state = 0; trans.t = 0; trans.pending = next;
}
function updateTransition(dt) {
    if (!trans.active) return;
    trans.t += dt;
    if (trans.state === 0) {
        var a = Math.min(1, trans.t / trans.fadeDur);
        fadeRect.setColor(0.02, 0.01, 0.04, a);
        if (trans.t >= trans.fadeDur) {
            trans.state = 1; trans.t = 0;
            var nx = trans.pending;
            enterScene(nx.key);
            fadeRect.setColor(0.02, 0.01, 0.04, 1);
            if (nx.title) {
                setLab(cardTitle, 86 * K, [1, 0.86, 0.46, 1], SX(540), SY(748), nx.title, "center");
                setLab(cardSub, 46 * K, [0.92, 0.90, 0.86, 1], SX(540), SY(922), nx.sub, "center");
                for (var i = 0; i < G.$card.length; i++) G.$card[i].setHide(false);
                trans.cardOn = true;
            } else {
                for (var j = 0; j < G.$card.length; j++) G.$card[j].setHide(true);
                trans.cardOn = false;
            }
        }
    } else if (trans.state === 1) {
        var hold = trans.pending.title ? trans.cardHold : 0.35;
        if (trans.t >= hold) {
            trans.state = 2; trans.t = 0;
            if (trans.cardOn) {
                for (var j = 0; j < G.$card.length; j++) G.$card[j].setHide(true);
                trans.cardOn = false;
            }
        }
    } else {
        var a2 = 1 - Math.min(1, trans.t / trans.fadeDur);
        fadeRect.setColor(0.02, 0.01, 0.04, a2);
        if (trans.t >= trans.fadeDur) {
            trans.active = false;
            fadeRect.setColor(0.02, 0.01, 0.04, 0);
        }
    }
}

// 启动
layoutScenes();
hideAllGroups();
fadeRect.setColor(0.02, 0.01, 0.04, 1);
enterScene("title");
fadeRect.setColor(0.02, 0.01, 0.04, 0);

// ===========================================================================
// 主循环
// ===========================================================================
scene.upDate(function (time) {
    var dt = (typeof time === "number" && time > 0) ? Math.min(0.05, time) : 0.016;
    // 闪光衰减
    if (flashA > 0) {
        flashA = Math.max(0, flashA - dt * 1.6);
        flashRect.setColor(1, 0.95, 0.75, flashA);
    }
    if (trans.active) { updateTransition(dt); return; }

    var sc = SCENES[curKey];
    if (!sc) return;
    curT += dt;
    // 事件
    var evs = sc.ev || [];
    while (evIdx < evs.length && curT >= evs[evIdx].t) {
        try { if (evs[evIdx].fn) evs[evIdx].fn(); } catch (e) { safeLog("ev err: " + e); }
        evIdx++;
    }
    try { if (sc.update) sc.update(curT, dt); } catch (e) { safeLog("update err: " + e); }
    try { updateSubtitle(curT); } catch (e) { safeLog("sub err: " + e); }
    if (curT >= sc.dur) startTransition(findNext(curKey));
});

game.run();
