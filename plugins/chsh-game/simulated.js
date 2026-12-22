/* A simulated CHSH Game with the adapter's interface, for a deck with no server= (a demo, a rehearsal
   offline). The view marks it as simulated. Teams play the CHSH game with the win rates of real
   strategies: at best 3/4 for most, cos^2(pi/8) for the one that shares entangled pairs.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
CHSH.simulated = function (tell) {
  'use strict';
  const q = CHSH.measures.simplified.quantum;
  const TEAMS = [['Always yes', 0.75], ['Bell pair', q], ['Coin flippers', 0.5], ['Hidden plan', 0.75], ['Alice and Bob', 0.7], ['Last row', 0.62]];
  const st = {link: 'live', simulated: true, phase: 'running', teams: 0, players: 0, answers: 0, measure: CHSH.measures.simplified, rows: []};
  const all = TEAMS.map(([name, p], i) => ({id: 's' + i, name, p, n: 0, w: 0, joined: i < 2}));
  function turn() {
    if (st.phase !== 'running') return;
    const next = all.find(t => !t.joined); if (next && Math.random() < 0.35) next.joined = true;
    all.forEach(t => { if (t.joined && t.n < 160 && Math.random() < 0.8) { t.n++; if (Math.random() < t.p) t.w++; st.answers += 2; } });
    show();
  }
  function show() {
    const on = all.filter(t => t.joined); st.teams = on.length; st.players = 2 * on.length;
    st.rows = on.map(t => { const v = t.n ? t.w / t.n : null;
      return {id: t.id, name: t.name, playing: true, waiting: false, round: t.n, value: v, error: t.n ? Math.sqrt(v * (1 - v) / t.n) : null, settled: t.n >= 16}; });
    tell(Object.assign({}, st));
  }
  const clock = setInterval(turn, 700); setTimeout(show, 0);
  return {watch() {}, end() { clearInterval(clock); },
    act(what) { if (what === 'start') st.phase = 'running'; else if (what === 'pause') st.phase = 'paused'; else if (what === 'resume') st.phase = 'running'; show(); }};
};
