/* The CHSH Game's own messages, turned into the plugin's state. Everything that depends on how the game
   talks is in this file: when the game changes, change this file and nothing else (README.md says which
   messages it uses, and which commit of the game it was tested with).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   const g = CHSH.game(address, tell);  g.watch(true): the team list is on screen (it costs the server
   work, so it is asked for only then);  g.act('start' | 'pause' | 'resume' | 'toggle');  g.end().
   tell(state) after every change:
     link      'connecting' | 'live' | 'lost'
     phase     'ready' | 'running' | 'paused' | 'unknown' (running, but perhaps paused)
     teams, players (people in a team), answers     numbers, or null before the first message
     measure   {name, kind: 'rate' | 'S', max, classical, quantum}; the bounds only where they hold
     rows      [{id, name, playing, waiting, round, value, error, settled}], every team in play */
CHSH.measures = {
  // two questions each, the CHSH game itself: at best 3/4 without entanglement, cos^2(pi/8) with it
  simplified: {name: 'Success rate', kind: 'rate', max: 1, classical: 0.75, quantum: Math.pow(Math.cos(Math.PI / 8), 2)},
  // all four questions to both players: no bound of the CHSH game applies to this rate
  aqmjoe: {name: 'Success rate', kind: 'rate', max: 1},
  classic: {name: 'CHSH value', kind: 'S', max: 4, classical: 2, quantum: 2 * Math.SQRT2}
};
CHSH.game = function (address, tell) {
  'use strict';
  const st = {link: 'connecting', phase: 'ready', teams: null, players: null, answers: null, measure: CHSH.measures.aqmjoe, rows: []};
  let mode = 'aqmjoe', list = [], watching = false, beat = 0, again = 0, asked = false, due = 0;
  const say = () => { if (!due) due = setTimeout(() => { due = 0; tell(Object.assign({}, st, {rows: st.rows.slice()})); }, 60); };
  const num = x => typeof x === 'number' && isFinite(x) ? x : null;
  function rows() {
    st.measure = CHSH.measures[mode] || {name: 'Success rate', kind: 'rate', max: 1};
    st.rows = list.filter(t => t && (t.is_active || t.status === 'waiting_pair')).map(t => {
      const s = (mode === 'classic' ? t.classic_stats : t.new_stats) || {}, key = mode === 'classic' ? 'cross_term_combination_statistic' : 'trace_average_statistic';
      const played = num(s[key + '_uncertainty']) !== null || num(s[key]) > 0;   // the game sends 0, no error, before a first round
      return {id: String(t.team_id), name: String(t.team_name), waiting: t.status === 'waiting_pair', playing: t.status === 'active',
        round: num(t.current_round_number) || 0, value: played ? num(s[key]) : null, error: played ? num(s[key + '_uncertainty']) : null, settled: !!t.min_stats_sig}; });
  }
  function phase(g) {
    if (typeof g.started === 'boolean' && !g.started) st.phase = 'ready';
    // the reply to dashboard_join does not say whether the game is paused; later messages do
    else if (typeof g.paused === 'boolean') st.phase = g.paused ? 'paused' : 'running';
    else if (g.started && st.phase === 'ready') st.phase = 'unknown';
  }
  function counts(d) {
    if (num(d.active_teams_count) !== null) st.teams = d.active_teams_count;
    if (num(d.ready_players_count) !== null) st.players = d.ready_players_count;
    // an empty list beside a count of teams is the server's cache, made for someone not watching
    if (watching && Array.isArray(d.teams) && (d.teams.length || !st.teams)) list = d.teams;
  }
  // no teams in the answer: ask again as long as there should be some, and once even if not, because the server
  // may have answered with what it knew a moment before the first ones joined
  const ask = second => { if (!watching) return; sock.send('request_teams_update'); clearTimeout(again);
    again = setTimeout(() => { if (watching && st.link === 'live' && !st.rows.length && (st.teams || !second)) ask(true); }, 2500); };
  const hear = {
    dashboard_update(d) { if (d.game_state) { if (d.game_state.mode) mode = d.game_state.mode; phase(d.game_state); }
      counts(d); if (num(d.total_answers_count) !== null) st.answers = d.total_answers_count; },
    team_status_changed_for_dashboard(d) { counts(d); if (watching && st.teams && !list.length && !asked) { asked = true; ask(); } },
    new_answer_for_dashboard() { if (st.answers !== null) st.answers++; if (st.phase === 'unknown') st.phase = 'running'; },
    game_started() { st.phase = 'running'; },
    game_state_changed(d) { if (d && d.game_started === false) st.phase = 'ready'; else if (st.phase === 'ready') st.phase = 'running'; },
    game_state_update(d) { if (d && st.phase !== 'ready') phase({started: true, paused: d.paused}); },
    game_mode_changed(d) { if (d && d.mode) mode = d.mode; ask(); },
    game_state_sync(d) { if (d && d.mode) mode = d.mode; },
    game_reset_complete() { st.phase = 'ready'; st.answers = 0; list = []; sock.send('dashboard_join'); ask(); }
  };
  const sock = CHSH.socket(address, {
    open() { st.link = 'live'; asked = false; st.phase = 'ready'; list = []; sock.send('dashboard_join'); sock.send('set_teams_streaming', {enabled: watching}); ask();
      clearInterval(beat); beat = setInterval(() => sock.send('keep_alive'), 10000); say(); },
    event(name, d) { if (!Object.prototype.hasOwnProperty.call(hear, name)) return; hear[name](d || {}); rows(); say(); },
    close(was) { clearInterval(beat); st.link = was || st.link === 'lost' ? 'lost' : 'connecting'; say(); }
  });
  return {
    watch(on) { if (watching === on) return; watching = on; asked = false; sock.send('set_teams_streaming', {enabled: on}); ask(); },
    act(what) { // the game's pause is a switch, so send it only when it would do what the button says
      if (what === 'start' && st.phase === 'ready') sock.send('start_game');
      else if (what === 'pause' && st.phase === 'running' || what === 'resume' && st.phase === 'paused' || what === 'toggle' && st.phase === 'unknown') sock.send('pause_game'); },
    end() { clearInterval(beat); clearTimeout(again); clearTimeout(due); sock.end(); }
  };
};
