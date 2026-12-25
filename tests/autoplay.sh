#!/bin/sh
# Decks that play by themselves (tests/autoplay/autoplay.tex): what \tcSetGuided, wait= on a slide and tools/texcast -K put in the page. What the
# page then does is looked at in browsers (tests/browsers/autoplay.mjs), and the timing in tests/player.test.js.
#   sh tests/autoplay.sh [DIR]     builds into DIR (default: a temporary folder)
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
out=${1:-$tmp/out}; mkdir -p "$out"; out=$(CDPATH= cd -- "$out" && pwd)
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
src=$root/tests/autoplay/autoplay.tex
build() { _n=$1; shift; sh "$root/tools/texcast" "$@" >"$tmp/$_n.log" 2>&1; }
says() { grep -o 'guided:"[^"]*"' "$1" || true; }
html() { # the page and options of steps2html: the same deck with others, without building the deck again
  python3 -I "$root/tools/html/steps2html.py" "$out/aux/autoplay-layers/autoplay-layers.pdf" "$1" --manifest "$out/aux/autoplay-layers/autoplay-layers.texcast.jsonl" \
    --srcdir "$root/tests/autoplay" --text "$out/aux/autoplay/autoplay.pdf" --parts "$out/aux/autoplay-layers/autoplay-layers.parts.json" $2 >"$tmp/html.log" 2>&1
}
build deck -H -S -o "$out" "$src" || { cat "$tmp/deck.log"; exit 1; }
H=$out/autoplay.html
if grep -q '^{"guided":"autoplay, repeat, wait=.8"}' "$out/autoplay.texcast.jsonl" && grep -q '"slide":"times".*"wait":"1,,.5"' "$out/autoplay.texcast.jsonl"; then
  ok "the manifest has what the deck asks for"; else bad "the manifest has what the deck asks for"; fi
if [ "$(says "$H")" = 'guided:"autoplay,repeat,wait=.8"' ] && grep -q 'addons:\["guide"\]' "$H"; then ok "a deck that asks for it has guided mode without -G"; else bad "a deck that asks for it has guided mode without -G"; fi
if grep -q 'data-waits="\[1.0, null, 0.5\]"' "$H" && grep -q 'data-waits="\[0.6\]"' "$H" && [ "$(grep -o 'data-waits=' "$H" | wc -l)" = 2 ]; then ok "a slide's times are in the page"; else bad "a slide's times are in the page"; fi
if grep -q 'barDefault:"' "$H"; then bad "it shows no buttons that were not asked for"; else ok "it shows no buttons that were not asked for"; fi
html "$tmp/none.html" '--guided none' && if [ "$(says "$tmp/none.html")" = 'guided:"wait=.8"' ] && grep -q 'addons:\["guide"\]' "$tmp/none.html"; then ok "-K none: guided mode that waits for K"; else bad "-K none: guided mode that waits for K"; fi
html "$tmp/own.html" '--guided autoplay,wait=2' && if [ "$(says "$tmp/own.html")" = 'guided:"autoplay,wait=2"' ]; then ok "-K goes before the deck"; else bad "-K goes before the deck"; fi
html "$tmp/loop.html" --loop && if [ -z "$(says "$tmp/loop.html" | grep autoplay)" ] && grep -q 'does not play on by itself' "$tmp/html.log"; then ok "a looping build loops each slide, and says so"; else bad "a looping build loops each slide, and says so"; fi
if html "$tmp/wrong.html" '--guided autoplay,again'; then bad "a word that means nothing stops the build"; elif grep -q 'takes autoplay, repeat and wait=' "$tmp/html.log"; then ok "a word that means nothing stops the build"; else bad "a word that means nothing stops the build"; cat "$tmp/html.log"; fi
# the option of the build script, on a deck that asks for nothing, and what such a deck gets without it
printf '%s\n' '\documentclass[aspectratio=169]{beamer}\usepackage{texcast}\begin{document}\begin{tcslide}[wait=2]{One}\tcPut[in=body]{a}\end{tcslide}\end{document}' >"$tmp/plain.tex"
build k -K autoplay,repeat -o "$tmp/k" "$tmp/plain.tex" & a=$!
build h -H -o "$tmp/h" "$tmp/plain.tex" & b=$!
build p -P -G -o "$tmp/p" "$tmp/plain.tex" & c=$!
if wait $a && [ "$(says "$tmp/k/plain.html")" = 'guided:"autoplay,repeat"' ]; then ok "tools/texcast -K"; else bad "tools/texcast -K"; cat "$tmp/k.log"; fi
if wait $b && ! grep -q 'data-waits\|guided:"\|function plan' "$tmp/h/plain.html"; then ok "a deck that asks for nothing has none of this"; else bad "a deck that asks for nothing has none of this"; fi
if wait $c && [ -z "$(says "$tmp/p/plain.html")" ] && grep -q 'data-waits="\[2.0\]"' "$tmp/p/plain.html"; then ok "-G alone does not start by itself, and keeps a slide's times"; else bad "-G alone does not start by itself, and keeps a slide's times"; fi
sed 's/wait=2/wait=soon/' "$tmp/plain.tex" >"$tmp/soon.tex"
if build soon -G -o "$tmp/soon" "$tmp/soon.tex"; then bad "a time that is no number stops the build"; elif grep -q 'wait= on slide slide-1 takes seconds' "$tmp/soon.log"; then ok "a time that is no number stops the build"; else bad "a time that is no number stops the build"; cat "$tmp/soon.log"; fi
[ $fail = 0 ] && echo "All autoplay tests passed." || { echo "Autoplay tests failed."; exit 1; }
