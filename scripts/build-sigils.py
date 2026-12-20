"""Rebuild the embedded text icons with FontTools. Append paths to keep codepoints stable."""
import json
from pathlib import Path
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.pointInsidePen import PointInsidePen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.fontBuilder import FontBuilder
from fontTools.svgLib.path import parse_path
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen

root = Path(__file__).resolve().parents[1]
paths = json.loads((root / 'src/render/sigils.json').read_text())
font = FontBuilder(1000, isTTF=True)
glyphs = {'.notdef': TTGlyphPen(None).glyph()}
for name, path in paths.items():
    pen = TTGlyphPen(None)
    target = TransformPen(Cu2QuPen(pen, 1), (40, 0, 0, -40, 20, 830))
    # Match the SVG even-odd fill in TrueType, which uses nonzero winding.
    contours = []
    for part in path.split('M')[1:]:
        contour = RecordingPen()
        parse_path('M' + part, contour)
        point = contour.value[0][1][0]
        inside = PointInsidePen(None, point, evenOdd=True)
        for previous in contours:
            previous.replay(inside)
        area = AreaPen(None)
        contour.replay(area)
        reverse = (area.value > 0) == inside.getResult()
        contour.replay(ReverseContourPen(target) if reverse else target)
        contours.append(contour)
    glyphs[name] = pen.glyph()
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap({0xe100+i: name for i, name in enumerate(paths)})
font.setupGlyf(glyphs)
font.setupHorizontalMetrics({name: (1000, getattr(g, 'xMin', 0)) for name, g in glyphs.items()})
font.setupHorizontalHeader(ascent=850, descent=-150)
font.setupNameTable({'familyName': 'Atlas Sigils', 'styleName': 'Regular'})
font.setupOS2(sTypoAscender=850, sTypoDescender=-150, usWinAscent=850, usWinDescent=150)
font.setupPost()
font.save(root / 'src/styles/sigils.ttf')
