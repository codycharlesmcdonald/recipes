"""Draw the Whole Fam Eats home screen icon (a white bowl with a blue band and three lines of steam, on the site's
red, the tone called chili in css/site.css) and save it at the sizes the site uses.

    python3 -B tools/make_icons.py

Needs Pillow, which lives in the user's site packages, so run it without -I.

Writes docs/wholefameats/icons/icon-512.png, icon-192.png, icon-180.png and icon-maskable-512.png. The bowl and
the steam sit inside the middle 60 percent, so the same picture survives any mask (iOS rounds the corners itself;
Android may cut a circle). Drawn at 2048 px and scaled down, so the edges are smooth.
"""
import math
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "docs", "wholefameats", "icons")
BIG = 2048
GROUND = (255, 117, 86, 255)
BAND = (43, 95, 168, 255)
SHADE = (42, 23, 18, 34)
INK = (255, 255, 255, 255)
STROKE = BIG * 0.038


def line(d, pts, width):
    """A thick line with round ends, stamped as a disc at every point (Pillow's wide polylines streak on curves)."""
    r = width / 2
    for x, y in pts:
        d.ellipse([x - r, y - r, x + r, y + r], fill=INK)


def bowl(d):
    left, right = BIG * 0.22, BIG * 0.78
    rim = BIG * 0.52
    depth = BIG * 0.21
    d.pieslice([left, rim - depth, right, rim + depth], 0, 180, fill=INK)                     # the bowl
    over = BIG * 0.025
    d.rounded_rectangle([left - over, rim - STROKE * 0.6, right + over, rim + STROKE * 0.6],
                        radius=STROKE * 0.6, fill=INK)                                       # the rim
    foot_w = BIG * 0.16
    d.rounded_rectangle([BIG / 2 - foot_w / 2, rim + depth - BIG * 0.012, BIG / 2 + foot_w / 2, rim + depth + BIG * 0.04],
                        radius=BIG * 0.02, fill=INK)                                         # the foot


def steam(d):
    """Three wavy lines rising from the bowl, the middle one tallest."""
    for cx, top, bottom in ((BIG * 0.38, BIG * 0.27, BIG * 0.44), (BIG * 0.5, BIG * 0.22, BIG * 0.44),
                            (BIG * 0.62, BIG * 0.27, BIG * 0.44)):
        amp = BIG * 0.028
        pts = []
        n = 800
        for i in range(n + 1):
            t = i / n
            y = bottom - (bottom - top) * t
            pts.append((cx + amp * math.sin(t * 2 * math.pi), y))
        line(d, pts, STROKE)


def draw():
    img = Image.new("RGBA", (BIG, BIG), GROUND)
    # the bowl on a sheet of its own, so that the band and the shade are cut to its shape
    sheet = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    bowl(ImageDraw.Draw(sheet))
    shape = sheet.getchannel("A")
    band = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    ImageDraw.Draw(band).rectangle([0, BIG * 0.575, BIG, BIG * 0.635], fill=BAND)
    sheet.alpha_composite(band)
    dark = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    ImageDraw.Draw(dark).polygon([(BIG * 0.68, 0), (BIG, 0), (BIG, BIG), (BIG * 0.52, BIG), (BIG * 0.64, BIG * 0.68)], fill=SHADE)
    sheet.alpha_composite(dark)
    img.paste(sheet, (0, 0), shape)
    steam(ImageDraw.Draw(img))
    return img.convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    img = draw()
    for name, size in (("icon-512.png", 512), ("icon-192.png", 192), ("icon-180.png", 180), ("icon-maskable-512.png", 512)):
        img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
        print("wrote", os.path.join("docs", "wholefameats", "icons", name))


if __name__ == "__main__":
    main()
