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
build() { # file mode
  sh "$root/tools/texcast" -m "$2" -o "$tmp/$2" "$root/$1" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }
  job=$(basename "$1" .tex); [ "$2" = handout ] && job=$job-handout
  pages=$(pdfinfo "$tmp/$2/$job.pdf" | awk '/^Pages:/{print $2}')
  kinds=$(sed -n 's/^{"\([a-z]*\)".*/\1/p' "$tmp/$2/$job.texcast.jsonl" | sort | uniq -c | awk '{printf "%s=%s ", $2, $1}')
  echo "$1 $2 pages=$pages $kinds" >>"$got"
}
build examples/demo/demo.tex slides
build examples/demo/demo.tex handout
build examples/sample-deck/deck.tex slides
build examples/sample-deck/deck.tex handout
build examples/sample-article/article.tex print
build examples/media/media.tex slides
build examples/media/media.tex handout
if [ "${1:-}" = --save ]; then cp "$got" "$root/tests/expected.txt"; cat "$got"; exit 0; fi
if diff -u "$root/tests/expected.txt" "$got"; then echo "All example builds match."; else echo "Example builds differ from tests/expected.txt."; exit 1; fi
