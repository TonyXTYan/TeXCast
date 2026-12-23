# Tool versions

TeXCast is tested with these versions. CI installs the same ones.

| Tool | Version | Source |
|---|---|---|
| TeX Live | 2023 (packages 2023.20240207) | Ubuntu 24.04 `texlive-*` |
| LuaHBTeX | 1.17.0 | `texlive-luatex` |
| latexmk | 4.83 | `latexmk` |
| l3build | TeX Live 2023 | `texlive-latex-extra` |
| Poppler (`pdftocairo`, `pdftotext`, `pdfinfo`) | 24.02 | Ubuntu 24.04 `poppler-utils` |
| Python | 3.12 or newer (standard library, and pypdf for links) | Ubuntu 24.04 |
| pypdf (links in the HTML) | 4.0.2 | Ubuntu 24.04 `python3-pypdf` |
| Node.js | 20 or newer (component stills, played animations, films, tests) | GitHub runner image |
| rsvg-convert | Ubuntu 24.04 (component stills) | `librsvg2-bin` |
| Chrome, ffmpeg (films, `-A`) | the runner's Chrome; ffmpeg 6.1 | GitHub runner image, Ubuntu 24.04 `ffmpeg` |
| latexml-oxide | 0.8.0 (web editions, `-W`) | its GitHub release, by `tools/pages/latexml-oxide.sh`; on a Mac `brew install dginev/tap/latexml-oxide` |
| LaTeXML | 0.8.8 (web editions, when latexml-oxide is not installed) | Ubuntu 24.04 `latexml` |
| pandoc | 3.1.3 (the documentation pages only) | Ubuntu 24.04 `pandoc` |
| qrcode (the CHSH Game plugin) | 1.51 | `texlive-latex-extra` |
| CHSH Game (plugin test only) | commit c544ae0, and the latest `master` | GitHub |
| playwright (browser check only) | 1.56.1, with its Chromium 141, Firefox 142 and WebKit 26.0 | npm |
| playwright-core, Chrome (plugin test only) | 1.56.1, the runner's Chrome | npm, GitHub runner image |
| kaobook | commit 22225a1 (gallery and tests only; not in Ubuntu's TeX Live) | `tools/pages/kaobook.sh` |
| REVTeX 4.2, newpx (kaobook) | TeX Live 2023 (gallery and tests) | `texlive-publishers`, `texlive-fonts-extra`, `texlive-science`, `texlive-plain-generic`, `tex-gyre` |

The package itself needs LaTeX 2022-11-01 or newer (for `\DeclareKeys`).
