"""Google AI（Gemini 图片模型）线上抠图：直接使用本机填写的 API Key 调用。

AI 只负责画出印花的轮廓遮罩，印花颜色一律取自原图像素（掩码分离法）。
"""

from __future__ import annotations

import base64

import numpy as np
import requests

SUPPORTED_RATIOS = {
    "1:1": 1.0, "2:3": 2 / 3, "3:2": 3 / 2, "3:4": 3 / 4, "4:3": 4 / 3,
    "4:5": 4 / 5, "5:4": 5 / 4, "9:16": 9 / 16, "16:9": 16 / 9, "21:9": 21 / 9,
}

KEY_COLORS = {"magenta": "#FF00FF", "green": "#00FF00", "blue": "#0000FF"}

DEFAULT_MODEL = "gemini-3.1-flash-image"


LIGHT_AREAS = (
    "VERY IMPORTANT - the artwork also contains its own white / very light areas "
    "(white highlights, white forehead and cheeks of a face, white lettering, white gaps and white outlines inside the design). "
    "On a {shirt} T-shirt they look exactly like the fabric, but they ARE part of the print. "
    "Keep them as solid opaque {light}, and complete the artwork's whole outer silhouette so it is a closed, full shape "
    "with nothing missing, nothing bitten out and nothing cropped. "
    "Only fabric that lies OUTSIDE the artwork's outline, or inside a hole that the design itself clearly leaves open, becomes the key color."
)


def build_cutout_prompt(shirt: str, key: str, strict: bool = False, missing: bool = False) -> str:
    hex_color = KEY_COLORS.get(key, KEY_COLORS["magenta"])
    light = "black" if shirt == "black" else "white"
    parts = [
        "Context: we are a Temu print-on-demand seller of plain black and white T-shirts.",
        "We need ONLY the printed artwork from this photo, so we can print it again onto blank T-shirts in our factory.",
        "The T-shirt itself is the blank garment and is NOT part of the artwork.",
        f"This is a product photo of a {shirt} T-shirt with a printed graphic on the chest.",
        "Task: extract the COMPLETE printed graphic (every part of the design: all text, lines, details, dots).",
        "Strictly keep the original pixel colors, grayscale and vintage/distressed texture of the print;",
        "no AI redrawing of the style, no color shift, no hue adjustment, no filter enhancement.",
        LIGHT_AREAS.format(shirt=shirt, light=light),
        f"Paint EVERYTHING that is not the print with flat solid pure {key} ({hex_color}), including:",
        "the T-shirt body, sleeves, collar, neckline, seams, hem, wrinkles, folds and shadows around the artwork;",
        "neck labels, tags, hangers, mannequins, models, hands, props and the entire background.",
        f"The shirt outline must NOT appear: the result must not look like a T-shirt on a {key} background,",
        "it must look like only the artwork floating on a flat key color.",
        "No gradient, no checkerboard, no texture, no shadow, no border.",
        "Keep exactly the same framing, aspect ratio, position and size as the input photo:",
        "do not crop, zoom, shift, rotate, flatten, center or move anything.",
        "Output a single image.",
    ]
    if strict:
        parts.insert(0, "IMPORTANT: a previous attempt wrongly kept the whole T-shirt. Remove the entire shirt this time; keep only the print.")
    if missing:
        parts.insert(0, "IMPORTANT: a previous attempt left parts of the artwork out (for example the white forehead, cheeks, highlights or letters). This time include every part of the artwork.")
    return " ".join(parts)


def build_complete_prompt(shirt: str, key: str) -> str:
    hex_color = KEY_COLORS.get(key, KEY_COLORS["magenta"])
    light = "black" if shirt == "black" else "white"
    return " ".join(
        [
            "Image 1 is a product photo of a T-shirt that carries a printed graphic. Image 2 is a rough, INCOMPLETE cutout of that graphic on a flat key color: parts of the artwork were lost.",
            "Task: output the COMPLETE artwork, exactly as it is printed in image 1, on a flat solid pure " + f"{key} ({hex_color}) background.",
            LIGHT_AREAS.format(shirt=shirt or "white", light=light),
            "Fill in every missing part (white highlights, forehead, cheeks, lettering, outline pieces), and remove leftover fabric, folds, hanger and background.",
            "Stay faithful to image 1: same subject, lettering, spelling, colors and halftone or line style. Do not invent or change anything.",
            "Keep exactly the same framing, aspect ratio, position and size as the inputs: do not crop, zoom, shift or rotate.",
            "No T-shirt, no shadow, no gradient, no border. Output a single image.",
        ]
    )


def pick_key_color(bgr_samples) -> str:
    """选一个与印花颜色差距最大的抠像底色，避免底色和印花撞色。"""
    import cv2

    if bgr_samples is None or len(bgr_samples) == 0:
        return "magenta"
    pix = np.asarray(bgr_samples, np.uint8).reshape(-1, 1, 3)
    lab = cv2.cvtColor(pix, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    best, best_score = "magenta", -1.0
    for name, hx in KEY_COLORS.items():
        r, g, b = int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16)
        k = cv2.cvtColor(np.uint8([[[b, g, r]]]), cv2.COLOR_BGR2LAB).reshape(3).astype(np.float32)
        score = float(np.percentile(np.linalg.norm(lab - k, axis=1), 1))
        if score > best_score:
            best, best_score = name, score
    return best


class GoogleAI:
    def __init__(self, api_key: str = "", model: str = "", proxy: str = ""):
        self.api_key = api_key.strip()
        self.model = model.strip() or DEFAULT_MODEL
        self.proxy = proxy.strip()

    @property
    def enabled(self) -> bool:
        return bool(self.api_key)

    def _generate(self, parts: list, aspect: str) -> bytes:
        if not self.api_key:
            raise PermissionError("未填写 Google API Key")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        generation: dict = {"responseModalities": ["IMAGE"]}
        if aspect in SUPPORTED_RATIOS and "image" in self.model:
            generation["imageConfig"] = {"aspectRatio": aspect}
        body = {"contents": [{"parts": parts}], "generationConfig": generation}
        proxies = {"https": self.proxy, "http": self.proxy} if self.proxy else None
        try:
            resp = requests.post(url, json=body, headers={"x-goog-api-key": self.api_key}, timeout=150, proxies=proxies)
        except requests.RequestException as exc:
            raise ConnectionError("无法连接 Google AI，请检查网络或加 --proxy 代理") from exc
        if resp.status_code in (400, 401, 403) and "API key" in resp.text:
            raise PermissionError("Google API Key 无效")
        if resp.status_code == 429:
            raise RuntimeError("Google AI 配额已用完：图片模型需要在 AI Studio 为该项目开启结算（Billing）")
        if not resp.ok:
            raise RuntimeError(f"Google AI 调用失败（{resp.status_code}）：{resp.text[:200]}")
        for p in (resp.json().get("candidates") or [{}])[0].get("content", {}).get("parts", []):
            data = (p.get("inlineData") or p.get("inline_data") or {}).get("data")
            if data:
                return base64.b64decode(data)
        raise RuntimeError("Google AI 未返回图片，请重试或改用本地模型")

    def cutout(
        self, image_b64: str, mime: str, shirt: str, aspect: str, key: str, strict: bool = False, missing: bool = False
    ) -> bytes:
        parts = [
            {"text": build_cutout_prompt(shirt or "black or white", key, strict, missing)},
            {"inline_data": {"mime_type": mime, "data": image_b64}},
        ]
        return self._generate(parts, aspect)

    def complete(self, photo_b64: str, partial_b64: str, shirt: str, aspect: str, key: str) -> bytes:
        """把原图和当前不完整的抠图一起交给 AI，让它补全缺失的部分（白色高光、额头、字母等）。"""
        parts = [
            {"text": build_complete_prompt(shirt, key)},
            {"inline_data": {"mime_type": "image/jpeg", "data": photo_b64}},
            {"inline_data": {"mime_type": "image/jpeg", "data": partial_b64}},
        ]
        return self._generate(parts, aspect)
