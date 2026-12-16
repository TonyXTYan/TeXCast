#!/bin/sh
# Gathers what tests/compat/run.sh built into a folder for a preview page (published by pages.yml):
#   sh tests/compat/preview.sh BUILDDIR DEST
# For each test document DEST/<name>/ gets its PDF (pdfLaTeX and LuaLaTeX), its figure deck
# (looping HTML and PDF, from tools/texcast -H) and, when LaTeXML ran, the whole paper as
# HTML (experimental) with each figure shown live from the figure deck. Also the beamer deck of
# the same figures, and an index.html that lists them, one row per document, with the results
# table. The page asks search engines not to index it. Made-up test documents only.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
src=$1; dest=$2; mkdir -p "$dest"
esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
names=$(for d in "$src"/*-pdflatex "$src"/*-lualatex "$src"/*-html; do [ -d "$d" ] && basename "$d"; done |
  sed 's/-\(pdflatex\|lualatex\|html\)$//' | grep -v '^deck$\|^control-' | sort -u)
for b in $names; do
  mkdir -p "$dest/$b"
  for e in pdflatex lualatex; do [ -f "$src/$b-$e/$b.pdf" ] && cp "$src/$b-$e/$b.pdf" "$dest/$b/$b-$e.pdf"; done
  [ -f "$src/$b-html/$b-figures.html" ] && cp "$src/$b-html/$b-figures.html" "$src/$b-html/$b-figures.pdf" "$dest/$b/"
  if [ -s "$src/$b-latexml/$b.html" ]; then
    mkdir -p "$dest/$b/latexml"
    for f in "$src/$b-latexml"/*; do case $f in *.txt) ;; *) cp -R "$f" "$dest/$b/latexml/";; esac; done
    # each figure, live: the figure deck at that figure (it loops), in place of the mark
    sed -i 's|TEXCASTFIG(\([A-Za-z0-9_.:-]*\))|<iframe class="texcast-figure" src="../'"$b"'-figures.html#\1.1" title="Animated figure \1" loading="lazy" style="display:block;width:100%;aspect-ratio:16/9;border:0"></iframe>|g' "$dest/$b/latexml/$b.html"
  fi
done
for d in "$src"/deck-lualatex "$src"/deck-pdflatex; do
  [ -f "$d/figures-deck.html" ] || continue
  eng=${d##*-}; mkdir -p "$dest/deck-$eng"
  cp "$d"/figures-deck.html "$d"/figures-deck.pdf "$d"/figures-deck-handout.pdf "$dest/deck-$eng/"
done
link() { [ -f "$dest/$1" ] && printf '<a href="%s">%s</a>' "$1" "$2" || printf '<span class="no">%s</span>' "${3:-none}"; }
{
cat <<'H'
<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>TeXCast compatibility preview</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:68rem;margin:2rem auto;padding:0 1rem;color:#222}
table{border-collapse:collapse;font-size:13px;margin:.5rem 0 1.5rem}td,th{border:1px solid #ccc;padding:4px 7px;text-align:left;vertical-align:top}
th{background:#f3f3f3}.bad{color:#b00}.no{color:#999}code{font-size:13px}</style></head><body>
<h1>TeXCast compatibility preview</h1>
<p>Test builds from a development branch: TeXCast figures inside journal and thesis classes.
Made-up content. Not a release.</p>
<h2>Each document</h2>
<p>The PDF shows each figure in its final state. Its HTML is its figure deck: the figures it
takes, where each one loops by itself (Pause, or the L key, stops it). The last column is the
whole paper as HTML through LaTeXML, with each figure live in its place: an early experiment
for roadmap v0.4.</p>
<table><tr><th>Document</th><th>PDF</th><th>HTML: figures, looping</th><th>Figures as PDF</th><th>Whole paper as HTML (experimental)</th></tr>
H
for b in $names; do
  printf '<tr><td><code>%s</code></td><td>%s %s</td><td>%s</td><td>%s</td><td>%s</td></tr>\n' "$b" \
    "$(link "$b/$b-pdflatex.pdf" pdfLaTeX)" "$(link "$b/$b-lualatex.pdf" LuaLaTeX 'LuaLaTeX: failed')" \
    "$(link "$b/$b-figures.html" 'Open')" "$(link "$b/$b-figures.pdf" 'PDF')" "$(link "$b/latexml/$b.html" 'Open' 'not built')"
done
echo '</table><h2>The figures as slides</h2><p>The same figure files in a beamer deck, as a talk would use them (steps on click):</p><ul>'
for d in "$dest"/deck-*; do [ -d "$d" ] || continue; e=${d##*-}
  echo "<li>Deck ($e): <a href=\"$(basename "$d")/figures-deck.html\">HTML</a>, <a href=\"$(basename "$d")/figures-deck.pdf\">slides PDF</a>, <a href=\"$(basename "$d")/figures-deck-handout.pdf\">handout PDF</a></li>"; done
echo '</ul><h2>Results</h2>'
if [ -f "$src/results.md" ]; then
  echo '<table>'
  sed -n '1p;3,$p' "$src/results.md" | esc | awk -v th=1 '{sub(/^\| /,"");sub(/ \|$/,"");n=split($0,c,/ \| /);
    printf "<tr>";for(i=1;i<=n;i++){t=th?"th":"td";cl=(c[i]~/FAILED/)?" class=\"bad\"":"";printf "<%s%s>%s</%s>",t,cl,c[i],t}print "</tr>";th=0}'
  echo '</table>'
fi
echo "<p>Built $(date -u '+%Y-%m-%d %H:%M UTC')${GITHUB_SHA:+ from commit <code>$(echo "$GITHUB_SHA" | cut -c1-7)</code>}${GITHUB_REF_NAME:+ on branch <code>$GITHUB_REF_NAME</code>}.</p>"
echo '</body></html>'
} >"$dest/index.html"
echo "preview: $(find "$dest" -type f | wc -l | tr -d ' ') files in $dest"
