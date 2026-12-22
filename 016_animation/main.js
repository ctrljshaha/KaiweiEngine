game.init();
var scene = new Scene();

var sp = new Sprite();
sp.setPosition(100,100);
sp.setSize(50,50);
sp.setColor(1,1,0,1);
sp.setTexturePlist("img/attack1.json","frame_000");
//sp.setTexture("img/attack1.png");
scene.addNode(sp);

////行动动画
var tween = new Tween();
tween.setFrom(20,100);//从设置其实状态，不设置默认node原状态
tween.setTo(200,200);//从node开始状态像设置状态靠拢
tween.setProp("size");//size大小 position位置 rotate旋转 opacity 透明度
tween.setEase("linear");//linear线性   easein 先慢后快     easeout 先快后慢     easeinout两头慢中间快
tween.setDuration(2);//多久执行结束
tween.setLoop(true);//是否循环
sp.runAnim(tween);

//换图动画
var frameAni=new FrameAnim();//支支持plist附图
frameAni.setPlist("img/attack1.json");//设置图片的plist文件
//var names=["frame_000","frame_001","frame_002","frame_003","frame_004"];
var names = frameAni.makeNames("frame_", 0, 6, 3);//生成数组函数 frame_前缀 0第一个编号 6一共多少个   3是000个数  
frameAni.setFrames(names);//图片名称数组

frameAni.setLoop(true);//是否循环
frameAni.setFps(20);        //图片替换时间1s替换多少帧
sp.runAnim(frameAni);
game.pushScene(scene);


game.run(); 