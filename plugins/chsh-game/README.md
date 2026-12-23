# The CHSH Game in a talk

The audience scans a QR code on a slide, joins the [CHSH Game](https://github.com/TonyXTYan/CHSH-Game)
on their phones, and watches the results in the talk. [`examples/plugins`](../../examples/plugins)
is a whole deck. How plugins work: [`docs/PLUGINS.md`](../../docs/PLUGINS.md).

```latex
\documentclass[aspectratio=169]{beamer}
\usepackage{texcast}
\tcUsePlugin[server=https://your-game.example]{chsh-game}
\begin{document}
\begin{tcslide}{Play it yourselves}
  \tcChshJoin[in=figure,align=center]                     % QR code and address
  \tcChshGame[view=counts,in=column,align=south west]     % teams, players, answers
\end{tcslide}
\begin{tcslide}[layout=full]{How well can you do?}
  \tcChshGame[in=body,align=north west]                   % the dashboard
\end{tcslide}
\end{document}
```

| Option | |
|---|---|
| `server=` | the game's address. Without it the slides play a simulated game, marked as one, and connect to nothing. |
| `join=` | the address in the QR code, when it is not `server` |
| `rows=` | the most teams the dashboard lists (6) |

- `\tcChshJoin[size=50]`: the code and the address under it on a white card, which dark mode leaves
  as it is. `\tcChshQR[<mm>]` is the code alone, `\tcChshAddress` the address. LaTeX draws the code (Anders
  Hendrickson's package [`qrcode`](https://ctan.org/pkg/qrcode)), so it is in the PDF too and no other site is asked for it.
- `\tcChshGame[view=dashboard, width=142, height=56]` or `view=counts` (46 × 20 mm), with any
  `\tcPlugin` key.

## In the talk

Build your own copy with `tools/texcast -N deck.tex`. Press P for the presenter window, and **Connect**
there or on the slide. The window then has **Start the game**, **Pause** and **Go on**. Resetting
a game and changing its mode stay in the game's own dashboard, `/dashboard`.

Run your own copy of the game for a talk. The public ones hold one game shared by everyone.

The dashed and solid lines mark the best that teams can do without entanglement and with it. They show in
the game's Simplified mode (75% and 85.4%) and Classic mode (2 and 2√2). In AQM Joe mode, the
game's default, there are none: a team that always answers Red and Carrots wins every round
there, so the success rate alone tells nothing about entanglement.

## Following the game

Everything that depends on the game's messages is in `adapter.js`: `dashboard_join`,
`set_teams_streaming`, `request_teams_update`, `keep_alive`, `start_game` and `pause_game` go out;
`dashboard_update`, `team_status_changed_for_dashboard`, `new_answer_for_dashboard`,
`game_started`, `game_state_changed`, `game_state_update`, `game_mode_changed`,
`game_state_sync` and `game_reset_complete` come in. Tested with the game at commits `c544ae0` and `2e1d6f9`;
`.github/workflows/plugins.yml` runs it against that commit and against the game's latest `master`.

Some of the game's habits show here:

- The slides count **players** in teams. The game's "connected clients" also counts dashboards.
- The game doesn't tell a dashboard that joins whether it is paused, so after connecting
  in the middle of a game the button reads **Pause or go on** until the first answer arrives.
- Anyone who opens the game's `/dashboard` can start and pause it. The deck keeps its own controls in the
  speaker's copy, but only the game can keep others out.
