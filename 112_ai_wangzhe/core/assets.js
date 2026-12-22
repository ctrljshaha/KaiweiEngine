const TEXTURE_PATHS = {
    arena: "img/arena.png",
    heroAlly: "img/hero_ally.png",
    heroEnemy: "img/hero_enemy.png",
    minionAlly: "img/minion_ally.png",
    minionAllyRanged: "img/minion_ally_ranged.png",
    minionEnemy: "img/minion_enemy.png",
    minionEnemyRanged: "img/minion_enemy_ranged.png",
    towerAlly: "img/tower_ally.png",
    towerEnemy: "img/tower_enemy.png",
    crystalAlly: "img/crystal_ally.png",
    crystalEnemy: "img/crystal_enemy.png",
    slash: "img/fx_slash.png",
    ring: "img/fx_ring.png",
    target: "img/fx_target.png",
    beam: "img/fx_beam.png",
    projectile: "img/fx_projectile.png",
    spark: "img/fx_spark.png",
    hit: "img/fx_hit.png",
    iconAtk: "ui/icon_atk.png",
    iconQ: "ui/icon_q.png",
    iconE: "ui/icon_e.png",
    iconR: "ui/icon_r.png",
    panel: "ui/panel.png",
    buttonGold: "ui/button_gold.png",
    buttonBlue: "ui/button_blue.png",
    minimap: "ui/minimap.png",
    titleCrest: "ui/title_crest.png",
    portraitAlly: "ui/portrait_ally.png",
    portraitEnemy: "ui/portrait_enemy.png",
};

let sharedAssets = null;

export function loadAssets() {
    if (sharedAssets) return sharedAssets;
    const resource = game.getResource();
    const result = {};
    const names = Object.keys(TEXTURE_PATHS);
    for (let i = 0; i < names.length; i++) {
        const key = names[i];
        result[key] = resource.getTexture(TEXTURE_PATHS[key]);
//        log("asset " + key + " " + result[key].getWidth() + "x" + result[key].getHeight());
    }
    sharedAssets = result;
    return result;
}
