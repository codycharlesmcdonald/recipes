"""The writing off a handwritten page, with nothing behind it, so a recipe's page can show it on the category's color.

    python tools/ink.py docs/wholefameats/notes/aioli-1.webp        writes docs/wholefameats/ink/aioli-1.webp
    python tools/ink.py                                             writes every one that is missing

Needs numpy, opencv-python-headless and Pillow. The page as he photographed it stays in notes/; the calendar shows that one.
Run it on each page added to notes/, then look at the result beside the page: every word has to be there.

How dark a pen is differs from page to page, so what counts as writing is measured on each page against its own pen. A
stroke is kept whole when any part of it is surely pen, so a thin i, a dot or a fraction bar is not lost."""
import os
import sys

import cv2
import numpy as np
from PIL import Image

SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "wholefameats")
# A thumb that held the book open, the corner of the table, or the other side of the sheet showing through: x, y, x, y.
NOT_WRITING = {
    "sour-cream-1": (0, 1120, 290, 1525), "tangzhong-dinner-rolls-2": (0, 1370, 170, 1525), "leek-tarte-and-dough-1": (0, 910, 235, 1525),
    "halibut-crudo-1": (0, 1340, 92, 1525), "pork-larb-1": (0, 1380, 130, 1525), "turkish-eggs-1": (0, 1400, 170, 1525),
    "walkaway-ratatouille-1": (0, 1390, 190, 1525), "chicken-parm-1": (0, 1380, 200, 1525), "glazed-donuts-1": (0, 1420, 180, 1525),
    "shrimp-risotto-1": (0, 1400, 60, 1525), "tortillas-1": (0, 1330, 150, 1525), "pork-larb-2": (1030, 1430, 1100, 1525),
    "tangzhong-dinner-rolls-3": (1086, 400, 1100, 640), "pumpkin-cheesecake-cookies-1": (0, 1400, 60, 1525),
    "apple-cider-spritz-1": (600, 996, 1100, 1040), "perfect-cup-1": (0, 1440, 60, 1525), "walkaway-ratatouille-2": (1060, 0, 1100, 50),
    "porto-tonico-1": (1060, 0, 1100, 50), "pozole-rojo-1": (425, 440, 640, 520),
}


def ink(src, out):
    # the pen is black in every color, and a stain, a finger or a shadow on the cream paper is not: read the brightest of the three
    g = cv2.imread(src).max(axis=2).astype(np.float32)
    H, W = g.shape
    bg = cv2.morphologyEx(cv2.GaussianBlur(g, (0, 0), 1), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    bg = cv2.GaussianBlur(bg, (0, 0), 6)
    r = np.clip(g / np.maximum(bg, 1), 0, 1.2)
    depth = np.clip(1 - cv2.GaussianBlur(r, (0, 0), .55), 0, 1)     # 0 paper, more is darker
    # the same against what is right beside it, no wider than a stroke: a smear is wide and soft, and drops out here
    near_bg = cv2.GaussianBlur(cv2.morphologyEx(cv2.GaussianBlur(g, (0, 0), .8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))), (0, 0), 3)
    fine = np.clip(1 - cv2.GaussianBlur(np.clip(g / np.maximum(near_bg, 1), 0, 1.2), (0, 0), .55), 0, 1)

    # the ruled lines: long, level and thin
    faint = (depth > .05).astype(np.uint8)
    rule = cv2.morphologyEx(faint, cv2.MORPH_OPEN, np.ones((1, 61), np.uint8))
    thick = cv2.morphologyEx(faint, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    rule = cv2.dilate(rule, np.ones((3, 9), np.uint8)) & (1 - thick)

    # this page's pen: the dark end of what is clearly darker than the lines
    middle = depth[int(H * .09):int(H * .97), int(W * .03):int(W * .97)]
    line = np.percentile(depth[rule > 0], 60) if rule.any() else .12
    strokes = middle[middle > max(.22, line * 1.25)]
    pen = float(np.percentile(strokes, 80)) if strokes.size > 400 else .6
    sure = max(.24, pen * .52)
    low = max(.13, min(pen * .30, sure * .75), line * 1.08)
    low = min(low, sure * .8)

    solid = depth > pen * .74                                        # a scribble, or two strokes run together
    weak = ((np.minimum(fine, depth) > low) | solid).astype(np.uint8)
    # a line is not writing: where nothing but the line runs, it does not join two words
    weak[(rule > 0) & (depth < max(sure * .9, line * 1.35))] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(weak, connectivity=8)
    peak = np.zeros(n, np.float32)
    np.maximum.at(peak, lab.ravel(), depth.ravel())
    size = st[:, cv2.CC_STAT_AREA]
    keep = (peak >= sure) & (size >= 7)
    keep[0] = False
    # marks that touch the edge of the scan and reach no further in than a shadow does, and the scan's own corners
    x, y, w, h = (st[:, i] for i in (cv2.CC_STAT_LEFT, cv2.CC_STAT_TOP, cv2.CC_STAT_WIDTH, cv2.CC_STAT_HEIGHT))
    left, right, foot, top = x <= 2, x + w >= W - 2, y + h >= H - 2, y <= 2
    keep &= ~(left & ((w < 40) | (h > 120)))                         # nobody writes on the very left edge
    keep &= ~(right & (((w < 40) & (h > 95)) | ((w < 12) & (h < 16)) | (top & (h < 40))))   # but words do run off the right one
    keep &= ~(foot & ((h < 16) | (w > 260)))
    keep &= ~((x + w < 46) & (w < 16) & (h > 55)) & ~((x + w < 24) & (size < 170))         # the gutter, and specks beside it
    mask = keep[lab]
    near = cv2.dilate(mask.astype(np.uint8), np.ones((3, 3), np.uint8))
    ink = np.maximum(np.minimum(fine, depth), np.where(solid, depth, 0))
    a = np.clip((ink - low * .55) / (pen * .78 - low * .55), 0, 1) * near

    # the printed lines, as faint as they are on the page
    hor = cv2.GaussianBlur(cv2.morphologyEx((np.clip(depth * 2.1, 0, 1) * 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((1, 41), np.uint8)).astype(np.float32) / 255, (0, 0), .6)
    long = cv2.dilate((hor > .07).astype(np.uint8), np.ones((3, 31), np.uint8))
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(long, connectivity=8)
    ruled = st2[:, cv2.CC_STAT_WIDTH] >= W * .4                      # a line runs across the page, and the paper's grain does not
    ruled[0] = False
    a = np.maximum(a, np.clip(hor, 0, .32) * ruled[lab2])
    im = np.zeros((H, W, 4), np.uint8)
    im[..., :3] = (29, 21, 18)
    im[..., 3] = (a * 255).round()
    left, top, right, foot = NOT_WRITING.get(os.path.basename(src)[:-5], (0, 0, 0, 0))
    im[top:foot, left:right, 3] = 0
    Image.fromarray(im).save(out, lossless=False, quality=80, alpha_quality=90)


if __name__ == "__main__":
    pages = sys.argv[1:] or [os.path.join(SITE, "notes", n) for n in sorted(os.listdir(os.path.join(SITE, "notes")))
                             if not os.path.exists(os.path.join(SITE, "ink", n))]
    os.makedirs(os.path.join(SITE, "ink"), exist_ok=True)
    for page in pages:
        ink(page, os.path.join(SITE, "ink", os.path.basename(page)))
        print("ink/" + os.path.basename(page))
