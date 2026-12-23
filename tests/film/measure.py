#!/usr/bin/env python3
"""Measure the film of tests/film/film.tex, 640 x 360 at 25 pictures a second with hold=0.4 (tests/film.sh).

    python3 -I measure.py GIF.rgb MP4.rgb ..      (raw rgb24 pictures, from ffmpeg; the GIF is measured, the videos compared with it)

Each picture has to show what is there at its time: how far the push has got, where the box is, how long the bars are.
Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import sys
from pathlib import Path

W, H, DT = 640, 360, 0.04
gif, *videos = (Path(p).read_bytes() for p in sys.argv[1:])
N = len(gif) // (3 * W * H)
fail = 0


def check(name, ok, more=''):
    global fail
    print(f'ok    {name}' if ok else f'FAIL  {name}  {more}')
    fail |= not ok


def row(film, n, y):
    a = 3 * W * (H * n + y)
    line = film[a:a + 3 * W]
    return [tuple(line[i:i + 3]) for i in range(0, 3 * W, 3)]


def bezier(x, x1=.45, y1=0, x2=.2, y2=1):     # the player's curve for slide changes
    lo, hi = 0, 1
    for _ in range(40):
        t = (lo + hi) / 2
        lo, hi = (t, hi) if 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 < x else (lo, t)
    return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3


red = [sum(r > 150 and b < 60 for r, g, b in row(gif, n, 30)) for n in range(N)]
edge = W - red[0]                                        # a pixel or two: LaTeX's rounding at the slide's border
start = next(n for n in range(N) if red[n] < red[0])     # the first picture of the push
check('the red slide stands still first', edge < 5 and start >= 10, red[:start + 1])
want = [max(0, W * (1 - bezier(min(1, k * DT / .7))) - edge) for k in range(1, 19)]
check('the push is where it should be on each picture', all(abs(a - b) <= 2 for a, b in zip(red[start:start + 18], want)),
      [(a, round(b, 1)) for a, b in zip(red[start:start + 18], want)])



def left(line):                                          # where the box begins: a pixel of white at the border is not it
    white = [min(p) > 200 for p in line]
    return next((x for x in range(W - 8) if all(white[x:x + 8])), None)


box = [left(row(gif, n, H // 2)) for n in range(start + 18, N)]
first = next(k for k in range(1, len(box)) if box[k] != box[0])
check('the step stays 0.4 s once the push is over', first + 18 == 19 + 10, first)
want = [box[0] + 480 * min(1, k * DT) for k in range(1, 26)]
check('the box moves evenly for a second', all(b is not None and abs(b - w) <= 2 for b, w in zip(box[first:first + 25], want)),
      list(zip(box[first:first + 25], want)))

bars = start + 18 + first + 25 + 10                      # the box has stopped, and stays 0.4 s
got = [[sum(max(p) < 60 for p in row(gif, n, int(H * y))) for y in (.2, .5, .8)] for n in range(bars, N)]
check('three clocks agree on each picture: frames, CSS animations and timers', len(got) >= 11 and
      all(abs(w - W * (k + 1) / 50) <= 2 for k, ws in enumerate(got) for w in ws), got)
for path, film in zip(sys.argv[2:], videos):
    check(f'the {Path(path).stem} has the same pictures', len(film) == len(gif) and
          all(sum(abs(a - b) for p, q in zip(row(gif, n, y)[::9], row(film, n, y)[::9]) for a, b in zip(p, q)) < 14 * 3 * 72
              for n in range(0, N, 4) for y in (30, 180)), [len(film), len(gif)])
sys.exit(fail)
