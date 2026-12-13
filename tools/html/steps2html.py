#!/usr/bin/env python3
# steps2html.py: turn a TeXCast slides PDF into one animated HTML file.
# Part of TeXCast. Copyright (C) 2026 TonyXTYan and the TeXCast contributors.
# Distributed under the LaTeX Project Public License 1.3c or later (see LICENSE).
"""
    python3 steps2html.py deck.pdf deck.html [--manifest deck.texcast.jsonl]

Every PDF page is one build step. The manifest that texcast.sty writes beside the PDF
says which slide and step each page shows. Each page becomes an SVG (pdftocairo, from
Poppler, run as an external program); the steps of a slide are stacked, and the player
cross-fades from one step to the next. Version 0.1 animates whole steps: per-object
motion is on the roadmap. Objects with an id are listed on their slide (data-anims), and
an object with script=<name> calls window.TeXCast.scripts[name](slideElement, step).
Live embeds (\tcEmbed) are listed on their slide (data-embeds); the player puts each page
in a frame over its still while the slide is on screen.
Needs: Python 3.8+, pdftocairo.
"""
import argparse, base64, html, json, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def read_manifest(path):
    pages, slides, anims, embeds = {}, [], {}, {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            rec = json.loads(line)
            if 'page' in rec:
                pages[int(rec['page'])] = rec
            elif 'anim' in rec:
                anims.setdefault(rec['slide'], []).append(rec)
            elif 'embed' in rec:
                embeds.setdefault(rec['slide'], []).append(rec)
            elif 'slide' in rec:
                slides.append(rec)
    return pages, slides, anims, embeds


def page_svgs(pdf, n, tmp):
    out = []
    for p in range(1, n + 1):
        svg = os.path.join(tmp, f'p{p}.svg')
        subprocess.run(['pdftocairo', '-svg', '-f', str(p), '-l', str(p), pdf, svg], check=True)
        with open(svg, 'rb') as f:
            out.append(base64.b64encode(f.read()).decode('ascii'))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pdf')
    ap.add_argument('out')
    ap.add_argument('--manifest')
    ap.add_argument('--title', default='TeXCast deck')
    a = ap.parse_args()
    if not shutil.which('pdftocairo'):
        sys.exit('steps2html: pdftocairo (Poppler) is needed')
    manifest = a.manifest or os.path.splitext(a.pdf)[0] + '.texcast.jsonl'
    pages, slides, anims, embeds = read_manifest(manifest)
    if not pages:
        sys.exit('steps2html: the manifest lists no pages; build in slides mode first')
    n = max(pages)
    with tempfile.TemporaryDirectory() as tmp:
        svgs = page_svgs(a.pdf, n, tmp)
    order, steps = [], {}
    for p in sorted(pages):
        name = pages[p]['slide']
        if name not in steps:
            order.append(name)
            steps[name] = []
        steps[name].append(svgs[p - 1])
    info = {s['slide']: s for s in slides}
    parts = []
    for name in order:
        meta = info.get(name, {})
        imgs = ''.join(f'<img class="step" alt="" src="data:image/svg+xml;base64,{b}">' for b in steps[name])
        parts.append(f'<section class="slide" id="{html.escape(name)}" data-number="{html.escape(str(meta.get("number", "")))}" '
                     f'data-anims="{html.escape(json.dumps(anims.get(name, [])))}"'
                     + (f' data-embeds="{html.escape(json.dumps(embeds[name]))}"' if name in embeds else '')
                     + f'>{imgs}</section>')
    with open(os.path.join(HERE, 'player.css'), encoding='utf-8') as f:
        css = f.read()
    with open(os.path.join(HERE, 'player.js'), encoding='utf-8') as f:
        js = f.read()
    doc = (f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
           f'<meta name="viewport" content="width=device-width,initial-scale=1">'
           f'<title>{html.escape(a.title)}</title><style>{css}</style></head>'
           f'<body><main id="deck">{"".join(parts)}</main><script>{js}</script></body></html>')
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write(doc)
    print(f'steps2html: {len(order)} slides, {n} steps -> {a.out}')


if __name__ == '__main__':
    main()
