# POD 印花分机

分机负责把主图里的印花抠出来，其余步骤（识别黑/白、生成标题、模特合成）都在主机完成。
抠图算法移植自 Temu POD 印花提取：U2-Net 找衣服 -> 按黑/白底色分离印花 -> 去褶皱/领标/杂块 -> 导向滤波精修边缘。

1. 安装 Python 3.10+
2. `pip install -r requirements.txt`
3. 运行（首次运行会自动下载约 170MB 的 u2net.onnx 到 `models/`）：

```
python sub_machine.py --host http://主机局域网IP:3000 --key 访问密钥 --name 分机A
```

主机地址和访问密钥在主机控制台的「分机与安装」页。多台分机可同时运行，任务不会重复领取。

## 常用参数

| 参数 | 说明 | 默认 |
| --- | --- | --- |
| `--mode` | `auto` 本地优先、可信度低时改用 Google AI；`local` 仅本地；`ai` 仅 Google AI | auto |
| `--shirt` | 衣服颜色 `auto` / `black` / `white` | auto |
| `--sensitivity` | 灵敏度 0-100，越高越能抠出淡色细节，过高会带入褶皱 | 50 |
| `--feather` | 边缘柔化 0-5 | 5 |
| `--threshold` | 本地可信度低于该值时改用 Google AI | 0.8 |
| `--google-key` | Google API Key，也可用环境变量 `GOOGLE_API_KEY`；只保存在本机 | 空 |
| `--proxy` | 访问 Google 的代理，如 `http://127.0.0.1:7890` | 空 |
| `--size` | `crop` 原始裁切 / `long` 长边放大 / `canvas` 固定画布 | crop |
| `--canvas` | 画布宽x高 | 4500x5400 |
| `--keep-all-regions` / `--keep-small` | 不限制衣服内区域 / 不去除领标吊牌等小杂块 | 关 |
| `--knockout-fabric` | 斑驳做旧印花：把露出的布料挖成透明（Google AI） | 关 |

没有填 Google Key 时只用本地模式。Google 图片模型需要在 AI Studio 为项目开启结算。
