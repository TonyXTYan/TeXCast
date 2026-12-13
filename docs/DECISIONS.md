# Design decisions

Short records of technical choices and the reasons for them. New decisions go at the end.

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
restarting when the slide is shown again. The frame has no sandbox, because an embed is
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
