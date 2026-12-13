# Files in TeXCast

This list names the files that make up the Work for the LaTeX Project Public License.

## Package (`tex/`)

- `texcast.sty`: main package, options, release dates
- `texcast-core.sty`: modes, roles, manifest, fit checks
- `texcast-layout.sty`: canvas, regions, `\tcPut`, `\tcColumn`
- `texcast-anim.sty`: steps and animation presets
- `texcast-slides.sty`: `tcslide`, deck parts, references
- `texcast-media.sty`: image sequences (`\tcFrames`) and live embeds (`\tcEmbed`)
- `texcast-style-default.tex`: default colours and fonts

## Tools (`tools/`)

- `texcast`: build script
- `html/steps2html.py`, `html/player.css`, `html/player.js`: HTML player

## Tests

- `build.lua`, `testfiles/*.lvt`, `testfiles/*.tlg`, `tests/examples.sh`, `tests/expected.txt`

## Examples and documentation

- `examples/`, `docs/`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`,
  `MANIFEST.md`, `VERSIONS.md`, `LICENSE`
