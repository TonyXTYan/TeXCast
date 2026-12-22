#!/bin/sh
# Builds the gallery's documents and slide decks from their LaTeX source, for the Pages site:
#   sh tools/pages/editions.sh DEST
# For each document in examples/ (below) DEST gets its web edition (tools/texcast -W: NAME.html
# with NAME.pdf beside it), its figure deck with looping HTML (-H: NAME-figures.html and .pdf),
# their manifests, and NAME.json / NAME-figures.json, the source files that the gallery's
# source pages list. tools/pages/gallery.py runs this before it renders the print views, so
# the readers on the site always come from the source in this repository.
# Needs what tools/texcast -W needs (TeX Live, latexmk, latexml-oxide, LaTeXML, Poppler, Node.js and
# rsvg-convert for the live figures) and kaobook, which is not in Ubuntu's TeX Live: set
# TEXCAST_KAOBOOK to a kaobook folder, or this fetches it (tools/pages/kaobook.sh).
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
dest=$1; mkdir -p "$dest"; dest=$(CDPATH= cd -- "$dest" && pwd)
tmp=$(mktemp -d)
: >"$dest/.built"
if [ -z "${TEXCAST_KAOBOOK:-}" ]; then
  sh "$root/tools/pages/kaobook.sh" "$tmp/kaobook"; TEXCAST_KAOBOOK=$tmp/kaobook
fi
TEXINPUTS="$TEXCAST_KAOBOOK//:${TEXINPUTS:-}"; export TEXINPUTS
# name  source  label (what the reader's header calls it)  latexml: also as LaTeXML makes it, NAME-latexml.html
while read -r name tex label other; do
  [ -n "$name" ] || continue
  src="$root/$tex"; dir=$(dirname -- "$src"); base=$(basename -- "$src" .tex)
  echo "edition: $name from $tex"
  TEXCAST_WEB_LABEL=$label TEXCAST_CONVERTER=latexml-oxide sh "$root/tools/texcast" -W -H -S -e pdflatex -o "$tmp/$name" "$src" || {
    echo "FAILED  $name"; exit 1; }
  for f in "$base.html" "$base.pdf" "$base.texcast.jsonl" \
           "$base-figures.html" "$base-figures.pdf" "$base-figures.texcast.jsonl"; do
    [ -f "$tmp/$name/$f" ] && cp "$tmp/$name/$f" "$dest/$name${f#"$base"}"
  done
  # the same page from the other converter, for the gallery's "HTML by LaTeXML"
  if [ "$other" = latexml ]; then
    TEXCAST_WEB_LABEL=$label TEXCAST_CONVERTER=latexml sh "$root/tools/texcast" -W -S -e pdflatex -o "$tmp/$name" "$src" || {
      echo "FAILED  $name, with LaTeXML"; exit 1; }
    cp "$tmp/$name/$base.html" "$dest/$name-latexml.html"
  fi
  echo "$name" >>"$dest/.built"
  [ -f "$dest/$name-figures.html" ] && echo "$name-figures" >>"$dest/.built"
  # the source files, for the gallery's source pages: the document and every file it inputs
  # from its folder or its slides folder (figures and their scripts)
  python3 -I "$root/tools/pages/sources.py" "$src" "$tmp/$name/aux/$base/$base.fls" \
    "$dest/$name.json" "$dest/$name-figures.json"
done <<'L'
kaobook  examples/kaobook/kaobook.tex       Book     latexml
journal  examples/journal/journal.tex       Article  latexml
thesis   examples/thesis/thesis.tex         Thesis   latexml
article  examples/sample-article/article.tex Article latexml
thesis-koma  examples/thesis/thesis-koma.tex  Thesis
thesis-memoir  examples/thesis/thesis-memoir.tex  Thesis
thesis-classicthesis  examples/thesis/thesis-classicthesis.tex  Thesis
L
# the slide decks (decision 52): slides and handout PDFs and the HTML player with the presenting
# add-on and guided mode (-P -G), so the gallery's decks always show the player as it is now
while read -r name tex extra; do
  [ -n "$name" ] || continue
  src="$root/$tex"; dir=$(dirname -- "$src"); base=$(basename -- "$src" .tex)
  echo "deck: $name from $tex"
  sh "$root/tools/texcast" -m all -P -G -S -o "$tmp/$name" "$src" || { echo "FAILED  $name"; exit 1; }
  for f in "$base.html" "$base.pdf" "$base-handout.pdf" "$base.texcast.jsonl"; do
    cp "$tmp/$name/$f" "$dest/$name${f#"$base"}"
  done
  # files the deck's HTML opens beside it (a live embed)
  for f in $extra; do cp "$dir/$f" "$dest/$f"; done
  echo "$name" >>"$dest/.built"
  python3 -I "$root/tools/pages/sources.py" "$src" "$tmp/$name/aux/$base/$base.fls" \
    "$dest/$name.json" "$tmp/$name/unused.json"
done <<'L'
deck      examples/sample-deck/deck.tex
tween     examples/tween/tween.tex
morph     examples/morph/morph.tex
animations  examples/animations/animations.tex
media     examples/media/media.tex  live.html
backdrop  examples/backdrop/backdrop.tex
demo      examples/demo/demo.tex
guided    examples/guided/guided.tex
plugins   examples/plugins/plugins.tex
L
rm -rf "$tmp"
