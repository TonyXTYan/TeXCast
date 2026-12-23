# Credits

We would like to acknowledge and thank everyone on this page. TeXCast is built on their work.

The page says whose work is part of TeXCast, what TeXCast runs on, and where its ideas come from. Mistakes in
TeXCast are ours.

- [Adapted in TeXCast's own files](#adapted-in-texcasts-own-files)
- [Other people's work on this site](#other-peoples-work-on-this-site)
- [What TeXCast runs on](#what-texcast-runs-on)
- [Fonts](#fonts)
- [Where the ideas come from](#where-the-ideas-come-from)
- [By the same author](#by-the-same-author)
- [Something missing?](#something-missing)

## Adapted in TeXCast's own files

These are inside TeXCast, and inside the HTML of every deck that uses them. Their licence texts are in
[THIRD-PARTY-NOTICES.txt](../THIRD-PARTY-NOTICES.txt).

| Work | By | Licence | In TeXCast |
|---|---|---|---|
| [Manim](https://www.manim.community/) | 3Blue1Brown (Grant Sanderson) and the Manim Community Developers | MIT | [`\tcPlay`](ANIMATIONS.md) takes the names, options and default values of Manim's animations. The speed curves, the timing rules and the wave of `ApplyWave` in [`play.js`](../tools/html/play.js) are adapted from its code. What draws them is written for TeXCast. |
| [Easing equations](https://robertpenner.com/easing/) | Robert Penner | MIT or BSD | The back, elastic and bounce curves in the same file. |
| [OKLab](https://bottosson.github.io/posts/oklab/) | Björn Ottosson | public domain, or MIT | The colour space in which colours change from one step to the next, and its matrices, in [`tween.js`](../tools/html/tween.js). |
| [mulberry32](https://gist.github.com/tommyettinger/46a874533244883189143505d203312c) | Tommy Ettinger | public domain (CC0) | The random numbers that a deck sees while it is filmed, in [`film.js`](../tools/html/film.js). It is in no deck. |

## Other people's work on this site

The gallery shows these as examples. They are not part of the TeXCast package.

| Work | By | Licence | Where |
|---|---|---|---|
| [kaobook](https://github.com/fmarotta/kaobook)'s manual | Federico Marotta | CC0 | The gallery's [Kaobook manual](https://tonyxtyan.github.io/TeXCast/examples/manual/main.html): its PDF and LaTeX source as the author publishes them (commit 22225a1), and a web page that TeXCast made from them. |
| [Turtle Beach Karachi 2018](https://commons.wikimedia.org/wiki/File:Turtle_Beach_Karachi_2018.jpg), a photograph | Bushra Feroz | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | In that manual, made smaller and in places cropped, and in its thumbnail in the gallery. |
| [Mona Lisa](https://commons.wikimedia.org/wiki/File:Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg) | Leonardo da Vinci; photograph by C2RMF, retouched by Dcoetzee | public domain | In that manual. |

## What TeXCast runs on

TeXCast uses these and does not contain them. You install them yourself, or the site's build does.

**LaTeX and the packages TeXCast loads**

| Work | By | Licence |
|---|---|---|
| [LaTeX](https://www.latex-project.org/), with `graphicx`, `amsmath` and [l3build](https://ctan.org/pkg/l3build) | The LaTeX Project; David Carlisle, Sebastian Rahtz and the American Mathematical Society for the packages | LPPL |
| [LuaTeX](https://www.luatex.org/) and pdfTeX, in [TeX Live](https://tug.org/texlive/) | The LuaTeX and pdfTeX teams; TeX Live by the TeX user groups | GPL |
| [Beamer](https://ctan.org/pkg/beamer), the class of every deck | Till Tantau, Joseph Wright, Vedran Miletić, samcarter, Louis Stuart | LPPL or GPL |
| [TikZ and PGF](https://ctan.org/pkg/pgf), with which slides are drawn | Till Tantau, Christian Feuersänger, Henri Menke, Mark Wibrow and others | LPPL or GPL |
| [xcolor](https://ctan.org/pkg/xcolor) | Uwe Kern, The LaTeX Project | LPPL |
| [qrcode](https://ctan.org/pkg/qrcode), in the CHSH Game plugin | Anders Hendrickson | LPPL |

**Classes and packages in the examples and tests**

| Work | By | Licence |
|---|---|---|
| [kaobook](https://github.com/fmarotta/kaobook) | Federico Marotta, after Ken Arroyo Ohori's thesis and Tufte-LaTeX | LPPL |
| [KOMA-Script](https://komascript.de/) (`scrbook`, `scrreprt`) | Markus Kohm | LPPL |
| [memoir](https://ctan.org/pkg/memoir) | Peter Wilson, Lars Madsen | LPPL |
| [classicthesis](https://ctan.org/pkg/classicthesis) | André Miede, Ivo Pletikosić | GPL |
| [REVTeX](https://journals.aps.org/revtex) (`revtex4-2`) | The American Physical Society and AIP Publishing; first by David Carlisle and Arthur Ogawa | LPPL |
| Optica's universal template (`optica-article`), in the tests only | Optica Publishing Group | none that we found stated; fetched for the tests, not stored here |
| [cleveref](https://ctan.org/pkg/cleveref), [fancyhdr](https://ctan.org/pkg/fancyhdr), [geometry](https://ctan.org/pkg/geometry), [hyperref](https://ctan.org/pkg/hyperref), [setspace](https://ctan.org/pkg/setspace) | Toby Cubitt; Pieter van Oostrum; Hideo Umeki, David Carlisle; Sebastian Rahtz, Heiko Oberdiek; Geoffrey Tobin, Robin Fairbairns | LPPL |

**Programs**

| Work | By | Licence | For |
|---|---|---|---|
| [latexml-oxide](https://github.com/dginev/latexml-oxide) | Deyan Ginev and contributors | CC0 | Turns the text of papers, theses and books into HTML ([web editions](PAPERS.md)) |
| [LaTeXML](https://math.nist.gov/~BMiller/LaTeXML/) | Bruce Miller, Deyan Ginev and contributors, at NIST | public domain | The same; the original, from which latexml-oxide comes |
| [Poppler](https://poppler.freedesktop.org/) | The Poppler developers, from Derek Noonburg's Xpdf | GPL | Takes slides from the PDF into the HTML |
| [latexmk](https://ctan.org/pkg/latexmk) | John Collins | GPL | Runs LaTeX as often as needed |
| [librsvg](https://gitlab.gnome.org/GNOME/librsvg) (`rsvg-convert`) | The GNOME project | LGPL | Turns drawings into PDF |
| [pypdf](https://github.com/py-pdf/pypdf) | Mathieu Fenniak, Martin Thoma and contributors | BSD | Reads links from the PDF |
| [Pandoc](https://pandoc.org/) | John MacFarlane and contributors | GPL | Builds these documentation pages |
| [Python](https://www.python.org/), [Node.js](https://nodejs.org/) | Their communities | PSF, MIT | Run the tools |
| [FFmpeg](https://ffmpeg.org/), with [x264](https://www.videolan.org/developers/x264.html) and [libvpx](https://www.webmproject.org/) | The FFmpeg developers; VideoLAN and the x264 authors; the WebM project | LGPL or GPL; libvpx BSD | Puts the pictures of a film together (`-A`) |
| [Chromium](https://www.chromium.org/), or Google Chrome | The Chromium authors | BSD | Draws the slides of a film, and components that need a browser |
| [Playwright](https://playwright.dev/) | Microsoft | Apache 2.0 | Runs the tests in Chromium, Firefox and WebKit |
| [ImageMagick](https://imagemagick.org/) | ImageMagick Studio | ImageMagick licence | Compares pictures in the tests |
| [ZBar](https://github.com/mchehab/zbar) | Jeff Brown, Mauro Carvalho Chehab and others | LGPL | Reads the QR codes back in the tests |
| [GitHub Actions](https://github.com/actions) | GitHub | MIT | Builds and publishes this site |

## Fonts

TeXCast has no font files. The PDFs on this site, and the drawn text in the web pages, use these.

| Fonts | By | Licence |
|---|---|---|
| [Computer Modern](https://ctan.org/pkg/amsfonts) | Donald Knuth; Type 1 versions by the American Mathematical Society and others | OFL |
| [Latin Modern](https://www.gust.org.pl/projects/e-foundry/latin-modern), [TeX Gyre](https://www.gust.org.pl/projects/e-foundry/tex-gyre) | Bogusław Jackowski, Janusz Nowacki (GUST) | GUST Font License |
| [New PX and New TX](https://ctan.org/pkg/newpx), in kaobook | Michael Sharpe, from Young Ryu's PX and TX fonts and TeX Gyre | LPPL, GUST Font License and, for some symbols, GPL |
| [URW Palladio](https://ctan.org/pkg/psnfss), its [small capitals](https://ctan.org/pkg/fpl) and [Pazo Math](https://ctan.org/pkg/mathpazo), in the classicthesis examples | (URW)++ Design & Development; Ralf Stubner; Diego Puga | GPL, with permission to embed them in documents |
| [Bera Mono](https://ctan.org/pkg/bera) | Bitstream (Vera), adapted by Malte Rosenau, Ulrich Dirr and Walter Schmidt | Bitstream Vera licence |
| [Boondox](https://ctan.org/pkg/boondox) | Michael Sharpe, from the STIX fonts | OFL |
| [DejaVu Sans and Serif](https://dejavu-fonts.github.io/), [Liberation Sans](https://github.com/liberationfonts/liberation-fonts), [Noto Sans](https://notofonts.github.io/), [Inter](https://rsms.me/inter/), in diagrams drawn by a script, which use the sans-serif that the computer has | The DejaVu team, from Bitstream Vera; Red Hat, from outlines by Google; Google; Rasmus Andersson | Bitstream Vera licence; the others OFL |

## Where the ideas come from

Nothing is copied from these. They showed what TeXCast should do.

- **Animations written as `Write`, `FadeIn`, `TransformMatchingTex`**: Manim, above.
- **Morphs between slides** (`transition=morph`): the Magic Move of Apple's Keynote.
- **The overview that zooms in and out of a slide**: Keynote and PowerPoint.
- **The margin layout of web editions of kaobook documents**: kaobook, itself after
  [Ken Arroyo Ohori's 1.5-column layout](https://3d.bk.tudelft.nl/ken/en/2016/04/17/a-1.5-column-layout-in-latex.html), the
  [Tufte-LaTeX](https://ctan.org/pkg/tufte-latex) classes and Edward Tufte's books. TeXCast's `kaobook.css` is written anew.
- **Following a live game from a slide**: the CHSH Game plugin speaks the [Socket.IO protocol](https://github.com/socketio/socket.io-protocol)
  through a small client of its own. The game is named after John Clauser, Michael Horne, Abner Shimony and Richard Holt.
- **Filming a page by holding its clock** (`-A`): [timecut](https://github.com/tungs/timecut) and timesnap, by the GitHub user tungs, do this for
  scripts' animations. TeXCast's `film.js` is written anew, and holds the browser's own transitions too.
- **The black holes in the stress test**, drawn by our own code. The merger's sky in four colours with a grid follows the pictures of
  [Andy Bohn and others](https://arxiv.org/abs/1410.7775) (2015); its two holes are added together as
  [Richard Matzner, Mijan Huq and Deirdre Shoemaker](https://arxiv.org/abs/gr-qc/9805023) did (1998), on Philip Peters' orbit (1964). The spinning hole is
  Roy Kerr's solution, and its picture, a thin disc around a dark hole, goes back to [Jean-Pierre Luminet](https://ui.adsabs.harvard.edu/abs/1979A&A....75..228L/abstract) (1979).

## By the same author

[SR Kit](https://github.com/TonyXTYan/SRKit) and the [CHSH Game](https://github.com/TonyXTYan/CHSH-Game) (MIT), and the
[relativity course](https://github.com/TonyXTYan/demo_TeXCast_SRKit) whose textbook and thumbnails the gallery shows
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The course's star data and other sources are credited there.

## Something missing?

If your work is here and the credit is wrong, or it should be here and is not, please
[open an issue](https://github.com/TonyXTYan/TeXCast/issues). `tests/credits_test.py` fails when TeXCast loads a package, a
program or a font that this page does not name; [CONTRIBUTING.md](../CONTRIBUTING.md#other-peoples-work) says what to do then.
