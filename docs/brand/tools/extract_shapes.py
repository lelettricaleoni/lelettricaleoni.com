"""
Turns the shop's vector artwork into the shapes the gift-voucher PDF draws
(components/gift-voucher/brand/shapes.generated.ts).

Run it from the repository root with PyMuPDF installed in a virtual environment outside the project:

    python -m venv <somewhere>/venv && <somewhere>/venv/Scripts/python -m pip install pymupdf
    <somewhere>/venv/Scripts/python -I docs/brand/tools/extract_shapes.py

Two sources:
- PDF elements (wrench, bolt, gear, ribbon, wedges), picked by their index in page.get_drawings() of
  docs/brand/sources/banners/ADV_LELETTRICA_ULAKE.pdf. Each becomes plain paths in its own coordinate
  system, origin at the element's top-left corner, units in PDF points.
- The logo, from docs/brand/sources/logo/LogoLelettrica-Aggiornato.svg, flattened the same way: transforms
  applied to the coordinates, and its one gradient carried onto the big "T" (see logo_shape).
"""
import json
import pathlib
import re
import xml.etree.ElementTree as ET

import pymupdf

ROOT = pathlib.Path(__file__).resolve().parents[3]
BANNER = ROOT / 'docs/brand/sources/banners/ADV_LELETTRICA_ULAKE.pdf'
LOGO = ROOT / 'docs/brand/sources/logo/LogoLelettrica-Aggiornato.svg'
OUT = ROOT / 'components/gift-voucher/brand/shapes.generated.ts'

# Index of each element in the banner's page.get_drawings(), checked by rendering them one by one.
PDF_ELEMENTS = {
    'wrench': [0],
    'bolt': [15],
    'gear': [9, 10, 11],
    'ribbon': [12, 13, 14],
    'wedges': [17, 18],
}


def hex_color(rgb):
    return None if rgb is None else '#%02x%02x%02x' % tuple(round(c * 255) for c in rgb)


def fmt(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')


def path_data(drawing, ox, oy):
    parts = []
    last = None
    for item in drawing['items']:
        kind = item[0]
        if kind == 'l':
            a, b = item[1], item[2]
            if last is None or (abs(a.x - last.x) > 1e-3 or abs(a.y - last.y) > 1e-3):
                parts.append('M%s %s' % (fmt(a.x - ox), fmt(a.y - oy)))
            parts.append('L%s %s' % (fmt(b.x - ox), fmt(b.y - oy)))
            last = b
        elif kind == 'c':
            a, c1, c2, b = item[1], item[2], item[3], item[4]
            if last is None or (abs(a.x - last.x) > 1e-3 or abs(a.y - last.y) > 1e-3):
                parts.append('M%s %s' % (fmt(a.x - ox), fmt(a.y - oy)))
            parts.append('C%s %s %s %s %s %s' % tuple(fmt(v) for v in (c1.x - ox, c1.y - oy, c2.x - ox, c2.y - oy, b.x - ox, b.y - oy)))
            last = b
        elif kind == 're':
            r = item[1]
            parts.append('M%s %s H%s V%s H%s Z' % (fmt(r.x0 - ox), fmt(r.y0 - oy), fmt(r.x1 - ox), fmt(r.y1 - oy), fmt(r.x0 - ox)))
            last = None
        elif kind == 'qu':
            q = item[1]
            pts = [q.ul, q.ur, q.lr, q.ll]
            parts.append('M%s %s ' % (fmt(pts[0].x - ox), fmt(pts[0].y - oy)) + ' '.join('L%s %s' % (fmt(p.x - ox), fmt(p.y - oy)) for p in pts[1:]) + ' Z')
            last = None
    if drawing.get('closePath'):
        parts.append('Z')
    return ' '.join(parts)


def pdf_elements():
    page = pymupdf.open(BANNER)[0]
    drawings = page.get_drawings()
    shapes = {}
    for name, indices in PDF_ELEMENTS.items():
        picked = [drawings[i] for i in indices]
        box = pymupdf.Rect(picked[0]['rect'])
        for d in picked[1:]:
            box |= d['rect']
        shapes[name] = {
            'width': round(box.width, 2),
            'height': round(box.height, 2),
            'paths': [{'d': path_data(d, box.x0, box.y0), 'fill': hex_color(d.get('fill')),
                       'evenOdd': bool(d.get('even_odd'))} for d in picked],
        }
    return shapes



def parse_matrix(value):
    """An SVG transform list (matrix/translate only, which is all the logo uses) as a 6-tuple."""
    m = (1, 0, 0, 1, 0, 0)
    for name, args in re.findall(r'(matrix|translate)\(([^)]*)\)', value or ''):
        n = [float(v) for v in re.split(r'[\s,]+', args.strip())]
        t = tuple(n) if name == 'matrix' else (1, 0, 0, 1, n[0], n[1] if len(n) > 1 else 0)
        m = multiply(m, t)
    return m


def multiply(a, b):
    """a then b, as SVG composes a parent transform with its child's."""
    return (a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
            a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
            a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5])


def apply(m, x, y):
    return m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]


def transform_path(d, m, ox, oy):
    """Rewrites an absolute M/L/C/Z path through matrix m, then moves the origin to (ox, oy)."""
    out = []
    for cmd, args in re.findall(r'([MLCZ])([^MLCZ]*)', d):
        nums = [float(v) for v in re.findall(r'-?\d*\.?\d+(?:e-?\d+)?', args)]
        pts = [apply(m, nums[i], nums[i + 1]) for i in range(0, len(nums), 2)]
        out.append(cmd + ' '.join('%s %s' % (fmt(x - ox), fmt(y - oy)) for x, y in pts))
    return ' '.join(out)


def style_of(el):
    return dict((k.strip(), v.strip()) for k, v in (d.split(':', 1) for d in el.get('style', '').split(';') if ':' in d))


def css_color(value):
    m = re.fullmatch(r'rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)', value.strip())
    return '#%02x%02x%02x' % tuple(int(g) for g in m.groups()) if m else value.strip()


def logo_shape():
    """
    Flattens the logo SVG into plain paths in its viewBox. The full-page clip paths do nothing and are dropped;
    the one real clip (the big "T") is a gradient-filled rectangle clipped to the T, so it becomes the T's
    outline filled with that gradient, whose end points are carried through the same transforms.
    """
    ns = {'s': 'http://www.w3.org/2000/svg'}
    root = ET.parse(LOGO).getroot()
    vx, vy, vw, vh = (float(v) for v in root.get('viewBox').split())
    clips = {c.get('id'): c.find('s:path', ns).get('d') for c in root.iter('{http://www.w3.org/2000/svg}clipPath')}
    full_page = {cid for cid, d in clips.items() if d.startswith('M 0 0 L 340.157 0')}
    grad = root.find('.//s:linearGradient', ns)
    stops = [{'offset': float(s.get('offset')), 'color': css_color(style_of(s)['stop-color'])} for s in grad.findall('s:stop', ns)]
    paths = []

    def walk(el, m):
        tag = el.tag.split('}')[-1]
        if tag in ('defs', 'clipPath', 'linearGradient'):
            return
        m = multiply(m, parse_matrix(el.get('transform')))
        clip = re.search(r'url\(#([^)]+)\)', style_of(el).get('clip-path', ''))
        if clip and clip.group(1) not in full_page:
            # The gradient runs from (0,0) to (1,0) in the space of the group that holds the clipped rectangle.
            inner = multiply(m, parse_matrix(el.find('s:g', ns).get('transform')))
            (gx1, gy1), (gx2, gy2) = apply(inner, 0, 0), apply(inner, 1, 0)
            d = transform_path(clips[clip.group(1)], m, vx, vy)
            xs = [float(v) for v in re.findall(r'-?\d*\.?\d+', d)][0::2]
            ys = [float(v) for v in re.findall(r'-?\d*\.?\d+', d)][1::2]
            bx, by, bw, bh = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
            paths.append({'d': d, 'fill': stops[0]['color'], 'evenOdd': False, 'gradient': {
                'x1': round((gx1 - vx - bx) / bw, 4), 'y1': round((gy1 - vy - by) / bh, 4),
                'x2': round((gx2 - vx - bx) / bw, 4), 'y2': round((gy2 - vy - by) / bh, 4), 'stops': stops}})
            return
        if tag == 'path':
            st = style_of(el)
            paths.append({'d': transform_path(el.get('d'), m, vx, vy), 'fill': css_color(st.get('fill', '#000000')),
                          'evenOdd': st.get('fill-rule') == 'evenodd'})
        for child in el:
            walk(child, m)

    for child in root:
        walk(child, (1, 0, 0, 1, 0, 0))
    return {'width': round(vw, 2), 'height': round(vh, 2), 'paths': paths}


def main():
    shapes = {**pdf_elements(), 'logo': logo_shape()}
    OUT.write_text(
        '// Generated by docs/brand/tools/extract_shapes.py from docs/brand/sources. Do not edit by hand.\n'
        'import type { PdfShape } from \'./shape\'\n\n'
        + '\n'.join('export const %s: PdfShape = %s\n' % (name, json.dumps(shape)) for name, shape in shapes.items()),
        encoding='utf-8', newline='\n',
    )
    print('wrote', OUT.relative_to(ROOT), OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
