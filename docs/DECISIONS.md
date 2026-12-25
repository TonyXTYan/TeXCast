# Design decisions

Short records of technical choices and the reasons for them. New decisions go at the end. An old one stays as it was written; a note
under its title says when a later one changed it.

## 1. LaTeX as the source format, not Typst

LaTeX is a long-lived community project with many independent implementations and
maintainers, and journals and arXiv expect it. Typst is promising, but its development
depends heavily on one company. TeXCast aims to last as long as the documents written
with it, so it builds on LaTeX.

## 2. A package, never a document class

Talks, papers and theses already use classes (Beamer, REVTeX, book classes). A package
can sit on top of any of them, so one slide can be reused as a paper figure. TeXCast
prefixes all internal names (`texcast@`, `tc`) and uses LaTeX's official hooks.

## 3. HTML through latexml-oxide

> **Superseded** by decisions 47 and 64: web editions have bindings, and take latexml-oxide or LaTeXML. The slide player is still made from the PDF.

LaTeXML turns LaTeX into HTML with MathML and keeps the source of each formula.
latexml-oxide (the Rust port, 0.8.0 tested) converts the sample article, including the
TeXCast package and TikZ, without a separate binding, in about 20 seconds. TeXCast will
add a binding for the parts it cannot read directly, reading the same configuration as
the PDF route. Until then, `tools/html/` builds an HTML player from the slide PDF.

## 4. LPPL 1.3c

The LaTeX Project Public License is the usual licence for LaTeX packages and is what
CTAN and TeX distributions expect. It lets anyone use and change the package while
keeping a clear line between the maintained version and modified copies.

## 5. Semantic layout keys instead of raw offsets

> **As built**, the values are TikZ's names, `align=north west`, and `below=` takes the `id=` of another item.

Moving things with offsets (`xshift=3.2mm`) breaks as soon as text or a font changes,
and is hard for a person or a tool to edit later. TeXCast places content by region,
alignment, columns and relation to other items (`in=figure`, `align=top left`,
`col=2/3`, `below=title`), and reports when content does not fit.

## 6. Semver, LaTeX rollback and regression tests

Patch releases fix bugs, minor releases add features, and only a major release may
change how an existing document looks. Each release is dated with `\DeclareRelease`,
so a document can ask for an older version with `\usepackage{texcast}[=2026-12-13]`.
Regression tests and example builds must pass before every release.

## 7. GitHub Pages through GitHub Actions

The demo and sample talk are built from source by CI and published with GitHub
Actions as the Pages source, so the published pages always match the code.

## 8. Image sequences pick files by a list, not a pattern

`\tcFrames{prefix}{list}` builds each file name as prefix + item, with the list written
the way TikZ's `\foreach` reads it (`a,b,c` or `1,...,6`). A pattern with a placeholder
(`plot-#1`) cannot be typed inside a LaTeX argument, and a plain count cannot name files
like `a`, `b`, `c`. Each image is a `\tcPut` with the `only` preset on its own step, so
images take no space when hidden; the last image stays, so handouts and print show it.

## 9. Live embeds: a still in PDFs, the page in HTML

A PDF cannot run a web page, so `\tcEmbed` always has a still, and PDFs link the still
to the page (`link=`, so the HTML can use a relative `url=`). The HTML player loads the
page in a frame over the still only while its slide is on screen and removes it when the
slide is left: a page that animates never runs in the background, at the cost of
restarting when the slide is shown again. With `until=` it is removed after that step, as
its still is. The frame has no sandbox, because an embed is
a page the author chose, like a link, and many interactive pages need scripts and their
own storage. The embed's place is written to the manifest in canvas millimetres, so the
player needs no knowledge of the layout. Keys typed inside an embed go to the page;
clicking outside it steps the slides on.

## 10. Strict fit check is a build option

Content that does not fit is logged (`TeXCast fit:`), and by default the build goes on,
so a draft always builds. `tools/texcast -S` turns those lines into a failed build, for
CI and for finished decks. It is a build option rather than a package option so the same
source builds both ways.

## 11. `\tcPut` checks fit only where it places by region

Content placed in a region or grid cell is measured, and a `TeXCast fit:` line is logged
when it is wider or taller than that box, with 0.1 mm of slack for rounding. Content placed
next to another item (`below=` and friends) is not checked, because its box is the other
item's neighbourhood, not a region. The check only logs, so existing documents still build
and look the same; `-S` makes it fail a build.

## 12. Tweening stores key steps, not frames

A slide holds only its key steps and how each value moves between them
(`at={<step>}{name=value, ..., ease=, duration=}`). Storing every frame does not scale:
values can be large (a whole sky, a boost) and motions long. The HTML player computes the
in-between values when it plays; PDFs show the key steps, because a PDF page cannot move.
A value holds at its latest key and moves only on the step where its next key is reached,
so a key step is always an exact, printable state.

## 13. How long a change takes, and easing

> **Changed since:** going back one step glides as well, and played animations run backwards (decision 62).

The change into step s lasts as long as the longest `duration` of any key on that step on
the slide (default 1 s), so everything on a slide arrives together or earlier, never
later. A key with a shorter duration finishes early. There are four easings, `linear`,
`ease-in`, `ease-out` and `ease-in-out` (cubic, the default): enough for talks, and each
has a closed form that LaTeX and JavaScript compute the same way. Stepping forward one step
plays the change; jumping, going back, changing slide or a reader who asked for reduced
motion (`prefers-reduced-motion`) shows the end state at once.

## 14. Value types

Each tweened value has a type, which says how it moves:

- `number`: a straight line (positions, angles in degrees, sizes). Positions move per
  coordinate.
- `speed`: a speed as a fraction of c, moved evenly in rapidity, so a boost from 0 to 0.9c
  turns at a steady rate rather than rushing at the end, and never reaches c.
- `log`: a positive number moved evenly in its logarithm, for scales and distances that span
  orders of magnitude.
- `color`: six hex digits, moved in OKLab, where the middle of a change looks halfway
  between its ends (sRGB mixes go grey or dark).
- `discrete`: anything that cannot be mixed (text, flags, choices) switches when the change
  has finished. A type that cannot be interpolated is never guessed at.

A value with no starting value takes its first key's value.

## 15. Moving placed content

`\tcPut` takes `at=` keys for `x`, `y` (mm from where it was placed), `rotate` (degrees,
anticlockwise), `scale` and `opacity`. It turns and scales about its alignment point, so
`align=center` spins in place. In PDFs it is drawn at each key step's values; opacity is set
on the content rather than through a transparency group, which has no size inside the
slide's overlay picture. In the HTML build the object is left off the slide pages and drawn
alone on a page of its own, which the player puts over the slide as a layer and moves with
CSS transforms, so the motion is smooth at any frame rate and the text stays sharp.

## 16. Components: a figure drawn by the author's script

`\tcComponent[script=..., width=, height=, params={..}, types={..}, at=..]{name}` places a
figure drawn by a plain script that registers `TeXCast.component(name, {svg, mount})`:
`svg(params, box)` returns an SVG string, `mount(el, params, box)` draws into an element
and returns `{update, destroy}`; `box` is the size in mm. TeXCast tweens the parameters and
calls the script; it knows nothing about what is drawn, so subject-specific figures (sky
views, light cones, plots) live in their own libraries. The HTML player inlines the script,
mounts the component while its slide is on screen and destroys it when the slide is left,
like embeds (decision 9). The component is placed by `\tcPut`, so it takes every layout key.

## 17. Component stills for PDFs

PDFs get one still per key step, made by the same script and the same tween code
(`tools/html/tween.js`), so a still is exactly what the player shows at that step.
`tools/html/stills.js` runs `svg()` in Node and converts it with `rsvg-convert`; a script
with only `mount()`, or one that needs a browser to load at all (it fails in Node, as a script
built on WebAssembly or the page's document does), is drawn by headless Chrome, when one is
installed; such a still is remade only when its scripts, size or values change, and a
component that fails there shows its error in the still rather than a blank box. Stills are made
between LaTeX runs and kept when unchanged, so rebuilding is quick. When a still is missing
(no Node yet, or a first run), the PDF shows a labelled placeholder and the log has a
`TeXCast component:` line, so a draft always builds. A script that draws only live, on a
machine without Chrome, also gives a placeholder and a note, not a failed build; strict mode
(`-S`) fails on any `TeXCast component:` line, so a release build can insist on every still.

## 18. In-between pages are a build option

`tools/texcast -T N` puts N pages between key steps in the slides PDF, sampled with the
same timing and easings, for printing a motion or for a viewer without the HTML player.
Only values that tween move on those pages; everything else stays at the step before. It
applies to the slides PDF only: handouts and print show the final state, and the HTML
player tweens itself. Without `-T`, every existing document builds as before.

## 19. Presenting features are an opt-in add-on, in their own files

Features for giving a talk from the browser (remote keys, overview, presenter window,
black screen and so on) live in `tools/html/present.js` and `present.css`, and go into the
HTML only with `-P` (`steps2html.py --present`). Without it the HTML is the plain player.
Keeping them out of `player.js` keeps the plain player small and easy to read, and lets a
page that should only step through a deck (a figure on a website, a handout) stay simple.
The player gives add-ons one small interface, `window.TeXCast.deck` and a `texcast:show`
event, and an add-on named in `TeXCast.addons` takes over keys and clicks so two key
handlers never run at once.

## 20. Speaker notes stay out of every public output

`\tcNote` writes to its own file in `aux/`, not to the manifest, so the PDF, the manifest
and the output folder never carry notes, and the Pages build (which removes `aux/`) cannot
publish them. They go into the HTML only with `-N`, a separate switch from `-P`, so the
usual build for sharing a talk (`-P`) has the presenting features without the notes.
`tests/html.sh` checks all of this.

## 21. Links come from the PDF's own link annotations

> **Widened** by decision 26: every HTML build has the links, and relative links to other files are kept.

The HTML is made of page images, so links would be lost. With the add-on on, the build
reads each page's link annotations (with `pypdf`, optional) and puts a transparent link
over the same place, shown on the steps whose pages carry it. Reading the PDF, rather than
asking authors for new commands, means `\href`, `\hyperlink` and slide references just
work. Only `http`, `https` and `mailto` addresses are kept, so a link cannot run script or
open a local file; links inside the deck become `#<slide>.<step>`.

## 22. Overview and filmstrip reuse the step images

The overview grid and filmstrip show each slide's last step using the step images
already in the page, scaled by the browser, rather than making separate thumbnail files at
build time. The HTML stays one file and the build stays as fast as before.

## 23. The presenter window talks through the browser, not a server

> **Changed** by decision 74: the two windows are paired by an id, and `postMessage` comes first.

The presenter window is the same HTML file opened with `?presenter`. It talks to the
slides window through `BroadcastChannel`, falling back to `postMessage` with its opener,
so it also works from a file opened from disk. There is no server and nothing leaves the
computer. If it cannot open or connect, the notes open on the main screen.

## 24. Remotes: read every key field, and limit held keys

Presentation clickers send different keys (page keys, arrows, media or volume keys), and
some browsers fill in only older key fields. The add-on reads `key`, older key names,
`code` and `keyCode`. A held key moves at most every 0.4 s, so a stuck button or a long
press cannot run through the deck. F5, which many clickers send to start a slideshow, goes
full screen and never reloads.

## 25. Per-object motion stays with tweening

> **Partly superseded** by decision 27, which adds morphs, matched by name.

An earlier talk player these features were first written for also morphed individual
objects between steps by comparing the SVG of each page. TeXCast already moves objects
through tweening (decisions 15 to 18), where the source says what moves, so the add-on
does not add a second, guessed motion system. Whole-step fades and tween glides are both
turned off by the add-on's no-fade mode (A) and by Shift with a move.

## 26. Links between decks

A series of decks (lessons, a talk in parts) needs a "next" link at the end that works in
both outputs. `\tcDeckLink{path}{text}` takes the other deck's path without an extension:
the PDF links to `path.pdf`, and the HTML build, which reads the path from the manifest,
links to `path.html`. Only links made this way are switched to HTML, so a link to some
other PDF (a paper, a data sheet) still opens that PDF. The path is relative to the deck's
output, so the decks must sit side by side as they will be published.

This widens decision 21 in two ways. Links are now kept in every HTML build, not only
with the presenting add-on, because following a link is reading, not presenting; the
plain player shows each link on its steps and follows links inside the deck. And relative
links to other files are kept and open in the same tab: a plain relative path with no
scheme, no leading `/` and no backslash or quotes, so it cannot run script or reach
outside the site any more than a link on the same page could. `http`, `https` and `mailto`
links are kept as before; anything else is still dropped.

## 27. Morphs match versions by name, not by comparing drawings

`\tcPut[morph=<name>]` marks one version of an object; versions with the same name on
neighbouring steps glide into each other in the HTML player ("magic move"). The player
these presenting features came from instead guessed pairs by comparing the SVG of each
page, which needed size and distance thresholds and still paired the wrong pieces in big
re-layouts. Naming the object makes the match exact and keeps it in the source, like
tweening (decision 25). Versions are layers, as moving objects are (decision 15): each is
drawn alone on a page of the layers build, so the glide is a CSS transform and text stays
sharp. The new version starts at the old one's centre and size (a uniform scale, so text
that changes length is not squashed) and the two cross-fade, the new one coming in over
the first half and the old one leaving over the second, so the object never looks faint.
A name with no version on the step before or after fades in or out. Colour and content
changes show through the cross-fade; rotation is left to `at=`. The glide runs one step
forward or back; jumps, slide changes, Shift and the presenting add-on's no-fade mode are
instant. Slides PDFs are exactly what they would be without `morph=` (checked by
`tests/html.sh`); handouts and print show the final state.

## 28. Still pictures include the layers

> **Partly superseded** by decision 40: the presenter window now shows components live.

Overview tiles, the filmstrip and the presenter window show a slide at a step. With
moving objects and morph versions drawn as layers, a step's page alone misses them, so
the player gives add-ons `TeXCast.deck.layersAt(slide, step)`, the layers shown there
and where, and the add-on draws them over the page. Components (decision 16) are drawn
live by their scripts, so their box would be empty there. For the overview and filmstrip,
a slide with a component carries a small JPEG of its last step taken from the slides PDF,
where the component's still is drawn (`data-thumb`, made only with `-P`). The presenter
window's step views still show the empty box.

## 29. Backdrops: the pages go see-through, not the component under them

A live picture behind text (a sky, a field, a moving diagram under its own derivation)
needs the component under the slide's pages, but the player puts components over the page
images, because a page is opaque: it carries the canvas colour. The `behind` key turns
this round for one slide. In the layers build (the HTML), that slide's pages are made
without the background canvas and the style's backdrop, so they are transparent outside
the content, and the component is put first in the slide, under them. The slide gets the
canvas colour as its own background, so the result looks like the PDF.

On such a slide the player shows only the current step's page, not every page up to it:
see-through pages laid on top of each other would draw the same text several times.
Stepping cross-fades the two pages, the old one fading out a little after the new one
fades in, so unchanged text barely dims. Which slides have a backdrop is read from the
`.aux` file of the run before, like other cross-references; tools/texcast runs LaTeX
until the `.aux` file settles. PDFs are not touched: there the component's still is drawn
where it stands in the source, so a backdrop goes first on its slide. A default region
`page` (the whole canvas) comes with it, so a backdrop needs no region of its own.


## 30. Slide transitions: the old slide leaves over the new one

Slides used to swap with a short cross-fade in which both slides were half transparent,
so a dark deck dipped to the page colour between slides, and a live component was removed
the moment its slide was left. Now the new slide is shown at once, underneath, and the old
one leaves on top of it: it fades out (`fade`, the default), slides away while the new one
slides in (`push`), or grows and fades while the new one settles from a little smaller
(`zoom`); `none` cuts. The old slide's live components and embeds keep running until it
has gone. The transition belongs to the slide moved to (`\begin{tcslide}[transition=..]`,
or `\tcSetTransition` for the deck), and going back plays the left slide's, reversed, as in
most presentation programs. Jumps, the no-fade keys, `?static` and reduced motion cut.
PDFs are unchanged: PDF viewers' own page transitions differ too much from one to another
to rely on.

## 31. Carried components: one running figure across slides

A talk often keeps one picture and changes what it shows: the same sky at another speed,
the same diagram with another curve. Drawing it fresh on each slide restarts its animation
and flashes. So a component can be carried: when the slide moved to has a component of the
same kind with the same carry name, the running one is handed over instead of being
destroyed and mounted again. It moves to its new box (a CSS transition) and its values
glide from where they were to the new slide's, each by its own type (rapidity for speeds,
OKLab for colours; discrete values switch at once, so a script can fade between modes
itself), over `carry time` seconds (default 1.2). Backdrops (`behind`) of the same kind
are carried without a name, because a backdrop is the setting and a new one of the same
kind is nearly always meant as the same place; `carry=none` stops it. While something is
carried, the slides cross-fade whatever their transition, since a push or zoom would move
the carried figure with its slide. Only neighbouring moves carry: a jump redraws.

## 32. Figures that take a drag or the device's tilt

Interactive figures used to stop at clicks: a click on a component does not step on.
A component's `mount()` can now also return `drag()` and `tilt()`. The player sends a drag
that starts on the component to it, as moves in fractions of its size, also for a
backdrop under the slide's pages, and such a drag never steps on (also not as a swipe on a
touch screen; a tap still does). The slide gets `touch-action: none` so the browser does
not scroll instead. For tilt, a Motion button shows on touch screens on slides with such a
figure. The readings start only after a tap on it, because iOS asks the user then and only
then (`DeviceOrientationEvent.requestPermission` needs a tap), because a presenter holding a
phone does not want the slide to move by surprise, and because the same button turns them
off. Readings go to the figure as the browser gives them (alpha, beta, gamma, and the
screen's rotation); what they mean is the figure's business.

## 33. The overview zooms; thumbnails load at once

Opening the overview (G) now zooms out of the slide on screen into its tile, and choosing a
tile zooms back into that slide, as in Keynote and PowerPoint: one moving tile shows where
you are. It is the tile's picture that moves (Web Animations), so it costs nothing while
the grid is still. The filmstrip had lost its thumbnails: since thumbnails became a
picture wrapped in a span (decision 29's components), the strip's label update wrote the
slide's name into the first span it found, which was the picture. Labels now carry their own
class (`lb`), and the overview's fade uses it too, so the tile that flies is never faded.
Thumbnails are also no longer lazy-loaded: they are data URLs already in the page, and lazy
images in a horizontally scrolled strip may not load in every browser.

## 34. The filmstrip glides; the overview flies the live slide

The filmstrip (S) slides up from the bottom while the slide moves and shrinks into its place
above it, and slides away again on close. The overview's zoom
now flies the slide itself, still running, into its tile (lifted above the grid), with the
other tiles settling from 94 % around it; the slide and the tile's picture cross over in the
last 30 % (the first 30 % on the way back). Moving the slide, not a picture of it, keeps live
components moving during the zoom, and it is a transform and opacity only, so nothing is laid
out again each frame. The current filmstrip frame is brought to the middle by scrolling the
strip alone, so the page never scrolls; a mouse wheel scrolls the strip sideways. Both are off
with animations off (A) or reduced motion.

## 35. Controls belong to the slide; the explore panel is extra

`\tcControl` binds a slider or a row of buttons to one parameter of a component. The control
is drawn as part of the slide, in its colours and at its place (any `\tcPut` placement),
rather than in a floating panel, so a deck can be designed around it and it reads as part of
the figure. The label is set by TeX in both builds, so it has the slide's font; in a layers
build the track and knob are left to the player (its value changes), in PDFs TeX draws them at
the parameter's value on that page, so handouts show each step as it starts.

Moving a control lays its value over the step's (`st.user`) without touching the key steps.
The next step, R or Reset moves the value back to the step's own over 0.6 s, so the talk's
story is always one key press away. Sliders map their travel by the parameter's type unless
`scale=` says otherwise: a `speed` moves evenly in rapidity and a `log` evenly in its logarithm,
the same rules the tweens use, so equal travel is an equal change in what the type measures.

Every slide with controls also gets an explore panel (E, or an Explore button on touch screens)
that lists all its controls in plain form; `panel` controls appear only there, for settings a
speaker may want without cluttering the slide. A click on a control never steps the deck. A
slider reached with Tab keeps the arrow keys while it has focus; after a drag it lets go of
focus, and Page Up and Page Down always step the deck, so a presentation clicker keeps working
after someone has touched a slider. The label is a node in the control's own little picture,
because the control is built inside the slide's picture, where loose text is set in TikZ's null
font and vanishes. `backdrop=<colour>` draws a rounded panel behind a control that sits over a busy
picture; it is part of the control's own drawing, not padding on its node, so the box the player
positions its live control over stays the box TeX drew.

## 36. A value that switches as its change starts

`discrete` values switch when their change has finished, which suits a caption that should
change once a picture has moved. Some figures animate a change themselves: a chart that
morphs from one set of coordinates to another, or a mode that cross-fades. For those, waiting
until the step's other values have moved (or giving the key a tiny duration so it finishes
first) delays the figure's own animation. The type `switch` is the same as `discrete` except
that it takes the new value as soon as the change starts. It is not eased, and a control or a
carried figure treats it as `discrete`. The step's duration still applies to its other keys.

## 37. Text parameters need no type

A component's parameters may be words as well as numbers: a mode, a chart's name, a caption.
A parameter given no type was written to the manifest as a number, so a word there made the
manifest invalid and the build stopped. Now a parameter with no type whose starting value or
keys are not all plain decimal numbers is text: it is written as a string and switches like
`discrete`. Parameters that are numbers, or that have a type, are unchanged, so existing
documents build the same. Give `types={name=switch}` to change a word as its step starts.

## 38. Motion can be turned on or off over the system's setting

The player honours the system's reduced-motion setting: fades, glides, morphs and slide
transitions are cut. A speaker whose laptop has Reduce Motion on for everyday use then gets
a deck with no animation, and the system setting is the only way back. So every HTML build
now starts with a small script (`motion.js`) that reads `?motion=on`, `off` or `auto` from
the address, keeps the choice in the browser (localStorage key `texcast:motion`, shared by
TeXCast decks on one site) and takes the parameter back out of the address. While a choice
is set, every check of `prefers-reduced-motion` gives that answer: `matchMedia`, which the
player, the presenting add-on and component scripts call, and the page's own CSS `@media`
rules, which are rewritten in place. One switch at the start covers all of them, including
component scripts that check the setting themselves, so none needs to know about it. With
nothing set, nothing is changed, so existing decks behave as before. With the presenting
add-on, the menu and help name the setting in force (for example "Animations (system: reduce
motion)"), and A under reduced motion saves "on" and reloads at the same step, since parts
of the player read the setting once at load. Embedded pages (iframes) are separate pages
and keep the system setting.

## 39. Labels typeset by LaTeX ride on a component's points

A live figure often needs words on it: names of points, a formula beside a curve. Drawn by
the script, they don't look like the rest of the slide (another font, no maths); put with
`\tcPut`, they stay where they were put while the figure moves under them.
`\tcLabel[anchor=, dx=, dy=, from=, until=]{<component>}{<point>}{<content>}` typesets the
content with LaTeX and puts it on a point that the component reports. A component reports its
points with `anchors()` on what `mount()` returns (or `anchors(params, box)` beside `svg()`):
`{name: [x, y, opacity]}` in mm from its lower left corner, y up, the same units as its box.
The component knows where its points are; LaTeX knows how the words look. Neither has to
know the other's work.

In the HTML the label is a layer image (made like a moving object's, from a page of its own in
the layers build), and the player reads the points every frame while the slide shows, so the
label follows its point through tweens, carried glides and the component's own animation. A
point with opacity 0, or one the component doesn't report, hides the label, so a figure can
fade its labels in and out as its picture changes. In PDFs, stills.js asks the component for
its points with each still and writes them beside it (`<id>-<step>.points.tex`); LaTeX puts the
label there on each step. A missing point is reported like a missing still ("TeXCast
component:"), so `-S` fails on it. The manifest gains records of kind `"label"`.
Components and decks without labels are unchanged; a label is opt-in.

## 40. The presenter window shows the deck live, in frames of its own

The presenter window used to show still pictures of the current and next steps: each step's
page with the layers over it. Anything drawn live by a script (a component, a glide between
steps, a morph, a slide transition, a value set by a control or a drag) was missing, so a
slide built on a live figure showed an empty box there.

Now the current and next views are the deck itself, loaded twice in frames inside the
presenter window (`?mirror`). The presenter window passes on what the slides window tells it:
the step, whether the move was a fade or a jump, the values set by controls on that slide,
and drags on its components. The current frame plays each move as the room sees it; the next
frame jumps straight to the next step and stands still. The frames take no keys, clicks or
drags of their own, so they can't drift from the slides window.

Running the deck three times costs memory and some drawing; a presenter's laptop has room for
that, and it is the only way to show a live figure as it is without copying pixels between
windows. The presenter window's own copy of the deck no longer shows a first slide, so its
live figures never start. To let a window follow another, the player now tells add-ons of
control values and resets (`texcast:param`) and of drags (`texcast:drag`), and
`TeXCast.deck` gains `user(i)`, `setUser(i, values)` and `drag(id, drag)`.
Decks are unchanged; only the presenter window looks different.

## 41. Other classes build in print only, and the build script says so

> **Partly superseded** by decisions 43 and 47: `-H` on a paper builds its figure deck, and `-W` its web edition.

Slides, handouts and the HTML player are made from beamer pages: a frame per slide, a page per
step. A paper or thesis in any other class (REVTeX, Optica's template, memoir, KOMA-Script,
kaobook) has no steps, so TeXCast draws each figure in its final state and print is its only
output. `tools/texcast -m slides`, `-m all` or `-H` on such a document used to build print
anyway and then stop with an error from the HTML step about missing pages. It now prints a
note saying that only print applies and how to see the figure animate (put its slide file in a
beamer deck too), builds print, and exits as a print build would. The script also finds
`{beamer}` when the `\documentclass` options run over several lines. How a paper's figures
should animate, through a deck made from the paper or through the paper's own HTML (v0.4), is
still open. The class tests that led to this are in `tests/compat/` and
[COMPATIBILITY.md](COMPATIBILITY.md).

## 42. A figure can have its own size, and prints at that size

Every slide was a 160 × 90 mm canvas, and in print it was scaled to the line width. In a
two-column journal (a column of about 86 mm) that halves it, so text written at 7 to 9 pt
printed at 4 to 5 pt. `\begin{tcslide}[size={W}{H}]` now makes a figure, not a slide: a canvas
of W × H mm, with no title, footer or top strip, whose page, body and figure regions are all of
it (column is its right 40%). In print it is drawn at that size, centred on the line and with
no frame, so a figure drawn for an 86 mm column prints its text at the size it was written; it
is scaled down only when it is wider than the line, and the fit check says so. On a deck page
it is drawn at its own size and centred (`deck-size=fit` scales it up to fill the page; a
figure larger than the page is scaled down). The default follows Tony's call: figures show at
their printed size, and in HTML the reader will be able to change that in the view settings
(roadmap v0.4). Positions written to the manifest stay in the figure's millimetres, measured
from the deck page's corner, with the page given in the same units, so the HTML player places
moving objects, morphs, components and labels without any change. Slides without `size=` are
unchanged. The compatibility tests use a column-sized figure (`fig-pulse`, 86 × 54 mm).

## 43. A paper's HTML comes from its figure deck, for now

> **Since then**, whole papers become HTML with `-W` (decision 47). The figure deck stays, for `-H` and for the figures of web editions.

A paper or thesis has no steps, so it had no HTML (decision 41). Until whole papers become
HTML (roadmap v0.4), its print build now writes `<job>.texcast-deck.tex`: a beamer deck with
every figure it took with `\tcSlide`, each once, with the same TeXCast options and style and
the roles, regions and transition it set. `tools/texcast -H` on the paper builds that deck
(`<name>-figures.pdf`) and its HTML (`<name>-figures.html`), where each figure loops. The
paper's own preamble can't go into a beamer deck (journal classes define commands beamer
doesn't have), so macros of the paper's own that its figures use go in a file named by the
new `deck-preamble=` option, which the deck inputs. A figure written inline in the paper,
rather than in a file of its own, can't be copied out; it is left out, and the build script
says so.

## 44. Figures loop by themselves; stepping is for the reader

Tony's call: the default goal for every figure is an animation that loops by itself, like a
GIF, with nothing to click. A figure that the reader steps through (click or tap) is built
only when the figure can't be explained without it. The HTML player gains a looping add-on
(`steps2html --loop`, `tools/texcast -L`, and always for a paper's figure deck): each slide's
steps play over and over, a button and the L key stop and start that for the whole page, and
the choice is kept. A reader who steps by hand stops the loop on that figure until they move
on. With reduced motion asked for in the system settings, the loop starts stopped. Decks for
talks are unchanged: they step only when the speaker says so.

## 45. One Pages site, with every branch preview in it

GitHub Pages publishes one site at a time, and every deploy replaces the whole of it. A preview
deployed from a development branch used to replace the examples with a copy rebuilt from
`main`, and the next deploy from `main` then removed the preview again. With more than one
preview, each deploy would also remove the others.

Now every deploy builds the same site, whichever branch starts it: the examples from `main`,
then each current preview. A workflow that makes a preview keeps it as an Actions artifact whose
name ends in `-preview` and then calls the Pages workflow. The Pages workflow puts the newest
such artifact from each `claude/dev/<name>` branch that still exists at `/dev/<name>/`, lists
them on `/dev/`, and writes `/previews.json` (the "previews manifest", schema 1, the same
format as the other sites of this account) so an index of those sites can find them. Deleting
the branch removes its preview at the next deploy. Artifacts expire after 90 days, so a preview
on a branch nobody has built in that time drops too. Keeping the built previews in Actions
artifacts, not in a branch of the repository, keeps PDFs out of the history.

Previews are linked from the front page, and their pages ask not to be indexed, because they
are unfinished work.

## 46. Slides carry their text, read from the PDF

The HTML player shows each step as a picture of its PDF page, so the page had no text: a
screen reader found nothing, the browser's tab said `deck`, and a search engine or an AI agent
reading the page could not tell what the talk says. That also leaves no way to quote a slide.

The text is already in the PDF, so `steps2html.py` reads each page with `pdftotext` (Poppler,
which the HTML build needs anyway for `pdftocairo`) and puts it in the slide as text that is
clipped out of sight (`.tc-text`), one block per step. Reading the PDF, not the LaTeX source,
means the text is what the audience sees, macros and all expanded, in reading order, and it
needs nothing new from the package. The pictures stay as they are (`alt=""`): a whole page of
text in an image's `alt` would be read again for every step stacked under the current one.

Steps are cumulative pages, so each block holds everything on its step. The player shows only
the current step's block to assistive technology and marks the other slides `aria-hidden`
(they are only made transparent). Without the player, every block is still in the page for
anything that reads the HTML itself. A layers build leaves moving objects and morph versions
off its pages, so for those decks the text comes from the full slides PDF (`--text`), matched
by slide and step through its manifest.

The page title follows the same idea: an explicit `--title`, then the PDF's own title (set
with `hyperref`'s `pdftitle`, or by a class that sets it), then the first line of the first
slide, which is a deck's title in practice. Speaker notes are never on a PDF page, so they
never reach the text.


## 47. Web editions: LaTeXML for the text, the figure deck for the figures

> **Partly superseded** by decision 64: latexml-oxide is used when it is installed, and LaTeXML otherwise.

A paper, thesis or book is read on screen as often as it is printed, and its figures are made
to move. `tools/texcast -W` makes its web edition: one HTML page with the PDF beside it.

The text goes through LaTeXML, the tool that most other LaTeX-to-HTML work builds on. Its HTML
keeps the document's structure (chapters, sections, equations as MathML with their TeX, cross
references, captions), so the page reads well with a screen reader and an AI agent can find
each equation's source. LaTeXML reads a package or class through a binding of its own. Two are
in `tools/web`: `texcast.sty.ltxml`, where `\tcSlide{name}` leaves a mark and the other TeXCast
commands do nothing, and `kaobook.cls.ltxml`, because LaTeXML has none for kaobook: book, plus
sidenotes, margin notes, margin figures and tables and the chapter's margin contents as markup
of their own. Other classes use LaTeXML's own bindings (REVTeX, book, article).

The figures come from the figure deck (decision 43), which already draws each figure as slides
with its steps. `tools/web/edition.py` puts each figure's plate where its mark is: a still of the
figure's last step (the SVG of its deck page, cropped to the figure's size), which the reader
replaces with the live deck at that figure once the figure is on screen. The deck's player is
kept once in the page and each figure's own slide beside it, as JSON, so ten figures do not
carry ten players. Marks and deck slides match in order. The figure's size is the `size` it
was drawn at (decision 42) and the deck page's size is read from the deck's PDF, so the package
writes nothing new for this.

The reader itself (`reader.css`, `kaobook.css`, `reader.js`) is the one the gallery already
used: a header with the contents and the View settings (theme, text size, figure size, layout,
animated figures), kept in the browser; figures that play by themselves unless the reader's
system asks for reduced motion, step on a click and enlarge. Journal classes read as an article,
with two columns where the paper prints in two; book classes as a book, chapters in the
contents; kaobook with its margin column on the right, or the left, or none.

The gallery's documents (a kaobook chapter, a REVTeX article, a thesis in `book`, the sample
article) used to be kept as built pages made elsewhere, so nothing here could rebuild them. They
are now built from `examples/` every time the site is built (`tools/pages/editions.sh`), and
their source pages list the files they are made of. Three of them come out as they were; the
sample article gains the reader's newer contents and layout, and the figure decks gain the
player's newer features (slide text, motion setting). The kaobook manual (a benchmark that
needs bindings for kaobook's bibliography, theorems and boxes) and the Special Relativity
textbook (its course extras live in the demo repository) are still kept as built pages.

## 48. Dark mode in the player follows the device

> **Partly superseded** by decision 53: the button shows only when the deck or the viewer asks for it.

The slides in the HTML player are pictures of the PDF's pages, so the player has no colours of
its own to swap. Dark mode draws the slides inverted with their hues turned back
(`invert(1) hue-rotate(180deg)`): white pages become near black, black text white, and a blue
stays blue. This was already the presenting add-on's `?invert=on`, never on by default.

It is now part of every HTML build (`tools/html/theme.js`, in the page's head like the motion
setting of decision 38) and on by default when the device is in dark mode, so a deck opened on a
phone at night matches the phone. The viewer can override it, both ways: the I key, a button at
the bottom left that shows while the pointer moves, an entry in the add-on's menu, and
`?dark=on|off|auto`. The choice is kept in the browser for TeXCast decks on that site, and a
presenter window follows a change at once. Toggling back to what the device shows forgets the
choice, so the deck follows the device again. `?invert=on|dark` still works.

Text size stays fixed: the player scales the slide to the window and has no text size setting,
because a slide is laid out as a page; reading the text larger is the web edition's job.

Inverting is wrong for a photo, or for a slide already drawn light on dark, so a slide can opt
out (`dark=keep`, or `\tcSetDark{keep}` for a whole deck); its overview and filmstrip pictures
stay as drawn too. A figure in a web edition is never inverted by the player: the reader has its
own theme, so its figure frames carry `<meta name="texcast-dark" content="off">`.

## 49. Captions: one per step, the last or all of them in handouts

A deck that is watched rather than presented needs what would have been said: a caption along
the bottom, like a subtitle, that changes with the steps (the SR showcase made one by hand, see
demo_TeXCast_SRKit's gap 16). Written with `\Only`, every caption has an end, so the handout,
which shows a slide's final state, showed none.

`\tcCaption[step=, say=, audio=, wait=]{text}` puts captions on a slide in order: each starts
on its own step (by default the step after the one before) and shows until the next one starts,
the last to the end of the slide. They are collected while the slide is drawn and placed when
the canvas ends, so a caption never needs an `until`. Handouts and print show the last caption
(`handout=last`, the default) or all of them in order (`\tcSetCaptions{handout=all}`), which
reads like a transcript. `\tcSetCaptions` also sets where they go (the region `caption` when the
style defines one, else the bottom of `body`), the node and the font.

Each caption is written to the manifest with its steps, its LaTeX, its box on the page, and
`say`, `audio` and `wait` when given, so the HTML can read it out (decision 50).

## 50. Guided mode: the deck plays itself, the voiceover is the viewer's choice

> **Partly superseded** by decision 53: the buttons show only when the deck or the viewer asks for them. K and V always work.

`tools/texcast -G` adds guided mode (`tools/html/guide.js`): a Play button (and K) plays the
deck by itself. Each step stays as long as its caption takes to read (about 2.9 words a second,
at least 2.5 s), or its `wait=`; a step with no caption stays 4 s; the deck stops at the end.
Stepping by hand while it plays goes on playing from there.

The voiceover is off until the viewer turns it on (Voice, or V), on every visit, because sound
that starts by itself is unwelcome in most places a deck is opened. With it on, each caption is
heard when it first shows and the deck waits for it to end. The voice is a recording where the
caption has one (`audio=`; the file is put in the page, which stays one file), else the
browser's own speech synthesis. What it reads is `say=` when given, else the caption's text as
drawn, read from the PDF inside the caption's box: that turns math and macros into what the
reader actually sees, which a reading of the LaTeX source cannot do. Speaker notes are never read
out: they are the presenter's, and stay out of published pages (decision 20).

Guided mode is opt-in, like the presenting add-on, and works with it (-P -G). It is not the
"watch mode" of the roadmap, which rebuilds a changed slide while the author edits.

## 51. The morph transition between slides

Morphs (decision 27) glide one version of a named object into the next between steps of a
slide. Keynote's magic move does the same between slides, which is how a talk shows that the
object on this slide is the one from the last. `transition=morph` on a slide (or
`\tcSetTransition{morph}`) does it in the HTML player: when the deck moves onto that slide from
the one before (or back), each `morph=` name that has a version on both glides from one to the
other while the rest of the pages cross-fade. Copies of the two versions are drawn over both
slides for the glide, with the same transform and cross-fade as a morph within a slide, and
removed at the end, so neither slide is changed. Names that are on one slide only fade with
their slide. Matching is by name, not by content, so it is the author who says what is the
same object. PDFs are unchanged; reduced motion and jumps show the new slide at once.

## 52. The gallery builds its slide decks from source

Like the documents (decision 47), the gallery's slide decks are now built from `examples/`
every time the site is built, with the presenting add-on and guided mode (`-P -G`), so they show
the player as it is now. A deck that has no picture in `docs/gallery/thumbs` gets one made
from its first page. A new example, `examples/guided`, shows captions, guided mode, the morph
transition and a slide that keeps its colours in dark mode.

## 53. On-screen buttons are the deck's and the viewer's choice, none by default

Decisions 48 and 50 put Dark, Play and Voice buttons over every deck. On a slide the space is
the speaker's, and buttons over it distract more than they help: stepping on and back matters
far more, and keys, clickers, clicks, taps and swipes already do it. So the player now shows no
buttons unless asked. The deck asks with `\tcSetControls{..}` (written to the manifest as
`{"bar":..}`; `-C` overrides it for one build), from prev and next (new: a step back and on),
play and voice, dark, motion and explore. The viewer has the last word: `?controls=` or the
presenting add-on's menu, kept in the browser like the motion and dark mode choices, and
`?controls=default` goes back to the deck's.

Motion and Explore stay on by default: they show only on touch screens and only on a slide
that needs them, and Motion is the only way a phone can turn on a figure that follows the
device's tilt (iOS asks for permission on a tap). `\tcSetControls{}` turns them off too. The
keys (I, K, V, E) work whatever shows.

## 54. A plugin keeps one running copy, in a layer over the slides

An embed (decision 9) is removed when its slide is left, which suits a figure and not a live game:
it would drop its connection and its state each time. A plugin is a program that belongs to the
talk, not to a slide. So a running copy, a *session*, is one frame in a layer above every slide,
and slides have *places* where it shows. Between them it moves (and glides, as carried
components do), and on a slide without a place it is hidden and goes on running. It has to be a layer
because browsers reload a frame that is moved from one slide's element to another. One session shows
at one place at a time; the build refuses two on a step and says to name a second session. The
frame is laid out at a fixed 6 pixels to the slide's millimetre and scaled, so its text has a fixed
size on the slide, like everything else. Embeds are unchanged.

## 55. Plugins are sandboxed; what they reach is declared

Component scripts run in the deck's own page, which is right for an author's own figures. A
plugin is meant to be written by one person and used by another, in decks that carry speaker notes
and are opened in a browser that is signed in to things. So its code runs in a frame with
`sandbox="allow-scripts"` alone: an origin of its own, with no access to the deck, storage, popups
or the page above. A content security policy in the frame allows the plugin's own scripts by their
hashes, so nothing that a server sends can run, and allows connections only to the addresses that
the deck gives in options which `plugin.json` lists under `connect`. It talks to the player over one
message port, with a few plain messages, and what it sends is shown as text. The limits come from
the browser rather than from trust in the plugin, and they can be read in `plugin.json`, in the
build's output and in the player's panel. The one gap, a frame opening another address in itself, is
closed as far as a page can (the player stops it) and written down in `PLUGINS.md`.

## 56. Nothing connects until someone asks

A deck is often a public page. If reaching a slide connected to its server, every reader would join
the live game, wake its machine and count as a client. So a plugin that connects starts on a press: on
the still, in the panel (C), or in the presenter window; once for the whole talk. The press is not
remembered between visits. A plugin that connects to nothing starts with its slide. An
author can choose `start=show`. The Connect button shows only while the pointer moves, as other
buttons over the slide do (decision 53).

## 57. Host controls belong to the speaker's copy, and the presenter window runs no second copy

A plugin offers host actions as a list of names, and the player draws the buttons, so they look the same
everywhere and never appear on the slide. They work only in a deck built with `-N`, which already is
the copy that is not for others (decision 20). A server that takes orders from anyone needs its own
lock; the docs say so.

The presenter window shows the deck live in frames of its own (decision 40). A second running copy
there would be a second client of the game. Instead its copy has no network at all and draws what
the running one shares, and its buttons send their presses to the running one. The presenting add-on
gained one general channel for this (`TeXCast.present.tell`, `texcast:addon`), which other add-ons
can use.

## 58. A box that dark mode leaves alone

Dark mode inverts a slide, and many phones cannot read a QR code light on dark. `dark=keep`
(decision 48) saves a whole slide, which is too much for one code on it. `\tcPut[dark=keep]` keeps
one piece: the player lays a box over it with a copy of what the slide shows there, and a filter on the box
turns the copy back before the slide's own filter turns it over. The slide's image is not touched, so nothing changes in
light mode or in PDFs. The first version used `backdrop-filter`, which needs no copy, but Firefox and WebKit
draw nothing for one inside an element that has a filter, though both say they support it; the browser check's
screenshots (decision 65) showed the piece inverted there. Black and white come back exactly; strong colours come
back a little duller, because the slide's filter has already cut them off.

The CHSH Game plugin draws its QR code in LaTeX, with the `qrcode` package, for the same reason that
its scripts are in the page: the code is then in the PDF and the handout, and no other site is asked
for it during a talk.

## 59. Animations by Manim's names, played on what LaTeX drew

People who animate mathematics know Manim: `Write`, `FadeIn`, `TransformMatchingTex`. `\tcPlay`
takes those names, with Manim's defaults and speed curves, instead of a vocabulary of our own, so
a slide reads like a scene and there is nothing new to learn. The presets and the
key steps of decision 12 stay: `\tcAnim` for text that appears, `at=` for values that move
between steps, `\tcPlay` for a thing that happens on a step.

One command with the animation as an argument, not a command each, keeps the package's names few
and lets it say "no animation called .." for a typing mistake. The list lives twice, in
`tools/html/play.js` with the drawing and in `texcast-play.sty` with only the kind of each (brings in,
takes away, ..), so that a document built without `tools/texcast` still shows and hides the right things.
A test compares the two, and another checks that `docs/ANIMATIONS.md` names every one with its options.

The objects are LaTeX's own drawing: the layers build puts each on a page of its own, as it does for
moving content, and `tools/html/svgparts.py` takes that page apart into glyphs and lines. Manim's
animations are then changes to those parts. No second typesetter is involved, so an animated formula
is the same formula to the pixel. Shadings, clipped drawings and pictures stay one part.

Manim is MIT licensed. Its names, default values, curves and a few formulas are taken over, with its notice; what draws them is our own (decision 67).

## 60. A symbol morph pairs names, then shapes, in runs

Manim's `TransformMatchingTex` pairs the pieces of the TeX source that the author split apart. A slide has no
such pieces, but its page has every glyph, so symbols are paired by what they look like.
Shape alone is ambiguous: `x+x=2x` has three. So the longest run of equal symbols in the same order is paired
first, then the longest in what is left, and so on, as one compares two texts.
A symbol moved across the equals sign is in a later run; those pass on arcs, so that nothing runs through
something else. Then come the same letters at another size, then in another font. What is left fades.

Names go before all of it: `\tcSym{k}{..}` is for when the author knows better (a term that becomes
another term). It has to change nothing that is printed. On the layer pages alone it draws two marks of a
hundredth of a point, in colours no deck uses, before and after its content; the order of drawing
then says which glyphs are inside.

`morph by=symbols` is a choice, not the new default, so existing decks play as before, and because a
picture or a plot morphs better whole.

## 61. PDFs show each step after its animations, from the same code

A PDF page is one step, so it shows the state at the end of that step. LaTeX draws whatever ends as it was
set, which is nearly everything: that text stays selectable and sharp. Only an object that ends moved, turned,
recoloured or rewritten needs a drawing. `tools/html/plays.js` works out which those are, runs the player's
own `play.js` under Node to draw them, and LaTeX puts that one picture on the page. HTML and PDF can then
not disagree. A figure reused in print shows its objects unmoved, because a printed figure is
about the things and not about where an animation left them.

## 62. Stepping back plays the step backwards, quickly

Going back a step undoes that step's animations, at most 1.2 s for all of them however long they took,
and ends at the step before. Morphs and tweened values already glide back, so an object
that jumped would look like a fault; but a speaker who goes back wants to point at something, and should
not wait for a four-second path to be walked again. A press while something plays finishes it at once and plays the next. Coming
to a slide from the one after it, jumping, and reduced motion show the end of the step at once.

## 63. The documentation is the guides, built into pages

The guides in `docs/` read well on GitHub and stay the only source. `tools/pages/docs.py` turns them into pages at
`/doc/` each time the site is built, checks every link, and adds only what GitHub cannot do: search, a theme, copy buttons, and
examples that run. A documentation framework (Sphinx, MkDocs) would bring its own configuration, theme and updates to follow,
for a dozen pages. pandoc is the one new tool, at build time only: it is stable, packaged by every system, and
known to people who write LaTeX. Search is a list of the sections that a small script reads in the browser, so no service is involved.

An example that no longer works is worse than none. So the LaTeX in the guides is compiled at every build, and a broken one stops it.
What the page shows under an example is that build. The list of commands is written by hand, because the comments in the code
are for people who change it, but a test reads the code and fails when a command, an option or a short name is missing from the list or
gone from the code.

The reader's choice of theme is kept under the same name as in the HTML player (decision 48), so the
decks in the pages follow it.

## 64. Web editions prefer latexml-oxide, and LaTeXML still works

latexml-oxide is LaTeXML rewritten in Rust by one of its authors, and arXiv makes its HTML papers with it. On TeXCast's
examples it gives the same page as LaTeXML 0.8.8, apart from small changes such as the full stop after a REVTeX section number,
and takes about 0.3 s where LaTeXML takes 2 to 3 s. The PDFs and the figure deck still take most of a build.

Speed is not the reason for the change. The reason is thesis classes: LaTeXML does not finish `scrbook` or classicthesis,
and leaves out memoir's figures and headings. latexml-oxide reads all three. `tests/compat/readers.sh` makes a reader from
each class and fails when headings or figures are missing.

It calls itself beta and its binding language may still change, so its version is pinned, with a checksum, and LaTeXML stays
supported: `tests/web.sh` runs with both. Its bindings (`.rhai`) are small translations of LaTeXML's (`.ltxml`), side by side
in `tools/web`. If keeping two of each becomes a burden, LaTeXML's go.

The gallery shows what the choice means: one thesis in the three classes that only latexml-oxide reads, all from the same chapters, and
the four other documents built here once more by LaTeXML, so that a reader can compare. The menu for that is in the gallery and not in the
web edition itself, which a reader of a paper should not have to think about.

## 65. The browser check plays real builds and measures them

A page that lists what a browser supports is easy to write and often wrong: it says that a feature is there, not that it
works. So the check at `/check/` opens a deck and a web edition made by `tools/texcast`, unchanged, drives them as a speaker
does, and reads positions, sizes, colours and pictures back from the page. "Works" means that it happened here. What could not be tried
says so, and why. Only a feature that a talk needs can fail; the others are limited. The first run showed why:
a backdrop drawn by `svg()` alone was not carried to the next slide in any browser, as the example says it is.

The page in CI is the page on the site, pressed by the same button, in Chromium, Firefox and WebKit (`tests/browsers/check.mjs`). It adds two things a
page cannot do for itself: it reads the screen's colours off a screenshot, which found that `dark=keep` did nothing in Firefox and WebKit
although both claim the CSS it used; and it breaks the browser on purpose and asks the check to notice.
A check that is not tried on the test machine has to be listed there with its reason, so none goes missing quietly.

Speed is told and never fails. In a browser on battery, or on a shared test machine, the number says as much about the moment as about TeXCast.

## 66. The stress test raises the load until frames drop

The browser check (decision 65) says whether things work, and its three light scenes run smoothly on nearly every computer. How heavy a figure may
be is another question, so it has a page of its own, `/stress/`. One number at a fixed load would say little: either every frame is on
time or it is not. The test turns the load up instead, and the answer is in units that a speaker uses, the resolution that is still smooth beside the one that
fills this screen.

The heavy load is a black hole merger, because its cost is honest: each pixel is its own light path, so twice the lines are four times the work, and none of it can be
kept from the frame before. The metric is two boosted Kerr-Schild holes added together, on Peters' inspiral. It becomes
Schwarzschild's when they have merged, where the tests compare it with exact results. A single spinning hole with a disc stands beside it. It is Kerr's
exact solution, several times cheaper for each ray, and a better picture, so two WebGL figures of different weight are measured. The same sums run as a shader and in
JavaScript, which shows what the graphics card is worth, and lets the page check one picture against the other: a wrong or black picture is
told, since its speed would mean nothing.

Two parts leave the figure out and measure TeXCast. Confetti is drawn in LaTeX and moved by the player's own animations, and each step doubles the pieces. Dots drawn
by `svg()` are there because most figures are made that way.

The confetti needed something new. A `\Play` for each piece worked, but 400 of them took over a minute to build, since LaTeX reads every one on every step. With `each`, one
`UpdateFromFunc` moves all the parts of an object, by formulas that know a part's number and place. Now 12800 pieces take ten lines.

The test plays an ordinary deck through the values that its sliders set. A frame counts as drawn when one pixel of it has been read back, since a browser may
otherwise report a frame that the graphics card has only queued. That costs a little speed, so the numbers are slightly low.

## 67. Credit where the work shows, and a test that asks for it

TeXCast uses a lot of other people's work, and until now said so in passing. `docs/CREDITS.md` names all of it in one place, and
keeps apart what is adapted in TeXCast's files, what it only runs, and what was an idea. The front page and the README name the
works a visitor meets first, and a guide names one where it is used: Manim under animations, the converters under papers.

Going through the code found one real fault. `play.js` was described as our own code after Manim's names. Most of it is, but its
speed curves, timing rules and one wave are Manim's formulas put into JavaScript, and three families of curves are Robert Penner's.
Both are under the MIT licence, which asks for the notice in every copy. The player puts `play.js` into each deck's HTML, so
the notice is in the file itself and travels with every deck, wherever its author publishes it. It adds 1.5 kB.

A list written by hand goes out of date. `tests/credits_test.py` reads the code for what it loads, the workflows for what they install,
the repository for pictures, PDFs and copyright lines, and a built site for fonts, notices and anything fetched from another
address. It fails when one of them has no credit. It cannot see an idea or a formula that was taken over by reading; that is for whoever makes the
change, and [CONTRIBUTING.md](../CONTRIBUTING.md#other-peoples-work) says what to do.

A web edition carries only a line in its `<head>` that names TeXCast and the converter. LaTeXML asks to be acknowledged where it is used, and this
does it without putting our names on the page of somebody's paper.

## 68. An id belongs to its slide, so stills are numbered when it comes again

A component's stills were files named after its `id=`, one folder for the whole deck. Two slides that both called their figure `fig` wrote to
the same files, and the PDF showed the last one on both, without a word. The HTML player keeps what is on a slide by slide, so it was right.

Making a repeated id an error was the other choice. But an id is a name inside one slide: the guides use `spring` in two examples, a
slide is copied to start the next one, and a paper may take the same figure twice. So a repeated id is allowed everywhere. The first component of that name keeps the plain
file name, which keeps the files of existing documents as they were; a later one adds its number in the document (`fig-tc2-1.pdf`), and says so in the manifest
(`"still"`). What should run on from one slide to the next is still said by `carry=` or `morph=`, never by a shared id.

## 69. A film is taken from the HTML player, with the page's clock held

A GIF could be made from the PDF's pages, but those have no slide changes, morphs or animations, which are what a GIF is for. Drawing
the motion a second time for films would sooner or later show something else than the deck does. So `tools/texcast -A` films the player itself, in a headless
Chrome.

Recording the screen in real time drops frames as soon as a slide is heavy, and more of them on a slow machine. Instead `film.js` takes over the page's
clocks before its scripts run (`performance.now`, `Date`, timers, `requestAnimationFrame`) and pauses the browser's own transitions and
animations. It moves them all on by one frame, takes a picture, and repeats. The player is not changed for this and does not know, so a deck built with
an older TeXCast can be filmed too. `tests/film.sh` measures the pictures: in each one a push, a tween and three bars on
three different clocks have to be where they belong at that time.

A step is filmed until it stops moving, then for `hold=` seconds. A figure that runs for ever does not count as moving, or no film of a talk with a live
sky would end. Slides are laid out in a window of 1280 by 720 whatever the size asked for, so a small film shows the same slide and
not another layout.

Chrome is spoken to directly, through the pipe it offers for this. Puppeteer or Playwright would do the same, but each is a package to install and
to keep up with its browser, for the six commands that a film needs. Chrome was already used for some stills (decision 17). ffmpeg makes the files: it is packaged
everywhere, and its two passes give a GIF one palette made from all of its pictures.

The settings follow the format in one option, `-A gif,steps=light,width=640`. As options of their own they would take six more letters, and mean nothing
without `-A`.

MP4, MOV and WebM come from the same pictures, so they cost only their encoding. A MOV holds H.264 too, like the MP4, though with more bits and at 1920 pixels:
every Mac program opens it, and a talk stays a file of megabytes. ProRes 422 is what an editor would rather have, but it is some thirty times
larger, so it is asked for by name (`prores`).

## 70. A still is drawn without its opening animation, and never waits for ever

Stills that need a browser are pictures that Chrome takes from the command line, on a virtual clock (`--virtual-time-budget`): the page gets three
seconds to settle and nobody waits for them. A panel of the SR Kit demo opens by turning for 0.9 seconds, timed with `performance.now()`. While a page keeps asking for
frames that clock can all but stop: measured on GitHub's machines, it moved 0.1 seconds in 650 frames. About a third of that panel's
pictures hung, some for 40 minutes, and each ended only when the clock had crept through the turn.

So stills ask for reduced motion, as a reader can. A still shows a step as it ends, and a component that respects the setting goes there at once.
One that ignores it and moves for ever can still hang, so each try has a time limit, and the second try uses the real clock.
The real clock alone would do too, but it takes a picture when the page has loaded, and a component that draws a little later would be caught halfway.

An error on the page cannot be seen in a picture's exit code, so the page writes it to the console, and `stills.js` reads it there and stops the build. Drawn
as red text, a misspelled component name would have reached the PDF of a build that passed.

Holding the page's clock, as films do (decision 69), would be exact. It needs a conversation with Chrome for each still, and a still needs one
moment, not all of them.

## 71. Scripts for items are loaded by a command, not by a path in `script=`

`script=` on `\tcAnim` and `\tcPut` names a function, and nothing loaded the file that defines it, except by accident when a component on some
slide used that file. Three ways were open. `script=` could take a path, as it does on `\tcComponent`, but decks already give a name there, and one
file may hold functions for many items. A second option, `script file=`, would repeat the path on each of them. So `\tcUseScript{<files>}` loads
files for the deck, as `\tcUsePlugin` does for plugins. It also works inside a slide's own file, so that a slide used in several decks, or in a paper,
brings its script along. Each file goes into the page once, before the components' scripts. A file that is missing stops the HTML build, and a `script=` in a deck that loads no script
at all gets a note, since nothing would happen on the slide.

It has no short name: a new one could collide with a command that an existing document defines after loading TeXCast.

## 72. `mode=handout` is Beamer's handout, and numbers are rewritten only when JSON cannot read them

`mode=handout` changed what TeXCast drew and left the number of pages to Beamer, which gave the same final state once for each step. Beamer's `handout`
class option is one line: it sets the mode that `<..|handout:..>` is compared with. `mode=handout` now sets the same, so
overlays outside TeXCast's own slides follow too. `tests/options.sh` holds the two handouts to the same pictures, in case a later Beamer does more.

LaTeX and TikZ read `.5`, `5.`, `+5` and `05`, and JSON does not. Reading the manifest leniently would take a change in each of its readers, ours and
other people's, so the package writes such a number the way JSON wants it. One that JSON can read is left exactly as it was typed, so that the manifests of
existing documents do not change.

## 73. A branch preview's address comes from its branch alone

A preview lies at `/dev/<name>/`, with the branch's name after `claude/dev/` (decision 45). Characters that do not belong in an address became `-`, so `a/b`, `a+b` and
`a-b` shared one address, and only the newest of them was on the site. A name that is changed this way now ends in eight digits of a hash of the
branch's full name: `a/b` is at `/dev/a-b-` and those digits.

The digits could be added only when two branches do meet. Then a preview would move, and links to it break, when somebody starts another branch. An encoding that
can be read back (`a%2Fb`) needs a second round of escaping in every link and in the folder's name, and `previews.json` already says which branch an
address belongs to. Names that need no change keep the address they had. If two branches still wanted one address, the deploy stops and names it, and
the site stays as it was.

## 74. The windows of a presentation are a pair, and a plugin's keys are wishes

A deck can be open twice in one browser, and each copy is a presentation of its own. So each copy makes a random id of 128 bits when it opens and gives it to the presenter window it opens. Messages carry the id, and
`postMessage` also tells which window sent one, so a window hears only the one it belongs to. The windows know each other from the moment one
opens the other, and that works from a file too, so `postMessage` is now the first way and `BroadcastChannel`, with the id in its name, is left for browsers that
keep the two apart. One way at a time also means that no message arrives twice.

A speaker may reload the slides in the middle of a talk, and the presenter window has to go on. The slides therefore leave their id in `sessionStorage` when the
page goes and take it out when it comes back. Leaving it there all the time would be simpler, but a browser copies that store when a tab is duplicated, and
both tabs would then have one id. In Chromium, slides reloaded from a file heard their presenter window but their answers to it did not arrive, so the presenter
window sends a message port along until it is answered, and the slides answer on that. A presenter window opened by hand at `?presenter` has no id and stays unconnected; P is the way to open one.

A plugin's frame passes on the keys that move the slides (decision 55). A page cannot see
what happens inside the frame, so the player does its own checking: the key is in the list, the frame has the keyboard, and the key is
carried out as a move, not as a key press that every other part of the player would hear as well. Escape closes what lies over the slides. A
black screen is the speaker's, so a plugin's key does not end it. For that the keyboard has to leave the plugin when the screen turns black, or a clicker would do
nothing; it also leaves when the plugin's slide does.

## 75. A deck that plays by itself is guided mode, and it waits when nobody looks

A deck on a web page should be able to start alone and go round, as a GIF does. Two add-ons were near. `-L` starts by itself, but keeps one pace and stays on
one slide, which is right for a figure in a paper. Guided mode has a time for each step and goes through the deck, but waited for K. So guided mode learned
to start and to repeat, and `-L` is as it was. The words are those of HTML's `<video>`, but for `repeat`, since `loop` already names what `-L` does.

The deck says it (`\tcSetGuided`), `-K` changes it for a build and `?guided=` for an address, as with the on-screen buttons (decision 53). Unlike that one, the address's
choice is not kept in the browser: it belongs to the page that embeds the deck, and all decks of a site share that store. A deck that asks for autoplay gets guided mode without
`-G`, because the wish would otherwise do nothing and say nothing.

Guided mode that a viewer starts pauses for good when its tab is hidden (decision 50), since the viewer is there to start it again. A deck that started alone has nobody to do so. It
waits and goes on. In a page it also waits while less than a quarter of it is in view, which `IntersectionObserver` tells through frames of other sites too; so a
reader who scrolls down to a deck finds it at its beginning, and nothing runs below. Reduced motion keeps it from starting, as it does `-L`: movement that starts by itself is what that setting is
about, and K remains. Steps by hand play on from there, as before; a rule of its own for embedded decks would be one more to learn.

A step's time could only be given on a caption. A caption is drawn on the slide, so a deck without any had 4 s for everything. `wait=` on `tcslide` takes one number or a list. An
option on a command of its own for each step was the other way, but the times of a slide are easier to tune side by side.
