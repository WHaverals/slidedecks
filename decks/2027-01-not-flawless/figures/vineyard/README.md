# Vinegar to vineyard, in the photograph

Layers for the animation on the request slide (`#request-slide`): on the click, the printed heading of the 1717 Baskett Bible changes from "The parable of the vinegar." to "The parable of the vineyard.", the reading gpt-5.5 returned.

Source photograph: `not_flawless/img/fig1_vinegar.jpg`, the heading over Luke 20 in the Scheide Library copy (72.1), photographed by the authors.

| File | What it is | Blend |
|---|---|---|
| `heading-base.jpg` | the heading with the g and the period lifted off, filled with paper texture from the blank margin of the same leaf | normal |
| `heading-g.png` | the g, an exact copy of the photograph | normal |
| `heading-dot-photo.png` | the period, an exact copy of the photograph | normal |
| `heading-dot.png` | the period as ink on white, moved one letter to the right on the click | multiply |
| `heading-y.png`, `heading-d.png` | y and d in IM Fell DW Pica Italic, fitted to the page | multiply |

Before the click the stack reproduces the photograph exactly. The page itself has no italic y or d (the heading is its only italic line), so the two new letters come from IM Fell DW Pica Italic, Igino Marini's revival of the Fell types (SIL Open Font License). They are set at the page's x-height and set width, thinned to the page's stroke weight, inked with the page's ink-to-paper ratio, and placed by the font's advance widths. The slide says so in a line under the image, and the speaker notes repeat it.

Rebuild:

```bash
python3 source/make_vineyard.py ~/gitrepos/not_flawless/img/fig1_vinegar.jpg
```

Needs numpy, scipy, opencv-python, scikit-image and Pillow, and the font file (`FELL_FONT`, default `~/Library/Fonts/IMFellDWPica-Italic.ttf`). The script prints the period shift as a percentage; it must match `translateX` on `.vy__dot` in `not-flawless.css` (4.1613%).
