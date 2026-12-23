# Getting started

TeXCast turns one LaTeX source into slides, a handout, print figures and an animated HTML deck.
It is a package, not a document class: slides are Beamer frames underneath, and the same slide can
be a figure in an article or a thesis.

> **This is an early version (0.1.0).** It is tested on every change, but commands and options may still
> change before 1.0. The [changelog](../CHANGELOG.md) lists what does.

- [A first deck](#a-first-deck)
- [Install](#install)
- [Build it](#build-it)
- [What you get](#what-you-get)
- [How a slide works](#how-a-slide-works)
- [Where to go next](#where-to-go-next)

## A first deck

<!-- live -->
```latex
\documentclass[aspectratio=169]{beamer}
\usepackage[short]{texcast}
\begin{document}

\begin{tcslide}[steps=3]{Why is the sky blue?}
  \Put[in=figure,align=center]{\tikz\fill[cyan!60!blue!60] (0,0) circle (18mm);}
  \Column{Sunlight holds every colour.\par\medskip
    \From{2}{Air scatters blue light the most.}\par\medskip
    \From{3}{So blue reaches us from every part of the sky.}}
\end{tcslide}

\end{document}
```

`steps=3` makes three build steps. `\Put` places something by region and alignment, `\Column` fills the
right-hand column, and `\From{2}{..}` shows its text from step 2 on.

## Install

TeXCast is not on CTAN yet, so clone the repository:

```sh
git clone https://github.com/TonyXTYan/TeXCast.git
```

You need:

| For | Install |
|---|---|
| Slides, handouts, print | TeX Live 2023 or newer (or MacTeX), with `latexmk` |
| HTML | Python 3 and Poppler (`pdftocairo`, `pdftotext`); the Python package `pypdf` keeps links clickable |
| Figures drawn by a script, and `\tcPlay` | Node.js and `rsvg-convert` (librsvg) |
| GIFs and videos of a deck (`-A`) | Chrome or Chromium, Node.js and [ffmpeg](https://ffmpeg.org/) |
| Web editions of papers and books (`-W`) | [latexml-oxide](https://github.com/dginev/latexml-oxide) (best for thesis classes), or LaTeXML ([Choosing the converter](PAPERS.md#choosing-the-converter)) |

On Debian or Ubuntu:

```sh
sudo apt-get install latexmk texlive-luatex texlive-latex-extra texlive-pictures \
  texlive-fonts-recommended poppler-utils python3-pypdf librsvg2-bin nodejs latexml
```

On a Mac, MacTeX has the LaTeX side, and Homebrew the rest:
`brew install poppler librsvg node dginev/tap/latexml-oxide`, and `python3 -m pip install pypdf`. The tests run on Ubuntu 24.04 with the versions in
[`VERSIONS.md`](../VERSIONS.md).

## Build it

Save the deck above as `talk.tex` and run the build script from wherever you cloned TeXCast:

```sh
TeXCast/tools/texcast -m all -H talk.tex
```

It finds the package by itself, so nothing has to be installed into your TeX tree. The files go to
`build/` beside `talk.tex`:

| File | What it is |
|---|---|
| `build/talk.pdf` | the slides, one page a step |
| `build/talk-handout.pdf` | the handout, one page a slide, as it looks at the end |
| `build/talk.html` | the animated deck, one file with everything in it |

Open `talk.html` in a browser and press → to step on. For a talk, build with `-P` instead of `-H`: it adds a
presenter window, an overview and more ([Presenting](PRESENTING.md)). All the options are in
[Building and options](BUILDING.md).

## What you get

The same source, in three modes:

| Mode | Class | Shows |
|---|---|---|
| `slides` | Beamer | every step, a page each |
| `handout` | Beamer | each slide once, in its final state |
| `print` | any other (`article`, REVTeX, `book`, ..) | slides as figures, in their final state |

The mode follows from the class, so you rarely set it. HTML is made from the slides.

Print is how a slide becomes a figure. Keep it in a file of its own, `slides/sky.tex`, and use it in a paper:

<!-- sketch -->
```latex
\documentclass{article}
\usepackage[short]{texcast}
\begin{document}
\begin{figure}
  \Slide{sky}                      % reads slides/sky.tex
  \caption{Why the sky is blue.}
\end{figure}
\end{document}
```

See [Papers, theses and books](PAPERS.md) for figures sized for a journal column, and for HTML editions of
whole papers.

## How a slide works

Three ideas carry most of it.

**The canvas is fixed.** Every slide is 160 × 90 mm, whatever the style, and has named regions. You say
where something goes with a region and an alignment, not with offsets:

<!-- live -->
```latex
\begin{tcslide}[layout=full]{Regions, not offsets}
  \Put[in=body,align=north west]{north west}
  \Put[in=body,align=center,id=mid]{center}
  \Put[below=mid]{below the last one}
  \Put[in=body,align=south east,width=50]{south east, wrapped at 50 mm}
\end{tcslide}
```

**Steps are numbers.** Something shows `from` a step and, if you like, `until` one. Hidden content keeps its
space, so nothing jumps.

<!-- live -->
```latex
\begin{tcslide}[steps=3,layout=full]{Steps}
  \Put[in=body,align=west]{Always here}
  \Put[in=body,align=center,from=2]{From step 2}
  \Put[in=body,align=east,from=2,until=2]{Only on step 2}
\end{tcslide}
```

**What does not fit is reported.** The build prints a line for anything wider or taller than its region, such as
`fit: slide 3 (sky) page 7: column needs 71.3 mm, limit 65.2 mm`. With `-S` that fails the build.

## Where to go next

- [Slides and layout](SLIDES.md): decks of many files, regions, grids, colours, pictures, styles.
- [Animations](ANIMATIONS.md): `\tcPlay{Write}{formula}` and the rest of Manim's animations, and formulas that
  rearrange symbol by symbol.
- [Moving and live figures](FIGURES.md): things that move between steps, and figures drawn by your own script, with
  sliders.
- [Presenting](PRESENTING.md): keys, the presenter window, speaker notes, captions, dark mode.
- [Papers, theses and books](PAPERS.md) and [Plugins](PLUGINS.md).
- [All commands](COMMANDS.md): every command and option on one page.

**Long and short names.** Every command starts with `\tc`: `\tcPut`, `\tcColumn`. The `short` option adds names
without it, `\Put` and `\Column`, wherever they are still free. The guides use the short ones.
