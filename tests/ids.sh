#!/bin/sh
# Objects on different slides that share an id= (tests/ids/ids.tex): each shows its own picture on every page of the
# PDF and of the handout, and in a paper, and its label sits on its own point. The HTML of the same deck is looked at in browsers
# (tests/browsers/ids.mjs).
#   sh tests/ids.sh [DIR]     builds into DIR (default: a temporary folder)
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
out=${1:-$tmp/out}; mkdir -p "$out"; out=$(CDPATH= cd -- "$out" && pwd)
sh "$root/tools/texcast" -m all -N -S -o "$out" "$root/tests/ids/ids.tex" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }
sh "$root/tools/texcast" -S -o "$tmp/paper" "$root/tests/ids/paper.tex" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }
pdftoppm -r 40 "$tmp/paper/paper.pdf" "$tmp/paper-page"
pdftoppm -r 50.8 "$out/ids.pdf" "$tmp/slides"          # 2 pixels a mm
pdftoppm -r 50.8 "$out/ids-handout.pdf" "$tmp/handout"
for p in 1 2 3 4; do pdftotext -f $p -l $p -bbox "$out/ids.pdf" "$tmp/words-$p.html"; done
if python3 -I -c 'import re,sys
s=re.findall(r"<section class=\"slide[^>]*>",open(sys.argv[1]).read())
assert len(s)==7 and all(re.search(r" data-number=\"%d\" data-transition=\"(fade|morph)\""%(i+1),x) for i,x in enumerate(s)) and "data-transition=\"morph\"" in s[6]' "$out/ids.html"; then
  echo "ok    HTML: every slide has its number and its transition, those with a tcPlay too"
else echo "FAIL  HTML: a slide has lost its number or its transition"; echo x >"$tmp/failed"; fi
python3 -I - "$root/tests/ids/ids.json" "$tmp" <<'P'
import json, re, sys
from pathlib import Path
want, tmp, bad = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]), 0
del want['what']


def look(kind, pages):
    global bad
    files = sorted(tmp.glob(kind + '-*.ppm'))
    wrong = [] if len(files) == len(pages) else [f'{len(files)} pages, not {len(pages)}']
    for f, name in zip(files, pages):
        head = re.match(rb'P6\s+(\d+)\s+(\d+)\s+255\s', data := f.read_bytes())
        w, h, px = int(head[1]), int(head[2]), data[head.end():]
        s = w / 160   # pixels a mm; the page may be a hair larger than the slide
        for x, y, colour in want[name]:
            i = 3 * (int(h - y * s) * w + int(x * s))
            got = px[i:i + 3].hex().upper()
            if max(abs(a - b) for a, b in zip(px[i:i + 3], bytes.fromhex(colour))) > 12:
                wrong.append(f'{name} at {x},{y}: {got}, not {colour}')
    print(f'FAIL  {kind}: ' + '; '.join(wrong) if wrong else f'ok    {kind}: each figure shows its own picture')
    bad |= bool(wrong)


last = {n.split('.')[0]: n for n in want}
look('slides', list(want))
look('handout', list(last.values()))
# a label sits at the right end of its own figure's tile: 10, 30, 50 and 70 mm from the left
at = []
for p, word in zip((1, 2, 3, 4), ('red', 'red', 'blue', 'blue')):
    t = (tmp / f'words-{p}.html').read_text()
    m = re.search(r'<word xMin="([\d.]+)"[^>]*>' + word + '<', t)
    at.append(round(float(m[1]) * 25.4 / 72) if m else None)
ok = at == [10, 30, 50, 70]
print('ok    labels sit on their own figures' if ok else f'FAIL  labels are at {at} mm')
bad |= not ok
# the paper: red, blue, then red again, down its pages
seen = []
for f in sorted(tmp.glob('paper-page-*.ppm')):
    head = re.match(rb'P6\s+(\d+)\s+(\d+)\s+255\s', data := f.read_bytes())
    w, px = int(head[1]), data[head.end():]
    for i in range(0, len(px) - 3 * w + 1, 3 * w):
        line = {px[j:j + 3] for j in range(i, i + 3 * w, 3)}
        c = 'red' if b'\xcc\0\0' in line else 'blue' if b'\0\0\xcc' in line else ''
        if not seen or seen[-1] != c:
            seen.append(c)
ok = [c for c in seen if c] == ['red', 'blue', 'red']
print('ok    paper: each figure shows its own picture' if ok else f'FAIL  paper: the figures are {seen}')
sys.exit(bad or not ok)
P
[ ! -e "$tmp/failed" ]
