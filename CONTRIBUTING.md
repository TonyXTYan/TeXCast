# Contributing to TeXCast

Thank you for helping. Issues, discussions and pull requests are all welcome.

## Versions

TeXCast uses semantic versioning:

- **Patch** (0.1.x): bug fixes only.
- **Minor** (0.x.0): new features. Existing documents must build and look the same.
- **Major** (x.0.0): the only place where existing documents may change.

Before 1.0 the interface is still settling, but we follow the same rules where we can
and list every change in [CHANGELOG.md](CHANGELOG.md).

## Releases and rollback

Each release adds a dated entry with `\DeclareRelease{vX.Y}{YYYY-MM-DD}{texcast-vX.Y.sty}`
and moves `\DeclareCurrentRelease`, so a document can load an older release with
`\usepackage{texcast}[=YYYY-MM-DD]`. When a release changes behaviour, keep the old
code in the frozen file named in `\DeclareRelease`.

## Tests

All of these must pass before a pull request is merged and before every release. GitHub runs them for every pull request. On your own
computer, run the first two, and then those for what you changed:

```sh
l3build check                      # the package: unit tests in testfiles/
sh tests/examples.sh               # every example, in every mode
for t in play tween motion player pair plugins stress film stills; do node tests/$t.test.js; done   # the scripts, one file each
python3 -I tests/docs_test.py      # the guides against the code (--site: also build them and their examples)
python3 -I tests/credits_test.py   # everything TeXCast uses is credited
python3 -I tests/gallery_test.py --site   # the gallery
sh tests/html.sh                   # the HTML player, with and without the presenting add-on
sh tests/ids.sh                    # slides whose objects share an id
sh tests/options.sh                # numbers, mode=handout, scripts and embeds
sh tests/autoplay.sh               # decks that play by themselves
sh tests/plugins.sh                # decks with plugins
sh tests/previews.sh               # the addresses of branch previews on the site
sh tests/web.sh                    # web editions (TEXCAST_CONVERTER chooses the converter)
sh tests/compat/readers.sh DEST    # a web edition in each journal and thesis class
```

These run in workflows of their own, when something they test has changed:

| Workflow | Runs | Needs |
|---|---|---|
| Browsers | `tests/browsers/check.mjs`, `stress.mjs`, `ids.mjs`, `options.mjs`, `present.mjs` and `autoplay.mjs`: Chromium, Firefox and WebKit ([Browser check](docs/BROWSER-CHECK.md#in-automatic-tests)) | Playwright |
| Film | `sh tests/film.sh`: films a deck and measures its pictures | Chrome, ffmpeg |
| Plugins | `tests/plugins/live.mjs`: the CHSH Game plugin with a game on the test machine | Chrome |
| Compatibility | `sh tests/compat/run.sh`: figures in each class, with both engines ([Compatibility](docs/COMPATIBILITY.md)) | the classes |

When a change is meant to alter a test result, update the reference with
`l3build save <test>` or `sh tests/examples.sh --save`, and explain why in the pull request.

## Documentation

The [documentation site](https://tonyxtyan.github.io/TeXCast/doc/) is built from the guides in `docs/` by
`tools/pages/docs.py`, so a change to a guide is a change to the site. When you add or change a command or an option, put it
in [`docs/COMMANDS.md`](docs/COMMANDS.md) (`tests/docs_test.py` fails otherwise). LaTeX examples in the guides are compiled
at every build; the head of `docs.py` says how to show one live, or leave one out.

```sh
python3 -I tools/pages/docs.py /tmp/site && python3 -m http.server -d /tmp/site   # then open /doc/
```

## Code style

- Package files stay packages: no `\documentclass`, no changes to the class's own commands.
- Internal names start with `texcast@`; public commands start with `\tc` (short names
  like `\Put` only with the `short` option, and only when free).
- Use LaTeX's hooks (`\AddToHook`) and key handling (`\DeclareKeys`), not patches.
- Every new file gets the LPPL header and a line in [MANIFEST.md](MANIFEST.md).

## Other people's work

When a change brings in something by someone else (code, a package, a program, a font, a picture, data, or an idea that
is clearly theirs), credit it in the same change:

1. Read the licence at its source, and check that it can go with the LPPL. Ask in the pull request when unsure.
2. Name the work, its authors, its licence and how TeXCast uses it in [`docs/CREDITS.md`](docs/CREDITS.md).
3. If part of it is stored here, or ends up in the pages and PDFs that TeXCast makes, add its notice to
   [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt). For code that goes into a deck's HTML, put the notice in the
   file itself, so that it travels with every deck.

`python3 -I tests/credits_test.py` finds what is missing. A new picture, PDF or font goes in its list, with whose it is.

## Examples and tests

Keep examples generic and made up. Do not add content from real talks, papers or
private projects.
