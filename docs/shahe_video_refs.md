# 沙河校区视频与公寓核对记录

抽样查看三个公开播放器中的可见画面。以下时间可跳转至原片，播放器可能从附近的关键帧开始。视频拍摄年份早于西南侧研究生宿舍和体育馆建设，不能用来证明新楼已竣工、今天的通行状态或每栋楼的可用门位。

## 画面如何落实到模型

| 原片与时间 | 能辨认的物件 | 演示位置与处理 |
| --- | --- | --- |
| [2019 延时 00:57](https://www.bilibili.com/video/BV1zJ411y7ch/?t=57) · [2022 骑行 08:52](https://www.bilibili.com/video/BV1G5411Q7oN/?t=532) | 环形屋盖、柱列、玻璃和层叠砖墙，另一侧有密竖梃及室外台阶 | `#library`、`#portico`。分别查看整体与近景。模型保留了实拍没完整显示的背面估计值。 |
| [2019 延时 01:54](https://www.bilibili.com/video/BV1zJ411y7ch/?t=114) · [2019 步行 00:13](https://www.bilibili.com/video/BV1bh411o7Rz/?t=13) | 西门两侧有方孔金属门架，校名墙有中英文字，近路有栏杆和岗亭 | `#west`。程序生成镂空花纹，含透光网片、侧向回折、门洞、岗亭及路沿。尺寸按人行尺度估算，图案不编码。 |
| [2019 延时 02:07](https://www.bilibili.com/video/BV1zJ411y7ch/?t=127) · [2022 骑行 02:48](https://www.bilibili.com/video/BV1G5411Q7oN/?t=168) | 宿舍有蓝色竖板、草坪、矮灯和座椅。另一处首层有防护窗栏、百叶、窄门和薄雨篷 | `#yanbei`。与[校方公寓照片](https://zsb.bupt.edu.cn/info/1044/1698.htm)交叉参考，重做首层后退柱廊、栏杆和内庭。视频未拍清所有门牌，蓝色竖板按楼组分配。 |
| [2022 骑行 04:57](https://www.bilibili.com/video/BV1G5411Q7oN/?t=297) · [雁南园实拍](https://commons.wikimedia.org/wiki/File:BUPT_shahe_dormitory.jpg) | 宿舍窗间可见橙、黄和暗红的细长竖带 | `#yan5`、`#yannan`。五号楼按六层估算并使用交错色板。颜色依据画面，楼号与窗口排列为推定。 |
| [2022 骑行 07:44](https://www.bilibili.com/video/BV1G5411Q7oN/?t=464) · [19:48](https://www.bilibili.com/video/BV1G5411Q7oN/?t=1188) | 医务室的红墙、白色窗栏和蓝色压顶，餐厅的玻璃栏板与竹丛 | `#office`、`#dining`。用[学生餐厅正面实拍](https://vi.bupt.edu.cn/info/1102/1081.htm)校正层数和退台。 |
| [2022 骑行 11:47](https://www.bilibili.com/video/BV1G5411Q7oN/?t=707) | 砖红色铺地、方框门洞、楼间通道与低绿篱 | `#engineering`、`#smart`。补充学院内院铺装，作为同区域材料参考。 |
| [2019 延时 02:55](https://www.bilibili.com/video/BV1zJ411y7ch/?t=175) · [步行 59:03](https://www.bilibili.com/video/BV1bh411o7Rz/?t=3543) · [1:02:34](https://www.bilibili.com/video/BV1bh411o7Rz/?t=3754) · [2022 骑行 16:55](https://www.bilibili.com/video/BV1G5411Q7oN/?t=1015) | 蓝色球架、顶灯、白色足球门与绿色球网 | `#hoops`、`#field`。球架和照明按模型内场地排布，采用较新航拍的场地色系，近景划线单独绘制。 |

## 雁西园的资料与比例

[北京市公共资源交易平台](https://ggzyfw.beijing.gov.cn/jyxxgcjszbjh/20240819/4637310.html)说明了研究生宿舍地块位置。[2024 年 10 月方案公示转载](https://www.sohu.com/a/870071214_121123521)中的[指标表](https://q0.itc.cn/q_70/images03/20250312/c02cf596187842bead1c1361a3bff467.png)给出项目 10 层、35.25 米。[鸟瞰效果图](https://q5.itc.cn/q_70/images03/20250312/01c4209613af4226ac58c63e5038606f.png)能辨认四处较长的折翼、两处短翼、斜向西南翼、山墙窄窗和屋顶深色板带。

`#yanxi` 中 1 至 4 号楼按十层制作，主墙高 34.79 米，含女儿墙为 35.25 米。楼梯间与屋顶设备另计。较短两栋按九层估算，楼高和屋顶板带用途未获逐栋确认。门前吊顶与金属圆灯参照[校后勤部照片](https://hq.bupt.edu.cn/info/1010/1613.htm)。六栋平面保留地图与既有配送坐标，未按总建筑面积反推单栋净尺寸。

## 仿真范围

- [入口与停车点](shahe_entrances.md)按地图标记和外墙关系估算。九条末端路线、停车位置和订单目的地保持原有对应关系。视频中出现的无牌侧门不自动变成配送门。
- 自行车、停车划线、花池、门卫亭和室内闸机用于表达比例，数量和布点为演示布置。人物、视频原声、可扫码内容及第三方视频帧均未嵌入。
- 玻璃在网页里使用分窗图集。Blender 在结构材质中根据色相区分玻璃、砖和金属，并按米制坐标生成砖缝及风化痕迹。网页自由旋转和预渲染光照存在差别。
