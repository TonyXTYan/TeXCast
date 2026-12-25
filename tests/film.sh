#!/bin/sh
# Film tests (tools/texcast -A, tools/html/film.js): a deck whose movements are known is filmed, and the pictures in
# the GIF are measured: every one is where it should be at its time. Then the settings, a paper, and what is said when
# something is missing.      sh tests/film.sh [DIR]     DIR keeps the films
# Needs Chrome or Chromium (CHROME) and ffmpeg besides what the HTML builds need.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
films=${1:-$tmp/films}; mkdir -p "$films"
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
shape() { ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,r_frame_rate -of csv=p=0 "$1"; }

# the deck, in every format in one go
sh "$root/tools/texcast" -A gif,mp4,mov,webm,width=640,hold=0.4 -o "$tmp/a" "$root/tests/film/film.tex" >"$tmp/a.txt" 2>&1 || { cat "$tmp/a.txt"; exit 1; }
sed 's/^/      /' "$tmp/a.txt"
for f in gif mp4 mov webm; do cp "$tmp/a/film.$f" "$films/"; done
if [ "$(shape "$tmp/a/film.gif")" = "gif,640,360,25/1" ]; then ok "the GIF is 640 x 360 at 25 pictures a second"; else bad "the GIF's shape: $(shape "$tmp/a/film.gif")"; fi
if [ "$(shape "$tmp/a/film.mp4")" = "h264,640,360,25/1" ]; then ok "the MP4 has the same shape"; else bad "the MP4's shape: $(shape "$tmp/a/film.mp4")"; fi
if [ "$(shape "$tmp/a/film.mov")" = "h264,640,360,25/1" ]; then ok "the MOV is H.264"; else bad "the MOV's shape: $(shape "$tmp/a/film.mov")"; fi
if [ "$(shape "$tmp/a/film.webm")" = "vp9,640,360,25/1" ]; then ok "the WebM is VP9"; else bad "the WebM's shape: $(shape "$tmp/a/film.webm")"; fi
node "$root/tools/html/film.js" "$tmp/a/film.html" "$films/prores.mov" prores width=640 hold=0.4 >/dev/null
if [ "$(shape "$films/prores.mov")" = "prores,640,360,25/1" ]; then ok "a MOV can be ProRes"; else bad "a MOV can be ProRes: $(shape "$films/prores.mov")"; fi
if grep -q NETSCAPE2.0 "$tmp/a/film.gif"; then ok "the GIF plays over and over"; else bad "the GIF plays over and over"; fi
for f in gif mp4 mov webm; do ffmpeg -v error -i "$tmp/a/film.$f" -f rawvideo -pix_fmt rgb24 "$tmp/$f.rgb"; done
ffmpeg -v error -i "$films/prores.mov" -f rawvideo -pix_fmt rgb24 "$tmp/prores.rgb"
if python3 -I "$root/tests/film/measure.py" "$tmp/gif.rgb" "$tmp/mp4.rgb" "$tmp/mov.rgb" "$tmp/webm.rgb" "$tmp/prores.rgb"; then :; else fail=1; fi
if node "$root/tests/film/plays.js" "$films/film.mp4" "$films/film.mov" "$films/film.webm"; then :; else fail=1; fi

# the same film each time
node "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/again.gif" width=640 hold=0.4 >/dev/null
if cmp -s "$tmp/a/film.gif" "$tmp/again.gif"; then ok "filmed again, the film is the same to the byte"; else bad "filmed again, the film is the same to the byte"
  ffmpeg -v error -i "$tmp/again.gif" -f rawvideo -pix_fmt rgb24 "$tmp/again.rgb"
  python3 -I -c 'import sys; a,b=(open(p,"rb").read() for p in sys.argv[1:]); n=640*360*3
print("      bytes", len(a), len(b)); [print("      picture", i//n, "largest difference", max(abs(x-y) for x,y in zip(a[i:i+n],b[i:i+n]))) for i in range(0,len(a),n) if a[i:i+n]!=b[i:i+n]]' "$tmp/gif.rgb" "$tmp/again.rgb" | head -20; fi

# a deck that would play by itself is stepped by the film all the same
sh "$root/tools/texcast" -K autoplay,repeat,wait=0.2 -A gif,width=640,hold=0.4 -o "$tmp/k" "$root/tests/film/film.tex" >"$tmp/k.txt" 2>&1 || { cat "$tmp/k.txt"; exit 1; }
if cmp -s "$tmp/a/film.gif" "$tmp/k/film.gif"; then ok "a deck that plays by itself gives the same film"; else bad "a deck that plays by itself gives the same film"; fi

# some steps only, in dark mode, at another speed; one film for each slide
node "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/part.gif" steps=blue.2+red width=320 fps=10 hold=0.5 dark=on >/dev/null
if [ "$(shape "$tmp/part.gif")" = "gif,320,180,10/1" ]; then ok "steps, size and speed can be chosen"; else bad "steps, size and speed can be chosen: $(shape "$tmp/part.gif")"; fi
if ffmpeg -v error -i "$tmp/part.gif" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | python3 -I -c 'import sys; d=sys.stdin.buffer.read(); p=d[3*(10*320+10):][:3]; q=d[3*(90*320+260):][:3]
assert p[2]>150 and min(p)>60 and max(q)<30, (p,q)'; then ok "it starts at blue.2 with the box moved, in dark mode"; else bad "it starts at blue.2 with the box moved, in dark mode"; fi
sh "$root/tools/texcast" -A gif,steps=slide-1.2,width=640,hold=0.6 -o "$tmp/d" "$root/examples/morph/morph.tex" >"$tmp/d.txt" 2>&1 || { cat "$tmp/d.txt"; exit 1; }
if [ "$(ffmpeg -v error -i "$tmp/d/morph.gif" -f framemd5 - | grep -v '^#' | sed 's/.*, *//' | sort -u | wc -l)" = 1 ]; then ok "a film that starts at the first slide's step 2 has no move into it"; else bad "a film that starts at the first slide's step 2 has no move into it"; fi
node "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/each.gif" each steps=red+blue.1 width=320 hold=0.1 >/dev/null
if [ -s "$tmp/each-red.gif" ] && [ -s "$tmp/each-blue.gif" ] && [ ! -e "$tmp/each.gif" ]; then ok "each: one film for each slide"; else bad "each: one film for each slide"; fi

# TeXCast's own animations and symbol morphs, two slides of a longer deck, and the presenting add-on left out of the picture
sh "$root/tools/texcast" -P -f square,transform -A gif,hold=0.8 -o "$tmp/b" "$root/examples/animations/animations.tex" >"$tmp/b.txt" 2>&1 || { cat "$tmp/b.txt"; exit 1; }
grep '\.gif' "$tmp/b.txt" | sed 's/^/      /'; cp "$tmp/b/animations-part.gif" "$films/animations.gif"
if python3 -I - "$tmp/b/animations-part.gif" <<'PY'
import hashlib, subprocess, sys
d = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', 'scale=400:225', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], check=True, capture_output=True).stdout
n = 400 * 225
pics = {hashlib.md5(d[i:i + n]).digest() for i in range(0, len(d), n)}
assert len(pics) > 100, len(pics)
PY
then ok "symbol morphs and played animations move in the film"; else bad "symbol morphs and played animations move in the film"; fi

# a paper: a film of each of its figures
sh "$root/tools/texcast" -A gif,width=480,hold=0.3 -o "$tmp/c" "$root/examples/sample-article/article.tex" >"$tmp/c.txt" 2>&1 || { cat "$tmp/c.txt"; exit 1; }
if [ "$(ls "$tmp/c" | grep -c '^article-figures-.*\.gif$')" = "$(grep -c '^\\tcSlide{' "$tmp/c/aux/article/article.texcast-deck.tex")" ]; then ok "a paper gives a film of each figure"; else bad "a paper gives a film of each figure"; ls "$tmp/c"; fi

# what is said when it cannot be done
says() { # name, words, command..
  _n=$1 _w=$2; shift 2
  if "$@" >"$tmp/say.txt" 2>&1; then bad "$_n: it should have failed"; elif grep -q -- "$_w" "$tmp/say.txt"; then ok "$_n"; else bad "$_n: $(cat "$tmp/say.txt")"; fi; }
says "an unknown slide is named, with those there are" 'no slide "green".*red, blue, bars' node "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/x.gif" steps=green
echo '<p>hello</p>' >"$tmp/page.html"
says "a page that is no deck is told" "is not an HTML deck" node "$root/tools/html/film.js" "$tmp/page.html" "$tmp/x.gif"
says "a format that there is not is told" "takes any of gif, mp4, mov, webm" sh "$root/tools/texcast" -A avi "$root/tests/film/film.tex"
mkdir "$tmp/bin"; ln -s "$(command -v sh)" "$tmp/bin/sh"
[ -d "/Applications/Google Chrome.app" ] || says "prores without a MOV is told" "prores is for a MOV" node "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/x.mp4" prores
says "no Chrome: what to install is told" "needs Chrome or Chromium" env -u CHROME PATH="$tmp/bin" "$(command -v node)" "$root/tools/html/film.js" "$tmp/a/film.html" "$tmp/x.gif"
exit $fail
