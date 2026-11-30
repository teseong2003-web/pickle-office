#!/usr/bin/env python3
"""웹앱용 이미지 생성: 팀 아바타(webp) + PWA 아이콘.

  python3 work/office-webapp/make_assets.py

입력: work/office-dashboard/assets/{char,avatar}-*.png
출력: work/office-webapp/assets/*.webp, work/office-webapp/icons/*
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
SRC = ROOT.parent / "office-dashboard" / "assets"
ASSETS = ROOT / "assets"
ICONS = ROOT / "icons"

NAVY = (21, 35, 60, 255)       # #15233c
NAVY_DEEP = (12, 22, 40, 255)  # #0c1628
MINT = (26, 193, 130, 255)     # #1ac182

# 파일 이름 → 웹에서 쓸 이름 (data.json 의 avatar 값과 맞춘다)
AVATARS = {
    "avatar-01-boss.png": "boss",
    "avatar-02-noctura.png": "noctura",
    "avatar-03-cafe.png": "cafe",
    "avatar-04-shorts.png": "shorts",
    "avatar-05-tistory.png": "tistory",
    "avatar-06-coupang.png": "coupang",
    "avatar-07-naverpay.png": "naverpay",
    "avatar-08-ktwist.png": "ktwist",
}


def trim_alpha(im: Image.Image) -> Image.Image:
    box = im.split()[-1].getbbox()
    return im.crop(box) if box else im


def make_avatar(src: Path, out: Path, size: int) -> None:
    im = Image.open(src).convert("RGBA")
    im = trim_alpha(im)
    side = max(im.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    canvas = canvas.resize((size, size), Image.LANCZOS)
    canvas.save(out, "WEBP", quality=90, method=6)


def rounded_mask(size: int, radius: int) -> Image.Image:
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return m


def make_icon(mascot: Image.Image, size: int, *, pad_ratio: float, radius_ratio: float,
              out: Path, bleed: bool = False) -> None:
    """네이비 라운드 사각형 + 민트 글로우 + 피클 마스코트."""
    S = size * 2  # 슈퍼샘플링
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 배경 그라데이션 (위 왼쪽 밝은 네이비 → 아래 어두운 네이비)
    grad = Image.new("RGBA", (S, S))
    d = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        c = tuple(int(NAVY[i] * (1 - t) + NAVY_DEEP[i] * t) for i in range(3)) + (255,)
        d.line([(0, y), (S, y)], fill=c)

    if bleed:
        # maskable: 안전영역 확보용으로 배경을 꽉 채운다.
        base = grad
    else:
        mask = rounded_mask(S, int(S * radius_ratio))
        base.paste(grad, (0, 0), mask)

    # 민트 글로우
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    r = int(S * 0.42)
    gd.ellipse((S // 2 - r, int(S * 0.16) - r // 2, S // 2 + r, int(S * 0.16) + r),
               fill=(26, 193, 130, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.06))
    base.alpha_composite(glow)

    # 마스코트
    m = trim_alpha(mascot)
    target = int(S * (1 - 2 * pad_ratio))
    m = m.resize((target, target), Image.LANCZOS)
    x = (S - m.width) // 2
    y = (S - m.height) // 2 + int(S * 0.02)
    base.alpha_composite(m, (x, y))

    # 라운드 마스크 다시 적용 (bleed 아닐 때 마스코트가 모서리 밖으로 나가지 않게)
    if not bleed:
        base.putalpha(
            Image.composite(base.getchannel("A"), Image.new("L", (S, S), 0),
                            rounded_mask(S, int(S * radius_ratio)))
        )

    base = base.resize((size, size), Image.LANCZOS)
    base.save(out, "PNG", optimize=True)


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    ICONS.mkdir(parents=True, exist_ok=True)

    for fname, slug in AVATARS.items():
        src = SRC / fname
        make_avatar(src, ASSETS / f"{slug}.webp", 192)
        print("avatar", slug)

    mascot = Image.open(SRC / "avatar-01-boss.png").convert("RGBA")
    make_icon(mascot, 192, pad_ratio=0.10, radius_ratio=0.22, out=ICONS / "icon-192.png")
    make_icon(mascot, 512, pad_ratio=0.10, radius_ratio=0.22, out=ICONS / "icon-512.png")
    make_icon(mascot, 512, pad_ratio=0.18, radius_ratio=0.22,
              out=ICONS / "icon-maskable-512.png", bleed=True)
    make_icon(mascot, 180, pad_ratio=0.10, radius_ratio=0.0,
              out=ICONS / "apple-touch-icon.png", bleed=True)
    make_icon(mascot, 64, pad_ratio=0.08, radius_ratio=0.22, out=ICONS / "favicon-64.png")
    # favicon.ico (루트)
    make_icon(mascot, 64, pad_ratio=0.08, radius_ratio=0.22, out=ROOT / "favicon.ico")
    print("icons done")


if __name__ == "__main__":
    main()
