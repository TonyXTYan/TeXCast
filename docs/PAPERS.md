# Papers, theses and books

TeXCast works on top of the class you already use: `article`, REVTeX, `book`, KOMA-Script, memoir, kaobook.
There a slide file becomes a figure in its final state, and the build script makes two kinds of HTML from it.
[Journal and thesis classes](COMPATIBILITY.md) lists what has been tried.

- [A slide as a figure](#a-slide-as-a-figure)
- [Figures at their printed size](#figures-at-their-printed-size)
- [The animated figures of a paper](#the-animated-figures-of-a-paper)
- [Web editions](#web-editions)
- [Choosing the converter](#choosing-the-converter)
- [When a package comes out wrong](#when-a-package-comes-out-wrong)

## A slide as a figure

Keep the figure in a file of its own and take it with `\tcSlide`, in a talk and in the paper alike:

<!-- file: figures/decay.tex -->
```latex
\begin{tcslide}[name=decay,steps=2,size={84}{45}]{}
  \tcPut[in=page,align=center]{\begin{tikzpicture}[x=1mm,y=1mm]
    \draw[tcRule,->] (0,0) -- (70,0) node[below left] {$t$};
    \draw[tcRule,->] (0,0) -- (0,35);
    \draw[tcInk,thick,domain=0:66,samples=60,tc from=2] plot (\x,{32*exp(-\x/22)});
  \end{tikzpicture}}
\end{tcslide}
```


```latex
\documentclass{article}
\usepackage[slides-dir=figures]{texcast}
\begin{document}
\begin{figure}
  \centering
  \tcSlide{decay}
  \caption{Exponential decay.}
\end{figure}
\end{document}
```

Build it with `tools/texcast paper.tex`, or with your own build once LaTeX can find the package
([Without the build script](BUILDING.md#without-the-build-script)).

## Figures at their printed size

A slide is 160 mm wide, so in an 86 mm journal column it prints at about half size, and its text with it. Give
a figure its own size instead: `size={84}{45}`, as above. It then prints at that size, its text at the size it was
written, with no title or footer. On a deck page it is drawn at that size in the middle; `deck-size=fit` fills the page.

## The animated figures of a paper

```sh
tools/texcast -H paper.tex
```

builds the paper, and also `paper-figures.html` and `paper-figures.pdf`: every figure that the paper takes with `\tcSlide`, as a deck in
which each figure loops by itself. L stops and starts the loop. This is the thing to put on a website beside a paper.
`-A gif` makes [a GIF of each figure](BUILDING.md#a-gif-or-a-video), `paper-figures-decay.gif`, and `-A mp4` or `-A mov` a video.

Commands of your own that the figures use go in a file named by `deck-preamble=` in `\usepackage`, so that the figure deck
knows them too. A figure written straight into the paper is left out, and the build says so.

## Web editions

```sh
tools/texcast -W paper.tex
```

also writes `paper.html`: the whole paper as a page to read on a screen, with the PDF beside it. It has contents, settings for
theme, text size, figure size and layout, and each `\tcSlide` figure live in its place, which plays its
steps, and has buttons to pause, step and enlarge it. Journal classes read as an article, in two columns where the paper prints in two. `book`,
`report` and kaobook read as a book, kaobook with its margin notes and margin figures, after the layout of
Federico Marotta's [kaobook](https://github.com/fmarotta/kaobook).

Keep `paper.pdf` beside `paper.html`: the page links to it. Everything else is inside the one file.

Seven examples, built from the sources in this repository, are on the front page: four of the
[documents](https://tonyxtyan.github.io/TeXCast/#documents), and [one thesis in three more classes](https://tonyxtyan.github.io/TeXCast/#theses).

## Choosing the converter

A web edition's text goes through a converter from LaTeX to HTML, and it does the hardest part of the work. TeXCast works with
two: LaTeXML, written by Bruce Miller and Deyan Ginev at NIST, and latexml-oxide, Deyan Ginev's version in Rust. It uses
latexml-oxide when it is installed:

| | [latexml-oxide](https://github.com/dginev/latexml-oxide) | [LaTeXML](https://math.nist.gov/~BMiller/LaTeXML/) |
|---|---|---|
| `article`, REVTeX, `book`, kaobook | works | works |
| KOMA-Script, classicthesis | works | does not finish |
| memoir | works | loses the headings and figures |
| Time for the text of a short paper | about 0.3 s | 2 to 3 s |
| State | beta; tested with 0.8.0 | long established; tested with 0.8.8 |

latexml-oxide is LaTeXML rewritten in Rust, and arXiv makes its HTML papers with it. The PDFs and the figures take most of a
build with either.

To install latexml-oxide:

```sh
brew install dginev/tap/latexml-oxide          # on a Mac
sh TeXCast/tools/pages/latexml-oxide.sh ~/bin   # on Linux, x86-64
```

The second fetches the version that TeXCast is tested with; `~/bin` has to be on your `PATH`. For other systems see
[its own instructions](https://github.com/dginev/latexml-oxide/blob/main/docs/INSTALL.md). The first web edition can take up to a minute longer,
while it prepares itself for your TeX Live; let that finish.

To choose one yourself, for example to compare the two:

```sh
TEXCAST_CONVERTER=latexml tools/texcast -W paper.tex
TEXCAST_CONVERTER=latexml-oxide tools/texcast -W paper.tex
```

A long thesis may need more than the ten minutes that the converter gets: set `TEXCAST_LATEXML_TIMEOUT`, in seconds.

## When a package comes out wrong

The converter reads most packages as LaTeX does. One that it cannot follow may come out plain or be left out, and the build lists the errors as
`latexml: ..`; the whole log is `build/aux/web/latexml.txt`. You can then tell latexml-oxide what the package's commands mean, in a file named after
the package beside your paper, here `mypkg.sty.rhai`:

```
RequirePackage("amsmath");
DefMacro("\\ket{}", "\\left|#1\\right\\rangle");
DefMacro("\\printonly{}", "");
```

It is read in place of the package, for the web edition only. LaTeXML's are written in Perl and end in `.ltxml`. TeXCast's own, for itself and for kaobook, are in
[`tools/web`](https://github.com/TonyXTYan/TeXCast/tree/main/tools/web).
