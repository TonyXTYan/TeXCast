#!/bin/sh
# Compatibility tests: build TeXCast figures inside common journal and thesis classes, with
# pdfLaTeX and LuaLaTeX, and record what works. Run from the repository root:
#   sh tests/compat/run.sh [OUTDIR]
# Classes that are not installed are reported as missing, not failed. Optica's template is
# not in TeX Live; CI fetches it into $TEXCAST_OPTICA (see .github/workflows/compat.yml).
# Set TEXCAST_COMPAT_PNG=1 to print small page images (base64) into the log.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -u
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
out=${1:-$root/build/compat}; mkdir -p "$out"; out=$(CDPATH= cd -- "$out" && pwd)
res="$out/results.md"
printf '| Document | Class | Engine | Mode | Result | Pages | Notes |\n|---|---|---|---|---|---|---|\n' >"$res"
row() { printf '| %s | %s | %s | %s | %s | %s | %s |\n' "$@" >>"$res"; }
classof() { sed -n 's/^\\documentclass\(\[[^]]*\]\)\{0,1\}{\([^}]*\)}.*/\2/p;/^\\documentclass\[/,/]{/s/.*]{\([^}]*\)}.*/\1/p' "$1" | head -1; }
png() { # pdf label
  [ "${TEXCAST_COMPAT_PNG:-}" = 1 ] || return 0
  _t=$(mktemp -d); pdftoppm -r "${3:-45}" -png "$1" "$_t/p" 2>/dev/null
  for _f in "$_t"/p*.png; do [ -f "$_f" ] || continue
    echo "=====PNG $2 $(basename "$_f")"; base64 -w0 "$_f"; echo; echo "=====END"; done; rm -rf "$_t"; }
notes() { # log -> short notes
  l=$1; n=""
  c=$(grep -c '^TeXCast fit:' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n fit=$c"
  c=$(grep -c '^TeXCast component:' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n no-still=$c"
  c=$(grep -c '^Overfull' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n overfull=$c"
  c=$(grep -c 'Font shape .* undefined\|Font shape .* not available' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n font-subst=$c"
  c=$(grep -c 'Option clash' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n option-clash=$c"
  c=$(grep -c 'There were undefined references' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n undef-refs"
  c=$(grep -c 'Package texcast Warning\|Package texcast Info' "$l" 2>/dev/null); [ "${c:-0}" -gt 0 ] && n="$n texcast-msgs=$c"
  echo "${n# }"; }
doc() { # file
  f=$1; base=$(basename "$f" .tex); cls=$(classof "$f")
  if ! kpsewhich "$cls.cls" >/dev/null 2>&1; then row "$base" "$cls" - - "missing class" - ""; return; fi
  for eng in pdflatex lualatex; do
    o="$out/$base-$eng"; rm -rf "$o"
    if sh "$root/tools/texcast" -m print -e "$eng" -o "$o" "$f" >"$o.txt" 2>&1; then
      p=$(pdfinfo "$o/$base.pdf" | awk '/^Pages:/{print $2}')
      row "$base" "$cls" "$eng" print ok "$p" "$(notes "$o/aux/$base/$base.log")"
      [ "$eng" = pdflatex ] && png "$o/$base.pdf" "$base-$eng"
    else
      err=$(grep -m1 -A2 '^!' "$o/aux/$base/out.txt" 2>/dev/null | tr '\n|' '  ' | cut -c1-160)
      row "$base" "$cls" "$eng" print FAILED - "$err"
      echo "----- $base $eng"; tail -15 "$o.txt"; sed -n '/^!/,+8p' "$o/aux/$base/out.txt" 2>/dev/null | head -30
      tail -25 "$o/aux/$base/out.txt" 2>/dev/null
    fi
  done
  # what the slides and HTML modes do with a class that is not beamer
  o="$out/$base-slides"; rm -rf "$o"
  sh "$root/tools/texcast" -m slides -H -o "$o" "$f" >"$o.txt" 2>&1; st=$?
  h=no; [ -f "$o/$base.html" ] && h=yes
  w=$(grep -h "needs the beamer class" "$o/aux/$base/$base.log" 2>/dev/null | head -1 | sed 's/.*Mode/Mode/' | cut -c1-80)
  row "$base" "$cls" lualatex "slides -H" "exit $st, html=$h" - "$w"
  [ "$st" = 0 ] || { echo "----- $base slides -H"; tail -15 "$o.txt"; }
}
for f in "$root"/tests/compat/revtex/*.tex "$root"/tests/compat/thesis/*.tex "$root"/tests/compat/optica/*.tex; do
  [ -f "$f" ] && doc "$f"
done
# the same figures in a beamer deck: every mode, HTML with the presenting add-on, in-between pages
d="$root/tests/compat/deck/figures-deck.tex"
for eng in lualatex pdflatex; do
  o="$out/deck-$eng"; rm -rf "$o"
  if sh "$root/tools/texcast" -m all -P -T 2 -e "$eng" -o "$o" "$d" >"$o.txt" 2>&1; then
    p=$(pdfinfo "$o/figures-deck.pdf" | awk '/^Pages:/{print $2}'); hp=$(pdfinfo "$o/figures-deck-handout.pdf" | awk '/^Pages:/{print $2}')
    l=$(grep -o 'class="layer"' "$o/figures-deck.html" | wc -l | tr -d ' ')
    row figures-deck beamer "$eng" "all -P -T 2" ok "$p+$hp" "html layers=$l $(notes "$o/aux/figures-deck/figures-deck.log")"
    [ "$eng" = lualatex ] && { png "$o/figures-deck.pdf" "deck-slides" 30; png "$o/figures-deck-handout.pdf" "deck-handout" 45; }
  else
    row figures-deck beamer "$eng" "all -P -T 2" FAILED - "$(tail -3 "$o.txt" | tr '\n|' '  ' | cut -c1-160)"
    cat "$o.txt"
  fi
done
cat "$res"
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$res" >>"$GITHUB_STEP_SUMMARY"
exit 0
