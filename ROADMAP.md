# TeXCast roadmap

A plan, not a promise. Versions follow the rules in [CONTRIBUTING.md](CONTRIBUTING.md):
minor and patch releases never break existing documents.

## v0.1: scaffold (current)

- Repository, LPPL 1.3c licence, versioning rules and LaTeX release dates for rollback.
- Regression tests (`l3build check`) and example builds (`tests/examples.sh`) on a made-up sample.
- A tiny demo: one slide, one animation, to PDF and HTML.
- Early drafts of the layout and animation interfaces, so the demo and sample talk work.

## v0.2: layout

- Grid, columns, and `align` / `width` keys, settled and documented.
- Works on top of Beamer, `article` and REVTeX.

## v0.3: animation and a real talk

- Animation presets plus per-animation script overrides.
- Built (decisions 59 to 62): Manim's animations as `\tcPlay`, and formula morphs symbol by symbol.
- PDF through LuaLaTeX as the reference output.
- First real talk deck built with TeXCast.

## v0.4: HTML

- HTML through latexml-oxide, with a binding that reads the same shared configuration.
- Tests that build every sample both ways (PDF and HTML).
- Alt text for figures and slides (slides: each step's text, read from the PDF, is in the page).
- Built (decision 47): web editions of papers, theses and books (`tools/texcast -W`), with the
  styles and reader preferences below; kaobook's margin layout. Next: more classes (memoir,
  KOMA-Script, classicthesis) and the kaobook manual and textbook readers built here too.
- Planned, now built as web editions: HTML styles and reader preferences for papers and theses.
  - A kaobook-style layout: a content column with a margin column beside it.
  - Reader preferences in the page: dark mode, which side the margin goes on, and figures
    inline as placed in the LaTeX or overridden (for example moved to the margin).
  - Figures drawn at their printed size by default; the reader can change the size in the
    page's view settings.
  - Click or tap a figure to zoom into it.
- Figures that animate in place in a paper's or thesis's HTML (built in the web editions:
  each figure plays its steps in place, with Play, step and enlarge buttons).
  - By default each figure loops by itself, like a GIF, with no click needed (decision 44).
  - A figure built to be stepped through (sub-figures a, b, c, d, or moving between parts to
    explain it) steps only when the reader clicks or taps. Authors build those only when the
    figure can't be explained without them.
  - One setting in the page's view settings turns all animation on or off.
  - Until then, `tools/texcast -H` on a paper builds its figure deck: the paper's figures as
    a beamer deck, with HTML where each figure loops (decision 43).

## v0.5: fast feedback

- Watch mode with a browser preview.
- Click a slide to jump to its source.
- Compile caching so one changed slide rebuilds quickly.

## v1.0: stable

- Stable public interface.
- Thesis support, including a lean book class in the spirit of kaobook.

## Later, maybe

- AI-ready output: source LaTeX kept with each equation, figure descriptions for agents.
- Click-to-edit, or a small desktop editor.
