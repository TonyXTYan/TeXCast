# Changelog

All notable changes. Dates are the LaTeX release dates used for rollback.

## Unreleased

New features only; existing documents build and look the same.

- `\tcFrames[keys]{prefix}{list}`: a sequence of images, one per build step, in one place
  (new file `texcast-media.sty`).
- `\tcEmbed[keys]{still}`: a live web page over a still. PDFs show the still as a link;
  the HTML player loads the page in a frame while its slide is on screen. The manifest
  gains `{"embed":..}` records with the embed's place on the canvas in mm.
- `tools/texcast -S`: strict mode, fails when any content does not fit.
- `\tcPut` now checks that content placed in a region fits it, and logs a `TeXCast fit:`
  line when it is wider or taller (the PDF is unchanged).
- Fit lines give lengths to 0.1 mm and are no longer cut in two by the log's line length.
- Example `examples/media`, built by `tests/examples.sh` and published on the Pages site.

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
