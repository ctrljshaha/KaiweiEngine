// ----------------------------------------------------------------------------------------------
// 初始化引擎与环境
// ----------------------------------------------------------------------------------------------
var system = game.getSystemName();
var webOS = game.getOS();
var webDeviceType = game.getDeviceType();
var webDpr = game.getDpr();
var w, h;
var window;
var screenType;

if (system == "WINDOWS")
    game.initSize(480, 800);
else if (system == "WEIXIN")
    game.initSize(canvas.width, canvas.height);
else if (system == "WEB") {
    if (webDeviceType == "PC")
        game.initSize(480, 800);
    else if (webDeviceType == "Phone" || webDeviceType == "Pad")
        game.initSize(canvas.width/webDpr, canvas.height/webDpr);
}

window = game.getWindow();
w = window.getWidth();
h = window.getHeight();
screenType = (w > h) ? "Landscape" : "Portrait";
game.setFPS(60);

// ----------------------------------------------------------------------------------------------
// 资源加载
// ----------------------------------------------------------------------------------------------
var res = game.getResource();
var texBg     = res.getTexture("img/background.png");
var texTile   = [];
var texFloor  = [];
var texFlash  = [];
var texCrump  = [];
var texBomb   = [];
var texLock   = [];
var texTime   = [];
var texTitle  = res.getTexture("img/title.png");
var texButton = res.getTexture("img/button.png");
var texFailed = res.getTexture("img/failed.png");
var texSucceed= res.getTexture("img/succeed.png");
var texMenu   = res.getTexture("img/menu.png");
var texPause  = res.getTexture("img/pause.png");
var texLogo   = res.getTexture("img/logo.png");

for (var i = 0; i < 6; i++) {
    texTile[i]   = res.getTexture("img/tile_" + i + ".png");
    texFloor[i]  = res.getTexture("img/floor_" + i + ".png");
    texFlash[i]  = res.getTexture("img/flash_" + i + ".png");
    texCrump[i]  = res.getTexture("img/crump_" + i + ".png");
    texBomb[i]   = res.getTexture("img/bomb_" + i + ".png");
    texLock[i]   = res.getTexture("img/lock_" + i + ".png");
    texTime[i]   = res.getTexture("img/time_" + i + ".png");
}

// ----------------------------------------------------------------------------------------------
// 场景
// ----------------------------------------------------------------------------------------------
var scene = new Scene();
scene.setBg(texBg);
window.setIcon(texLogo);
window.setTitle("开心消消乐");

// ----------------------------------------------------------------------------------------------
// 游戏参数
// ----------------------------------------------------------------------------------------------
var COLS = 7;
var ROWS = 7;
var TILE_TYPES = 6;
var TOP_H = 130;
var BOT_H = 80;
var GRID_W = w - 20;
var GRID_H = h - TOP_H - BOT_H;
var CELL = Math.floor(Math.min(GRID_W / COLS, GRID_H / ROWS));
var OFF_X = Math.floor((w - CELL * COLS) / 2);
var OFF_Y = Math.floor(TOP_H + (GRID_H - CELL * ROWS) / 2);

// ----------------------------------------------------------------------------------------------
// 游戏状态
// ----------------------------------------------------------------------------------------------
var grid = [];
var gx = 0; var gy = 0;
var selectedRow = -1;
var selectedCol = -1;
var score = 0;
var moves = 30;
var comboCount = 0;
var animating = false;

// 延时系统
var delayTimer = 0;
var delayActive = false;
var delayCb = null;
var delayDur = 0;

function startDelay(dur, cb) {
    delayDur = dur; delayCb = cb; delayTimer = 0; delayActive = true;
}

var scoreLab, movesLab, comboLab, msgLab;
var msgTimer = 0;

// ----------------------------------------------------------------------------------------------
// 初始化网格
// ----------------------------------------------------------------------------------------------
function hasMatchAt(row, col, type) {
    if (col >= 2 && grid[row][col-1] === type && grid[row][col-2] === type) return true;
    if (row >= 2 && grid[row-1][col] === type && grid[row-2][col] === type) return true;
    return false;
}

function initGrid() {
    grid = [];
    for (var r = 0; r < ROWS; r++) {
        grid[r] = [];
        for (var c = 0; c < COLS; c++) {
            var t;
            do { t = Math.floor(Math.random() * TILE_TYPES); } while (hasMatchAt(r, c, t));
            grid[r][c] = t;
        }
    }
}

// ----------------------------------------------------------------------------------------------
// 匹配检测
// ----------------------------------------------------------------------------------------------
var matched = [];

function resetMatched() {
    matched = [];
    for (var r = 0; r < ROWS; r++) { matched[r] = []; for (var c = 0; c < COLS; c++) matched[r][c] = false; }
}

function findAllMatches() {
    resetMatched();
    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c <= COLS - 3; c++) {
            var t = grid[r][c];
            if (t === null) continue;
            if (grid[r][c+1] === t && grid[r][c+2] === t) {
                var end = c + 2;
                while (end + 1 < COLS && grid[r][end+1] === t) end++;
                for (var i = c; i <= end; i++) matched[r][i] = true;
                c = end;
            }
        }
    }
    for (var c = 0; c < COLS; c++) {
        for (var r = 0; r <= ROWS - 3; r++) {
            var t = grid[r][c];
            if (t === null) continue;
            if (grid[r+1][c] === t && grid[r+2][c] === t) {
                var end = r + 2;
                while (end + 1 < ROWS && grid[end+1][c] === t) end++;
                for (var i = r; i <= end; i++) matched[i][c] = true;
                r = end;
            }
        }
    }
}

function countMatched() {
    var n = 0;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (matched[r][c]) n++;
    return n;
}

function removeMatched() {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (matched[r][c]) grid[r][c] = null;
}

// ----------------------------------------------------------------------------------------------
// 重力下落
// ----------------------------------------------------------------------------------------------
function applyGravity() {
    for (var c = 0; c < COLS; c++) {
        var wp = ROWS - 1;
        for (var r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c] !== null) {
                grid[wp][c] = grid[r][c];
                if (wp !== r) grid[r][c] = null;
                wp--;
            }
        }
        for (var r = wp; r >= 0; r--) {
            grid[r][c] = Math.floor(Math.random() * TILE_TYPES);
        }
    }
}

// ----------------------------------------------------------------------------------------------
// 交换 / 合法性
// ----------------------------------------------------------------------------------------------
function swapCells(r1, c1, r2, c2) {
    var t = grid[r1][c1];
    grid[r1][c1] = grid[r2][c2];
    grid[r2][c2] = t;
}

function hasValidMoves() {
    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
            if (c + 1 < COLS) {
                swapCells(r, c, r, c+1);
                findAllMatches();
                if (countMatched() > 0) { swapCells(r, c, r, c+1); return true; }
                swapCells(r, c, r, c+1);
            }
            if (r + 1 < ROWS) {
                swapCells(r, c, r+1, c);
                findAllMatches();
                if (countMatched() > 0) { swapCells(r, c, r+1, c); return true; }
                swapCells(r, c, r+1, c);
            }
        }
    }
    return false;
}

function shuffleBoard() {
    var types = [];
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) types.push(grid[r][c]);
    for (var i = types.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = types[i]; types[i] = types[j]; types[j] = tmp;
    }
    var idx = 0;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) grid[r][c] = types[idx++];
    findAllMatches();
    while (countMatched() > 0) { removeMatched(); applyGravity(); findAllMatches(); }
}

// ----------------------------------------------------------------------------------------------
// 消除流程
// ----------------------------------------------------------------------------------------------
function processMatches() {
    if (animating) return;
    animating = true;
    comboCount = 0;
    doMatchStep();
}

function doMatchStep() {
    findAllMatches();
    var n = countMatched();
    if (n > 0) {
        comboCount++;
        score += n * 10 * comboCount;
        removeMatched();
        updateUI();
        applyGravity();
        renderGrid();
        startDelay(0.25, function () { doMatchStep(); });
    } else {
        animating = false;
        comboCount = 0;
        if (!hasValidMoves()) {
            showMsg("无可消除！自动洗牌...");
            startDelay(1.0, function () { shuffleBoard(); renderGrid(); });
        }
    }
}

// ----------------------------------------------------------------------------------------------
// 渲染
// ----------------------------------------------------------------------------------------------
var allSprites = [];

function renderGrid() {
    for (var i = 0; i < allSprites.length; i++) scene.removeNode(allSprites[i]);
    allSprites = [];

    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
            var t = grid[r][c];
            if (t === null || t === undefined) continue;
            var x = OFF_X + c * CELL;
            var y = OFF_Y + r * CELL;

            // 地板
            var floor = new Sprite();
            floor.setTexture(texFloor[((r+c) % 2 === 0) ? 0 : 1]);
            floor.setSize(CELL, CELL);
            floor.setPosition(x, y);
            scene.addNode(floor);
            allSprites.push(floor);

            // 方块
            var tile = new Sprite();
            tile.setTexture(texTile[t]);
            tile.setSize(CELL - 4, CELL - 4);
            tile.setPosition(x + 2, y + 2);
            scene.addNode(tile);
            allSprites.push(tile);
        }
    }

    // 选中高亮
    if (selectedRow >= 0 && selectedCol >= 0) {
        var hl = new Sprite();
        hl.setTexture(texFlash[grid[selectedRow][selectedCol]]);
        hl.setSize(CELL, CELL);
        hl.setPosition(OFF_X + selectedCol * CELL, OFF_Y + selectedRow * CELL);
        scene.addNode(hl);
        allSprites.push(hl);
    }
}

// ----------------------------------------------------------------------------------------------
// UI
// ----------------------------------------------------------------------------------------------
function createUI() {
    // 顶栏背景
    var topBar = new Node();
    topBar.setPosition(0, 0); topBar.setSize(w, TOP_H - 10);
    topBar.setColor(40/255, 20/255, 60/255, 180/255);
    scene.addNode(topBar);

    var title = new Label();
    title.setPosition(0, 8); title.setSize(w, 35);
    title.setColor(0,0,0,0);
    title.setText("开心消消乐");
    title.setTextColor(255, 220, 50, 255);
    title.setFont("font/st.ttf", 26);
    scene.addNode(title);

    scoreLab = new Label();
    scoreLab.setPosition(20, 50); scoreLab.setSize(w/2 - 20, 30);
    scoreLab.setColor(0,0,0,0);
    scoreLab.setText("得分: 0");
    scoreLab.setTextColor(255,255,255,255);
    scoreLab.setFont("font/st.ttf", 20);
    scene.addNode(scoreLab);

    movesLab = new Label();
    movesLab.setPosition(w/2, 50); movesLab.setSize(w/2 - 20, 30);
    movesLab.setColor(0,0,0,0);
    movesLab.setText("步数: 30");
    movesLab.setTextColor(255,200,100,255);
    movesLab.setFont("font/st.ttf", 20);
    scene.addNode(movesLab);

    comboLab = new Label();
    comboLab.setPosition(0, 82); comboLab.setSize(w, 25);
    comboLab.setColor(0,0,0,0);
    comboLab.setText("");
    comboLab.setTextColor(255,100,200,255);
    comboLab.setFont("font/st.ttf", 18);
    scene.addNode(comboLab);

    msgLab = new Label();
    msgLab.setSize(300, 60);
    msgLab.setPosition((w-300)/2, (h-60)/2);
    msgLab.setColor(0,0,0,200/255);
    msgLab.setText("");
    msgLab.setTextColor(255,255,100,255);
    msgLab.setFont("font/st.ttf", 20);
    msgLab.setHide(true);
    scene.addNode(msgLab);

    // 底栏
    var botBar = new Node();
    botBar.setPosition(0, h - BOT_H); botBar.setSize(w, BOT_H);
    botBar.setColor(40/255, 20/255, 60/255, 180/255);
    scene.addNode(botBar);

    var bw = 130; var bh = 45; var by = h - BOT_H + 18;

    var btn1 = new Sprite();
    btn1.setTexture(texButton);
    btn1.setSize(bw, bh); btn1.setPosition(w/2 - bw - 10, by);
    scene.addNode(btn1);

    var lb1 = new Label();
    lb1.setPosition(w/2 - bw - 10, by + 8); lb1.setSize(bw, 30);
    lb1.setColor(0,0,0,0); lb1.setText("重新开始");
    lb1.setTextColor(255,255,255,255); lb1.setFont("font/st.ttf", 18);
    scene.addNode(lb1);

    var btn2 = new Sprite();
    btn2.setTexture(texButton);
    btn2.setSize(bw, bh); btn2.setPosition(w/2 + 10, by);
    scene.addNode(btn2);

    var lb2 = new Label();
    lb2.setPosition(w/2 + 10, by + 8); lb2.setSize(bw, 30);
    lb2.setColor(0,0,0,0); lb2.setText("洗牌");
    lb2.setTextColor(255,255,255,255); lb2.setFont("font/st.ttf", 18);
    scene.addNode(lb2);
}

function updateUI() {
    if (scoreLab) scoreLab.setText("得分: " + score);
    if (movesLab) movesLab.setText("步数: " + moves);
    if (comboCount > 1 && comboLab) comboLab.setText("连击 x" + comboCount + "!");
    else if (comboLab) comboLab.setText("");
}

function showMsg(s) {
    if (msgLab) { msgLab.setText(s); msgLab.setHide(false); msgTimer = 0; }
}

// ----------------------------------------------------------------------------------------------
// 帧回调
// ----------------------------------------------------------------------------------------------
scene.upDate(function(time) {
    msgTimer += time;
    if (msgTimer > 2 && msgLab && !msgLab.isHide()) msgLab.setHide(true);
    if (delayActive) {
        delayTimer += time;
        if (delayTimer >= delayDur) {
            delayActive = false;
            var cb = delayCb; delayCb = null;
            if (cb) cb();
        }
    }
});

// ----------------------------------------------------------------------------------------------
// 点击交互
// ----------------------------------------------------------------------------------------------
scene.onPress(function(tx, ty) {
    if (animating) return;

    var by = h - BOT_H + 18;
    var bw = 130; var bh = 45;

    // 重新开始
    if (ty >= by && ty <= by + bh && tx >= w/2 - bw - 10 && tx <= w/2 - 10) {
        score = 0; moves = 30; selectedRow = -1; selectedCol = -1;
        updateUI(); initGrid(); renderGrid(); return;
    }

    // 洗牌
    if (ty >= by && ty <= by + bh && tx >= w/2 + 10 && tx <= w/2 + 10 + bw) {
        shuffleBoard(); selectedRow = -1; selectedCol = -1;
        renderGrid(); showMsg("洗牌完成！"); return;
    }

    if (moves <= 0) { showMsg("步数用完了！得分: " + score); return; }

    var col = Math.floor((tx - OFF_X) / CELL);
    var row = Math.floor((ty - OFF_Y) / CELL);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
        selectedRow = -1; selectedCol = -1; renderGrid(); return;
    }
    if (grid[row][col] === null) return;

    if (selectedRow === -1) {
        selectedRow = row; selectedCol = col; renderGrid();
    } else {
        var dr = Math.abs(selectedRow - row);
        var dc = Math.abs(selectedCol - col);
        if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
            swapCells(selectedRow, selectedCol, row, col);
            findAllMatches();
            if (countMatched() > 0) {
                moves--; selectedRow = -1; selectedCol = -1;
                renderGrid(); processMatches();
            } else {
                swapCells(selectedRow, selectedCol, row, col);
                selectedRow = -1; selectedCol = -1;
                renderGrid(); showMsg("无法消除！");
            }
        } else if (dr === 0 && dc === 0) {
            selectedRow = -1; selectedCol = -1; renderGrid();
        } else {
            selectedRow = row; selectedCol = col; renderGrid();
        }
    }
});

// ----------------------------------------------------------------------------------------------
// 启动游戏
// ----------------------------------------------------------------------------------------------
initGrid();
createUI();
renderGrid();
game.pushScene(scene);
game.run();