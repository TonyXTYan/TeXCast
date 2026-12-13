#!/bin/sh
# HTML tests: the plain player stays as it was, and the presenting add-on (-P, -N) adds
# what it should and keeps speaker notes out of the PDF, the manifest and plain builds.
# Run from anywhere:  sh tests/html.sh
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
has() { grep -q -- "$2" "$1"; }
deck=examples/sample-deck/deck.tex
for opt in H P N; do
  sh "$root/tools/texcast" -$opt -o "$tmp/$opt" "$root/$deck" >"$tmp/log-$opt.txt" 2>&1 || { cat "$tmp/log-$opt.txt"; exit 1; }
done
H=$tmp/H/deck.html P=$tmp/P/deck.html N=$tmp/N/deck.html
notes=$tmp/N/aux/deck/deck.texcast-notes.jsonl
if has "$H" 'addons:\[' || has "$H" 'tc-notes' || has "$H" 'tc-progress'; then bad "-H has no add-on"; else ok "-H has no add-on"; fi
if has "$P" 'addons:\["present"\]' && has "$P" 'tc-progress' && ! has "$P" 'id="tc-notes"'; then ok "-P has the add-on and no notes"; else bad "-P has the add-on and no notes"; fi
if has "$N" 'id="tc-notes"'; then ok "-N carries the notes"; else bad "-N carries the notes"; fi
if [ -f "$notes" ] && python3 -c 'import json,sys
n=[json.loads(l) for l in open(sys.argv[1])]
assert len(n)==3 and {x["slide"] for x in n}=={"why-blue"} and [x["from"] for x in n]==[1,2,3], n
assert any(chr(34) in x["note"] for x in n)' "$notes"; then ok "notes file is valid JSON lines"; else bad "notes file is valid JSON lines"; fi
if has "$tmp/N/deck.texcast.jsonl" '"note"'; then bad "notes stay out of the manifest"; else ok "notes stay out of the manifest"; fi
if [ -e "$tmp/N/deck.texcast-notes.jsonl" ]; then bad "notes stay in aux/"; else ok "notes stay in aux/"; fi
if pdftotext "$tmp/N/deck.pdf" - | grep -qF "$(python3 -c 'import json,sys; print(json.loads(open(sys.argv[1]).readline())["note"][:30])' "$notes")"; then bad "notes stay out of the PDF"; else ok "notes stay out of the PDF"; fi
if command -v node >/dev/null 2>&1; then
  for f in player.js present.js; do if node --check "$root/tools/html/$f"; then ok "$f parses"; else bad "$f parses"; fi; done
fi
[ $fail = 0 ] && echo "All HTML tests passed." || { echo "HTML tests failed."; exit 1; }
