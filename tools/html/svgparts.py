#!/usr/bin/env python3
# svgparts.py: take a TeXCast object apart into its symbols and lines.
# Part of TeXCast. Copyright (C) 2026 TonyXTYan and the TeXCast contributors.
# Distributed under the LaTeX Project Public License 1.3c or later (see LICENSE).
"""
    python3 svgparts.py LAYERS.pdf LAYERS.texcast.jsonl OUT.parts.json

A layers build draws each played object (\\tcPlay) and each version of a symbol morph
(\\tcPut[morph=.., morph by=symbols]) alone on a page of its own. This turns each such page
into SVG with pdftocairo and lists what is drawn on it, one part per glyph or line, so
play.js can move, draw and morph every symbol by itself. OUT is
    {"layers": {"<slide>/<id>": {"w", "h", "glyphs": [path, ..], "parts": [..], "syms": {..}}}}
sizes in the page's points, y down. A part is
    g, x, y   a glyph: its number in "glyphs", placed at x, y        or
    d, m      a path and its matrix [a, b, c, d, e, f] (left out when it is the identity)
    f, fo, r  fill colour (RRGGBB), its opacity (left out when 1), 1 for the even-odd rule
    s, so, sw, cap, join, ml, dash   the same for the stroke
    n         the names (\\tcSym) it stands in, outermost first
or {"raw": "<svg markup>", "n": ..}: something that is not a plain path (a picture, a shading,
clipped or see-through groups), which moves, scales and fades as one piece.
\\tcSym marks its content with two tiny squares in reserved colours, drawn only on these pages;
they are read here and dropped. "syms" gives each name's marks: [x0, y0, x1, y1].
Needs: Python 3.8+, pdftocairo (Poppler).
"""
import json, re, subprocess, sys, tempfile, os
import xml.etree.ElementTree as ET

SVG = '{http://www.w3.org/2000/svg}'
HREF = '{http://www.w3.org/1999/xlink}href'
NUM = re.compile(r'-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')
START, END = 254, 253   # the red of a mark's square (green and blue count the name)


class Odd(Exception):
    """Something this reader does not take apart."""


def short(v, n=3):
    s = f'{v:.{n}f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def squeeze(d, n=3):
    """A path with only M, L, C and Z, its numbers rounded."""
    if re.search(r'[^MLCZ0-9eE.+\-\s,]', d):
        raise Odd('path')
    out = []
    for cmd, args in re.findall(r'([MLCZ])([^MLCZ]*)', d):
        out.append(cmd + ' '.join(short(float(v), n) for v in NUM.findall(args)))
    # a path ends with an empty subpath after Z ("Z M x y"), which draws nothing
    while len(out) > 1 and out[-1][0] == 'M':
        out.pop()
    return ''.join(out)


def matrix(t):
    if not t:
        return [1, 0, 0, 1, 0, 0]
    m = re.fullmatch(r'\s*matrix\(([^)]*)\)\s*', t)
    if not m:
        raise Odd('transform')
    v = [float(x) for x in NUM.findall(m.group(1))]
    if len(v) != 6:
        raise Odd('transform')
    return v


def mul(p, q):
    a, b, c, d, e, f = p
    A, B, C, D, E, F = q
    return [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f]


def colour(v):
    """'none' -> None; rgb(..%) -> (RRGGBB, [r, g, b] 0..255)."""
    if v in (None, 'none'):
        return None
    m = re.fullmatch(r'\s*rgb\(([^)]*)\)\s*', v)
    if not m:
        raise Odd('paint')
    rgb = [max(0, min(255, round(float(x) * 2.55))) for x in re.findall(r'[-\d.]+(?=%)', m.group(1))]
    if len(rgb) != 3:
        raise Odd('paint')
    return ''.join('%02X' % c for c in rgb), rgb


class Page:
    def __init__(self, text, names):
        self.root = ET.fromstring(text)
        box = [float(v) for v in self.root.get('viewBox').split()]
        self.w, self.h = box[2], box[3]
        self.ids = {e.get('id'): e for e in self.root.iter() if e.get('id')}
        self.names, self.glyphs, self.seen, self.parts, self.stack, self.syms = names, [], {}, [], [], {}
        self.open = {}
        for e in self.root:
            if e.tag != SVG + 'defs':
                self.element(e, {}, [1, 0, 0, 1, 0, 0])

    def out(self):
        return {'w': self.w, 'h': self.h, 'glyphs': self.glyphs, 'parts': self.parts, 'syms': self.syms}

    def named(self, part):
        if self.stack:
            part['n'] = list(dict.fromkeys(self.stack))
        self.parts.append(part)

    def element(self, e, inherited, m):
        n = len(self.parts), list(self.stack), dict(self.syms), dict(self.open)
        try:
            self.known(e, inherited, m)
        except Odd:
            # leave what was read of it out and keep the element as one piece
            del self.parts[n[0]:]
            self.stack, self.syms, self.open = n[1], n[2], n[3]
            self.named({'raw': self.piece(e, inherited, m)})

    def known(self, e, inherited, m):
        style = dict(inherited)
        extra = set(e.attrib) - {'id', 'd', 'x', 'y', HREF, 'transform', 'clip-path', 'clip-rule', 'fill', 'fill-opacity',
                                 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap',
                                 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset'}
        if extra:
            raise Odd('attribute')
        style.update({k: v for k, v in e.attrib.items() if k.startswith(('fill', 'stroke'))})
        if e.get('clip-path') and not self.whole(e.get('clip-path')):
            raise Odd('clip')
        m = mul(m, matrix(e.get('transform')))
        if e.tag == SVG + 'g':
            for c in e:
                self.element(c, style, m)
        elif e.tag == SVG + 'use':
            self.glyph(e, style, m)
        elif e.tag == SVG + 'path':
            self.path(e.get('d', ''), style, m)
        else:
            raise Odd(e.tag)

    def whole(self, ref):
        """Does this clip leave the whole page?"""
        c = self.ids.get(ref[5:-1]) if ref.startswith('url(#') else None
        if c is None or len(c) != 1 or c[0].tag != SVG + 'path':
            return False
        d = c[0].get('d', '')
        v = [float(x) for x in NUM.findall(d)]
        if 'C' in d or len(v) < 8:
            return False
        xs, ys = v[0::2], v[1::2]
        square = all(min(abs(x - min(xs)), abs(x - max(xs))) < .01 for x in xs) and \
            all(min(abs(y - min(ys)), abs(y - max(ys))) < .01 for y in ys)
        return square and min(xs) <= .6 and min(ys) <= .6 and max(xs) >= self.w - .6 and max(ys) >= self.h - .6

    def paint(self, style, part):
        fill = colour(style.get('fill', 'rgb(0%,0%,0%)'))
        if fill:
            part['f'] = fill[0]
            o = float(style.get('fill-opacity', 1))
            if o < .999:
                part['fo'] = round(o, 3)
            if style.get('fill-rule') == 'evenodd':
                part['r'] = 1
        stroke = colour(style.get('stroke'))
        if stroke:
            part['s'] = stroke[0]
            part['sw'] = round(float(style.get('stroke-width', 1)), 4)
            o = float(style.get('stroke-opacity', 1))
            if o < .999:
                part['so'] = round(o, 3)
            for k, a, d in (('cap', 'stroke-linecap', 'butt'), ('join', 'stroke-linejoin', 'miter')):
                if style.get(a, d) != d:
                    part[k] = style[a]
            if float(style.get('stroke-miterlimit', 4)) != 4:
                part['ml'] = float(style['stroke-miterlimit'])
            if style.get('stroke-dasharray', 'none') != 'none':
                part['dash'] = [round(float(v), 3) for v in NUM.findall(style['stroke-dasharray'])]
                if float(style.get('stroke-dashoffset', 0)):
                    part['off'] = round(float(style['stroke-dashoffset']), 3)
        return fill, stroke

    def glyph(self, e, style, m):
        g = self.ids.get((e.get(HREF) or '#')[1:])
        if g is None or g.tag == SVG + 'symbol' or any(c.tag != SVG + 'path' for c in g):
            raise Odd('glyph')
        d = squeeze(''.join(c.get('d', '') for c in g))
        if not d:
            return                      # a space
        if d not in self.seen:
            self.seen[d] = len(self.glyphs)
            self.glyphs.append(d)
        x, y = float(e.get('x', 0)), float(e.get('y', 0))
        part = {'g': self.seen[d], 'x': round(x, 3), 'y': round(y, 3)}
        if m != [1, 0, 0, 1, 0, 0]:
            part = {'d': d, 'm': [round(v, 5) for v in mul(m, [1, 0, 0, 1, x, y])]}
        if any(self.paint(style, part)):
            self.named(part)

    def path(self, d, style, m):
        fill = colour(style.get('fill', 'rgb(0%,0%,0%)'))
        if fill and fill[1][0] in (START, END) and self.mark(d, fill[1], m):
            return
        d = squeeze(d)
        if not d:
            return
        part = {'d': d}
        if m != [1, 0, 0, 1, 0, 0]:
            part['m'] = [round(v, 5) for v in m]
        if any(self.paint(style, part)):
            self.named(part)

    def mark(self, d, rgb, m):
        v = [float(x) for x in NUM.findall(d)]
        xs, ys = v[0::2], v[1::2]
        if not xs or max(xs) - min(xs) > .06 or max(ys) - min(ys) > .06:
            return False
        name = self.names.get(rgb[1] * 256 + rgb[2])
        if name is None:
            return False
        x, y = m[0] * xs[0] + m[2] * ys[0] + m[4], m[1] * xs[0] + m[3] * ys[0] + m[5]
        if rgb[0] == START:
            self.stack.append(name)
            self.open[name] = (x, y)
        elif name in self.stack:
            i = len(self.stack) - 1 - self.stack[::-1].index(name)
            del self.stack[i]
            x0, y0 = self.open.get(name, (x, y))
            self.syms.setdefault(name, [round(x0, 3), round(y0, 3), round(x, 3), round(y, 3)])
        return True

    def piece(self, e, inherited, m):
        """An element with everything it refers to, as SVG markup of its own."""
        need, todo = {}, [e]
        while todo:
            for x in todo.pop().iter():
                for v in x.attrib.values():
                    for r in re.findall(r'url\(#([^)]+)\)', v) + ([v[1:]] if v.startswith('#') else []):
                        if r in self.ids and r not in need:
                            need[r] = self.ids[r]
                            todo.append(self.ids[r])
        ET.register_namespace('', SVG[1:-1])
        ET.register_namespace('xlink', HREF[1:].split('}')[0])
        svg = ET.Element(SVG + 'svg', {'viewBox': f'0 0 {short(self.w)} {short(self.h)}'})
        if need:
            defs = ET.SubElement(svg, SVG + 'defs')
            defs.extend(need.values())
        g = ET.SubElement(svg, SVG + 'g', dict({k: v for k, v in inherited.items()},
                                              transform='matrix(' + ' '.join(short(v, 5) for v in m) + ')'))
        g.append(e)
        return ET.tostring(svg, encoding='unicode')


def main():
    pdf, manifest, out = sys.argv[1:4]
    recs = []
    with open(manifest, encoding='utf-8') as f:
        for line in f:
            if line.strip():
                recs.append(json.loads(line))
    want = {(r['slide'], r['obj']) for r in recs if 'obj' in r} | \
           {(r['slide'], r['version']) for r in recs if 'morph' in r and r.get('by') == 'symbols'}
    names = {r['sym']: r['name'] for r in recs if 'sym' in r}
    layers = {}
    with tempfile.TemporaryDirectory() as tmp:
        for r in recs:
            if 'layer' not in r or (r['slide'], r['layer']) not in want:
                continue
            p, svg = str(r['page']), os.path.join(tmp, 'p.svg')
            subprocess.run(['pdftocairo', '-svg', '-f', p, '-l', p, pdf, svg], check=True)
            with open(svg, encoding='utf-8') as f:
                layers[r['slide'] + '/' + r['layer']] = Page(f.read(), names).out()
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'layers': layers}, f, ensure_ascii=False, separators=(',', ':'))
    odd = [k for k, v in layers.items() if any('raw' in q for q in v['parts'])]
    print(f'svgparts: {len(layers)} objects, {sum(len(v["parts"]) for v in layers.values())} parts'
          + (f'; moved as whole pieces in: {", ".join(odd)}' if odd else ''))


if __name__ == '__main__':
    main()
