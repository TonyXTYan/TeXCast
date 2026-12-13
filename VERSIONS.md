# Tool versions

TeXCast is tested with these versions. CI installs the same ones.

| Tool | Version | Source |
|---|---|---|
| TeX Live | 2023 (packages 2023.20240207) | Ubuntu 24.04 `texlive-*` |
| LuaHBTeX | 1.17.0 | `texlive-luatex` |
| latexmk | 4.83 | `latexmk` |
| l3build | TeX Live 2023 | `texlive-latex-extra` |
| Poppler (`pdftocairo`, `pdfinfo`) | Ubuntu 24.04 | `poppler-utils` |
| Python | 3.12 or newer (standard library only) | Ubuntu 24.04 |
| Node.js | 20 or newer (tweening: component stills, tests) | GitHub runner image |
| rsvg-convert | Ubuntu 24.04 (component stills) | `librsvg2-bin` |
| latexml-oxide | 0.8.0 (`cargo +nightly install latexml --version 0.8.0 --locked`) | crates.io |

The package itself needs LaTeX 2022-11-01 or newer (for `\DeclareKeys`).
