# POD 印花分机

分机负责把主图里的印花抠出来，其余步骤（识别黑/白、生成标题、模特合成）都在主机完成。

1. 安装 Python 3.10+
2. `pip install -r requirements.txt`（首次运行 rembg 会自动下载模型）
3. 运行：

```
python sub_machine.py --host http://主机局域网IP:3000 --key 访问密钥 --name 分机A
```

主机地址和访问密钥在主机控制台的「分机与安装」页。多台分机可同时运行，任务不会重复领取。
