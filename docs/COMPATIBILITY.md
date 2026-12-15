# Compatibility with journal and thesis classes

TeXCast is a package, so it should work on top of the classes people already write in.
`tests/compat/` checks that: each test document is a made-up paper or thesis in one class,
with two animated figures (`tests/compat/figures/`), built with pdfLaTeX and LuaLaTeX by
`sh tests/compat/run.sh`. The Compatibility workflow runs it on `compat/**` branches and puts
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

In any class other than beamer, TeXCast has one output: print, with every figure in its final
state. `tools/texcast -m slides`, `-m all` or `-H` on such a document now says so and builds
print (decision 41). To see a figure animate, `\tcSlide` the same figure file in a beamer deck,
as `tests/compat/deck/figures-deck.tex` does; HTML for whole papers is planned with LaTeXML
(roadmap v0.4).

## Known limits

- A slide is a 160 × 90 mm canvas scaled to the line width. In a two-column journal (about
  86 mm) it is drawn at about half size, so its body text (8.8 pt) prints at under 5 pt; in a
  kaobook margin at about a third. Full-width figures and thesis pages are fine.
- In print, a slide with title and footer still says "Slide n" in its footer; use
  `layout=plain` for figures that should look like figures.

## Adding a class

Add a made-up document under `tests/compat/<group>/` that shows `fig-wave` and
`fig-component` in figures, loading the class the way its own template does. Classes that are
not in TeX Live are fetched in `.github/workflows/compat.yml`; check their licence first, and do
not store them in this repository unless it allows that.
