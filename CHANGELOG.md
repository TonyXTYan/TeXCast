# Changelog

All notable changes. Dates are the LaTeX release dates used for rollback.

## 0.1.0 (2026-12-13)

First public scaffold.

- Package `texcast` with options `mode`, `style`, `short`, `slides-dir`.
- Core: modes (slides, handout, print), roles, JSON-lines manifest, fit warnings.
- Layout: 160 × 90 mm canvas, named regions, `\tcPut`, `\tcColumn`.
- Animation: `\tcAnim` with presets `appear`, `only`, `fade`, `highlight`; `\tcFrom`,
  `\tcOnly`, `\tcSwap`; TikZ keys `tc from`, `tc only`.
- Slides: `tcslide` environment, deck parts, backup slides, slide references, partial builds.
- Tools: `tools/texcast` build script, HTML player from the slide PDF.
- Examples: demo, sample talk, sample article. Tests: `l3build check`, `tests/examples.sh`.
