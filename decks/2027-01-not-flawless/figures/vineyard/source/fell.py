"""Render letters in IM Fell DW Pica Italic as ink coverage, condensed and thinned to match a page."""
import numpy as np, cv2, os
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import medial_axis
from scipy import ndimage as ndi

# IM Fell DW Pica Italic, Igino Marini, SIL Open Font License (Google Fonts: "IM Fell DW Pica").
FP = os.environ.get("FELL_FONT", os.path.expanduser("~/Library/Fonts/IMFellDWPica-Italic.ttf"))
M = 4  # supersampling

def render(text, size, condense=0.87, k=0.6, rough=0.0, seed=0):
    """Coverage map (float 0..1) of text in Fell italic at final pixel size `size`,
    condensed horizontally and with every stroke thinned to fraction k of its width.
    Returns (alpha, origin_x, baseline_y) in final pixels."""
    f = ImageFont.truetype(FP, size * M)
    asc, desc = f.getmetrics()
    W = int(f.getlength(text) + size * M * 1.2)
    H = asc + desc + size * M // 2
    ox = size * M // 2
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).text((ox, size * M // 4), text, font=f, fill=255)
    a = np.asarray(im) > 127
    # proportional thinning: keep pixels within k * local half-width of the medial axis
    skel, dist = medial_axis(a, return_distance=True, rng=0)
    _, inds = ndi.distance_transform_edt(~skel, return_indices=True)
    sy, sx = inds
    hw = dist[sy, sx]
    yy, xx = np.indices(a.shape)
    dps = np.hypot(yy - sy, xx - sx)
    keep = a & (dps <= k * hw + 0.5 * M)
    if rough > 0:
        rng = np.random.default_rng(seed)
        nz = ndi.gaussian_filter(rng.standard_normal(a.shape), 1.2 * M)
        nz /= nz.std() + 1e-9
        soft = ndi.gaussian_filter(keep.astype(float), 0.8 * M)
        keep = (soft + rough * nz) > 0.5
    img = Image.fromarray((keep * 255).astype(np.uint8))
    img = img.resize((int(W * condense), H), Image.LANCZOS)
    img = img.resize((max(1, int(W * condense / M)), H // M), Image.BOX)
    alpha = np.asarray(img).astype(np.float32) / 255
    baseline = (size * M // 4 + asc) / M
    return alpha, ox * condense / M, baseline

def ink_ratio(alpha, r_ink=0.34, var=0.07, blur=0.7, seed=1):
    rng = np.random.default_rng(seed)
    nz = ndi.gaussian_filter(rng.standard_normal(alpha.shape), 1.5)
    nz /= nz.std() + 1e-9
    a = ndi.gaussian_filter(alpha, blur)
    r = np.clip(r_ink + var * nz, 0.15, 0.6)
    return 1 - a * (1 - r)
