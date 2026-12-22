#!/bin/sh
# Plugin builds: a plugin's place, options and still in the manifest, the PDF and the HTML; what its frame
# may reach; mistakes that stop the build with a plain message; decks without plugins carry nothing of them.
# Run from anywhere:  sh tests/plugins.sh    (the browser tests are in tests/plugins/live.mjs)
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
has() { grep -q -- "$2" "$1"; }
is() { if "$@" 2>"$tmp/why"; then ok "$name"; else bad "$name"; cat "$tmp/why"; fi; }
texcast() { sh "$root/tools/texcast" "$@" >"$tmp/log.txt" 2>&1 || { cat "$tmp/log.txt"; exit 1; }; }
mkdir -p "$tmp/live"; cp -r "$root/examples/plugins/." "$tmp/live/"
sed 's|\\UsePlugin\[join=https://game.example.org\]|\\UsePlugin[server=https://game.example.org:8443/x/]|' "$root/examples/plugins/plugins.tex" >"$tmp/live/plugins.tex"
texcast -m all -P -S -o "$tmp/P" "$root/examples/plugins/plugins.tex" &
a=$!; texcast -N -o "$tmp/N" "$tmp/live/plugins.tex" & b=$!; wait $a; wait $b
P=$tmp/P/plugins.html N=$tmp/N/plugins.html

name="places and options reach the page"; is python3 - "$P" "$N" <<'PY'
import html, json, re, sys
page, live = (open(p, encoding='utf-8').read() for p in sys.argv[1:])
def data(h): return json.loads(re.search(r'id="tc-plugins-data">(.*?)</script>', h, re.S).group(1))
v = [x for s in re.findall(r'data-plugins="([^"]*)"', page) for x in json.loads(html.unescape(s))]
assert [(x['plugin'], x['session'], x['view'], x['from'], x['start'], x['keep']) for x in v] == [
    ('chsh-game', 'chsh-game', 'counts', 2, 'show', 'deck'), ('chsh-game', 'chsh-game', 'dashboard', 1, 'show', 'deck'),
    ('chsh-game', 'chsh-game', 'dashboard', 1, 'show', 'deck'), ('countdown', 'countdown', '', 1, 'show', 'deck')], v
assert v[2]['options'] == {'rows': 5} and abs(v[2]['w'] - 92) < .5 and v[3]['options'] == {'minutes': 2}, v
d, l = data(page), data(live)
assert d['host'] is False and l['host'] is True
assert d['plugins']['chsh-game']['reach'] == [] and d['plugins']['chsh-game']['options']['rows'] == 6
assert l['plugins']['chsh-game']['reach'] == ['https://game.example.org:8443', 'wss://game.example.org:8443']
assert '"start": "press"' in html.unescape(live), 'one that connects waits to be started'
assert d['plugins']['countdown']['colors']['ink'] == '13232C'
PY
name="the frame's policy allows its own scripts by hash, and nothing from outside"; is python3 - "$N" <<'PY'
import base64, hashlib, json, re, sys
d = json.loads(re.search(r'id="tc-plugins-data">(.*?)</script>', open(sys.argv[1], encoding='utf-8').read(), re.S).group(1))
for p in d['plugins'].values():
    h = p['html']; csp = re.search(r'Content-Security-Policy" content="([^"]*)"', h).group(1)
    scripts = re.findall(r'<script>(.*?)</script>', h, re.S)
    want = {"'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in scripts}
    got = set(re.search(r'script-src ([^;]*);', csp).group(1).split())
    assert got == want and len(got) > 1, (got, want)
    assert csp.startswith("default-src 'none'") and 'connect-src %CONNECT%;' in csp and 'http' not in csp, csp
PY
if [ "$(pdfinfo "$tmp/P/plugins.pdf" | awk '/^Pages/{print $2}')" = 8 ] && pdftotext "$tmp/P/plugins-handout.pdf" - | grep -q 'The results show here during the talk'; then
  ok "PDFs show the stills"; else bad "PDFs show the stills"; fi
if python3 -c 'import pypdf' 2>/dev/null; then name="the QR code and stills link to the join address, not to the server's results"; is python3 - "$tmp/P/plugins.pdf" <<'PY'
import sys; from pypdf import PdfReader
u = {str(a.get_object()['/A'].get('/URI')) for p in PdfReader(sys.argv[1]).pages for a in (p['/Annots'] if '/Annots' in p else []) if '/A' in a.get_object()}
assert u == {'https://game.example.org'}, u
PY
fi
if has "$P" 'class="tc-keep" data-from="1"'; then ok "the QR code keeps its colours in dark mode"; else bad "the QR code keeps its colours in dark mode"; fi
if has "$P" 'speaker notes' && ! has "$P" 'id="tc-notes"' && has "$N" 'id="tc-notes"'; then ok "host controls go with the speaker's notes"; else bad "host controls go with the speaker's notes"; fi
texcast -P -o "$tmp/D" "$root/examples/demo/demo.tex"
if has "$tmp/D/demo.html" 'tc-plugins-data">' || has "$tmp/D/demo.html" 'tc-pluglayer' || has "$tmp/D/demo.html" 'data-plugins='; then
  bad "a deck without plugins carries nothing of them"; else ok "a deck without plugins carries nothing of them"; fi

# mistakes: each stops the build and says what is wrong
wrong() { # name, preamble, slide, expected words
  mkdir -p "$tmp/w"; cat >"$tmp/w/w.tex" <<TEX
\\documentclass[aspectratio=169]{beamer}
\\usepackage[short]{texcast}
$2
\\begin{document}
\\begin{tcslide}[steps=2]{Wrong}
$3
\\end{tcslide}
\\end{document}
TEX
  if sh "$root/tools/texcast" -H -o "$tmp/w/out" "$tmp/w/w.tex" >"$tmp/w.txt" 2>&1; then bad "$1 (it built)"; return; fi
  if tr '\n' ' ' <"$tmp/w.txt" | grep -q -- "$4"; then ok "$1"; else bad "$1"; cat "$tmp/w.txt"; fi
}
chsh='\UsePlugin[server=http://localhost:1]{chsh-game}'
wrong "a plugin that is not loaded" '' '\Plugin{chsh-game}{x}' 'is not loaded'
wrong "a plugin that does not exist" '\UsePlugin{no-such}' '\Plugin{no-such}{x}' 'no plugin "no-such"'
wrong "an option it does not have" '\UsePlugin[sever=http://a.b,join=http://a.b]{chsh-game}' '\Plugin{chsh-game}{x}' 'has no option "sever"'
wrong "a value of the wrong type" "$chsh" '\Plugin[options={rows=many}]{chsh-game}{x}' 'is a number, not "many"'
wrong "an address with a password in it" '\UsePlugin[server=http://me:secret@a.b]{chsh-game}' '\Plugin{chsh-game}{x}' 'not a plain http or https address'
wrong "a server for one slide only" "$chsh" '\Plugin[options={server=http://a.b}]{chsh-game}{x}' 'set for the whole deck'
wrong "one session twice on a step" "$chsh" '\Plugin{chsh-game}{x}\Plugin[in=column]{chsh-game}{y}' 'twice on the same step'
wrong "a view it does not have" "$chsh" '\Plugin[view=scores]{chsh-game}{x}' 'has no view "scores"'
[ $fail = 0 ] && echo "All plugin builds passed."
exit $fail
