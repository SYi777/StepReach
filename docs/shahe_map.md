# 沙河校区地图与交接门

三维演示使用 [沙河配送路网](../examples/shahe_delivery.json)。项目把西门校内侧设为取货站和待机基地，西门位置参考 [OpenStreetMap 节点 8628310716](https://www.openstreetmap.org/node/8628310716)。取货站与充电设施均为演示设定。

## 九个送达点

[楼门核对图及坐标表](shahe_entrances.md)列出了原七个圈选点与当前九个交接点的对应关系。学生地图标注了雁西园各楼的独立入口，旧模型假定的两处共用门厅已经移除。雁北园 4 号楼改用西侧架空廊，雁南园 1、2、4 号楼改用南侧入口。门外停车中心至模型墙线均约 3 米。

**入口按首层符号与楼翼关系推定，未经现场测量。** 非配送的人行门单独存放在 `walkins`，不会生成订单。雁西园 5、6 号楼开通情况待核，仅 5 号楼参与本次仿真。

[门位表](../assets/shahe_doors.json) 中的 `wall` 是门所在外墙的位置。路网中同一 `poi_id` 的 `x, y` 是门外停车点，`yaw` 指向门口。楼体之间即使留有通道，调度也只沿路网中明确列出的边行驶。

## 建模依据

- [北邮 2026 年迎新平面图](https://welcome.bupt.edu.cn/info/1002/1186.htm)用于核对楼区、楼号和建筑相对位置。[学生手绘参考图（2026 年 10 月）](https://attach.guide.byrdocs.org/ShaheCampus.png)用于辨识内院、连廊、下穿和步道。手绘图本身也注明存在误差。[BUPT 生存指南](https://github.com/byrdocs/bupt-survival-guide)项目声明采用 CC BY-NC-SA 4.0。
- [校后勤部通知](https://hq.bupt.edu.cn/info/1010/1613.htm)确认雁西园 1–4 号楼配套设施。模型补齐 5、6 号楼的示意轮廓。综合体育馆、北区食堂、学生宿舍Ⅳ区、科研楼和学院新楼按资料标为在建，西侧新运动场按待建处理。建设信息参考[校方校区示意图](https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf#page=1)和[北京市科委建设进展](https://kw.beijing.gov.cn/xwdt/kcyx/xwdtscyqld/202607/t20260721_4774455.html)。楼高、外观、树木和施工边界均为近似值。
- 西门参照上述校方资料首页实拍。立面、色彩和窗格参照 Faranten 在 Wikimedia Commons 发布的[雁南园](https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg)、[食堂](https://commons.wikimedia.org/wiki/File:BUPT_shahe_canteen.jpg)、[教学区](https://commons.wikimedia.org/wiki/File:BUPT_shahe_all.jpg)、[教学楼](https://commons.wikimedia.org/wiki/File:BUPT_shahe_teaching.jpg)与[图书馆](https://commons.wikimedia.org/wiki/File:BUPT_shahe_library.jpg)照片，原照采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。校方图、手绘图与校园照片仅供比对，未嵌入演示页。
- 场景材质取自 [Poly Haven 的 CC0 素材库](https://polyhaven.com/license)，包括[红砖](https://polyhaven.com/a/red_brick)、[混凝土铺砖](https://polyhaven.com/a/concrete_tiles_02)、[草地](https://polyhaven.com/a/leafy_grass)与[沥青](https://polyhaven.com/a/asphalt_02)。[天空全景](https://ambientcg.com/a/DaySkyHDRI069A)来自 [ambientCG（CC0）](https://docs.ambientcg.com/license/)，只用于背景。
- [底图数据](../assets/shahe_topdown.json)中的部分道路、建筑和水系来自 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。Three.js 使用 [MIT 许可](../demo3d/vendor/LICENSE-three.txt)。[BUPT-Summer](https://github.com/Li-Guoyu-BUPT/BUPT-Summer) 尚未为原创美术指定对外许可，本项目没有复制其模型或代码。

## 建筑图纸与实景复核

| 对象 | 公开依据 | 对模型的影响 |
| --- | --- | --- |
| 图书馆 | [校园设计资料 §4.2 总平面与剖轴测图](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)、[北邮图书馆导览第 7 页](https://libportal.bupt.edu.cn/infoserver/infoneirong/kejiandoc/2019/%E7%AC%AC%E4%B8%80%E8%AE%B2-%E5%9B%BE%E4%B9%A6%E9%A6%86%E8%B5%84%E6%BA%90%E4%B8%8E%E6%9C%8D%E5%8A%A1%E5%85%A8%E6%99%AF%E6%89%AB%E6%8F%8F.pdf#page=7)、[官方线稿](https://vi.bupt.edu.cn/info/1092/1041.htm) | 从设计图读取外弧半径约 57.2 米、檐口约 23.45 米、女儿墙约 24.35 米。分开搭建砖座、阅览层、连廊和两侧配楼。东南庭院的三处开口、外梯、窗带和导视牌参照项目组提供的近景调整。 |
| 宿舍 | [北邮招生网公寓实拍](https://zsb.bupt.edu.cn/info/1044/1698.htm)、[基建处验收页面](https://jjc.bupt.edu.cn/info/1009/1252.htm)、[雁西园阳台实拍](https://guide.byrdocs.org/沙河校区/雁西园四人间/) | 雁北与雁南按约六层的窗格比例区分通风百叶、窗裙和檐带。雁西参考宽玻璃封窗。实际楼层、竖字和九处雨篷门牌仍需现场核准。 |
| 教学实验楼与食堂 | [中国建筑设计研究院项目页](https://cadg.com.cn/cn/works/612/)、[设计资料 §4.1、4.3 与 4.4](https://tuijb.lsnu.edu.cn/info/1069/1476.htm) | 按院落、退台和报告厅重分楼体，恢复实验楼折线端墙、下沉西院及餐厅采光顶和跨楼连廊。 |
| 甲子钟、北邮星 | [甲子钟线稿](https://vi.bupt.edu.cn/info/1092/1044.htm)、[北邮星线稿](https://vi.bupt.edu.cn/info/1092/1046.htm) | 扇形钟架、四面表盘和三脚钢塔均单独建模。 |
| 校园道路、楼顶与周边 | [北邮校园实拍](https://vi.bupt.edu.cn/info/1102/1076.htm)、[南区食堂东北侧全景](https://commons.wikimedia.org/wiki/File:BUPT_shahe_all.jpg)、[北邮图书馆外景](https://zsb.bupt.edu.cn/info/1044/1694.htm)、[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) | 观察行道树间距、宿舍集热板、女儿墙、楼梯间、绿地和外围街区。校区中心处的影像元数据标注 2026 年 1 月，较晚的在建项目按迎新示意图补充。未在仓库内分发参考照片或卫星图。 |
| 体育馆与在建片区 | [北京市建设工程招标计划](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20241010/4690640.html)、[屋面光伏项目资料](https://www.powerbeijing.com/newa_s32691.html) | 根据[规划公示转载图](https://www.sohu.com/a/870071214_121123521)调整为白色连檐、两片四坡屋面，分楼核对见[生活服务与在建区](shahe_service_refs.md)。 |
| 南门、景观湖 | [南门实拍](https://commons.wikimedia.org/wiki/File:BUPT_shahe_gate.jpg)、[北邮校园建设图文](https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml)、[湖区步道](https://math.bupt.edu.cn/info/1047/1732.htm) | 按[校名侧墙近景](https://dmxcute.fun/images/nanmen.jpg)搭建浅色弧墙、敞开中轴、圆形铺地、折桥、亲水栈台和沿岸廊架。南门用于漫游，配送仍从西门出发。 |

图纸为公开设计阶段资料，未取得完整竣工图、实测点云或门禁数据。外围楼群与树带用于远景衔接，不能按真实地物定位。待建地块没有开放配送边。施工机械、绿化和积雪用来表现环境，未按具体日期复原。

### 本轮逐栋细节

- [公寓](../demo3d/residences.js)按照[雁西园后勤实拍](https://hq.bupt.edu.cn/info/1010/1613.htm)区分金属吊顶、圆灯、管灯和门牌，架空廊增加底板、横梁与管线。门后空间、闸机、花箱和台面属于演示布置。楼牌显示实际楼号，地图编号只用于定位。
- [教学区](../demo3d/school_details.js)参考校方[公共教学楼](https://vi.bupt.edu.cn/info/1092/1045.htm)和[教学实验综合楼](https://vi.bupt.edu.cn/info/1092/1043.htm)线稿，分开处理遮阳构件、院落窗墙与玻璃入口。人文、马克思主义学院和部分办公立面按邻近楼群推定。
- [餐厅、医务室、体育馆及施工区域](../demo3d/service_details.js)参考[餐饮区实拍](https://zsb.bupt.edu.cn/info/1044/1699.htm)和[科研楼钢结构进展](https://news.10jqka.com.cn/20261117/c681909986.shtml)。依据[北区食堂采购计划](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440713.html)地上 5543 平方米，暂按三层、每层约 62 × 30 米估算。施工进度、出入口与立面布置保留示意性质。
- [图书馆](../demo3d/library.js)增加屋面板、天窗、弧边女儿墙、门厅、书墙、栏杆与通风设备。[图书馆楼梯定位](shahe_landmark_refs.md)列出公开总图、剖轴测和南立面实拍。五秒冬景漫游与演示使用相同的南翼入口网格。

## 影像核对与资料边界

进入任一校园机位后点「建模依据」可离线查看观察结论与推定内容。点资料行才会联网打开原网页。未在模型内使用原视频、音乐或截图。可在 [机位与资料索引](../assets/shahe_references.json) 查看每个地点的出处。

- [图书馆与南门](shahe_landmark_refs.md)记录幕墙、阶梯、标识与南门两翼的参考图和估算项。
- [教学区](shahe_teaching_refs.md)按七组列出公共教学楼、教学实验综合楼、智慧教学楼、工程实验楼、理学楼及学院组团的依据。新机位 `#teachcorner` 与 `#redcourt` 从东南和西南角分别查看公共教学楼与数媒组团。
- [餐厅、医务室、活动中心、体育馆与在建区](shahe_service_refs.md)对照实拍和方案。工程建设过程用相对位置与形体表达。
- [西门、公寓、运动场和视频时间点](shahe_video_refs.md)区分 2019、2022 年影片里可见的构造和较晚的研究生公寓规划。

## Blender 工程和渲染流程

下载 [BUPT-Shahe.blend](../demo3d/BUPT-Shahe.blend) 即可编辑。已打包贴图，使用 Blender 4.5 LTS 和 Cycles 测试。按小键盘 0 切换相机，按 F12 渲染。默认 Library 为图书馆冬景。Gate1 至 Gate9 对应门位表顺序，可在大纲视图中选中镜头后按 Ctrl + 小键盘 0 切换。车体停放在示例订单对应的交接位置，回放时间、实时订单和故障在 HTML 里查看。

网页和 Blender 使用同一套楼体与校园坐标。网页以实例化构件和实时贴图为主，Blender 增加了材质节点、冬季庭院、光线追踪和独立树模。建筑细节按楼归组，进入编辑模式用 L 可选中独立构件。网页「高清图集」展示 Cycles 静帧，点击「进入 3D」切换到对应的网页实时视角。两种光照和植被精度不同。

### 地图里的 Blender 光影

- 用 `#northline` 看鸿雁路南侧两楼的北沿。此机位使用正交投影，点击「对齐线」开关标记。用 `#teachlink` 观察公共教学楼西翼与斜向门廊的连接，`#teachwalk` 看底层通道。转动后回到透视相机，重新按标记按钮可以恢复核对视角。详见[位置与道路](shahe_streets.md)。

- [逐楼核对清册](shahe_building_index.md)覆盖 89 个建筑分块。用 `#labwest` 看[实验楼双翼退台](shahe_teaching_refs.md)，`#labcourt` 看报告厅前的下沉西院，`#teachcorner` 看[公共教学楼](../demo3d/public_teaching.js)的斜向柱廊和弧檐，`#labstreet` 看实验综合楼退台，`#librarysouth` 看图书馆外梯，`#s2` 看灰砖门厅，`#foodbridge` 看餐厅连桥，`#dormstreet` 看雁南园。旋转机位时，[实时渲染器](../demo3d/orbit.js)按视角计算接触阴影和玻璃反射。超过 550 万像素时跳过全屏遮蔽，WebGL 1 保留普通光照。镜头落入楼体时沿视线移出建筑轮廓，架空层按净高处理。

- 九处交接门与 58 个校园地标增加独立 Cycles 机位。网页仅在进入对应视角时解码，移动相机后切换到实时网格。入口参数见门位表，地标机位见[漫游表](../assets/shahe_views.json)。图书馆南翼柱廊保留实时冬景。图书馆礼仪大阶、西南直梯和实验楼西侧另有 2240 × 4000 的竖屏渲染，南立面与梯顶回望使用 1120 × 2000 的竖屏渲染。横竖屏共用机位和横向视野。链接末尾可用 `#plan` 打开核对图，或用 `#poi_dropoff_yanxi_2` 直达雁西园 2 号楼。

- 打开「全景」或「俯视」时，[镜头参数](../demo3d/aerial/lenses.json)把 Cycles 的 4096 × 2560 环境渲染与浏览器的三维坐标对齐。楼体网格继续参与深度测试，车辆、路线、路障和到达记录取自当前回放。图层中未烘入车队和调度状态。
- 「360°」可以从 145 米高空环视校园。图书馆庭院、湖畔和实验楼西院是独立近地机位，仅展示环境。四个机位都可以拖动和变焦，切换时保留回放时间。全景和漫游照片按需解码，共用两个缓存位置。链接末尾可以使用 `#sphere`、`#library360`、`#lake360`、`#lab360`。
- 调度全景旋转、平移或缩放超出预渲染范围后，浏览器改用实时几何。4096 × 4096 的正交地面贴图记录了同一场景的阴影和反射光。返回「全景」恢复预设镜头。角度切换时光照、树冠和材质细节会有变化。二维兼容模式没有全景入口。

### 重新生成

生成 HTML 后，在安装了 Node.js、Playwright、Chrome 和 Blender 的机器上执行以下命令。Playwright 仅用于在本机导出场景，浏览演示无需这些开发依赖。若 Blender 未加入 PATH，请替换为可执行文件完整路径。

```powershell
# 先按交接手册配好 Python 环境。额外的构建工具仅安装到本机 outputs。
npm install --prefix outputs/render-tools --no-save playwright@1.62.1 sharp@0.35.6
$env:NODE_PATH = (Resolve-Path "outputs/render-tools/node_modules").Path
node demo3d/blender/export.cjs demo3d/StepReach-3D.html outputs/shahe-stage
node demo3d/blender/compact_atlases.cjs outputs/shahe-stage
blender -b --factory-startup --python-exit-code 1 -P demo3d/blender/campus.py -- outputs/shahe-stage outputs/BUPT-Shahe.blend
blender -b outputs/BUPT-Shahe.blend --python-exit-code 1 -P demo3d/blender/render.py -- outputs/renders 100 32 Library Drum Gate1 Gate6 Lakeside Lakes SouthGate Campus Athletics Residence Laboratory
blender -b outputs/BUPT-Shahe.blend --python-exit-code 1 -P demo3d/blender/aerial.py -- demo3d/aerial 100 24
blender -b outputs/BUPT-Shahe.blend --python-exit-code 1 -P demo3d/blender/film.py -- outputs/Shahe-Library.mp4
blender -b outputs/BUPT-Shahe.blend --python-exit-code 1 -P demo3d/blender/teaching_walk.py -- outputs/Shahe-Teaching.mp4
Copy-Item outputs/renders/*.jpg demo3d/renders/
Copy-Item outputs/Shahe-Teaching.mp4 demo3d/
Copy-Item outputs/BUPT-Shahe.blend demo3d/
.venv\Scripts\python.exe build_demo.py --out demo3d/StepReach-3D.html
```

本次使用 Blender 4.5.9 和本机 Chrome。压缩步骤只重编码暂存目录的大型 PNG 图集，逐字节对比解码后的 RGBA 像素，相同且更小时才替换。若只需要浏览校园或运行调度，无需执行这组命令。两个输出 MP4 的脚本和对应影片复制命令可按需跳过。

导出器把网页渲染器中的网格、UV、材质图和实例矩阵写入本机中间目录。每次改动几何后，先按下一节命令重建网页，再导出 Blender 场景。若在 Blender 中手动修改楼体，先把变更同步到实时网格，再生成各机位和地面贴图，否则遮挡可能错位。更改 Blender 中的模型不会反向更新配送路网。

## 修改与复核

1. 使用以米为单位的项目坐标，x 向东、y 向北。调整[主体建筑与门厅](../shahe_scene.py)或[扩建区域](../shahe_expansion.py)后，同步修改门位表、停车点、对应节点和接驳线。保留 `poi_id`，重新计算路段长度、通行时间和停车朝向。
2. 在仓库根目录运行以下命令。生成器会检查路网中心线与地面楼体之间的间距。0.8 米是模型检查阈值，现场仍需复核门槛、坡道、净宽和通行许可。

```powershell
.venv\Scripts\python.exe build_demo.py --out demo3d/StepReach-3D.html
.venv\Scripts\python.exe -m unittest discover -s tests -v
```

重启[本机演示](dispatch_demo.md)后，从近景核对车辆是否停在指定门外。未完成现场验证的路段保持 `verified_for_real_robot: false`。
