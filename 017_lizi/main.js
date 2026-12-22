game.init();
var scene = new Scene();
scene.setColor(1,0.9,0.8,1);
game.pushScene(scene);

var img = game.getResource().getTexture("slide.png");
var img1 = game.getResource().getTexture("yuan.png");
var fire = new ParticleSystem();
fire.setTexture(img1);
fire.setPosition(400, 300);
fire.setEmissionRate(80);
fire.setLife(0.8, 1.5);
fire.setSpeed(60, 120);
fire.setAngle(-100, -80);          // 向上喷射
fire.setGravity(0, -200);          // 火焰上升受微弱阻力
fire.setStartSize(20, 40);
fire.setEndSizeScale(0.1);        // 逐渐变小
fire.setStartColor(1.0, 0.6, 0.1, 1.0 );
fire.setEndColor(1.0, 0.1, 0.0, 0.0 );
fire.setBlendAdditive(true);       // 加色发光
fire.setLooping(true);
fire.play();
scene.addNode(fire);


var explosion = new ParticleSystem();
explosion.setTexture(img);
explosion.setPosition(400, 200);
explosion.setEmissionRate(0);          // 只靠爆发，不持续发射
explosion.setBurstCount(120);          // 一次爆发 120 个
explosion.setDuration(0.0);           // 发射器瞬时结束
explosion.setLooping(false);           // 只爆一次
explosion.setMaxParticles(200);
explosion.setLife(0.35, 0.8);        // 短寿命：爆炸瞬间
explosion.setSpeed(150, 420);          // 高速四散
explosion.setAngle(0, 360);            // 全方向
explosion.setEmitShape("CircleFill");
explosion.setEmitRadius(12.0);        // 小范围起爆点
explosion.setGravity(0, -120);         // 轻微下坠
explosion.setDamping(1.8);            // 空气阻力：快速减速形成炸开感
explosion.setStartSize(14, 26);
explosion.setEndSizeScale(0.25);      // 边飞边缩小
explosion.setRotationSpeed(-180, 180); // 碎片翻滚
explosion.setStartColor( 1.0, 0.95, 0.7, 1.0);  // 白热核心
explosion.setEndColor(1.0, 0.25, 0.0, 0.0 );   // 橙红 → 透明
explosion.setBlendAdditive(true);      // 加色发光
explosion.setAutoRemove(false);        // 复用节点，不自动删除
explosion.play();
scene.addNode(explosion);

game.run();
