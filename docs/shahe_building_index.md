# 沙河校区建筑与连廊核对清册

按场景中的楼名或 ID 搜索下表，点开相应资料即可核对模型。全图共 **88 个建筑分块**，其中 73 个标为已用、2 个为示意、13 个为在建。同一栋楼可能拆成楼翼、退台、连廊和门厅，不能用分块数统计校园楼栋。

在演示的「建模依据」中选择「全校 88 个分块」，可按楼名、分块 ID 或资料类型查找，展开条目后可直接转到关联视角。

这 58 组记录中，27 组有局部实拍，9 组主要看俯视影像，10 组参考同组建筑，8 组按方案，4 组主要参考工程资料。分类反映每组最主要的可核对资料，不能据此认定同组中各个立面都有独立照片。

对应机位、依据和待核部分见[分块记录](../assets/shahe_survey.json)。分区细节见[公寓](shahe_dorm_survey.md)、[东区](shahe_east_survey.md)和[餐厅与生活设施](shahe_service_survey.md)。

清册取自[主场景](../shahe_scene.py)、[图书馆](../shahe_library.py)和[扩展区](../shahe_expansion.py)。楼名及相对位置以[北邮迎新图](https://welcome.bupt.edu.cn/info/1002/1186.htm)为主，[学生绘制的校园图](https://attach.guide.byrdocs.org/ShaheCampus.png)补充架空通道和院落关系。**模型未经逐栋测绘。** 照片能核对取景面，设计图反映方案，施工公告只能证明相应工程及公告所列信息。开通情况、净空、台阶和停车范围须现场确认。

## 沿配送路线查公寓

编号 01 至 09 对应[交接点核对图](shahe_entrances.md)。交接门方向来自模型，详细依据见[公寓实拍与方案比对](shahe_video_refs.md)。

| 楼栋与分块 ID | 可核对的资料与特征 | 推定或待核实 |
| --- | --- | --- |
| 雁北园 1、2 号及 2 号楼连廊 · `yb1` `yb2` `yb2pass` | [北邮公寓照片](https://zsb.bupt.edu.cn/info/1044/1698.htm)及[住宿指南](https://guide.byrdocs.org/沙河校区/住宿条件/)可对照院落、窗带和蓝色竖板。 | 连廊开口宽度、底层柱距及准确门厅位置。 |
| 雁北园 3、4 号及东连廊 · `yb3` `yb4` `yb4n` `yb4low` `yb4pass` · [公寓逐栋复核](shahe_dorm_survey.md) | [骑行 02:48](https://www.bilibili.com/video/BV1G5411Q7oN/?t=168)可看首层窗栏和门篷。02 号点设在 4 号楼西侧架空廊。 | 实拍可见同区构造，不能据此认定具体门牌及开门方向。 |
| 雁北园 5、6 号及北连廊 · `yb5` `yb6` `yb56` | [学生校园图](https://attach.guide.byrdocs.org/ShaheCampus.png)可辨北排楼体、折角和连通关系。 | 楼翼长度、廊底净高和行人门位。 |
| 雁南园 1 号、东翼与连廊 · `yn1` `yn1e` `yn1b` | [雁南园实拍](https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg)可比对首层与上部窗格。01 号点靠东翼南侧。 | 架空廊内的门位和停车空间。 |
| 雁南园 2 号、东翼与过街廊 · `yn2` `yn2e` `yn2b` | [交接点图](shahe_entrances.svg)可对照 03 号点与快递站北侧过街廊的关系。 | 图中接驳线为模拟路线，穿楼段通行条件未核。 |
| 雁南园 3 号、北廊、东翼及南侧连廊 · `yn3` `yn3n` `yn3e` `yn3b` | [学生校园图](https://attach.guide.byrdocs.org/ShaheCampus.png)可核对两段廊道与相邻院落。 | 两段廊道各自的跨度、柱位和门禁情况。 |
| 雁南园 4、5 号 · `yn4` `yn5` | [骑行 04:57](https://www.bilibili.com/video/BV1G5411Q7oN/?t=297)可辨彩色窗间板。04 号点为 4 号楼南门，北侧另有人行入口。 | 色板排列及南门位置。5 号楼不接单。 |
| 雁西园 1、2、3、4 号 · `yanxi_1` `yanxi_2` `yanxi_3` `yanxi_4` | [后勤部实拍](https://hq.bupt.edu.cn/info/1010/1613.htm)核对入口吊顶和灯具。[方案公示图](https://www.sohu.com/a/870071214_121123521)可辨折翼与屋面。05 至 08 号点按楼号顺序独立设置。 | 主体按十层表现。方案中的高度指标不能直接当作每栋实测值，四处门心均待核。 |
| 雁西园 5、6 号 · `yanxi_5` `yanxi_6` | [公示鸟瞰](https://q5.itc.cn/q_70/images03/20250312/01c4209613af4226ac58c63e5038606f.png)可辨西侧短翼和斜向楼体。 | 两栋均为**示意**，暂按九层表现。09 号点设在 5 号楼南侧，启用情况待查。6 号楼只设人行门。 |

## 教学区与图书馆

[教学区外观说明](shahe_teaching_refs.md)列出了建议观察角度。[图书馆核对记录](shahe_landmark_refs.md)说明了入口、庭院及弧形外墙的细节取舍。

| 楼栋与分块 ID | 可核对的资料与特征 | 推定或待核实 |
| --- | --- | --- |
| 公共教学楼西区、北翼、东区 · `teach_w` `teach_n` `teach_e` | [北邮街角实拍](https://vi.bupt.edu.cn/info/1102/1078.htm)、[建筑线稿](https://vi.bupt.edu.cn/info/1092/1045.htm)可核对弧形转角、深色砖墙与竖向高窗。 | 转角半径和不同楼翼的标高。 |
| 公共教学楼北连廊、内院连厅、东南挑檐 · `teach_mid` `teach_hall` `teach_pass` | [湖侧远景](https://vi.bupt.edu.cn/info/1102/1077.htm)、[北邮内院实拍](https://jjc.bupt.edu.cn/__local/E/9C/B0/60CC02DFD582467B441F239EFC7_2AB82CF8_3E812D.jpg)和[平面轮廓](https://www.openstreetmap.org/way/1458664382)可比对露天院子、内院短平台、架空柱廊及东南挑檐。 | 北连廊的开口、内院连厅的用途、平台标高及台阶尺寸。 |
| 教学实验综合楼主体、报告厅 · `12463933` `919010294` | [中国建筑设计研究院项目页](https://cadg.com.cn/cn/works/612/)、[设计资料第 4.1.3 节](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)与[西院实景](https://www.bupt.edu.cn/_mediafile/bupt/upload/image/201501/04%289%29.jpg)用于重建五层主体、下沉西院和独立报告厅的灰框与弧面。 | 屋面设备、报告厅门洞和院内台阶按图估算。 |
| 实验楼北翼四级退台 · `lab_n` `lab_n2` `lab_n3` `lab_n4` | [第 4.1.3 节平面图](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)可对照从低到高的四级屋顶。[西北街角照片](https://tuijb.lsnu.edu.cn/__local/1/FD/A6/232E1CFB2BC1B0A08FBB70BB933_E1050659_FC17.jpg)显示的是水平砖梁和后退开口。 | 退台与周边道路的距离、栏杆和绿化范围。 |
| 实验楼南翼四级退台 · `lab_s` `lab_s2` `lab_s3` `lab_s4` | [校方湖畔实拍](https://vi.bupt.edu.cn/info/1102/1073.htm)与同一平面图可比对南侧轮廓。按[西立面线稿](https://vi.bupt.edu.cn/info/1092/1043.htm)重建横折端墙，移除贯通两翼外侧的长梯。 | 楼层开口、植被与外廊封闭状态。 |
| 图书馆北翼、南翼 · `lib_n` `lib_s` | [第 4.2 节总平面与剖轴测](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)可核对砖砌基座和中部东西向内街。 | 两翼外墙的退进深度。 |
| 南入口平台、北翼和南翼门厅 · `lib_landing` `lib_n_door` `lib_s_door` | [室外楼梯实拍](https://vi.bupt.edu.cn/info/1102/1080.htm)、[图书馆导览第 7 页](https://libportal.bupt.edu.cn/infoserver/infoneirong/kejiandoc/2019/%E7%AC%AC%E4%B8%80%E8%AE%B2-%E5%9B%BE%E4%B9%A6%E9%A6%86%E8%B5%84%E6%BA%90%E4%B8%8E%E6%9C%8D%E5%8A%A1%E5%85%A8%E6%99%AF%E6%8F%8F.pdf#page=7)可区分主入口与内街首层入口。 | 平台厚度、入口净宽和门扇数量。 |
| 西配楼、东配楼、弧形阅览区 · `lib_w` `lib_e` `lib_reading` | [北邮图书馆外景](https://zsb.bupt.edu.cn/info/1044/1694.htm)与[建筑线稿](https://vi.bupt.edu.cn/info/1092/1041.htm)可核对弧面、遮阳片和凸出体块。 | 窗扇排列及两端与弧面交界的实际构造。 |
| 南北连廊、东南平台 · `lib_bridge` `lib_arcade` | [门廊实拍](https://vi.bupt.edu.cn/info/1102/1079.htm)可见圆柱和深梁。南北连廊依设计图跨过内街。 | 柱距、梁截面、平台收口及桥下净空。 |

## 东区院楼

| 楼栋与分块 ID | 可核对的资料与特征 | 推定或待核实 |
| --- | --- | --- |
| 智慧教学楼 S1 · `smart` | [北邮会议手册第 44–45 页](https://sh.bupt.edu.cn/__local/F/E1/E8/25DA21E5B6F6D49E68BC2082369_7710F621_2F5110.pdf#page=44)附楼外照片及二、三层教室平面，可比对楼梯、电梯与走廊。 | 手册为会务导览，未标建筑尺寸。 |
| 人文学院 · `human` | [校园图](https://welcome.bupt.edu.cn/info/1002/1186.htm)用于定位，[东区建设记录](https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml)用于比对相邻楼体。 | 西面凸窗和材料参照邻楼，缺少单栋各面实拍。 |
| 马克思主义学院 · `marx` | [学院官网照片](https://mtri.bupt.edu.cn/images/banner2.jpg)可核对灰砖、深窗、金色中英文标识及侧面门厅。 | 照片未标取景方向。模型中的临街面、入口朝向及院系实际占用范围仍需核实。 |
| 工程实验楼东翼、主体、西配楼及东区连廊 · `east_a` `east_b` `east_c` `east_d` | [北邮工程实验楼照片](https://vi.bupt.edu.cn/info/1102/1075.htm)与[设计资料第 4.4 节](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)可核对 S2、S3 组团院落、灰砖及两桥间的折返楼梯。西配楼凹角保留竖窗。 | 模型按方位拆分，分块与 S2、S3 的对应边界、连廊净高待核。 |
| 数字媒体与设计艺术学院 · `1099680764` | [基建修缮部竣工照片](https://jjc.bupt.edu.cn/__local/1/97/B2/E09F646202ED7A1AE8D681533E8_6FC557E5_53B0E9.jpg)可见红砖体块、偏置白框和底层架空。 | 框体倾角、窗洞进深及背面院墙。 |
| 网络空间安全学院 · `1099680763` | [学院摄影展实拍](https://scss.bupt.edu.cn/__local/1/7A/41/B556509F0F5E3F122C27694F0F3_2E482C0B_78700.jpg)可核对浅色雨棚、双语字标、灰砖与分格窗。 | 顶棚进深、入口横向位置与东侧连接形式待核。 |
| 智能工程与自动化学院 · `east_auto` | [学生详图](https://attach.guide.byrdocs.org/ShaheCampus.png)、[三个学院楼建设记录](https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml)和[竣工照片右侧](https://jjc.bupt.edu.cn/__local/1/97/B2/E09F646202ED7A1AE8D681533E8_6FC557E5_53B0E9.jpg)对应临鸿雁路南翼。 | 项目建设期称现代邮政楼。院系占用边界与楼后连接待核。 |
| 理学楼 · `1101746101` | [北院实拍](https://math.bupt.edu.cn/info/1054/1849.htm)、[理学楼位置图](https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf#page=1)和[理学院楼方案及施工照](https://news.sina.com.cn/c/2021-05-25/doc-ikmxzfmm4621265.shtml)可核对北侧院落与东南转角。 | 玻璃转角出挑深度、坡道与东端楼梯位置。 |

## 生活服务与办公

[服务楼资料说明](shahe_service_refs.md)详列立面做法。风味餐厅、教工餐厅、综合办公楼和学生活动中心之间的四处步行桥由[连廊脚本](../demo3d/academic.js)直接生成，随楼组展示，无独立建筑 ID。

| 楼栋与分块 ID | 可核对的资料与特征 | 推定或待核实 |
| --- | --- | --- |
| 风味餐厅 · `685054785` | [骑行 07:13](https://www.bilibili.com/video/BV1G5411Q7oN/?t=433)可比对灰色钢桥、白色板带、玻璃顶及西点招牌。 | 店面落位和雨篷支架间距。 |
| 教工餐厅 · `685054787` | [会议手册第 44 页](https://sh.bupt.edu.cn/__local/F/E1/E8/25DA21E5B6F6D49E68BC2082369_7710F621_2F5110.pdf#page=44)、[骑行 20:34](https://www.bilibili.com/video/BV1G5411Q7oN/?t=1234)可对照临街的暗砖和横向白色构件。 | 影像中局部窗格归属和台面出挑尺寸。 |
| 综合办公楼 · `685054786` | [一期设计第 4.3 节](https://tuijb.lsnu.edu.cn/info/1069/1476.htm)可辨东北楼角和连桥关系。 | 连桥门厅、北面遮阳构件和办公分区。 |
| 学生活动中心 · `685054788` | [校方外景](https://vi.bupt.edu.cn/info/1102/1082.htm)、[内街夜景](https://zsb.bupt.edu.cn/__local/0/1B/EB/9DFF56E47FCA0DE91A0593AB23F_27B90F3D_837C1.jpg)可核对铜红面板、暗色条窗及玻璃下层。 | 外梯分段、玻璃顶和扶手位置按同一区域影像补绘。 |
| 湖区学生餐厅 · `1099681651` | [校方正面照片](https://vi.bupt.edu.cn/info/1102/1081.htm)、[骑行 19:48](https://www.bilibili.com/video/BV1G5411Q7oN/?t=1188)可见灰砖、双层栏板与竹架。 | 入口落位、背侧开窗和竹丛范围。 |
| 信息楼、保卫处 · `ynInfo` `ynInfo2` | [校区示意图](https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf#page=1)和[学生地图](https://attach.guide.byrdocs.org/ShaheCampus.png)可核对雁南园西北角位置。 | 暂无可靠的单体立面全照。楼高、屋顶及入口均按邻楼估算。 |
| 医务室 · `919010297` | [骑行 07:44](https://www.bilibili.com/video/BV1G5411Q7oN/?t=464)显示高低两排窗、白色防护栏和蓝色压顶。 | 入口位置、门头字样和标识细节。 |
| 基建修缮部 · `685054971` | [迎新图](https://welcome.bupt.edu.cn/info/1002/1186.htm)可核对西门北侧位置。 | 缺少车间近景，卷帘门数量、排风设备与高窗为示意。 |

## 在建与规划区域

以下 13 个分块在模型中均标为在建。场景混合呈现设计外观及施工中的局部结构，不反映某一天的完整工地状态。

| 楼栋与分块 ID | 可核对的资料与特征 | 推定或待核实 |
| --- | --- | --- |
| 综合体育馆、西配楼、东配楼 · `arena` `arena_west` `arena_east` | [规划公示转载](https://www.sohu.com/a/870071214_121123521)和[透视图](https://q3.itc.cn/images03/20250312/e9b4ef44d3f54e20908a9252f4510dbb.png)可核对两跨、白色连檐、银灰四坡屋面和北侧两栋配楼。 | 主体按 19.5 米、屋脊按 24 米建模，坡度和板阵排布为估算。[配套工程公告](https://ggzyfw.beijing.gov.cn/jyxxggjtbyqs/20261208/5815864.html)未确认开放时间。 |
| 学生宿舍Ⅳ区北楼、南楼 · `north_dorm_a` `north_dorm_b` | [设计招标公告](https://ggzyfw.beijing.gov.cn/cmsbj/u/cms/cn.gov.bjggzyfw.www/202506/2260975150125.pdf)及迎新图用于核对建设项目及位置。 | 两排宿舍的窗洞、楼层和施工完成度为示意。 |
| 北区食堂 · `north_dining` | [施工采购计划](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440713.html)给出地上面积 5543 平方米及宿舍南侧位置。 | 暂按约 62 × 30 米、三层估算。外墙、通风口和门厅未核。 |
| 科研楼西侧北楼、弧形楼 · `research_west` `research_arc_w` | [科研楼 A 座封顶报道](https://news.10jqka.com.cn/20261117/c681909986.shtml)可核对钢结构、弧形段和连廊。 | 分块与工程楼号对应关系、外墙安装进度。 |
| 科研楼东侧北楼、弧形楼 · `research_east` `research_arc_e` | [自动化学院楼采购计划](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440715.html)标出科研楼 B 座相对位置。 | 按校园图及西侧造型补绘，东侧曲率、跨距及幕墙未单独确认。 |
| 智能工程与自动化学院新楼 · `automation_new` | [施工采购计划](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20260303/5440715.html)可核对东北地块、南邻计算机学院楼的位置。 | 斜边长度、楼高与钢斜撑排列。 |
| 计算机学院楼北翼、南翼 · `cs_north` `cs_south` | [项目公示](https://ggzyfw.beijing.gov.cn/jyxxzbhxrgs/20251202/5351461.html)及[学生地图](https://attach.guide.byrdocs.org/ShaheCampus.png)用于核对项目与内院。 | 为保留两个院落，按南北拆成两个分块。正式楼翼命名与外墙构造待核。 |

## 校门与取货站

西门、南门和取货柜由场景脚本独立生成，不占用上表的建筑 ID。[招生办西门照片](https://zsb.bupt.edu.cn/info/1044/1700.htm)与[理学院入校指南第 1 页](https://math.bupt.edu.cn/__local/3/6A/06/78F7C3DCE18049FC73B15221F63_030DC0C3_774B1.pdf#page=1)可核对穿孔金属门架、校名墙和侧闸。西门是模拟取货站，取货柜及道闸开启状态为演示布置。南门以[侧墙与入口实拍](https://dmxcute.fun/images/nanmen.jpg)和[迎新照片](https://commons.wikimedia.org/wiki/File:BUPT_shahe_gate.jpg)为参考，敞开中轴，供漫游。

照片与图纸只供对照。底图、纹理及照片来源见[沙河校区地图与交接门](shahe_map.md)。
