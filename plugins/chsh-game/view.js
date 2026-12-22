/* The CHSH Game plugin: what the audience sees, from the adapter's state alone.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
(function () {
  'use strict';
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls;
    if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };   // text only: team names come from the audience
  const PHASE = {ready: 'Waiting to start', running: 'Playing', paused: 'Paused', unknown: 'In play'};
  let tc, game = null, last = null, at = null, box, tiles = {}, chip, plot, empty, rows = new Map(), ROW = 40, came = 0;

  function build() {
    box = make('main', '', document.body);
    const top = make('div', 'tiles', box);
    for (const [k, name] of [['teams', 'Teams'], ['players', 'Players'], ['answers', 'Answers']]) {
      const t = make('div', 'tile', top); make('div', 'k', t, name); tiles[k] = make('div', 'v', t, '\u2013'); }
    chip = make('div', 'chip', box);
    const board = make('section', 'board', box);
    plot = {head: make('div', 'head', board), value: null, lines: make('div', 'lines', board), rows: make('div', 'rows', board)};
    plot.value = make('span', 'r', plot.head);
    empty = make('p', 'empty', board);
  }
  const fmt = (v, m) => v == null ? '\u2013' : m.kind === 'rate' ? Math.round(100 * v) + '%' : v.toFixed(2);
  const err = (e, m) => e == null ? '' : ' \u00B1 ' + (m.kind === 'rate' ? Math.max(1, Math.round(100 * e)) : e.toFixed(2));

  function draw() {
    if (!last || !at) return;
    const s = last, m = s.measure || {}, big = at.view !== 'counts';
    document.body.dataset.view = big ? 'dashboard' : 'counts';
    for (const k in tiles) tiles[k].textContent = s[k] == null ? '\u2013' : s[k].toLocaleString('en');
    const word = s.link === 'live' ? PHASE[s.phase] || '' : s.link === 'lost' ? 'Reconnecting' : 'Connecting';
    chip.textContent = (s.simulated ? 'Simulated game \u00B7 ' : '') + word; chip.dataset.phase = s.link === 'live' ? s.phase : 'lost';
    if (!big) return;
    // the best settled teams first; those still short of rounds after them, paler
    const max = Math.max(1, Math.min(20, +at.options.rows || 6)), list = s.rows.slice().sort((a, b) =>
      (b.settled - a.settled) || (b.value == null ? -9 : b.value) - (a.value == null ? -9 : a.value) || a.name.localeCompare(b.name));
    const shown = list.slice(0, max), more = list.length - shown.length;
    plot.value.textContent = m.name || '';
    plot.head.hidden = plot.lines.hidden = !shown.length;
    empty.hidden = shown.length > 0;
    empty.textContent = s.link !== 'live' ? 'Connecting to the game' : s.teams ? 'Getting the teams' : 'Waiting for the first team. Scan the code to join.';
    const left = 34, right = 22, scale = v => left + (100 - left - right) * Math.max(0, Math.min(1, v / (m.max || 1)));   // % of the width
    plot.lines.textContent = '';
    const board = plot.rows.parentNode; board.classList.toggle('limits', m.classical != null || m.quantum != null);   // room for the limits' names
    ROW = Math.min(46, (board.clientHeight - plot.rows.offsetTop - (more > 0 ? 20 : 0)) / Math.max(shown.length, 3));
    if (shown.length) [['classical', 'Classical limit'], ['quantum', 'Quantum limit']].forEach(([k, name], i) => { if (m[k] == null) return;
      const l = make('div', 'line ' + k, plot.lines); l.style.left = scale(m[k]) + '%'; l.style.height = ROW * shown.length + 'px';
      make('span', i ? 'after' : 'before', l, name + ' ' + (m.kind === 'rate' ? (100 * m[k]).toFixed(k === 'quantum' ? 1 : 0) + '%' : m[k].toFixed(k === 'quantum' ? 2 : 0))); });
    // at a new place the rows start where they belong, also when the newest scores follow a moment later;
    // from then on, a change of order glides
    const still = performance.now() - came < 600;
    plot.rows.classList.toggle('still', still);
    const seen = new Set();
    shown.forEach((t, i) => {
      let r = rows.get(t.id); seen.add(t.id);
      if (!r) { const e = make('div', 'row new', plot.rows); r = {e, name: make('span', 'name', e), track: make('span', 'track', e), value: make('span', 'value', e)};
        r.bar = make('i', 'bar', r.track); r.err = make('i', 'err', r.track); rows.set(t.id, r); requestAnimationFrame(() => e.classList.remove('new')); }
      r.e.style.transform = 'translateY(' + i * ROW + 'px)'; r.e.style.height = ROW + 'px';
      r.e.classList.toggle('early', !t.settled);
      r.name.textContent = t.name; r.name.title = t.name;
      r.bar.style.left = left + '%'; r.bar.style.width = (t.value == null ? 0 : scale(t.value) - left) + '%';
      const lo = t.value == null || t.error == null ? null : scale(t.value - t.error), hi = lo == null ? null : scale(t.value + t.error);
      r.err.hidden = lo == null; if (lo != null) { r.err.style.left = lo + '%'; r.err.style.width = hi - lo + '%'; }
      r.value.textContent = ''; make('b', '', r.value, t.waiting ? 'Needs a partner' : fmt(t.value, m));
      if (!t.waiting) make('small', '', r.value, err(t.error, m)); r.value.classList.toggle('words', !!t.waiting);
    });
    rows.forEach((r, id) => { if (!seen.has(id)) { r.e.remove(); rows.delete(id); } });
    plot.rows.dataset.more = more > 0 ? 'and ' + more + ' more' : ''; plot.rows.style.height = ROW * shown.length + 'px';
    if (still) { void plot.rows.offsetHeight; plot.rows.classList.remove('still'); }
  }
  // the size that this place has. The frame itself may still be gliding there from the last one, so nothing is measured from it.
  function place(a) { at = a; came = performance.now(); box.style.width = a.width + 'px'; box.style.height = a.height + 'px'; draw(); }

  // the host's buttons, in the presenter window
  function buttons(s) {
    if (s.link !== 'live') return [];
    return {ready: [{id: 'start', label: 'Start the game'}], running: [{id: 'pause', label: 'Pause'}],
      paused: [{id: 'resume', label: 'Go on'}], unknown: [{id: 'toggle', label: 'Pause or go on'}]}[s.phase] || [];
  }
  function hear(s) {
    last = s;
    if (tc.role === 'deck') {
      tc.share(s); tc.actions(buttons(s));
      const n = (k, one, many) => s[k] + ' ' + (s[k] === 1 ? one : many);
      tc.status(s.link, s.link !== 'live' ? (s.link === 'lost' ? 'Lost the game, trying again' : 'Connecting') :
        (s.simulated ? 'Simulated: ' : '') + PHASE[s.phase] + (s.teams == null ? '' : ', ' + n('teams', 'team', 'teams') + ', ' + n('players', 'player', 'players')));
    }
    if (s.link === 'live') tc.ready();   // until the first connection the slide keeps its still
    draw();
  }
  TeXCastPlugin({
    start(t) {
      tc = t; build();
      if (tc.role !== 'deck') return;   // the presenter window's picture: fed by shared()
      game = tc.options.server ? CHSH.game(tc.options.server, hear) : CHSH.simulated(hear);
      if (tc.options.server) tc.status('connecting', 'Connecting');
    },
    shared(s) { hear(s); },
    show(a) { if (game) game.watch(a.view !== 'counts'); place(a); },
    step(a) { at = a; draw(); },
    hide() { at = null; if (game) game.watch(false); },   // it stays connected; the team list is not needed
    action(id) { if (game) game.act(id); },
    stop() { if (game) game.end(); game = null; }
  });
})();
