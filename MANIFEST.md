# Files in TeXCast

This list names the files that make up the Work for the LaTeX Project Public License.

## Package (`tex/`)

- `texcast.sty`: main package, options, release dates
- `texcast-core.sty`: modes, roles, manifest, fit checks
- `texcast-layout.sty`: canvas, regions, `\tcPut`, `\tcColumn`
- `texcast-play.sty`: played animations (`\tcPlay`), named symbols (`\tcSym`), numbers (`\tcDecimal`), symbol morphs
- `texcast-anim.sty`: steps, animation presets and scripts (`\tcUseScript`)
- `texcast-slides.sty`: `tcslide`, deck parts, references, speaker notes, captions, on-screen buttons, links between decks
- `texcast-media.sty`: image sequences (`\tcFrames`) and live embeds (`\tcEmbed`)
- `texcast-tween.sty`: tweened values, moving content, morphs, components (`\tcComponent`), their labels (`\tcLabel`) and controls (`\tcControl`)
- `texcast-plugin.sty`: plugins (`\tcUsePlugin`, `\tcPlugin`) and `\tcPut[dark=keep]`
- `texcast-style-default.tex`: default colours and fonts

## Tools (`tools/`)

- `texcast`: build script
- `html/steps2html.py`, `html/player.css`, `html/player.js`, `html/motion.js`, `html/theme.js`: HTML player, its motion setting and dark mode
- `html/tween.js`: how values move between key steps (player and stills)
- `html/stills.js`: PDF stills of components
- `html/play.js`: played animations and symbol morphs (player and PDFs); `html/plays.js`: their PDF pictures;
  `html/svgparts.py`: takes an object's page apart into glyphs and lines
- `html/present.js`, `html/pair.js`, `html/present.css`: presenting add-on for the HTML player, and how its two windows find each other
- `pages/gallery.py`: install the example gallery, render print views and format source downloads
- `html/loop.js`: looping add-on for the HTML player (figures that play by themselves)
- `html/film.js`: films an HTML deck as a GIF, MP4, MOV or WebM (`texcast -A`)
- `html/guide.js`: guided mode for the HTML player (the deck plays itself, when asked or when its page opens, with a voiceover)
- `html/plugins.py`, `html/plugins.js`, `html/plugins.css`, `html/plugin-frame.js`,
  `html/plugin-frame.css`: plugins: putting them in the page, running them, and the inside of their frame
- `web/edition.py`, `web/reader.css`, `web/kaobook.css`, `web/reader.js`: web editions of papers,
  theses and books (`texcast -W`) and their reader
- `web/texcast.sty.rhai`, `web/kaobook.cls.rhai`: latexml-oxide bindings for TeXCast and kaobook
- `web/texcast.sty.ltxml`, `web/kaobook.cls.ltxml`: the same for LaTeXML
- `pages/latexml-oxide.sh`: fetch latexml-oxide for the site and the tests
- `pages/editions.sh`, `pages/sources.py`, `pages/kaobook.sh`: build the gallery's documents from
  `examples/` with their source files, and fetch kaobook for them
- `pages/docs.py`, `pages/docs.html`, `pages/docs.css`, `pages/docs.js`: build the documentation pages from the guides
- `pages/previews.sh`, `pages/previews_manifest.py`: the Pages site's branch previews, previews page and `previews.json`
- `stress/`: the stress test: its page (`index.html`, `stress.js`), `build.sh`, and the deck it plays (`deck/`)
- `check/`: the browser check: its page (`index.html`, `check.css`, `check.js`), `build.sh`, and what it plays (`deck/`, `page/`)

## Plugins (`plugins/`)

- `chsh-game/`: the CHSH Game (`plugin.json`, `texcast-plugin-chsh-game.sty`, `socket.js`, `adapter.js`,
  `simulated.js`, `view.js`, `style.css`, `README.md`)

## Tests

- `build.lua`, `testfiles/*.lvt`, `testfiles/*.tlg`, `tests/examples.sh`, `tests/expected.txt`, `tests/play.test.js`,
  `tests/tween.test.js`, `tests/motion.test.js`, `tests/player.test.js`, `tests/pair.test.js`, `tests/present/`, `tests/browsers/present.mjs` (the presenter window), `tests/html.sh`, `tests/ids.sh`, `tests/browsers/ids.mjs`, `tests/options.sh`, `tests/browsers/options.mjs`, `tests/autoplay.sh`, `tests/autoplay/`, `tests/browsers/autoplay.mjs` (decks that play by themselves), `tests/gallery_test.py`,
  `tests/docs_test.py` (the guides and the command list), `tests/credits_test.py` (credits and notices),
  `tests/previews.sh`, `tests/plugins.test.js`, `tests/plugins.sh`, `tests/plugins/live.mjs` (plugins), `tests/browsers/check.mjs` (the browser check),
  `tests/stress.test.js`, `tests/browsers/stress.mjs` (the stress test),
  `tests/stills.test.js` (stills drawn in Chrome),
  `tests/film.test.js`, `tests/film.sh`, `tests/film/` (films),
  `tests/web.sh` (web editions), `tests/compat/` (class tests)

## Examples and documentation

- `docs/CREDITS.md` and `THIRD-PARTY-NOTICES.txt`: whose work TeXCast uses, and the licences of what is in it
- `examples/`, `docs/`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`,
  `MANIFEST.md`, `VERSIONS.md`, `LICENSE`
