#!/bin/sh
# End-to-end tests: build the examples in every mode and compare page counts and
# manifest records with tests/expected.txt. Run from the repository root:
#   sh tests/examples.sh          check
#   sh tests/examples.sh --save   rewrite tests/expected.txt (review the diff!)
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
got="$tmp/got.txt"; : >"$got"
build() { # file mode [extra options for tools/texcast]
  out="$tmp/$2$(echo "${3:-}" | tr -dc 'A-Za-z0-9')"
  # shellcheck disable=SC2086
  sh "$root/tools/texcast" -m "$2" ${3:-} -o "$out" "$root/$1" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }
  job=$(basename "$1" .tex); [ "$2" = handout ] && job=$job-handout
  pages=$(pdfinfo "$out/$job.pdf" | awk '/^Pages:/{print $2}')
  kinds=$(sed -n 's/^{"\([a-z]*\)".*/\1/p' "$out/$job.texcast.jsonl" | sort | uniq -c | awk '{printf "%s=%s ", $2, $1}')
  html=""; [ -f "$out/$job.html" ] && html="layers=$(grep -o 'class="layer"' "$out/$job.html" | wc -l | tr -d ' ') "
  echo "$1 $2${3:+ $3} pages=$pages $kinds$html" >>"$got"
}
build examples/demo/demo.tex slides
build examples/demo/demo.tex handout
build examples/sample-deck/deck.tex slides
build examples/sample-deck/deck.tex handout
build examples/sample-article/article.tex print
build examples/media/media.tex slides
build examples/media/media.tex handout
# tweening needs Node and rsvg-convert (component stills)
build examples/tween/tween.tex slides -H
build examples/tween/tween.tex handout
build examples/tween/tween.tex slides "-T 3"
build examples/morph/morph.tex slides -H
build examples/morph/morph.tex handout
build examples/guided/guided.tex slides -H
build examples/guided/guided.tex handout
# played animations need Node, and rsvg-convert for what is moved or recoloured
build examples/animations/animations.tex slides -H
build examples/animations/animations.tex handout
if [ "${1:-}" = --save ]; then cp "$got" "$root/tests/expected.txt"; cat "$got"; exit 0; fi
if diff -u "$root/tests/expected.txt" "$got"; then echo "All example builds match."; else echo "Example builds differ from tests/expected.txt."; exit 1; fi
