# TeXCast roadmap

A plan, not a promise. Versions follow the rules in [CONTRIBUTING.md](CONTRIBUTING.md):
minor and patch releases never break existing documents.

The version is still 0.1.0. Much of what was planned for later versions is already built on `main`, so each one below says what is
built and what is left. The [changelog](CHANGELOG.md) has the details.

## v0.1: scaffold (2026-12-13)

- Repository, LPPL 1.3c licence, versioning rules and LaTeX release dates for rollback.
- Regression tests (`l3build check`) and example builds (`tests/examples.sh`) on a made-up sample.
- A tiny demo: one slide, one animation, to PDF and HTML.
- Early drafts of the layout and animation interfaces, so the demo and sample talk work.

## v0.2: layout

Built:

- Grid, columns, and `align` / `width` keys, documented in [Slides and layout](docs/SLIDES.md).
- Works on top of Beamer, `article`, REVTeX and the usual thesis classes ([Compatibility](docs/COMPATIBILITY.md)).

Left:

- Settle the layout keys, so that they no longer change.

## v0.3: animation and a real talk

Built:

- Animation presets, tweened values, morphs, and components drawn by a script (decisions 12 to 18, 27).
- Manim's animations as `\tcPlay`, and formula morphs symbol by symbol (decisions 59 to 62).
- PDF through LuaLaTeX as the reference output.
- A real talk: the [special relativity showcase](https://tonyxtyan.github.io/demo_TeXCast_SRKit/showcase/showcase.html).

Left:

- Scripts for a single item (`script=`): a deck can name one, but has no direct way to load it.

## v0.4: HTML

Built:

- Web editions of papers, theses and books (`tools/texcast -W`, decisions 47 and 64), with kaobook's margin layout, memoir, KOMA-Script
  and classicthesis.
- In the page: dark mode, text size, the side the margin goes on, figures at their printed size or as wide as the column, and one setting
  that turns all animation on or off.
- Figures that play in place, by themselves, with buttons to pause, step and enlarge.
- A paper's figures as a looping deck (`-H`, decisions 43 and 44), and as GIFs and videos (`-A`, decision 69).
- The text of each slide step in the page, and a text for each figure of a web edition, for screen readers.

Left:

- The kaobook manual and the relativity textbook in the gallery, built here like the other documents.
- Figures moved to the margin, or back, by the reader.
- A figure that steps only when the reader clicks or taps, for the few that cannot be explained by a loop.
- Tests that compare the PDF and the HTML of every sample.

## v0.5: fast feedback

- Watch mode with a browser preview.
- Click a slide to jump to its source.
- Compile caching so one changed slide rebuilds quickly. (`-f` already builds only the slides you name.)

## v1.0: stable

- Stable public interface.
- Thesis support, including a lean book class in the spirit of kaobook.

## Later, maybe

- AI-ready output: source LaTeX kept with each equation, figure descriptions for agents.
- Click-to-edit, or a small desktop editor.
