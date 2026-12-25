# -*- coding: utf-8 -*-
"""从 6 张场景插画里裁出人物的"可动剪纸"（带羽化透明边的 RGBA PNG）。
用法: python tools/make_cutouts.py [--preview <dir>]
输出: resource/img/cut_<name>.png
"""
import os, sys
from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(BASE, "resource", "img")

# name, 场景图, 裁剪框 (x0,y0,x1,y1), 羽化宽度, 枢轴, 淡出圆
# 说明：画面底部会被文字面板遮住（约 图像 y > 545），所以剪纸下缘统一切到 566 以内
# 旋转/呼吸枢轴用原图坐标；excl 可选：[(cx, cy, r), ...] 在该圆内淡出（用于去掉误入的蝴蝶等）
CUTS = [
    ("g1",  "scene1_path",          (222, 132, 622, 566), 26, (415, 430), [(268, 290, 36)]),
    ("g2",  "scene2_wolf",          (280, 172, 580, 566), 24, (425, 430), []),
    ("w2",  "scene2_wolf",          (552,  88, 1024, 566), 28, (760, 430), []),
    ("w3",  "scene3_eaten",         (182, 158, 735, 566), 30, (430, 500), []),
    ("w4",  "scene4_grandma_house", (498,  58, 1010, 566), 30, (750, 520), []),
    ("h5",  "scene5_hunter",        (132,  70, 545, 566), 26, (330, 450), []),
    ("w5",  "scene5_hunter",        (522, 252, 955, 452), 22, (740, 420), []),
    ("g6",  "scene6_rescued",       (98, 185, 402, 566), 24, (250, 440), []),
    ("gm6", "scene6_rescued",       (388, 122, 718, 520), 26, (550, 420), []),
    ("h6",  "scene6_rescued",       (668,  62, 948, 566), 24, (805, 390), []),
]


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def make_cutout(name, scene, box, feather, pivot, excl=None):
    src = Image.open(os.path.join(IMG, scene + ".png")).convert("RGB")
    x0, y0, x1, y1 = box
    crop = src.crop(box).convert("RGBA")
    w, h = crop.size
    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    f = feather
    excl = excl or []
    for y in range(h):
        dy = min(y, h - 1 - y)
        for x in range(w):
            d = min(x, w - 1 - x, dy)
            a = smooth(d / float(f))
            if a > 0 and excl:
                for (cx, cy, r) in excl:
                    dd = ((x0 + x - cx) ** 2 + (y0 + y - cy) ** 2) ** 0.5
                    if dd < r + 14:
                        a *= smooth((dd - r) / 14.0)
            ap[x, y] = int(255 * a)
    crop.putalpha(alpha)
    out = os.path.join(IMG, "cut_%s.png" % name)
    crop.save(out)
    return out, crop, (pivot[0] - x0, pivot[1] - y0)


def main():
    prev_dir = None
    if "--preview" in sys.argv:
        prev_dir = sys.argv[sys.argv.index("--preview") + 1]
        os.makedirs(prev_dir, exist_ok=True)
    info = []
    for name, scene, box, feather, pivot, excl in CUTS:
        out, crop, pv = make_cutout(name, scene, box, feather, pivot, excl)
        info.append((name, crop, pv, box))
        print("cut_%s  size=%s  pivot_local=%s  bbox=%s" % (name, crop.size, pv, box))
    if prev_dir:
        # 拼一张预览图（每格 300x380，深灰底）
        cw, ch = 300, 380
        cols = 4
        rows = (len(info) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cw, rows * ch), (40, 44, 50))
        for i, (name, crop, pv, box) in enumerate(info):
            im = crop.copy()
            im.thumbnail((cw - 16, ch - 16))
            cx = (i % cols) * cw + (cw - im.size[0]) // 2
            cy = (i // cols) * ch + (ch - im.size[1]) // 2
            sheet.paste(im, (cx, cy), im)
        sheet.save(os.path.join(prev_dir, "cuts_sheet.png"))
        # 逐张放大预览
        for name, crop, pv, box in info:
            bg = Image.new("RGB", crop.size, (40, 44, 50))
            bg.paste(crop, (0, 0), crop)
            bg.save(os.path.join(prev_dir, "cut_%s.png" % name))
        print("preview ->", prev_dir)


if __name__ == "__main__":
    main()
