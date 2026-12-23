#!/bin/sh
# Builds the stress test, a page that finds how much this computer's browser can draw smoothly:
#   sh tools/stress/build.sh DEST
# DEST/index.html is the page and DEST/deck.html the deck it plays (deck/, built here by tools/texcast like anyone's own).
# Serve DEST over http to use it. Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
dest=$1; mkdir -p "$dest"; dest=$(CDPATH= cd -- "$dest" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
sh "$here/../texcast" -N -S -o "$tmp" "$here/deck/stress.tex" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }
tail -n 1 "$tmp/log.txt"
cp "$tmp/stress.html" "$dest/deck.html"
cp "$here/index.html" "$here/stress.js" "$here/../check/check.css" "$dest/"
