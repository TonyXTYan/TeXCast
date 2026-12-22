#!/bin/sh
# Builds the browser check, a page that tries everything the HTML player does in the browser it is opened in:
#   sh tools/check/build.sh DEST
# DEST/index.html is the page. DEST/deck.html, page.html and page-figures.html are what it tries: a deck (-N -G), a web
# edition (-W) and a figure deck that plays by itself, built here from deck/ and page/ by tools/texcast like anyone's own.
# Serve DEST over http to use it (a page opened from a file may not look into another).
# Needs what tools/texcast -W needs. Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
dest=$1; mkdir -p "$dest"; dest=$(CDPATH= cd -- "$dest" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
build() { log=$tmp/$1.txt; shift; sh "$here/../texcast" "$@" >"$log" 2>&1 || { cat "$log"; return 1; }; tail -n 1 "$log"; }
build deck -N -G -S -o "$tmp/deck" "$here/deck/check.tex" & deck=$!     # side by side: neither needs the other
build page -W -H -S -e pdflatex -o "$tmp/page" "$here/page/page.tex" & page=$!
bad=0; wait $deck || bad=1; wait $page || bad=1; [ $bad = 0 ] || exit 1
cp "$tmp/deck/check.html" "$dest/deck.html"
cp "$here/deck/live.html" "$dest/live.html"
cp "$tmp/page/page.html" "$tmp/page/page.pdf" "$tmp/page/page-figures.html" "$dest/"
cp "$here/index.html" "$here/check.css" "$here/check.js" "$dest/"
