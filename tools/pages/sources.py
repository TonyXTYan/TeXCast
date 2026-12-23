#!/usr/bin/env python3
"""Write the source files of a gallery document as JSON, for its source page (gallery.py).

    python3 sources.py FILE.tex FILE.fls DOC.json FIGURES.json

DOC.json maps each file the document is made of (the .tex itself, then the files it inputs
from its own folder or beside it, as LaTeX's recorder file .fls lists them, then the scripts
of its live figures, from the manifest) to its text. FIGURES.json does the same for the
figure deck: the figure files and their scripts, named from the figures' folder.
Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import json
import sys
from pathlib import Path

tex, fls, doc_json, fig_json = (Path(a) for a in sys.argv[1:5])
tex = tex.resolve()
home = tex.parent
top = home.parent          # a figure may come from a folder beside the document's
manifest = fls.with_name(fls.stem + '.texcast.jsonl')


def name(p):
    try:
        return str(p.relative_to(home))
    except ValueError:
        return str(p.relative_to(top))


files = [tex]
pwd = home
for line in fls.read_text(encoding='utf-8', errors='replace').splitlines():
    if line.startswith('PWD '):
        pwd = Path(line[4:])
    elif line.startswith('INPUT '):
        p = (pwd / line[6:]).resolve()
        if p.suffix in {'.tex', '.bib', '.sty', '.cls'} and p.is_file() and top in p.parents \
                and 'aux' not in p.parts and p not in files:
            files.append(p)
figures = [p for p in files[1:] if p.suffix == '.tex']
scripts = []
if manifest.exists():
    for line in manifest.read_text(encoding='utf-8').splitlines():
        rec = json.loads(line) if line.strip() else {}
        # a live embed's page beside the deck (media's live.html)
        u = rec.get('url') if rec.get('embed') else None
        if u and '://' not in u and not u.startswith('/'):
            p = (home / u.split('#')[0].split('?')[0]).resolve()
            if p.is_file() and home in p.parents and p not in scripts:
                scripts.append(p)
        # the files of a plugin that comes with the deck, in the plugins folder beside it
        if 'plugin' in rec and 'colors' in rec:
            for p in sorted((home / 'plugins' / rec['plugin']).glob('*')):
                if p.is_file() and p not in files and p not in scripts:
                    scripts.append(p.resolve())
        # the scripts of components, and those that \tcUseScript loads (a comma list)
        for s in filter(None, map(str.strip, rec.get('script', '').split(','))):
            p = (home / s).resolve()
            if p.is_file() and p not in scripts:
                scripts.append(p)
# each figure's script right after its file, as the gallery lists them
order = [tex]
for f in figures:
    order.append(f)
    order += [s for s in scripts if s.stem == f.stem and s not in order]
order += [p for p in files + scripts if p not in order]
doc_json.write_text(json.dumps({name(p): p.read_text(encoding='utf-8') for p in order}, ensure_ascii=False))
figs = [p for p in order[1:] if p in figures or p in scripts]
if figs:
    fig_json.write_text(json.dumps({p.name: p.read_text(encoding='utf-8') for p in figs}, ensure_ascii=False))
