import { EffectsManager } from "./effects.js";
import { HUD } from "./hud.js";
import {
    ALLY_CRYSTAL_X,
    ALLY_TOWER_X,
    ENEMY_CRYSTAL_X,
    ENEMY_TOWER_X,
    LANE_MAX_Y,
    LANE_MIN_Y,
    LANE_Y,
    VIEW_H,
    VIEW_W,
    WORLD_H,
    WORLD_W,
    clamp,
    createLabel,
    createRect,
    createSprite,
    dist,
    distNodes,
    normalize,
    placeCenteredLabel,
    pointToSegmentDistance,
    tryRemove,
} from "./utils.js";

const TEAM_COLOR = {
    ally: [0.36, 0.82, 1.0],
    enemy: [1.0, 0.34, 0.28],
};

const SKILL_NAMES = {
    q: "破军突进",
    e: "回旋剑舞",
    r: "天穹圣裁",
};

export class WangzheGame {
    constructor(options) {
        this.assets = options.assets;
        this.audio = options.audio;
        this.store = options.store;
        this.onRestart = options.onRestart;

        this.scene = new Scene();
        this.scene.setColor(0.015, 0.028, 0.045, 1);

        this.state = "menu";
        this.elapsed = 0;
        this.frameTime = 0;
        this.endingTimer = 0;
        this.winner = null;
        this.announcement = null;
        this.announcementHidden = true;

        this.allyKills = 0;
        this.enemyKills = 0;
        this.allyCs = 0;
        this.waveTimer = 0;
        this.waveInterval = 16;
        this.minionSerial = 0;
        this.entitySerial = 0;
        this.shieldNoticeCooldown = 0;

        this.minions = [];
        this.pendingStrikes = [];
        this.keys = {};
        this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2 };
        this.moveTarget = null;
        this.attackTarget = null;
        this.attackMove = null;
        this.cam = { x: 1600, y: WORLD_H / 2 };
        this.shakeTime = 0;
        this.shakeDuration = 0.01;
        this.shakeMagnitude = 0;
        this.walkClock = 0;

        this.background = createSprite(
            this.scene,
            this.assets.arena,
            0,
            0,
            WORLD_W,
            WORLD_H,
            { world: true, order: 100, color: [1, 1, 1, 1] }
        );

        this.effects = new EffectsManager(this.scene, this.assets);
        this.moveMarker = createSprite(
            this.scene,
            this.assets.target,
            0,
            0,
            42,
            42,
            { world: true, order: 18, color: [0.5, 0.92, 1.0, 0.76], hidden: true }
        );

        this.createStructures();
        this.createHeroes();
        this.hud = new HUD(this, this.scene, this.assets);

        this.bindInput();
        this.scene.upDate((dt) => this.update(dt));
        this.scene.setCameraPosition(this.cam.x, this.cam.y);

        game.pushScene(this.scene);
        if (this.audio) this.audio.startMusic(false);
    }

    // ------------------------------------------------------------------
    // World construction
    // ------------------------------------------------------------------

    createStructures() {
        this.allyCrystal = this.createStructure("crystal", "ally", ALLY_CRYSTAL_X, 545);
        this.allyTower = this.createStructure("tower", "ally", ALLY_TOWER_X, 537);
        this.enemyTower = this.createStructure("tower", "enemy", ENEMY_TOWER_X, 537);
        this.enemyCrystal = this.createStructure("crystal", "enemy", ENEMY_CRYSTAL_X, 545);
        this.structures = [this.allyCrystal, this.allyTower, this.enemyTower, this.enemyCrystal];
    }

    createStructure(kind, team, x, y) {
        const isTower = kind === "tower";
        const isAlly = team === "ally";
        const texture = isTower
            ? (isAlly ? this.assets.towerAlly : this.assets.towerEnemy)
            : (isAlly ? this.assets.crystalAlly : this.assets.crystalEnemy);
        const imgW = isTower ? 122 : 132;
        const imgH = isTower ? 170 : 154;
        const radius = isTower ? 43 : 55;
        const maxHp = isTower ? 1500 : 2000;
        const barW = isTower ? 112 : 126;

        const body = createSprite(this.scene, texture, 0, 0, imgW, imgH, {
            world: true,
            order: 8,
            color: [1, 1, 1, 1],
        });
        const hpBg = createRect(this.scene, 0, 0, barW, 10, [0.01, 0.018, 0.028, 0.88], -30, true);
        const hpFill = createRect(
            this.scene,
            0,
            0,
            barW - 2,
            8,
            isAlly ? [0.26, 0.72, 1.0, 1] : [1.0, 0.3, 0.27, 1],
            -31,
            true
        );
        const nameText = isTower
            ? (isAlly ? "蓝方外塔" : "红方外塔")
            : (isAlly ? "蓝方水晶" : "红方水晶");
        const nameLabel = createLabel(this.scene, nameText, 0, 0, 170, 24, {
            world: true,
            order: -32,
            size: 14,
            color: isAlly ? [0.72, 0.9, 1.0, 0.95] : [1.0, 0.73, 0.68, 0.95],
        });

        const entity = {
            uid: ++this.entitySerial,
            kind: kind,
            team: team,
            isStructure: true,
            x: x,
            y: y,
            radius: radius,
            imgW: imgW,
            imgH: imgH,
            barW: barW,
            body: body,
            hpBg: hpBg,
            hpFill: hpFill,
            nameLabel: nameLabel,
            nameBase: nameText,
            displayName: nameText,
            hp: maxHp,
            maxHp: maxHp,
            alive: true,
            protected: kind === "crystal",
            attackRange: isTower ? 345 : 0,
            attackDamage: isTower ? 62 : 0,
            attackInterval: isTower ? 1.0 : 0,
            attackCd: 0,
            ranged: isTower,
            facing: isAlly ? 1 : -1,
        };
        this.placeEntityBody(entity, 0);
        return entity;
    }

    createHeroes() {
        this.player = this.createHero("ally", 475, 565);
        this.enemyHero = this.createHero("enemy", 2725, 565);
        this.heroes = [this.player, this.enemyHero];
    }

    createHero(team, x, y) {
        const isAlly = team === "ally";
        const body = createSprite(
            this.scene,
            isAlly ? this.assets.heroAlly : this.assets.heroEnemy,
            0,
            0,
            96,
            112,
            { world: true, order: 0, color: [1, 1, 1, 1] }
        );
        const hpBg = createRect(this.scene, 0, 0, 86, 9, [0.01, 0.018, 0.028, 0.9], -30, true);
        const hpFill = createRect(
            this.scene,
            0,
            0,
            84,
            7,
            isAlly ? [0.26, 0.89, 0.42, 1] : [1.0, 0.31, 0.27, 1],
            -31,
            true
        );
        const nameLabel = createLabel(
            this.scene,
            isAlly ? "星辉剑客 Lv.1" : "暗影武者 Lv.1",
            0,
            0,
            180,
            24,
            {
                world: true,
                order: -32,
                size: 14,
                color: isAlly ? [0.75, 0.91, 1.0, 0.96] : [1.0, 0.72, 0.66, 0.96],
            }
        );

        const hero = {
            uid: ++this.entitySerial,
            kind: "hero",
            team: team,
            x: x,
            y: y,
            homeX: x,
            homeY: y,
            radius: 32,
            imgW: 96,
            imgH: 112,
            barW: 86,
            body: body,
            hpBg: hpBg,
            hpFill: hpFill,
            nameLabel: nameLabel,
            nameBase: isAlly ? "星辉剑客" : "暗影武者",
            alive: true,
            baseHp: isAlly ? 1100 : 1180,
            baseMp: isAlly ? 320 : 310,
            baseAttack: isAlly ? 82 : 76,
            maxHp: isAlly ? 1100 : 1180,
            hp: isAlly ? 1100 : 1180,
            maxMp: isAlly ? 320 : 310,
            mp: isAlly ? 320 : 310,
            level: 1,
            xp: 0,
            xpNext: 100,
            attackDamage: isAlly ? 82 : 76,
            moveSpeed: isAlly ? 268 : 232,
            attackRange: isAlly ? 168 : 158,
            attackInterval: isAlly ? 0.56 : 0.66,
            attackCd: 0,
            attackAnim: 0,
            facing: isAlly ? 1 : -1,
            lastDir: { x: isAlly ? 1 : -1, y: 0 },
            isMoving: false,
            slowTimer: 0,
            slowFactor: 1,
            invuln: 1.6,
            combatTimer: 0,
            respawnTimer: 0,
            retreating: false,
            aiCastLock: 0,
            skills: {
                q: { cd: 0, maxCd: isAlly ? 5.5 : 6.5, manaCost: 40 },
                e: { cd: 0, maxCd: isAlly ? 8.0 : 9.5, manaCost: 55 },
                r: { cd: 0, maxCd: isAlly ? 24.0 : 27.0, manaCost: isAlly ? 95 : 90 },
            },
        };
        this.placeEntityBody(hero, 0);
        return hero;
    }

    createMinion(team, x, y, ranged, laneOffset) {
        const isAlly = team === "ally";
        let texture;
        if (isAlly) texture = ranged ? this.assets.minionAllyRanged : this.assets.minionAlly;
        else texture = ranged ? this.assets.minionEnemyRanged : this.assets.minionEnemy;

        const imgW = 44;
        const imgH = 54;
        const maxHp = ranged ? 120 : 170;
        const barW = 42;
        const body = createSprite(this.scene, texture, 0, 0, imgW, imgH, {
            world: true,
            order: 4,
            color: [1, 1, 1, 1],
        });
        const hpBg = createRect(this.scene, 0, 0, barW, 6, [0.01, 0.018, 0.028, 0.88], -28, true);
        const hpFill = createRect(
            this.scene,
            0,
            0,
            barW - 2,
            4,
            isAlly ? [0.27, 0.85, 0.45, 1] : [1.0, 0.33, 0.28, 1],
            -29,
            true
        );
        const minion = {
            uid: ++this.minionSerial,
            kind: "minion",
            team: team,
            x: x,
            y: y,
            homeY: LANE_Y + laneOffset,
            radius: ranged ? 17 : 20,
            imgW: imgW,
            imgH: imgH,
            barW: barW,
            body: body,
            hpBg: hpBg,
            hpFill: hpFill,
            hp: maxHp,
            maxHp: maxHp,
            alive: true,
            ranged: ranged,
            attackRange: ranged ? 190 : 58,
            attackDamage: ranged ? 27 : 22,
            attackInterval: ranged ? 1.15 : 0.95,
            attackCd: 0.15 + Math.random() * 0.25,
            attackAnim: 0,
            moveSpeed: ranged ? 102 : 108,
            facing: isAlly ? 1 : -1,
            slowTimer: 0,
            slowFactor: 1,
            nodesRemoved: false,
        };
        this.placeEntityBody(minion, 0);
        this.minions.push(minion);
        return minion;
    }

    spawnWave() {
        const offsets = [-34, -10, 16, 40];
        for (let i = 0; i < offsets.length; i++) {
            const ranged = i >= 2;
            this.createMinion("ally", 245, LANE_Y + offsets[i], ranged, offsets[i]);
            this.createMinion("enemy", WORLD_W - 245, LANE_Y + offsets[i], ranged, offsets[i]);
        }
    }

    // ------------------------------------------------------------------
    // Match lifecycle
    // ------------------------------------------------------------------

    startFromMenu() {
        if (this.state !== "menu") return;
        if (this.audio) this.audio.play("click");
        this.beginMatch();
    }

    beginMatch() {
        this.effects.clear();
        this.removeAllMinions();
        this.minions.length = 0;
        this.pendingStrikes.length = 0;
        this.elapsed = 0;
        this.allyKills = 0;
        this.enemyKills = 0;
        this.allyCs = 0;
        this.waveTimer = 0;
        this.shieldNoticeCooldown = 0;
        this.shakeTime = 0;
        this.moveTarget = null;
        this.attackTarget = null;
        this.attackMove = null;
        this.winner = null;
        this.announcement = null;
        this.announcementHidden = true;

        this.resetStructure(this.allyCrystal, ALLY_CRYSTAL_X, 545);
        this.resetStructure(this.allyTower, ALLY_TOWER_X, 537);
        this.resetStructure(this.enemyTower, ENEMY_TOWER_X, 537);
        this.resetStructure(this.enemyCrystal, ENEMY_CRYSTAL_X, 545);
        this.resetHero(this.player, 475, 565);
        this.resetHero(this.enemyHero, 2725, 565);

        this.state = "playing";
        this.hud.showPlaying();
        if (this.audio) this.audio.startMusic(true);

        this.spawnWave();
        this.snapCameraToPlayer();
        this.announce("对局开始 · 摧毁敌方水晶", 2.5);
        this.hud.flash([0.68, 0.86, 1.0], 0.32, 0.5);
        this.updateEntityVisuals();
    }

    resetStructure(entity, x, y) {
        entity.x = x;
        entity.y = y;
        entity.hp = entity.maxHp;
        entity.alive = true;
        entity.protected = entity.kind === "crystal";
        entity.attackCd = 0;
        entity.body.setHide(false);
        entity.body.setColor(1, 1, 1, 1);
        entity.hpBg.setHide(false);
        entity.hpFill.setHide(false);
        entity.nameLabel.setHide(false);
        entity.nameLabel.setText(entity.nameBase);
        entity.displayName = entity.nameBase;
        entity.nameLabel.setTextColor(
            entity.team === "ally" ? 0.72 : 1.0,
            entity.team === "ally" ? 0.9 : 0.73,
            entity.team === "ally" ? 1.0 : 0.68,
            0.96
        );
    }

    resetHero(hero, x, y) {
        hero.x = x;
        hero.y = y;
        hero.homeX = x;
        hero.homeY = y;
        hero.level = 1;
        hero.xp = 0;
        hero.xpNext = 100;
        hero.maxHp = hero.baseHp;
        hero.hp = hero.maxHp;
        hero.maxMp = hero.baseMp;
        hero.mp = hero.maxMp;
        hero.attackDamage = hero.baseAttack;
        hero.attackCd = 0;
        hero.attackAnim = 0;
        hero.alive = true;
        hero.respawnTimer = 0;
        hero.slowTimer = 0;
        hero.slowFactor = 1;
        hero.invuln = 1.7;
        hero.combatTimer = 0;
        hero.isMoving = false;
        hero.facing = hero.team === "ally" ? 1 : -1;
        hero.lastDir = { x: hero.facing, y: 0 };
        hero.retreating = false;
        hero.aiCastLock = 0;
        hero.skills.q.cd = 0;
        hero.skills.e.cd = 0;
        hero.skills.r.cd = 0;
        hero.body.setHide(false);
        hero.body.setColor(1, 1, 1, 1);
        hero.body.setRotate(0);
        hero.hpBg.setHide(false);
        hero.hpFill.setHide(false);
        hero.nameLabel.setHide(false);
        hero.nameLabel.setText(hero.nameBase + " Lv.1");
    }

    restartFromEnd() {
        if (this.state !== "ended") return;
        if (this.audio) this.audio.play("click");
        if (this.onRestart) this.onRestart();
    }

    removeAllMinions() {
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            tryRemove(this.scene, m.body);
            tryRemove(this.scene, m.hpBg);
            tryRemove(this.scene, m.hpFill);
        }
    }

    // ------------------------------------------------------------------
    // Input
    // ------------------------------------------------------------------

    bindInput() {
        game.setKeyCallBack((key, action) => {
            this.keys[key] = action !== 0;
            if (action !== 1) return;

            if (this.state === "menu") {
                if (key === 13 || key === 32) {
                    this.startFromMenu();
                }
                return;
            }
            if (this.state === "ended") {
                if (key === 13) this.restartFromEnd();
                return;
            }
            if (this.state !== "playing") return;

            if (key === 81) this.castSkill("q");
            else if (key === 69) this.castSkill("e");
            else if (key === 82) this.castSkill("r");
            else if (key === 74 || key === 32) this.basicAttack(true);
        });

        this.scene.onMove((x, y) => {
            this.mouse.x = x;
            this.mouse.y = y;
        });

        this.scene.onPress((screenX, screenY, button) => {
            if (this.state !== "playing") return;
            const worldPos = this.screenToWorld(screenX, screenY);
            if (worldPos.x < 0 || worldPos.x > WORLD_W || worldPos.y < 0 || worldPos.y > WORLD_H) return;

            if (button === 1) {
                this.attackMove = { x: worldPos.x, y: worldPos.y };
                this.moveTarget = null;
                this.attackTarget = null;
                return;
            }

            const clickedEnemy = this.findEnemyNearPoint("ally", worldPos.x, worldPos.y, 58);
            if (clickedEnemy) {
                this.attackTarget = clickedEnemy;
                this.moveTarget = null;
                this.attackMove = null;
            } else {
                this.moveTarget = { x: worldPos.x, y: worldPos.y };
                this.attackTarget = null;
                this.attackMove = null;
            }
        });
    }

    screenToWorld(screenX, screenY) {
        return {
            x: screenX + this.cam.x - VIEW_W / 2,
            y: screenY + this.cam.y - VIEW_H / 2,
        };
    }

    // ------------------------------------------------------------------
    // Main update
    // ------------------------------------------------------------------

    update(rawDt) {
        const dt = clamp(rawDt, 0, 0.05);
        this.frameTime += dt;
        this.walkClock += dt;

        if (this.state === "menu") {
            this.cam.x = 1600 + Math.sin(this.frameTime * 0.18) * 340;
            this.cam.y = WORLD_H / 2;
            this.scene.setCameraPosition(Math.round(this.cam.x), Math.round(this.cam.y));
            this.effects.update(dt);
            return;
        }

        if (this.state === "ending") {
            this.endingTimer -= dt;
            this.updatePendingStrikes(dt);
            this.effects.update(dt);
            this.updateAnnouncement(dt);
            this.updateCamera(dt);
            this.updateEntityVisuals();
            this.updateMoveMarker();
            this.hud.update(dt);
            if (this.endingTimer <= 0) this.finishMatch();
            return;
        }

        if (this.state === "ended") {
            this.effects.update(dt);
            this.hud.update(dt);
            return;
        }

        this.elapsed += dt;
        this.waveTimer += dt;
        if (this.waveTimer >= this.waveInterval) {
            this.waveTimer -= this.waveInterval;
            this.spawnWave();
        }
        if (this.shieldNoticeCooldown > 0) this.shieldNoticeCooldown -= dt;

        this.updatePlayer(dt);
        this.updateEnemyAI(dt);
        this.updateMinions(dt);
        this.updateStructures(dt);
        this.updateRespawns(dt);
        this.updatePendingStrikes(dt);
        this.effects.update(dt);
        this.updateAnnouncement(dt);
        this.updateCamera(dt);
        this.updateEntityVisuals();
        this.updateMoveMarker();
        this.hud.update(dt);
    }

    updateAnnouncement(dt) {
        if (!this.announcement) return;
        this.announcement.time -= dt;
        if (this.announcement.time <= 0) this.announcement = null;
    }

    announce(text, duration) {
        if (this.state === "ended") return;
        const total = duration || 2.0;
        this.announcement = { text: text, time: total, max: total };
    }

    // ------------------------------------------------------------------
    // Hero input / movement
    // ------------------------------------------------------------------

    getMoveInput() {
        let dx = 0;
        let dy = 0;
        if (this.keys[65] || this.keys[37]) dx -= 1;
        if (this.keys[68] || this.keys[39]) dx += 1;
        if (this.keys[87] || this.keys[38]) dy -= 1;
        if (this.keys[83] || this.keys[40]) dy += 1;
        if (dx === 0 && dy === 0) return null;
        return normalize(dx, dy);
    }

    updatePlayer(dt) {
        const p = this.player;
        this.updateHeroResources(p, dt);
        p.isMoving = false;
        if (!p.alive) return;

        const input = this.getMoveInput();
        if (input) {
            const speed = p.moveSpeed * (p.slowTimer > 0 ? p.slowFactor : 1);
            p.x += input.x * speed * dt;
            p.y += input.y * speed * dt;
            p.lastDir = { x: input.x, y: input.y };
            if (Math.abs(input.x) > 0.1) p.facing = input.x > 0 ? 1 : -1;
            p.isMoving = true;
            this.moveTarget = null;
            this.attackTarget = null;
            this.attackMove = null;
            this.clampUnit(p);
        } else if (this.attackTarget) {
            if (!this.attackTarget.alive) {
                this.attackTarget = null;
            } else if (this.inAttackRange(p, this.attackTarget)) {
                this.faceTarget(p, this.attackTarget);
                this.basicAttack(false);
            } else {
                this.moveToward(p, this.attackTarget.x, this.attackTarget.y, dt);
            }
        } else if (this.attackMove) {
            const nearby = this.findNearestEnemyInRange(p, p.attackRange, { allowProtectedCrystal: false });
            if (nearby) {
                this.faceTarget(p, nearby);
                this.basicAttack(false);
            }
            if (dist(p.x, p.y, this.attackMove.x, this.attackMove.y) <= 10) {
                this.attackMove = null;
            } else if (!nearby) {
                this.moveToward(p, this.attackMove.x, this.attackMove.y, dt);
            }
        } else if (this.moveTarget) {
            if (dist(p.x, p.y, this.moveTarget.x, this.moveTarget.y) <= 9) {
                this.moveTarget = null;
            } else {
                this.moveToward(p, this.moveTarget.x, this.moveTarget.y, dt);
            }
        }

        if ((this.keys[74] || this.keys[32]) && p.alive) {
            this.basicAttack(false);
        }
    }

    updateHeroResources(hero, dt) {
        hero.attackCd = Math.max(0, hero.attackCd - dt);
        hero.attackAnim = Math.max(0, hero.attackAnim - dt);
        hero.invuln = Math.max(0, hero.invuln - dt);
        hero.combatTimer = Math.max(0, hero.combatTimer - dt);
        hero.aiCastLock = Math.max(0, hero.aiCastLock - dt);
        hero.skills.q.cd = Math.max(0, hero.skills.q.cd - dt);
        hero.skills.e.cd = Math.max(0, hero.skills.e.cd - dt);
        hero.skills.r.cd = Math.max(0, hero.skills.r.cd - dt);
        if (hero.slowTimer > 0) {
            hero.slowTimer -= dt;
            if (hero.slowTimer <= 0) hero.slowFactor = 1;
        }
        if (!hero.alive) return;

        const ownCrystal = hero.team === "ally" ? this.allyCrystal : this.enemyCrystal;
        if (ownCrystal.alive && dist(hero.x, hero.y, ownCrystal.x, ownCrystal.y) < 255) {
            hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.085 * dt);
            hero.mp = Math.min(hero.maxMp, hero.mp + hero.maxMp * 0.10 * dt);
        } else if (hero.combatTimer <= 0) {
            hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.014 * dt);
            hero.mp = Math.min(hero.maxMp, hero.mp + hero.maxMp * 0.022 * dt);
        }
    }

    clampUnit(entity) {
        entity.x = clamp(entity.x, 48, WORLD_W - 48);
        entity.y = clamp(entity.y, LANE_MIN_Y, LANE_MAX_Y);
    }

    moveToward(entity, targetX, targetY, dt) {
        const dx = targetX - entity.x;
        const dy = targetY - entity.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        if (length < 0.5) return 0;
        const speed = entity.moveSpeed * (entity.slowTimer > 0 ? entity.slowFactor : 1);
        const step = Math.min(length, speed * dt);
        entity.x += dx / length * step;
        entity.y += dy / length * step;
        if (Math.abs(dx) > 4) entity.facing = dx > 0 ? 1 : -1;
        entity.isMoving = true;
        this.clampUnit(entity);
        return Math.max(0, length - step);
    }

    faceTarget(entity, target) {
        const dx = target.x - entity.x;
        if (Math.abs(dx) > 2) entity.facing = dx > 0 ? 1 : -1;
    }

    // ------------------------------------------------------------------
    // Combat helpers
    // ------------------------------------------------------------------

    oppositeTeam(team) {
        return team === "ally" ? "enemy" : "ally";
    }

    getHeroByTeam(team) {
        return team === "ally" ? this.player : this.enemyHero;
    }

    getCrystalByTeam(team) {
        return team === "ally" ? this.allyCrystal : this.enemyCrystal;
    }

    getTowerByTeam(team) {
        return team === "ally" ? this.allyTower : this.enemyTower;
    }

    collectEnemiesOf(team) {
        const result = [];
        const enemyHero = this.getHeroByTeam(this.oppositeTeam(team));
        if (enemyHero && enemyHero.alive) result.push(enemyHero);
        for (let i = 0; i < this.structures.length; i++) {
            const s = this.structures[i];
            if (s.alive && s.team !== team) result.push(s);
        }
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (m.alive && m.team !== team) result.push(m);
        }
        return result;
    }

    inAttackRange(attacker, target) {
        if (!attacker || !target || !target.alive) return false;
        return dist(attacker.x, attacker.y, target.x, target.y) <= attacker.attackRange + target.radius;
    }

    findNearestEnemyInRange(attacker, range, options) {
        const opt = options || {};
        const enemies = this.collectEnemiesOf(attacker.team);
        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < enemies.length; i++) {
            const target = enemies[i];
            if (target.kind === "crystal" && target.protected && !opt.allowProtectedCrystal) continue;
            const edge = dist(attacker.x, attacker.y, target.x, target.y) - target.radius;
            if (edge > range + 10) continue;
            let priority = 1.0;
            if (target.kind === "hero") priority = 0.82;
            else if (target.kind === "crystal") priority = 1.18;
            else if (target.kind === "minion") priority = 0.96;
            const score = edge * priority;
            if (score < bestScore) {
                bestScore = score;
                best = target;
            }
        }
        return best;
    }

    findEnemyNearPoint(team, x, y, tolerance) {
        const enemies = this.collectEnemiesOf(team);
        let best = null;
        let bestDistance = tolerance;
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (e.kind === "minion") continue;
            const d = dist(x, y, e.x, e.y - 30);
            if (d < bestDistance + e.radius) {
                bestDistance = d;
                best = e;
            }
        }
        if (best) return best;
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (!m.alive || m.team === team) continue;
            const d = dist(x, y, m.x, m.y - 14);
            if (d < tolerance * 0.7) return m;
        }
        return null;
    }

    basicAttack(manual) {
        if (this.state !== "playing") return false;
        const player = this.player;
        if (!player.alive || player.attackCd > 0) return false;

        let target = null;
        if (this.attackTarget && this.attackTarget.alive && this.inAttackRange(player, this.attackTarget)) {
            target = this.attackTarget;
        }
        if (!target) {
            target = this.findNearestEnemyInRange(player, player.attackRange, { allowProtectedCrystal: false });
        }
        if (!target) {
            if (manual) {
                this.effects.floatText(player.x, player.y - 112, "攻击范围内没有目标", [0.7, 0.84, 0.98], 15, 0.65);
            }
            return false;
        }
        this.performBasicAttack(player, target);
        return true;
    }

    performBasicAttack(attacker, target) {
        if (!attacker || !target || !target.alive) return;
        attacker.attackCd = attacker.attackInterval;
        attacker.attackAnim = 0.16;
        this.faceTarget(attacker, target);
        const color = TEAM_COLOR[attacker.team];

        if (attacker.ranged || attacker.kind === "tower") {
            const isTower = attacker.kind === "tower";
            const originY = attacker.y - (isTower ? 78 : 25);
            const size = isTower ? 34 : 22;
            const speed = isTower ? 650 : 480;
            const damage = attacker.attackDamage;
            this.effects.fireProjectile({
                x: attacker.x,
                y: originY,
                target: target,
                color: color,
                size: size,
                speed: speed,
                trail: isTower,
                aimOffsetY: target.kind === "tower" || target.kind === "crystal" ? 48 : 28,
                onHit: (hitTarget) => {
                    if (this.state === "playing" && hitTarget.alive) {
                        this.dealDamage(hitTarget, damage, attacker, { crit: false });
                    }
                },
            });
            if (isTower) {
                this.effects.ring(attacker.x, originY, color, 16, 42, 0.2, 0.55);
            }
            return;
        }

        let damage = attacker.attackDamage;
        let crit = false;
        if (attacker.kind === "hero") {
            const critChance = attacker.team === "ally" ? 0.16 : 0.10;
            if (Math.random() < critChance) {
                crit = true;
                damage *= 1.55;
            }
        }

        const dx = target.x - attacker.x;
        const dy = (target.y - 28) - (attacker.y - 35);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        const slashX = target.x - Math.cos(angle * Math.PI / 180) * 10;
        const slashY = target.y - 32 - Math.sin(angle * Math.PI / 180) * 10;
        const isHero = attacker.kind === "hero";
        this.effects.slash(
            slashX,
            slashY,
            color,
            isHero ? 0.95 : 0.56,
            angle,
            dx < 0
        );
        if (isHero) {
            this.effects.hit(target.x, target.y - 34, color, 0.72);
            if (this.audio) this.audio.play("attack");
        }
        this.dealDamage(target, damage, attacker, { crit: crit });
    }

    dealDamage(target, amount, source, meta) {
        if (this.state !== "playing" || !target || !target.alive) return 0;
        if (target.kind === "hero" && target.invuln > 0) {
            return 0;
        }
        if (target.kind === "crystal" && target.protected) {
            this.notifyShield(target, source);
            return 0;
        }
        const damage = Math.max(1, Math.round(amount));
        target.hp -= damage;
        if (target.kind === "hero") target.combatTimer = 4;
        if (source && source.kind === "hero") source.combatTimer = 4;

        const shouldFloat = target.kind === "hero" || (source && source.kind === "hero") || damage >= 45;
        if (shouldFloat) {
            let color = [1.0, 0.78, 0.37];
            if (target.kind === "hero" && target.team === "ally") color = [1.0, 0.42, 0.38];
            else if (target.kind === "hero" && target.team === "enemy") color = [1.0, 0.88, 0.48];
            else if (target.team === "enemy") color = [1.0, 0.76, 0.36];
            const text = (meta && meta.crit ? "暴击 " : "") + damage;
            this.effects.floatText(
                target.x,
                target.y - target.imgH + 6,
                text,
                color,
                meta && meta.crit ? 22 : 18,
                0.82
            );
        }
        if (target.kind === "hero" && source && source.kind === "hero" && this.audio) {
            this.audio.play("hit");
        }
        if (target.hp <= 0) {
            target.hp = 0;
            this.handleDeath(target, source);
        }
        return damage;
    }

    notifyShield(crystal, source) {
        const color = [0.56, 0.86, 1.0];
        this.effects.ring(crystal.x, crystal.y - 60, color, 66, 152, 0.3, 0.78);
        this.effects.floatText(crystal.x, crystal.y - 126, "水晶护盾格挡", color, 18, 0.9);
        if (this.shieldNoticeCooldown <= 0) {
            this.shieldNoticeCooldown = 1.7;
            if (crystal.team === "enemy") {
                this.announce("先摧毁敌方防御塔，才能击破水晶护盾", 1.5);
            } else {
                this.announce("我方水晶仍有护盾，先守住防御塔", 1.5);
            }
            if (this.audio && source && source.team === "ally") this.audio.play("click");
        }
    }

    gainXp(hero, amount) {
        if (!hero || hero.kind !== "hero") return;
        hero.xp += amount;
        while (hero.level < 8 && hero.xp >= hero.xpNext) {
            hero.xp -= hero.xpNext;
            hero.level += 1;
            hero.xpNext = 100 + (hero.level - 1) * 70;
            const oldMax = hero.maxHp;
            hero.maxHp = hero.baseHp + (hero.level - 1) * (hero.team === "ally" ? 95 : 92);
            hero.maxMp = hero.baseMp + (hero.level - 1) * 28;
            hero.attackDamage = hero.baseAttack + (hero.level - 1) * (hero.team === "ally" ? 9 : 7);
            hero.hp = Math.min(hero.maxHp, hero.hp + (hero.maxHp - oldMax) + hero.maxHp * 0.22);
            hero.mp = Math.min(hero.maxMp, hero.mp + hero.maxMp * 0.28);
            const color = TEAM_COLOR[hero.team];
            this.effects.ring(hero.x, hero.y - 4, color, 35, 150, 0.5, 0.9);
            this.effects.burst(hero.x, hero.y - 45, color, 24, 190, 6);
            this.effects.floatText(hero.x, hero.y - 118, "升级 Lv." + hero.level, [1.0, 0.86, 0.42], 22, 1.05);
            if (hero.team === "ally") {
                this.audio.play("levelup");
                this.hud.flash([1.0, 0.88, 0.55], 0.18, 0.32);
            }
        }
    }

    handleDeath(target, source) {
        if (!target.alive) return;
        target.alive = false;
        const color = TEAM_COLOR[target.team];

        if (target.kind === "minion") {
            target.body.setHide(true);
            target.hpBg.setHide(true);
            target.hpFill.setHide(true);
            target.nodesRemoved = true;
            tryRemove(this.scene, target.body);
            tryRemove(this.scene, target.hpBg);
            tryRemove(this.scene, target.hpFill);
            this.effects.ring(target.x, target.y - 12, color, 12, 48, 0.24, 0.68);
            if (source && source.kind === "hero") {
                this.gainXp(source, 20);
                if (source.team === "ally") this.allyCs += 1;
            }
            return;
        }

        if (target.kind === "hero") {
            target.body.setHide(true);
            target.hpBg.setHide(true);
            target.hpFill.setHide(true);
            target.nameLabel.setHide(true);
            target.isMoving = false;
            target.respawnTimer = target.team === "ally" ? 6.5 : 7.5;
            this.effects.ring(target.x, target.y - 36, color, 36, 185, 0.48, 0.92);
            this.effects.burst(target.x, target.y - 42, color, 34, 230, 7);
            this.effects.hit(target.x, target.y - 45, color, 1.2);
            if (source && source.kind === "hero") this.gainXp(source, 180);

            if (target.team === "enemy") {
                this.allyKills += 1;
                this.announce("击败暗影武者！", 2.1);
                this.hud.flash([1.0, 0.83, 0.44], 0.26, 0.38);
            } else {
                this.enemyKills += 1;
                this.attackTarget = null;
                this.moveTarget = null;
                this.attackMove = null;
                this.announce("你被击败了 · 6.5 秒后复活", 2.1);
                this.hud.flash([1.0, 0.2, 0.16], 0.3, 0.46);
            }
            this.setShake(0.28, 9);
            if (this.audio) this.audio.play("hit");
            return;
        }

        if (target.kind === "tower") {
            target.hpBg.setHide(true);
            target.hpFill.setHide(true);
            target.body.setColor(0.24, 0.26, 0.32, 0.7);
            target.displayName = "防御塔已摧毁";
            target.nameLabel.setText("防御塔已摧毁");
            target.nameLabel.setTextColor(0.67, 0.71, 0.76, 0.9);
            const crystal = this.getCrystalByTeam(target.team);
            crystal.protected = false;
            if (source && source.kind === "hero") this.gainXp(source, 160);
            this.effects.ring(target.x, target.y - 42, color, 40, 285, 0.62, 0.95);
            this.effects.hit(target.x, target.y - 78, [1.0, 0.92, 0.66], 1.8);
            this.effects.burst(target.x, target.y - 78, color, 56, 310, 9);
            this.setShake(0.52, 14);
            if (this.audio) this.audio.play("skill_r");
            if (target.team === "enemy") {
                this.announce("敌方防御塔已摧毁！水晶护盾解除", 2.9);
                this.hud.flash([1.0, 0.84, 0.45], 0.34, 0.58);
            } else {
                this.announce("我方防御塔被摧毁！立即回防水晶！", 2.9);
                this.hud.flash([1.0, 0.24, 0.2], 0.34, 0.58);
            }
            return;
        }

        if (target.kind === "crystal") {
            target.hpBg.setHide(true);
            target.hpFill.setHide(true);
            target.body.setColor(0.2, 0.22, 0.28, 0.55);
            target.displayName = "水晶已破碎";
            target.nameLabel.setText("水晶已破碎");
            target.nameLabel.setTextColor(0.72, 0.75, 0.8, 0.9);
            this.effects.ring(target.x, target.y - 54, color, 48, 430, 0.85, 1.0);
            this.effects.ring(target.x, target.y - 54, [1.0, 0.9, 0.6], 28, 290, 0.68, 0.95);
            this.effects.beam(target.x, target.y - 20, color, 1.45);
            this.effects.burst(target.x, target.y - 62, color, 90, 380, 11);
            this.effects.burst(target.x, target.y - 62, [1.0, 0.9, 0.58], 45, 290, 8);
            this.setShake(0.95, 20);
            if (this.audio) this.audio.play("skill_r");
            this.hud.flash([1.0, 0.95, 0.8], 0.5, 0.8);
            this.winner = target.team === "enemy" ? "ally" : "enemy";
            this.state = "ending";
            this.endingTimer = 1.4;
            if (this.winner === "ally") {
                this.announce("敌方水晶已被摧毁！", 1.35);
            } else {
                this.announce("我方水晶被摧毁……", 1.35);
            }
        }
    }

    // ------------------------------------------------------------------
    // Player skills
    // ------------------------------------------------------------------

    playerSkillDirection() {
        const input = this.getMoveInput();
        if (input) {
            return { x: input.x, y: input.y };
        }
        const dir = this.player.lastDir;
        if (dir && (Math.abs(dir.x) > 0.01 || Math.abs(dir.y) > 0.01)) {
            return normalize(dir.x, dir.y);
        }
        return { x: this.player.facing, y: 0 };
    }

    castSkill(slot) {
        if (this.state !== "playing") return false;
        const player = this.player;
        if (!player.alive) return false;
        const skill = player.skills[slot];
        if (!skill) return false;

        if (skill.cd > 0.01) {
            this.effects.floatText(player.x, player.y - 112, SKILL_NAMES[slot] + " 冷却中", [0.72, 0.82, 0.95], 15, 0.65);
            return false;
        }
        if (player.mp < skill.manaCost) {
            this.effects.floatText(player.x, player.y - 112, "法力不足", [0.46, 0.78, 1.0], 17, 0.78);
            if (this.audio) this.audio.play("click");
            return false;
        }

        if (slot === "q") return this.castPlayerQ();
        if (slot === "e") return this.castPlayerE();
        if (slot === "r") return this.castPlayerR();
        return false;
    }

    castPlayerQ() {
        const p = this.player;
        const skill = p.skills.q;
        const dir = this.playerSkillDirection();
        const startX = p.x;
        const startY = p.y;
        const endX = clamp(p.x + dir.x * 238, 52, WORLD_W - 52);
        const endY = clamp(p.y + dir.y * 238, LANE_MIN_Y, LANE_MAX_Y);

        p.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        p.x = endX;
        p.y = endY;
        p.lastDir = { x: dir.x, y: dir.y };
        if (Math.abs(dir.x) > 0.08) p.facing = dir.x > 0 ? 1 : -1;
        p.attackAnim = 0.16;
        this.attackTarget = null;
        this.moveTarget = null;
        this.attackMove = null;

        const color = [1.0, 0.62, 0.27];
        const angle = Math.atan2(dir.y, dir.x) * 180 / Math.PI;
        const midX = (startX + endX) * 0.5;
        const midY = (startY + endY) * 0.5;
        this.effects.slash(midX, midY - 30, color, 1.15, angle, dir.x < 0);
        this.effects.slash(endX, endY - 30, [1.0, 0.82, 0.46], 0.92, angle, dir.x < 0);
        this.effects.ring(startX, startY - 12, color, 24, 94, 0.28, 0.72);
        this.effects.ring(endX, endY - 12, color, 26, 150, 0.34, 0.9);
        this.effects.burst(endX, endY - 36, color, 22, 190, 6);

        const damage = 105 + p.level * 12;
        const enemies = this.collectEnemiesOf("ally");
        let hits = 0;
        for (let i = 0; i < enemies.length; i++) {
            const target = enemies[i];
            const d = pointToSegmentDistance(target.x, target.y, startX, startY, endX, endY);
            if (d <= 66 + target.radius * 0.35) {
                const dealt = this.dealDamage(target, damage, p, { crit: false });
                if (dealt > 0) {
                    hits += 1;
                    this.effects.hit(target.x, target.y - 32, color, 0.86);
                }
            }
        }
        this.setShake(0.18, 6);
        if (this.audio) this.audio.play("skill_q");
        p.combatTimer = 4;
        return true;
    }

    castPlayerE() {
        const p = this.player;
        const skill = p.skills.e;
        p.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        p.combatTimer = 4;

        const color = [0.31, 0.92, 0.86];
        const radius = 174;
        this.effects.ring(p.x, p.y - 8, color, 64, radius * 2.05, 0.45, 0.96);
        this.effects.ring(p.x, p.y - 8, [0.85, 1.0, 0.95], 38, radius * 1.45, 0.34, 0.72);
        this.effects.slash(p.x, p.y - 34, color, 1.1, 0, false);
        this.effects.slash(p.x, p.y - 34, [0.86, 1.0, 0.96], 1.1, 150, false);
        this.effects.burst(p.x, p.y - 36, color, 28, 230, 7);

        const damage = 88 + p.level * 9;
        const enemies = this.collectEnemiesOf("ally");
        for (let i = 0; i < enemies.length; i++) {
            const target = enemies[i];
            if (dist(p.x, p.y, target.x, target.y) <= radius + target.radius * 0.45) {
                const dealt = this.dealDamage(target, damage, p, { crit: false });
                if (dealt > 0 && (target.kind === "hero" || target.kind === "minion")) {
                    target.slowTimer = 2.2;
                    target.slowFactor = 0.58;
                    this.effects.ring(target.x, target.y - 15, [0.42, 0.86, 0.98], 24, 76, 0.34, 0.64);
                }
            }
        }
        this.setShake(0.22, 8);
        if (this.audio) this.audio.play("skill_e");
        return true;
    }

    findUltimateTarget(caster, maxRange) {
        let target = this.attackTarget;
        if (
            target &&
            target.alive &&
            target.team !== caster.team &&
            !(target.kind === "crystal" && target.protected) &&
            dist(caster.x, caster.y, target.x, target.y) <= maxRange
        ) {
            return target;
        }

        const enemies = this.collectEnemiesOf(caster.team);
        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (e.kind === "crystal" && e.protected) continue;
            const d = dist(caster.x, caster.y, e.x, e.y);
            if (d > maxRange) continue;
            let priority = 1.0;
            if (e.kind === "hero") priority = 0.62;
            else if (e.kind === "tower") priority = 0.92;
            else if (e.kind === "crystal") priority = 1.14;
            else priority = 1.05;
            const score = d * priority;
            if (score < bestScore) {
                bestScore = score;
                best = e;
            }
        }
        return best;
    }

    castPlayerR() {
        const p = this.player;
        const target = this.findUltimateTarget(p, 650);
        if (!target) {
            this.effects.floatText(p.x, p.y - 112, "范围内没有可锁定目标", [0.68, 0.84, 1.0], 16, 0.82);
            return false;
        }

        const skill = p.skills.r;
        p.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        p.combatTimer = 4;

        const strikeX = target.x;
        const strikeY = target.y;
        const color = [1.0, 0.72, 0.32];
        this.effects.telegraph(strikeX, strikeY - 22, 158, [1.0, 0.52, 0.24], 0.56);
        this.effects.ring(p.x, p.y - 10, [1.0, 0.84, 0.48], 28, 112, 0.3, 0.8);
        this.effects.floatText(p.x, p.y - 110, "天穹圣裁", [1.0, 0.88, 0.52], 18, 0.8);
        this.pendingStrikes.push({
            timer: 0.56,
            x: strikeX,
            y: strikeY,
            radius: 158,
            damage: 265 + p.level * 18,
            secondaryDamage: 0.58,
            source: p,
            team: "ally",
            mainTarget: target,
            color: color,
            label: "天穹圣裁",
        });
        this.setShake(0.18, 4);
        if (this.audio) this.audio.play("skill_r");
        return true;
    }

    // ------------------------------------------------------------------
    // Enemy AI
    // ------------------------------------------------------------------

    updateEnemyAI(dt) {
        const e = this.enemyHero;
        this.updateHeroResources(e, dt);
        e.isMoving = false;
        if (!e.alive) return;

        const p = this.player;
        const hpRatio = e.hp / e.maxHp;
        if (hpRatio < 0.27) e.retreating = true;

        if (e.retreating) {
            const homeX = ENEMY_CRYSTAL_X - 155;
            const homeY = LANE_Y + 12;
            if (dist(e.x, e.y, homeX, homeY) < 48) {
                if (hpRatio > 0.83) e.retreating = false;
            } else {
                this.moveToward(e, homeX, homeY, dt);
            }
            return;
        }

        const playerDistance = p && p.alive ? distNodes(e, p) : 99999;
        const underAllyTower =
            p && p.alive &&
            p.x < ALLY_TOWER_X + 355 &&
            this.allyTower.alive &&
            !this.hasTeamMinionNear("enemy", ALLY_TOWER_X, 430);

        if (p && p.alive && playerDistance < 440) {
            if (underAllyTower) {
                this.moveToward(e, ALLY_TOWER_X + 435, LANE_Y + 30, dt);
                return;
            }

            this.faceTarget(e, p);
            if (this.inAttackRange(e, p)) {
                if (e.attackCd <= 0) this.performBasicAttack(e, p);
            } else {
                this.moveToward(e, p.x, p.y, dt);
            }

            if (e.aiCastLock <= 0) {
                if (e.skills.e.cd <= 0 && e.mp >= e.skills.e.manaCost && playerDistance < 188) {
                    this.castEnemyE(p);
                } else if (
                    e.skills.q.cd <= 0 &&
                    e.mp >= e.skills.q.manaCost &&
                    playerDistance > 105 &&
                    playerDistance < 355
                ) {
                    this.castEnemyQ(p);
                } else if (
                    e.skills.r.cd <= 0 &&
                    e.mp >= e.skills.r.manaCost &&
                    playerDistance < 590 &&
                    (p.hp / p.maxHp < 0.7 || e.hp / e.maxHp < 0.58 || this.elapsed > 15)
                ) {
                    this.castEnemyR(p);
                }
            }
            return;
        }

        const enemyMinion = this.findNearestHostileMinion(e.team, 330);
        if (enemyMinion) {
            this.faceTarget(e, enemyMinion);
            if (this.inAttackRange(e, enemyMinion)) {
                if (e.attackCd <= 0) this.performBasicAttack(e, enemyMinion);
            } else {
                this.moveToward(e, enemyMinion.x, enemyMinion.y, dt);
            }
            return;
        }

        const structureTarget = this.findNearestAttackableStructureInRange(e, 16);
        if (structureTarget) {
            this.faceTarget(e, structureTarget);
            if (e.attackCd <= 0) this.performBasicAttack(e, structureTarget);
            return;
        }

        const frontMinion = this.getFrontMinion(e.team);
        let goalX;
        if (frontMinion) {
            goalX = frontMinion.x + 92;
        } else if (this.enemyTower.alive) {
            goalX = ENEMY_TOWER_X + 108;
        } else {
            goalX = ENEMY_CRYSTAL_X - 130;
        }
        const goalY = LANE_Y + 8;
        if (Math.abs(e.x - goalX) > 12 || Math.abs(e.y - goalY) > 16) {
            this.moveToward(e, goalX, goalY, dt);
        }
    }

    hasTeamMinionNear(team, x, radius) {
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (m.alive && m.team === team && Math.abs(m.x - x) <= radius) return true;
        }
        return false;
    }

    findNearestHostileMinion(team, range) {
        let best = null;
        let bestD = range;
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (!m.alive || m.team === team) continue;
            const d = dist(this.enemyHero.x, this.enemyHero.y, m.x, m.y);
            if (d < bestD) {
                bestD = d;
                best = m;
            }
        }
        return best;
    }

    findNearestAttackableStructureInRange(entity, extraRange) {
        let best = null;
        let bestD = Infinity;
        for (let i = 0; i < this.structures.length; i++) {
            const s = this.structures[i];
            if (!s.alive || s.team === entity.team) continue;
            if (s.kind === "crystal" && s.protected) continue;
            const edge = dist(entity.x, entity.y, s.x, s.y) - s.radius;
            if (edge <= entity.attackRange + extraRange && edge < bestD) {
                bestD = edge;
                best = s;
            }
        }
        return best;
    }

    getFrontMinion(team) {
        let front = null;
        if (team === "ally") {
            for (let i = 0; i < this.minions.length; i++) {
                const m = this.minions[i];
                if (m.alive && m.team === team && (!front || m.x > front.x)) front = m;
            }
        } else {
            for (let i = 0; i < this.minions.length; i++) {
                const m = this.minions[i];
                if (m.alive && m.team === team && (!front || m.x < front.x)) front = m;
            }
        }
        return front;
    }

    castEnemyQ(target) {
        const e = this.enemyHero;
        const skill = e.skills.q;
        if (skill.cd > 0 || e.mp < skill.manaCost) return;
        e.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        e.aiCastLock = 0.55;

        const dir = normalize(target.x - e.x, target.y - e.y);
        const startX = e.x;
        const startY = e.y;
        e.x = clamp(e.x + dir.x * 195, 52, WORLD_W - 52);
        e.y = clamp(e.y + dir.y * 195, LANE_MIN_Y, LANE_MAX_Y);
        e.facing = dir.x >= 0 ? 1 : -1;
        e.attackAnim = 0.16;
        const color = [1.0, 0.34, 0.24];
        const angle = Math.atan2(dir.y, dir.x) * 180 / Math.PI;
        const midX = (startX + e.x) * 0.5;
        const midY = (startY + e.y) * 0.5;
        this.effects.slash(midX, midY - 30, color, 1.15, angle, dir.x < 0);
        this.effects.ring(e.x, e.y - 10, color, 24, 132, 0.32, 0.88);
        this.effects.burst(e.x, e.y - 35, color, 18, 170, 6);

        if (target.alive && pointToSegmentDistance(target.x, target.y, startX, startY, e.x, e.y) <= 68 + target.radius * 0.3) {
            this.dealDamage(target, 92 + e.level * 10, e, { crit: false });
            this.effects.hit(target.x, target.y - 34, color, 0.9);
        }
        this.setShake(0.14, 4);
        if (this.audio) this.audio.play("skill_q");
    }

    castEnemyE(target) {
        const e = this.enemyHero;
        const skill = e.skills.e;
        if (skill.cd > 0 || e.mp < skill.manaCost) return;
        e.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        e.aiCastLock = 0.55;

        const color = [1.0, 0.24, 0.32];
        const radius = 168;
        this.effects.ring(e.x, e.y - 8, color, 58, radius * 2.05, 0.44, 0.92);
        this.effects.slash(e.x, e.y - 34, color, 1.05, 0, false);
        this.effects.slash(e.x, e.y - 34, [1.0, 0.58, 0.46], 1.05, 150, false);
        this.effects.burst(e.x, e.y - 36, color, 22, 205, 7);
        if (target.alive && dist(e.x, e.y, target.x, target.y) <= radius + target.radius * 0.45) {
            this.dealDamage(target, 82 + e.level * 8, e, { crit: false });
            if (target.kind === "hero") {
                target.slowTimer = 2.0;
                target.slowFactor = 0.6;
            }
        }
        this.setShake(0.18, 6);
        if (this.audio) this.audio.play("skill_e");
    }

    castEnemyR(target) {
        const e = this.enemyHero;
        const skill = e.skills.r;
        if (skill.cd > 0 || e.mp < skill.manaCost) return;
        e.mp -= skill.manaCost;
        skill.cd = skill.maxCd;
        e.aiCastLock = 0.8;

        const strikeX = target.x;
        const strikeY = target.y;
        const color = [1.0, 0.34, 0.28];
        this.effects.telegraph(strikeX, strikeY - 22, 148, color, 0.82);
        this.effects.ring(e.x, e.y - 12, color, 30, 116, 0.38, 0.8);
        this.effects.floatText(e.x, e.y - 112, "暗影天罚", color, 18, 0.86);
        this.pendingStrikes.push({
            timer: 0.82,
            x: strikeX,
            y: strikeY,
            radius: 148,
            damage: 225 + e.level * 15,
            secondaryDamage: 0.45,
            source: e,
            team: "enemy",
            mainTarget: target,
            color: color,
            label: "暗影天罚",
        });
        this.announce("暗影武者正在蓄力天罚，注意走位！", 1.3);
        if (this.audio) this.audio.play("skill_r");
    }

    updatePendingStrikes(dt) {
        for (let i = this.pendingStrikes.length - 1; i >= 0; i--) {
            const strike = this.pendingStrikes[i];
            strike.timer -= dt;
            if (strike.timer <= 0) {
                this.pendingStrikes.splice(i, 1);
                this.resolveStrike(strike);
            }
        }
    }

    resolveStrike(strike) {
        if (this.state !== "playing" && this.state !== "ending") return;
        const color = strike.color;
        this.effects.beam(strike.x, strike.y - 14, color, 1.12);
        this.effects.ring(strike.x, strike.y - 14, [1, 0.94, 0.7], 26, strike.radius * 2.1, 0.48, 1.0);
        this.effects.ring(strike.x, strike.y - 14, color, 30, strike.radius * 1.6, 0.37, 0.85);
        this.effects.hit(strike.x, strike.y - 32, [1, 0.92, 0.64], 1.45);
        this.effects.burst(strike.x, strike.y - 34, color, 38, 270, 9);
        this.effects.floatText(strike.x, strike.y - 118, strike.label, color, 22, 0.8);
        this.setShake(0.42, 12);
        if (this.audio) this.audio.play("hit");

        if (this.state !== "playing") return;
        const enemies = this.collectEnemiesOf(strike.team);
        for (let i = 0; i < enemies.length; i++) {
            const target = enemies[i];
            const centerY = target.y - 18;
            if (dist(strike.x, strike.y - 10, target.x, centerY) <= strike.radius + target.radius * 0.35) {
                let amount = strike.damage;
                if (target !== strike.mainTarget) amount *= strike.secondaryDamage;
                this.dealDamage(target, amount, strike.source, { crit: false });
            }
        }
    }

    // ------------------------------------------------------------------
    // Minions and structures
    // ------------------------------------------------------------------

    updateMinions(dt) {
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (!m.alive) continue;

            m.attackCd = Math.max(0, m.attackCd - dt);
            m.attackAnim = Math.max(0, m.attackAnim - dt);
            if (m.slowTimer > 0) {
                m.slowTimer -= dt;
                if (m.slowTimer <= 0) m.slowFactor = 1;
            }
            m.isMoving = false;

            const unitTarget = this.findMinionTarget(m, 240);
            if (unitTarget) {
                this.faceTarget(m, unitTarget);
                if (this.inAttackRange(m, unitTarget)) {
                    if (m.attackCd <= 0) this.performBasicAttack(m, unitTarget);
                } else {
                    this.moveToward(m, unitTarget.x, unitTarget.y, dt);
                }
                continue;
            }

            const structureTarget = this.findMinionStructureTarget(m);
            if (structureTarget) {
                this.faceTarget(m, structureTarget);
                if (m.attackCd <= 0) this.performBasicAttack(m, structureTarget);
                continue;
            }

            const dir = m.team === "ally" ? 1 : -1;
            const speed = m.moveSpeed * (m.slowTimer > 0 ? m.slowFactor : 1);
            m.facing = dir;
            m.x = clamp(m.x + dir * speed * dt, 68, WORLD_W - 68);
            m.y += (m.homeY - m.y) * Math.min(1, dt * 2.2);
            m.isMoving = true;
        }

        for (let i = this.minions.length - 1; i >= 0; i--) {
            if (!this.minions[i].alive) this.minions.splice(i, 1);
        }
    }

    findMinionTarget(minion, range) {
        let best = null;
        let bestD = range;
        const enemyHero = this.getHeroByTeam(this.oppositeTeam(minion.team));
        if (enemyHero && enemyHero.alive) {
            const d = dist(minion.x, minion.y, enemyHero.x, enemyHero.y);
            if (d < bestD) {
                bestD = d;
                best = enemyHero;
            }
        }
        for (let i = 0; i < this.minions.length; i++) {
            const other = this.minions[i];
            if (!other.alive || other.team === minion.team) continue;
            const d = dist(minion.x, minion.y, other.x, other.y);
            if (d < bestD) {
                bestD = d;
                best = other;
            }
        }
        return best;
    }

    findMinionStructureTarget(minion) {
        const enemies = this.structures;
        for (let i = 0; i < enemies.length; i++) {
            const s = enemies[i];
            if (!s.alive || s.team === minion.team) continue;
            if (s.kind === "crystal" && s.protected) continue;
            if (this.inAttackRange(minion, s)) return s;
        }
        return null;
    }

    updateStructures(dt) {
        this.allyCrystal.protected = this.allyCrystal.alive && this.allyTower.alive;
        this.enemyCrystal.protected = this.enemyCrystal.alive && this.enemyTower.alive;

        for (let i = 0; i < this.structures.length; i++) {
            const tower = this.structures[i];
            if (!tower.alive || tower.kind !== "tower") continue;
            tower.attackCd = Math.max(0, tower.attackCd - dt);
            if (tower.attackCd > 0) continue;

            const target = this.findTowerTarget(tower);
            if (target) {
                this.performBasicAttack(tower, target);
            }
        }
    }

    findTowerTarget(tower) {
        let bestMinion = null;
        let bestMinionD = Infinity;
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (!m.alive || m.team === tower.team) continue;
            const d = dist(tower.x, tower.y, m.x, m.y);
            if (d <= tower.attackRange + m.radius && d < bestMinionD) {
                bestMinionD = d;
                bestMinion = m;
            }
        }
        if (bestMinion) return bestMinion;

        const enemyHero = this.getHeroByTeam(this.oppositeTeam(tower.team));
        if (enemyHero && enemyHero.alive && dist(tower.x, tower.y, enemyHero.x, enemyHero.y) <= tower.attackRange + enemyHero.radius) {
            return enemyHero;
        }
        return null;
    }

    updateRespawns(dt) {
        for (let i = 0; i < this.heroes.length; i++) {
            const hero = this.heroes[i];
            if (hero.alive) continue;
            hero.respawnTimer -= dt;
            if (hero.respawnTimer <= 0) this.respawnHero(hero);
        }
    }

    respawnHero(hero) {
        hero.alive = true;
        hero.hp = hero.maxHp;
        hero.mp = hero.maxMp;
        hero.respawnTimer = 0;
        hero.invuln = 2.0;
        hero.slowTimer = 0;
        hero.slowFactor = 1;
        hero.attackCd = 0;
        hero.attackAnim = 0;
        hero.combatTimer = 0;
        hero.isMoving = false;
        hero.x = hero.team === "ally" ? ALLY_CRYSTAL_X + 205 : ENEMY_CRYSTAL_X - 205;
        hero.y = LANE_Y + 15;
        hero.facing = hero.team === "ally" ? 1 : -1;
        hero.lastDir = { x: hero.facing, y: 0 };
        hero.skills.q.cd = 0;
        hero.skills.e.cd = 0;
        hero.skills.r.cd = 0;
        hero.body.setHide(false);
        hero.body.setColor(1, 1, 1, 1);
        hero.hpBg.setHide(false);
        hero.hpFill.setHide(false);
        hero.nameLabel.setHide(false);
        const color = TEAM_COLOR[hero.team];
        this.effects.ring(hero.x, hero.y - 8, color, 24, 140, 0.46, 0.88);
        this.effects.burst(hero.x, hero.y - 40, color, 22, 180, 6);
        if (hero.team === "ally") {
            this.attackTarget = null;
            this.moveTarget = null;
            this.attackMove = null;
            this.snapCameraToPlayer();
            this.announce("已复活！返回峡谷战场", 1.8);
            this.hud.flash([0.58, 0.85, 1.0], 0.26, 0.42);
            if (this.audio) this.audio.play("levelup");
        } else {
            this.announce("暗影武者已复活", 1.6);
        }
    }

    finishMatch() {
        if (this.state !== "ending") return;
        this.state = "ended";
        const win = this.winner === "ally";
        if (this.store) {
            const matches = this.store.getInt("wz_matches", 0) + 1;
            this.store.setInt("wz_matches", matches);
            if (win) this.store.setInt("wz_wins", this.store.getInt("wz_wins", 0) + 1);
        }
        this.hud.showEnd(win, {
            time: this.elapsed,
            level: this.player.level,
            kills: this.allyKills,
            cs: this.allyCs,
        });
        if (this.audio) {
            this.audio.stopMusic();
            this.audio.playOne(win ? "victory" : "defeat");
        }
    }

    // ------------------------------------------------------------------
    // Presentation
    // ------------------------------------------------------------------

    setShake(duration, magnitude) {
        this.shakeTime = Math.max(this.shakeTime, duration);
        this.shakeDuration = duration;
        this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    }

    snapCameraToPlayer() {
        this.cam.x = clamp(this.player.x, VIEW_W / 2, WORLD_W - VIEW_W / 2);
        this.cam.y = WORLD_H / 2;
        this.scene.setCameraPosition(Math.round(this.cam.x), Math.round(this.cam.y));
    }

    updateCamera(dt) {
        const targetX = clamp(this.player.x, VIEW_W / 2, WORLD_W - VIEW_W / 2);
        const targetY = WORLD_H / 2;
        const follow = 1 - Math.exp(-dt * 5.4);
        this.cam.x += (targetX - this.cam.x) * follow;
        this.cam.y += (targetY - this.cam.y) * follow;

        let shakeX = 0;
        let shakeY = 0;
        if (this.shakeTime > 0) {
            this.shakeTime = Math.max(0, this.shakeTime - dt);
            const ratio = this.shakeTime / this.shakeDuration;
            const mag = this.shakeMagnitude * ratio;
            shakeX = (Math.random() * 2 - 1) * mag;
            shakeY = (Math.random() * 2 - 1) * mag;
            if (this.shakeTime <= 0) this.shakeMagnitude = 0;
        }
        this.scene.setCameraPosition(Math.round(this.cam.x + shakeX), Math.round(this.cam.y + shakeY));
    }

    updateMoveMarker() {
        const target = this.moveTarget || this.attackMove;
        if (!target) {
            this.moveMarker.setHide(true);
            return;
        }
        const color = this.moveTarget ? [0.45, 0.9, 1.0, 0.82] : [1.0, 0.56, 0.32, 0.84];
        this.moveMarker.setHide(false);
        this.moveMarker.setPosition(target.x - 21, target.y - 21);
        this.moveMarker.setRotate(this.frameTime * 90);
        this.moveMarker.setColor(color[0], color[1], color[2], color[3] * (0.75 + Math.sin(this.frameTime * 8) * 0.16));
    }

    updateEntityVisuals() {
        for (let i = 0; i < this.structures.length; i++) {
            this.updateEntityVisual(this.structures[i]);
        }
        for (let i = 0; i < this.heroes.length; i++) {
            this.updateEntityVisual(this.heroes[i]);
        }
        for (let i = 0; i < this.minions.length; i++) {
            const m = this.minions[i];
            if (m.alive) this.updateEntityVisual(m);
        }
    }

    updateEntityVisual(entity) {
        if (!entity.alive) {
            entity.hpBg.setHide(true);
            entity.hpFill.setHide(true);
            return;
        }
        let bob = 0;
        let lungeX = 0;
        if (entity.kind === "hero") {
            if (entity.isMoving) {
                bob = Math.sin(this.walkClock * 13 + (entity.team === "enemy" ? 1.5 : 0)) * 2.2;
            } else {
                bob = Math.sin(this.walkClock * 3.2 + (entity.team === "enemy" ? 1.4 : 0)) * 0.7;
            }
            if (entity.attackAnim > 0) {
                const p = 1 - entity.attackAnim / 0.16;
                lungeX = Math.sin(clamp(p, 0, 1) * Math.PI) * 7 * entity.facing;
            }
        } else if (entity.kind === "minion" && entity.isMoving) {
            bob = Math.sin(this.walkClock * 12 + entity.uid) * 1.5;
        }
        this.placeEntityBody(entity, bob, lungeX);

        const ratio = clamp(entity.hp / entity.maxHp, 0, 1);
        const barY = Math.round(entity.y - entity.imgH - 4);
        const barX = Math.round(entity.x - entity.barW / 2);
        entity.hpBg.setPosition(barX, barY);
        entity.hpFill.setPosition(barX + 1, barY + 1);
        entity.hpFill.setSize(Math.max(0.1, (entity.barW - 2) * ratio), entity.kind === "minion" ? 4 : (entity.kind === "hero" ? 7 : 8));
        entity.hpBg.setHide(false);
        entity.hpFill.setHide(false);

        if (entity.kind === "hero") {
            const text = entity.nameBase + " Lv." + entity.level;
            entity._lastName = text;
            placeCenteredLabel(entity.nameLabel, text, entity.x, barY - 22, 14);
            if (entity.team === "ally") {
                entity.body.setColor(1, 1, 1, entity.invuln > 0 && Math.sin(this.walkClock * 24) > 0 ? 0.62 : 1);
            } else {
                entity.body.setColor(1, 1, 1, 1);
            }
        } else if (entity.kind === "tower" || entity.kind === "crystal") {
            const y = barY - 22;
            placeCenteredLabel(entity.nameLabel, entity.displayName, entity.x, y, 14);
        }
    }

    placeEntityBody(entity, bob, offsetX) {
        const dx = offsetX || 0;
        const bx = Math.round(entity.x - entity.imgW / 2 + dx);
        const by = Math.round(entity.y - entity.imgH + 12 + (bob || 0));
        entity.body.setPosition(bx, by);
        if (entity.kind === "hero") {
            const flip = (entity.team === "ally" && entity.facing < 0) || (entity.team === "enemy" && entity.facing > 0);
            entity.body.setFlipHorizontal(flip);
            entity.body.setRotate(entity.isMoving ? Math.sin(this.walkClock * 11 + entity.uid) * 1.2 : 0);
        } else if (entity.kind === "minion") {
            const flip = (entity.team === "ally" && entity.facing < 0) || (entity.team === "enemy" && entity.facing > 0);
            entity.body.setFlipHorizontal(flip);
        }
    }
}
