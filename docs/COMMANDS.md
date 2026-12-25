# All commands

Every command and option of the package, taken from its code; a test (`tests/docs_test.py`) fails when one is missing here.
Lengths are millimetres on the 160 × 90 mm slide, and times are seconds, unless it says otherwise. `<..>` stands for
something to fill in. An option written with no value is a switch. Put a value that holds a comma or an equals sign in braces.
A number may be written `0.5` or `.5`.

- [Loading the package](#loading-the-package): options, short names
- [Slides and decks](#slides-and-decks)
- [Placing things](#placing-things)
- [Steps](#steps)
- [Animations and symbols](#animations-and-symbols)
- [Live figures](#live-figures)
- [Pictures, web pages and plugins](#pictures-web-pages-and-plugins)
- [Notes, captions and links](#notes-captions-and-links)
- [Settings of a deck](#settings-of-a-deck)
- [Colours](#colours)
- [Style hooks](#style-hooks)
- [For your own macros](#for-your-own-macros)

The build script's options are in [Building and options](BUILDING.md), the keys of the HTML deck and its address options in
[Presenting](PRESENTING.md#keys).

## Loading the package

<!-- preamble -->
```latex
\usepackage[short,style=default,slides-dir=slides]{texcast}
```

| Option | |
|---|---|
| `short` | also define the short names below, where they are free |
| `mode=` | `slides`, `handout`, `print` or `auto` (default: from the class) |
| `style=` | the [style](SLIDES.md#styles): reads `texcast-style-<name>.tex` (default `default`) |
| `slides-dir=` | the folder where `\tcSlide` finds slides (default `slides`) |
| `deck-preamble=` | in a paper or thesis: a file with the macros that its [figure deck](PAPERS.md#the-animated-figures-of-a-paper) needs |

Leave `mode=` at `auto`, and build the handout beside the slides with `tools/texcast -m handout`. `mode=handout` makes the document itself a
handout, the same as `\documentclass[handout]{beamer}`: a page for each slide, as it ends.

### `\TeXCastSetup`

`\TeXCastSetup{<options>}` sets `slides-dir=` or `deck-preamble=` later in the preamble. The others work only in `\usepackage`.

### Short names

With `short`, these work too. One that is already taken (by the class or another package) is left alone, and the log says so.

| Short | Long | Short | Long | Short | Long |
|---|---|---|---|---|---|
| `\Slide` | `\tcSlide` | `\Anim` | `\tcAnim` | `\Component` | `\tcComponent` |
| `\Part` | `\tcPart` | `\From` | `\tcFrom` | `\Label` | `\tcLabel` |
| `\Backup` | `\tcBackup` | `\Only` | `\tcOnly` | `\Control` | `\tcControl` |
| `\SlideRef` | `\tcSlideRef` | `\Swap` | `\tcSwap` | `\Frames` | `\tcFrames` |
| `\Put` | `\tcPut` | `\Play` | `\tcPlay` | `\Embed` | `\tcEmbed` |
| `\Column` | `\tcColumn` | `\Sym` | `\tcSym` | `\UsePlugin` | `\tcUsePlugin` |
| `\Note` | `\tcNote` | `\Decimal` | `\tcDecimal` | `\Plugin` | `\tcPlugin` |
| `\Caption` | `\tcCaption` | `\DeckLink` | `\tcDeckLink` | | |

## Slides and decks

### `tcslide`

`\begin{tcslide}[<options>]{<title>} .. \end{tcslide}`: one slide. [Guide](SLIDES.md#a-slide)

| Option | |
|---|---|
| `steps=` | the number of build steps (default 1), or `auto`: as many as the slide's animations, captions and key steps use |
| `layout=` | `split` (default): figure left, column right. `full`: no column. `plain`: no title, footer or top strip |
| `name=` | its name (default: the one given to `\tcSlide`, else `slide-<n>`) |
| `credit=` | the source line in the footer |
| `status=` | how firm the content is: `measured`, `analysis`, `model`, `proposed` or `none` (default) |
| `status-text=` | the same in words, beside the mark |
| `transition=` | how HTML moves onto it: `fade` (default), `push`, `zoom`, `morph` or `none` |
| `dark=` | `invert` (default) or `keep` its colours in the HTML deck's dark mode |
| `wait=` | seconds that [a deck that plays by itself](PRESENTING.md#a-deck-that-plays-by-itself) stays on each step: `wait=3` for all of them, `wait={2,5,3}` for one after the other (the last also for those after it, an empty one the usual time). A caption's own `wait=` goes first |
| `size={<w>}{<h>}` | a figure of this size, not a slide: no title or footer, printed at that size. The regions `body`, `figure` and `page` are all of it, `column` its right 40%. [Guide](PAPERS.md#figures-at-their-printed-size) |
| `deck-size=` | with `size=`, on a deck page: `true` (default) at its own size, or `fit` the page |

### `\tcSlide`

`\tcSlide{<name>}` takes the next slide from the file `<slides-dir>/<name>.tex`. Short: `\Slide`.

### `\tcSlideRef`

`\tcSlideRef{<name>}`: the number of a slide, as text. For a link, `\hyperlink{<name>}{\tcSlideRef{<name>}}`. Short: `\SlideRef`.

### `\tcDeckParts`

`\tcDeckParts{<part>,<part>,..}`: the parts of the talk, shown in the top strip.

### `\tcPart`

`\tcPart{<part>}`: the slides that follow belong to this part. Short: `\Part`.

### `\tcBackup`

`\tcBackup`: from here on slides are numbered B1, B2, .. Short: `\Backup`.

### `tccanvas`

`\begin{tccanvas} .. \end{tccanvas}`: the bare canvas with its regions, inside a Beamer frame of your own. `tcslide` is this and a
frame, title and footer.

## Placing things

### `\tcPut`

`\tcPut[<options>]{<content>}` places content by region and alignment. Short: `\Put`. [Guide](SLIDES.md#placing-things)

Where:

| Option | |
|---|---|
| `in=` | the region: `body` (default), `figure`, `column`, `title`, `meta`, `foot`, `page`, or one of your own |
| `align=` | which edge or corner of the content goes on the same one of the region: `north west` (default), `north`, `north east`, `west`, `center`, `east`, `south west`, `south`, `south east` |
| `width=` | wrap the text at this width, or `full` for the region's |
| `col=<i>/<n>` | column i of n equal ones |
| `span=` | with `col=`: this many columns wide |
| `gutter=` | the space between columns (4) |
| `id=` | its name: for the options below, `\tcPlay` and TikZ |
| `below=`, `above=`, `left=`, `right=` | next to the item with this `id` |
| `gap=` | how far from it (2) |
| `node=` | any TikZ options for its node |

When, and how it moves:

| Option | |
|---|---|
| `from=`, `until=` | the first and last step it shows on |
| `preset=` | `appear`, `only`, `fade` or `highlight`, as for [`\tcAnim`](#tcanim) |
| `script=` | as for [`\tcAnim`](#tcanim); it also needs `from=`, `until=` or `preset=` |
| `at={<step>}{<values>}` | [move it](FIGURES.md#moving-an-object) on that step: `x`, `y`, `rotate`, `scale`, `opacity`, with `ease=` (`ease-in-out`) and `duration=` (1) |
| `morph=` | one version of an object that [morphs](FIGURES.md#morphs) into the next with the same name |
| `morph time=` | how long the glide into this version takes (0.6) |
| `morph by=` | `object` (default) or `symbols`: [symbol by symbol](ANIMATIONS.md#symbol-morphs) |
| `morph arc=` | with `symbols`: along arcs of this many degrees |
| `hidden` | unseen until a `\tcPlay` shows it (needs `id=`) |
| `dark=` | `keep`: its colours stay in dark mode, for a QR code or a photo that stays in place |

An item moves in one way: by `at=`, by `morph=` or by a `\tcPlay`, and one that a `\tcPlay` names takes no `from=`, `until=` or `preset=`
either: `FadeIn` and `FadeOut` do that. A version with `morph=` is placed in a region, not with `below=` and the
like.

### `\tcColumn`

`\tcColumn{<text>}`: one block of text in the right-hand column. Short: `\Column`.

### `\tcDefineRegion`

`\tcDefineRegion{<name>}{<x0>}{<y0>}{<x1>}{<y1>}`: a region, from its lower left to its upper right corner, measured from the slide's
lower left. The defaults:

| Region | From | To |
|---|---|---|
| `meta` | 9, 84 | 151, 89 |
| `title` | 9, 77.5 | 151, 84 |
| `body` | 9, 10 | 151, 75.2 |
| `figure` | 9, 10 | 100, 75.2 |
| `column` | 104, 10 | 151.5, 75.2 |
| `foot` | 9, 2 | 151, 8.6 |
| `page` | 0, 0 | 160, 90 |

A region called `caption`, if you define one, is where [captions](#tccaption) go.

## Steps

### `\tcAnim`

`\tcAnim[<options>]{<content>}` shows, hides or marks something. Short: `\Anim`. [Guide](SLIDES.md#steps)

| Option | |
|---|---|
| `from=` | the first step (1) |
| `until=` | the last step (default: to the end) |
| `preset=` | `appear` (default): shown, keeping its space when hidden. `only`: takes no space when hidden. `fade`: shown, and dimmed from `until` on. `highlight`: always shown, marked from `from` to `until` |
| `id=` | a name, for the manifest and scripts |
| `script=` | with `id=`: on each step of its slide the HTML deck also calls `TeXCast.scripts[<name>](slide, step, item)`, from a file that [`\tcUseScript`](#tcusescript) loads. The preset goes on working |

### `\tcUseScript`

`\tcUseScript{<files>}` loads the JavaScript files that define what `script=` names: a comma list, relative to the document. In the preamble,
or in the file of the slide that needs them. Only HTML uses them. [Guide](FIGURES.md#a-script-for-one-item)

### `\tcFrom`

`\tcFrom{<step>}{<content>}`: from this step on. Short: `\From`.

### `\tcOnly`

`\tcOnly{<step>}{<content>}`: on this step alone, taking no space otherwise. Short: `\Only`.

### `\tcSwap`

`\tcSwap{<step>}{<before>}{<after>}`: on this step, one takes the place of the other. Short: `\Swap`.

### `tc from`, `tc only`

TikZ options: `\draw[tc from=3] ..` is drawn from step 3 on, and `\draw[tc only=2-4] ..` on steps 2 to 4.

## Animations and symbols

### `\tcPlay`

`\tcPlay[<options>]{<animation>}{<objects>}` plays one of [Manim's animations](ANIMATIONS.md#every-manim-animation-and-its-command) on
items of the slide, named by their `id=`. Short: `\Play`.

| Option | |
|---|---|
| `step=` | the step it plays on (default: the one after the `\tcPlay` before it, starting at 2) |
| `with`, `then` | on the same step as the one before: at the same time, or after it |
| `time=`, `delay=` | how long it takes, and how long it waits first |
| `ease=` | its [speed curve](ANIMATIONS.md#options-of-every-animation) |
| `lag=` | with several objects: each starts this fraction of `time` after the one before |
| `lag ratio=` | the same between the symbols of one object |
| `speed=` | change its speed on the way: `speed={0:1,0.5:0.2,1:1}` |
| `loop`, `until=` | over and over, until this step or the end of the slide |
| `to=`, `path=` | the object it turns into, or moves along |
| `about=`, `scale about=`, `point=`, `focal point=`, `target position=`, `move to=` | a point: `x,y`, an object, or a place on one such as `a.north` |
| `color=`, `colour=`, `colors=`, `fill=`, `stroke=`, `point color=`, `stroke color=` | colours, by their LaTeX names |

Other options belong to one animation and are in [its row of the table](ANIMATIONS.md#every-manim-animation-and-its-command).

### `\tcSym`

`\tcSym{<name>}{<part of a formula>}` names a part, for symbol morphs and `\tcPlay`. It prints nothing of its own. Short: `\Sym`.

### `\tcDecimal`

`\tcDecimal[<options>]{<value>}`: a number that `ChangeDecimalToValue` and `ChangingDecimal` can count. Short: `\Decimal`.

| Option | |
|---|---|
| `digits=` | places after the point (2) |
| `plus` | show a + sign |

### `\tcSetMorph`

`\tcSetMorph{symbols}` makes `morph by=symbols` the deck's default; `\tcSetMorph{object}` undoes it.

## Live figures

### `\tcComponent`

`\tcComponent[<options>]{<component>}`: a figure drawn by a script. Short: `\Component`.
[Guide](FIGURES.md#components-figures-drawn-by-a-script)

| Option | |
|---|---|
| `script=` | the script that defines it, relative to the document; several in braces |
| `width=`, `height=` | its size (needed) |
| `params={..}` | starting values |
| `types={..}` | how each value moves: `number` (default), `speed`, `log`, `color`, `discrete`, `switch` |
| `at={<step>}{<values>}` | new values on that step, with `ease=` (`ease-in-out`) and `duration=` (1). [Two for one step](FIGURES.md#moving-an-object) can take different times |
| `id=` | its name, for `\tcControl` and `\tcLabel` |
| `behind` | a backdrop, under the slide's title and text |
| `carry=` | keep it running into the next slide's component of the same kind and `carry` name; `none` stops a backdrop from doing so |
| `carry time=` | how long the glide to this slide's values takes (1.2) |
| `from=`, `until=`, any `\tcPut` option | when and where |

### `\tcLabel`

`\tcLabel[<options>]{<component>}{<point>}{<content>}`: a label on a point that the component's script reports. It comes after the
component; an empty component means the latest one on the slide. Short: `\Label`.
[Guide](FIGURES.md#labels-typeset-by-latex)

| Option | |
|---|---|
| `anchor=` | which point of the label sits there (default `south west`) |
| `dx=`, `dy=` | a nudge |
| `from=`, `until=` | the steps it shows on |

### `\tcControl`

`\tcControl[<options>]{<component>}{<parameter>}`: a slider or buttons for one parameter. It comes after the component; an empty
component means the latest one on the slide. Short: `\Control`. [Guide](FIGURES.md#sliders-and-buttons)

| Option | |
|---|---|
| `min=`, `max=` | a slider's range (needed for a slider) |
| `by=` | snap to multiples of this |
| `scale=` | how the slider's travel maps to the value: `linear`, `log` or `speed` (default: by the parameter's type) |
| `choices={..}` | buttons instead, one for each value |
| `labels={..}` | what the buttons show (default the values) |
| `texts={..}` | the buttons' names for screen readers and the explore panel |
| `label=` | a label to its left |
| `label above` | put the label above it |
| `text=` | its name for screen readers and the explore panel (default the parameter's) |
| `digits=` | show the value with this many decimals |
| `unit=` | after the value |
| `readout=` | the room kept for the value (14) |
| `width=`, `height=` | its size (a width is needed on the slide; height 5) |
| `color=` | of the slider's knob and the chosen button |
| `backdrop=` | a panel of this colour behind it |
| `panel` | only in the explore panel (E), not on the slide |
| `from=`, `until=`, any `\tcPut` option | when and where |

## Pictures, web pages and plugins

### `\tcFrames`

`\tcFrames[<options>]{<prefix>}{<list>}`: pictures one after another, one a step. Short: `\Frames`.
[Guide](SLIDES.md#pictures-sequences-and-web-pages)

| Option | |
|---|---|
| `from=` | the step of the first (1) |
| `graphics={..}` | options for `\includegraphics` |
| `suffix=` | what follows the list item in the file names |
| `id=` | names them `<id>-1`, `<id>-2`, .. |
| any `\tcPut` option | where |

### `\tcEmbed`

`\tcEmbed[<options>]{<still>}`: a web page over a still, in the HTML deck. Short: `\Embed`.

| Option | |
|---|---|
| `url=` | the page (needed); may be relative to the HTML file. Plain characters only: no `#`, `%` or `&` |
| `link=` | what the still links to in PDFs (default `url`) |
| `from=`, `until=` | the first and last step it shows on (1, and to the end of the slide) |
| `title=` | its name for screen readers (`Live figure`) |
| `id=` | its name |
| any `\tcPut` option | where |

### `\tcUsePlugin`

`\tcUsePlugin[<the plugin's options>]{<plugin>}`, in the preamble, loads a [plugin](PLUGINS.md). Short: `\UsePlugin`.

### `\tcPlugin`

`\tcPlugin[<options>]{<plugin>}{<still>}`: a place where it shows. Short: `\Plugin`. [Guide](PLUGINS.md#using-one)

| Option | |
|---|---|
| `view=` | which of its views (default the first) |
| `options={..}` | its options for this place only |
| `session=` | which running copy (default one for the deck) |
| `keep=` | `deck`, or `slide` to stop when the slide is left |
| `start=` | `press`, or `show` to start with the slide |
| `title=` | its name in the player |
| `link=` | what the still links to in PDFs |
| `id=` | its name |
| `from=`, `until=`, any `\tcPut` option | when and where |

### `\tcPluginOption`

`\tcPluginOption{<plugin>}{<option>}`: the value a deck gave, for a plugin's own commands.

The CHSH Game plugin adds `\tcChshJoin`, `\tcChshGame`, `\tcChshQR` and `\tcChshAddress`: [its page](../plugins/chsh-game/README.md).

## Notes, captions and links

### `\tcNote`

`\tcNote[from=<step>]{<text>}`: a speaker note, in plain text without `#`. Only in HTML built with `-N`. Short: `\Note`.
[Guide](PRESENTING.md#speaker-notes)

### `\tcCaption`

`\tcCaption[<options>]{<text>}`: what is said on a step, along the bottom of the slide. Short: `\Caption`.
[Guide](PRESENTING.md#captions-and-guided-mode)

| Option | |
|---|---|
| `step=` | the step it starts on (default: the one after the caption before) |
| `say=` | the words for the voiceover (default the caption's) |
| `audio=` | a recording of it: mp3, m4a, ogg or wav |
| `wait=` | how long guided mode stays when the voiceover is off (default: the time to read it) |

### `\tcSetCaptions`

`\tcSetCaptions{<options>}`: how captions look from here on.

| Option | |
|---|---|
| `in=`, `align=`, `width=` | where (default: the `caption` region, else the bottom of `body`, at full width) |
| `node=` | TikZ options, for a box behind the text |
| `font=` | put before the text |
| `handout=` | `last` (default) or `all` of a slide's captions in handouts and print |

### `\tcDeckLink`

`\tcDeckLink{<path>}{<text>}`: a link to another deck, its path without an ending. It opens the PDF from the PDF and the HTML from the
HTML. Short: `\DeckLink`.

## Settings of a deck

### `\tcSetTransition`

`\tcSetTransition{fade|push|zoom|morph|none}`: how HTML moves between slides, unless a slide says otherwise.

### `\tcSetDark`

`\tcSetDark{invert|keep}`: whether slides are inverted in dark mode, unless a slide says otherwise.

### `\tcSetControls`

`\tcSetControls{<list>}`: the [on-screen buttons](PRESENTING.md#on-screen-buttons) of the HTML deck, from `prev`, `next`, `play`, `voice`,
`dark`, `motion` and `explore`.

### `\tcSetGuided`

`\tcSetGuided{<list>}`: what guided mode does without being asked. A deck with this has guided mode in its HTML, with or without `-G`.
[Guide](PRESENTING.md#a-deck-that-plays-by-itself)

| In the list | |
|---|---|
| `autoplay` | the deck starts when its page opens, and waits while it is out of sight |
| `repeat` | it goes on from the first step again instead of stopping at the end |
| `wait=<seconds>` | the time for a step with no caption, no animation and no time of its own (default 4) |

## Colours

### `\tcDefineRole`

`\tcDefineRole{<Name>}{<RRGGBB>}` defines the colours `tc<Name>`, `tc<Name>Ink` and `tc<Name>Fill`. [Guide](SLIDES.md#colours-with-a-meaning)

### `\tcRole`

`\tcRole{<Name>}{<text>}`: text in that colour, bold.

### `\tcTakeaway`

`\tcTakeaway{<text>}`: a box for the one thing to remember, as wide as the line.

The style's own colours: `tcCanvas`, `tcInk`, `tcMuted`, `tcRule`, `tcPale`, `tcPanel`, `tcAccent`, `tcKey`, `tcKeyLine`. `tcPlay` is what
animations such as `Indicate` draw with.

## Style hooks

A [style](SLIDES.md#styles) may define any of these, besides the colours above.

| Command | Is |
|---|---|
| `\tcTitleFont`, `\tcBodyFont`, `\tcSmallFont`, `\tcMetaFont`, `\tcCreditFont` | fonts. Use them in slides too: `{\tcSmallFont ..}` |
| `\tcStyleBackdrop` | drawn first on every slide |
| `\tcStyleHead{<title>}{<credit>}{<number>}` | the title and footer |
| `\tcStyleMeta{<parts>}{<status>}` | the top strip |
| `\tcStylePart{<part>}`, `\tcStylePartNow{<part>}`, `\tcStylePartSep` | a part of the talk there, the current one, and what goes between them |
| `\tcStyleRole{<Name>}{<text>}` | how `\tcRole` looks |
| `\tcStyleFaded{<content>}`, `\tcStyleHighlight{<content>}` | how the `fade` and `highlight` presets look |

## For your own macros

| Command | Gives |
|---|---|
| `\tcIfMode{<mode>}{<yes>}{<no>}` | one or the other, by `slides`, `handout` or `print` |
| `\TeXCastModeName` | the mode |
| `\tcThisStep` | the step of this page; 99 in handouts and print |
| `\tcSlideName`, `\tcSlideNumber`, `\tcSlideTitle` | of this slide |
| `\tcStepLabel` | "Slide 4 · Step 2 of 3" |
| `\tcPartStrip` | the parts of the talk, the current one marked |
| `\tcStatusBadge`, `\tcStatusIcon{<status>}` | the mark for how firm the content is, with its words or alone |
| `\tcCanvasWidth`, `\tcCanvasHeight` | the slide's size, or the figure's with `size=` |
