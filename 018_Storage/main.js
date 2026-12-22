
// 存储实例，演示引擎中的数据保存功能
// PC平台和网页平台通用，PC平台大小不限。网页中数据保存在浏览器，大小根据浏览器不同而定，一般小于5M
// 存储读取两个参数：key,value，读取时，key值相同即可

  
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
 
// 获取资源
var res = game.getResource(); // 获取资源对象
var texture = res.getTexture("img/logo.png"); // 获取纹理数据对象
//var texture = game.getResource().getTexture("img/logo.png"); // 另一种获取纹理数据对象
 
// 主窗口设置
var window = game.getWindow(); //获取游戏窗口
window.setIcon(texture); // 设置窗口图标
window.setTitle("开维游戏引擎-存储实例"); // 设置窗口标题
var w = window.getWidth(); // 屏幕宽带
var h = window.getHeight(); // 屏幕高度


// ----------------------------------------------------------------------------------------------
// 存储实例
// ----------------------------------------------------------------------------------------------

// 创建场景
var scene = new Scene();
scene.setColor(0.2,0.4,0.6,1);
game.pushScene(scene);

// 创建存储类
var storage = new Storage();

// 创建两个edit框，用于输入数据，第一个为key值，第二个为value值
var inputname = new Edit();
inputname.setPosition(10,10);
inputname.setSize(100,30);
inputname.setFont("font/st.ttf",18);
scene.addNode(inputname);
var inputValue = new Edit();
inputValue.setPosition(150,10);
inputValue.setSize(100,30);
inputValue.setFont("font/st.ttf",18);
scene.addNode(inputValue);

// 写入按钮
var button = new Label();
button.setPosition(280,10);
button.setSize(80,30);
button.setFont("font/st.ttf",18);
button.setText("    写入");
button.click((type,x,y)=>{
    var key = inputname.getText();
    var value = inputValue.getText();
    if(key.length>0){
        storage.setItem(key,value);       // 写入字符串数据
        storage.setInt("int1",100);       // 写入int数据
        storage.setFloat("float2", 1.5);  // 写入浮点数据
        storage.setBool("bool", true);    // 写入bool数据
    }
    
});
scene.addNode(button);


// 创建两个edit框，用于读取数据，第一个为key值和输入保持一致，第二个为value值
var outname = new Edit();
outname.setPosition(10,100);
outname.setSize(100,30);
outname.setFont("font/st.ttf",18);
scene.addNode(outname);
var outValue = new Label();
outValue.setPosition(150,100);
outValue.setSize(100,30);
outValue.setFont("font/st.ttf",18);
scene.addNode(outValue);

// 读取按钮
var button1 = new Label();
button1.setPosition(280,100);
button1.setSize(80,30);
button1.setFont("font/st.ttf",18);
button1.setText("    读取");
button1.click(()=>{
    var key = outname.getText();
    if(key != null && String(key).length > 0){
       var s = storage.getItem(key);                  // 读取字符串数据，如果key值不存在，返回默认值空字符串
       var sInt = storage.getInt("int1", 66);         // 读取int数据，如果key值不存在，返回默认值66
       var sFloat = storage.getFloat("float2", 8.8);  // 读取浮点数据，如果key值不存在，返回默认值8.8
       var sBool = storage.getBool("bool", false);    // 读取bool数据，如果key值不存在，返回默认值false
       outValue.setText(String(s));                   // 把key值内容输出到界面
       
       // 测试key操作
       var KeyNum = storage.size();                   // 读取key数量
       storage.removeItem(key);                       // 删除一个key值，再次读取时内容默认为空
       KeyNum = storage.size();                       // 读取key数量
       var arrayKey = storage.getKeys();              // 获取所有Key值，放在数组中
       var s0 = arrayKey[0];                          // 获取第一个key值
       var bEmpty = storage.contains("int1");         // 判断存储空间是否有内容为“int”的Key值，存在，返回ture
       storage.clear();                               // 清空所有key值
       KeyNum = storage.size();                       // 读取key数量
       bEmpty = storage.contains("int1");             // 判断存储空间是否有内容为“int”的Key值,此时已经清空，返回false
    }
});
scene.addNode(button1);

// 运行程序
game.run();



