# Presenting from the HTML player

The HTML player (`tools/texcast -H`) steps through a deck with the arrow keys and clicks.
For giving a talk from the browser, build with the **presenting add-on** instead:

```sh
tools/texcast -P deck.tex   # HTML with the add-on
tools/texcast -N deck.tex   # the same, plus your speaker notes (keep this one to yourself)
```

Before a talk, open the [browser check](https://tonyxtyan.github.io/TeXCast/check/) on the computer you will present from: one click tells you
whether all of this works there ([Browser check](BROWSER-CHECK.md)).

The add-on is opt-in. Without `-P` or `-N` the HTML is exactly the plain player, which has these keys: → Space PgDn and ← PgUp to
step, Home and End, I for dark mode, and E for the explore panel. The keys of guided mode, of loops and of plugins (K, V, L and C) work in
both. The rest needs the add-on.

## Keys

| Key | Does |
| --- | --- |
| → ↓ Space PgDn Enter | next step |
| ← ↑ PgUp Backspace | previous step (Tab and Shift+Tab also step) |
| Shift (or Ctrl, Alt, Cmd) with a move | the same move with no fade |
| Home · End | first slide · last main slide (End again: last backup slide) |
| `[` · `]` | previous · next slide |
| a number, then Enter | go there: `3`, `3.2` (slide 3, step 2), `B1` (first backup) |
| G or O | overview of all slides (zooms out of the slide); arrows and Enter pick one |
| S or D | filmstrip along the bottom |
| B or `.` · W or `,` | black · white screen; any move key brings the slide back |
| F (also F5) | full screen; F5 never reloads the page |
| P | presenter window |
| N | speaker notes on this screen |
| A | fades on or off |
| I | dark mode on or off (by default it follows the device) |
| T · H | progress bar · slide and step number |
| R | reset these views, and the slide's controls to its own values |
| E | the explore panel, on slides with [controls](FIGURES.md#sliders-and-buttons): all of them in a list |
| C | the plugin panel, in decks with plugins ([`PLUGINS.md`](PLUGINS.md)) |
| K · V | play the deck by itself · voiceover, in a build with [`-G`](#captions-and-guided-mode) |
| L | stop or start the loop, in a build with `-L` |
| Esc | closes what is open: a panel, the notes, the overview, a black screen |
| ? | help; clicking a row does what its key does |

Clicks: the right two thirds of the screen step on, the left third steps back. On touch
screens, tap the same way or swipe sideways. Right-click or long-press opens a menu
(Shift or Alt with right-click gives the browser's own menu).

**Remotes.** Keys are read in several ways (`key`, older key names, `code`, `keyCode`), so
most presentation clickers work: page keys, arrow keys, media and volume keys. A held key
moves at most every 0.4 s, so a stuck button does not race through the deck. While you present, the pointer hides
after two seconds, and the screen stays on where the browser allows it.

## Dark mode

The slides follow the device: when it is in dark mode they are drawn inverted, light on dark,
with their hues kept, and they turn back when it turns light. I, the menu, or the dark mode
button where it is shown (see On-screen buttons) override that, both ways; choosing
what the device shows again goes back to following it. The choice is kept in the browser for
TeXCast decks on that site, and an open presenter window follows it. Text size does not change:
the slide is scaled to the window as a whole. This works in every HTML build, with or without
the add-on.

A slide that should never be inverted (a photo, a slide already drawn light on dark) takes
`dark=keep`: `\begin{tcslide}[dark=keep]{..}`, or `\tcSetDark{keep}` for the whole deck.

## On-screen buttons

By default the player shows no buttons over the deck: keys, clickers, clicks, taps and swipes
move it. The only exceptions are Motion and Explore, which show on touch screens on slides that
need them (a figure that follows the device's tilt, a slide with controls). The deck can ask for
buttons, bottom left, shown while the pointer moves or just after a tap:

```latex
\tcSetControls{prev,next}           % in the preamble: a step back and a step on
```

The names are `prev`, `next`, `play` and `voice` (guided mode), `dark`, `motion` and `explore`;
`\tcSetControls{}` shows none at all. `tools/texcast -C prev,next deck.tex` sets them for one
build. Viewers choose for themselves with `?controls=prev,next` (or `none`; `?controls=default`
goes back to the deck's choice), kept in the browser for TeXCast decks on that site, or from the
presenting add-on's menu. Keys work whichever buttons show: I for dark mode, K and V in guided
mode. A looping build (`-L`) always has its Play and Pause button, bottom right.

## Captions and guided mode

```latex
\tcSetCaptions{handout=all}            % handouts: every caption of a slide, in order
\begin{tcslide}[steps=3]{Why the sky is blue}
  \Put[in=figure,align=center]{\tikz\fill[cyan!60!blue!60] (0,0) circle (15mm);}
  \tcCaption{Sunlight holds every colour.}                   % step 1
  \tcCaption{Air scatters blue far more than red.}           % step 2
  \tcCaption[say={So the sky looks blue.}, audio=voice/s3.mp3]{So the sky is blue.}   % step 3
\end{tcslide}
```

`\tcCaption` puts a caption along the bottom of the slide, like a subtitle. A slide's captions
follow each other, one per step: each starts on its own step (`step=` to choose it) and shows
until the next one starts. In handouts and print, which show a slide's final state, the slide
shows its last caption, or all of them in order with `\tcSetCaptions{handout=all}`.
`\tcSetCaptions` also sets `in=` (the region; default the style's `caption` region, else the
bottom of `body`), `align=`, `width=`, `node=` (a box behind the text) and `font=`.

Build with `-G` for **guided mode**:

```sh
tools/texcast -G deck.tex       # or -P -G, with the presenting add-on
```

K (or the Play button, where it is shown) plays the deck by itself: each step stays as long
as its caption takes to read (or `wait=` seconds) and never less than its animations take, a step with neither 4 s, and it stops at
the end. Stepping by hand while it plays goes on from there; K again pauses. The **voiceover**
is off until the viewer turns it on (V, or the Voice button), on every visit. With it on, each
caption is heard when it first shows and the deck waits for it: its recording when it has one
(`audio=`, put in the page), else the browser's own voice reading `say=`, or the caption's text
as it is drawn on the slide. Speaker notes are never read out.

## A deck that plays by itself

For a web page, a kiosk or a front page: the deck starts when it is opened, keeps its own time on each step and, if you like,
starts again at the end. It is guided mode that nobody has to start.

<!-- live -->
```latex
\tcSetGuided{autoplay,repeat}
\begin{tcslide}[steps=3,layout=full,wait={2,1,3}]{Three steps, three times}
  \Put[in=body,align=west]{two seconds}
  \Put[in=body,align=center,from=2]{one second}
  \Put[in=body,align=east,from=3]{three seconds}
\end{tcslide}
```

The list may hold `autoplay`, `repeat` and `wait=<seconds>`. Three places can give it, each over the one before: the deck
(`\tcSetGuided`), one build (`tools/texcast -K autoplay,repeat deck.tex`), and the page's address (`?guided=autoplay,repeat`, or
`?guided=none`), for a deck built with guided mode. The address is not remembered for other decks.

**How long a step stays**, the first of these that it has: its caption's `wait=`, its slide's `wait=` (one number, or one for each
step), the time to read its caption, the time its animations take and a moment more, `wait=` in the list, 4 seconds. It never moves on before its animations are over.

To put it in another page:

```html
<iframe src="intro.html" title="What the deck shows" loading="lazy" allow="fullscreen"
        style="display:block;width:100%;aspect-ratio:16/9;border:0"></iframe>
```

- **Out of sight it waits**: in a hidden tab, or while less than a quarter of it is in view. Then it goes on with the step it was on, and a deck that
  comes into view for the first time starts from the beginning.
- **Reduced motion**: for a viewer who asks for it in the system settings, or with `?motion=off`, the deck stays on its first step. K still plays it.
- **By hand**: a click, a tap or a key steps as always, and the deck plays on from there. K pauses it, once the deck has been clicked. To give viewers a
  button for that, add `\tcSetControls{play}`: it shows while the pointer moves over the deck, or just after a tap.
- **Silent**: the voiceover stays off until the viewer turns it on.
- **The end** is the last main slide. Backup slides are left out.
- `-L` is something else: it repeats each slide's steps at one pace and never leaves the slide. With both, `-L` counts.

A page on the same site can also use `iframe.contentWindow.TeXCast.guide`, with `play()`, `pause()`, `toggle()`, `playing` and `waiting` (playing, but out of sight).

## The morph transition

Objects given the same `morph=` name on two slides in a row glide from one to the other when
the second slide has `transition=morph` (or the deck has `\tcSetTransition{morph}`), as in
Keynote's magic move; the rest of the slide cross-fades. Within a slide, `morph=` versions
already glide from step to step (see `examples/morph`); `examples/guided` does both.

<!-- live -->
```latex
\begin{tcslide}[layout=full]{Before}
  \Put[morph=box,in=body,align=west]{\tikz\fill[tcInk] (0,0) rectangle (40mm,20mm);}
\end{tcslide}
\begin{tcslide}[layout=full,transition=morph]{After}
  \Put[morph=box,in=body,align=north east]{\tikz\fill[tcInk] (0,0) rectangle (16mm,30mm);}   % glides here
\end{tcslide}
```

## Presenter window

P opens a second window with the current step, the next step, your notes for this slide
(the note for the current step is marked), a clock and a timer. The timer starts with the
first move; click it to pause, press R in that window to restart it. `+` and `−` change the
size of the notes. Keys pressed in the presenter window move the slides window.

The two windows belong together: each copy of a deck that you open has a presenter window of its own, and two
copies never move each other. You can reload either window and go on. If you close the slides and open them again, press P
there for a new presenter window; the old one says that it is not connected. The windows talk inside the browser, and nothing goes over
the network. If the window cannot open (pop-ups blocked) or does not connect, the notes open on the main
screen instead.

## Speaker notes

```latex
\begin{tcslide}[steps=2]{Why is the sky blue?}
  \Column{\From{2}{Rayleigh scattering}}
  \tcNote{Start with the question, not the answer.}
  \tcNote[from=2]{Point at the spectrum before saying "Rayleigh".}
\end{tcslide}
```

`\tcNote` (or `\Note` with the `short` option) attaches a note to the slide, shown from
step `from` (default 1). Notes never appear in a PDF or in the manifest. They are written
to `aux/<job>/<job>.texcast-notes.jsonl`, and go into the HTML only with `-N`, so a deck
you publish (built with `-H` or `-P`) never carries them.

## Links

Links in the slides PDF stay clickable in the HTML, with or without `-P`: web and mail
links open in a new tab, links inside the deck (`\hyperlink{why-blue}{..}`, by the slide's name) jump to
that slide, and relative links to other files open in the same tab. A link made
with `\tcDeckLink{../02-next/lesson}{Next lesson}` opens the other deck's PDF from the PDF
and its HTML from the HTML. A link shows only on the steps whose page has it. Reading
links needs the Python package `pypdf`; without it the build warns and the HTML has no
links. Other addresses (`javascript:`, `file:`, absolute paths) are dropped.

## Address options

- `#why-blue.2`: open on that slide and step. With the presenting add-on, `#why-blue`, `#3.2` and `#B1` work too.
- `?static`: start with fades off (with the add-on).
- `?motion=on`, `?motion=off`, `?motion=auto`: animate, or not, whatever the system's
  reduced-motion setting says; `auto` follows the system again. The choice is kept in the
  browser for TeXCast decks on that site, and works without the add-on too. Under reduced
  motion the menu reads "Animations (system: reduce motion)", and A turns animations on and
  reloads at the same step. Help (?) and the position (H) name the setting in force.
  Component scripts that check `matchMedia('(prefers-reduced-motion: reduce)')` get the same
  answer, and can also read `window.TeXCast.motion.reduced`.
- `?controls=prev,next,dark` (any of prev, next, play, voice, dark, motion, explore, or `none`):
  the on-screen buttons; `?controls=default` goes back to the deck's choice.
- `?guided=autoplay,repeat,wait=3`, or `none`: whether the deck [plays by itself](#a-deck-that-plays-by-itself), in a build with
  guided mode. For this address only.
- `?dark=on`, `?dark=off`, `?dark=auto`: dark mode on, off, or following the device again;
  kept in the browser like `?motion`.
- `?invert=on` (older): dark mode for this visit only; `?invert=dark` only does so when
  the system is in dark mode.

## For add-on authors

`player.js` exposes `window.TeXCast.deck` (`slides`, `pos`, `steps(i)`, `show(i, step,
instant)`, `next(instant)`, `prev(instant)`, `find(id)`, and `layersAt(i, step)`, the tweened and morphed layers
to draw over a still of that step) and fires a `texcast:show` event
on every move. An add-on listed in `window.TeXCast.addons` before `player.js` runs can
take over keys and clicks; see `tools/html/present.js`. With the presenting add-on,
`TeXCast.present.tell(message)` sends a message from the slides window to the presenter window and its
live view, or back, where it arrives as a `texcast:addon` event on `window` (`detail` is the message).
