import { VIEW_W, VIEW_H, clamp, createLabel, createSprite, dist, tryRemove } from "./utils.js";

export class EffectsManager {
    constructor(scene, assets) {
        this.scene = scene;
        this.assets = assets;
        this.items = [];
    }

    addSprite(node, spec) {
        const item = {
            type: "sprite",
            node: node,
            age: 0,
            duration: spec.duration,
            update: spec.update,
        };
        this.items.push(item);
        return item;
    }

    slash(x, y, color, scale, angle, flip) {
        const s = scale || 1;
        const node = createSprite(
            this.scene,
            this.assets.slash,
            x - 59 * s,
            y - 42 * s,
            118 * s,
            84 * s,
            { world: true, order: -8, color: [color[0], color[1], color[2], 0.95] }
        );
        node.setRotate(angle || 0);
        if (flip) node.setFlipHorizontal(true);
        const baseRotate = angle || 0;
        this.addSprite(node, {
            duration: 0.2,
            update: (item, p) => {
                const alpha = Math.pow(1 - p, 1.25);
                node.setColor(color[0], color[1], color[2], alpha);
                node.setRotate(baseRotate + p * 26);
                const grow = s * (1 + p * 0.13);
                node.setSize(118 * grow, 84 * grow);
                node.setPosition(x - 59 * grow, y - 42 * grow);
            },
        });
    }

    ring(x, y, color, startSize, endSize, duration, startingAlpha) {
        const alpha0 = startingAlpha === undefined ? 0.9 : startingAlpha;
        const node = createSprite(
            this.scene,
            this.assets.ring,
            x - startSize / 2,
            y - startSize / 2,
            startSize,
            startSize,
            { world: true, order: -12, color: [color[0], color[1], color[2], alpha0] }
        );
        this.addSprite(node, {
            duration: duration || 0.38,
            update: (item, p) => {
                const size = startSize + (endSize - startSize) * (1 - Math.pow(1 - p, 2.1));
                node.setSize(size, size);
                node.setPosition(x - size / 2, y - size / 2);
                node.setColor(color[0], color[1], color[2], alpha0 * Math.pow(1 - p, 1.05));
            },
        });
    }

    hit(x, y, color, scale) {
        const s = scale || 1;
        const node = createSprite(
            this.scene,
            this.assets.hit,
            x - 48 * s,
            y - 48 * s,
            96 * s,
            96 * s,
            { world: true, order: -10, color: [color[0], color[1], color[2], 0.95] }
        );
        this.addSprite(node, {
            duration: 0.24,
            update: (item, p) => {
                const grow = s * (0.72 + p * 0.58);
                node.setSize(96 * grow, 96 * grow);
                node.setPosition(x - 48 * grow, y - 48 * grow);
                node.setRotate(p * 72);
                node.setColor(color[0], color[1], color[2], Math.pow(1 - p, 1.4));
            },
        });
    }

    beam(x, y, color, scale) {
        const s = scale || 1;
        const width = 72 * s;
        const height = 360 * s;
        const node = createSprite(
            this.scene,
            this.assets.beam,
            x - width / 2,
            y - height + 12,
            width,
            height,
            { world: true, order: -9, color: [color[0], color[1], color[2], 1] }
        );
        this.addSprite(node, {
            duration: 0.48,
            update: (item, p) => {
                const flash = p < 0.2 ? 1 : Math.pow(1 - (p - 0.2) / 0.8, 1.2);
                node.setColor(color[0], color[1], color[2], clamp(flash, 0, 1));
                const w = width * (1 + Math.sin(p * Math.PI * 3) * 0.08);
                node.setSize(w, height);
                node.setPosition(x - w / 2, y - height + 12);
            },
        });
    }

    telegraph(x, y, radius, color, duration) {
        const size = radius * 2;
        const node = createSprite(
            this.scene,
            this.assets.target,
            x - radius,
            y - radius,
            size,
            size,
            { world: true, order: 7, color: [color[0], color[1], color[2], 0.86] }
        );
        const total = duration || 0.7;
        this.addSprite(node, {
            duration: total,
            update: (item, p) => {
                const pulse = 0.58 + Math.sin(p * Math.PI * 8) * 0.24;
                node.setColor(color[0], color[1], color[2], clamp(pulse, 0.25, 0.95));
                node.setRotate(p * 85);
            },
        });
    }

    floatText(x, y, text, color, size, duration) {
        const fontSize = size || 18;
        const total = duration || 0.82;
        const rgba = color.length > 3 ? color : [color[0], color[1], color[2], 1];
        const label = createLabel(
            this.scene,
            text,
            x - 60,
            y,
            120,
            fontSize + 10,
            { world: true, order: -22, size: fontSize, color: rgba }
        );
        const item = {
            type: "label",
            node: label,
            age: 0,
            duration: total,
            x: x - 60,
            y: y,
            rise: 48,
            color: rgba,
            update: (self, p) => {
                label.setPosition(Math.round(self.x), Math.round(self.y - self.rise * p));
                const alpha = p < 0.55 ? 1 : Math.pow(1 - (p - 0.55) / 0.45, 1.1);
                label.setTextColor(rgba[0], rgba[1], rgba[2], clamp(alpha, 0, 1));
            },
        };
        this.items.push(item);
        return label;
    }

    fireProjectile(options) {
        const size = options.size || 28;
        const color = options.color || [0.6, 0.9, 1];
        const node = createSprite(
            this.scene,
            this.assets.projectile,
            options.x - size / 2,
            options.y - size / 2,
            size,
            size,
            { world: true, order: -7, color: [color[0], color[1], color[2], 1] }
        );
        this.items.push({
            type: "projectile",
            node: node,
            x: options.x,
            y: options.y,
            target: options.target,
            speed: options.speed || 560,
            size: size,
            color: color,
            onHit: options.onHit,
            trail: options.trail !== false,
            trailClock: 0,
            aimOffsetY: options.aimOffsetY === undefined ? 32 : options.aimOffsetY,
        });
    }

    burst(x, y, color, count, power, startSize) {
        let ps;
        try {
            ps = new ParticleSystem();
            ps.setTexture(this.assets.spark);
            const cam = this.scene.getCameraPosition();
            const sx = clamp(Math.round(x - cam.x + VIEW_W / 2), -40, VIEW_W + 40);
            const sy = clamp(Math.round(y - cam.y + VIEW_H / 2), -40, VIEW_H + 40);
            ps.setPosition(sx, sy);
            ps.setEmissionRate(0);
            ps.setBurstCount(count || 24);
            ps.setDuration(0.12);
            ps.setLooping(false);
            ps.setMaxParticles((count || 24) + 4);
            ps.setLife(0.32, 0.72);
            ps.setSpeed((power || 180) * 0.25, power || 180);
            ps.setAngle(0, 360);
            ps.setGravity(0, 130);
            ps.setDamping(1.7);
            const s = startSize || 6;
            ps.setStartSize(s, s * 1.7);
            ps.setEndSizeScale(0.06);
            ps.setStartColor(color[0], color[1], color[2], 1);
            ps.setEndColor(color[0] * 0.7, color[1] * 0.7, color[2] * 0.7, 0);
            ps.setRotationSpeed(-180, 180);
            ps.setEmitShape("CircleEdge");
            ps.setEmitRadius(8);
            ps.setBlendAdditive(true);
            ps.setAutoRemove(false);
            ps.setOrder(-56);
            this.scene.addNode(ps);
            ps.play();
            this.items.push({
                type: "particle",
                node: ps,
                age: 0,
                duration: 1.15,
            });
        } catch (e) {
            if (ps) tryRemove(this.scene, ps);
        }
    }

    clear() {
        for (let i = 0; i < this.items.length; i++) {
            tryRemove(this.scene, this.items[i].node);
        }
        this.items.length = 0;
    }

    update(dt) {
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.age += dt;

            if (item.type === "projectile") {
                if (!item.target || !item.target.alive) {
                    tryRemove(this.scene, item.node);
                    this.items.splice(i, 1);
                    continue;
                }
                const tx = item.target.x;
                const ty = item.target.y - item.aimOffsetY;
                const dx = tx - item.x;
                const dy = ty - item.y;
                const length = Math.sqrt(dx * dx + dy * dy);
                const step = item.speed * dt;
                if (length <= step + 8) {
                    tryRemove(this.scene, item.node);
                    this.items.splice(i, 1);
                    this.hit(tx, ty, item.color, 0.72);
                    if (item.onHit) item.onHit(item.target);
                    continue;
                }
                item.x += dx / length * step;
                item.y += dy / length * step;
                item.node.setPosition(item.x - item.size / 2, item.y - item.size / 2);
                item.node.setRotate(item.node.getRotate() + dt * 220);
                if (item.trail) {
                    item.trailClock += dt;
                    if (item.trailClock > 0.055) {
                        item.trailClock = 0;
                        this.ring(item.x, item.y, item.color, 10, 25, 0.16, 0.38);
                    }
                }
                continue;
            }

            if (item.type === "particle") {
                if (item.age >= item.duration) {
                    tryRemove(this.scene, item.node);
                    this.items.splice(i, 1);
                }
                continue;
            }

            if (item.age >= item.duration) {
                tryRemove(this.scene, item.node);
                this.items.splice(i, 1);
                continue;
            }
            const p = clamp(item.age / item.duration, 0, 1);
            item.update(item, p, dt);
        }
    }
}
