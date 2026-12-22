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
| one slide, quickly | `tools/texcast -f rayleigh talk.tex` |
| a paper, and its figures as a looping deck | `tools/texcast -H paper.tex` |
| a paper as a web page | `tools/texcast -W paper.tex` |

## Options

| Option | Does |
|---|---|
| `-m MODE` | `slides`, `handout`, `print`, or `all` (slides and handout). Default: `slides` for a Beamer document, else `print` |
| `-H` | also write animated HTML. For a paper or thesis, that of its figures ([Papers](PAPERS.md#the-animated-figures-of-a-paper)) |
| `-P` | HTML with the presenting add-on: remotes, overview, filmstrip, presenter window, menu ([Presenting](PRESENTING.md)) |
| `-N` | the same with your speaker notes in it. Leave this off for copies that others will see |
| `-G` | guided mode: the deck can play itself, a step for as long as its caption takes to read, with an optional voiceover |
| `-L` | loop: each slide's steps play over and over, with a button and the L key to stop and start them |
| `-C LIST` | the on-screen buttons, over what the deck sets: a comma list of `prev`, `next`, `play`, `voice`, `dark`, `motion`, `explore`, or `none` |
| `-W` | web edition of a paper, thesis or book ([Web editions](PAPERS.md#web-editions)) |
| `-o DIR` | output folder. Default: `build/` beside the file |
| `-f NAMES` | only these slides, a comma list of slide names |
| `-e ENGINE` | `lualatex` (default) or `pdflatex` |
| `-S` | strict: fail when something does not fit, or the still of a component is missing |
| `-T N` | N pages in between two steps in the slides PDF, for whatever moves with `at=` |
| `-h` | the short help |

`-P`, `-N`, `-G` and `-L` include `-H`.

## What it writes

For `talk.tex`, in the output folder:

| File | |
|---|---|
| `talk.pdf`, `talk-handout.pdf` | slides and handout |
| `talk.html` | the animated deck. One file; only live web pages (`\Embed`) stay beside it |
| `talk.texcast.jsonl` | the manifest: one line of JSON for each slide, page and moving thing, for other tools |
| `aux/` | LaTeX's own files and logs. `aux/talk/talk.log` is the log to read when a build fails |

## What it says

After a build it prints the lines of the log that need a look:

| Line | Means |
|---|---|
| `fit: slide 3 (sky) page 7: column needs 71.3 mm, limit 65.2 mm` | something is larger than its region or grid cell. Shorten it, wrap it with `width=`, or use another region |
| `ref: no slide called sky` | a `\SlideRef` or `\Part` names something that is not there |
| `component: ..` | the still of a component is not made yet |
| `FAILED  talk (log: ..)` | LaTeX stopped. The first error follows, and the log has the rest |

## Environment variables

| Variable | |
|---|---|
| `TEXINPUTS` | searched after the package and plugins, as LaTeX always does |
| `TEXCAST_PLUGINS` | more folders to look for [plugins](PLUGINS.md) in, separated by `:` |
| `TEXCAST_WEB_LABEL` | what a web edition's header calls the document, such as `Thesis` |
| `TEXCAST_CONVERTER` | what turns the text into HTML for a web edition: `latexml-oxide` (used when it is installed) or `latexml` ([Choosing the converter](PAPERS.md#choosing-the-converter)) |
| `TEXCAST_LATEXML_TIMEOUT` | seconds that converter may take (600) |
| `CHROME` | the browser that draws components which need one |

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
| `\TeXCastMode` | the `mode=` package option |
| `\TeXCastOnly` | `-f` |
| `\TeXCastSamples` | `-T` |
| `\TeXCastComponentDir` | the folder of the components' stills (default `texcast-stills`) |

## Sharing a deck

The HTML is one file: send it, or put it on any web server. It needs no network, except for the web pages and servers that you
put in it yourself. Speaker notes are only in a copy built with `-N`.
