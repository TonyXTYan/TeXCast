/* Unit tests for the CHSH Game plugin's adapter (plugins/chsh-game/adapter.js): the game's messages in, the
   plugin's state out. Run from the repository root: node tests/plugins.test.js. The socket is a fake; the
   real game and a real browser are in tests/plugins/live.mjs.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'plugins', 'chsh-game', f), 'utf8');
let n = 0;
async function test(name, f) { try { await f(); n++; } catch (e) { e.message = `${name}: ${e.message}`; throw e; } }
const soon = () => new Promise(r => setTimeout(r, 80));   // the adapter gathers changes for 60 ms

function table() {
  const t = {sent: [], state: null, on: null};
  const ctx = vm.createContext({setTimeout: (f, ms) => setTimeout(f, ms > 1000 ? ms / 25 : ms), clearTimeout, setInterval: () => 0, clearInterval() {}, Math, JSON, isFinite});
  vm.runInContext('var CHSH = {};' + read('adapter.js') + read('simulated.js'), ctx);
  ctx.CHSH.socket = (address, on) => { t.on = on; return {send: (...m) => { t.sent.push(m); return true; }, end() { t.ended = true; }}; };
  t.CHSH = ctx.CHSH; t.game = ctx.CHSH.game('http://game', s => { t.state = s; });
  t.names = () => t.sent.map(m => m[0]);
  return t;
}
const update = (started, more) => Object.assign({teams: [], total_answers_count: 4, active_teams_count: 2, ready_players_count: 3,
  game_state: Object.assign({started, mode: 'simplified'}, more && more.state)}, more && more.top);
const team = (name, rate, err, more) => Object.assign({team_id: name, team_name: name, is_active: true, status: 'active', current_round_number: 9,
  min_stats_sig: true, new_stats: {trace_average_statistic: rate, trace_average_statistic_uncertainty: err},
  classic_stats: {cross_term_combination_statistic: 2.5, cross_term_combination_statistic_uncertainty: 0.1}}, more);

(async () => {
  await test('it joins as a dashboard and does not ask for the teams until they are on screen', async () => {
    const t = table(); t.on.open(); t.on.event('dashboard_update', update(false)); await soon();
    assert.deepStrictEqual(t.names(), ['dashboard_join', 'set_teams_streaming']); assert.strictEqual(t.sent[1][1].enabled, false);
    assert.strictEqual(t.state.phase, 'ready'); assert.deepStrictEqual([t.state.teams, t.state.players, t.state.answers], [2, 3, 4]);
    t.game.watch(true); assert.ok(t.names().includes('request_teams_update')); t.game.end();
  });
  await test('buttons send only what does what they say: the game has one switch for pause', async () => {
    const t = table(); t.on.open(); t.on.event('dashboard_update', update(false)); await soon(); t.sent.length = 0;
    t.game.act('pause'); t.game.act('resume'); assert.deepStrictEqual(t.names(), []);
    t.game.act('start'); t.on.event('game_started'); t.game.act('start'); assert.deepStrictEqual(t.names(), ['start_game'], 'a second start would deal a new round to every team');
    t.game.act('resume'); assert.strictEqual(t.sent.length, 1);
    t.game.act('pause'); t.on.event('dashboard_update', update(true, {state: {paused: true}})); t.game.act('pause');
    assert.deepStrictEqual(t.names(), ['start_game', 'pause_game']); t.game.end();
  });
  await test('joining a game in play, it does not claim to know whether it is paused', async () => {
    const t = table(); t.on.open(); t.on.event('dashboard_update', update(true)); await soon();
    assert.strictEqual(t.state.phase, 'unknown');
    t.on.event('new_answer_for_dashboard', {}); await soon(); assert.strictEqual(t.state.phase, 'running'); assert.strictEqual(t.state.answers, 5); t.game.end();
  });
  await test('an empty list from the server\'s cache does not clear the teams', async () => {
    const t = table(); t.on.open(); t.game.watch(true);
    t.on.event('team_status_changed_for_dashboard', {teams: [team('A', 0.8, 0.1), team('B', 0, null), team('Gone', 0.5, 0.1, {is_active: false, status: 'inactive'})], active_teams_count: 2, ready_players_count: 4});
    t.on.event('team_status_changed_for_dashboard', {teams: [], active_teams_count: 2, ready_players_count: 4}); await soon();
    assert.deepStrictEqual(t.state.rows.map(r => r.name), ['A', 'B']);
    t.on.event('team_status_changed_for_dashboard', {teams: [], active_teams_count: 0, ready_players_count: 0}); await soon();
    assert.strictEqual(t.state.rows.length, 0); t.game.end();
  });
  await test('an answer from just before the first teams joined does not leave the list empty', async () => {
    const t = table(), asked = () => t.names().filter(x => x === 'request_teams_update').length; t.on.open(); t.sent.length = 0; t.game.watch(true);
    const none = {top: {active_teams_count: 0, ready_players_count: 0}};
    t.on.event('dashboard_update', update(false, none)); assert.strictEqual(asked(), 1);
    await new Promise(r => setTimeout(r, 130)); assert.strictEqual(asked(), 2, 'asks once more');
    t.on.event('dashboard_update', update(false, none)); await new Promise(r => setTimeout(r, 250)); assert.strictEqual(asked(), 2, 'and then waits for news');
    t.game.end();
  });
  await test('a team that has not played has no rate; one that lost every round has 0', async () => {
    const t = table(); t.on.open(); t.game.watch(true);
    t.on.event('dashboard_update', update(true, {top: {teams: [team('New', 0, null), team('Lost', 0, 0)]}})); await soon();
    assert.deepStrictEqual(t.state.rows.map(r => r.value), [null, 0]); t.game.end();
  });
  await test('limits are drawn only in the modes where they hold', async () => {
    const t = table(); t.on.open(); t.game.watch(true); const see = async mode => { t.on.event('dashboard_update', update(true, {state: {mode}, top: {teams: [team('A', 0.8, 0.1)]}})); await soon(); return t.state; };
    let s = await see('simplified'); assert.strictEqual(s.measure.classical, 0.75); assert.ok(Math.abs(s.measure.quantum - 0.853553) < 1e-6);
    s = await see('classic'); assert.strictEqual(s.measure.classical, 2); assert.strictEqual(s.rows[0].value, 2.5);
    s = await see('aqmjoe'); assert.strictEqual(s.measure.classical, undefined);
    s = await see('something new'); assert.strictEqual(s.measure.classical, undefined); assert.strictEqual(s.measure.kind, 'rate'); t.game.end();
  });
  await test('messages it does not know, or with nothing in them, change nothing', async () => {
    const t = table(); t.on.open(); t.on.event('dashboard_update', update(false)); await soon(); const was = JSON.stringify(t.state);
    ['constructor', '__proto__', 'brand_new', 'dashboard_update', 'team_status_changed_for_dashboard', 'game_state_update'].forEach(e => t.on.event(e)); await soon();
    assert.strictEqual(JSON.stringify(t.state), was); t.game.end();
  });
  await test('a break shows as lost, and coming back starts from the game\'s own state', async () => {
    const t = table(); t.on.open(); t.on.event('game_started'); t.on.close(true); await soon(); assert.strictEqual(t.state.link, 'lost');
    t.on.close(false); await soon(); assert.strictEqual(t.state.link, 'lost');
    t.on.open(); t.on.event('dashboard_update', update(false)); await soon(); assert.strictEqual(t.state.link, 'live'); assert.strictEqual(t.state.phase, 'ready'); t.game.end(); assert.ok(t.ended);
  });
  await test('the simulated game says that it is one', async () => {
    const t = table(); let s; const g = t.CHSH.simulated(x => { s = x; }); await soon(); g.end();
    assert.ok(s.simulated); assert.strictEqual(s.players, 2 * s.teams); assert.strictEqual(s.link, 'live');
  });
  console.log(`${n} plugin tests passed.`);
})().catch(e => { console.error(e); process.exit(1); });
