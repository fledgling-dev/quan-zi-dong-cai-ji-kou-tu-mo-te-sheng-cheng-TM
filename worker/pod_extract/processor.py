"""单张主图的完整处理：本地 U2-Net -> 可信度低时自动改用 Google AI -> 导出透明 PNG。"""

from __future__ import annotations

import base64
import io
import os
import urllib.request
from dataclasses import dataclass, field

import cv2
import numpy as np
from PIL import Image

from .extractor import (
    ExtractOptions,
    ExtractResult,
    SaliencyModel,
    apply_ai_mask,
    cutout_to_mask,
    extract_local,
    similarity,
)
from .google_ai import KEY_COLORS, SUPPORTED_RATIOS, GoogleAI, pick_key_color
from .output import OutputOptions, finalize

MODEL_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx"
MODEL_DIR = os.environ.get("POD_MODEL_DIR") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
# 安装包自带的轻量模型（u2netp，约 4.6MB）放在这里，保证离线也能抠图
BUNDLED_MODEL_DIR = os.environ.get("POD_BUNDLED_MODEL_DIR", "")
MODEL_ORDER = ("isnet-general-use.onnx", "u2net.onnx", "u2netp.onnx")


@dataclass
class JobOptions:
    mode: str = "auto"  # local 仅本地 / ai 仅 Google AI / auto 本地优先，可信度低时改用 Google AI
    extract: ExtractOptions = field(default_factory=ExtractOptions)
    output: OutputOptions = field(default_factory=OutputOptions)
    threshold: float = 0.8
    verify_ai: bool = True


@dataclass
class JobResult:
    png: bytes
    method: str
    confidence: float
    shirt_color: str
    message: str


def find_model() -> str | None:
    """按 isnet > u2net > u2netp 的顺序找已有的模型文件。"""
    folders = [f for f in (MODEL_DIR, BUNDLED_MODEL_DIR, os.path.expanduser("~/.u2net")) if f]
    for name in MODEL_ORDER:
        for folder in folders:
            path = os.path.join(folder, name)
            if os.path.isfile(path):
                return path
    return None


def download_model(proxy: str = "", name: str = "u2net.onnx") -> str:
    """下载完整版 U2-Net（约 170MB）到 MODEL_DIR；先写 .part 再改名，中断不会留下坏文件。"""
    import requests

    os.makedirs(MODEL_DIR, exist_ok=True)
    target = os.path.join(MODEL_DIR, name)
    url = MODEL_URL.rsplit("/", 1)[0] + "/" + name
    proxies = {"http": proxy, "https": proxy} if proxy else None
    with requests.get(url, stream=True, timeout=30, proxies=proxies) as res:
        res.raise_for_status()
        with open(target + ".part", "wb") as f:
            for chunk in res.iter_content(1 << 20):
                f.write(chunk)
    os.replace(target + ".part", target)
    return target


def ensure_model() -> str:
    """优先用已有模型（自带轻量版也算），都没有才同步下载 u2net.onnx。"""
    found = find_model()
    if found:
        return found
    print(f"首次运行，正在下载抠图模型 u2net.onnx（约 170MB）到 {MODEL_DIR} ...")
    return download_model()


def decode_image(raw: bytes) -> np.ndarray:
    """解码为 BGR；带透明通道的图先铺白底。"""
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    if img is None:
        raise ValueError("无法读取图片，文件可能已损坏或格式不支持")
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    elif img.shape[2] == 4:
        alpha = img[..., 3:4].astype(np.float32) / 255.0
        img = (img[..., :3].astype(np.float32) * alpha + 255.0 * (1 - alpha)).astype(np.uint8)
    if img.dtype != np.uint8:
        img = cv2.normalize(img, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    return img


def encode_png(rgba_bgra: np.ndarray, dpi: int) -> bytes:
    rgba = cv2.cvtColor(rgba_bgra, cv2.COLOR_BGRA2RGBA)
    buf = io.BytesIO()
    Image.fromarray(rgba, "RGBA").save(buf, format="PNG", dpi=(dpi, dpi), compress_level=6)
    return buf.getvalue()


class Processor:
    def __init__(self, google: GoogleAI):
        self.google = google
        self.model = SaliencyModel(ensure_model())

    @property
    def model_name(self) -> str:
        return self.model.name

    def reload_model(self) -> bool:
        """找到更好的模型（例如后台下载完成的 u2net）就换上，返回是否发生了切换。"""
        path = find_model()
        if path and os.path.basename(path) != self.model.name:
            self.model = SaliencyModel(path)
            return True
        return False

    def _ai_once(self, bgr, shirt, opts, ref_alpha, strict) -> ExtractResult:
        h, w = bgr.shape[:2]
        scale = min(1.0, 1536 / max(h, w))
        small = cv2.resize(bgr, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA) if scale < 1 else bgr
        sh, sw = small.shape[:2]
        # 补边到 Google 支持的画幅比例，返回的遮罩才能与原图逐像素对齐
        aspect, target = min(SUPPORTED_RATIOS.items(), key=lambda kv: abs(np.log(kv[1] / (sw / sh))))
        pw, ph = (max(sw, round(sh * target)), sh) if sw / sh < target else (sw, max(sh, round(sw / target)))
        top, left = (ph - sh) // 2, (pw - sw) // 2
        fill = [int(v) for v in np.median(np.concatenate([small[0], small[-1], small[:, 0], small[:, -1]]), axis=0)]
        padded = cv2.copyMakeBorder(small, top, ph - sh - top, left, pw - sw - left, cv2.BORDER_CONSTANT, value=fill)
        ok, buf = cv2.imencode(".jpg", padded, [cv2.IMWRITE_JPEG_QUALITY, 95])
        if not ok:
            raise ValueError("图片编码失败")
        samples = bgr[ref_alpha > 127] if ref_alpha is not None and (ref_alpha > 127).sum() > 100 else bgr.reshape(-1, 3)
        samples = samples[:: max(1, len(samples) // 20000)]
        key = pick_key_color(samples)
        hx = KEY_COLORS[key]
        key_bgr = (int(hx[5:7], 16), int(hx[3:5], 16), int(hx[1:3], 16))
        data = self.google.cutout(base64.b64encode(buf.tobytes()).decode(), "image/jpeg", shirt, aspect, key, strict)
        cutout = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
        if cutout is None:
            raise ValueError("Google AI 返回的图片无法解析")
        if cutout.dtype != np.uint8:
            cutout = (cutout / 257).astype(np.uint8)
        mask = cutout_to_mask(cutout, key_bgr)
        mask = cv2.resize(mask, (pw, ph), interpolation=cv2.INTER_LANCZOS4)[top : top + sh, left : left + sw]
        return apply_ai_mask(bgr, mask, shirt, opts, ref_alpha)

    def _ai(self, bgr, shirt, opts, ref_alpha) -> ExtractResult:
        first = self._ai_once(bgr, shirt, opts, ref_alpha, strict=False)
        if first.garment_ratio <= 0:
            return first
        # AI 把整件衣服也抠进来了：用更严格的提示词再要一次，取剔除得更少的那次
        try:
            second = self._ai_once(bgr, shirt, opts, ref_alpha, strict=True)
        except Exception:
            return first
        return second if second.garment_ratio < first.garment_ratio else first

    def process(self, raw: bytes, opts: JobOptions) -> JobResult:
        bgr = decode_image(raw)
        notes: list[str] = []

        local = None if opts.mode == "ai" else extract_local(bgr, opts.extract, self.model)
        use_ai = opts.mode == "ai" or (opts.mode == "auto" and local is not None and local.confidence < opts.threshold)
        if use_ai and local is not None:
            notes.append(f"本地可信度 {local.confidence:.0%} 低于 {opts.threshold:.0%}，改用 Google AI")

        chosen, method = local, "本地"
        if use_ai:
            if not self.google.enabled:
                if opts.mode == "ai":
                    raise PermissionError("未填写 Google API Key（--google-key 或环境变量 GOOGLE_API_KEY）")
                notes.append("Google AI 未开通（未填 Key），沿用本地结果")
            else:
                shirt = local.shirt_color if local else opts.extract.shirt_color
                shirt = shirt if shirt in ("black", "white") else ""
                ref_alpha = local.rgba[..., 3] if local is not None and local.confidence > 0.3 else None
                try:
                    ai = self._ai(bgr, shirt, opts.extract, ref_alpha)
                except Exception as exc:
                    if local is None:
                        raise
                    ai = None
                    notes.append(f"Google AI 失败，沿用本地结果：{exc}")
                if ai is not None:
                    chosen, method = ai, "Google AI"
                    if local is not None and opts.verify_ai and local.confidence > 0.3:
                        score = similarity(ai.rgba, local.rgba)
                        if score < 0.5:
                            notes.append(f"AI 结果与原图印花差异较大（一致度 {score:.0%}），请核对")
                            ai.confidence = min(ai.confidence, 0.4)

        assert chosen is not None
        final = finalize(chosen.rgba, opts.output, chosen.shirt_color)
        return JobResult(
            png=encode_png(final, opts.output.dpi),
            method=method,
            confidence=chosen.confidence,
            shirt_color=chosen.shirt_color,
            message="；".join(chosen.warnings + notes),
        )
