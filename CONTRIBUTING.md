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

## Code style

- Package files stay packages: no `\documentclass`, no changes to the class's own commands.
- Internal names start with `texcast@`; public commands start with `\tc` (short names
  like `\Put` only with the `short` option, and only when free).
- Use LaTeX's hooks (`\AddToHook`) and key handling (`\DeclareKeys`), not patches.
- Every new file gets the LPPL header and a line in [MANIFEST.md](MANIFEST.md).

## Examples and tests

Keep examples generic and made up. Do not add content from real talks, papers or
private projects.
