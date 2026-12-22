#!/bin/sh
# Web edition tests (tools/texcast -W, tools/web/): a journal article and a kaobook chapter
# become readers with their figures live, contents, View settings and the PDF beside them,
# and kaobook's margin material keeps its layout. Needs LaTeXML and kaobook: set
# TEXCAST_KAOBOOK to a kaobook folder, or this fetches it (tools/pages/kaobook.sh).
# Run from anywhere:  sh tests/web.sh
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
check() { if python3 -I -c "$2" "$3"; then ok "$1"; else bad "$1"; fi; }
if [ -z "${TEXCAST_KAOBOOK:-}" ]; then sh "$root/tools/pages/kaobook.sh" "$tmp/kaobook" >/dev/null; TEXCAST_KAOBOOK=$tmp/kaobook; fi
TEXINPUTS="$TEXCAST_KAOBOOK//:${TEXINPUTS:-}"; export TEXINPUTS
for d in journal kaobook; do
  sh "$root/tools/texcast" -W -e pdflatex -o "$tmp/$d" "$root/examples/$d/$d.tex" >"$tmp/$d.txt" 2>&1 || { cat "$tmp/$d.txt"; exit 1; }
done
J=$tmp/journal/journal.html K=$tmp/kaobook/kaobook.html
# what every reader has
common='import re,sys,json
h=open(sys.argv[1]).read()
assert h.startswith("<!doctype html>") and h.rstrip().endswith("</body></html>")
assert "<details class=\"preferences\" hidden><summary>View</summary>" in h
for s in ("theme","size","scale","layout","animate"): assert "id=\"%s\"" % s in h, s
assert re.search(r"<a href=\"(journal|kaobook)\.pdf\">PDF", h)
assert "ltx_page_footer" not in h and "LaTeXML.css" not in h
raw=re.search(r"<script type=\"application/json\" id=\"figures\">(.*?)</script>",h,re.S).group(1)
assert "<" not in raw
d=json.loads(raw)
plates=re.findall(r"<span class=\"plate\" data-index=\"(\d+)\"",h)
assert [int(i) for i in plates]==list(range(len(d["figures"]))) and plates, plates
for f in d["figures"]:
    assert f["markup"].startswith("<section class=\"slide\"") and f["sheet"]==[160,90], f["sheet"]
assert "<main id=\"deck\">" in d["start"] and "html,body{background:white}" in d["start"]
assert "TeXCast.deck" in d["end"] or "TeXCast" in d["end"]
assert "class=\"ltx_text tc-slide\"" not in h
'
check "journal: a reader, with View settings, the PDF and its figure live" "$common" "$J"
check "kaobook: a reader, with View settings, the PDF and its figures live" "$common" "$K"
check "journal: the title block, then two columns as in the printed reprint" 'import sys,re
h=open(sys.argv[1]).read()
assert "<title>Superposition of two pulses on a string</title>" in h
assert "<body class=\"journal\" data-style=\"REVTeX 4.2 / PRA\">" in h
assert h.index("ltx_abstract") < h.index("<div class=\"prose columns\">") < h.index("<section id=\"S1\"")
assert re.findall(r"<a class=\"h2\" href=\"#(S\d)\">",h)==["S1","S2","S3"]
assert "--width:84mm;--ratio:84/53;" in h and "alt=\"Figure 1: The solid curve" in h' "$J"
check "kaobook: chapter style, margin contents, sidenote and notes, margin figure" 'import sys,re
h=open(sys.argv[1]).read()
assert "<body class=\"thesis\" data-style=\"kaobook\">" in h and "Book<span>kaobook</span>" in h
assert "class=\"ltx_chapter\" data-chapter=\"kao\"" in h and "aria-label=\"Chapter 1\">1</span>" in h
toc=re.search(r"<span class=\"ltx_text tc-margintoc\" role=\"navigation\" aria-label=\"Chapter contents\">(.*?)</span>",h).group(1)
assert re.findall(r"href=\"#(Ch1\.S\d)\" class=\"h3\"",toc)==["Ch1.S1","Ch1.S2","Ch1.S3"], toc
assert "id=\"back-sidenote1\" class=\"tc-marker\"" in h and "href=\"#back-sidenote1\"" in h
assert "ltx_marginpar ltx_role_margin\" role=\"note\"" in h
assert re.search(r"<figure id=\"Ch1.F1\" class=\"ltx_figure tc-margin\">\s*<p[^>]*><span class=\"plate\"",h)
assert "class=\"ltx_table tc-margin\"" in h and "Kaobook web edition" in h' "$K"
check "a margin note given for both margins shows once" 'import sys
sys.dont_write_bytecode=True; sys.path.insert(0,sys.argv[1]); import edition
note=lambda side,t: "<span class=\"ltx_note ltx_marginpar%s ltx_role_margin\"><span class=\"ltx_note_outer\">%s</span></span>" % (side,t)
pair=note("_left","L")+note("_right","R")
assert edition.one_margin("a"+pair+"b"+pair)=="a"+note("_right","R")+"b"+note("_right","R")
assert edition.one_margin(note("_left","L")+" text")==note("_left","L")+" text"
assert edition.one_margin(note("","N")+note("","N"))==note("","N")*2' "$root/tools/web"
# a beamer deck has slides, not a web edition
if sh "$root/tools/texcast" -W -o "$tmp/deck" "$root/examples/sample-deck/deck.tex" >"$tmp/deck.txt" 2>&1; then
  bad "-W on a beamer deck stops"; else grep -q 'use -H' "$tmp/deck.txt" && ok "-W on a beamer deck stops" || bad "-W on a beamer deck stops"; fi
[ "$fail" = 0 ] && echo "all web edition tests passed"
exit $fail
