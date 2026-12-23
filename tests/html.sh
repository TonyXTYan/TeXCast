#!/bin/sh
# HTML tests: the plain player stays as it was, backdrops (behind) work, and the
# presenting add-on (-P, -N) adds what it should and keeps speaker notes out of the PDF,
# the manifest and plain builds. Also: morph versions become layers, and morph= leaves
# the slides PDF as it would be without; two components on one slide keep their own stills;
# played animations and symbol morphs (texcast-play.sty) reach the HTML, and PDFs keep LaTeX's text.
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
for f in "$H" "$P"; do if python3 -c 'import sys; h=open(sys.argv[1]).read(); i=h.find("texcast:motion"); assert 0<i<h.find("</head>")' "$f"; then ok "motion setting in the head of $(basename "$(dirname "$f")")"; else bad "motion setting in the head of $(basename "$(dirname "$f")")"; fi; done
if has "$N" 'id="tc-notes"'; then ok "-N carries the notes"; else bad "-N carries the notes"; fi
# the steps' text from the PDF, for screen readers and anything that reads the page; the title from the first slide
if has "$H" '<title>Why is the sky blue?</title>'; then ok "title from the first slide"; else bad "title from the first slide"; fi
if python3 -c 'import re,sys; h=open(sys.argv[1]).read()
s=re.search(r"<section[^>]*id=\"title\"[^>]*aria-label=\"Slide 1\".*?</section>",h,re.S).group(0)
t=dict(re.findall(r"<div data-step=\"(\d)\" hidden>(.*?)</div>",s,re.S))
assert "Answer on slide 4" in t["2"] and "Answer on slide 4" not in t["1"], t' "$H"; then ok "each step carries its own text"; else bad "each step carries its own text"; fi
if python3 -c 'import re,sys,json; h=open(sys.argv[1]).read(); n=json.loads(open(sys.argv[2]).readline())["note"][:30]
assert n not in "".join(re.findall(r"class=\"tc-text\">(.*?)</div></div>",h,re.S))' "$N" "$notes"; then ok "notes stay out of the slide text"; else bad "notes stay out of the slide text"; fi
if [ -f "$notes" ] && python3 -c 'import json,sys
n=[json.loads(l) for l in open(sys.argv[1])]
assert len(n)==3 and {x["slide"] for x in n}=={"why-blue"} and [x["from"] for x in n]==[1,2,3], n
assert any(chr(34) in x["note"] for x in n)' "$notes"; then ok "notes file is valid JSON lines"; else bad "notes file is valid JSON lines"; fi
if has "$tmp/N/deck.texcast.jsonl" '"note"'; then bad "notes stay out of the manifest"; else ok "notes stay out of the manifest"; fi
if [ -e "$tmp/N/deck.texcast-notes.jsonl" ]; then bad "notes stay in aux/"; else ok "notes stay in aux/"; fi
if pdftotext "$tmp/N/deck.pdf" - | grep -qF "$(python3 -c 'import json,sys; print(json.loads(open(sys.argv[1]).readline())["note"][:30])' "$notes")"; then bad "notes stay out of the PDF"; else ok "notes stay out of the PDF"; fi
# links between decks: \tcDeckLink opens the other deck's PDF in the PDF and its HTML in the
# HTML, in the plain player too; relative links are kept, script addresses are not
if python3 -c 'import pypdf' 2>/dev/null; then
  mkdir -p "$tmp/decks/one"
  cat >"$tmp/decks/one/one.tex" <<'TEX'
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\begin{document}
\begin{tcslide}[steps=2]{Links}
  \Put[in=body,align=center]{\DeckLink{../two/two}{Next deck} \href{../../index.html}{Contents}
    \href{https://example.org}{Web} \href{javascript:alert(1)}{Script}}
\end{tcslide}
\end{document}
TEX
  sh "$root/tools/texcast" -H -o "$tmp/decks/out" "$tmp/decks/one/one.tex" >"$tmp/log-decks.txt" 2>&1 || { cat "$tmp/log-decks.txt"; exit 1; }
  D=$tmp/decks/out/one.html
  if has "$D" 'class="tc-link" data-steps="1 2" href="../two/two.html"'; then ok "deck link goes to the other deck's HTML"; else bad "deck link goes to the other deck's HTML"; fi
  if python3 -c 'import sys; from pypdf import PdfReader
a=[x.get_object()["/A"] for x in PdfReader(sys.argv[1]).pages[0]["/Annots"]]
assert any(str(x.get("/F",""))=="../two/two.pdf" for x in a), a' "$tmp/decks/out/one.pdf"; then ok "deck link opens the other deck's PDF"; else bad "deck link opens the other deck's PDF"; fi
  if has "$D" 'href="../../index.html"' && ! has "$D" 'href="../../index.html"[^>]*target'; then ok "relative link kept, same tab"; else bad "relative link kept, same tab"; fi
  if has "$D" 'href="https://example.org"[^>]*target="_blank"'; then ok "web link opens a new tab"; else bad "web link opens a new tab"; fi
  if has "$D" 'javascript'; then bad "script address dropped"; else ok "script address dropped"; fi
  if has "$D" 'addons:\['; then bad "links need no add-on"; else ok "links need no add-on"; fi
else
  echo "skip  deck links (pypdf is not installed)"
fi
# two components on one slide: every page of the slide uses each one's own stills
mkdir -p "$tmp/two"
cat >"$tmp/two/two.tex" <<'TEX'
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\begin{document}
\begin{tcslide}[steps=3]{Two components}
  \Component[in=body,align=west,script=tag.js,width=40,height=20,params={n=1},at={2}{n=2},at={3}{n=3}]{tag}
  \Component[in=body,align=east,script=tag.js,width=40,height=20,params={n=10}]{tag}
\end{tcslide}
\end{document}
TEX
cat >"$tmp/two/tag.js" <<'JS'
TeXCast.component('tag', {svg(p, b) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm"><rect width="${b.width}" height="${b.height}" fill="#${(p.n * 20).toString(16).padStart(2, '0')}0000"/></svg>`; }});
JS
sh "$root/tools/texcast" -o "$tmp/two/out" "$tmp/two/two.tex" >"$tmp/log-two.txt" 2>&1 || { cat "$tmp/log-two.txt"; exit 1; }
fls=$tmp/two/out/aux/two/two.fls
if [ -f "$fls" ] && python3 -c 'import re,sys
got=set(re.findall(r"tc-component-(\d+)-(\d+)\.pdf", open(sys.argv[1]).read()))
want={(str(c),str(s)) for c in (1,2) for s in (1,2,3)}
assert want<=got, sorted(got)' "$fls"; then ok "two components on a slide keep their own stills on every step"
else bad "two components on a slide keep their own stills on every step"; grep -o 'tc-component-[0-9]*-[0-9]*' "$fls" 2>/dev/null | sort -u | tr '\n' ' '; echo; fi
# a backdrop component (behind): see-through pages, the component first in its slide
sh "$root/tools/texcast" -H -o "$tmp/B" "$root/examples/backdrop/backdrop.tex" >"$tmp/log-B.txt" 2>&1 || { cat "$tmp/log-B.txt"; exit 1; }
B=$tmp/B/backdrop.html
if has "$B" 'class="slide tc-clear" style="background:#FFFFFF"'; then ok "backdrop slide is see-through"; else bad "backdrop slide is see-through"; fi
if has "$B" 'behind&quot;: true' && has "$tmp/B/backdrop.texcast.jsonl" '"behind":true,"background":"FFFFFF"'; then ok "backdrop is marked behind"; else bad "backdrop is marked behind"; fi
if has "$H" 'class="slide tc-clear"'; then bad "other slides keep their background"; else ok "other slides keep their background"; fi
# the HTML pages of a backdrop slide have no background fill; the PDF's pages keep theirs
pdftocairo -svg -f 1 -l 1 "$tmp/B/aux/backdrop-layers/backdrop-layers.pdf" "$tmp/B-layers.svg"
pdftocairo -svg -f 1 -l 1 "$tmp/B/backdrop.pdf" "$tmp/B-pdf.svg"
white='rgb\(100%, ?100%, ?100%\)'   # cairo writes the spaces in some versions, not in others
if grep -Eq "$white" "$tmp/B-pdf.svg" && ! grep -Eq "$white" "$tmp/B-layers.svg"; then
  ok "backdrop pages are see-through in HTML only"; else bad "backdrop pages are see-through in HTML only"
  for f in "$tmp/B-pdf.svg" "$tmp/B-layers.svg"; do echo "  $f: $(grep -Ec "$white" "$f") lines with white fills"; done; fi
# the head of a backdrop slide is drawn after its content, so the backdrop does not hide it
if pdftotext -raw -f 1 -l 1 "$tmp/B/backdrop.pdf" - | python3 -c 'import sys
t=sys.stdin.read(); a=t.find("The bands are drawn"); b=t.find("Text over a live backdrop")
assert 0<=a<b, (a, b)'; then ok "backdrop slide's title is drawn over it"; else bad "backdrop slide's title is drawn over it"; fi
# slide transitions and carried components go to the manifest and the HTML
Bm=$tmp/B/backdrop.texcast.jsonl
if has "$Bm" '"transition":"fade"' && has "$Bm" '"transition":"zoom"' && has "$B" 'data-transition="zoom"'; then
  ok "slide transitions reach the HTML"; else bad "slide transitions reach the HTML"; fi
if has "$Bm" '"carrytime":1.5' && [ "$(grep -c '"behind":true' "$Bm")" = 2 ]; then
  ok "carry time reaches the manifest"; else bad "carry time reaches the manifest"; fi
if has "$B" 'function handoff' && has "$B" 'tc-tilt' && ! has "$B" 'loading="lazy"'; then
  ok "the player carries components and offers tilt"; else bad "the player carries components and offers tilt"; fi
if has "$P" 'function gridZoom' && has "$P" 'tc-stripout' && has "$P" "querySelector('.lb')" && ! has "$P" 'loading="lazy"'; then ok "overview zooms, thumbnails load at once"; else bad "overview zooms, thumbnails load at once"; fi
# morphs: versions are layers in HTML, and the slides PDF is the same as without morph=
m=examples/morph/morph.tex
sh "$root/tools/texcast" -H -o "$tmp/M" "$root/$m" >"$tmp/log-M.txt" 2>&1 || { cat "$tmp/log-M.txt"; exit 1; }
mkdir -p "$tmp/plain"; sed -E 's/morph=[a-z]+,//; s/,morph time=[0-9.]+//' "$root/$m" >"$tmp/plain/morph.tex"
sh "$root/tools/texcast" -o "$tmp/P0" "$tmp/plain/morph.tex" >"$tmp/log-P0.txt" 2>&1 || { cat "$tmp/log-P0.txt"; exit 1; }
if has "$tmp/M/morph.html" 'data-morphs=' && [ "$(grep -o 'class="layer"' "$tmp/M/morph.html" | wc -l)" -eq 11 ]; then ok "morph HTML lists its versions as layers"; else bad "morph HTML lists its versions as layers"; fi
if python3 -c 'import sys; assert "data-step=\"3\" hidden>One object, three places\nNow it is square." in open(sys.argv[1]).read()' "$tmp/M/morph.html"; then ok "layers build reads text from the full slides PDF"; else bad "layers build reads text from the full slides PDF"; fi
pdftoppm -r 30 -png "$tmp/M/morph.pdf" "$tmp/M/p"; pdftoppm -r 30 -png "$tmp/P0/morph.pdf" "$tmp/P0/p"
same=1; for f in "$tmp"/M/p-*.png; do cmp -s "$f" "$tmp/P0/$(basename "$f")" || same=0; done
if [ $same = 1 ] && [ "$(ls "$tmp"/M/p-*.png | wc -l)" = "$(ls "$tmp"/P0/p-*.png | wc -l)" ]; then ok "morph= leaves the slides PDF unchanged"; else bad "morph= leaves the slides PDF unchanged"; fi
# thumbnails: with -P, a slide with a component (drawn live) gets a picture of its last step
# from the slides PDF for the overview and filmstrip; other slides use their step images
sh "$root/tools/texcast" -P -o "$tmp/tw" "$root/examples/tween/tween.tex" >"$tmp/log-tw.txt" 2>&1 || { cat "$tmp/log-tw.txt"; exit 1; }
if [ "$(grep -o 'data-thumb="data:image/jpeg' "$tmp/tw/tween.html" | wc -l | tr -d ' ')" = 2 ]; then ok "the component slides carry thumbnails"; else bad "the component slides carry thumbnails"; fi
# controls (\tcControl): listed in the manifest and on their slide; the PDF shows each step's value
if python3 -c 'import json,sys
c=[json.loads(l) for l in open(sys.argv[1]) if l.startswith("{\"control\"")]
assert len(c)==3, c
b,s,p=c
assert b["kind"]=="buttons" and b["choices"]==["2A78D6","D55181"] and b["type"]=="color" and b["target"]=="wave-two", b
assert s["kind"]=="slider" and s["target"]=="wave-two" and s["param"]=="amplitude" and s["min"]==0 and s["digits"]==2 and s["w"]>39, s
assert p.get("panel") and p["by"]==15 and "x" not in p, p' "$tmp/tw/tween.texcast.jsonl"; then ok "controls are in the manifest"; else bad "controls are in the manifest"; fi
if has "$tmp/tw/tween.html" 'data-controls=' && has "$tmp/tw/tween.html" 'tc-explore'; then ok "controls reach the HTML"; else bad "controls reach the HTML"; fi
if pdftotext -f 7 -l 7 "$tmp/tw/tween.pdf" - | grep -q '0\.50' && pdftotext -f 8 -l 8 "$tmp/tw/tween.pdf" - | grep -q '1\.00' \
  && pdftotext -f 7 -l 7 "$tmp/tw/tween.pdf" - | grep -q 'Amplitude'; then ok "the PDF shows each step's value"; else bad "the PDF shows each step's value"; pdfinfo "$tmp/tw/tween.pdf" | grep Pages; for n in 6 7 8; do echo "-- page $n"; pdftotext -layout -f $n -l $n "$tmp/tw/tween.pdf" - 2>&1 | sed "s/^/  |/"; done; fi
# labels (\tcLabel): in the manifest, on the component's points in the PDF, and a layer in the HTML
if python3 -c 'import json,sys
l=[json.loads(x) for x in open(sys.argv[1]) if "\"kind\":\"label\"" in x]
assert len(l)==1 and l[0]["component"]=="tc-component-1" and l[0]["point"]=="crest", l' "$tmp/tw/tween.texcast.jsonl"; then ok "a label is in the manifest"; else bad "a label is in the manifest"; fi
# (the crest is found on a sampled curve, so its place is checked to the millimetre)
if grep -Eq 'texcast@point\{crest\}\{11(\.[0-9]+)?\}\{31(\.[0-9]+)?\}' "$tmp/tw/aux/stills/tc-component-1-1.points.tex" \
  && grep -Eq 'texcast@point\{crest\}\{33(\.[0-9]+)?\}\{45(\.[0-9]+)?\}' "$tmp/tw/aux/stills/tc-component-1-3.points.tex"; then ok "stills give the component's points"; else bad "stills give the component's points"; ls "$tmp/tw/aux/stills"; for f in "$tmp"/tw/aux/stills/*.points.tex; do echo "-- $f"; cat "$f"; done; fi
if [ "$(pdftotext "$tmp/tw/tween.pdf" - | grep -c 'a crest')" = 3 ]; then ok "the PDF has the label on each step"; else bad "the PDF has the label on each step"; fi
if has "$tmp/tw/tween.html" 'data-layer="tc-label-1"' && has "$tmp/tw/tween.html" 'function pin'; then ok "the HTML moves the label"; else bad "the HTML moves the label"; fi
if has "$tmp/tw/tween.html" 'function mirror' && has "$tmp/tw/tween.html" 'mirror-ready' && has "$tmp/tw/tween.html" 'setUser'; then ok "the presenter window shows the deck live"; else bad "the presenter window shows the deck live"; fi
# captions (\tcCaption), guided mode (-G), the morph transition and dark mode: examples/guided
g=examples/guided/guided.tex
sh "$root/tools/texcast" -m all -P -G -o "$tmp/G" "$root/$g" >"$tmp/log-G.txt" 2>&1 || { cat "$tmp/log-G.txt"; exit 1; }
sh "$root/tools/texcast" -H -o "$tmp/GH" "$root/$g" >"$tmp/log-GH.txt" 2>&1 || { cat "$tmp/log-GH.txt"; exit 1; }
G=$tmp/G/guided.html Gm=$tmp/G/guided.texcast.jsonl
if python3 -c 'import json,sys
c=[json.loads(l) for l in open(sys.argv[1]) if l.startswith("{\"caption\"")]
assert len(c)==7, c
one=[x for x in c if x["slide"]=="slide-1"]
assert [(x["from"],x["until"]) for x in one]==[(1,1),(2,2),(3,None)], one
assert "say" not in one[0] and one[2]["say"].startswith("With the voice on, the deck waits for the voice"), one
assert all(x["w"]>50 and x["h"]>2 and x["canvas"]==[160,90] for x in c), c
four=[x for x in c if x["slide"]=="slide-4"]
assert [(x["from"],x["until"]) for x in four]==[(2,None)], four' "$Gm"; then ok "captions are in the manifest"; else bad "captions are in the manifest"; fi
if pdftotext -f 2 -l 2 "$tmp/G/guided.pdf" - | tr '\n' ' ' | grep -q 'Each caption shows on its own step' \
  && ! pdftotext -f 2 -l 2 "$tmp/G/guided.pdf" - | grep -q 'like a short narrated video'; then ok "each step shows its own caption"; else bad "each step shows its own caption"; fi
if pdftotext -f 1 -l 1 "$tmp/G/guided-handout.pdf" - | tr '\n' ' ' | python3 -c 'import sys; t=sys.stdin.read()
a,b,c=(t.find(x) for x in ("narrated video","own step","finish before"))
assert 0<=a<b<c, (a,b,c)'; then ok "handout=all shows every caption in order"; else bad "handout=all shows every caption in order"; fi
mkdir -p "$tmp/last"; sed 's/handout=all,//' "$root/$g" >"$tmp/last/guided.tex"
sh "$root/tools/texcast" -m handout -o "$tmp/last/out" "$tmp/last/guided.tex" >"$tmp/log-last.txt" 2>&1 || { cat "$tmp/log-last.txt"; exit 1; }
if pdftotext -f 1 -l 1 "$tmp/last/out/guided-handout.pdf" - | tr '\n' ' ' | grep -q 'finish before' \
  && ! pdftotext -f 1 -l 1 "$tmp/last/out/guided-handout.pdf" - | grep -q 'narrated video'; then ok "handouts show the last caption by default"; else bad "handouts show the last caption by default"; fi
if has "$G" 'addons:\["present", "guide"\]' && has "$G" 'data-captions=' && has "$G" 'function plan'; then ok "-G adds guided mode"; else bad "-G adds guided mode"; fi
if python3 -c 'import re,sys,json,html
h=open(sys.argv[1]).read()
c=json.loads(html.unescape(re.search(r"<section[^>]*id=\"slide-1\"[^>]*data-captions=\"([^\"]*)\"",h).group(1)))
assert c[0]["say"].startswith("This deck plays by itself, like a short narrated video"), c[0]
assert c[2]["say"].startswith("With the voice on, the deck waits for the voice"), c[2]
assert "audio" not in c[0]' "$G"; then ok "guided mode reads the caption's words from the PDF, or say="; else bad "guided mode reads the caption's words from the PDF, or say="; fi
if has "$tmp/GH/guided.html" 'data-captions=' || has "$tmp/GH/guided.html" 'function plan'; then bad "without -G no guided mode"; else ok "without -G no guided mode"; fi
if has "$G" 'id="slide-3" data-number="3" data-transition="morph"' && has "$G" 'function crossMorph'; then ok "the morph transition reaches the HTML"; else bad "the morph transition reaches the HTML"; fi
if has "$Gm" '"dark":"keep"' && python3 -c 'import re,sys
k=re.findall(r"<section[^>]*id=\"([^\"]*)\"[^>]*data-dark=\"keep\"",open(sys.argv[1]).read())
assert k==["slide-4"], k' "$G"; then ok "dark=keep reaches the HTML"; else bad "dark=keep reaches the HTML"; fi
# on-screen buttons (decision 53): none chosen unless the deck asks (\tcSetControls) or -C does
if has "$G" 'barDefault:"' || ! has "$G" 'function barShow'; then bad "no buttons chosen by default"; else ok "no buttons chosen by default"; fi
mkdir -p "$tmp/bar"; sed 's/^\\tcSetCaptions/\\tcSetControls{prev, next,dark}\\tcSetCaptions/' "$root/$g" >"$tmp/bar/guided.tex"
sh "$root/tools/texcast" -H -o "$tmp/bar/out" "$tmp/bar/guided.tex" >"$tmp/log-bar.txt" 2>&1 || { cat "$tmp/log-bar.txt"; exit 1; }
sh "$root/tools/texcast" -H -C none -o "$tmp/bar/none" "$tmp/bar/guided.tex" >"$tmp/log-bar2.txt" 2>&1 || { cat "$tmp/log-bar2.txt"; exit 1; }
if has "$tmp/bar/out/guided.texcast.jsonl" '^{"bar":"prev, next,dark"}' && has "$tmp/bar/out/guided.html" 'barDefault:"prev, next,dark"' \
  && has "$tmp/bar/none/guided.html" 'barDefault:"none"'; then ok "the deck and -C choose the buttons"; else bad "the deck and -C choose the buttons"; fi
for f in "$H" "$G"; do if python3 -c 'import sys; h=open(sys.argv[1]).read(); i=h.find("texcast:dark"); assert 0<i<h.find("</head>")' "$f"; then ok "dark mode in the head of $(basename "$(dirname "$f")")"; else bad "dark mode in the head of $(basename "$(dirname "$f")")"; fi; done
# played animations (decision 59): symbols, the PDF's text and pictures, and what a deck without them gets
mkdir -p "$tmp/play"
cat >"$tmp/play/play.tex" <<'TEX'
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\begin{document}
\begin{tcslide}[steps=auto,name=plays]{Plays}
  \Put[id=a,in=body,align=west]{first $\Sym{x}{x}^2+y$}
  \Put[id=b,in=body,align=east]{second $y+\Sym{x}{z}$}
  \Put[id=c,in=body,align=center]{\tikz\draw(0,0)circle(5);}
  \Put[id=n,in=body,align=south]{$\Decimal[digits=1]{2.5}$}
  \Play{Write}{a}
  \Play[to=b]{TransformMatchingTex}{a}
  \Play[shift={10,0}]{Animate}{c}
  \Play[with,value=7]{ChangeDecimalToValue}{n}
  \Play{Restore}{c}
\end{tcslide}
\begin{tcslide}[steps=2,name=morphs]{Morphs}
  \Put[morph=eq,morph by=symbols,in=body,align=center,until=1]{$\Sym{k}{a}+b$}
  \Put[morph=eq,morph by=symbols,in=body,align=center,from=2]{$b+\Sym{k}{c}$}
\end{tcslide}
\end{document}
TEX
sh "$root/tools/texcast" -m all -H -o "$tmp/play/out" "$tmp/play/play.tex" >"$tmp/log-play.txt" 2>&1 || { cat "$tmp/log-play.txt"; exit 1; }
Y=$tmp/play/out/play.html Yp=$tmp/play/out/play.pdf
words() { pdftotext -f "$1" -l "$1" "$Yp" - | tr '\n' ' '; }
if [ "$(pdfinfo "$Yp" | awk '/^Pages:/{print $2}')" = 7 ] && [ "$(pdfinfo "$tmp/play/out/play-handout.pdf" | awk '/^Pages:/{print $2}')" = 2 ]; then ok "steps=auto counts the plays"; else bad "steps=auto counts the plays"; fi
if ! words 1 | grep -q 'first' && words 2 | grep -q 'first' && ! words 2 | grep -q 'second' && words 3 | grep -q 'second' && ! words 3 | grep -q 'first'; then
  ok "the PDF shows each object on its steps, as text"; else bad "the PDF shows each object on its steps, as text"; fi
if words 1 | grep -q '2\.5' && ! words 4 | grep -q '2\.5'; then ok "a changed number is drawn anew"; else bad "a changed number is drawn anew"; fi
if (cd "$tmp/play/out/aux" && find . -name 'play-*-*.pdf' | sed 's/.*play-//' | sort | tr '\n' ' ') | grep -qx '[^ ]*-4.pdf [^ ]*-5.pdf '; then ok "only altered steps get a picture in the PDF"; else bad "only altered steps get a picture in the PDF"; (cd "$tmp/play/out/aux" && find . -name '*.pdf'); fi
if python3 -c 'import re,sys,json
h=open(sys.argv[1]).read(); s={k:re.search(r"<section[^>]*id=\"%s\".*?</section>"%k,h,re.S).group(0) for k in ("plays","morphs")}
d=json.loads(re.search(r"<script[^>]*class=\"tc-plays\"[^>]*>(.*?)</script>",s["plays"],re.S).group(1))
assert [p["effect"] for p in d["plays"]]==["Write","TransformMatchingTex","Animate","ChangeDecimalToValue","Restore"], d["plays"]
assert [p["step"] for p in d["plays"]]==[2,3,4,4,5] and d["plays"][3]["when"]=="with", d["plays"]
assert {o["id"] for o in d["objects"]}=={"a","b","c","n"}
a=[o for o in d["objects"] if o["id"]=="a"][0]["layer"]
assert sum("x" in p.get("n",[]) for p in a["parts"])==1, a["parts"]
assert "class=\"layer\"" not in s["plays"] and "tc-morphparts" in s["morphs"] and "tc-plays" not in s["morphs"]' "$Y"; then ok "plays and named symbols reach the HTML"; else bad "plays and named symbols reach the HTML"; fi
if ! has "$Y" 'SmoothedVectorizedHomotopy' || has "$H" 'SmoothedVectorizedHomotopy' || has "$H" 'tc-plays'; then bad "a deck without plays has no play.js"; else ok "a deck without plays has no play.js"; fi
sed 's/{Animate}{c}/{Animate}{zz}/' "$tmp/play/play.tex" >"$tmp/play/bad.tex"
if sh "$root/tools/texcast" -H -o "$tmp/play/bad" "$tmp/play/bad.tex" >"$tmp/log-bad.txt" 2>&1; then bad "an unknown object stops the build"; elif has "$tmp/log-bad.txt" 'no object with id=zz'; then ok "an unknown object stops the build"; else bad "an unknown object stops the build"; tail -5 "$tmp/log-bad.txt"; fi
# plain LaTeX, without tools/texcast: objects still come and go on their steps
mkdir -p "$tmp/play/plain"; if (cd "$tmp/play/plain" && TEXINPUTS="$root/tex:${TEXINPUTS:-}:" latexmk -lualatex -interaction=nonstopmode ../play.tex) >"$tmp/log-plain.txt" 2>&1 \
  && ! pdftotext -f 1 -l 1 "$tmp/play/plain/play.pdf" - | grep -q first && pdftotext -f 2 -l 2 "$tmp/play/plain/play.pdf" - | grep -q first; then
  ok "plain LaTeX shows objects on their steps"; else bad "plain LaTeX shows objects on their steps"; fi
# in a paper the figure stays as set, and its figure deck plays it
mkdir -p "$tmp/play/paper/slides"
cat >"$tmp/play/paper/paper.tex" <<'TEX'
\documentclass{article}
\usepackage[short]{texcast}
\begin{document}
\begin{figure}\tcSlide{one}\caption{A figure.}\end{figure}
\end{document}
TEX
cat >"$tmp/play/paper/slides/one.tex" <<'TEX'
\begin{tcslide}[steps=auto,size={86}{54},name=one]{Reuse}
  \Put[id=a,in=body,align=center]{first}
  \Play{Write}{a}
  \Play[shift={10,0}]{Animate}{a}
\end{tcslide}
TEX
sh "$root/tools/texcast" -H -o "$tmp/play/paper/out" "$tmp/play/paper/paper.tex" >"$tmp/log-paper.txt" 2>&1 || { cat "$tmp/log-paper.txt"; exit 1; }
F=$tmp/play/paper/out/paper-figures
if pdftotext "$tmp/play/paper/out/paper.pdf" - | grep -q first && has "$F.html" 'tc-plays' \
  && pdftotext -f 2 -l 2 "$F.pdf" - | grep -q first && ! pdftotext -f 3 -l 3 "$F.pdf" - | grep -q first; then ok "a paper's figure deck plays, its print figure does not"; else bad "a paper's figure deck plays, its print figure does not"; fi
if command -v node >/dev/null 2>&1; then
  for f in play.js plays.js player.js pair.js present.js motion.js theme.js guide.js; do if node --check "$root/tools/html/$f"; then ok "$f parses"; else bad "$f parses"; fi; done
fi
# a partial build (-f) still draws what moves: the pages of the objects have no slide name of their own
sh "$root/tools/texcast" -H -f slide-1 -o "$tmp/part" "$root/examples/morph/morph.tex" >"$tmp/log-part.txt" 2>&1 || { cat "$tmp/log-part.txt"; exit 1; }
if [ "$(grep -o 'class="layer"' "$tmp/part/morph-part.html" | wc -l)" -eq 5 ]; then ok "a partial build keeps its moving objects"; else bad "a partial build keeps its moving objects"; fi
[ $fail = 0 ] && echo "All HTML tests passed." || { echo "HTML tests failed."; exit 1; }
