import {
    ALLY_CRYSTAL_X,
    ALLY_TOWER_X,
    ENEMY_CRYSTAL_X,
    ENEMY_TOWER_X,
    VIEW_H,
    VIEW_W,
    WORLD_W,
    clamp,
    createLabel,
    createRect,
    createSprite,
    formatTime,
    placeCenteredLabel,
    textWidth,
    tryRemove,
} from "./utils.js";

const GOLD = [1.0, 0.83, 0.46, 1];
const PALE_GOLD = [1.0, 0.92, 0.72, 1];
const ICE = [0.69, 0.88, 1.0, 1];
const WHITE = [1, 1, 1, 1];
const MUTED = [0.68, 0.75, 0.83, 1];
const ALLY_BLUE = [0.28, 0.66, 1.0, 1];
const ENEMY_RED = [1.0, 0.31, 0.28, 1];
const DARK_TEXT = [0.12, 0.08, 0.04, 1];

export class HUD {
    constructor(game, scene, assets) {
        this.game = game;
        this.scene = scene;
        this.assets = assets;
        this.menuNodes = [];
        this.hudNodes = [];
        this.endNodes = [];
        this.announcementNodes = [];
        this.respawnNodes = [];
        this.minionDots = new Map();
        this.flashAge = 0;
        this.flashDuration = 0;
        this.flashAlpha = 0;
        this.flashColor = [1, 1, 1];
        this.lastHpText = "";
        this.lastMpText = "";
        this.lastTimeText = "";
        this.lastKills = "";
        this.lastObjective = "";
        this.lastRequirement = "";

        this.buildMenu();
        this.buildHud();
        this.buildAnnouncement();
        this.buildRespawn();
        this.buildEnd();

        this.setMenuVisible(true);
        this.setHudVisible(false);
        this.setEndVisible(false);
        this.setAnnouncementVisible(false);
        this.setRespawnVisible(false);
    }

    addToGroup(group, node) {
        group.push(node);
        return node;
    }

    addSprite(group, texture, x, y, w, h, order, color, hidden) {
        const sp = createSprite(this.scene, texture, x, y, w, h, {
            world: false,
            order: order,
            color: color || [1, 1, 1, 1],
            hidden: hidden === true,
        });
        this.addToGroup(group, sp);
        return sp;
    }

    addRect(group, x, y, w, h, color, order, hidden) {
        const sp = createRect(this.scene, x, y, w, h, color, order, false, hidden === true);
        this.addToGroup(group, sp);
        return sp;
    }

    addLabel(group, text, x, y, w, h, size, color, order, font, hidden) {
        const label = createLabel(this.scene, text, x, y, w, h, {
            world: false,
            order: order,
            size: size,
            color: color,
            font: font || "font/ui.ttf",
            hidden: hidden === true,
        });
        this.addToGroup(group, label);
        return label;
    }

    addCenteredLabel(group, text, centerX, y, w, h, size, color, order, font, hidden) {
        const label = this.addLabel(group, text, 0, y, w, h, size, color, order, font, hidden);
        placeCenteredLabel(label, text, centerX, y, size);
        return label;
    }

    setGroupVisible(group, visible) {
        for (let i = 0; i < group.length; i++) {
            group[i].setHide(!visible);
        }
    }

    setMenuVisible(visible) {
        this.setGroupVisible(this.menuNodes, visible);
    }

    setHudVisible(visible) {
        this.setGroupVisible(this.hudNodes, visible);
    }

    setEndVisible(visible) {
        this.setGroupVisible(this.endNodes, visible);
    }

    setAnnouncementVisible(visible) {
        this.setGroupVisible(this.announcementNodes, visible);
    }

    setRespawnVisible(visible) {
        this.setGroupVisible(this.respawnNodes, visible);
    }

    buildMenu() {
        const g = this.menuNodes;
        const cxLeft = 386;
        const cxRight = 952;
        this.addRect(g, 0, 0, VIEW_W, VIEW_H, [0.01, 0.02, 0.04, 0.79], -2000);

        this.addSprite(g, this.assets.panel, 74, 60, 624, 584, -2008);
        this.addSprite(g, this.assets.panel, 716, 60, 490, 584, -2008);

        this.addSprite(g, this.assets.titleCrest, 300, 62, 162, 162, -2011);
        this.addCenteredLabel(g, "王者峡谷", cxLeft, 224, 560, 78, 64, PALE_GOLD, -2014, "font/title.ttf");
        this.addCenteredLabel(g, "2D 王者荣耀风 · 单人 MOBA 对决", cxLeft, 304, 560, 30, 19, ICE, -2014);
        this.addRect(g, 146, 344, 480, 2, [0.9, 0.75, 0.42, 0.52], -2013);

        this.addLabel(g, "操作方式", 128, 360, 220, 26, 18, GOLD, -2014);
        const guide = [
            "WASD / 方向键    自由移动",
            "J / 空格          连续普攻",
            "鼠标左键          移动或锁定敌人",
            "Q / E / R         三个主动技能",
            "目标              推掉防御塔，摧毁水晶",
        ];
        for (let i = 0; i < guide.length; i++) {
            this.addLabel(g, guide[i], 128, 394 + i * 27, 480, 24, 15, [0.88, 0.92, 0.96, 1], -2014);
        }

        const startBtn = this.addSprite(g, this.assets.buttonGold, 266, 558, 240, 66, -2020);
        startBtn.click((type) => {
            if (type === 0) this.game.startFromMenu();
        });
        this.addCenteredLabel(g, "开始对局", cxLeft, 573, 240, 36, 26, DARK_TEXT, -2024, "font/ui.ttf");

        this.addCenteredLabel(g, "英雄 · 星辉剑客", cxRight, 88, 420, 36, 27, PALE_GOLD, -2014);
        this.addSprite(g, this.assets.heroAlly, 892, 134, 120, 140, -2011, [1, 1, 1, 1]);
        this.addRect(g, 820, 286, 264, 28, [0.14, 0.33, 0.58, 0.86], -2012);
        this.addCenteredLabel(g, "战士 / 突进 / 范围爆发", cxRight, 291, 264, 22, 14, ICE, -2014);

        const skills = [
            ["Q", "破军突进", "向前突进，斩击路径上的敌人", [1.0, 0.48, 0.28, 1]],
            ["E", "回旋剑舞", "范围伤害，并减速周围敌人", [0.35, 0.86, 0.8, 1]],
            ["R", "天穹圣裁", "短暂预警后降下高额范围天雷", [0.85, 0.62, 1.0, 1]],
        ];
        for (let i = 0; i < skills.length; i++) {
            const y = 334 + i * 54;
            this.addRect(g, 746, y + 2, 34, 34, [0.07, 0.12, 0.2, 0.95], -2013);
            this.addCenteredLabel(g, skills[i][0], 763, y + 7, 34, 24, 18, skills[i][3], -2015);
            this.addLabel(g, skills[i][1], 792, y - 1, 200, 24, 17, GOLD, -2014);
            this.addLabel(g, skills[i][2], 790, y + 22, 350, 22, 13, MUTED, -2014);
        }

        this.addRect(g, 744, 504, 432, 1, [0.85, 0.74, 0.48, 0.38], -2013);
        this.addLabel(g, "对局提示", 744, 516, 120, 24, 16, GOLD, -2014);
        this.addLabel(g, "尽量跟随兵线推进，利用防御塔掩护，找准时机释放天穹圣裁。", 744, 544, 430, 26, 13, MUTED, -2014);
        this.addLabel(g, "敌方防御塔被摧毁前，敌方水晶处于护盾保护状态。", 744, 570, 430, 26, 13, MUTED, -2014);
        this.addLabel(g, "击败单位会获得经验并升级，靠近己方水晶可快速回复。", 744, 596, 430, 26, 13, MUTED, -2014);

        this.addCenteredLabel(g, "V8Game Engine · 2D MOBA Demo", VIEW_W / 2, 666, 420, 24, 13, [0.52, 0.6, 0.68, 0.9], -2014);
    }

    buildHud() {
        const g = this.hudNodes;

        this.addRect(g, 0, 0, VIEW_W, 94, [0.02, 0.035, 0.065, 0.91], -800);
        this.addRect(g, 0, 92, VIEW_W, 2, [0.92, 0.77, 0.44, 0.62], -802);

        this.addSprite(g, this.assets.minimap, 12, 3, 276, 88, -810);
        this.addSprite(g, this.assets.panel, 494, 5, 292, 82, -810);
        this.addSprite(g, this.assets.panel, 1008, 5, 256, 82, -810);

        this.allyKillLabel = this.addLabel(g, "蓝 0", 516, 29, 76, 28, 19, ALLY_BLUE, -835);
        this.enemyKillLabel = this.addLabel(g, "红 0", 712, 29, 76, 28, 19, ENEMY_RED, -835);
        this.timerLabel = this.addCenteredLabel(g, "00:00", 640, 19, 150, 38, 29, WHITE, -836);
        this.addCenteredLabel(g, "推塔 · 破水晶", 640, 57, 180, 22, 13, MUTED, -835);

        this.enemyTowerLabel = this.addLabel(g, "敌塔 1500/1500", 1026, 13, 220, 22, 14, [1.0, 0.66, 0.61, 1], -835);
        this.enemyCrystalLabel = this.addLabel(g, "敌水晶 护盾保护中", 1026, 34, 220, 22, 14, [1.0, 0.82, 0.58, 1], -835);
        this.allyObjectiveLabel = this.addLabel(g, "我方塔 1500  水晶 2000", 1026, 55, 230, 22, 12, [0.68, 0.85, 1.0, 1], -835);

        // Hero status panel.
        this.addSprite(g, this.assets.panel, 14, 594, 360, 114, -810);
        this.addSprite(g, this.assets.portraitAlly, 25, 611, 78, 78, -820);
        this.playerNameLabel = this.addLabel(g, "星辉剑客  Lv.1", 116, 605, 230, 26, 18, PALE_GOLD, -835);
        this.addRect(g, 116, 634, 238, 19, [0.01, 0.015, 0.025, 0.88], -815);
        this.hpFill = this.addRect(g, 117, 635, 236, 17, [0.28, 0.84, 0.45, 0.96], -818);
        this.hpText = this.addCenteredLabel(g, "1100 / 1100", 235, 636, 236, 18, 13, WHITE, -836);

        this.addRect(g, 116, 658, 238, 13, [0.01, 0.015, 0.025, 0.88], -815);
        this.mpFill = this.addRect(g, 117, 659, 236, 11, [0.2, 0.58, 1.0, 0.97], -818);
        this.mpText = this.addCenteredLabel(g, "320 / 320", 235, 656, 236, 16, 11, [0.86, 0.94, 1, 1], -836);

        this.addRect(g, 116, 676, 238, 7, [0.01, 0.015, 0.025, 0.9], -815);
        this.xpFill = this.addRect(g, 117, 677, 236, 5, [0.95, 0.76, 0.32, 0.97], -818);
        this.playerStatsLabel = this.addLabel(g, "攻击 82  移速 265", 116, 687, 240, 18, 12, MUTED, -835);

        // Compact control strip.
        this.addRect(g, 390, 678, 510, 26, [0.015, 0.025, 0.045, 0.62], -805);
        this.addCenteredLabel(g, "WASD 移动 · 左键寻路/选敌 · J/空格 普攻 · Q E R 技能", 645, 681, 500, 22, 13, [0.82, 0.88, 0.94, 0.95], -835);

        this.buildSkillButton(g, "atk", 1180, 612, 78, this.assets.iconAtk, "J", "普攻", () => {
            this.game.basicAttack(true);
        });
        this.buildSkillButton(g, "q", 898, 632, 64, this.assets.iconQ, "Q", "突进", () => {
            this.game.castSkill("q");
        });
        this.buildSkillButton(g, "e", 982, 624, 68, this.assets.iconE, "E", "剑舞", () => {
            this.game.castSkill("e");
        });
        this.buildSkillButton(g, "r", 1070, 612, 76, this.assets.iconR, "R", "天裁", () => {
            this.game.castSkill("r");
        });

        // Minimap markers.
        this.allyCrystalDot = this.addRect(g, 0, 0, 13, 13, [0.25, 0.65, 1.0, 1.0], -830);
        this.allyTowerDot = this.addRect(g, 0, 0, 10, 10, [0.25, 0.72, 1.0, 1.0], -830);
        this.enemyTowerDot = this.addRect(g, 0, 0, 10, 10, [1.0, 0.3, 0.27, 1.0], -830);
        this.enemyCrystalDot = this.addRect(g, 0, 0, 13, 13, [1.0, 0.3, 0.27, 1.0], -830);
        this.allyHeroDot = this.addRect(g, 0, 0, 9, 9, [0.62, 0.94, 1.0, 1.0], -832);
        this.enemyHeroDot = this.addRect(g, 0, 0, 9, 9, [1.0, 0.73, 0.48, 1.0], -832);
        this.placeMiniNode(this.allyCrystalDot, ALLY_CRYSTAL_X, 540, 13, 13);
        this.placeMiniNode(this.allyTowerDot, ALLY_TOWER_X, 535, 10, 10);
        this.placeMiniNode(this.enemyTowerDot, ENEMY_TOWER_X, 535, 10, 10);
        this.placeMiniNode(this.enemyCrystalDot, ENEMY_CRYSTAL_X, 540, 13, 13);

        // Screen flash overlay.
        this.flashNode = createRect(
            this.scene,
            0,
            0,
            VIEW_W,
            VIEW_H,
            [1, 1, 1, 0],
            -1880,
            false,
            true
        );
    }

    buildSkillButton(group, key, x, y, size, texture, keyText, caption, callback) {
        const icon = this.addSprite(group, texture, x, y, size, size, -910);
        icon.click((type) => {
            if (type === 0) callback();
        });

        const badgeW = 23;
        const badgeH = 20;
        this.addRect(group, x + 3, y + 2, badgeW, badgeH, [0.98, 0.82, 0.44, 0.98], -918);
        this.addCenteredLabel(group, keyText, x + 3 + badgeW / 2, y + 3, badgeW, 18, 13, DARK_TEXT, -930);

        this.addRect(group, x, y + size - 19, size, 19, [0.015, 0.025, 0.04, 0.82], -916);
        this.addCenteredLabel(group, caption, x + size / 2, y + size - 18, size, 18, 13, PALE_GOLD, -930);

        const cdLabel = this.addCenteredLabel(group, "", x + size / 2, y + Math.floor(size * 0.28), size, 30, 22, WHITE, -932, "font/ui.ttf", true);
        this.skillButtons = this.skillButtons || {};
        this.skillButtons[key] = {
            icon: icon,
            cdLabel: cdLabel,
            size: size,
            x: x,
            y: y,
        };
    }

    buildAnnouncement() {
        const g = this.announcementNodes;
        this.announcementPanel = this.addRect(g, 398, 108, 484, 48, [0.035, 0.06, 0.105, 0.88], -1205);
        this.addRect(g, 398, 108, 484, 2, [0.95, 0.78, 0.42, 0.8], -1207);
        this.addRect(g, 398, 154, 484, 2, [0.95, 0.78, 0.42, 0.4], -1207);
        this.announcementLabel = this.addCenteredLabel(g, "", 640, 119, 456, 28, 20, PALE_GOLD, -1210);
    }

    buildRespawn() {
        const g = this.respawnNodes;
        this.addRect(g, 458, 302, 364, 92, [0.025, 0.035, 0.06, 0.9], -1505);
        this.addRect(g, 458, 302, 364, 3, [0.9, 0.28, 0.28, 0.85], -1507);
        this.addRect(g, 458, 391, 364, 3, [0.9, 0.28, 0.28, 0.4], -1507);
        this.respawnTitle = this.addCenteredLabel(g, "阵亡 · 6 秒后复活", 640, 317, 340, 34, 25, [1.0, 0.58, 0.52, 1], -1510);
        this.addCenteredLabel(g, "灵魂正在回归己方水晶", 640, 355, 340, 24, 14, MUTED, -1510);
    }

    buildEnd() {
        const g = this.endNodes;
        this.addRect(g, 0, 0, VIEW_W, VIEW_H, [0.006, 0.012, 0.022, 0.82], -2100);
        this.addSprite(g, this.assets.panel, 346, 136, 588, 452, -2105);
        this.endTitle = this.addCenteredLabel(g, "胜利", 640, 166, 420, 84, 64, PALE_GOLD, -2112, "font/title.ttf");
        this.endSubtitle = this.addCenteredLabel(g, "敌方水晶已被摧毁", 640, 256, 480, 34, 21, ICE, -2112);
        this.addRect(g, 444, 302, 392, 2, [0.92, 0.77, 0.44, 0.55], -2110);
        this.endStats1 = this.addCenteredLabel(g, "", 640, 322, 460, 28, 18, WHITE, -2112);
        this.endStats2 = this.addCenteredLabel(g, "", 640, 353, 460, 28, 18, WHITE, -2112);
        this.endStats3 = this.addCenteredLabel(g, "", 640, 384, 460, 28, 18, GOLD, -2112);

        const restartBtn = this.addSprite(g, this.assets.buttonGold, 520, 444, 240, 66, -2120);
        restartBtn.click((type) => {
            if (type === 0) this.game.restartFromEnd();
        });
        this.addCenteredLabel(g, "再来一局", 640, 460, 240, 36, 25, DARK_TEXT, -2124);
        this.addCenteredLabel(g, "按 Enter 也可以重新开始", 640, 530, 360, 24, 14, MUTED, -2112);
    }

    placeMiniNode(node, worldX, worldY, w, h) {
        const x = 42 + clamp(worldX / WORLD_W, 0, 1) * 216;
        const y = 50 + (worldY - 540) * 0.045;
        node.setSize(w, h);
        node.setPosition(Math.round(x - w / 2), Math.round(y - h / 2));
    }

    showPlaying() {
        this.setMenuVisible(false);
        this.setEndVisible(false);
        this.setHudVisible(true);
        this.clearMinionDots();
    }

    clearMinionDots() {
        this.minionDots.forEach((dot) => {
            tryRemove(this.scene, dot);
        });
        this.minionDots.clear();
    }

    showEnd(win, stats) {
        this.setRespawnVisible(false);
        this.endTitle.setText(win ? "胜利" : "失败");
        this.endTitle.setTextColor(win ? PALE_GOLD[0] : 1.0, win ? PALE_GOLD[1] : 0.58, win ? PALE_GOLD[2] : 0.52, 1);
        this.endSubtitle.setText(win ? "敌方水晶已被摧毁，峡谷归于蓝方" : "我方水晶已被摧毁，红方赢得本局");
        this.endStats1.setText("对局用时  " + formatTime(stats.time) + "    等级  Lv." + stats.level);
        this.endStats2.setText("击败英雄  " + stats.kills + "    补刀  " + stats.cs);
        this.endStats3.setText(win ? "水晶已击破 · 蓝方胜利" : "水晶失守 · 调整走位再来一局");
        this.setEndVisible(true);
    }

    flash(color, alpha, duration) {
        this.flashColor = color;
        this.flashAlpha = alpha;
        this.flashAge = 0;
        this.flashDuration = duration || 0.3;
        this.flashNode.setColor(color[0], color[1], color[2], alpha);
        this.flashNode.setHide(false);
    }

    updateButton(btnKey, cooldown, manaOk, alive) {
        const button = this.skillButtons[btnKey];
        if (!button) return;
        let color = [1, 1, 1, 1];
        if (!alive) {
            color = [0.24, 0.25, 0.3, 0.62];
        } else if (cooldown > 0.02) {
            color = [0.24, 0.27, 0.36, 0.86];
        } else if (!manaOk) {
            color = [0.38, 0.42, 0.58, 0.78];
        }
        button.icon.setColor(color[0], color[1], color[2], color[3]);
        if (cooldown > 0.02) {
            button.cdLabel.setText(cooldown >= 1 ? String(Math.ceil(cooldown)) : cooldown.toFixed(1));
            button.cdLabel.setHide(false);
        } else {
            button.cdLabel.setHide(true);
        }
    }

    update(dt) {
        if (this.flashAge < this.flashDuration) {
            this.flashAge += dt;
            const p = clamp(this.flashAge / this.flashDuration, 0, 1);
            this.flashNode.setColor(this.flashColor[0], this.flashColor[1], this.flashColor[2], this.flashAlpha * Math.pow(1 - p, 1.4));
            if (p >= 1) this.flashNode.setHide(true);
        }

        const gameState = this.game.state;
        if (gameState !== "playing" && gameState !== "ending") return;

        const player = this.game.player;
        const allyTower = this.game.allyTower;
        const enemyTower = this.game.enemyTower;
        const allyCrystal = this.game.allyCrystal;
        const enemyCrystal = this.game.enemyCrystal;

        this.updatePlayerPanel(player);
        this.updateMatchInfo(allyTower, enemyTower, allyCrystal, enemyCrystal);
        this.updateMinimap();
        this.updateAnnouncement(dt);
        this.updateRespawn(player);
    }

    updatePlayerPanel(player) {
        const hpRatio = clamp(player.hp / player.maxHp, 0, 1);
        const mpRatio = clamp(player.mp / player.maxMp, 0, 1);
        const xpRatio = clamp(player.xp / player.xpNext, 0, 1);
        this.hpFill.setSize(Math.max(0.1, 236 * hpRatio), 17);
        this.mpFill.setSize(Math.max(0.1, 236 * mpRatio), 11);
        this.xpFill.setSize(Math.max(0.1, 236 * xpRatio), 5);
        if (hpRatio < 0.3) {
            this.hpFill.setColor(0.95, 0.26, 0.22, 1);
        } else {
            this.hpFill.setColor(0.28, 0.84, 0.45, 0.97);
        }
        const hpText = Math.ceil(player.hp) + " / " + Math.round(player.maxHp);
        if (hpText !== this.lastHpText) {
            this.lastHpText = hpText;
            this.hpText.setText(hpText);
        }
        const mpText = Math.ceil(player.mp) + " / " + Math.round(player.maxMp);
        if (mpText !== this.lastMpText) {
            this.lastMpText = mpText;
            this.mpText.setText(mpText);
        }
        this.playerNameLabel.setText("星辉剑客  Lv." + player.level);
        this.playerStatsLabel.setText("攻击 " + Math.round(player.attackDamage) + "  移速 " + Math.round(player.moveSpeed) + "  补刀 " + this.game.allyCs);

        this.updateButton("atk", 0, true, player.alive);
        this.updateButton("q", player.skills.q.cd, player.mp >= player.skills.q.manaCost, player.alive);
        this.updateButton("e", player.skills.e.cd, player.mp >= player.skills.e.manaCost, player.alive);
        this.updateButton("r", player.skills.r.cd, player.mp >= player.skills.r.manaCost, player.alive);
    }

    updateMatchInfo(allyTower, enemyTower, allyCrystal, enemyCrystal) {
        const timeText = formatTime(this.game.elapsed);
        if (timeText !== this.lastTimeText) {
            this.lastTimeText = timeText;
            this.timerLabel.setText(timeText);
        }
        const killsText = this.game.allyKills + ":" + this.game.enemyKills;
        if (killsText !== this.lastKills) {
            this.lastKills = killsText;
            this.allyKillLabel.setText("蓝 " + this.game.allyKills);
            this.enemyKillLabel.setText("红 " + this.game.enemyKills);
        }

        const enemyTowerText = enemyTower.alive
            ? "敌塔 " + Math.ceil(enemyTower.hp) + "/" + enemyTower.maxHp
            : "敌塔 已摧毁";
        const enemyCrystalText = !enemyCrystal.alive
            ? "敌水晶 已摧毁"
            : (enemyCrystal.protected
                ? "敌水晶 护盾保护中"
                : "敌水晶 " + Math.ceil(enemyCrystal.hp) + "/" + enemyCrystal.maxHp);
        const allyText = "我方塔 " + (allyTower.alive ? Math.ceil(allyTower.hp) : 0)
            + "  水晶 " + (allyCrystal.alive ? Math.ceil(allyCrystal.hp) : 0);
        const objectiveText = enemyTowerText + "|" + enemyCrystalText + "|" + allyText;
        if (objectiveText !== this.lastObjective) {
            this.lastObjective = objectiveText;
            this.enemyTowerLabel.setText(enemyTowerText);
            this.enemyTowerLabel.setTextColor(
                enemyTower.alive ? 1.0 : 0.58,
                enemyTower.alive ? 0.66 : 0.64,
                enemyTower.alive ? 0.61 : 0.7,
                1
            );
            this.enemyCrystalLabel.setText(enemyCrystalText);
            this.enemyCrystalLabel.setTextColor(
                enemyCrystal.protected ? 1.0 : 0.48,
                enemyCrystal.protected ? 0.82 : 0.86,
                enemyCrystal.protected ? 0.58 : 1.0,
                1
            );
            this.allyObjectiveLabel.setText(allyText);
        }
    }

    updateMinimap() {
        const allyCrystal = this.game.allyCrystal;
        const enemyCrystal = this.game.enemyCrystal;
        const allyTower = this.game.allyTower;
        const enemyTower = this.game.enemyTower;
        this.setDotColor(this.allyCrystalDot, allyCrystal.alive ? [0.25, 0.65, 1.0] : [0.28, 0.32, 0.36], allyCrystal.alive ? 1 : 0.6);
        this.setDotColor(this.enemyCrystalDot, enemyCrystal.alive ? [1.0, 0.3, 0.27] : [0.34, 0.29, 0.29], enemyCrystal.alive ? 1 : 0.6);
        this.setDotColor(this.allyTowerDot, allyTower.alive ? [0.25, 0.72, 1.0] : [0.28, 0.32, 0.36], allyTower.alive ? 1 : 0.55);
        this.setDotColor(this.enemyTowerDot, enemyTower.alive ? [1.0, 0.3, 0.27] : [0.34, 0.29, 0.29], enemyTower.alive ? 1 : 0.55);

        const player = this.game.player;
        const enemy = this.game.enemyHero;
        this.placeMiniNode(this.allyHeroDot, player.x, player.y, 9, 9);
        this.allyHeroDot.setHide(!player.alive);
        this.placeMiniNode(this.enemyHeroDot, enemy.x, enemy.y, 9, 9);
        this.enemyHeroDot.setHide(!enemy.alive);

        const minions = this.game.minions;
        const activeIds = {};
        for (let i = 0; i < minions.length; i++) {
            const m = minions[i];
            if (!m.alive) continue;
            activeIds[m.uid] = true;
            let dot = this.minionDots.get(m.uid);
            if (!dot) {
                dot = createRect(this.scene, 0, 0, 5, 5, m.team === "ally" ? [0.45, 0.82, 1.0, 0.95] : [1.0, 0.45, 0.38, 0.95], -828, false, false);
                this.hudNodes.push(dot);
                this.minionDots.set(m.uid, dot);
            }
            this.placeMiniNode(dot, m.x, m.y, 5, 5);
            dot.setHide(false);
        }
        this.minionDots.forEach((dot, uid) => {
            if (!activeIds[uid]) dot.setHide(true);
        });
    }

    setDotColor(node, color, alpha) {
        node.setColor(color[0], color[1], color[2], alpha);
    }

    updateAnnouncement(dt) {
        const ann = this.game.announcement;
        if (!ann || ann.time <= 0) {
            if (!this.announcementHidden) {
                this.announcementHidden = true;
                this.setAnnouncementVisible(false);
            }
            return;
        }
        this.announcementHidden = false;
        this.setAnnouncementVisible(true);
        const text = ann.text;
        if (text !== this.lastAnnouncementText) {
            this.lastAnnouncementText = text;
            placeCenteredLabel(this.announcementLabel, text, 640, 119, 20);
        }
        const fadeIn = clamp((ann.max - ann.time) / 0.18, 0, 1);
        const fadeOut = clamp(ann.time / 0.34, 0, 1);
        const alpha = Math.min(fadeIn, fadeOut);
        this.announcementPanel.setColor(0.035, 0.06, 0.105, 0.88 * alpha);
        this.announcementLabel.setTextColor(PALE_GOLD[0], PALE_GOLD[1], PALE_GOLD[2], alpha);
    }

    updateRespawn(player) {
        if (player.alive) {
            if (!this.respawnHidden) {
                this.respawnHidden = true;
                this.setRespawnVisible(false);
            }
            return;
        }
        this.respawnHidden = false;
        this.setRespawnVisible(true);
        const sec = Math.max(0, player.respawnTimer);
        const text = "阵亡 · " + sec.toFixed(1) + " 秒后复活";
        this.respawnTitle.setText(text);
    }
}
