# TeXCast

One LaTeX source, many outputs: slides, handouts, print figures, animated HTML and,
later, accessible web pages. TeXCast is a LaTeX package (not a document class), so it
works on top of Beamer, `article` and the journal classes you already use.

![The TeXCast demo: one slide whose three steps reveal three dots](docs/demo.gif)

The slide above comes from [`examples/demo/demo.tex`](examples/demo/demo.tex), about
twenty lines of LaTeX. The same file builds a three-page slide PDF, a one-page handout
showing the final state, and an HTML player that steps through the animation.

**[Documentation](https://tonyxtyan.github.io/TeXCast/doc/)**, with every command and live examples ·
**[Gallery](https://tonyxtyan.github.io/TeXCast/)** of decks, papers and books built with it ·
**[Check your browser](https://tonyxtyan.github.io/TeXCast/check/)**, one click before a talk, or
**[stress it](https://tonyxtyan.github.io/TeXCast/stress/)** with black holes and confetti

## Status

Early (v0.1.0). The interface will still change; see [ROADMAP.md](ROADMAP.md) for what
comes next and [docs/DECISIONS.md](docs/DECISIONS.md) for why things are the way they are.

## Quick start

You need a recent TeX distribution with LuaLaTeX (LaTeX 2022-11 or newer), `latexmk`
and TikZ. For HTML you also need Python 3 and Poppler (`pdftocairo`, `pdftotext`).

```sh
git clone https://github.com/TonyXTYan/TeXCast.git
cd TeXCast
tools/texcast -m all -H examples/demo/demo.tex   # slides, handout and HTML in examples/demo/build/
```

A minimal slide:

```latex
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\begin{document}
\begin{tcslide}[steps=2]{Hello}
  \Put[in=figure,align=center]{A figure goes here.}
  \Column{\Anim[from=2]{And this appears on step 2.}}
\end{tcslide}
\end{document}
```

To use the package in your own documents without the `tools/texcast` script, put the
`tex/` folder on your `TEXINPUTS` (or copy it into your local `texmf` tree) and build
with `latexmk -lualatex`.

## What is in v0.1

- **Core**: one set of options (`mode`, `style`, `short`), roles (named colours with ink
  and fill shades), a JSON-lines manifest of slides, pages and animations for other tools.
- **Layout**: a 160 × 90 mm canvas with named regions, and `\tcPut` with semantic keys
  (`in`, `align`, `col`, `span`, `width`, `below`/`above`/`left`/`right`) instead of raw offsets.
- **Animation**: steps, and presets `appear`, `only`, `fade`, `highlight`, plus TikZ keys
  `tc from` and `tc only`. Every animation has a final state used in handouts and print.
- **Outputs**: slides, handout and print PDFs through LuaLaTeX; an HTML player built from
  the slide PDF (`tools/html/`).
- **Examples**: [`examples/demo`](examples/demo), a five-slide sample talk in
  [`examples/sample-deck`](examples/sample-deck), and an article that reuses one of
  those slides as a figure in [`examples/sample-article`](examples/sample-article).

## New on main (not yet released)

- **Image sequences**: `\tcFrames[in=figure]{plot-}{1,...,6}` shows `plot-1` to `plot-6`
  one per step in the same place; the last one is the final state.
- **Live embeds**: `\tcEmbed[in=figure,url=sim.html,link=https://example.org/sim.html]{still}`
  shows the still (as a link) in PDFs, and the page itself over the still in the HTML player.
  See [`examples/media`](examples/media).
- **Fit checks**: `\tcPut` now reports content wider or taller than its region, and
  `tools/texcast -S` fails the build when anything does not fit.
- **Tweening**: give key steps and the player moves between them smoothly:
  `\tcPut[in=body, at={2}{x=90,rotate=90}, at={3}{opacity=0.4,duration=2}]{...}` moves
  placed content, and `\tcComponent` puts in a figure drawn by your own script whose
  parameters are tweened, with a still per step in PDFs. `tools/texcast -T 3` adds three
  in-between pages per change to the slides PDF. See [`examples/tween`](examples/tween)
  and decisions 12 to 18 in [`docs/DECISIONS.md`](docs/DECISIONS.md). Component stills
  need Node and `rsvg-convert`.
- **Morphs** ("magic move"): give versions of an object the same name,
  `\tcPut[morph=box, until=1]{..}` and `\tcPut[morph=box, in=column, from=2]{..}`, and the
  HTML player glides one into the next, moving, scaling and cross-fading. PDFs are
  unchanged. See [`examples/morph`](examples/morph).
- **Morph between slides**: `transition=morph` on a slide glides the objects whose
  `morph=` name is also on the slide before, as Keynote's magic move does.
- **Animations and symbol morphs**: `\tcPlay{Write}{formula}`, `\tcPlay[to=b]{TransformMatchingTex}{a}`
  and the rest of [Manim](https://www.manim.community/)'s animations, by the same names, written in the slide's
  `.tex` file; `\tcPut[morph=eq, morph by=symbols, ..]` rearranges a formula symbol by symbol. PDFs show
  each step as it ends. See [`docs/ANIMATIONS.md`](docs/ANIMATIONS.md) for all of them, and
  [`examples/animations`](examples/animations).
- **Captions and guided mode**: `\tcCaption{..}` puts a subtitle-like caption on each step
  (handouts show the last one, or all of them with `\tcSetCaptions{handout=all}`);
  `tools/texcast -G` lets the HTML deck play by itself, with a voiceover the viewer can turn on
  that reads the captions or plays their recordings. See [`examples/guided`](examples/guided).
- **Dark mode**: the HTML player draws the slides light on dark when the device is in dark
  mode; I overrides it, and `dark=keep` leaves a slide as drawn.
- **On-screen buttons**: none by default; `\tcSetControls{prev,next}` (or `-C`, or the
  viewer's `?controls=`) chooses which ones show over the deck.
- **Plugins**: programs that run on a slide and keep running between slides, over a still in
  PDFs: `\tcUsePlugin[server=https://..]{chsh-game}` and `\tcChshJoin`, `\tcChshGame` put a live
  [CHSH Game](https://github.com/TonyXTYan/CHSH-Game) in a talk, from the QR code to the results. Each runs
  sandboxed, and connects only when you press Connect. See [`docs/PLUGINS.md`](docs/PLUGINS.md)
  and [`examples/plugins`](examples/plugins).
- **Presenting from the browser** (opt-in): `tools/texcast -P` adds remote-friendly keys,
  an overview, a presenter window with notes, the current and next steps shown live, a timer, black screen, links and
  more to the HTML; `-N` adds speaker notes written with `\tcNote`. See
  [`docs/PRESENTING.md`](docs/PRESENTING.md).
- **Figures for papers and theses**: `\begin{tcslide}[size={86}{54}]` makes a figure the
  size of a journal column, which prints at that size. `tools/texcast -H paper.tex` builds the
  paper's figures as a deck with HTML where each figure loops by itself (`-L` loops any
  deck's HTML). See [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) and decisions 42 to 44.
- **Web editions of papers, theses and books**: `tools/texcast -W paper.tex` writes
  `paper.html`, a page to read on screen with the PDF beside it: contents, View settings
  (theme, text size, figure size, layout), and each figure live in its place, playing its steps
  and enlarging on a click. REVTeX and other journal classes read as an article (two columns
  where the paper prints in two); `book`, `report` and kaobook read as a book, kaobook with its
  margin notes, margin figures and chapter contents. KOMA-Script,
  memoir and classicthesis work too, with [latexml-oxide](docs/PAPERS.md#choosing-the-converter), the converter it prefers;
  LaTeXML does for the rest. The gallery's book, theses, journal and article are built this way from `examples/`. See decisions 47 and 64.
- **GIFs and videos**: `tools/texcast -A gif,mp4 talk.tex` (or `mov`, `webm`) films the deck as it plays, every transition and animation
  included, for places where HTML cannot go. See [docs/BUILDING.md](docs/BUILDING.md#a-gif-or-a-video) and decision 69.
- **Links between decks**: `\tcDeckLink{../02-next/lesson}{Next lesson}` links to the other
  deck's PDF in the PDF and to its HTML in the HTML, so a series of talks or lessons links
  page to page. Links from the PDF now stay clickable in every HTML build (needs `pypdf`),
  and relative links to other files are kept. See decision 26.
- **Backdrops**: `\tcComponent[in=page, width=160, height=90, behind, ...]{name}` puts a
  live picture behind the title and text, in the HTML player as well as the PDF. See
  [`examples/backdrop`](examples/backdrop) and decision 29.
- **Transitions and carried figures**: `transition=fade|push|zoom|none` per slide in HTML;
  a component with the same `carry=` name on the next slide (any backdrop of the same kind)
  keeps running and glides to its new values. Components can also take drags and the
  device's tilt. Decisions 30 to 32.
- **Controls**: `\tcControl[min=0, max=1, ...]{component}{parameter}` puts a slider or buttons
  into the slide that set a component's parameter live in HTML; E opens an explore panel with
  all of a slide's controls. See the last slide of [`examples/tween`](examples/tween) and
  decision 35.
- **Labels on live figures**: `\tcLabel[anchor=west]{component}{point}{$i^+$}` typesets a label
  with LaTeX and keeps it on a point the component's script reports, in HTML as it moves and in
  PDFs on each step. See the second slide of [`examples/tween`](examples/tween) and decision 39.
- **Motion setting**: `?motion=on|off|auto` in the address animates, or not, whatever the
  system's reduced-motion setting says; it is remembered in the browser. See
  [PRESENTING.md](docs/PRESENTING.md#address-options) and decision 38.

## Example: special relativity, from lessons to a talk

A separate demo uses TeXCast with [SR Kit](https://github.com/TonyXTYan/SRKit), a
special-relativity library, to see what a real course and a real talk need; many of the
features listed above began as gaps it found. The demo's site is
[tonyxtyan.github.io/demo_TeXCast_SRKit](https://tonyxtyan.github.io/demo_TeXCast_SRKit/).

- **[The showcase talk](https://tonyxtyan.github.io/demo_TeXCast_SRKit/showcase/showcase.html)**,
  "How far could you go in one lifetime?" (also as
  [slides](https://tonyxtyan.github.io/demo_TeXCast_SRKit/showcase/showcase.pdf) and a
  [handout](https://tonyxtyan.github.io/demo_TeXCast_SRKit/showcase/showcase-handout.pdf)):
  17 slides over live scenes, from a clock made of light to a 1 g trip past the centre of the
  Galaxy to Andromeda, with the real sky as the ship sees it. It uses backdrops and components
  with tweened parameters, figures carried from slide to slide, transitions, morphing charts,
  sliders and the explore panel, LaTeX labels on moving figures, deck parts, speaker notes and
  the presenter window, and the strict fit check. Its numbers are computed by SR Kit.
- **[Lesson 1, Light and the postulates](https://tonyxtyan.github.io/demo_TeXCast_SRKit/lessons/01-light/lesson.html)**
  ([slides](https://tonyxtyan.github.io/demo_TeXCast_SRKit/lessons/01-light/lesson.pdf),
  [handout](https://tonyxtyan.github.io/demo_TeXCast_SRKit/lessons/01-light/lesson-handout.pdf)):
  a spacetime diagram built up one layer per step, then a boost into the ship's frame as one
  smooth turn, drawn by a component whose speed is tweened. Lessons in the series link to each
  other with `\tcDeckLink`, and later lessons embed panels of SR Kit's Relativistic Navigator
  as components.

## Tests

```sh
l3build check          # unit tests in testfiles/
python3 -I tests/credits_test.py  # everything TeXCast uses is credited (--site DIR: also a built site)
python3 -I tests/docs_test.py  # the guides against the code (--site: also build them and their examples)
sh tests/examples.sh   # builds every example in every mode and checks the results
sh tests/html.sh       # the HTML player with and without the presenting add-on
node tests/tween.test.js  # the tween maths shared by the player and the stills
node tests/motion.test.js # the ?motion= setting
node tests/film.test.js   # the clock and the settings of films (-A)
sh tests/film.sh          # films a deck and measures its pictures (needs Chrome and ffmpeg)
sh tests/compat/run.sh    # TeXCast figures in REVTeX, Optica, thesis classes and kaobook
```

Which journal and thesis classes TeXCast has been tried with, and what works, is in
[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

## Collaborate

If you are building something similar, or want TeXCast to work with a class or tool you
use, please open an issue or start a discussion. Ideas, bug reports and pull requests
are all welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Acknowledgements

We would like to acknowledge and thank:

- the [LaTeX](https://www.latex-project.org/) Project, and Till Tantau and those who carry on [Beamer](https://ctan.org/pkg/beamer) and
  [TikZ](https://ctan.org/pkg/pgf), which set and draw every slide;
- 3Blue1Brown and the Manim Community, for [Manim](https://www.manim.community/), whose animations `\tcPlay` follows, by the same
  names and with some of the same code;
- Robert Penner, for the [easing equations](https://robertpenner.com/easing/), which give some animations their speed curves;
- Deyan Ginev and Bruce Miller, for [latexml-oxide](https://github.com/dginev/latexml-oxide) and
  [LaTeXML](https://math.nist.gov/~BMiller/LaTeXML/), which turn papers and books into HTML;
- Federico Marotta, for [kaobook](https://github.com/fmarotta/kaobook), the model for the margin layout of web editions, and the
  authors of the other thesis and journal classes in the examples;
- the developers of [Poppler](https://poppler.freedesktop.org/), [latexmk](https://ctan.org/pkg/latexmk),
  [librsvg](https://gitlab.gnome.org/GNOME/librsvg) and [Pandoc](https://pandoc.org/), which the build scripts run.

**[Credits](docs/CREDITS.md)** thanks everyone by name, with licences and what is used, adapted or only an inspiration.

## Licence

[LaTeX Project Public License 1.3c](LICENSE). Maintainer: TonyXTYan. A few parts come from other people under their own licences:
[THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
