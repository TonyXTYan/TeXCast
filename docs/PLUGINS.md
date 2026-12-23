# Plugins

A plugin is a program that runs on a slide in the HTML player: a live game, a poll, a clock.
PDFs, handouts and print show a still in its place, and so does the player until the plugin
runs. [`examples/plugins`](../examples/plugins) uses two: the CHSH Game, which comes with
TeXCast ([`plugins/chsh-game`](../plugins/chsh-game)), and a countdown kept beside the deck.

Use `\tcFrames` for a sequence of pictures, `\tcComponent` for a figure drawn from numbers that
the deck moves, and `\tcEmbed` for a web page that is fine to load afresh each time. A plugin is
for something that has to go on running between slides, talk to a server, or be run by the
presenter.

## Using one

```latex
\documentclass[aspectratio=169]{beamer}
\usepackage{texcast}
\tcUsePlugin[server=https://game.example.org]{chsh-game}   % in the preamble
\begin{document}
\begin{tcslide}[layout=full]{The results so far}
  \tcPlugin[in=body,align=center,view=dashboard]{chsh-game}{%
    \tikz\draw[tcRule] (0,0) rectangle (140mm,56mm);}       % a still, for PDFs
\end{tcslide}
\end{document}
```

`\tcUsePlugin[options]{name}` loads a plugin and sets its options for the deck. A plugin may
bring its own commands, which are usually nicer than the general one: the CHSH Game has
`\tcChshJoin` and `\tcChshGame`. Put a value that holds a comma or an equals sign in braces.

`\tcPlugin[keys]{name}{still}` is a place where the plugin shows. The still gives it its size.

| Key | Means |
|---|---|
| `view=` | which of the plugin's views; default its first |
| `options={..}` | options for this place only |
| `session=` | which running copy. Places with the same session, on any slides, show one copy, which keeps running between them. Default: the plugin's name, so one copy for the deck |
| `keep=deck` or `slide` | go on running to the end of the deck (the usual default), or stop when the slide is left |
| `start=press` or `show` | wait for someone to start it (the default when it connects to a server), or start with its slide |
| `title=`, `link=` | its name in the player; what the still links to in PDFs |
| `from=`, `until=`, any `\tcPut` key | when and where |

With the short names it is `\UsePlugin` and `\Plugin`.

### Starting one that connects

A plugin with a server to talk to starts only when someone asks. Opening the deck, or reaching
the slide, connects to nothing, so a deck on a website never joins a live game by itself. To
start it:

- the **Connect** button on the still, which shows while the pointer moves;
- **C**, which opens the plugin panel on this screen: what runs, where it connects, and its
  buttons;
- the presenter window (P), which has the same panel.

One press is enough for the whole talk. `start=show` starts it with its slide instead; keep that for
decks that only you open.

### Host controls

Some plugins have buttons for the presenter, such as starting a game. They work only in the
speaker's copy of the deck, built with `tools/texcast -N` as the speaker notes are, in the
presenter window and in the panel that C opens. Copies built with `-P` or `-H`, for others, don't have
them. This keeps them away from your readers; it is not a lock on the server, which has to decide
for itself whom it obeys.

### Without a network

The slide keeps its still, as in the PDF, and the panel says what is wrong. A plugin that loses its
server keeps its last picture and tries again. Nothing is fetched from anywhere else: a plugin's
code is inside the HTML file.

A deck served over `https` can connect only to an `https` server (browsers refuse the mix),
except on the same computer (`http://localhost`). A deck opened from a file can use either.

## What a plugin can reach

A plugin is someone else's program in your talk, so it runs in a sandboxed frame with an origin of
its own. It gets its options, its size and place, the step, and the deck's colours. It **cannot**
read the slides, the speaker notes, the browser's storage or cookies, open windows, ask for the
camera, or leave its frame. It can connect only to the servers named in the options that its
`plugin.json` lists under `connect`; the build prints them, and the panel shows them:

```
steps2html: 5 slides, ..., plugins: chsh-game (can connect to https://game.example.org), countdown (connects nowhere)
```

It can ask the player for only these things: to show a line of status, to offer up to eight host
buttons, to feed the presenter window's picture, and to pass on the keys that step the deck (page
keys, arrows, Space, Home, End, Escape), so a clicker still works after a click inside it. The player checks these itself: it takes
a key only from the plugin that has the keyboard, only from this list, and only to step the slides or, with Escape, to close what lies over
them. While the screen is black or white it takes none, and the keyboard goes back to the slides.

One limit to know: a browser cannot stop a frame from opening another address in itself, and an
address can carry data out. A plugin that tries is shut down at once, but it could have sent away
what it knows: its options and what its server told it. So read a plugin before you use it, as you would a
LaTeX package.

A `\tcComponent` script or a page in `\tcEmbed` has none of these limits: the first runs in
the deck's own page.

## Writing one

A plugin is a folder, `plugins/<name>/`. TeXCast looks for it beside the deck, then in the
folders listed in `TEXCAST_PLUGINS`, then in its own `plugins/`. The countdown of
`examples/plugins` is two files. `plugin.json`:

```json
{
  "name": "countdown",
  "title": "Countdown",
  "version": "1.0.0",
  "api": 1,
  "scripts": ["countdown.js"],
  "options": {"minutes": {"type": "number", "default": 5}}
}
```

| Field | |
|---|---|
| `name`, `api`, `scripts` | required. The name is the folder's: lower-case letters, digits and `-`. `api` is 1. |
| `styles` | CSS files |
| `options` | each with a `type` (`string`, `number`, `boolean`, `choice` with `choices`, or `url`), and `default` or `required` if you like. The build checks what a deck gives. |
| `connect` | the servers it may talk to, each as `"{option}"`, an option of type `url` set by the deck. An option left empty connects to nothing. |
| `views` | the names that `view=` may have |
| `start`, `keep` | its own defaults for these keys |
| `title`, `version`, `license`, `author`, `description` | for people |

The scripts run in order in the frame, and one calls `TeXCastPlugin` once:

```js
TeXCastPlugin({
  start(tc) {},     // once. Build your page; call tc.ready() when there is something to show
  show(at) {},      // it is on a slide: at a new place, with a view and options
  step(at) {},      // the same place, another step
  hide() {},        // on no slide now, still running: stop drawing, keep the connection
  action(id) {},    // a host button was pressed
  shared(data) {},  // in the presenter window's picture: what the running copy shared
  stop() {}         // about to be removed
});
```

All of them are optional. `at` is `{view, options, slide, step, first, width, height}`: `first` is
the place's first step, and the sizes are in CSS pixels, at 6 to the slide's millimetre. The player scales the frame with the
slide, so lay it out once at that size; text then keeps its size on the slide. Take the size from
`at`, not from the window: when a plugin moves between two places on neighbouring slides, its frame glides and
is for a moment still the old size.

| `tc.` | |
|---|---|
| `options`, `colors` | the deck's options; its colours as six hex digits (`canvas`, `ink`, `muted`, `rule`, `pale`, `panel`, `key`), also in CSS as `var(--ink)` and so on, with `var(--mm)` for a millimetre |
| `ready()` | show the plugin over the still. Wait until it has something to show. |
| `status(state, text)` | `state` is `connecting`, `live`, `lost`, `off` or `problem`; the text shows in the panel |
| `actions([{id, label, confirm}])` | the host buttons there are now; `confirm` asks twice |
| `share(data)` | feed the presenter window's picture |
| `role` | `deck` for the running copy, `mirror` for the picture in the presenter window |

**The presenter window** runs your scripts a second time, with `role` `mirror` and no
network. Draw from data in both, connect only in the `deck`, and `share` the data: the picture then follows
without a second connection.

**Dark mode** needs nothing: the player inverts the frame with the slide. **Text from others**
(team names, answers) goes in with `textContent`, never `innerHTML`. Scripts added at run time
and `eval` are refused.

**Its own LaTeX commands** go in `texcast-plugin-<name>.sty` in the folder, which
`\tcUsePlugin` loads. `\tcPluginOption{name}{option}` gives an option's value. Such a command is
usually `\tcPlugin` with a still drawn for the view; see
[`texcast-plugin-chsh-game.sty`](../plugins/chsh-game/texcast-plugin-chsh-game.sty). With
`tools/texcast`, LaTeX finds the file by itself. With another build, put it where LaTeX looks.

**A server that changes** is easiest to follow when one file knows its messages. The CHSH Game's
[`adapter.js`](../plugins/chsh-game/adapter.js) turns them into a small state of the plugin's own, and the
drawing never sees the server.
