# Building and options

`tools/texcast` builds a document in one or more modes. It runs `latexmk`, makes what the PDF needs from your scripts, and
writes the HTML.

```sh
tools/texcast [options] FILE.tex
```

## Common builds

| To make | Run |
|---|---|
| slides | `tools/texcast talk.tex` |
| slides and handout | `tools/texcast -m all talk.tex` |
| an animated deck to share | `tools/texcast -m all -H talk.tex` |
| a deck to present from | `tools/texcast -P talk.tex` |
| your own copy, with speaker notes | `tools/texcast -N talk.tex` |
| a deck that plays by itself, with captions | `tools/texcast -P -G talk.tex` |
| a deck that starts by itself and repeats, to put in a web page | `tools/texcast -K autoplay,repeat talk.tex` |
| a GIF or a video of the deck | `tools/texcast -A gif,mp4 talk.tex` |
| one slide, quickly | `tools/texcast -f rayleigh talk.tex` |
| a paper, and its figures as a looping deck | `tools/texcast -H paper.tex` |
| a paper as a web page | `tools/texcast -W paper.tex` |

## Options

| Option | Does |
|---|---|
| `-m MODE` | `slides`, `handout`, or `all` (both), for a Beamer document. Any other class has one mode, `print`. Default: `slides` for Beamer, else `print` |
| `-H` | also write animated HTML. For a paper or thesis, that of its figures ([Papers](PAPERS.md#the-animated-figures-of-a-paper)) |
| `-P` | HTML with the presenting add-on: remotes, overview, filmstrip, presenter window, menu ([Presenting](PRESENTING.md)) |
| `-N` | the same with your speaker notes in it. Leave this off for copies that others will see |
| `-G` | guided mode: the deck can play itself, a step for as long as its caption takes to read, with an optional voiceover |
| `-K LIST` | guided mode that [starts by itself](PRESENTING.md#a-deck-that-plays-by-itself), over what the deck sets: a comma list of `autoplay`, `repeat` and `wait=N` (seconds), or `none` |
| `-L` | loop: each slide's steps play over and over, with a button and the L key to stop and start them |
| `-C LIST` | the on-screen buttons, over what the deck sets: a comma list of `prev`, `next`, `play`, `voice`, `dark`, `motion`, `explore`, or `none` |
| `-W` | web edition of a paper, thesis or book ([Web editions](PAPERS.md#web-editions)) |
| `-A LIST` | film the deck as it plays: any of `gif`, `mp4`, `mov` and `webm`, then [settings](#a-gif-or-a-video) |
| `-o DIR` | output folder. Default: `build/` beside the file |
| `-f NAMES` | only these slides, a comma list of slide names. The files are called `talk-part`, so the whole deck's stay |
| `-e ENGINE` | `lualatex` (default) or `pdflatex` |
| `-S` | strict: fail when something does not fit, or the still of a component is missing |
| `-T N` | N pages in between every two steps of the slides PDF, on which whatever moves with `at=` is part of the way |
| `-h` | the short help |

`-P`, `-N`, `-G`, `-K`, `-L` and `-A` include `-H`.

## What it writes

For `talk.tex`, in the output folder:

| File | |
|---|---|
| `talk.pdf`, `talk-handout.pdf` | slides and handout |
| `talk.html` | the animated deck. One file; only live web pages (`\Embed`) stay beside it |
| `talk.gif`, `talk.mp4`, `talk.mov`, `talk.webm` | the films that `-A` asks for |
| `talk.texcast.jsonl` | the manifest: one line of JSON for each slide, page and moving thing, for other tools. The handout has its own |
| `talk-part.*` | the same files from a build with `-f` |
| `aux/` | LaTeX's own files and logs. `aux/talk/talk.log` is the log to read when a build fails |

For a paper, thesis or book, `paper.tex`:

| File | |
|---|---|
| `paper.pdf` | the document, its figures in their final state |
| `paper-figures.html`, `paper-figures.pdf` | with `-H`: its figures as a looping deck |
| `paper.html` | with `-W`: the web edition. It opens `paper.pdf` beside it, so keep the two together |
| `paper-figures-<name>.gif`, .. | with `-A`: a film of each figure |

## A GIF or a video

For a README, a web page or a message, where an HTML deck cannot play:

```sh
tools/texcast -A gif talk.tex                                  # talk.gif, the whole deck
tools/texcast -A gif,mp4,steps=light+scatter.2-4,width=640 talk.tex   # a slide and three steps, as talk.gif and talk.mp4
```

It plays the HTML deck as a speaker would, from step to step, and films it: slide changes, morphs, played animations, and
figures that your own scripts draw. All the formats you name are made from the same pictures.

| Format | For | Holds |
|---|---|---|
| `gif` | a README, a chat, anywhere that takes a picture | 256 colours |
| `mp4` | web pages, messages, slides in other programs: everything plays it | H.264 |
| `mov` | Keynote, iMovie and other editors, larger and with more bits | H.264, or ProRes 422 with `prores` |
| `webm` | web pages, often a little smaller than MP4 | VP9 |

After the formats, separated by commas, come any of these.

| Setting | |
|---|---|
| `steps=` | what to film, joined by `+`: a slide (`light`), one step of it (`light.2`) or some (`light.2-4`), by the slide's name or number. Default: every slide but the backups |
| `hold=` | seconds to stay on each step once it has stopped moving (1.5) |
| `width=` | in pixels. Default: 800 for a GIF, 1280 for MP4 and WebM, 1920 for MOV. The height is 9/16 of it |
| `fps=` | pictures a second, up to 50 (25) |
| `dark=on` | film it in [dark mode](PRESENTING.md#dark-mode) |
| `each` | one film for each slide, `talk-light.gif`. A paper's or thesis's figures are always filmed one by one |
| `prores` | the MOV in ProRes 422: for an editor that will cut and compress it again. It takes tens of megabytes for a few seconds |

A GIF has 256 colours and grows quickly: with every second, and most of all where the whole slide moves, as a starry sky does. An MP4 of the same
is sharper, at a quarter of the size or less. On a web page, a `<video>` with the attributes
`autoplay loop muted playsinline` plays it by itself, like a GIF. For a smaller GIF, film fewer
steps, then make it narrower, then lower `fps=`.

This needs Chrome or Chromium, Node.js and [ffmpeg](https://ffmpeg.org/). No frame is late or lost on a slow computer, since the page's clock waits
for each picture. What keeps a time of its own is not held to that clock: videos, plugins and web pages from elsewhere.

Any HTML deck made with TeXCast can be filmed later, also from its address:

```sh
node tools/html/film.js talk.html clip.gif clip.mp4 steps=light hold=1
```

In a copy of the repository on GitHub, the **Film** workflow does this without installing anything: open Actions, choose Film, press Run workflow, give the
deck's address, and fetch the films from the run's page.

## What it says

After a build it prints the lines of the log that need a look:

| Line | Means |
|---|---|
| `fit: slide 3 (sky) page 7: column needs 71.3 mm, limit 65.2 mm` | something is larger than its region or grid cell. Shorten it, wrap it with `width=`, or use another region |
| `ref: no slide called sky` | a `\SlideRef` or `\Part` names something that is not there |
| `component: ..`, `play: ..` | the still of a component, or the picture of an object that `\tcPlay` moved, is not made yet |
| `FAILED  talk (log: ..)` | LaTeX stopped. The first error follows, and the log has the rest |

## Environment variables

| Variable | |
|---|---|
| `TEXINPUTS` | searched after the package and plugins, as LaTeX always does |
| `TEXCAST_PLUGINS` | more folders to look for [plugins](PLUGINS.md) in, separated by `:` |
| `TEXCAST_WEB_LABEL` | what a web edition's header calls the document, such as `Thesis` |
| `TEXCAST_CONVERTER` | what turns the text into HTML for a web edition: `latexml-oxide` (used when it is installed) or `latexml` ([Choosing the converter](PAPERS.md#choosing-the-converter)) |
| `TEXCAST_LATEXML_TIMEOUT` | seconds that converter may take (600) |
| `CHROME` | the browser that draws components which need one, and that `-A` films in |
| `TEXCAST_CHROME_TIMEOUT` | seconds that this browser may take for one try at a component's still (60) |

## Without the build script

TeXCast is an ordinary package, so any LaTeX build makes the PDFs once LaTeX can find the `tex/` folder. Either point to it:

```sh
TEXINPUTS=/path/to/TeXCast/tex//: latexmk -lualatex talk.tex
```

or copy the files of `tex/` beside your document or into your own `texmf` tree. A handout is Beamer's:
`\documentclass[aspectratio=169,handout]{beamer}`.

What needs the script: HTML, the stills of components, and the pictures of objects that `\tcPlay` leaves moved or recoloured.
Without it these are left out, and the rest builds.

Your own tooling can set a few things from outside, before the document is read, with
`latexmk -usepretex='\def\TeXCastOnly{sky}'`:

| Definition | Same as |
|---|---|
| `\TeXCastMode` | the [`mode=`](COMMANDS.md#loading-the-package) package option: `handout` makes a handout, as Beamer's `handout` option does |
| `\TeXCastOnly` | `-f` |
| `\TeXCastSamples` | `-T` |
| `\TeXCastComponentDir` | the folder of the components' stills (default `texcast-stills`) |

## Sharing a deck

The HTML is one file: send it, or put it on any web server. It needs no network, except for the web pages and servers that you
put in it yourself. Speaker notes are only in a copy built with `-N`.
