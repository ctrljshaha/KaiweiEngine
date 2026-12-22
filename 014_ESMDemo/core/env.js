export const CONF = {
    fps: 60,
    bg: [0.12, 0.18, 0.28]
};

export function describe(tag) {
    log("[env] " + tag + " fps=" + CONF.fps);
}