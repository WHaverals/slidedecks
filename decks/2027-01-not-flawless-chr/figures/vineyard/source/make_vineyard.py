"""Layers for the vinegar-to-vineyard animation on the request slide.

Input: the photograph of the 1717 Baskett Bible heading over Luke 20
(not_flawless/img/fig1_vinegar.jpg, Scheide Library 72.1).
Output, next to this folder (figures/vineyard/):

  heading-base.jpg       the heading with the g and the period lifted off
  heading-g.png          the g, an exact copy of the photograph (RGBA, normal blend)
  heading-dot-photo.png  the period, an exact copy of the photograph (RGBA)
  heading-dot.png        the period as ink on white (multiply), for the move
  heading-y.png          y set in IM Fell DW Pica Italic, as ink on white (multiply)
  heading-d.png          d, likewise

Stacked, the base plus the two photo layers reproduce the photograph exactly.
The y and d are rendered at the page's size (x-height and set width fitted to
the page's v, n and r), thinned to 70% of the font's stroke width, inked with
the page's ink-to-paper ratio, and placed by the font's own advance widths,
which match the page's letter spacing to within a pixel or two.

Run: python3 make_vineyard.py [path/to/fig1_vinegar.jpg]
Needs numpy, scipy, opencv-python, scikit-image, Pillow and the IM Fell DW Pica
Italic font (fell.py says where).
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageFont
from scipy import ndimage as ndi

import fell

PHOTO = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/gitrepos/not_flawless/img/fig1_vinegar.jpg')
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

S, COND, K = 147, 0.917, 0.70          # Fell size (px), horizontal condense, stroke thinning
X0, Y0, X1, Y1 = 1010, 258, 2546, 500   # the heading strip in the full photograph
MARGIN = (420, 700, 880, 1500)          # blank margin column of the same leaf: paper texture

im = np.asarray(Image.open(PHOTO).convert('RGB')).astype(np.float32) / 255
c = im[Y0:Y1, X0:X1].copy()
H, W = c.shape[:2]
kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))


def paper_of(a):
    """Smooth paper tone: a grey closing removes the ink."""
    return cv2.GaussianBlur(cv2.morphologyEx(a, cv2.MORPH_CLOSE, kern), (0, 0), 8)


g = c.mean(2)
paper_rgb = np.stack([paper_of(c[..., i]) for i in range(3)], -1)
R = np.clip(g / np.maximum(paper_of(g), 1e-3), 0, 1.3)   # ink-to-paper ratio, 1 on paper

# ---- the g and the period, as connected ink components ----
ink = (R < 0.72).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(ink, 8)


def component(x, y, w, h):
    i = min(range(1, n), key=lambda j: abs(st[j, 0] - x) + abs(st[j, 1] - y) + abs(st[j, 2] - w) + abs(st[j, 3] - h))
    return lab == i


gm = component(1181, 97, 76, 100)
dm = component(1376, 144, 20, 21)
others_d = ndi.binary_dilation((ink > 0) & ~gm & ~dm, iterations=2)
mg = ndi.binary_dilation(gm, iterations=6) & ~others_d
md = ndi.binary_dilation(dm, iterations=6) & ~others_d

# ---- lift them off: fill with paper texture from the blank margin ----
mx0, my0, mx1, my1 = MARGIN
mc = im[my0:my1, mx0:mx1].mean(2)
RM = np.clip(mc / np.maximum(paper_of(mc), 1e-3), 0, 1.3)
ring = ndi.binary_dilation(gm, iterations=14) & ~ndi.binary_dilation(gm, iterations=6) & ~others_d


def find_patch(h, w):
    best, at = 1e9, None
    tm, ts = R[ring].mean(), R[ring].std()
    for y in range(0, RM.shape[0] - h, 10):
        for x in range(0, RM.shape[1] - w, 10):
            win = RM[y:y + h, x:x + w]
            if (win < 0.86).mean() > 0.001:
                continue
            score = abs(win.mean() - tm) + abs(win.std() - ts)
            if score < best:
                best, at = score, (x, y)
    return at


Rfill = R.copy()
m = np.zeros((H, W), np.float32)
for em in (mg, md):
    ys, xs = np.where(em)
    bx0, bx1, by0, by1 = xs.min() - 3, xs.max() + 4, ys.min() - 3, ys.max() + 4
    px, py = find_patch(by1 - by0, bx1 - bx0)
    patch = RM[py:py + (by1 - by0), px:px + (bx1 - bx0)]
    mi = ndi.gaussian_filter(em.astype(np.float32), 1.5)
    mi[ndi.binary_erosion(em, iterations=2)] = 1.0
    mm = mi[by0:by1, bx0:bx1]
    Rfill[by0:by1, bx0:bx1] = (1 - mm) * Rfill[by0:by1, bx0:bx1] + mm * patch
    m = np.maximum(m, mi)
base = c.copy()
sel = m > 0.001
base[sel] = (1 - m[sel, None]) * c[sel] + m[sel, None] * (paper_rgb[sel] * Rfill[sel, None])

# the period as ink on white, for the move
Ldot = np.ones((H, W), np.float32)
region = ndi.binary_dilation(md, iterations=1)
Ldot[region] = np.clip(R[region] / np.maximum(Rfill[region], 1e-3), 0, 1)

# ---- y and d in Fell, at the page's size, placed by the font's advances ----


def bbox(a, thr=0.5):
    yy, xx = np.where(a > thr)
    return xx.min(), xx.max(), yy.min(), yy.max()


def place(ratio, ox, oy):
    L = np.ones((H, W), np.float32)
    h, w = ratio.shape
    y0, x0 = int(round(oy)), int(round(ox))
    ys_, xs_ = slice(max(0, y0), min(H, y0 + h)), slice(max(0, x0), min(W, x0 + w))
    L[ys_, xs_] = ratio[ys_.start - y0:ys_.stop - y0, xs_.start - x0:xs_.stop - x0]
    return L


font = ImageFont.truetype(fell.FP, S)


def adv(ch):
    return font.getlength(ch) * COND


ay, OX, _ = fell.render('y', S, COND, K, rough=0.06, seed=3)
ad, _, _ = fell.render('d', S, COND, K, rough=0.06, seed=4)
DY = 163 - bbox(fell.render('v', S, COND, K)[0])[3]     # font baseline onto the page baseline


def origin(page_left, ch):
    """Page origin of a letter: its left ink edge minus Fell's side bearing."""
    return page_left - (bbox(fell.render(ch, S, COND, K)[0])[0] - OX)


e_org, a_org, r_org = origin(1165, 'e'), origin(1259, 'a'), origin(1322, 'r')
y_org = ((e_org + adv('e')) + (a_org - adv('y'))) / 2   # split any difference between e and a
d_org = r_org + adv('r')
shift = adv('d')                                          # the period moves one d to the right
Ly = place(fell.ink_ratio(ay, var=0.03, blur=0.95, seed=5), y_org - OX, DY)
Ld = place(fell.ink_ratio(ad, var=0.03, blur=0.95, seed=6), d_org - OX, DY)

# ---- write ----


def photo_layer(mask, name):
    al = ndi.binary_dilation(m > 0.001, iterations=2) & ndi.binary_dilation(mask, iterations=4)
    rgb = (np.clip(c, 0, 1) * 255).round().astype(np.uint8)
    rgb[~al] = 0
    Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), 'RGBA').save(f'{OUT}/heading-{name}.png', optimize=True)
    return al


Image.fromarray((np.clip(base, 0, 1) * 255).round().astype(np.uint8)).save(f'{OUT}/heading-base.jpg', quality=90)
covered = photo_layer(mg, 'g') | photo_layer(md, 'dot-photo')
for name, L in (('dot', Ldot), ('y', Ly), ('d', Ld)):
    Image.fromarray((np.clip(L, 0, 1) * 255).round().astype(np.uint8), 'L').save(f'{OUT}/heading-{name}.png', optimize=True)

start = np.where(covered[..., None], c, base)
print(f'{W} x {H} px; start state off the photograph by >1% at {(np.abs(start - c).max(2) > 0.01).sum()} px')
print(f'period shift: {shift:.1f} px = {100 * shift / W:.4f}% of the width (CSS translateX on .vy__dot)')
