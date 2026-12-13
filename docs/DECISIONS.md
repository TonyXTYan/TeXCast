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
