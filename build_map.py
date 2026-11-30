#!/usr/bin/env python3
"""피클 AI 사무실 탑뷰 평면도(map.svg) 생성.

  python3 build_map.py          # map.svg 새로 쓰기
  python3 build_map.py --check  # 바뀐 게 있는지만 보기

좌표계는 360 x 452 (모바일 세로). 캐릭터 좌표(SEATS, app.js)와 맞춰 둔다.
"""
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent / "map.svg"
W, H = 360, 452

# ── 팔레트 ───────────────────────────────────────────────
WALL      = "#E7D2AF"   # 벽체
WALL_DARK = "#DCC49C"
F_OPEN    = "#FCF3E1"   # 오픈형 사무실
F_MEET    = "#F9EBD2"   # 회의실
F_CAFE    = "#FBEFDA"   # 카페
F_LOUNGE  = "#FAE9DA"   # 사랑방
F_PLAY    = "#2C3752"   # 놀이공간 (네이비)
F_GUEST   = "#FFFBF0"   # 게스트 구석
LABEL     = "#A3835A"

WOOD_1, WOOD_2, WOOD_3 = "#EFD6AE", "#E3C094", "#CFA574"
FRAME                   = "#4C5A6E"
SCREEN                  = "#BFE4F8"
LEAF, LEAF_2, POT       = "#7FAF6C", "#9BC786", "#D98E6B"
SOFA, SOFA_D, CUSHION   = "#E7AFA1", "#D4917F", "#F4C9BE"
WHITE                   = "#FFFDF8"
NOTE_Y                  = "#F6E4A8"


def esc(s: str) -> str:
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def rect(x, y, w, h, rx=0, fill="none", stroke=None, sw=1.0,
         op=None, dash=None, transform=None):
    a = [f'x="{x:g}"', f'y="{y:g}"', f'width="{w:g}"', f'height="{h:g}"']
    if rx:
        a.append(f'rx="{rx:g}"')
    a.append(f'fill="{fill}"')
    if stroke:
        a += [f'stroke="{stroke}"', f'stroke-width="{sw:g}"']
    if op is not None:
        a.append(f'opacity="{op:g}"')
    if dash:
        a.append(f'stroke-dasharray="{dash}"')
    if transform:
        a.append(f'transform="{transform}"')
    return "<rect " + " ".join(a) + "/>"


def circ(cx, cy, r, fill="none", stroke=None, sw=1.0, op=None, dash=None):
    a = [f'cx="{cx:g}"', f'cy="{cy:g}"', f'r="{r:g}"', f'fill="{fill}"']
    if stroke:
        a += [f'stroke="{stroke}"', f'stroke-width="{sw:g}"']
    if op is not None:
        a.append(f'opacity="{op:g}"')
    if dash:
        a.append(f'stroke-dasharray="{dash}"')
    return "<circle " + " ".join(a) + "/>"


def ell(cx, cy, rx, ry, fill="none", stroke=None, sw=1.0, op=None, dash=None,
        transform=None):
    a = [f'cx="{cx:g}"', f'cy="{cy:g}"', f'rx="{rx:g}"', f'ry="{ry:g}"', f'fill="{fill}"']
    if stroke:
        a += [f'stroke="{stroke}"', f'stroke-width="{sw:g}"']
    if op is not None:
        a.append(f'opacity="{op:g}"')
    if dash:
        a.append(f'stroke-dasharray="{dash}"')
    if transform:
        a.append(f'transform="{transform}"')
    return "<ellipse " + " ".join(a) + "/>"


def path(d, fill="none", stroke=None, sw=1.0, cap="round", join="round", op=None):
    a = [f'd="{d}"', f'fill="{fill}"']
    if stroke:
        a += [f'stroke="{stroke}"', f'stroke-width="{sw:g}"',
              f'stroke-linecap="{cap}"', f'stroke-linejoin="{join}"']
    if op is not None:
        a.append(f'opacity="{op:g}"')
    return "<path " + " ".join(a) + "/>"


def txt(x, y, s, size=6.4, fill=LABEL, anchor="start", weight=700,
        halo=None, ls=0.0, op=None):
    a = [f'x="{x:g}"', f'y="{y:g}"', f'font-size="{size:g}"', f'fill="{fill}"',
         f'text-anchor="{anchor}"', f'font-weight="{weight}"']
    if ls:
        a.append(f'letter-spacing="{ls:g}"')
    if halo:
        a += [f'stroke="{halo}"', 'stroke-width="2.6"', 'paint-order="stroke"',
              'stroke-linejoin="round"']
    if op is not None:
        a.append(f'opacity="{op:g}"')
    return "<text " + " ".join(a) + ">" + esc(s) + "</text>"


# ── 소품 ─────────────────────────────────────────────────
def plant(x, y, s=1.0):
    g = [circ(x, y, 6.2 * s, POT), circ(x, y, 6.2 * s, "#C87D5C", 0.8, op=.85)]
    g.append(circ(x, y - 6.6 * s, 5.2 * s, LEAF))
    g.append(circ(x - 4.2 * s, y - 4 * s, 3.7 * s, LEAF_2))
    g.append(circ(x + 4.4 * s, y - 4.6 * s, 3.4 * s, LEAF))
    g.append(circ(x, y - 10.4 * s, 3.0 * s, LEAF_2))
    return "".join(g)


def chair(cx, cy, r=7.0):
    return "".join([
        circ(cx, cy + 0.7, r, "#C79F6B", op=.5),
        circ(cx, cy, r, WOOD_2),
        circ(cx, cy, r - 2.6, "#F1DFC2"),
    ])


def mug(x, y, c="#E38B6B"):
    return circ(x, y, 2.6, c) + circ(x, y, 1.1, "#FBE7DA")


def desk(cx):
    x = cx - 35
    g = [rect(x + .8, 45.6, 70, 25, 4.5, "#D9B98F", op=.55),
         rect(x, 44, 70, 25, 4.5, WOOD_1),
         rect(x, 44, 70, 3.2, 2, "#F7E7CB", op=.85),
         rect(cx - 12.5, 47.4, 25, 14.5, 2, FRAME),
         rect(cx - 10.6, 49.2, 21.2, 10.4, 1.4, SCREEN),
         path(f"M{cx-7} 53.6h6 M{cx-7} 55.9h9 M{cx+1} 52h4", stroke="#8FC6E6", sw=1.1),
         rect(cx - 3, 61.6, 6, 2.2, 1, FRAME),
         rect(cx - 8.5, 62.2, 17, 3.4, 1.6, "#FBF3E4"),
         rect(cx + 20, 61.4, 9, 5, 1.2, WHITE),
         mug(cx + 27.4, 61.2),
         chair(cx, 82.5)]
    return "".join(g)


# ── 방 ───────────────────────────────────────────────────
rooms = []

# 1) 오픈형 사무실 ───────────────────────────────────────
A = (12, 12, 336, 120)
g = [rect(*A, 11, F_OPEN), rect(A[0], A[1], A[2], A[3], 11, "url(#plank)"),
     txt(A[0] + 9, A[1] + 12.5, "오픈형 사무실", 6.6, LABEL, halo=WHITE)]
for cx in (60, 140, 220, 300):
    g.append(desk(cx))
g.append(plant(26, 124, .82))
g.append(plant(334, 126, .88))
g.append(circ(322, 26, 5.0, WHITE, WOOD_3, .9))
g.append(path("M322 26v-2.8 M322 26l2 1.5", stroke="#8C6A42", sw=.9))
rooms.append("".join(g))

# 2) 다목적 회의실 ──────────────────────────────────────
B = (12, 140, 184, 164)
CX, CY = 104, 228
g = [rect(*B, 11, F_MEET),
     txt(B[0] + 9, B[1] + 12.5, "다목적 회의실", 6.6, LABEL, halo=F_MEET),
     rect(106, 143, 74, 7, 2, WHITE, "#E2D3BB", .8),
     path("M110 146.5h10 M125 146.5h18 M148 146.5h14", stroke="#B9C7D6", sw=1.1),
     rect(112, 144.6, 5, 1.6, .8, "#7FB2E0"),
     rect(120, 144.6, 4, 1.6, .8, "#E88A78"),
     ell(CX, CY, 70, 50, "#F4E4C9"),
     ell(CX - 1, CY, 62, 43, "none", "#EAD6B4", 1, dash="3 3"),
     ell(CX, CY, 53, 35, "#D9B98F", op=.45, transform="translate(1 2)"),
     ell(CX, CY, 53, 35, WOOD_1, WOOD_3, .9),
     ell(CX, CY, 45, 28, "#F6E5C6"),
     ell(CX, CY, 17, 9, "#E4C79B", "#CFA574", .8),
     circ(CX - 2, CY, 3.2, LEAF), circ(CX - 5, CY - 1, 2.3, LEAF_2),
     rect(CX + 6, CY - 3, 7, 5.4, 1, WHITE),
     circ(CX + 15.4, CY - .4, 1.8, "#E38B6B")]
# 원탁 11석
import math
MEET = []
for k in range(11):
    t = math.radians(90 + k * 360 / 11)
    MEET.append((round(CX + 76 * math.cos(t), 1), round(CY - 54 * math.sin(t), 1)))
for (cx, cy) in MEET:
    g.append(chair(cx, cy, 6.8))
g.append(plant(184, 296, .7))
rooms.append("".join(g))

# 3) 셀프카페 ───────────────────────────────────────────
C = (204, 140, 144, 86)
g = [rect(*C, 11, F_CAFE), rect(C[0], C[1], C[2], C[3], 11, "url(#tile)"),
     txt(C[0] + 9, C[1] + 12.5, "셀프카페", 6.6, LABEL, halo=F_CAFE),
     rect(299, 154, 46, 70, 6, "#C99C6B", op=.4),
     rect(300, 152, 44, 70, 6, WOOD_2),
     rect(301, 153, 42, 66, 5, WOOD_1),
     rect(301, 153, 42, 4.6, 2.6, "#F7E7CB", op=.8),
     rect(301, 205, 42, 14, 0, "#DDBB8E", op=.5),
     # 커피머신
     rect(305.5, 158, 31, 25, 3, FRAME),
     rect(308, 160.5, 14, 8.6, 1.6, "#8FE3C0"),
     rect(308, 171, 8, 4.6, 1.2, "#2A3446"),
     rect(318, 171, 8, 4.6, 1.2, "#2A3446"),
     circ(311.4, 176, 2.0, WHITE), circ(321.4, 176, 2.0, WHITE),
     path("M310 156c1.6-2.6 3.4-2.6 4-.2 M317 156c1.6-2.6 3.4-2.6 4-.2",
          stroke="#DCCFB9", sw=.9, op=.85),
     # 디저트 클로슈
     circ(322, 197, 7.2, "#EADFC8", op=.5),
     circ(322, 197, 6.0, "#FDF6E7", "#D9C8A9", .8),
     circ(320, 196, 2.1, "#E0A96B"), circ(324.2, 198, 1.6, "#C98A57"),
     # 컵
     rect(306, 214, 5.6, 5, 1.2, WHITE, "#E3D6C0", .7),
     rect(306, 214, 5.6, 1.6, .6, "#EFE3CE"),
     rect(315, 214, 5.6, 5, 1.2, WHITE, "#E3D6C0", .7),
     rect(315, 214, 5.6, 1.6, .6, "#EFE3CE"),
     rect(324, 214, 5.6, 5, 1.2, WHITE, "#E3D6C0", .7),
     rect(324, 214, 5.6, 1.6, .6, "#EFE3CE"),
     plant(212, 220, .62)]
for cy in (176, 198, 221):
    g.append(circ(286, cy + 1, 7.4, "#C79F6B", op=.5))
    g.append(circ(286, cy, 7.2, "#D7A06F"))
    g.append(circ(286, cy, 4.8, "#F0CFA9"))
rooms.append("".join(g))

# 4) 놀이공간 ───────────────────────────────────────────
D = (204, 234, 144, 70)
g = [rect(*D, 11, F_PLAY),
     ell(270, 272, 54, 30, "#4A5B86", op=.3),
     txt(D[0] + 9, D[1] + 12, "놀이공간", 6.6, "#E9D6B4", halo=F_PLAY),
     # 오락기
     rect(209, 243, 40, 46, 5, "#141B2C", op=.65),
     rect(210, 242, 38, 46, 5, "#1E2740", "#0F1524", 1),
     rect(215, 246, 28, 21, 2.4, "#0E1626"),
     rect(216.6, 247.6, 24.8, 18, 1.6, "#79E3FF"),
     rect(219, 251, 4, 4, .8, "#0E1626", op=.75),
     rect(226, 255, 4, 4, .8, "#0E1626", op=.75),
     rect(232, 250, 4, 4, .8, "#0E1626", op=.75),
     rect(219, 260, 12, 3, .8, "#0E1626", op=.5),
     rect(213, 270, 32, 10, 2.4, "#2B3A5E"),
     circ(220, 275, 2.8, "#FF8A7A"), circ(228, 275, 2.8, "#FFD56B"),
     circ(236, 275, 2.1, "#7FE7C4"),
     rect(214, 283, 30, 2.6, 1.2, "#16203A"),
     # 책장
     rect(299, 241, 44, 42, 4, "#8B5E3C"),
     rect(301, 243, 40, 38, 3, "#A9754B")]
for i, yy in enumerate((247, 258, 269)):
    g.append(rect(303, yy, 36, 8, 1, "#6E4A30"))
    cols = ("#E4A35C", "#7FB2E0", "#E88A78", "#8FD3A8", "#D7C08A")
    for j in range(4):
        g.append(rect(305 + j * 8, yy + 1.2, 5.4, 5.6, .8, cols[(i + j) % 5]))
# 콩자루
g.append(ell(272, 293, 18, 13, "#212B44", op=.5))
g.append(ell(272, 291, 16.4, 11.6, "#3D4C77"))
g.append(ell(272, 292, 10, 7, "#4A5B8C"))
rooms.append("".join(g))

# 5) 사랑방 ─────────────────────────────────────────────
E = (12, 312, 218, 118)
g = [rect(*E, 11, F_LOUNGE),
     txt(E[0] + 9, E[1] + 12.5, "사랑방", 6.6, LABEL, halo=F_LOUNGE),
     ell(110, 398, 82, 26, "#F5DDC9"),
     ell(110, 398, 70, 19, "none", "#EECDB6", 1, dash="3 3"),
     # 3인 소파
     rect(31, 341, 100, 26, 7, "#C98D7E", op=.3),
     rect(30, 338, 100, 26, 7, SOFA),
     rect(31, 339, 98, 7.5, 3.5, SOFA_D),
     rect(38, 348, 40, 13, 4, CUSHION),
     rect(80, 348, 40, 13, 4, CUSHION),
     rect(30, 338, 7.5, 26, 4, SOFA_D),
     rect(122, 338, 7.5, 26, 4, SOFA_D),
     # 1인 소파
     rect(143, 337, 41, 30, 7, "#C98D7E", op=.3),
     rect(144, 336, 38, 28, 7, SOFA),
     rect(145, 337, 36, 7, 3.5, SOFA_D),
     rect(148, 346, 30, 16, 4, CUSHION),
     # 테이블
     ell(104, 398, 26, 12, "#D9B98F", op=.4, transform="translate(1 1.6)"),
     ell(104, 398, 26, 12, WOOD_1, WOOD_3, .8),
     circ(97, 396, 2.4, "#F3E6D0"),
     rect(106, 394, 8, 5, 1, WHITE),
     circ(112, 396, 1.6, "#E38B6B"),
     # 푸프
     circ(162, 400, 10.6, "#C99A6A", op=.35),
     circ(162, 399, 10, "#EBC69B"),
     circ(162, 399, 6.2, "#F6DCBE"),
     # 바닥 쿠션
     circ(62, 406, 12.4, "#D9B98F", op=.3),
     ell(62, 404, 12, 9, "#EBC9A6"),
     ell(62, 404, 7, 5, "#F6DCBE"),
     plant(24, 422, .72), plant(212, 424, .6)]
rooms.append("".join(g))

# 6) 게스트 구석 ────────────────────────────────────────
F = (236, 312, 112, 118)
g = [rect(*F, 11, F_GUEST),
     rect(242, 318, 100, 104, 10, "none", "#CBAC7C", 1, dash="5 4"),
     txt(248, 328, "게스트 구석", 6.0, "#B08A56", halo=F_GUEST),
     # 접이식 의자
     ell(300, 386, 9.5, 4, "#C79F6B", op=.45),
     ell(300, 384, 9.5, 4, WOOD_2),
     ell(300, 384, 6, 2.4, "#EFD9B8"),
     path("M292 386l6 10 M308 386l-6 10 M296 392h8", stroke="#B0895C", sw=1.2),
     # 택배 상자 테이블
     rect(258, 396, 26, 20, 2, "#D8B587"),
     rect(258, 396, 26, 4, 1.6, "#E7CB9F"),
     path("M271 396v20 M258 405h26", stroke="#C49B6C", sw=.9, op=.8),
     # 손님 컵
     mug(266, 400, "#C98A57"),
     # 벽에 붙인 쪽지
     rect(316, 334, 17, 14, 1.4, NOTE_Y, "#DCC788", .7,
          transform="rotate(-6 324.5 341)"),
     path("M320 339h9 M320 342h6", stroke="#B9A263", sw=.8, op=.9),
     plant(340, 420, .52)]
g.append(txt(322, 404, "대충", 5.2, "#C3A374", "middle", 700, halo=F_GUEST))
rooms.append("".join(g))

# ── 조립 ─────────────────────────────────────────────────
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="mt">
<title id="mt">피클 AI 사무실 평면도 · 오픈형 사무실, 다목적 회의실, 셀프카페, 놀이공간, 사랑방, 게스트 구석</title>
<defs>
  <pattern id="plank" width="46" height="13" patternUnits="userSpaceOnUse">
    <rect width="46" height="13" fill="{F_OPEN}"/>
    <path d="M0 12.6H46" stroke="#F1E2C8" stroke-width="1"/>
    <path d="M23 0V13" stroke="#F4E7CF" stroke-width="1"/>
  </pattern>
  <pattern id="tile" width="17" height="17" patternUnits="userSpaceOnUse">
    <rect width="17" height="17" fill="{F_CAFE}"/>
    <path d="M0 16.5H17M16.5 0V17" stroke="#F3E3C9" stroke-width="1"/>
  </pattern>
  <linearGradient id="wallG" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="#EEDBB9"/><stop offset="1" stop-color="{WALL_DARK}"/>
  </linearGradient>
  <filter id="drop" x="-25%" y="-25%" width="150%" height="150%">
    <feDropShadow dx="0" dy="1.6" stdDeviation="1.7" flood-color="#A9824F" flood-opacity=".26"/>
  </filter>
</defs>

<rect x="2" y="2" width="{W-4}" height="{H-4}" rx="18" fill="url(#wallG)"/>
<rect x="2" y="2" width="{W-4}" height="{H-4}" rx="18" fill="none" stroke="{WALL_DARK}" stroke-width="1"/>

<!-- 창문 -->
<g>
  <rect x="52" y="4.4" width="66" height="6" rx="2.4" fill="#DCEEF9" stroke="#C6DDEB" stroke-width=".7"/>
  <rect x="152" y="4.4" width="66" height="6" rx="2.4" fill="#DCEEF9" stroke="#C6DDEB" stroke-width=".7"/>
  <rect x="252" y="4.4" width="66" height="6" rx="2.4" fill="#DCEEF9" stroke="#C6DDEB" stroke-width=".7"/>
  <path d="M85 4.4v6M185 4.4v6M285 4.4v6" stroke="#C6DDEB" stroke-width=".7"/>
</g>

<g filter="url(#drop)">
{chr(10).join(rooms)}
</g>

<!-- 입구 -->
<rect x="276" y="{H-14}" width="48" height="12" rx="2.5" fill="#FBF1DF"/>
<path d="M276 {H-14}h48" stroke="{WALL_DARK}" stroke-width="1.2"/>
<path d="M276 {H-14}a48 12 0 0 0 48 0" fill="none" stroke="#C9AE86" stroke-width=".8" stroke-dasharray="2.5 2.5"/>
</svg>
'''

old = OUT.read_text(encoding="utf-8") if OUT.exists() else None
if "--check" in sys.argv:
    print("변경 없음" if old == svg else "map.svg 가 바뀝니다")
    sys.exit(0 if old == svg else 1)
OUT.write_text(svg, encoding="utf-8")
print(f"wrote {OUT} ({len(svg)} bytes)")
print("회의실 좌석:", MEET)
