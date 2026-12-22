
// 物理引擎实例，演示函数调用方法 [横屏]

// ----------------------------------------------------------------------------------------------
// 初始化引擎与环境
// ----------------------------------------------------------------------------------------------
var system = game.getSystemName();         // 获取系统名称：WINDOWS、WEB、WEIXIN
var webOS = game.getOS();                  // web页面所在的操作系统：Windows、macOS、Linux、Android、iOS、Unknown OS
var webDeviceType = game.getDeviceType();  // web页面所在的设备类型：PC、Phone、Pad
var webDpr = game.getDpr();                // web页面dpr值
var w, h;       // 屏幕宽高
var window;     // 窗口变量
var screenType; // 横屏还是竖屏
  
// 根据平台不同，设置屏幕分辨率
if (system == "WINDOWS")                       // windows平台
    game.init();                               // windows默认窗口大小为800*600，自适应
else if (system == "WEIXIN")                   // 微信小游戏
    game.initSize(canvas.width,canvas.height); // 微信窗口大小，默认横屏844*390，竖屏390*844
else if (system == "WEB") {                    // web平台，导出网页或安卓
    if (webDeviceType == "PC")                 // PC机上的浏览器
        game.init();                           // windows下浏览器默认窗口大小为800*600，自适应
    else if (webDeviceType == "Phone" || webDeviceType == "Pad") // 手机pad上的浏览器
        game.initSize(canvas.width/webDpr,canvas.height/webDpr); // 安卓导出时的逻辑分辨率
}
 
// 获取屏幕宽度和高度
window = game.getWindow(); // 获取资源对象
w = window.getWidth();     // 屏幕宽带
h = window.getHeight();    // 屏幕高度
screenType = (w>h)?"Landscape":"Portrait"; // 横屏Landscape 竖屏Portrait
game.setFPS(60);           // 设置帧率

// 增加场景
var scene = new Scene();
game.setFPS(500);
 scene.getPhysicsWorld().setGravity(0,400); // 设置重力加速度
scene.setDebugDraw(true);
// 碰撞回调：nodeA/nodeB 为碰撞双方节点，phase 为 "begin"（开始接触）/"stay"（持续接触）/"end"（分离）
// 注意：回调内不要销毁节点/刚体（销毁请延迟到帧末）
scene.getPhysicsWorld().setOnCollision((nodeA, nodeB, phase) => {
    if (phase == "begin") {
        log("collision begin"); // 小球每次落地弹起会触发一次 begin
    }
});

// 添加地面
var ground = new Sprite();
ground.setPosition(0,350);
ground.setSize(800,10);
ground.setColor(0,1,0,1);
scene.addNode(ground);
game.pushScene(scene);

// ----------------------------------------------------------------------------
// 演示：自由落体（组件式物理：PhysicsBody 组件挂载到节点，进场景自动模拟）
// ----------------------------------------------------------------------------
var ballBg = game.getResource().getTexture("yuan.png");
var ball = new Sprite(); // 添加小球
ball.setPosition(0,0);
ball.setSize(50,50);
ball.setTexture(ballBg);

// 地面刚体组件：方形（质量默认0，为静态刚体）
var groundBody = new PhysicsBody();
groundBody.setShapeBox();           // 地面使用方形
groundBody.setRestitution(1);       // 地面的弹性系数
groundBody.setFriction(1);          // 地面摩擦因数
ground.setPhysicsBody(groundBody);  // 挂载到地面节点（挂载后由节点接管）

// 小球刚体组件
var ballBody = new PhysicsBody();
ballBody.setMass(1);            // 设置质量(无质量的物体是静止的)
ballBody.setShapeSphere();      // 使用类型圆形
ballBody.setRestitution(1);     // 小球的弹性系数（0软泥不回弹）
ballBody.setFriction(1);        // 小球摩擦因数
var res = ballBody.getRestitution(); // 读取小球的弹性系数
log("Restitution = " + res);
var fri = ballBody.getFriction(); // 读取小球的摩擦系数
log("Friction = " + fri);

ball.setPhysicsBody(ballBody);  // 挂载到小球节点

// 增加小球（进场景后刚体自动注册进物理世界）
scene.addNode(ball);

//设置物体初速度（需在刚体注册进物理世界后设置）
ballBody.setVelocity(1,2);          // 设置小球初始速度，x方向速度，y方向速度
var speed = ballBody.getVelocity(); // 读取小球速度，返回数组 [vx, vy]
log("vx = " + speed[0] + " vy = " + speed[1]);

//给物体持久力
ballBody.setCentralForce(2, 0);
var force = ballBody.getCentralForce(); // 读取小球持久力，返回数组 [fx, fy]
log("fx = " + force[0] + " fy = " + force[1]);

//给物体默认瞬时冲量
ballBody.applyImpulse(20,0);


// ----------------------------------------------------------------------------
// 演示：刚体碰撞
// ----------------------------------------------------------------------------
var lab = new Label();
lab.setPosition(650,0);
lab.setSize(160,30);
lab.setFont("font/st.ttf",20);
lab.setText("刚体碰撞 Collis");
lab.click((type,x,y)=>{
   
    var collision = new Collision();
    collision.test();
    //game.pushScene(collision.scene1);
});
scene.addNode(lab);


// ----------------------------------------------------------------------------
// 演示：钟摆约束
// ----------------------------------------------------------------------------
var lab1 = new Label();
lab1.setPosition(650,50);
lab1.setSize(160,30);
lab1.setFont("font/st.ttf",20);
lab1.setText("点对点约束 Point");
lab1.click((type,x,y)=>{
  
    new TestPoint();
});
scene.addNode(lab1);


// ----------------------------------------------------------------------------
// 演示：滑动约束
// ----------------------------------------------------------------------------
var lab2 = new Label();
lab2.setPosition(650,100);
lab2.setSize(160,30);
lab2.setFont("font/st.ttf",20);
lab2.setText("滑动约束 Slider");
lab2.click((type,x,y)=>{
  
    new TestSlider();
});
scene.addNode(lab2);

// ----------------------------------------------------------------------------
// 演示：铰链约束
// ----------------------------------------------------------------------------
var lab3 = new Label();
lab3.setPosition(650,150);
lab3.setSize(160,30);
lab3.setFont("font/st.ttf",20);
lab3.setText("铰链约束 Hinge");
lab3.click((type,x,y)=>{
  
    new TestHinge();
});
scene.addNode(lab3);


// ----------------------------------------------------------------------------
// 演示：圆锥扭曲约束
// ----------------------------------------------------------------------------
var lab4 = new Label();
lab4.setPosition(650,200);
lab4.setSize(160,30);
lab4.setFont("font/st.ttf",20);
lab4.setText("圆锥扭曲约束 Cone");
lab4.click((type,x,y)=>{
  
    new TestConeTwist();
});
scene.addNode(lab4);

// ----------------------------------------------------------------------------
// 演示：角色
// ----------------------------------------------------------------------------
var lab5 = new Label();
lab5.setPosition(650,250);
lab5.setSize(160,30);
lab5.setFont("font/st.ttf",20);
lab5.setText("角色 Controller");
lab5.click((type,x,y)=>{
  
    new TestController();
});
scene.addNode(lab5);

// 运行游戏
game.run();