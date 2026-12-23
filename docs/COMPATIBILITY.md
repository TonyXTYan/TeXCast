# Compatibility with journal and thesis classes

TeXCast is a package, so it should work on top of the classes people already write in.
`tests/compat/` checks that: each test document is a made-up paper or thesis in one class,
with two animated figures (`tests/compat/figures/`), built with pdfLaTeX and LuaLaTeX by
`sh tests/compat/run.sh`. The Compatibility workflow runs it on `compat/**` branches, or by hand on any other, and puts
the results table in the job summary. The same two figure files also go into a beamer deck
(`tests/compat/deck/`), which is where their animation is seen.

## Results (TeX Live 2023 on Ubuntu 24.04, December 2026)

| Class | pdfLaTeX | LuaLaTeX | Notes |
|---|---|---|---|
| REVTeX 4.2: PRL, PRA, PRX (reprint, two columns) | works | works | |
| REVTeX 4.2: PRA preprint (one column, 12 pt) | works | works | |
| Optica universal template (`optica-article`, Optics Express layout) | works | works | fetched from Optica in CI, not stored here |
| classicthesis 4.6 (on `scrreprt`) | works | fails without TeXCast too | LuaLaTeX: classicthesis asks fontspec for TeX Gyre Pagella by a name it does not find; its `subfig` option fails on its own too |
| memoir | works | works | |
| KOMA-Script `scrbook` | works | works | |
| `book` with geometry, setspace, fancyhdr, hyperref, cleveref | works | works | also with `xcolor` and options loaded after TeXCast |
| kaobook 0.9.8 (text column, margin figure, full-width `figure*`) | works | works | fetched in CI; its `kaorefs` package fails on TeX Live 2023 without TeXCast too, so the test leaves it out |
| beamer deck of the same figures, `-m all -P -T 2` | works | works | slides, handout, HTML with the presenting add-on, in-between pages |

"Works" means the document builds, every figure shows its final state in place, components
show their last still, and nothing is reported by the fit check. LaTeX's font-size warnings
(TeXCast's 8.8 pt and smaller sizes, rounded by Computer Modern) are harmless.

## What a paper or thesis gets

In any class other than beamer, a paper's PDF shows every figure in its final state. Its
animation comes from its figure deck (decision 43): the print build writes a beamer deck of
every figure the paper takes with `\tcSlide`, and `tools/texcast -H paper.tex` builds it as
`paper-figures.pdf` and `paper-figures.html`, where each figure loops by itself (decision 44).
Macros of the paper's own that its figures use go in a file named by the `deck-preamble=`
option. Whole papers and theses become a web page with `-W`
([PAPERS.md](PAPERS.md#web-editions)): all the classes above but Optica's are tried with latexml-oxide, and
`tests/compat/readers.sh` makes one in each. LaTeXML manages fewer ([Choosing the converter](PAPERS.md#choosing-the-converter)).

A figure meant for a page, not a screen, should have its own size:
`\begin{tcslide}[size={86}{54}]` for a one-column figure (decision 42). It prints at that
size, so its text prints at the size it was written; `tests/compat/figures/fig-pulse.tex` is
an example.

## Known limits

- A slide without `size=` is a 160 × 90 mm canvas scaled to the line width. In a two-column
  journal (about 86 mm) it is drawn at about half size, so its body text (8.8 pt) prints at
  under 5 pt. Use `size=` for such figures.
- A figure wider than its line (a column figure in a kaobook margin) is scaled down to fit,
  and the fit check says so.
- In print, a slide with title and footer still says "Slide n" in its footer; use `size=` or
  `layout=plain` for figures that should look like figures.
- A figure written inline in a paper (a `tcslide` in the paper itself) is not in its figure
  deck; put it in a file of its own.

## Preview

The Compatibility workflow keeps what it builds (for each document: its PDF with both engines,
its figure deck as looping HTML and PDF, and, from an experiment before `-W`, the whole paper as HTML through
Ubuntu's LaTeXML with each figure shown live from the figure deck; and the beamer deck's PDFs
and HTML) as the run's `compat-preview` artifact. Started by hand on a `claude/dev/<name>` branch it
then runs `pages.yml`, which publishes the site with every current preview: this one at
`dev/<name>/`, listed on the previews page `dev/` and in `previews.json` (decisions 45 and 73). Its pages
ask search engines not to index them, and the preview stays until the branch is deleted.

## Adding a class

Add a made-up document under `tests/compat/<group>/` that shows `fig-pulse` and
`fig-component` in figures, loading the class the way its own template does. Classes that are
not in TeX Live are fetched in `.github/workflows/compat.yml`; check their licence first, and do
not store them in this repository unless it allows that.
