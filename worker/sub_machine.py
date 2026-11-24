#!/usr/bin/env python3
"""POD 印花分机：从主机领取商品主图 -> 本地抠出印花 -> 把透明 PNG 传回主机。

用法:
    python sub_machine.py --host http://192.168.1.10:3000 --key 你的访问密钥 --name 分机A

抠图在本机完成（rembg / U2-Net），主机只负责存库、识别颜色、生成标题和模特图。
"""
import argparse
import io
import socket
import sys
import time

import requests
from PIL import Image

try:
    from rembg import new_session, remove
except ImportError:
    sys.exit("缺少 rembg，请先运行: pip install -r requirements.txt")


def crop_to_content(img: Image.Image, pad: int = 8) -> Image.Image:
    """去掉透明边，只保留印花本体。"""
    bbox = img.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    if not bbox:
        raise ValueError("没有识别到印花")
    left, top, right, bottom = bbox
    left, top = max(0, left - pad), max(0, top - pad)
    right, bottom = min(img.width, right + pad), min(img.height, bottom + pad)
    return img.crop((left, top, right, bottom))


def cut_print(raw: bytes, session) -> bytes:
    src = Image.open(io.BytesIO(raw)).convert("RGBA")
    # 主图太大时先缩小，抠图更快；印花足够清晰即可。
    if max(src.size) > 1600:
        src.thumbnail((1600, 1600))
    out = remove(src, session=session, alpha_matting=False)
    out = crop_to_content(out)
    buf = io.BytesIO()
    out.save(buf, format="PNG")
    return buf.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description="POD 印花分机")
    parser.add_argument("--host", required=True, help="主机地址，例如 http://192.168.1.10:3000")
    parser.add_argument("--key", required=True, help="主机控制台显示的访问密钥")
    parser.add_argument("--name", default=socket.gethostname(), help="本机名称（显示在主机的分机列表）")
    parser.add_argument("--model", default="u2net", help="rembg 模型，默认 u2net；速度优先可用 u2netp")
    parser.add_argument("--idle", type=float, default=5.0, help="没有任务时的轮询间隔（秒）")
    args = parser.parse_args()

    host = args.host.rstrip("/")
    headers = {"x-pod-key": args.key}
    session = new_session(args.model)
    http = requests.Session()
    print(f"[分机 {args.name}] 已连接 {host}，等待任务…")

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
            png = cut_print(img.content, session)
            seconds = round(time.time() - started)
            up = http.post(
                f"{host}/api/worker/result/{job_id}",
                params={"device": args.name, "seconds": seconds},
                data=png,
                headers={**headers, "content-type": "image/png"},
                timeout=120,
            )
            up.raise_for_status()
            print(f"  完成 #{job_id}，用时 {seconds}s")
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
