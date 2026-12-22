# Browser check

**[Check a browser](https://tonyxtyan.github.io/TeXCast/check/)**: one click tells you whether TeXCast's slides and web editions
work in the browser you open it in, and how smoothly they move. Try it on the lecture room's computer before the talk.

It plays a small deck and a small web page, built like your own, and measures what the browser shows: where things
are, how they move, what colour they have. It takes about half a minute and sends nothing anywhere.

## Reading the result

| It says | Meaning |
|---|---|
| Works | tried here, and it did what it should |
| Does not work | tried here, and it did not. The list at the top says what that means for a talk |
| Limited | something a talk can do without is missing, such as a voice to read captions |
| Not tested | it could not be tried, and the line under it says why. It is never counted as working |

Full screen, the presenter window and sound need a press in most browsers. The check tries them with the one press you
give it. If the browser wants another, the heading says how many things are left to try, and each has a **Try it** button.

The table of frames shows how smoothly three scenes ran. "Smooth" is as many frames as the screen shows, up to 60 a second, and no
long wait; "slow" is under 24. A slow result is never a failure: it changes with the battery and with what else is open.

**Copy the results** gives you the list as text, with the browser's name, for a note or a bug report.

## The stress test

**[Run the stress test](https://tonyxtyan.github.io/TeXCast/stress/)** to find how much a computer can draw. Two black holes merge on a
slide, and the resolution goes up until the picture no longer moves smoothly. It takes about a minute, and the fan may start.

| Part | What it stands for |
|---|---|
| The merger, drawn by the graphics card | a figure in WebGL: one light ray for each pixel |
| The merger, drawn by the processor | the same sums in plain JavaScript, on a canvas |
| Its gravitational wave, in dots | a figure that redraws its shapes with `svg()` for every frame, as most figures do |

"Smooth" is at least nine in ten of the frames that the screen shows, up to 60 a second. "Usable" is 27 a second or more, about a film's. The page also says
which resolution fills this screen, so you can tell whether a heavy figure can. **Hold it for a minute** keeps the
heaviest smooth size running, because a laptop that heats up slows down, and a talk is longer than a minute.

Each ray is a light path traced back through curved spacetime. After the merger that is Schwarzschild's metric exactly, and
`tests/stress.test.js` compares the bending of light and the size of the shadow with it. While there are two holes, their
metrics are added, which is an approximation and not a solution of Einstein's equations. The holes do not spin.

## What it cannot tell

- whether you can hear a voiceover: sound is tried silently
- whether a plugin will reach its server from the room's network: open your own deck and press Connect
- how the projector looks

## In automatic tests

The page is built by `tools/check/build.sh DEST`, and any web server can serve it. For scripts, `window.TeXCastCheck` has `state` (`ready`,
`running` or `done`), `results` (each with an `id`, a `status` of `pass`, `fail`, `limited` or `untested`, and a `note`), `speed` and `summary`.

`tests/browsers/check.mjs` opens the page in Chromium, Firefox and WebKit, presses the button and reads the result.
TeXCast's own tests run it on every change to the player. They also run it in browsers with something broken on purpose, to see that the check
notices. WebKit there is the engine of Safari, but not Safari itself, so open the page in Safari too.

The stress test is built by `tools/stress/build.sh DEST`, and `tests/browsers/stress.mjs` runs it. The tests ask that it works, never how
fast it is. `window.TeXCastStress` has `state`, `scenes` (each with its `levels`, and `smooth` and `usable`, the largest sizes that were), `display`, `screen` and `held`.

To check a new feature, give it a slide in `tools/check/deck/check.tex` and an entry in `tools/check/check.js`.
