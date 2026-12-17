"""The homepage card: a second impression in red.

The 1717 heading as photographed, with gpt-5.5's reading of it ("The parable of the
vineyard.") printed over the page once more in the deck's crimson, one line lower, as
if the sheet had gone through the press twice and missed its register. The red line is
the slide-3 composite (the page's own letters, with y and d in IM Fell DW Pica), so the
card discloses nothing the deck does not.

Run after make_vineyard.py: python3 make_cover.py [path/to/fig1_vinegar.jpg] [x y width]
Writes ../../cover-second-impression.jpg (960 x 720), used by scripts/homepage.json.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
LAYERS = os.path.dirname(HERE)                      # figures/vineyard
OUT = os.path.join(os.path.dirname(LAYERS), 'cover-second-impression.jpg')
PHOTO = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/gitrepos/not_flawless/img/fig1_vinegar.jpg')
CX, CY, CW = (int(v) for v in sys.argv[2:5]) if len(sys.argv) > 4 else (1830, 150, 700)

X0, Y0, W, H = 1010, 258, 1536, 242   # the heading strip the layers were cut from
SHIFT = 64                            # the period moves one d to the right
DX, DY = 8, 72                        # the second impression: a little right, one line lower
KERMES = np.array([168, 35, 46]) / 255


def load(name):
    return np.asarray(Image.open(os.path.join(LAYERS, name))).astype(np.float32) / 255


full = np.asarray(Image.open(PHOTO).convert('RGB')).astype(np.float32) / 255
base, Ly, Ld, Ldot = (load(f'heading-{n}') for n in ('base.jpg', 'y.png', 'd.png', 'dot.png'))
moved = np.ones_like(Ldot)
moved[:, SHIFT:] = Ldot[:, :W - SHIFT]
reading = base * (Ly * Ld * moved)[..., None]       # the photograph with gpt-5.5's word set in

# ink coverage of the reading, against the paper tone of the original strip
strip = full[Y0:Y0 + H, X0:X0 + W]
kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))
paper = cv2.GaussianBlur(cv2.morphologyEx(strip.mean(2), cv2.MORPH_CLOSE, kern), (0, 0), 8)
ink = np.clip((0.93 - np.clip(reading.mean(2) / paper, 0, 1.2)) / 0.6, 0, 1)
red = 1 - ink[..., None] * (1 - KERMES)              # crimson ink, to multiply onto the page

ch = CW * 3 // 4
page = full[CY:CY + ch, CX:CX + CW].copy()
oy, ox = Y0 - CY + DY, X0 - CX + DX
ys = slice(max(0, oy), min(ch, oy + H))
xs = slice(max(0, ox), min(CW, ox + W))
page[ys, xs] *= red[ys.start - oy:ys.stop - oy, xs.start - ox:xs.stop - ox]

card = cv2.resize(page, (960, 720), interpolation=cv2.INTER_LANCZOS4)
Image.fromarray((np.clip(card, 0, 1) * 255).round().astype(np.uint8)).save(OUT, quality=92)
print(f'{OUT}: crop x {CX}, y {CY}, width {CW}')
