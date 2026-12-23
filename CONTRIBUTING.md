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

Both must pass before a pull request is merged and before every release:

```sh
l3build check
sh tests/examples.sh
```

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
