import { CONF, describe } from "../core/env.js";

export function createLoginScene() {
    const scene = new Scene();
    scene.setColor(CONF.bg[0], CONF.bg[1], CONF.bg[2], 1);
    describe("login scene created");
    var node = new Sprite();
    node.setSize(100,100);
    node.setColor(1,0,0,1);
    scene.addNode(node);
    
    var tex = game.getResource().getTexture("3.jpg");
    node.setTexture(tex);
    return scene;
}