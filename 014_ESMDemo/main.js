import { CONF } from "./core/env.js";
import { createLoginScene } from "./core/login.js";
game.init();
game.setFPS(CONF.fps);
game.pushScene(createLoginScene());
var di = game.g
game.run();