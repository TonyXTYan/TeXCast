#!/bin/sh
# Options that have to do what their names say (tests/options/): numbers such as .5 build, mode=handout makes the same handout as Beamer's
# own option, \tcUseScript puts the files that script= needs in the page, and a \tcEmbed ends with until=. What the HTML then does is looked at in
# browsers (tests/browsers/options.mjs).
#   sh tests/options.sh [DIR]     builds into DIR (default: a temporary folder)
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
out=${1:-$tmp/out}; mkdir -p "$out"; out=$(CDPATH= cd -- "$out" && pwd)
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
build() { # name, then the arguments of tools/texcast
  _n=$1; shift; sh "$root/tools/texcast" "$@" >"$tmp/$_n.log" 2>&1
}
pages() { pdfinfo "$1" | awk '/^Pages:/{print $2}'; }

# numbers: before, node and python stopped at the manifest ("Unexpected token .")
if build options -m all -H -G -S -o "$out" "$root/tests/options/options.tex"; then ok "a deck with numbers such as .5 builds"
else bad "a deck with numbers such as .5 builds"; tail -20 "$tmp/options.log"; exit 1; fi
if python3 -I - "$out/options.texcast.jsonl" <<'P'
import json, sys
R = [json.loads(line) for line in open(sys.argv[1], encoding='utf-8')]
one = lambda key, value: next(r for r in R if r.get(key) == value)
keys = lambda t: {n: [(k['step'], k['value'], k['duration']) for k in v['keys']] for n, v in t['tracks'].items()}
assert keys(one('tween', 'box')) == {'x': [(2, 5, .5)], 'y': [(2, 5, .5)], 'opacity': [(2, .5, .5)], 'scale': [(3, 1, 1)], 'rotate': [(3, -.5, 1)]}, keys(one('tween', 'box'))
dot = one('tween', 'dot')
assert keys(dot) == {'r': [(2, .75, .25)]} and dot['tracks']['r']['initial'] == .5, dot
label, slider, caption, morph = one('kind', 'label'), one('kind', 'slider'), one('caption', 1), one('morph', 'm')
assert (label['dx'], label['dy']) == (.5, -.5), label
assert (slider['min'], slider['max'], slider['by']) == (.1, .9, .1), slider
assert caption['wait'] == .5 and (morph['duration'], morph['arc']) == (.4, .5), (caption, morph)
P
then ok "each number is the one the deck gives"; else bad "each number is the one the deck gives"; fi

# mode=handout: the pages of Beamer's handout option, picture for picture
sed 's/\[aspectratio=169\]/[aspectratio=169,handout]/; s/,mode=handout//' "$root/tests/options/handout.tex" >"$tmp/class.tex"
sed 's/,mode=handout//' "$root/tests/options/handout.tex" >"$tmp/pre.tex"
build mode -o "$tmp/h" "$root/tests/options/handout.tex" & a=$!
build class -o "$tmp/h" "$tmp/class.tex" & b=$!
(cd "$tmp" && TEXINPUTS="$root/tex:${TEXINPUTS:-}:" latexmk -lualatex -interaction=nonstopmode -usepretex='\def\TeXCastMode{handout}' pre.tex) >"$tmp/pre.log" 2>&1 & c=$!
wait $a && wait $b && wait $c || { tail -5 "$tmp/mode.log" "$tmp/class.log" "$tmp/pre.log"; exit 1; }
mv "$tmp/pre.pdf" "$tmp/h/pre.pdf"
for n in handout class pre; do pdftoppm -r 50 "$tmp/h/$n.pdf" "$tmp/h/$n-page"; done
for n in handout pre; do
  case $n in handout) what="mode=handout";; pre) what="TeXCastMode{handout}";; esac
  if [ "$(pages "$tmp/h/$n.pdf")" = 2 ] && [ "$(pages "$tmp/h/class.pdf")" = 2 ] && cmp -s "$tmp/h/$n-page-1.ppm" "$tmp/h/class-page-1.ppm" \
    && cmp -s "$tmp/h/$n-page-2.ppm" "$tmp/h/class-page-2.ppm"; then ok "$what makes the handout that Beamer's own option makes"
  else bad "$what makes the handout that Beamer's own option makes"; echo "      pages: $(pages "$tmp/h/$n.pdf"), with the class option $(pages "$tmp/h/class.pdf")"; fi
done
if pdftotext "$tmp/h/handout.pdf" - | tr '\n' ' ' | grep -q 'second.*caption two.*later on paper' && ! pdftotext "$tmp/h/handout.pdf" - | grep -q 'gone\|on screen'; then
  ok "it shows each slide as it ends"; else bad "it shows each slide as it ends"; fi

# scripts: each file once, before the player, and with a paper's figure deck too
H=$out/options.html
if python3 -I - "$H" <<'P'
import sys
h = open(sys.argv[1], encoding='utf-8').read()
at = [h.find(s) for s in ('TeXCast.scripts=TeXCast.scripts||{}', 'TeXCast.scripts.note =', 'TeXCast.scripts.shout =', "TeXCast.component('dot'", 'Keys: right, space, page down')]
assert -1 not in at and at == sorted(at), at
assert h.count('TeXCast.scripts.note =') == 1
P
then ok "the scripts are in the page, once, before the player"; else bad "the scripts are in the page, once, before the player"; fi
if grep -q 'no script is loaded' "$tmp/options.log"; then bad "nothing is said when a script is loaded"; else ok "nothing is said when a script is loaded"; fi
mkdir -p "$tmp/s/slides"; cp "$root"/tests/options/*.js "$tmp/s/"
deck() { printf '%s\n' '\documentclass[aspectratio=169]{beamer}\usepackage[short]{texcast}' "$1" '\begin{document}\begin{tcslide}{One}\Put[in=body,id=a,script=note,from=1]{a}\end{tcslide}\end{document}'; }
deck '' >"$tmp/s/none.tex"; deck '\tcUseScript{calls.js,gone.js}' >"$tmp/s/gone.tex"
cat >"$tmp/s/paper.tex" <<'TEX'
\documentclass{article}
\usepackage[short]{texcast}
\tcUseScript{calls.js}
\begin{document}
\begin{figure}\tcSlide{one}\caption{A figure.}\end{figure}
\end{document}
TEX
printf '%s\n' '\begin{tcslide}[steps=2,size={86}{54}]{One}\tcUseScript{more.js,calls.js}\Put[in=body,id=a,script=note,from=2]{a}\end{tcslide}' >"$tmp/s/slides/one.tex"
build none -H -o "$tmp/s/none" "$tmp/s/none.tex" & a=$!
build gone -H -o "$tmp/s/gone" "$tmp/s/gone.tex" & b=$!
build paper -H -o "$tmp/s/paper" "$tmp/s/paper.tex" & c=$!
if wait $a && grep -q 'no script is loaded for script=note' "$tmp/none.log"; then ok "a script= with no file is said"; else bad "a script= with no file is said"; tail -3 "$tmp/none.log"; fi
if wait $b; then bad "a script that is not there stops the build"; elif grep -q 'there is no file gone.js' "$tmp/gone.log"; then ok "a script that is not there stops the build"
else bad "a script that is not there stops the build"; tail -3 "$tmp/gone.log"; fi
if wait $c && [ "$(grep -o 'TeXCast.scripts.note =' "$tmp/s/paper/paper-figures.html" | wc -l)" -eq 1 ] && grep -q 'TeXCast.scripts.shout =' "$tmp/s/paper/paper-figures.html"; then
  ok "a paper's figure deck has its scripts, and those a slide loads"; else bad "a paper's figure deck has its scripts, and those a slide loads"; tail -3 "$tmp/paper.log"; fi

# \tcEmbed: until= is in the manifest, and the still goes with it (slide 3's pages are 6 to 9)
if grep -q '^{"embed":"some".*"from":2,"until":3,' "$out/options.texcast.jsonl" && ! grep '^{"embed":"always"' "$out/options.texcast.jsonl" | grep -q until; then
  ok "an embed's last step is in the manifest"; else bad "an embed's last step is in the manifest"; fi
seen=$(for p in 6 7 8 9; do pdftotext -f $p -l $p "$out/options.pdf" - | grep -c '^some$' || true; done | tr '\n' ' ')
if [ "$seen" = "0 1 1 0 " ]; then ok "its still shows on the same steps"; else bad "its still shows on the same steps"; echo "      $seen"; fi
[ $fail = 0 ] && echo "All option tests passed." || { echo "Option tests failed."; exit 1; }
