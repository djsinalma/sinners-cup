# Turns the logo words into SVG paths (no font needed at runtime). Output: JSON for scripts/logo.mjs.
#   python3 scripts/logo/text-paths.py > scripts/logo/text-paths.json
import json, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
HERE = os.path.dirname(__file__)

def text_path(fontfile, text, size, spacing=0):
    f = TTFont(os.path.join(HERE, fontfile)); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    s = size / upm; x = 0; d = []
    bp = BoundsPen(gs)
    for ch in text:
        g = cmap.get(ord(ch))
        if g is None: continue
        pen = SVGPathPen(gs); tp = TransformPen(pen, (s, 0, 0, -s, x, 0)); gs[g].draw(tp)
        gs[g].draw(TransformPen(bp, (s, 0, 0, -s, x, 0)))
        d.append(pen.getCommands()); x += gs[g].width * s + spacing
    return {"d": " ".join(d), "bounds": bp.bounds}

print(json.dumps({
    "script": text_path("MrDafoe-Regular.ttf", "Sinner's", 100),
    "cup": text_path("Michroma-Regular.ttf", "CUP", 100, 14),
}))
