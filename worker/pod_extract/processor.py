"""单张主图的完整处理：Google AI 图片模型抠图（补全白色/浅色部分）-> 本地 U2-Net 兜底与校对 -> 导出透明 PNG。"""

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
    ink_missing,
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
    mode: str = "auto"  # local 仅本地 / ai 仅 Google AI / auto 填了 Key 就用 Google AI，失败或没填 Key 才用本地
    extract: ExtractOptions = field(default_factory=ExtractOptions)
    output: OutputOptions = field(default_factory=OutputOptions)
    threshold: float = 0.8
    verify_ai: bool = True
    complete: bool = True  # AI 抠完后再让 AI 对照原图补全一次缺失的部分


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

    @staticmethod
    def _shrink(bgr: np.ndarray) -> np.ndarray:
        h, w = bgr.shape[:2]
        scale = min(1.0, 1536 / max(h, w))
        return cv2.resize(bgr, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA) if scale < 1 else bgr

    @staticmethod
    def _frame(small: np.ndarray) -> tuple[str, int, int, int, int]:
        """补边到 Google 支持的画幅比例，返回的遮罩才能与原图逐像素对齐。返回 (比例, 宽, 高, 上边距, 左边距)。"""
        sh, sw = small.shape[:2]
        aspect, target = min(SUPPORTED_RATIOS.items(), key=lambda kv: abs(np.log(kv[1] / (sw / sh))))
        pw, ph = (max(sw, round(sh * target)), sh) if sw / sh < target else (sw, max(sh, round(sw / target)))
        return aspect, pw, ph, (ph - sh) // 2, (pw - sw) // 2

    @staticmethod
    def _padded_jpg(img: np.ndarray, frame, fill) -> str:
        _, pw, ph, top, left = frame
        sh, sw = img.shape[:2]
        padded = cv2.copyMakeBorder(img, top, ph - sh - top, left, pw - sw - left, cv2.BORDER_CONSTANT, value=fill)
        ok, buf = cv2.imencode(".jpg", padded, [cv2.IMWRITE_JPEG_QUALITY, 95])
        if not ok:
            raise ValueError("图片编码失败")
        return base64.b64encode(buf.tobytes()).decode()

    @staticmethod
    def _key_for(bgr: np.ndarray, ref_alpha) -> tuple[str, tuple[int, int, int]]:
        samples = bgr[ref_alpha > 127] if ref_alpha is not None and (ref_alpha > 127).sum() > 100 else bgr.reshape(-1, 3)
        samples = samples[:: max(1, len(samples) // 20000)]
        key = pick_key_color(samples)
        hx = KEY_COLORS[key]
        return key, (int(hx[5:7], 16), int(hx[3:5], 16), int(hx[1:3], 16))

    @staticmethod
    def _mask_from(data: bytes, key_bgr, frame, small_shape) -> np.ndarray:
        cutout = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
        if cutout is None:
            raise ValueError("Google AI 返回的图片无法解析")
        if cutout.dtype != np.uint8:
            cutout = (cutout / 257).astype(np.uint8)
        _, pw, ph, top, left = frame
        sh, sw = small_shape[:2]
        mask = cutout_to_mask(cutout, key_bgr)
        return cv2.resize(mask, (pw, ph), interpolation=cv2.INTER_LANCZOS4)[top : top + sh, left : left + sw]

    def _edge_fill(self, small: np.ndarray) -> list[int]:
        return [int(v) for v in np.median(np.concatenate([small[0], small[-1], small[:, 0], small[:, -1]]), axis=0)]

    def _ai_once(self, bgr, shirt, opts, ref_alpha, strict, missing=False, ink=None) -> ExtractResult:
        small = self._shrink(bgr)
        frame = self._frame(small)
        key, key_bgr = self._key_for(bgr, ref_alpha)
        photo = self._padded_jpg(small, frame, self._edge_fill(small))
        data = self.google.cutout(photo, "image/jpeg", shirt, frame[0], key, strict, missing)
        mask = self._mask_from(data, key_bgr, frame, small.shape)
        return apply_ai_mask(bgr, mask, shirt, opts, ref_alpha, ink)

    def _ai(self, bgr, shirt, opts, ref_alpha, ink=None) -> ExtractResult:
        first = self._ai_once(bgr, shirt, opts, ref_alpha, strict=False, ink=ink)
        if first.garment_ratio <= 0:
            return first
        # AI 把整件衣服也抠进来了：用更严格的提示词再要一次，取剔除得更少的那次
        try:
            second = self._ai_once(bgr, shirt, opts, ref_alpha, strict=True, ink=ink)
        except Exception:
            return first
        return second if second.garment_ratio < first.garment_ratio else first

    def _complete(self, bgr, shirt, opts, partial: ExtractResult, ref_alpha) -> ExtractResult:
        """把原图和当前抠图一起交给 AI，对照原图补全缺失的白色高光、额头、字母等。"""
        small = self._shrink(bgr)
        frame = self._frame(small)
        key, key_bgr = self._key_for(bgr, partial.rgba[..., 3])
        sh, sw = small.shape[:2]
        rgba = cv2.resize(partial.rgba, (sw, sh), interpolation=cv2.INTER_AREA)
        a = rgba[..., 3:4].astype(np.float32) / 255.0
        flat = (rgba[..., :3] * a + np.array(key_bgr, np.float32) * (1 - a)).astype(np.uint8)
        photo = self._padded_jpg(small, frame, self._edge_fill(small))
        draft = self._padded_jpg(flat, frame, key_bgr)
        data = self.google.complete(photo, draft, shirt, frame[0], key)
        mask = self._mask_from(data, key_bgr, frame, small.shape)
        return apply_ai_mask(bgr, mask, shirt, opts, ref_alpha, partial.rgba[..., 3])

    def process(self, raw: bytes, opts: JobOptions) -> JobResult:
        bgr = decode_image(raw)
        notes: list[str] = []

        # 本地结果既是没有 Key 时的兜底，也是 AI 结果的参照（对齐、找漏掉的墨迹）
        local = extract_local(bgr, opts.extract, self.model)
        use_ai = opts.mode == "ai" or (opts.mode == "auto" and self.google.enabled)

        chosen, method = local, "本地"
        if opts.mode == "auto" and not self.google.enabled:
            notes.append("未填 Google API Key，只用了本地算法：白T上的白色印花部分可能缺失，建议填写 Key 后用 Google AI 抠图")
        if use_ai:
            if not self.google.enabled:
                raise PermissionError("未填写 Google API Key（--google-key 或环境变量 GOOGLE_API_KEY）")
            shirt = local.shirt_color if local.shirt_color in ("black", "white") else ""
            ref_alpha = local.rgba[..., 3] if local.confidence > 0.3 else None
            ink = ref_alpha
            try:
                ai = self._ai(bgr, shirt, opts.extract, ref_alpha, ink)
                if ink is not None and ink_missing(ai.rgba[..., 3], ink) > 0.1:
                    # AI 漏掉了一部分本地能看到的墨迹：带着「别漏」的提示再抠一次，取漏得少的
                    retry = self._ai_once(bgr, shirt, opts.extract, ref_alpha, strict=False, missing=True, ink=ink)
                    if ink_missing(retry.rgba[..., 3], ink) < ink_missing(ai.rgba[..., 3], ink):
                        ai = retry
                    notes.append("AI 第一次漏了部分印花，已重抠补上")
                if opts.complete and ai.confidence > 0.3:
                    try:
                        done = self._complete(bgr, shirt, opts.extract, ai, ref_alpha)
                        before = int((ai.rgba[..., 3] > 127).sum())
                        after = int((done.rgba[..., 3] > 127).sum())
                        if before > 0 and 0.9 * before <= after <= 2.5 * before and similarity(done.rgba, ai.rgba) >= 0.6:
                            if after > 1.02 * before:
                                notes.append(f"AI 对照原图补全了缺失部分（面积 +{after / before - 1:.0%}）")
                            ai = done
                        else:
                            notes.append("AI 补全结果与原抠图差异过大，已保留补全前的结果")
                    except Exception as exc:
                        notes.append(f"AI 补全一步失败，保留补全前的结果：{exc}")
            except Exception as exc:
                if opts.mode == "ai":
                    raise
                ai = None
                notes.append(f"Google AI 失败，沿用本地结果：{exc}")
            if ai is not None:
                chosen, method = ai, "Google AI"
                if opts.verify_ai and local.confidence > 0.3:
                    lost = ink_missing(ai.rgba[..., 3], local.rgba[..., 3])
                    if lost > 0.25:
                        notes.append(f"AI 结果丢掉了约 {lost:.0%} 本地确认存在的印花，请核对")
                        ai.confidence = min(ai.confidence, 0.4)

        final = finalize(chosen.rgba, opts.output, chosen.shirt_color)
        return JobResult(
            png=encode_png(final, opts.output.dpi),
            method=method,
            confidence=chosen.confidence,
            shirt_color=chosen.shirt_color,
            message="；".join(chosen.warnings + notes),
        )
