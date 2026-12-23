# Slides and layout

- [A slide](#a-slide)
- [A deck of many files](#a-deck-of-many-files)
- [Placing things](#placing-things)
- [Steps](#steps)
- [Colours with a meaning](#colours-with-a-meaning)
- [Pictures, sequences and web pages](#pictures-sequences-and-web-pages)
- [Slide transitions](#slide-transitions)
- [Styles](#styles)

Each command here is listed with all its options in [All commands](COMMANDS.md).

## A slide

```latex
\begin{tcslide}[steps=2,credit={Textbook result},status=analysis,status-text={derived}]{The title}
  \Put[in=figure,align=center]{A figure}
  \Column{Text beside it.\par \From{2}{And a second point.}}
\end{tcslide}
```

The options of the slide:

- `steps=3` is the number of build steps. `steps=auto` counts them from what is on the slide.
- `layout=split` (the default) has a figure on the left and a column on the right, `full` has no column, and
  `plain` has no title or footer: a cover, or a picture over the whole slide.
- `credit={..}` is the source line in the footer.
- `status=` marks how firm the content is, top right: `measured`, `analysis`, `model` or `proposed`.
  `status-text={..}` says it in words.
- `name=` names the slide for links and references.

Inside, a slide is a TikZ picture in millimetres. So you can draw on it directly, and each region is a node
called `tc-` and its name:

<!-- live -->
```latex
\begin{tcslide}[layout=plain]{}
  \foreach \r in {meta,title,figure,column,foot}
    {\draw[tcMuted,dashed] (tc-\r.south west) rectangle (tc-\r.north east);
     \node[text=tcMuted] at (tc-\r) {\texttt{\r}};}
\end{tcslide}
```

`body` is `figure` and `column` together, and `page` is the whole slide.

## A deck of many files

Keep each slide in its own file. One slide can then serve a short talk, a long one and a paper, and its
number is never typed.

<!-- sketch -->
```latex
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\tcDeckParts{Question,Scattering,Answer}   % shown in the top strip
\begin{document}
\Slide{title}                              % slides/title.tex
\Part{Question}
\Slide{why-blue}
\Part{Scattering}
\Slide{rayleigh}
\Backup                                    % from here: B1, B2, ..
\Slide{sunset}
\end{document}
```

`\SlideRef{sunset}` gives a slide's number, `B1` here. It is only the number: `\hyperlink{sunset}{\SlideRef{sunset}}`
makes it a link. `slides-dir=` in `\usepackage` names another folder.
While you work on one slide, `tools/texcast -f rayleigh deck.tex` builds only that one.

The whole of this deck: [Why the sky is blue](../examples/sample-deck/deck.tex).

## Placing things

`\Put[<keys>]{<content>}` puts the content in a region (`in=`, by default `body`) and lines up its own edge or
corner with the region's (`align=`, by default `north west`).

A **grid** divides a region into equal columns. `col=2/3` is the second of three, and `span=2` makes it two wide:

<!-- live -->
```latex
\begin{tcslide}[layout=full]{A grid}
  \foreach \i in {1,2,3}
    {\Put[in=body,col=\i/3,align=north,id=c\i]{\tikz\fill[tcRule] (0,0) rectangle (44mm,24mm);}}
  \Put[below=c1]{one}
  \Put[below=c2]{two}
  \Put[below=c3]{three}
  \Put[in=body,col=2/3,span=2,align=south west,width=full]{This text starts at the second column and is two columns
    wide, because of \texttt{col=2/3}, \texttt{span=2} and \texttt{width=full}.}
\end{tcslide}
```

**Next to something.** Give an item an `id=`, and place others with `below=`, `above=`, `left=` or `right=` that
id, `gap=` millimetres away (2 by default). `align=` still lines up the other direction.

**Width.** Text does not wrap by itself. `width=70` wraps it at 70 mm, and `width=full` at the width of the region or
grid cell.

**The column.** `\Column{..}` is one block of flowing text in the right-hand column. Use one per slide, with
`\From` inside it.

**Anything else** goes to TikZ: `node={draw=tcRule,rounded corners}` sets options of the node.

Offsets are left out on purpose: they break when the text or the font changes. An item that must sit at an exact spot can
be drawn with TikZ, in millimetres from the lower left corner.

## Steps

| Write | For |
|---|---|
| `\From{2}{..}` | shown from step 2 on |
| `\Only{2}{..}` | shown on step 2, taking no space otherwise |
| `\Swap{3}{before}{after}` | `after` takes the place of `before` on step 3 |
| `\Anim[from=2,until=3,preset=highlight]{..}` | the general form |
| `\Put[from=2,until=3]{..}` | the same keys on a placed item |
| `\draw[tc from=2]`, `\draw[tc only=2-3]` | parts of a TikZ drawing |

The presets are `appear` (keeps its space while hidden), `only` (takes none), `fade` (dimmed from `until` on) and
`highlight` (always there, marked from `from` to `until`).

<!-- live -->
```latex
\begin{tcslide}[steps=3,layout=full]{The four presets}
  \Put[in=body,align=north west,from=2,until=2]{\texttt{appear}: here on step 2}
  \Put[in=body,align=north east,until=2,preset=fade]{\texttt{fade}: dimmed from step 2 on}
  \Put[in=body,align=west,from=2,until=2,preset=highlight]{\texttt{highlight}: marked on step 2}
  \Put[in=body,align=east]{\Swap{3}{\texttt{only}: before}{\texttt{only}: after}}
  \Put[in=body,align=south]{\tikz[x=1mm,y=1mm]{
    \draw[tcRule] (0,0) -- (60,0);
    \draw[tcInk,thick,tc from=2] (0,0) -- (30,12);
    \draw[tcInk,thick,tc from=3] (30,12) -- (60,0);}}
\end{tcslide}
```

**The final state** is what handouts and print show: what is left when every step has run. Something with an `until`
is gone by then (`appear`, `only`), dimmed (`fade`) or plain (`highlight`). A `highlight` with no `until` stays marked.

These come and go. To move something, draw it, or turn it into something else, see [Animations](ANIMATIONS.md) and
[Moving and live figures](FIGURES.md).

## Colours with a meaning

A role is a meaning that a colour keeps through a document. `\tcDefineRole{Sky}{1F5FBF}` defines three
colours: `tcSky`, `tcSkyInk` (darker, for text) and `tcSkyFill` (pale, for areas).

<!-- live -->
```latex
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\tcDefineRole{Sky}{1F5FBF}
\tcDefineRole{Sun}{B87900}
\begin{document}
\begin{tcslide}[layout=full]{Two roles}
  \Put[in=body,align=west,id=a]{\tikz\fill[tcSky] circle (9mm);}
  \Put[right=a,gap=6,width=60]{At noon the sky is \tcRole{Sky}{blue}, and at sunset \tcRole{Sun}{orange}.}
  \Put[in=body,align=south,width=full]{\tcTakeaway{\texttt{tcTakeaway} puts the one thing to remember in a box.}}
\end{tcslide}
\end{document}
```

The style has colours of its own to use too: `tcInk` (text), `tcMuted` (secondary text), `tcRule` (thin lines),
`tcPale` and `tcPanel` (quiet areas), `tcKey` (highlight) and `tcCanvas` (the background).

## Pictures, sequences and web pages

A single picture is `\Put[..]{\includegraphics[width=70mm]{plot}}`.

**A sequence** shows one picture a step, in the same place. The last one stays, and is the one in the handout:

<!-- live -->
```latex
\begin{tcslide}[steps=3]{Three pictures, one place}
  \Frames[in=figure,align=center,graphics={width=70mm}]{example-image-}{a,b,c}
  \Column{\texttt{plot-} and \texttt{\{1,...,6\}} would show \texttt{plot-1} to \texttt{plot-6}.}
\end{tcslide}
```

**A web page** runs over a still picture in the HTML deck, while PDFs show the still, as a link:

<!-- sketch -->
```latex
\Embed[in=figure,align=center,url=sim.html,link=https://example.org/sim.html]{%
  \includegraphics[width=80mm]{sim-still}}
```

`url=` may be relative to the HTML file; put the page beside it. A figure that should follow the steps of your deck is
better as a [component](FIGURES.md#components-figures-drawn-by-a-script), and something that has to keep running
between slides as a [plugin](PLUGINS.md).

## Slide transitions

In HTML each slide fades in. `transition=` on a slide changes how the deck moves onto it (and back off it): `fade`,
`push`, `zoom`, `morph` or `none`. `\tcSetTransition{push}` sets it for the deck. PDFs have no transitions.
`morph` glides matching objects from one slide to the next: see
[the morph transition](PRESENTING.md#the-morph-transition).

## Styles

A style sets colours, type and decoration, and never positions, so content stays where it is under any style.
`\usepackage[style=mine]{texcast}` reads `texcast-style-mine.tex`, from beside your document. The easiest way to
write one is to define what differs, then read the default, which fills in the rest:

<!-- file: texcast-style-mine.tex -->
```latex
% texcast-style-mine.tex: fonts and decoration first, then the default, then colours
\providecommand\tcTitleFont{\fontsize{18}{21}\selectfont\itshape}
\input{texcast-style-default}
\definecolor{tcCanvas}{HTML}{FFFBF2}
\definecolor{tcInk}{HTML}{3A2B1A}
```

<!-- live -->
```latex
\documentclass[aspectratio=169]{beamer}
\usepackage[style=mine,short]{texcast}
\begin{document}
\begin{tcslide}[credit={Set in a style of its own}]{A warmer slide}
  \Put[in=body,align=center]{The same layout, in other colours and type.}
\end{tcslide}
\end{document}
```

What a style may define is listed under [Style hooks](COMMANDS.md#style-hooks). A style can also move the regions, with
`\tcDefineRegion`.
