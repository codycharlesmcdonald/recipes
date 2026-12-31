"""A color photo of a handwritten page, already flattened, as the black and white scan the site shows: white paper, black pen,
the stains kept in gray, and no fingertips (Cody, Dec 27, 2026).

    python tools/scan.py <folder>/aioli-1.png [more pages]      writes docs/wholefameats/notes/aioli-1.webp
    python tools/scan.py --to <folder> <pages>                  writes them there instead, to look at first

Each picture is named <id>-<page> and is one whole page, any size. Needs numpy and opencv-python-headless. Keep the color
pages: the scans in notes/ cannot be turned back into them (they are on Desk in Basecamp, Wholefameats library, Notebook
pages). Look at every new scan beside its color page: each word has to be there. What a page needs by hand is in the tables
below: the outline of a finger too bright to find, the phone's own shadow, a finger's edge that touches a letter."""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "wholefameats")
W, H = 1100, 1525

# where a finger is too bright to find: its outline, as points on the page
OUTLINE = {
    "halibut-crudo-1": [(0, 1372), (35, 1373), (68, 1386), (86, 1408), (94, 1428), (99, 1450), (99, 1470), (92, 1492), (78, 1512), (72, 1525), (0, 1525)],
    "leek-tarte-and-dough-1": [(0, 925), (130, 925), (215, 1010), (215, 1525), (0, 1525)],
    "apple-cider-spritz-1": [(0, 1125), (190, 1150), (245, 1200), (245, 1525), (0, 1525)],
}
RUB = {"halibut-crudo-1": [(80, 1390), (100, 1390), (110, 1412), (111, 1432), (117, 1446), (117, 1490), (80, 1505)]}
# the phone's own shadow on the page: x, y, x, y
SHADOW = {"chimichurri-1": (330, 1210, 1100, 1525), "hollandaise-1": (640, 560, 1100, 1525), "french-dressing-1": (300, 1080, 1100, 1525),
          "spicy-corn-relish-1": (480, 640, 720, 1525)}
NO_GRAY = {"chimichurri-1", "hollandaise-1", "french-dressing-1", "spicy-corn-relish-1"}
OFF_THE_FOOT = {"french-onion-soup-1"}      # the last line of writing runs off the bottom of the page
# writing at the very edge of the page or right beside a finger, x, y, x, y: every mark here is a letter
LETTERS = {"halibut-crudo-1": (84, 1340, 260, 1525), "coq-au-vin-1": (44, 1290, 260, 1525),
           "hollandaise-1": (8, 740, 60, 960)}


def ell(n):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def fit(z, w, order=3):
    """The light over the page as a smooth sheet, read from its paper and not from its stains."""
    y, x = np.mgrid[0:z.shape[0], 0:z.shape[1]]
    x, y = x / z.shape[1] * 2 - 1, y / z.shape[0] * 2 - 1
    a = np.stack([x ** i * y ** j for i in range(order + 1) for j in range(order + 1 - i)], -1).reshape(-1, (order + 1) * (order + 2) // 2)
    v, w = z.ravel(), w.ravel().astype(np.float64)
    ww = w.copy()
    for _ in range(12):
        c = np.linalg.solve(a.T @ (ww[:, None] * a) + np.eye(a.shape[1]) * .5, a.T @ (ww * v))
        e = v - a @ c
        ww = w * np.where(e < 0, 1 / (1 + (e / 4) ** 2), 1)          # darker than the sheet is a stain or a shadow
    return (a @ c).reshape(z.shape)


def full(z):
    return cv2.resize(z.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)


def small(z):
    return cv2.resize(z.astype(np.float32), (110, 152), interpolation=cv2.INTER_AREA)


def runs(row):
    d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
    return list(zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1) - 1))


def fingers(im, light, tone, extra):
    """Fingers, sleeves and the book's cover: colored or dark, wider than a pen, and coming in from an edge. Each is covered
    from its outline to the edge it came in from, so a bright knuckle inside it goes too."""
    z = cv2.GaussianBlur(cv2.morphologyEx(cv2.GaussianBlur(tone, (0, 0), 1.2), cv2.MORPH_CLOSE, ell(21)), (0, 0), 2) / light
    lo = cv2.morphologyEx(im.min(2), cv2.MORPH_CLOSE, ell(17))
    hi = np.maximum(cv2.morphologyEx(im.max(2), cv2.MORPH_CLOSE, ell(17)), 1)
    sat = cv2.GaussianBlur(1 - lo / hi, (0, 0), 2)
    hsv = cv2.cvtColor(cv2.medianBlur(im.astype(np.uint8), 15), cv2.COLOR_BGR2HSV)
    skin = ((hsv[..., 0] < 16) | (hsv[..., 0] > 168)) & (hsv[..., 1] > 75)
    core = ((z < .74) | (sat > .30)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(core)
    out = np.zeros((H, W), np.uint8)
    for i in range(1, n):
        x, y, w, h, m = st[i]
        if m < 260 or (h < 26 and y + h > H - 14):
            continue
        me = lab == i
        fleshy = skin[me].mean()
        at_edge = x < 14 or x + w > W - 14 or y + h > H - 14
        if not at_edge and not (y > H * .55 and min(x, W - x - w, H - y - h) < 130 and m > 2500 and fleshy > .3):
            continue
        # the gold edge of the book, beside words that run right up to it
        if x + w > W - 40 and ((y < H * .72 and (w < 80 or fleshy < .4)) or (w < 80 and fleshy < .4)):
            continue
        ys, xs = np.nonzero(me)
        q = np.stack([xs, ys], 1)[:: max(1, len(xs) // 4000)]
        near = int(np.argmin([x, W - x - w, H - y - h]))
        reach = [q]
        for on, col, to in ((near == 2 or y + h > H - 60, 1, H - 1), (near == 0 or x < 14, 0, 0), (near == 1 or x + w > W - 14, 0, W - 1)):
            if on:
                more = np.concatenate(reach).copy()
                more[:, col] = to
                reach.append(more)
        cv2.fillConvexPoly(out, cv2.convexHull(np.concatenate(reach)), 1)
    if extra is not None:
        out |= extra
    return cv2.dilate(out, ell(21)) > 0


def carry_lines(k, hor, lab, ruled, hide):
    """The ruled lines, on across where a finger was."""
    for i in np.unique(lab[(hor > .03) & ~hide]):
        if not i or not ruled[i]:
            continue
        ly, lx = np.nonzero((lab == i) & (hor > .03) & ~hide)
        wt = hor[ly, lx]
        y0 = int(np.average(ly, weights=wt))
        across = hide[max(0, y0 - 2):y0 + 3].any(0)
        if not across.any() or lx.max() - lx.min() < 60:
            continue
        for a, b in runs(across):
            d = np.where(lx < a, a - lx, np.where(lx > b, lx - b, 9999))
            near = d < max(260, np.percentile(d, 25))
            if near.sum() < 60 or d.min() > 240:
                continue
            cx, cy, cw = lx[near], ly[near], wt[near]
            slope = float(np.polyfit(cx - (a + b) / 2, cy, 1, w=cw)[0]) if cx.max() - cx.min() > 150 else 0
            slope = min(max(slope, -.008), .008)
            j = cx[np.argmin(d[near])]
            by = np.abs(cx - j) < 90
            base = float(np.average(cy[by], weights=cw[by]))
            v = float(np.percentile(k[ly[near], lx[near]], 60))
            for x in range(max(a - 14, 16), min(b + 15, W - 8)):
                y = base + slope * (x - j)
                for q in range(int(y) - 1, int(y) + 3):
                    if 0 <= q < H - 12 and (hide[q, x] or k[q, x] < .1):
                        k[q, x] = max(k[q, x], v * max(0, 1.15 - abs(q - y)))


def scan(im, name=""):
    """The page in gray, 0 to 255, and where something was covered."""
    im = im.astype(np.float32)
    top = im.max(2)                                                   # the pen is black in every color, a stain is not
    tone = im[..., 0] * .45 + im[..., 1] * .4 + im[..., 2] * .15      # and here the stain is
    bg = cv2.GaussianBlur(cv2.morphologyEx(cv2.GaussianBlur(top, (0, 0), 1), cv2.MORPH_CLOSE, ell(25)), (0, 0), 5)
    depth = np.clip(1 - top / np.maximum(bg, 1), 0, 1)
    mid = depth[int(H * .09):int(H * .97), int(W * .03):int(W * .97)]
    dark = mid[mid > .24]
    pen = max(float(np.percentile(dark, 70)) if dark.size > 400 else .6, .35)

    # the paper with the pen lifted off it, and the light on it
    pens = cv2.dilate((cv2.GaussianBlur(depth, (0, 0), .8) > .075).astype(np.uint8), np.ones((5, 5), np.uint8))
    under = cv2.GaussianBlur(cv2.morphologyEx(cv2.GaussianBlur(tone, (0, 0), 1.2), cv2.MORPH_CLOSE, ell(19)), (0, 0), 3)
    paper = np.where(pens > 0, under, np.minimum(cv2.GaussianBlur(tone, (0, 0), 1), under))
    paper = cv2.GaussianBlur(paper, (0, 0), 1.1)
    light = np.maximum(full(fit(small(paper), np.ones((152, 110)))), 1)
    extra = cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(OUTLINE[name])], 1) if name in OUTLINE else None
    hide = fingers(im, light, tone, extra)
    w = 1 - np.clip(small(cv2.dilate(hide.astype(np.uint8), ell(41))), 0, 1)
    light = np.maximum(full(fit(small(paper), w)), 1)

    # the ruled lines, apart from the pen, so they can sit back and be carried on where a finger was
    hor = cv2.morphologyEx((np.clip(depth * 2, 0, 1) * 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((1, 41), np.uint8))
    hor[hide] = 0
    hor = cv2.GaussianBlur(cv2.morphologyEx(hor, cv2.MORPH_CLOSE, np.ones((1, 61), np.uint8)).astype(np.float32) / 510, (0, 0), .5)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((hor > .03).astype(np.uint8), np.ones((3, 31), np.uint8)), connectivity=8)
    ruled = st[:, cv2.CC_STAT_WIDTH] >= W * .3
    ruled[0] = False
    hor = np.where(ruled[lab], hor, 0)
    on = (hor > .035) & (depth < np.maximum(hor * 1.5, .15))

    lo = .065
    k = np.clip((depth - lo) / (pen * .78 - lo), 0, 1) ** .85          # 0 paper, 1 pen
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats((k > .02).astype(np.uint8), connectivity=8)
    peak = np.zeros(n2, np.float32)
    np.maximum.at(peak, lab2.ravel(), k.ravel())
    k[((peak < .34) & (st2[:, cv2.CC_STAT_AREA] < 60))[lab2]] *= .25   # the paper's grain: faint specks with no pen in them
    k = np.where(on, np.minimum(k * .62, hor * 2.2), k)

    # the gutter, the cover and the next sheet at the very edges, and the scan's dark corners
    foot = name not in OFF_THE_FOOT
    x0, y0, x1, y1 = LETTERS.get(name, (0, 0, 0, 0))
    letters = k[y0:y1, x0:x1].copy()
    if foot:
        k[H - 12:] = 0
    for v, band in ((k, 34), (k[:, ::-1], 22)):
        strip = cv2.morphologyEx((v[:, :band] > .12).astype(np.uint8), cv2.MORPH_OPEN, np.ones((51, 1), np.uint8))
        v[:, :band][cv2.dilate(strip, np.ones((21, 9), np.uint8)) > 0] = 0
    k = k * np.clip((np.arange(W, dtype=np.float32) - 7) / 9, 0, 1)[None]
    for cy, cx in ((slice(H - 90, H), slice(W - 90, W)), (slice(H - 90, H), slice(0, 90)), (slice(0, 60), slice(W - 90, W))):
        c = k[cy, cx]
        n4, l4, s4, _ = cv2.connectedComponentsWithStats((c > .1).astype(np.uint8), connectivity=8)
        for i in range(1, n4):
            x, y, w4, h4, m = s4[i]
            off = (x + w4 >= 87 if cx.start else x <= 18) or (y + h4 >= 76 if cy.start else y <= 3)
            if foot and off and m > .33 * w4 * h4 and min(w4, h4) > 5:
                c[l4 == i] = 0
    for cx in (slice(0, 70), slice(W - 70, W)):                       # and above the first line, in the top corners
        c = k[:44, cx]
        n4, l4, s4, _ = cv2.connectedComponentsWithStats((c > .1).astype(np.uint8), connectivity=8)
        for i in range(1, n4):
            x, y, w4, h4, _ = s4[i]
            if y + h4 < 44 and (y <= 8 or (x + w4 >= 48 if cx.start else x <= 22)):
                c[cv2.dilate((l4 == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = 0
    k[y0:y1, x0:x1] = letters

    if hide.any():
        k[hide] = 0
        # the outline a finger leaves beside it: marks that touch where it was and go no further than its shadow
        dist = cv2.distanceTransform((~hide).astype(np.uint8), cv2.DIST_L2, 5)
        marks = ((k > .04) & ~on & (dist < 90)).astype(np.uint8)
        n3, lab3, _, _ = cv2.connectedComponentsWithStats(marks, connectivity=8)
        nearest, furthest = np.full(n3, 999, np.float32), np.zeros(n3, np.float32)
        np.minimum.at(nearest, lab3.ravel(), dist.ravel())
        np.maximum.at(furthest, lab3.ravel(), dist.ravel())
        edge = ((nearest < 9) & (furthest < 42))[lab3] & (marks > 0)
        edge[y0:y1, x0:x1] = False
        k[edge] = 0
        if name in RUB:
            k[cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(RUB[name])], 1) > 0] = 0
        carry_lines(k, hor, lab, ruled, hide)

    # a stain has a color and a shadow does not: color counts in full, and plain gray for less
    lo_, hi_ = cv2.GaussianBlur(im.min(2), (0, 0), 1.2), cv2.GaussianBlur(top, (0, 0), 1.2)
    r = cv2.morphologyEx(lo_, cv2.MORPH_CLOSE, ell(19)) / np.maximum(cv2.morphologyEx(hi_, cv2.MORPH_CLOSE, ell(19)), 1)
    r = cv2.GaussianBlur(np.where(pens > 0, r, np.minimum(lo_ / np.maximum(hi_, 1), r)), (0, 0), 1.6).astype(np.float32)
    r = r / np.maximum(full(fit(small(r) * 255, w) / 255), .3)
    t = paper / light
    clear = (pens == 0) & ~hide

    def fall(m, slack):
        return np.clip(float(np.percentile(m[clear], 45)) - slack - m, 0, 1)

    side = np.minimum(np.arange(W), np.arange(W)[::-1])[None]         # the page curls at its sides, and that is only light
    d = fall(r, .02) * 1.25 * np.clip((side - 25) / 80, 0, 1)
    d = d + fall(t, .015) * (0 if name in NO_GRAY else .6) * np.clip((side - 50) / 110, 0, 1)
    if name in SHADOW:
        x0, y0, x1, y1 = SHADOW[name]
        clean = np.ones((H, W), np.float32)
        clean[y0:y1, x0:x1] = 0
        d = d * cv2.GaussianBlur(clean, (0, 0), 22)
    s = 1 - .5 * (1 - np.exp(-d / .5))                                # as dark as half, so the pen always reads on it
    far = cv2.distanceTransform((~hide).astype(np.uint8), cv2.DIST_L2, 5) if hide.any() else np.full((H, W), 999, np.float32)
    y = np.minimum(np.arange(H), np.arange(H)[::-1])[:, None]
    s = 1 - (1 - s) * np.clip((far - 22) / 80, 0, 1) * np.clip((side - 10) / 30, 0, 1) * np.clip((y - 6) / 24, 0, 1)
    return np.clip(s * (1 - k * .93) * 255, 0, 255).round().astype(np.uint8), hide


def write(job):
    page, folder = job
    name = os.path.splitext(os.path.basename(page))[0]
    im = cv2.imread(page)
    if im.shape[:2] != (H, W):
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
    out, _ = scan(im, name)
    cv2.imwrite(os.path.join(folder, name + ".webp"), out, [cv2.IMWRITE_WEBP_QUALITY, 66])
    return name


if __name__ == "__main__":
    args = sys.argv[1:]
    to = os.path.join(SITE, "notes")
    if args[:1] == ["--to"]:
        to, args = args[1], args[2:]
    cv2.setNumThreads(1)
    os.makedirs(to, exist_ok=True)
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
        for done in pool.map(write, [(a, to) for a in args]):
            print(done)
