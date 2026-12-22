#!/bin/sh
# The compatibility documents as web editions (tools/texcast -W), with a page that lists them:
#   sh tests/compat/readers.sh DEST
# Each shows two or more figures, from two slides, and has at least two headings, clean in the contents; a reader
# that lacks them fails.
# Classes that are not installed are left out (kaobook: set TEXCAST_KAOBOOK, Optica: TEXCAST_OPTICA).
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
dest=$1; mkdir -p "$dest"; dest=$(CDPATH= cd -- "$dest" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
TEXINPUTS="${TEXCAST_KAOBOOK:+$TEXCAST_KAOBOOK//:}${TEXCAST_OPTICA:+$TEXCAST_OPTICA//:}${TEXINPUTS:-}"; export TEXINPUTS
cat >"$tmp/list" <<'L'
revtex4-2.cls       revtex/revtex-prl.tex
scrbook.cls         thesis/thesis-scrbook.tex
classicthesis.sty   thesis/thesis-classicthesis.tex
memoir.cls          thesis/thesis-memoir.tex
book.cls            thesis/thesis-book.tex
kaobook.cls         thesis/thesis-kaobook.tex
optica-article.cls  optica/optica-opex.tex
L
# build them side by side, then look at each
while read -r class src; do
  base=$(basename "$src" .tex)
  kpsewhich "$class" >/dev/null || continue
  sh "$root/tools/texcast" -W -e pdflatex -o "$tmp/$base" "$root/tests/compat/$src" >"$tmp/$base.txt" 2>&1 </dev/null &
done <"$tmp/list"
wait
rows= fail=0
while read -r class src; do
  base=$(basename "$src" .tex)
  [ -f "$tmp/$base.txt" ] || { echo "skip  $base: no $class"; continue; }
  n=$(sed -n 's/^edition: .*, \([0-9]*\) headings, \([0-9]*\) figures.*/\1 \2/p' "$tmp/$base.txt")
  if [ -n "$n" ] && [ "${n% *}" -ge 2 ] && [ "${n#* }" = 2 ] &&
     ! grep -q '<a class="h[23]"[^>]*>[^0-9A-Za-z]' "$tmp/$base/$base.html"; then
    cp "$tmp/$base/$base.html" "$tmp/$base/$base.pdf" "$dest/"
    echo "ok    $base: ${n% *} headings, 2 figures"
    rows="$rows<li><a href=\"$base.html\">$class</a> (<a href=\"$base.pdf\">PDF</a>)</li>"
  else echo "FAIL  $base"; tail -5 "$tmp/$base.txt"; fail=1; fi
done <"$tmp/list"
cat >"$dest/index.html" <<H
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Web editions by class</title><style>:root{color-scheme:light dark}body{font:1rem/1.6 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem}</style></head>
<body><h1>Web editions by class</h1><p>The same made-up test paper or thesis in each class, turned into a page to read by <code>tools/texcast -W</code>.</p><ul>$rows</ul></body></html>
H
exit $fail
