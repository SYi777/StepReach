# 云深处山猫 S10 开发资料

本项目使用的是 **S10**。下列模型和接口资料均按 S10 查找；S10 Pro 的相机等配置不能直接套用。

## 已放入项目的模型

- `assets/robots/deeprobotics_s10/S10/mjcf/S10.xml`：MuJoCo 模型。
- `assets/robots/deeprobotics_s10/S10/urdf/S10.urdf`：URDF 模型。
- 两套模型各有配套的 STL 网格，来源版本和 BSD-3-Clause 许可见 `assets/robots/deeprobotics_s10/SOURCE.md` 与 `LICENSE.txt`。

来源：[云深处官方 S10 模型](https://github.com/DeepRoboticsLab/deep_robotics_model/tree/main/S10)。当前校园场景尚未放入机器人；单独加载 S10 模型只会看到机器人，不会自动实现导航或运动控制。

## 本机离线资料

以下文件已下载到本机，未上传到公开仓库：

| 内容 | 本地文件 | 官方页面 |
| --- | --- | --- |
| S10 开发指南 | `offline/259676021.html` | [查看](https://support.deeprobotics.cn/docs/?lang=zh-CN#/259676021) |
| 硬件二次开发手册 V1.0.2 | `offline/259676014.html` | [查看](https://support.deeprobotics.cn/docs/?lang=zh-CN#/259676014) |
| 软件开发指南 | `offline/259676015.html` | [查看](https://support.deeprobotics.cn/docs/?lang=zh-CN#/259676015) |
| 切换地图说明与示例脚本 | `offline/259676040.html` | [查看](https://support.deeprobotics.cn/docs/?lang=zh-CN#/259676040) |
| 总装 STEP/CAD 压缩包 | `offline/cad/s10-1119-cad.zip` | [查看](https://support.deeprobotics.cn/docs/?lang=zh-CN#/259676010) |

离线 HTML 的配图在 `offline/images/`；`offline/source_manifest.json` 记录下载来源和校验值。官网文档和 CAD 未见明确的再分发许可，因此离线副本只保存在本机。

## 官方部署代码

本机另下载了 [S10 SDK 部署代码](https://github.com/DeepRoboticsLab/sdk_deploy/tree/main/src/S10_sdk_deploy)及其 `drdds` 消息包，位置是 `external/deeprobotics_sdk_deploy/`，固定版本 `aebe93a7db39ecfec01af40ba269b8456b733d94`。代码体积较大，因此未纳入本项目仓库。需要在其他电脑上获取时，按上游仓库说明下载。

该部署代码主要用于 ROS 2 + MuJoCo 的运控仿真和实机部署；上游说明要求仿真端 Ubuntu 22.04、ROS 2 Humble。项目当前的 Windows 校园场景预览无需运行这套 SDK。S10 软件开发指南还列有本体监控协议及 ROS 2 话题，可供后续导航和实机接入时核对接口。
