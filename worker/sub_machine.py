#!/usr/bin/env python3
"""POD 印花抠图引擎：既能当分机（从主机领取主图抠图），也能在本机开一个 HTTP 服务给主机的「抠图工具」页用。

抠图算法来自 temu AI 印花提取：U2-Net 找出衣服 -> 按黑/白底色分离印花 -> 去褶皱/领标/杂块，
本地可信度低于阈值时自动交给 Google AI 重抠，颜色始终取自原图像素。

用法:
    分机：  python sub_machine.py --host http://192.168.1.10:3000 --key 访问密钥 --name 分机A --google-key AIza...
    内置：  python sub_machine.py --serve 3211 --host http://127.0.0.1:3210 --key 访问密钥 --name 本机内置分机
"""
import argparse
import json
import os
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlparse

import requests

from pod_extract.extractor import ExtractOptions
from pod_extract.google_ai import DEFAULT_MODEL, GoogleAI
from pod_extract.output import OutputOptions
from pod_extract.processor import MODEL_DIR, JobOptions, Processor, download_model, find_model

# 只有 Google AI 允许走代理（GoogleAI 内部显式传 proxies），其余请求（领任务、传图、下模型）一律走本机网络
os.environ["NO_PROXY"] = "*"
os.environ["no_proxy"] = "*"

try:  # Windows 控制台默认 GBK，打印中文日志时避免编码报错
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="POD 印花抠图引擎")
    p.add_argument("--host", default="", help="主机地址，例如 http://192.168.1.10:3000；不填则只开本地服务")
    p.add_argument("--key", default="", help="主机控制台显示的访问密钥")
    p.add_argument("--name", default=socket.gethostname(), help="本机名称（显示在主机的分机列表）")
    p.add_argument("--idle", type=float, default=5.0, help="没有任务时的轮询间隔（秒）")
    p.add_argument("--serve", type=int, default=0, help="在 127.0.0.1 的这个端口开启抠图服务（供主机「抠图工具」使用）")

    g = p.add_argument_group("抠图设置")
    g.add_argument("--mode", choices=["auto", "local", "ai"], default="auto",
                   help="auto 填了 Key 就用 Google AI 抠图（默认，失败才用本地）；local 仅本地；ai 仅 Google AI")
    g.add_argument("--shirt", choices=["auto", "black", "white"], default="auto", help="衣服颜色，默认自动识别")
    g.add_argument("--sensitivity", type=int, default=50, help="灵敏度 0-100，越高越能抠出淡色细节，过高会带入褶皱")
    g.add_argument("--feather", type=int, default=5, help="边缘柔化 0-5")
    g.add_argument("--keep-all-regions", action="store_true", help="不限制只提取衣服上被包围的区域")
    g.add_argument("--keep-small", action="store_true", help="不去除领标、吊牌等小杂块")
    g.add_argument("--knockout-fabric", action="store_true", help="斑驳做旧印花：把露出的布料挖成透明（Google AI）")
    g.add_argument("--threshold", type=float, default=0.8, help="（已不再使用，保留兼容）")
    g.add_argument("--no-complete", action="store_true", help="AI 抠完后不再让 AI 对照原图补全缺失部分（更快、更省额度）")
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
    g.add_argument("--padding", type=int, default=20, help="印花四周保留的边距（像素）")
    g.add_argument("--fill", choices=["shirt", "transparent"], default="shirt",
                   help="shirt 四周按衣服底色（黑T留黑、白T留白，默认）；transparent 四周透明")
    return p.parse_args()


def build_options(
    *, mode="auto", shirt="auto", sensitivity=50, feather=5, keep_all=False, keep_small=False, knockout=False,
    threshold=0.8, verify=True, complete=True, size="crop", long_side=4500, canvas="4500x5400", align="center", padding=20,
    fill="shirt",
) -> JobOptions:
    try:
        cw, ch = (int(v) for v in str(canvas).lower().split("x"))
    except ValueError:
        cw, ch = 4500, 5400
    return JobOptions(
        mode=mode if mode in ("auto", "local", "ai") else "auto",
        threshold=threshold,
        verify_ai=verify,
        complete=complete,
        extract=ExtractOptions(
            shirt_color=shirt if shirt in ("auto", "black", "white") else "auto",
            sensitivity=max(0, min(100, int(sensitivity))),
            feather=max(0, min(5, int(feather))),
            enclosed_only=not keep_all,
            remove_small=not keep_small,
            knockout_fabric=knockout,
        ),
        output=OutputOptions(
            size_mode=size if size in ("crop", "long", "canvas") else "crop",
            long_side=int(long_side),
            canvas_w=cw,
            canvas_h=ch,
            align=align if align in ("center", "top") else "center",
            padding=int(padding),
            fill=fill if fill in ("shirt", "transparent") else "shirt",
        ),
    )


def options_from_args(a: argparse.Namespace) -> JobOptions:
    return build_options(
        mode=a.mode, shirt=a.shirt, sensitivity=a.sensitivity, feather=a.feather, keep_all=a.keep_all_regions,
        keep_small=a.keep_small, knockout=a.knockout_fabric, threshold=a.threshold, verify=not a.no_verify, complete=not a.no_complete,
        size=a.size, long_side=a.long_side, canvas=a.canvas, align=a.align, padding=a.padding, fill=a.fill,
    )


def options_from_query(q: dict) -> JobOptions:
    def one(key, default=""):
        return q.get(key, [default])[0]

    def flag(key, default=False):
        v = one(key, "1" if default else "0")
        return v in ("1", "true", "on")

    return build_options(
        mode=one("mode", "auto"), shirt=one("shirt", "auto"), sensitivity=int(one("sensitivity", "50") or 50),
        feather=int(one("feather", "5") or 5), keep_all=flag("keepAll"), keep_small=flag("keepSmall"),
        knockout=flag("knockout"), threshold=float(one("threshold", "0.8") or 0.8), verify=flag("verify", True), complete=flag("complete", True),
        size=one("size", "crop"), long_side=int(one("longSide", "4500") or 4500), canvas=one("canvas", "4500x5400"),
        align=one("align", "center"), padding=int(one("padding", "20") or 20), fill=one("fill", "shirt"),
    )


class Engine:
    """把 Processor 包一层锁：模型推理不是线程安全的，工具页请求和分机任务轮流使用。"""

    def __init__(self, args: argparse.Namespace):
        self.args = args
        self.lock = threading.Lock()
        self.upgrade_state = "idle"  # idle / downloading / done / failed
        self.upgrade_error = ""
        print("正在加载抠图模型…")
        self.default_google = GoogleAI(args.google_key, args.google_model, args.proxy)
        self.processor = Processor(self.default_google)

    def google(self, key: str, proxy: str) -> GoogleAI:
        if key:
            return GoogleAI(key, self.args.google_model, proxy or self.args.proxy)
        return self.default_google

    def process(self, raw: bytes, opts: JobOptions, google: GoogleAI | None = None):
        with self.lock:
            self.processor.google = google or self.default_google
            return self.processor.process(raw, opts)

    def upgrade_model_in_background(self, proxy: str) -> None:
        """安装包只带轻量模型；后台把完整 U2-Net 下载下来，下载完成后无缝切换，失败也不影响使用。"""
        if self.processor.model_name != "u2netp.onnx":
            return

        def run():
            self.upgrade_state = "downloading"
            try:
                download_model()
                with self.lock:
                    self.processor.reload_model()
                self.upgrade_state = "done"
                print("完整抠图模型 u2net 已就绪")
            except Exception as e:
                self.upgrade_state = "failed"
                self.upgrade_error = str(e)[:160]
                print(f"下载完整模型失败（继续使用轻量模型）：{e}")

        threading.Thread(target=run, daemon=True).start()

    def status(self) -> dict:
        return {
            "ok": True,
            "model": self.processor.model_name,
            "modelDir": MODEL_DIR,
            "upgrade": self.upgrade_state,
            "upgradeError": self.upgrade_error,
            "google": self.default_google.enabled,
        }


def serve(engine: Engine, port: int) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def _json(self, code: int, body: dict):
            data = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("content-type", "application/json; charset=utf-8")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            path = urlparse(self.path).path
            if path == "/health":
                return self._json(200, engine.status())
            if path == "/upgrade":
                engine.upgrade_model_in_background(self.headers.get("x-proxy", ""))
                return self._json(200, engine.status())
            self._json(404, {"error": "not found"})

        def do_POST(self):
            parsed = urlparse(self.path)
            if parsed.path != "/matte":
                return self._json(404, {"error": "not found"})
            try:
                length = int(self.headers.get("content-length", "0"))
                raw = self.rfile.read(length)
                opts = options_from_query(parse_qs(parsed.query))
                google = engine.google(self.headers.get("x-google-key", ""), self.headers.get("x-proxy", ""))
                started = time.time()
                result = engine.process(raw, opts, google)
                self.send_response(200)
                self.send_header("content-type", "image/png")
                self.send_header("content-length", str(len(result.png)))
                self.send_header("x-method", quote(result.method))
                self.send_header("x-confidence", f"{result.confidence:.3f}")
                self.send_header("x-shirt", result.shirt_color or "")
                self.send_header("x-message", quote(result.message or ""))
                self.send_header("x-seconds", f"{time.time() - started:.1f}")
                self.end_headers()
                self.wfile.write(result.png)
            except Exception as e:
                self._json(422, {"error": str(e)[:300]})

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    return server


def worker_loop(engine: Engine, args: argparse.Namespace, opts: JobOptions) -> None:
    opts.output.fill = "transparent"
    host = args.host.rstrip("/")
    headers = {"x-pod-key": args.key}
    http = requests.Session()
    print(f"[分机 {args.name}] 已连接 {host}，Google AI：{'已开通' if engine.default_google.enabled else '未填 Key（仅本地）'}，等待任务…")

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
            # 内置分机的 Google Key 由主机保存，每次任务都向主机取最新的
            google = engine.default_google
            try:
                cfg = http.get(f"{host}/api/matting/config", params={"secret": "1"}, headers=headers, timeout=10).json()
                if cfg.get("googleKey"):
                    google = engine.google(cfg["googleKey"], cfg.get("proxy", ""))
            except Exception:
                pass
            result = engine.process(img.content, opts, google)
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


def main() -> None:
    args = parse_args()
    if not args.serve and not (args.host and args.key):
        sys.exit("需要 --host 和 --key（分机模式），或 --serve 端口（本地服务模式）")
    opts = options_from_args(args)
    engine = Engine(args)

    if args.serve:
        server = serve(engine, args.serve)
        print(f"抠图服务已启动：http://127.0.0.1:{args.serve}（模型 {engine.processor.model_name}）")
        if args.host and args.key:
            threading.Thread(target=server.serve_forever, daemon=True).start()
        else:
            server.serve_forever()
            return
        # 只带了轻量模型时，后台悄悄补一份完整模型
        engine.upgrade_model_in_background(args.proxy)

    worker_loop(engine, args, opts)


if __name__ == "__main__":
    main()
