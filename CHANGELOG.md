# Changelog

All notable changes. Dates are the LaTeX release dates used for rollback.

## Unreleased

New features and fixes; existing documents build and look the same.

- Decks that play by themselves: `\tcSetGuided{autoplay,repeat}`, `tools/texcast -K autoplay,repeat` or `?guided=autoplay,repeat` starts guided mode when the
  page opens and goes round at the end, to sit in another web page. Out of sight it waits, and with reduced motion it does not start. New `wait=` on
  `tcslide`, the seconds for each step, with or without captions. New `tests/autoplay.sh`, `tests/browsers/autoplay.mjs`. Decision 75.
- Fixed: in guided mode, a step on which a caption goes on from the step before moved on after 2.5 s even when its animations took longer.
- Fixed: `?motion=on` and `?motion=off` had no effect in a browser that lets the page store nothing, as some do for a page in a frame.
- Fixed: a word in Manim's licence notice in `tools/html/play.js`, and so in every deck that plays an animation, was garbled.
- The slides window and its presenter window are now a pair: two open copies of a deck each have their own and no longer move each other, and either window
  can be reloaded. New `tools/html/pair.js`, `tests/pair.test.js`, `tests/browsers/present.mjs`. Decision 74.
- The keys that a plugin passes on are checked by the player and act only as moves (and Escape as closing what is open). A black or white screen takes the
  keyboard back from a plugin or an embedded page, so the next key works at once. Decision 74.
- Fixed: of two development branches whose names look alike in an address, such as `a/b` and `a-b`, the site kept the preview of only one. Each branch now has
  an address of its own. Ordinary names keep theirs. New `tests/previews.sh`. Decision 73.
- New: `\tcUseScript{<files>}` loads the scripts that `script=` on `\tcAnim` and `\tcPut` names. Before, only the file of a component could define one. Decision 71.
- Fixed: a number such as `.5`, `5.`, `+5` or `05` (in `at=`, `duration=`, `params=`, `\tcLabel`, `\tcControl`, captions and morphs) stopped the HTML and the
  stills of components. Decision 72.
- Fixed: `mode=handout`, and `\TeXCastMode`, gave a page for each step. They now make the same handout as Beamer's `handout` option, one page a slide. Decision 72.
- Fixed: `\tcEmbed[until=..]` took the still away after that step, but the live page stayed to the end of the slide in HTML. It now goes too.
- New `tests/options.sh` and `tests/browsers/options.mjs` for these four.
- Documentation: every guide compared with the code. New: which keys the plain player has, the files that `-f` and papers write, what cannot
  be combined on one item, what films need, and how to give two values different times on one step. Corrected: `mode=handout`, `script=`, `-T`
  and `\SlideRef` did not do what the guides said. The roadmap separates what is built from what is left, and decisions that a later one
  changed say so.
- Fixed: a build could wait up to 40 minutes for the still of a component that opens with an animation. Chrome is now asked for reduced motion, gets
  a minute for each still (`TEXCAST_CHROME_TIMEOUT`) and one more try, and then the build fails with a message. New `tests/stills.test.js`. Decision 70.
- Fixed: a component whose script cannot run outside a browser was refused ("has neither svg() nor mount()") instead of being drawn in Chrome.
  An error while Chrome draws a component now stops the build and is shown. Before, it was printed in red in the PDF.
- GIFs and videos: `tools/texcast -A gif,mp4,mov,webm` films a deck as it plays, with its slide changes, morphs, played animations and live figures, and
  makes a film of each figure of a paper. Settings choose the steps, size, speed and theme. New `tools/html/film.js`, which also films
  a deck that is already built or on the web, and a Film workflow that does so on GitHub. Decision 69.
- Fixed: a partial build (`-f`) of a slide with `\tcPlay` failed, and one with moving objects lost them in the HTML.
- Fixed: two components on different slides with the same `id=` showed one picture in the PDF, the handout and a paper, that of the last one, and
  their labels sat on its points. The HTML was right. Each now has stills of its own. New `tests/ids.sh`, `tests/browsers/ids.mjs`. Decision 68.
- Fixed: in the HTML, a slide with a `\tcPlay` lost its number and its `transition=`, so a morph or a push into it became a plain fade.
- Stress test: [black holes and confetti](https://tonyxtyan.github.io/TeXCast/stress/) on slides. A merger and a spinning hole are traced ray by ray at a higher and higher
  resolution, and TeXCast's own animations move up to 12800 pieces of confetti, to find how
  much a computer's browser can draw smoothly. New `tools/stress`, `tests/stress.test.js`, `tests/browsers/stress.mjs`. Decision 66.
- `\tcPlay[each,..]{UpdateFromFunc}{..}` (and `UpdateFromAlphaFunc`) moves every part of an object by itself, with formulas in its number `k` of `n` and its place `x`, `y`.
- [Credits](docs/CREDITS.md): whose work TeXCast uses, adapts or takes ideas from, with licences, also on the documentation site, the front page
  and in the README. New `THIRD-PARTY-NOTICES.txt`, and a check that finds a package, program, font or picture with no credit
  (`tests/credits_test.py`). Decision 67.
- Fixed: `tools/html/play.js`, and so every deck that plays an animation, now carries the licence notices of Manim and of Robert Penner's
  easing equations, parts of which it adapts. They were missing.
- Web editions name the program that made them (`<meta name="generator">`).
- Browser check: [one page](https://tonyxtyan.github.io/TeXCast/check/) that tells, with one click, whether everything the HTML does works in the browser
  it is opened in, and how smoothly it moves. The same page runs in Chromium, Firefox and WebKit in the tests. New `tools/check`,
  `tests/browsers/check.mjs`, `docs/BROWSER-CHECK.md`. Decision 65.
- Fixed: a backdrop drawn by `svg()` alone now goes on to the next slide, as one with `mount()` did.
- Fixed: `\tcPut[dark=keep]` keeps its colours in Firefox and in WebKit, Safari's engine, too, so a QR code can be read there in dark mode.
- Web editions (`-W`) use latexml-oxide when it is installed, and LaTeXML otherwise; `TEXCAST_CONVERTER` chooses.
  Theses in KOMA-Script, memoir and classicthesis now become web editions, which LaTeXML could not do. New
  bindings `tools/web/*.rhai`, `tools/pages/latexml-oxide.sh` and `tests/compat/readers.sh`. Decision 64.
- The gallery shows one thesis in KOMA-Script, memoir and classicthesis (`examples/thesis`), and four documents as LaTeXML makes them too, to
  compare. `docs/PAPERS.md` says how to install and choose a converter, and how to teach it a package.
- Fixed: a margin note written for both margins, as all of classicthesis's are, showed twice in a web edition.
- A figure taken more than once in a paper now shows each time in its web edition; it stopped the build before.
- Documentation site: https://tonyxtyan.github.io/TeXCast/doc/, built from the guides in `docs/` with search, copy buttons and
  examples that run in the page. New guides: `docs/GETTING-STARTED.md`, `docs/SLIDES.md`, `docs/FIGURES.md`, `docs/PAPERS.md`,
  `docs/BUILDING.md`, and `docs/COMMANDS.md`, every command and option. The guides' LaTeX is compiled at every build, and
  `tests/docs_test.py` compares the lists with the code. New `tools/pages/docs.py`; building the site now needs pandoc. Decision 63.
- Plugins: programs that run on a slide in the HTML player, over a still that PDFs show.
  `\tcUsePlugin[options]{name}` loads one and `\tcPlugin[view=, session=, keep=, start=, ..]{name}{still}`
  places it (short names `\UsePlugin`, `\Plugin`). A running copy keeps running from slide to slide.
  Each is a folder with a `plugin.json`, found beside the deck, in `TEXCAST_PLUGINS` or in TeXCast's
  `plugins/`, and runs in a sandboxed frame that reaches only the servers the deck names. One that connects
  starts only on a press: on the still, in the panel that C opens, or in the presenter window,
  which also shows it live and, in the speaker's copy (`-N`), has its host controls. New
  `tex/texcast-plugin.sty`, `tools/html/plugins.js`, `docs/PLUGINS.md`. Decisions 54 to 57.
- The CHSH Game plugin (`plugins/chsh-game`): `\tcChshJoin` puts the game's QR code and address on a
  slide, `\tcChshGame` its live results. Example: `examples/plugins`, with a simulated game.
- `\tcPut[dark=keep]` leaves one piece of a slide, such as a QR code, as drawn in dark mode. Decision 58.
- For add-ons: `TeXCast.present.tell(message)` and the `texcast:addon` event pass messages between the
  slides window and the presenter window.
- On-screen buttons are chosen, none by default: `\tcSetControls{prev,next}` (or
  `tools/texcast -C`, `steps2html.py --controls`) picks the buttons the HTML player shows over the
  deck from prev, next (new: a step back and on), play, voice, dark, motion and explore; viewers
  choose with `?controls=` or the presenting add-on's menu, kept in the browser. The dark mode,
  play and voice buttons no longer show unless chosen; Motion and Explore still show where a
  slide needs them unless turned off. Keys work whatever shows. Decision 53.
- Dark mode in the HTML player (every build): when the device is in dark mode the slides are
  drawn inverted with their hues kept; the I key, the presenting add-on's menu and
  `?dark=on|off|auto` override it, kept in the
  browser and followed by an open presenter window. Text size stays fixed. `dark=keep` on a
  slide (or `\tcSetDark{keep}`) leaves it as drawn. `?invert=` still works. A figure in a web
  edition follows the reader's own theme. New `tools/html/theme.js`. Decision 48.
- Captions: `\tcCaption[step=, say=, audio=, wait=]{text}` puts a caption on each step of a
  slide, like a subtitle, each until the next starts. Handouts and print show the last caption,
  or all of them in order with `\tcSetCaptions{handout=all}`; `\tcSetCaptions` also sets the
  region, alignment, width, node and font. Short name `\Caption`. Decision 49.
- Guided mode: `tools/texcast -G` (`steps2html.py --guide`, `tools/html/guide.js`). Play (or K)
  plays the deck by itself, each step as long as its caption takes to read; the voiceover, off
  until the viewer turns it on (Voice or V), reads each caption with the browser's voice (`say=`,
  else the text drawn in the caption's box) or plays its recording (`audio=`, put in the page).
  Decision 50.
- Animations: `\tcPlay[options]{animation}{objects}` (short `\Play`) plays Manim's animations on the
  objects of a slide: creation, fading, growing, transforms, indications, maps of the plane, movement along
  paths, counting numbers, updaters, with its speed curves, lags and speed changes. The HTML player
  draws them glyph by glyph from LaTeX's own page; PDFs and handouts show each step as it ends.
  `\tcSym{name}{..}` names a part of a formula, `\tcDecimal{..}` a number that can count, `hidden`
  on `\tcPut` keeps an object unseen until it is played, `steps=auto` on a slide counts its steps. New
  `tex/texcast-play.sty`, `tools/html/play.js`, `plays.js`, `svgparts.py`; `docs/ANIMATIONS.md` lists
  every animation beside Manim's. Decisions 59, 61 and 62.
- Symbol morphs: `morph by=symbols` on `\tcPut[morph=..]`, or `\tcSetMorph{symbols}` for a deck, glides a
  formula into its next version symbol by symbol, within a slide or between slides. Decision 60.
- Gallery: a new example, `examples/animations`. Tests: `tests/play.test.js`, and new checks in
  `tests/html.sh` and `tests/examples.sh`.
- The morph transition: `transition=morph` on a slide (or `\tcSetTransition{morph}`) glides
  each `morph=` object that has a version on the slide before into its new place, as Keynote's
  magic move; the rest cross-fades. Decision 51.
- Gallery: its slide decks are built from `examples/` with `-P -G` every time the site is
  built, no longer kept as built pages; a new example, `examples/guided`, shows captions, guided
  mode, the morph transition and dark mode. Decision 52. Tests: `tests/player.test.js`, and new
  checks in `tests/html.sh` and `tests/examples.sh`.
- Web editions: `tools/texcast -W` makes a paper, thesis or book (any class but beamer) into
  `FILE.html`, a page to read on screen with `FILE.pdf` beside it. The page has the contents,
  View settings (theme, text size, figures at print size or column width, layout, animated
  figures), and each figure taken with `\tcSlide` in its place: a still of its last step, then
  the live figure from the figure deck, with Play, step and enlarge buttons. LaTeXML turns the
  text into HTML (new bindings `tools/web/texcast.sty.ltxml` and `kaobook.cls.ltxml`);
  `tools/web/edition.py` builds the page. Journal classes read as an article, in two columns
  where the paper prints in two; book classes as a book with chapters in the contents, and
  kaobook with its margin layout (sidenotes, margin notes, margin figures and tables, each
  chapter's margin contents, notes on the left or right). Decision 47.
- Gallery: the book, thesis, journal and article readers and their figure decks are built from
  `examples/` (`kaobook`, `journal`, `thesis`, `sample-article`) every time the site is built
  (`tools/pages/editions.sh`), no longer kept as built pages. kaobook is fetched from its own
  repository at a fixed commit (`tools/pages/kaobook.sh`). Tests: `tests/web.sh`.
- Fixed: a paper loaded with `short` now gets `short` in its figure deck too, so figures that
  use the short names (`\Put`, ...) build there.
- HTML slides carry their text: each step's text, read from the slides PDF with `pdftotext`,
  goes into the slide as text that is never drawn (`.tc-text`). Screen readers read the
  current step (other slides are `aria-hidden`; each slide is a labelled group), and search
  engines and AI agents that read the page find what the slides say. For a layers build the
  text comes from the full slides PDF (`steps2html.py --text`), so moving objects and morph
  versions are included. Speaker notes are never in it. Decks look and play as before. Decision 46.
- The HTML page's title is the deck's own: `--title`, else the PDF's title, else the first line
  of the first slide. Before, `tools/texcast` named the page after the file (`deck`).
- Fixed: the player no longer tries to change the address of a page shown in a frame of its
  own (`srcdoc`), where browsers refuse it.
- Pages site: a page that embeds its PDF download links to the PDF beside it instead (the
  Special Relativity textbook page drops from 1.9 to 1.4 MB), and a page titled only with its
  file name takes its catalogue title (`tools/pages/gallery.py`, `tests/gallery_test.py`). The
  six slide examples in the gallery are rebuilt with their text and titles. A `claude/dev/*`
  branch that changes the gallery publishes it as a preview (`.github/workflows/gallery-preview.yml`).
- Compatibility tests with journal and thesis classes (`tests/compat/`, the Compatibility
  workflow, `docs/COMPATIBILITY.md`): REVTeX 4.2 (PRL, PRA, PRX, preprint), Optica's template,
  classicthesis, memoir, KOMA-Script, `book` and kaobook, with pdfLaTeX and LuaLaTeX.
- `tools/texcast` on a class other than beamer builds print and says that slides, handouts and
  HTML need beamer, instead of stopping at the HTML step; beamer is found when the
  `\documentclass` options run over several lines. Decision 41.
- Figure-sized canvases: `\begin{tcslide}[size={W}{H}]` draws a W × H mm figure, at that size
  in print (scaled down only when wider than the line) and centred on a deck page
  (`deck-size=fit` fills the page). The manifest keeps positions in the figure's millimetres,
  so the HTML player needs no change. Decision 42.
- A paper's figure deck: a print build writes `<job>.texcast-deck.tex` (every figure taken with
  `\tcSlide`), and `tools/texcast -H` on a paper builds it as `<name>-figures.pdf` and looping
  `<name>-figures.html`. New option `deck-preamble=<file>` for the paper's own macros.
  Decision 43.
- Looping HTML: `steps2html --loop` and `tools/texcast -L` add `loop.js`, which plays each
  slide's steps over and over, with a button and the L key to stop it. Decision 44.
- Compatibility preview: the Compatibility workflow keeps the PDFs and HTML as an artifact,
  and on `claude/dev/<name>` branches puts them on the Pages site, unlisted, at `dev/<name>/`.
- Pages site: every deploy, from `main` or a `claude/dev/*` branch, publishes the examples from
  `main` and every current branch preview under `/dev/<name>/`, listed on `/dev/` and in
  `/previews.json` (schema 1). A preview stays until its branch is deleted. Decision 45.
- Presenter window (`-P`): the current and next steps now show the deck live, in frames of its
  own (`?mirror`), so live figures, glides, morphs, transitions, control values and drags show
  there as in the room; the next step stands still. The player tells add-ons of control values
  (`texcast:param`) and drags (`texcast:drag`), and `TeXCast.deck` gains `user`, `setUser` and
  `drag`. Decision 40.
- Labels on live figures: `\tcLabel[anchor=, dx=, dy=, from=, until=]{component}{point}{content}`
  (short `\Label`) typesets a label with LaTeX and keeps it on a point the component reports
  with `anchors()`. The HTML player follows the point every frame; PDFs place it on each step
  from points that `stills.js` writes beside the stills (`<id>-<step>.points.tex`). The
  manifest gains records of kind `"label"`. See the second slide of `examples/tween`.
  Decision 39.
- HTML motion setting: `?motion=on|off|auto` animates, or not, whatever the system's
  reduced-motion setting says, and is remembered in the browser (`texcast:motion`). It applies
  to the player, the presenting add-on, component scripts that check `matchMedia`, and the
  page's CSS. With the add-on, the menu and help show the setting in force, and A under
  reduced motion turns animations on and reloads at the same step. Decision 38.
- HTML slide transitions: the old slide now leaves on top of the new one, so a dark deck no
  longer dips between slides, and its live parts run until it has gone. `transition=` on
  `tcslide` (`fade`, the default, `push`, `zoom`, `none`) and `\tcSetTransition{..}` for the
  deck; going back plays it reversed. PDFs are unchanged. Decision 30.
- Carried components: `carry=<name>` (and `carry time=<s>`) on `\tcComponent` keeps a
  running figure across neighbouring slides; its box moves and its values glide to the new
  slide's. Backdrops of the same kind are carried without a name; `carry=none` stops it.
  The manifest gains `"carry"` and `"carrytime"`, and slide records `"transition"`. Decision 31.
- A component may take drags and the device's tilt: `drag()` and `tilt()` on what its
  `mount()` returns. A Motion button on touch screens turns tilt on (iOS asks once). Decision 32.
- Presenting add-on: the overview zooms out of the slide and into the one chosen; the filmstrip
  shows its thumbnails again (its label update had been overwriting them), and thumbnails are no
  longer lazy-loaded. Decision 33.
- Presenting add-on: the filmstrip slides up and the slide shrinks into place above it; the
  overview's zoom flies the live slide itself into its tile; a mouse wheel scrolls the filmstrip.
  Decision 34.
- Controls: `\tcControl[keys]{<component>}{<parameter>}` (short `\Control`) puts a slider
  (`min=`, `max=`, `by=`, `scale=`, `digits=`, `unit=`) or a row of buttons (`choices=`,
  `labels=`) into the slide, bound to one parameter of a component. In HTML it sets the value
  live and the next step glides it back; PDFs show each step's value. Every slide with controls
  has an explore panel (E, or Explore on touch screens) listing them all, with `panel` ones
  only there. `label above` and `backdrop=` place a label over the control and a panel behind
  it. The manifest gains `"control"` records and slides `data-controls`. Decision 35.
- A tween type `switch`: like `discrete`, but the new value is taken as soon as its change starts,
  for a figure that animates the change itself (such as a chart that morphs). Decision 36.
- A component parameter with no type may be text (`mode=penrose`): it is written to the
  manifest as a string and switches like `discrete`. Before, a word there made the manifest
  invalid. Decision 37.
- `examples/backdrop` has a carried backdrop and a zoom transition.
- `examples/tween` has a slide with controls.
- Fixed: on a slide with build steps and two or more components (or moving objects,
  morphs or embeds), every page after the first used the last one's id, so the PDF showed
  the last component's still in each one's place. Ids now count from the slide's start
  on every page. `tests/html.sh` checks it.
- Fixed: on a slide with a backdrop (`behind`), the PDF drew the backdrop's still over the
  slide's title, credit and meta line. These are now drawn last on such slides.
- `\tcFrames[keys]{prefix}{list}`: a sequence of images, one per build step, in one place
  (new file `texcast-media.sty`).
- `\tcEmbed[keys]{still}`: a live web page over a still. PDFs show the still as a link;
  the HTML player loads the page in a frame while its slide is on screen. The manifest
  gains `{"embed":..}` records with the embed's place on the canvas in mm.
- `tools/texcast -S`: strict mode, fails when any content does not fit.
- `\tcPut` now checks that content placed in a region fits it, and logs a `TeXCast fit:`
  line when it is wider or taller (the PDF is unchanged).
- Fit lines give lengths to 0.1 mm and are no longer cut in two by the log's line length.
- Example `examples/media`, built by `tests/examples.sh` and published on the Pages site.
- Tweening (new file `texcast-tween.sty`, `tools/html/tween.js`): the source holds key
  steps and how each value moves between them; the HTML player moves them smoothly, and
  PDFs show the key steps.
  - `\tcPut[..., at={2}{x=90,rotate=90}, at={3}{x=60,opacity=0.4,ease=linear,duration=2}]`
    moves, turns, scales and fades placed content. Keys: `x`, `y` (mm), `rotate` (degrees),
    `scale`, `opacity`, plus `ease` and `duration` (seconds) for that key step.
  - `\tcComponent[script=wave.js, params={phase=0}, types={colour=color}, at=..]{wave}`
    (`\Component` with `short`): a figure drawn by a script, whose parameters are
    tweened. The HTML player draws it live; PDFs get a still per step made by
    `tools/html/stills.js` (Node, and `rsvg-convert`; Chrome for scripts that only draw
    live). Value types: `number`, `speed` (moves evenly in rapidity), `log`, `color`
    (moves in OKLab), `discrete`.
  - `tools/texcast -T N`: N in-between pages between key steps in the slides PDF, for
    printing a motion or for viewers without the HTML player. Without it, PDFs are as before.
  - The manifest gains `{"tween":..}` records, and `{"layer":..}` records in the HTML build.
  - Example `examples/tween`; `tests/tween.test.js` tests the tween maths.
  - Without Chrome, a still that only draws live is a placeholder with a note; `-S` fails
    when any component still is missing. Scripts that need a browser to load (WebAssembly,
    the page's document) are drawn in Chrome, and such stills are kept when unchanged.

- Presenting add-on for the HTML player, opt-in (`tools/texcast -P`, or
  `steps2html.py --present`; new files `tools/html/present.js`, `present.css`). Without it
  the HTML is the plain player as before. See `docs/PRESENTING.md`.
  - Keys for presentation remotes, held-key limit, no-fade moves with Shift, go to a slide
    by number (`3.2`, `B1`), overview grid, filmstrip, black and white screens, full
    screen, progress bar, position display, help, right-click and long-press menu, touch.
  - Presenter window: current and next step, notes, clock, timer.
  - Links in the slides PDF stay clickable in the HTML (needs `pypdf`).
  - The player exposes `window.TeXCast.deck` and a `texcast:show` event for add-ons.
- `\tcNote[from=k]{text}` (`\Note` with `short`): speaker notes. They never appear in a PDF
  or the manifest; they go to `aux/<job>/<job>.texcast-notes.jsonl`, and into the HTML only
  with `tools/texcast -N`.
- `tests/html.sh`: checks the plain and add-on HTML and that notes stay private.
- Links between decks: `\tcDeckLink{path}{text}` (`\DeckLink` with `short`) links to
  `path.pdf` in the PDF and to `path.html` in the HTML; the manifest gains
  `{"decklink":..}` records.
  - The PDF's links now stay clickable in every HTML build, not only with `-P`, and
    relative links to other files (no scheme, no leading `/`) are kept and open in the same
    tab. Web and mail links still open in a new tab; other addresses are still dropped.
  - The plain player follows `#<slide>.<step>` links and shows each link on its steps.
- With `-P`, the overview and filmstrip show components too: a slide with a component
  carries a small picture of its last step from the slides PDF, stills and all.
- Backdrops: `\tcComponent[..., behind]` draws a component behind the slide's content in
  the HTML player too, for full-bleed live pictures under text. On such a slide the layers
  build makes the pages without the background canvas, the player shows only the current
  step's page over the component, and the slide's background is the canvas colour. PDFs
  are unchanged (put the backdrop first on its slide). The manifest's component record
  gains `"behind":true` and `"background"` (the canvas colour).
- New default region `page`: the whole canvas (0, 0 to 160, 90 mm).
- Example `examples/backdrop`; `tests/html.sh` checks it.

- Morphs ("magic move"): `\tcPut[morph=<name>, morph time=<s>]` marks one version of an
  object; versions with the same name on neighbouring steps glide into each other in the
  HTML player (position and size, with a cross-fade for colour and content), and a version
  without a partner fades in or out. Slides PDFs are unchanged. The manifest gains
  `{"morph":..}` records. Example `examples/morph`, built by `tests/examples.sh` and
  published on the Pages site.
- The presenting add-on's overview, filmstrip and presenter window now show moving objects
  and morph versions (new `TeXCast.deck.layersAt`).

## 0.1.0 (2026-12-13)

First public scaffold.

- Package `texcast` with options `mode`, `style`, `short`, `slides-dir`.
- Core: modes (slides, handout, print), roles, JSON-lines manifest, fit warnings.
- Layout: 160 × 90 mm canvas, named regions, `\tcPut`, `\tcColumn`.
- Animation: `\tcAnim` with presets `appear`, `only`, `fade`, `highlight`; `\tcFrom`,
  `\tcOnly`, `\tcSwap`; TikZ keys `tc from`, `tc only`.
- Slides: `tcslide` environment, deck parts, backup slides, slide references, partial builds.
- Tools: `tools/texcast` build script, HTML player from the slide PDF.
- Examples: demo, sample talk, sample article. Tests: `l3build check`, `tests/examples.sh`.
