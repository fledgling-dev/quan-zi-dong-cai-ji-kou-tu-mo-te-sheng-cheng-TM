#!/usr/bin/env python3
"""POD 印花分机：从主机领取商品主图 -> 本机抠出印花 -> 把透明 PNG 传回主机。

抠图算法来自 temu AI 印花提取：U2-Net 找出衣服 -> 按黑/白底色分离印花 -> 去褶皱/领标/杂块，
本地可信度低于阈值时自动交给 Google AI 重抠，颜色始终取自原图像素。

用法:
    python sub_machine.py --host http://192.168.1.10:3000 --key 访问密钥 --name 分机A --google-key AIza...
"""
import argparse
import os
import socket
import sys
import time

import requests

from pod_extract.extractor import ExtractOptions
from pod_extract.google_ai import DEFAULT_MODEL, GoogleAI
from pod_extract.output import OutputOptions
from pod_extract.processor import JobOptions, Processor


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="POD 印花分机")
    p.add_argument("--host", required=True, help="主机地址，例如 http://192.168.1.10:3000")
    p.add_argument("--key", required=True, help="主机控制台显示的访问密钥")
    p.add_argument("--name", default=socket.gethostname(), help="本机名称（显示在主机的分机列表）")
    p.add_argument("--idle", type=float, default=5.0, help="没有任务时的轮询间隔（秒）")

    g = p.add_argument_group("抠图设置")
    g.add_argument("--mode", choices=["auto", "local", "ai"], default="auto",
                   help="auto 本地优先、可信度低时改用 Google AI（默认）；local 仅本地；ai 仅 Google AI")
    g.add_argument("--shirt", choices=["auto", "black", "white"], default="auto", help="衣服颜色，默认自动识别")
    g.add_argument("--sensitivity", type=int, default=50, help="灵敏度 0-100，越高越能抠出淡色细节，过高会带入褶皱")
    g.add_argument("--feather", type=int, default=5, help="边缘柔化 0-5")
    g.add_argument("--keep-all-regions", action="store_true", help="不限制只提取衣服上被包围的区域")
    g.add_argument("--keep-small", action="store_true", help="不去除领标、吊牌等小杂块")
    g.add_argument("--knockout-fabric", action="store_true", help="斑驳做旧印花：把露出的布料挖成透明（Google AI）")
    g.add_argument("--threshold", type=float, default=0.8, help="本地可信度低于该值时自动改用 Google AI，默认 0.8")
    g.add_argument("--no-verify", action="store_true", help="不做 AI 结果与本地结果的对比校验")

    g = p.add_argument_group("Google AI")
    g.add_argument("--google-key", default=os.environ.get("GOOGLE_API_KEY", ""), help="Google API Key，也可用环境变量 GOOGLE_API_KEY")
    g.add_argument("--google-model", default=DEFAULT_MODEL, help=f"图片模型，默认 {DEFAULT_MODEL}")
    g.add_argument("--proxy", default=os.environ.get("HTTPS_PROXY", ""), help="访问 Google 的代理，例如 http://127.0.0.1:7890")

    g = p.add_argument_group("导出设置")
    g.add_argument("--size", choices=["crop", "long", "canvas"], default="crop",
                   help="crop 原始大小裁掉留白（默认）；long 长边放大到 --long-side；canvas 放入固定画布")
    g.add_argument("--long-side", type=int, default=4500)
    g.add_argument("--canvas", default="4500x5400", help="画布宽x高，默认 4500x5400")
    g.add_argument("--align", choices=["center", "top"], default="center", help="画布内对齐方式")
    g.add_argument("--padding", type=int, default=20, help="印花四周保留的透明边距（像素）")
    return p.parse_args()


def build_options(a: argparse.Namespace) -> JobOptions:
    cw, ch = (int(v) for v in a.canvas.lower().split("x"))
    return JobOptions(
        mode=a.mode,
        threshold=a.threshold,
        verify_ai=not a.no_verify,
        extract=ExtractOptions(
            shirt_color=a.shirt,
            sensitivity=max(0, min(100, a.sensitivity)),
            feather=max(0, min(5, a.feather)),
            enclosed_only=not a.keep_all_regions,
            remove_small=not a.keep_small,
            knockout_fabric=a.knockout_fabric,
        ),
        output=OutputOptions(
            size_mode=a.size, long_side=a.long_side, canvas_w=cw, canvas_h=ch, align=a.align, padding=a.padding
        ),
    )


def main() -> None:
    args = parse_args()
    opts = build_options(args)
    host = args.host.rstrip("/")
    headers = {"x-pod-key": args.key}
    google = GoogleAI(args.google_key, args.google_model, args.proxy)
    print("正在加载抠图模型…")
    processor = Processor(google)
    http = requests.Session()
    print(f"[分机 {args.name}] 已连接 {host}，Google AI：{'已开通' if google.enabled else '未填 Key（仅本地）'}，等待任务…")

    while True:
        try:
            res = http.post(f"{host}/api/worker/claim", json={"device": args.name}, headers=headers, timeout=20)
            if res.status_code == 401:
                sys.exit("访问密钥不正确，请到主机控制台复制最新密钥")
            res.raise_for_status()
            job = res.json().get("job")
        except requests.RequestException as e:
            print(f"连不上主机：{e}，10 秒后重试")
            time.sleep(10)
            continue

        if not job:
            time.sleep(args.idle)
            continue

        job_id = job["id"]
        started = time.time()
        print(f"领取 #{job_id}：{job.get('title', '')[:50]}")
        try:
            img = http.get(f"{host}{job['imagePath']}", headers=headers, timeout=60)
            img.raise_for_status()
            result = processor.process(img.content, opts)
            seconds = round(time.time() - started)
            up = http.post(
                f"{host}/api/worker/result/{job_id}",
                params={"device": args.name, "seconds": seconds},
                data=result.png,
                headers={**headers, "content-type": "image/png"},
                timeout=180,
            )
            up.raise_for_status()
            print(f"  完成 #{job_id}（{result.method}，可信度 {result.confidence:.0%}，{result.shirt_color}），用时 {seconds}s")
            if result.message:
                print(f"  提示：{result.message}")
        except Exception as e:  # 失败的任务回报给主机，可在控制台重试
            print(f"  失败 #{job_id}：{e}")
            try:
                http.post(
                    f"{host}/api/worker/result/{job_id}",
                    params={"device": args.name, "error": str(e)[:200]},
                    headers=headers,
                    timeout=20,
                )
            except requests.RequestException:
                pass


if __name__ == "__main__":
    main()
