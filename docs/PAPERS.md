# Papers, theses and books

TeXCast works on top of the class you already use: `article`, REVTeX, `book`, KOMA-Script, memoir, kaobook.
There a slide file becomes a figure in its final state, and the build script makes two kinds of HTML from it.
[Journal and thesis classes](COMPATIBILITY.md) lists what has been tried.

- [A slide as a figure](#a-slide-as-a-figure)
- [Figures at their printed size](#figures-at-their-printed-size)
- [The animated figures of a paper](#the-animated-figures-of-a-paper)
- [Web editions](#web-editions)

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

Commands of your own that the figures use go in a file named by `deck-preamble=` in `\usepackage`, so that the figure deck
knows them too. A figure written straight into the paper is left out, and the build says so.

## Web editions

```sh
tools/texcast -W paper.tex
```

also writes `paper.html`: the whole paper as a page to read on a screen, with the PDF beside it. It has contents, settings for
theme, text size, figure size and layout, and each `\tcSlide` figure live in its place, which plays its
steps and enlarges on a click. Journal classes read as an article, in two columns where the paper prints in two. `book`,
`report` and kaobook read as a book, kaobook with its margin notes and margin figures.

Web editions need [latexml-oxide](https://github.com/dginev/latexml-oxide) or LaTeXML. With latexml-oxide, REVTeX, `book`,
memoir, KOMA-Script, classicthesis and kaobook all work; LaTeXML does not manage memoir, KOMA-Script or classicthesis.
A class or package that the converter does not know may come out plain. Four examples, built from the sources in this repository, are
under [Examples](https://tonyxtyan.github.io/TeXCast/#documents).
