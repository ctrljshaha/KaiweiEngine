import { loadAssets } from "./core/assets.js";
import { AudioManager } from "./core/audio.js";
import { WangzheGame } from "./core/game.js";

game.initSize(1280, 720);
game.setFPS(60);

const windowRef = game.getWindow();
windowRef.setTitle("王者峡谷 · 2D MOBA");

const assets = loadAssets();
try {
    windowRef.setIcon(assets.titleCrest);
} catch (e) {
    // Window icons are not supported on every target.
}

const audio = new AudioManager();
const store = new Storage();
let currentGame = null;

function launchGame() {
    currentGame = new WangzheGame({
        assets: assets,
        audio: audio,
        store: store,
        onRestart: () => {
            game.popScene();
            launchGame();
        },
    });
    return currentGame;
}

launchGame();

game.run();