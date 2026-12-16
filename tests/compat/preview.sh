#!/bin/sh
# Gathers what tests/compat/run.sh built into a folder for an unlisted preview page:
#   sh tests/compat/preview.sh BUILDDIR DEST
# DEST gets each document's PDF (pdfLaTeX and LuaLaTeX), the beamer deck of the same
# figures (PDF, handout, animated HTML), and an index.html with the results table. The page
# asks search engines not to index it. Made-up test documents only.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
src=$1; dest=$2; mkdir -p "$dest"
esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
for d in "$src"/*-pdflatex "$src"/*-lualatex; do
  [ -d "$d" ] || continue
  n=$(basename "$d"); base=${n%-*}; eng=${n##*-}
  case $base in deck|control-*) continue;; esac
  [ -f "$d/$base.pdf" ] || continue
  mkdir -p "$dest/$base"; cp "$d/$base.pdf" "$dest/$base/$base-$eng.pdf"
done
for d in "$src"/deck-lualatex "$src"/deck-pdflatex; do
  [ -f "$d/figures-deck.html" ] || continue
  eng=${d##*-}; mkdir -p "$dest/deck-$eng"
  cp "$d"/figures-deck.html "$d"/figures-deck.pdf "$d"/figures-deck-handout.pdf "$dest/deck-$eng/"
done
for d in "$src"/figdeck-*; do
  [ -d "$d" ] || continue; b=${d#"$src"/figdeck-}
  [ -f "$d/$b-figures.html" ] || continue
  mkdir -p "$dest/figure-decks"; cp "$d/$b-figures.html" "$d/$b-figures.pdf" "$dest/figure-decks/"
done
{
cat <<'H'
<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>TeXCast compatibility preview</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#222}
table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #ccc;padding:3px 6px;text-align:left}
th{background:#f3f3f3}.bad{color:#b00}code{font-size:13px}</style></head><body>
<h1>TeXCast compatibility preview</h1>
<p>Test builds from a development branch: TeXCast figures inside journal and thesis classes.
Made-up content. Not a release.</p>
<h2>Animated figures</h2>
<p>Papers and theses print each figure in its final state. The same figure files in a beamer
deck animate:</p><ul>
H
for d in "$dest"/deck-*; do [ -d "$d" ] || continue; e=${d##*-}
  echo "<li>Deck ($e): <a href=\"$(basename "$d")/figures-deck.html\">HTML</a>, <a href=\"$(basename "$d")/figures-deck.pdf\">slides PDF</a>, <a href=\"$(basename "$d")/figures-deck-handout.pdf\">handout PDF</a></li>"; done
for h in "$dest"/figure-decks/*-figures.html; do [ -f "$h" ] || continue; b=$(basename "$h" .html)
  echo "<li>Figure deck made from <code>${b%-figures}</code> (figures loop by themselves): <a href=\"figure-decks/$b.html\">HTML</a>, <a href=\"figure-decks/$b.pdf\">PDF</a></li>"; done
echo '</ul><h2>Papers and theses (PDF)</h2><ul>'
for d in "$dest"/*/; do b=$(basename "$d"); case $b in deck-*) continue;; esac
  l=; for p in "$d"*.pdf; do [ -f "$p" ] || continue; f=$(basename "$p" .pdf); l="$l <a href=\"$b/$f.pdf\">${f##*-}</a>"; done
  echo "<li><code>$b</code>:$l</li>"; done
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
