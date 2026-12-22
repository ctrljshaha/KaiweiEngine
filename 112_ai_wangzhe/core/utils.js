export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3200;
export const WORLD_H = 900;
export const LANE_Y = 540;
export const LANE_MIN_Y = 292;
export const LANE_MAX_Y = 758;

export const ALLY_CRYSTAL_X = 180;
export const ENEMY_CRYSTAL_X = 3020;
export const ALLY_TOWER_X = 650;
export const ENEMY_TOWER_X = 2550;

export function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
}

export function distNodes(a, b) {
    return dist(a.x, a.y, b.x, b.y);
}

export function normalize(dx, dy) {
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.0001) return { x: 0, y: 0, len: 0 };
    return { x: dx / len, y: dy / len, len: len };
}

export function pointToSegmentDistance(px, py, ax, ay, bx, by) {
    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 0.0001) return dist(px, py, ax, ay);
    let t = (wx * vx + wy * vy) / lenSq;
    t = clamp(t, 0, 1);
    return dist(px, py, ax + vx * t, ay + vy * t);
}

export function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

export function textWidth(text, fontSize) {
    let width = 0;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code > 255) width += fontSize;
        else if (text[i] === " ") width += fontSize * 0.34;
        else if (text[i] === "." || text[i] === ":" || text[i] === "i" || text[i] === "l" || text[i] === "I") {
            width += fontSize * 0.34;
        } else {
            width += fontSize * 0.58;
        }
    }
    return Math.ceil(width);
}

export function createLabel(scene, text, x, y, w, h, options) {
    const opt = options || {};
    const label = new Label();
    label.setSize(w, h);
    label.setFont(opt.font || "font/ui.ttf", opt.size || 16);
    label.setText(text);
    const color = opt.color || [1, 1, 1, 1];
    label.setTextColor(color[0], color[1], color[2], color.length > 3 ? color[3] : 1);
    label.setColor(0, 0, 0, 0);
    label.setPosition(x, y);
    label.setUseCamera(opt.world === true);
    label.setOrder(opt.order === undefined ? -930 : opt.order);
    if (opt.hidden) label.setHide(true);
    scene.addNode(label);
    return label;
}

export function setTextColorAlpha(label, color, alpha) {
    label.setTextColor(color[0], color[1], color[2], alpha);
}

export function placeCenteredLabel(label, text, centerX, y, fontSize) {
    label.setText(text);
    label.setPosition(Math.round(centerX - textWidth(text, fontSize) / 2), y);
}

export function createSprite(scene, texture, x, y, w, h, options) {
    const opt = options || {};
    const sp = new Sprite();
    if (texture) sp.setTexture(texture);
    sp.setSize(w, h);
    sp.setPosition(x, y);
    const color = opt.color || [1, 1, 1, 1];
    sp.setColor(color[0], color[1], color[2], color.length > 3 ? color[3] : 1);
    sp.setUseCamera(opt.world === true);
    sp.setOrder(opt.order === undefined ? -900 : opt.order);
    if (opt.hidden) sp.setHide(true);
    if (opt.name) sp.setName(opt.name);
    scene.addNode(sp);
    return sp;
}

export function createRect(scene, x, y, w, h, rgba, order, world, hidden) {
    return createSprite(scene, null, x, y, w, h, {
        color: rgba,
        order: order,
        world: world === true,
        hidden: hidden === true,
    });
}

export function tryRemove(scene, node) {
    if (!node) return;
    try {
        scene.removeNode(node);
    } catch (e) {
        // A node may already have been removed by the engine.
    }
}

export function rgb(r, g, b, a) {
    return [r, g, b, a === undefined ? 1 : a];
}

export function setNodeColor(node, color, alpha) {
    node.setColor(color[0], color[1], color[2], alpha === undefined ? 1 : alpha);
}

export function randomRange(min, max) {
    return min + Math.random() * (max - min);
}
