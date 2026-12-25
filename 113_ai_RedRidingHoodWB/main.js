// ============================================================================
//  小红帽 · 绘本自动播放（旁白整篇混音 + 人物剪纸动画）
//  开维游戏引擎 (KaiweiEngine) JavaScript
// ----------------------------------------------------------------------------
//  操作：点击封面画面（或按空格）→ 开始自动播放：
//        · 封面循环播放轻柔的背景音乐
//        · 点击后播放整篇故事的混音轨 story_full.wav（旁白 + 配乐 + 音效，一次播完）
//        · 字幕按时间轴逐句出现，旁白读完并停顿片刻自动翻页，直到结局再回到封面
//  音频素材由 tools/build_audio.py 生成，并写入下方 TIMELINE 时间轴。
// ============================================================================

// ----------------------------------------------------------------------------
// 1. 初始化引擎与窗口（适配 PC / 网页 / 微信小游戏）
// ----------------------------------------------------------------------------
var system = game.getSystemName();
var webOS = game.getOS();
var webDeviceType = game.getDeviceType();
var webDpr = game.getDpr();

if (system == "WINDOWS") {
    game.initSize(960, 640);
} else if (system == "WEIXIN") {
    game.initSize(canvas.width, canvas.height);
} else if (system == "WEB") {
    if (webDeviceType == "PC") game.initSize(960, 640);
    else if (webDeviceType == "Phone" || webDeviceType == "Pad") game.initSize(canvas.width / webDpr, canvas.height / webDpr);
} else {
    game.initSize(960, 640);
}
game.setFPS(60);

var win = game.getWindow();
var w = win.getWidth();
var h = win.getHeight();
win.setTitle("小红帽 · 互动绘本");

var res = game.getResource();
win.setIcon(res.getTexture("img/logo.png"));

// 设计坐标 960x640 映射到实际窗口（PC 下 KX = KY = 1）
var KX = w / 960;
var KY = h / 640;

function X(v) { return Math.round(v * KX); }
function Y(v) { return Math.round(v * KY); }
function WW(v) { return Math.round(v * KX); }
function HH(v) { return Math.round(v * KY); }
function FS(v) { return Math.max(10, Math.round(v * KY)); }

// ----------------------------------------------------------------------------
// 2. 音频
//    旧做法是每页用 playSound 播一段旁白，实测连续调用时长语音容易丢失，
//    所以现在整篇故事（旁白+背景乐+音效）预混成一条 story_full.wav，
//    用 playMusicOne 只播一次；封面循环音乐 bgm_cover.wav 走 playMusic。
// ----------------------------------------------------------------------------
var STORY_TRACK = "sound/story_full.wav";
var COVER_TRACK = "sound/bgm_cover.wav";
var COVER_VOL = 0.26;          // 封面音乐音量（bgm_cover.wav 本身已比原曲低 0.55 倍，合起来很轻柔）
var STORY_VOL = 1.00;          // 故事混音轨已做过响度平衡，满音量播放
var FADE_OUT = 0.22;           // 翻页淡出时长，必须与 tools/build_audio.py 的 FADE 一致

var audio = new Audio();
audio.setMusicVolume(COVER_VOL);
audio.setSoundVolume(1.0);

// ----------------------------------------------------------------------------
// 3. 故事数据（每页：背景图、章节名、字幕行）
//    lines 与 tools/build_audio.py 中 PAGES 的字幕行一一对应
// ----------------------------------------------------------------------------
var PAGES = [
    {
        bg: "img/scene1_path.png",
        chapter: "",
        lines: []
    },
    {
        bg: "img/scene1_path.png",
        chapter: "第一幕 · 乡间小路",
        lines: [
            "从前，有个可爱的小女孩，总爱戴着外婆送的小红帽。",
            "一天，妈妈说：“外婆病了，带上蛋糕和葡萄酒去看她吧。”",
            "小红帽提着篮子，蹦蹦跳跳地走上了乡间的小路。"
        ]
    },
    {
        bg: "img/scene2_wolf.png",
        chapter: "第二幕 · 遇见大灰狼",
        lines: [
            "走着走着，路边忽然窜出一只大灰狼。",
            "“早上好呀，小红帽，你要去哪儿呀？”它眯着眼，装出和善的样子。",
            "“外婆住在森林那边的村子里，我去看她。”",
            "大灰狼眼珠一转，心里偷偷地笑了……"
        ]
    },
    {
        bg: "img/scene3_eaten.png",
        chapter: "第三幕 · 吃掉小红帽",
        lines: [
            "“森林里的花儿多美呀，摘一束送给外婆吧！”大灰狼说。",
            "小红帽放下篮子去采花，大灰狼却从背后猛扑过来——",
            "“啊呜！”一口，它把小红帽和蛋糕全吞进了肚子里。",
            "大灰狼拍拍圆滚滚的肚皮，悄悄朝外婆家走去。"
        ]
    },
    {
        bg: "img/scene4_grandma_house.png",
        chapter: "第四幕 · 外婆家",
        lines: [
            "大灰狼来到外婆家，捏着嗓子敲门：“外婆，开门呀。”",
            "门一开，它又把瘦弱的外婆一口吞了下去！",
            "然后，它戴上睡帽和眼镜，躺进被窝，等小红帽自投罗网。"
        ]
    },
    {
        bg: "img/scene5_hunter.png",
        chapter: "第五幕 · 猎人捉狼",
        lines: [
            "傍晚，一位猎人路过小屋，听见屋里传来呼呼大睡的声音。",
            "他推门一看——床上躺着的哪里是外婆，分明是吃撑的大灰狼！",
            "猎人找来结实的绳子，趁它睡得正香，把大灰狼牢牢捆住。"
        ]
    },
    {
        bg: "img/scene6_rescued.png",
        chapter: "第六幕 · 救出小红帽",
        lines: [
            "猎人拿起剪刀，轻轻剪开大灰狼的肚皮——",
            "“啊！”小红帽跳了出来，外婆也平安地走了出来！",
            "大家往狼肚子里塞满石头，再把肚皮缝好。",
            "大灰狼醒来，羞愧地逃进森林，再也不敢害人了。"
        ]
    },
    {
        bg: "img/scene6_rescued.png",
        chapter: "尾声 · 团圆的黄昏",
        lines: [
            "夕阳西下，小红帽、外婆和猎人围坐在桌前，分着香甜的蛋糕。",
            "小红帽记住了妈妈的话：不要轻信不认识的人，也不要离开大路。",
            "—— 故事完 ——"
        ]
    }
];
var PAGE_COUNT = PAGES.length;

// 每页旁白时间轴：由 tools/build_audio.py 自动写入（不要手改）
// pages[i] = { dur: 本页画面出现 → 开始翻页 的秒数, lines: [每句旁白开口时刻(秒)] }
// >>> TIMELINE >>>
var TIMELINE = {
    "pages": [
        null,
        {
            "dur": 29.808,
            "lines": [
                0.75,
                13.042,
                21.822
            ]
        },
        {
            "dur": 34.069,
            "lines": [
                0.75,
                10.767,
                21.521,
                27.658
            ]
        },
        {
            "dur": 42.378,
            "lines": [
                0.75,
                14.895,
                23.914,
                33.289
            ]
        },
        {
            "dur": 32.19,
            "lines": [
                0.75,
                14.149,
                20.884
            ]
        },
        {
            "dur": 32.653,
            "lines": [
                0.75,
                13.305,
                22.904
            ]
        },
        {
            "dur": 34.354,
            "lines": [
                0.75,
                11.352,
                19.377,
                25.652
            ]
        },
        {
            "dur": 30.827,
            "lines": [
                0.75,
                16.593,
                26.842
            ]
        }
    ]
};
// <<< TIMELINE <<<

// ----------------------------------------------------------------------------
// 4. 场景与图层
// ----------------------------------------------------------------------------
var scene = new Scene();
scene.setColor(0.07, 0.05, 0.04, 1);
game.pushScene(scene);

// 背景层（order 越大越在下层）
var bgSprite = new Sprite();
bgSprite.setPosition(-w * 0.025, -h * 0.025);
bgSprite.setSize(w * 1.05, h * 1.05);
bgSprite.setOrder(100);
scene.addNode(bgSprite);

// 标题暗色横幅（仅封面显示）
var band = new Node();
band.setPosition(X(0), Y(118));
band.setSize(w, HH(206));
band.setColor(0.05, 0.03, 0.015, 0.42);
band.setOrder(-18);
band.setHide(true);
scene.addNode(band);

// 封面标题
var titleShadow = new Label();
titleShadow.setSize(WW(310), HH(130));
titleShadow.setPosition(X(480 - 155 + 4), Y(136 + 5));
titleShadow.setColor(0, 0, 0, 0);
titleShadow.setFont("font/st.ttf", FS(92));
titleShadow.setTextColor(0.20, 0.08, 0.03, 0.85);
titleShadow.setText("小红帽");
titleShadow.setOrder(-19);
titleShadow.setHide(true);
scene.addNode(titleShadow);

var titleLabel = new Label();
titleLabel.setSize(WW(310), HH(130));
titleLabel.setPosition(X(480 - 155), Y(136));
titleLabel.setColor(0, 0, 0, 0);
titleLabel.setFont("font/st.ttf", FS(92));
titleLabel.setTextColor(1, 0.94, 0.78, 1);
titleLabel.setText("小红帽");
titleLabel.setOrder(-20);
titleLabel.setHide(true);
scene.addNode(titleLabel);

var subtitleLabel = new Label();
subtitleLabel.setSize(WW(410), HH(44));
subtitleLabel.setPosition(X(480 - 205), Y(262));
subtitleLabel.setColor(0, 0, 0, 0);
subtitleLabel.setFont("font/st.ttf", FS(28));
subtitleLabel.setTextColor(1, 0.88, 0.58, 1);
subtitleLabel.setText("格林童话  ·  绘本自动播放");
subtitleLabel.setOrder(-20);
subtitleLabel.setHide(true);
scene.addNode(subtitleLabel);

// 封面提示（呼吸闪烁）
var hintLabel = new Label();
hintLabel.setSize(WW(270), HH(46));
hintLabel.setPosition(X(480 - 125), Y(560));
hintLabel.setColor(0.06, 0.035, 0.02, 0.6);
hintLabel.setFont("font/st.ttf", FS(24));
hintLabel.setTextColor(1, 0.95, 0.82, 1);
hintLabel.setText("  点击画面 开始播放");
hintLabel.setOrder(-20);
hintLabel.setHide(true);
scene.addNode(hintLabel);

// 章节徽章（左上角）
var chapterLabel = new Label();
chapterLabel.setPosition(X(24), Y(20));
chapterLabel.setSize(WW(336), HH(44));
chapterLabel.setColor(0.10, 0.06, 0.035, 0.62);
chapterLabel.setFont("font/st.ttf", FS(26));
chapterLabel.setTextColor(1, 0.88, 0.55, 1);
chapterLabel.setText("");
chapterLabel.setOrder(-12);
chapterLabel.setHide(true);
scene.addNode(chapterLabel);

// 页码（右上角）
var pageLabel = new Label();
pageLabel.setPosition(X(846), Y(24));
pageLabel.setSize(WW(96), HH(32));
pageLabel.setColor(0, 0, 0, 0);
pageLabel.setFont("font/st.ttf", FS(20));
pageLabel.setTextColor(1, 0.95, 0.85, 1);
pageLabel.setText("");
pageLabel.setOrder(-12);
pageLabel.setHide(true);
scene.addNode(pageLabel);

// ----------------------------------------------------------------------------
// 5. 底部文字面板
// ----------------------------------------------------------------------------
var PANEL_X = 20, PANEL_Y = 424, PANEL_W = 920, PANEL_H = 204;

var panel = new Node();
panel.setPosition(X(PANEL_X), Y(PANEL_Y));
panel.setSize(WW(PANEL_W), HH(PANEL_H));
panel.setColor(0.06, 0.04, 0.025, 0.80);
panel.setOrder(-10);
panel.setHide(true);
scene.addNode(panel);

// 面板顶部金色饰条
var panelTopLine = new Node();
panelTopLine.setPosition(X(PANEL_X), Y(PANEL_Y));
panelTopLine.setSize(WW(PANEL_W), HH(3));
panelTopLine.setColor(1, 0.78, 0.36, 0.9);
panelTopLine.setOrder(-11);
panelTopLine.setHide(true);
scene.addNode(panelTopLine);

var storyLabel = new Label();
storyLabel.setPosition(X(44), Y(438));
storyLabel.setSize(WW(872), HH(136));
storyLabel.setColor(0, 0, 0, 0);
storyLabel.setFont("font/st.ttf", FS(24));
storyLabel.setTextColor(1, 0.965, 0.88, 1);
storyLabel.setText("");
storyLabel.setOrder(-12);
storyLabel.setHide(true);
scene.addNode(storyLabel);

// 朗读进度条（面板底部细金线，随本页旁白推进）
var PROG_X = PANEL_X + 14, PROG_Y = PANEL_Y + PANEL_H - 11, PROG_W = PANEL_W - 28, PROG_H = 4;

var progBg = new Node();
progBg.setPosition(X(PROG_X), Y(PROG_Y));
progBg.setSize(WW(PROG_W), HH(PROG_H));
progBg.setColor(1, 0.85, 0.55, 0.20);
progBg.setOrder(-11);
progBg.setHide(true);
scene.addNode(progBg);

var progFill = new Node();
progFill.setPosition(X(PROG_X), Y(PROG_Y));
progFill.setSize(WW(1), HH(PROG_H));
progFill.setColor(1, 0.82, 0.42, 0.95);
progFill.setOrder(-12);   // order 小者在上
progFill.setHide(true);
scene.addNode(progFill);

// ----------------------------------------------------------------------------
// 6. 人物剪纸（让画面里的人物动起来）
//    从 6 张场景插画里裁出带羽化透明边的剪纸（tools/make_cutouts.py 生成
//    img/cut_*.png），叠回背景原位（order 40：在面板/文字之下、背景之上），
//    每帧做小幅循环动作：走路弹跳、呼吸、摇摆、说话点头、欢呼蹦跳……
// ----------------------------------------------------------------------------
var SRC_W = 1248, SRC_H = 832;                 // 场景插画原始尺寸
var CUT_SX = (w * 1.05) / SRC_W;               // 原图坐标 → 屏幕坐标（与背景同缩放）
var CUT_SY = (h * 1.05) / SRC_H;

// name 剪纸名; x0,y0,x1,y1 裁剪框(原图坐标); px,py 旋转枢轴(剪纸内局部像素，即 原枢轴-左上角);
// pages 出现在哪些页; motion 动作类型; amp 幅度倍数; ph 相位
var CUT_DEFS = [
    { name: "g1",  x0: 222, y0: 132, x1: 622, y1: 566, px: 193, py: 298, pages: [1],    motion: "walk",  amp: 1.00, ph: 0.0 },
    { name: "g2",  x0: 280, y0: 172, x1: 580, y1: 566, px: 145, py: 258, pages: [2],    motion: "sway",  amp: 1.10, ph: 0.4 },
    { name: "w2",  x0: 552, y0: 88,  x1: 1024, y1: 566, px: 208, py: 342, pages: [2],   motion: "talk",  amp: 1.00, ph: 0.2 },
    { name: "w3",  x0: 182, y0: 158, x1: 735, y1: 566, px: 248, py: 342, pages: [3],    motion: "belly", amp: 1.00, ph: 0.0 },
    { name: "w4",  x0: 498, y0: 58,  x1: 1010, y1: 566, px: 252, py: 462, pages: [4],   motion: "bed",   amp: 1.00, ph: 0.5 },
    { name: "h5",  x0: 132, y0: 70,  x1: 545, y1: 566, px: 198, py: 380, pages: [5],    motion: "sway",  amp: 0.90, ph: 1.1 },
    { name: "w5",  x0: 522, y0: 252, x1: 955, y1: 452, px: 218, py: 168, pages: [5],    motion: "snore", amp: 1.00, ph: 0.0 },
    { name: "g6",  x0: 98,  y0: 185, x1: 402, y1: 566, px: 152, py: 255, pages: [6, 7], motion: "cheer", amp: 1.00, ph: 0.0 },
    { name: "gm6", x0: 388, y0: 122, x1: 718, y1: 520, px: 162, py: 298, pages: [6, 7], motion: "cheer", amp: 0.55, ph: 0.9 },
    { name: "h6",  x0: 668, y0: 62,  x1: 948, y1: 566, px: 137, py: 328, pages: [6, 7], motion: "sway",  amp: 0.90, ph: 2.0 }
];

var CUTS = [];
(function initCutouts() {
    for (var i = 0; i < CUT_DEFS.length; i++) {
        var d = CUT_DEFS[i];
        var cw = d.x1 - d.x0, ch = d.y1 - d.y0;
        var wD = cw * CUT_SX, hD = ch * CUT_SY;
        var node = new Sprite();
        node.setTexture(res.getTexture("img/cut_" + d.name + ".png"));
        node.setSize(wD, hD);
        node.setRotatePosition(d.px * CUT_SX, d.py * CUT_SY);
        node.setOrder(40);
        node.setHide(true);
        scene.addNode(node);
        CUTS.push({
            node: node,
            pages: d.pages, motion: d.motion, amp: d.amp, ph: d.ph,
            bx: -w * 0.025 + d.x0 * CUT_SX,      // 随背景原位时的左上角
            by: -h * 0.025 + d.y0 * CUT_SY,
            wD: wD, hD: hD,
            pxD: d.px * CUT_SX, pyD: d.py * CUT_SY,
            axD: wD * 0.5, ayD: hD,              // 缩放锚点：底边中点（脚底不动）
            visible: false
        });
    }
})();

// ----------------------------------------------------------------------------
// 7. 粒子氛围层（屏幕空间）
// ----------------------------------------------------------------------------
var sparkTex = res.getTexture("img/spark.png");

// 金色浮尘 · 白天 / 结局
var dust = new ParticleSystem();
dust.setTexture(sparkTex);
dust.setPosition(w * 0.5, h * 0.42);
dust.setEmitShape("Rect");
dust.setEmitRect(w * 1.0, h * 0.82);
dust.setEmissionRate(6);
dust.setDuration(99999);
dust.setLooping(true);
dust.setMaxParticles(70);
dust.setLife(4, 7);
dust.setSpeed(4, 18);
dust.setAngle(0, 360);
dust.setGravity(0, -6);
dust.setDamping(0.2);
dust.setStartSize(5, 12);
dust.setEndSizeScale(0.2);
dust.setStartColor(1, 0.92, 0.60, 0.75);
dust.setEndColor(1, 0.90, 0.50, 0.0);
dust.setBlendAdditive(true);
dust.setOrder(6);
dust.setHide(true);
scene.addNode(dust);

// 结局彩纸 / 金屑
var confetti = new ParticleSystem();
confetti.setTexture(sparkTex);
confetti.setPosition(w * 0.5, 6);
confetti.setEmitShape("Rect");
confetti.setEmitRect(w * 1.1, 12);
confetti.setEmissionRate(34);
confetti.setDuration(99999);
confetti.setLooping(true);
confetti.setMaxParticles(220);
confetti.setLife(3.2, 5.0);
confetti.setSpeed(10, 70);
confetti.setAngle(75, 105);
confetti.setGravity(0, 170);
confetti.setDamping(0.25);
confetti.setStartSize(10, 18);
confetti.setEndSizeScale(0.7);
confetti.setStartColor(1, 0.80, 0.35, 1);
confetti.setEndColor(1, 0.32, 0.22, 0);
confetti.setRotationSpeed(-120, 120);
confetti.setBlendAdditive(false);
confetti.setOrder(5);
confetti.setHide(true);
scene.addNode(confetti);

// ----------------------------------------------------------------------------
// 8. 转场遮罩（最上层）
// ----------------------------------------------------------------------------
var fadeOverlay = new Node();
fadeOverlay.setPosition(0, 0);
fadeOverlay.setSize(w, h);
fadeOverlay.setColor(0, 0, 0, 1);
fadeOverlay.setOrder(-300);
scene.addNode(fadeOverlay);

// ----------------------------------------------------------------------------
// 9. 状态与逻辑
// ----------------------------------------------------------------------------
var curPage = -1;
var pendingPage = 0;
var fadeAlpha = 1;        // 1 = 全黑, 0 = 透明
var fadeDir = -1;         // 1 淡出, -1 淡入, 0 静止
var transitioning = true;

var pageTime = 0;         // 本页已经过的时间（从 applyPage 起算，按真实时钟）
var pageStartMs = 0;
var pageDuration = 0;     // 本页停留总时长（秒）：到点即开始翻页
var lineStarts = [];      // 本页每句旁白开口时刻（秒）
var shownLines = 0;       // 已显示的字幕行数
var elapsed = 0;
var hintPulse = 0;

var dustOn = false;
var confettiOn = false;
var autoMode = false;     // true = 自动播放中（封面 -> 第一幕 -> … -> 结局）

function nowMs() { return Date.now(); }

function setDust(on) {
    if (on === dustOn) return;
    dustOn = on;
    if (on) { dust.setHide(false); dust.play(); }
    else { dust.stop(true); dust.setHide(true); }
}

function setConfetti(on) {
    if (on === confettiOn) return;
    confettiOn = on;
    if (on) { confetti.setHide(false); confetti.play(); }
    else { confetti.stop(true); confetti.setHide(true); }
}

function applyPage(idx) {
    curPage = idx;
    pageTime = 0;
    pageStartMs = nowMs();

    var pg = PAGES[idx];
    var isCover = (idx === 0);
    var isLast = (idx === PAGE_COUNT - 1);

    // 背景与标题显隐
    bgSprite.setTexture(res.getTexture(pg.bg));

    band.setHide(!isCover);
    titleShadow.setHide(!isCover);
    titleLabel.setHide(!isCover);
    subtitleLabel.setHide(!isCover);
    hintLabel.setHide(!isCover);

    panel.setHide(isCover);
    panelTopLine.setHide(isCover);
    storyLabel.setHide(isCover);
    chapterLabel.setHide(isCover);
    pageLabel.setHide(isCover);
    progBg.setHide(isCover);
    progFill.setHide(isCover);
    progFill.setSize(WW(1), HH(PROG_H));

    // 文案
    chapterLabel.setText(" " + pg.chapter);
    pageLabel.setText(isCover ? "" : (" " + idx + " / " + (PAGE_COUNT - 1)));
    storyLabel.setText("");
    shownLines = 0;

    // 本页旁白时间轴
    var tl = (TIMELINE && TIMELINE.pages && idx < TIMELINE.pages.length) ? TIMELINE.pages[idx] : null;
    if (tl && tl.lines && tl.lines.length === pg.lines.length) {
        pageDuration = tl.dur;
        lineStarts = tl.lines;
    } else {
        // 兜底（正常不会走到：TIMELINE 由 build_audio.py 写入）
        pageDuration = isCover ? 0 : 5.0;
        lineStarts = [];
        if (!isCover) {
            var all = "";
            for (var li = 0; li < pg.lines.length; li++) {
                if (li > 0) all += "\n";
                all += pg.lines[li];
            }
            storyLabel.setText(all);
            shownLines = pg.lines.length;
        }
    }

    // 人物剪纸显隐
    for (var ci = 0; ci < CUTS.length; ci++) {
        var c = CUTS[ci];
        var vis = false;
        for (var k = 0; k < c.pages.length; k++) {
            if (c.pages[k] === idx) { vis = true; break; }
        }
        c.visible = vis;
        c.node.setHide(!vis);
        if (!vis) c.node.setRotate(0);
    }

    // 粒子
    setDust(idx === 1 || idx === 2 || isLast);
    setConfetti(isLast);
}

function goToPage(idx) {
    if (idx < 0) idx = 0;
    if (idx >= PAGE_COUNT) idx = PAGE_COUNT - 1;
    if (transitioning) return;
    if (idx === curPage) return;
    pendingPage = idx;
    transitioning = true;
    fadeDir = 1;
    fadeOverlay.setHide(false);
}

// 点击封面：开始自动播放整篇故事
function startStory() {
    if (autoMode || transitioning || curPage !== 0) return;
    autoMode = true;
    audio.stopMusic();
    audio.setMusicVolume(STORY_VOL);
    audio.playMusicOne(STORY_TRACK);    // 整篇旁白 + 背景乐 + 音效，一次播完
    goToPage(1);
}

// 背景缓慢呼吸式移动，画面“活”起来
function updateBackground() {
    var ox = Math.sin(elapsed * 0.22) * w * 0.010;
    var oy = Math.cos(elapsed * 0.17) * h * 0.008;
    bgSprite.setPosition(-w * 0.025 + ox, -h * 0.025 + oy);
    return { ox: ox, oy: oy };
}

// 人物剪纸动作：返回 [dx, dy, rot(度), sx, sy]，写入共享变量避免每帧新建对象
var aDx = 0, aDy = 0, aRot = 0, aSx = 1, aSy = 1;
function animCut(c, t) {
    var a = c.amp, ph = c.ph, m = c.motion;
    var v, b, hgt, s;
    aDx = 0; aDy = 0; aRot = 0; aSx = 1; aSy = 1;

    if (m === "walk") {                 // 蹦蹦跳跳走路
        v = Math.sin(t * 3.2 + ph);
        hgt = Math.abs(v);
        aDy = -8.0 * KY * a * hgt;
        aDx = v * 2.0 * KX * a;
        aRot = 2.4 * a * Math.sin(t * 3.2 + ph + 0.5);
        aSy = 1 - 0.028 * (1 - hgt) * a;
        aSx = 1 + 0.016 * (1 - hgt) * a;
    } else if (m === "sway") {          // 轻轻摇晃 + 呼吸
        s = Math.sin(t * 1.5 + ph);
        aRot = 1.6 * a * s;
        aDx = 2.2 * KX * a * s;
        aSy = 1 + 0.010 * a * Math.sin(t * 2.1 + ph);
        aDy = -1.2 * KY * a * (0.5 + 0.5 * Math.sin(t * 2.1 + ph));
    } else if (m === "talk") {          // 说话时一仰一俯地点头
        aRot = 1.9 * a * Math.sin(t * 3.9 + ph);
        aDy = -2.6 * KY * a * (0.5 + 0.5 * Math.sin(t * 3.9 + ph + 1.2));
        aSx = 1 + 0.006 * a * Math.sin(t * 1.7 + ph);
    } else if (m === "belly") {         // 吃撑了：肚皮一起一伏
        b = 0.5 + 0.5 * Math.sin(t * 2.2 + ph);
        b = b * b * (3 - 2 * b);
        aSx = 1 + 0.022 * a * b;
        aSy = 1 + 0.032 * a * b;
        aRot = 0.7 * a * Math.sin(t * 2.2 + ph);
    } else if (m === "bed") {           // 躺在床上均匀呼吸
        b = 0.5 + 0.5 * Math.sin(t * 1.35 + ph);
        b = b * b * (3 - 2 * b);
        aSx = 1 + 0.010 * a * b;
        aSy = 1 + 0.026 * a * b;
        aRot = 0.5 * a * Math.sin(t * 1.35 + ph);
    } else if (m === "snore") {         // 呼呼大睡：肚皮大幅起伏
        b = 0.5 + 0.5 * Math.sin(t * 2.3 + ph);
        b = b * b * (3 - 2 * b);
        aSx = 1 + 0.020 * a * b;
        aSy = 1 + 0.055 * a * b;
        aRot = 1.0 * a * Math.sin(t * 2.3 + ph);
    } else if (m === "cheer") {         // 得救啦：欢呼蹦跳
        hgt = Math.abs(Math.sin(t * 3.8 + ph));
        aDy = -10.0 * KY * a * hgt;
        aDx = Math.sin(t * 1.9 + ph) * 3.0 * KX * a;
        aRot = 3.0 * a * Math.sin(t * 3.8 + ph + 0.4);
        aSy = 1 - 0.030 * (1 - hgt) * a;
        aSx = 1 + 0.022 * (1 - hgt) * a;
    }
}

function updateCutouts(ox, oy) {
    for (var i = 0; i < CUTS.length; i++) {
        var c = CUTS[i];
        if (!c.visible) continue;
        animCut(c, elapsed);
        // 位置补偿：缩放锚点（底边中点）与旋转枢轴保持不动
        c.node.setSize(c.wD * aSx, c.hD * aSy);
        c.node.setPosition(
            c.bx + ox + aDx - c.axD * (aSx - 1),
            c.by + oy + aDy - c.ayD * (aSy - 1)
        );
        c.node.setRotatePosition(c.pxD * aSx, c.pyD * aSy);
        c.node.setRotate(aRot);
    }
}

// 主循环
scene.upDate(function (dt) {
    if (dt > 0.1) dt = 0.1;
    elapsed += dt;

    var off = updateBackground();
    updateCutouts(off.ox, off.oy);

    // 转场：淡出 → 切页 → 淡入
    if (fadeDir === 1) {
        fadeAlpha += dt / FADE_OUT;
        if (fadeAlpha >= 1) {
            fadeAlpha = 1;
            applyPage(pendingPage);
            fadeDir = -1;
        }
    } else if (fadeDir === -1) {
        fadeAlpha -= dt / 0.32;
        if (fadeAlpha <= 0) {
            fadeAlpha = 0;
            fadeDir = 0;
            transitioning = false;
        }
    }
    if (fadeAlpha <= 0) {
        fadeOverlay.setHide(true);
    } else {
        fadeOverlay.setHide(false);
        fadeOverlay.setColor(0, 0, 0, fadeAlpha);
    }

    // 故事页：字幕、进度条、到点翻页
    if (curPage > 0) {
        pageTime = (nowMs() - pageStartMs) / 1000;

        // 逐句字幕：按时间轴把已经读到的句子累积显示出来
        var pg = PAGES[curPage];
        while (shownLines < lineStarts.length && pageTime >= lineStarts[shownLines] - 0.03) {
            shownLines++;
            var txt = "";
            for (var i = 0; i < shownLines; i++) {
                if (i > 0) txt += "\n";
                txt += pg.lines[i];
            }
            storyLabel.setText(txt);
        }

        // 朗读进度条
        var s0 = lineStarts.length > 0 ? lineStarts[0] : 0;
        var span = pageDuration - s0;
        if (span < 0.1) span = 0.1;
        var p = (pageTime - s0) / span;
        if (p < 0) p = 0;
        if (p > 1) p = 1;
        progFill.setSize(WW(Math.max(1, Math.round(PROG_W * p))), HH(PROG_H));

        // 旁白读完 + 停留结束 → 自动翻页；结局读完回到封面
        if (autoMode && !transitioning && pageTime >= pageDuration) {
            if (curPage >= PAGE_COUNT - 1) {
                autoMode = false;
                audio.setMusicVolume(COVER_VOL);
                audio.playMusic(COVER_TRACK);     // 回到封面，轻柔音乐循环
                goToPage(0);
            } else {
                goToPage(curPage + 1);
            }
        }
    }

    // 封面提示呼吸
    if (curPage === 0) {
        hintPulse += dt * 3.0;
        var ha = 0.55 + 0.42 * Math.abs(Math.sin(hintPulse));
        hintLabel.setTextColor(1, 0.95, 0.82, ha);
    }
});

// ----------------------------------------------------------------------------
// 10. 输入（无按钮：点击封面 / 空格 / 回车 开始自动播放）
// ----------------------------------------------------------------------------
scene.onPress(function (x, y, btn) {
    if (btn !== 0) return;
    if (transitioning) return;
    if (elapsed < 0.7) return;      // 忽略启动瞬间的误触
    if (curPage === 0 && !autoMode) startStory();
});

game.setKeyCallBack(function (key, action) {
    if (action !== 1) return;       // 仅响应按下，忽略长按重复与松开
    if (transitioning) return;
    if ((key === 32 || key === 13) && curPage === 0 && !autoMode) startStory();
});

// ----------------------------------------------------------------------------
// 11. 启动：显示封面并循环播放轻柔音乐
// ----------------------------------------------------------------------------
applyPage(0);
fadeOverlay.setHide(false);
fadeOverlay.setColor(0, 0, 0, 1);
audio.setMusicVolume(COVER_VOL);
audio.playMusic(COVER_TRACK);
game.run();
