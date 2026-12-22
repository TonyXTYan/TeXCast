/* Plugins in a real browser, against a real copy of the CHSH Game running on this machine.
     node tests/plugins/live.mjs PUBLIC.html SPEAKER.html DEMO.html GAME_DIR PYTHON SHOTS_DIR
   PUBLIC and SPEAKER are examples/plugins built with server=http://localhost:8090, with -P and with -N;
   DEMO is the example as it is. Needs playwright-core and Chrome (.github/workflows/plugins.yml).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
const require = createRequire(path.join(process.cwd(), 'x.js'));
const {chromium} = require('playwright-core');
const [PUBLIC, SPEAKER, DEMO, GAME, PYTHON, SHOTS] = process.argv.slice(2);
const PORT = 8090, HOST = `localhost:${PORT}`, sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(SHOTS, {recursive: true});
let bad = 0;
const check = (name, ok, more) => { console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok || more === undefined ? '' : '  got ' + JSON.stringify(more)}`); if (!ok) bad++; };
async function until(f, ms = 8000) { const t = Date.now(); let v; for (;;) { try { v = await f(); } catch (e) { v = undefined; } if (v || Date.now() - t > ms) return v; await sleep(100); } }

// ---- the game
let game = null;
async function startGame() {
  game = spawn(PYTHON, ['-m', 'gunicorn', 'wsgi:app', '--worker-class', 'eventlet', '--bind', `127.0.0.1:${PORT}`],
    {cwd: GAME, detached: true, env: {...process.env, DATABASE_URL: `sqlite:///${path.resolve(SHOTS, 'game.db')}`}, stdio: ['ignore', 'ignore', fs.openSync(path.join(SHOTS, 'game.log'), 'a')]});
  return until(() => new Promise(ok => http.get({host: '127.0.0.1', port: PORT, path: '/api/server/id', agent: false}, r => { r.resume(); r.on('end', () => ok(r.statusCode === 200)); }).on('error', () => ok(false))), 20000);
}
const stopGame = () => new Promise(r => { game.on('exit', r); process.kill(-game.pid, 'SIGKILL'); });   // at once, with its worker: asked nicely, that one goes on serving for a while
// how many connections the game holds, counted on its side: the driver can miss a socket that a new frame opens at once
const conns = () => fs.readFileSync('/proc/net/tcp', 'utf8').split('\n').filter(l => { const [, a, , st] = l.trim().split(/\s+/); return st === '01' && parseInt((a || '').split(':')[1], 16) === +PORT; }).length;
// players: the plugin's own socket client, playing the game's own messages
const ctx = vm.createContext({WebSocket, setTimeout, clearTimeout, JSON, Math});
vm.runInContext(fs.readFileSync(new URL('../../plugins/chsh-game/socket.js', import.meta.url), 'utf8'), ctx);
let answers = 0;
function player() { const p = {}; p.s = ctx.CHSH.socket(`http://${HOST}`, {open() { p.up = true; }, close() {}, event(n, d) {
  if (n === 'game_state_update') p.paused = d.paused;
  if (n === 'game_start') p.started = true;
  if (n === 'new_question') setTimeout(() => { if (!p.over && p.s.send('submit_answer', {round_id: d.round_id, item: d.item, answer: true})) answers++; }, 60); }}); return p; }

// ---- the browser
const browser = await chromium.launch({channel: 'chrome'});
async function open(file, opts = {}) {
  const c = await browser.newContext({viewport: {width: 1280, height: 720}, ...opts}), net = [], sockets = [];
  const watch = p => { p.on('request', r => { if (/^https?:/.test(r.url())) net.push(r.url()); }); p.on('websocket', w => { sockets.push(w); }); p.on('pageerror', e => check('no error on the page', false, String(e))); };
  c.on('page', watch); const page = await c.newPage();
  await page.goto(pathToFileURL(path.resolve(file)).href); await page.waitForFunction(() => window.TeXCast && TeXCast.deck);
  return {c, page, net, sockets};
}
const go = (page, i, k = 1) => page.evaluate(([i, k]) => TeXCast.deck.show(i, k, true), [i, k]);
const frame = page => page.frames().find(f => f !== page.mainFrame() && f.parentFrame() === page.mainFrame());
const text = (f, sel) => f.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent), sel);
const shot = (p, name) => p.screenshot({path: path.join(SHOTS, name + '.png')});
const session = (page, key = 'chsh-game') => page.evaluate(k => TeXCast.plugins.sessions().find(s => s.key === k), key);

check('the game runs here', await startGame());

// 1. a visitor: nothing connects until asked
const v = await open(PUBLIC);
for (let i = 0; i < 5; i++) { await go(v.page, i); await sleep(250); }
await go(v.page, 0, 2); await sleep(500);
check('visiting every slide connects to nothing', v.net.length === 0 && v.sockets.length === 0 && conns() === 0, [v.net, v.sockets.length, conns()]);
check('the plugin does not run before it is started', !(await session(v.page)).on);
await v.page.mouse.move(600, 300); await v.page.mouse.move(620, 320);
const start = v.page.locator('.tc-plugstart');
check('the still has a Connect button that names the server', await start.count() === 1 && (await start.getAttribute('title')).includes(HOST));
await shot(v.page, 'join-before');
await start.click();
check('one press connects', !!(await until(async () => (await session(v.page)).state === 'live')), await session(v.page));
check('it opened one connection, to the game', !!(await until(() => conns() === 1, 3000)) && v.net.length === 0 && v.sockets.every(w => w.url().startsWith(`ws://${HOST}/`)), [conns(), v.net, v.sockets.map(w => w.url())]);
check('pressing it did not step the deck', (await v.page.evaluate(() => TeXCast.deck.pos)).slide === 0);

// 2. what a plugin can reach
const f = frame(v.page);
const reach = await f.evaluate(async () => { const r = {origin: self.origin};
  try { r.deck = !!parent.document; } catch (e) { r.deck = false; }
  try { localStorage.length; r.storage = true; } catch (e) { r.storage = false; }
  try { await fetch('https://example.org/'); r.web = true; } catch (e) { r.web = false; }
  // (in a timer of its own: the browser lets a debugger's own call, which this is, use eval)
  r.eval = await new Promise(done => setTimeout(() => { try { done(!!(0, eval)('1')); } catch (e) { done(false); } }, 0));
  const s = document.createElement('script'); s.textContent = 'window.injected = 1'; document.body.appendChild(s); r.injected = !!window.injected;
  try { r.top = (top.location.href = 'about:blank', true); } catch (e) { r.top = false; }
  r.popup = !!window.open('about:blank'); return r; });
check('a plugin has an origin of its own and reaches neither deck, storage, other sites, popups nor the page above',
  reach.origin === 'null' && !reach.deck && !reach.storage && !reach.web && !reach.eval && !reach.injected && !reach.top && !reach.popup, reach);

// 3. the speaker's copy: the game played from the presenter window
const s = await open(SPEAKER);
await go(s.page, 0, 2);
const [pw] = await Promise.all([s.c.waitForEvent('page'), s.page.keyboard.press('p')]);
await pw.waitForFunction(() => window.TeXCast && TeXCast.present && TeXCast.present.presenter);
const plug = pw.locator('#tc-pv .plug');
check('the presenter window offers to connect', !!(await until(() => plug.getByRole('button', {name: 'Connect', exact: true}).isVisible())));
await plug.getByRole('button', {name: 'Connect', exact: true}).click();
check('Connect there starts the copy on the slides', !!(await until(async () => (await session(s.page)).state === 'live')));
const ps = [0, 1, 2, 3, 4].map(player); await until(() => ps.every(p => p.up));
ps[0].s.send('create_team', {team_name: 'Alpha'}); ps[2].s.send('create_team', {team_name: '<b>Beta'}); await sleep(400);
ps[2].s.send('create_team', {team_name: 'Beta'}); ps[4].s.send('create_team', {team_name: 'Solo'}); await sleep(400);
ps[1].s.send('join_team', {team_name: 'Alpha'}); ps[3].s.send('join_team', {team_name: 'Beta'});
const sf = frame(s.page), held = 1 + 1 + 5;   // the visitor's copy, this one, and the players
check('the slide counts teams and players', !!(await until(async () => (await text(sf, '.tile .v')).join() === '3,5,0' || (await text(sf, '.tile .v')).join() === '3,4,0')), await text(sf, '.tile .v'));
await shot(s.page, 'join-live');
await s.page.keyboard.press('PageDown'); await sleep(900);
check('the next slide shows the same copy, not a new one', conns() === held && frame(s.page) === sf, conns());
check('the dashboard lists the teams', !!(await until(async () => (await text(sf, '.row .name')).sort().join() === 'Alpha,Beta,Solo')), await text(sf, '.row .name'));
await plug.getByRole('button', {name: 'Start the game'}).click();
check('Start in the presenter window starts the game', !!(await until(() => ps[0].started && ps[3].started)));
await until(() => answers > 60, 15000);
check('results arrive on the slide', !!(await until(async () => (await text(sf, '.row .value b')).some(t => /^\d+%$/.test(t)))), await text(sf, '.row .value'));
await sleep(1500); await shot(s.page, 'dashboard-live');
const mirror = () => pw.frames().find(x => x.url().includes('mirror') && !x.url().includes('static'));
const mf = await until(() => mirror() && mirror().childFrames()[0]);
check('the presenter window shows the live results', !!mf && !!(await until(async () => (await text(mf, '.row .name')).length === 3)));
check('and opens no connection of its own', conns() === held, conns());
await shot(pw, 'presenter');
await plug.getByRole('button', {name: 'Pause', exact: true}).click();
check('Pause pauses the game', !!(await until(() => ps[0].paused === true)));
// the rows stand in their places from the first picture on, also while the frame glides there from its smaller place.
// The game is paused, so that nothing else moves them: a row that starts anywhere else shows in some frame.
async function arrive(from, key, name, media = {}, dark = false) {
  await s.page.emulateMedia({reducedMotion: 'no-preference', ...media}); await s.page.evaluate(d => TeXCast.dark.set(d ? 'on' : 'off'), dark);
  await go(s.page, ...from); await sleep(900);
  const seen = sf.evaluate(() => new Promise(done => { const out = [], t0 = performance.now();
    (function look() {
      if (document.body.dataset.view === 'dashboard') out.push([...document.querySelectorAll('.row')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; }).sort((a, b) => a[0] - b[0]));
      if (performance.now() - t0 < 1800) requestAnimationFrame(look); else done(out); })(); }));
  await s.page.keyboard.press(key); await sleep(150); await shot(s.page, 'arrive-' + name);
  const all = (await seen).filter(f => f.length), last = JSON.stringify(all[all.length - 1]), off = all.filter(f => JSON.stringify(f) !== last);
  check('rows are in place at once: ' + name, all.length > 5 && all[0].length === 3 && all[all.length - 1].every(([t, h], i, a) => h > 20 && (!i || t >= a[i - 1][0] + a[i - 1][1] - 1)) && !off.length, [all.length, off.length, off[0], last]);
}
await arrive([0, 2], 'PageDown', 'first');
await arrive([2, 1], 'PageUp', 'back');
await arrive([0, 2], 'PageDown', 'dark', {}, true);
await arrive([0, 2], 'PageDown', 'reduced-motion', {reducedMotion: 'reduce'});
await s.page.emulateMedia({reducedMotion: 'no-preference'}); await s.page.evaluate(() => TeXCast.dark.set('off'));
await plug.getByRole('button', {name: 'Go on', exact: true}).click();
check('Go on resumes it', !!(await until(() => ps[0].paused === false)));
await go(s.page, 2); await sleep(1500);
check('it keeps running on a slide without it', (await session(s.page)).state === 'live' && conns() === held, conns());
check('hidden there', await s.page.evaluate(() => getComputedStyle(document.querySelector('.tc-plugin')).visibility === 'hidden'));
await go(s.page, 3); await sleep(900);
check('and is back, smaller, on the next', (await text(sf, '.row .name')).length === 3 && await s.page.evaluate(() => { const a = document.querySelector('.tc-plugin.on').getBoundingClientRect(), b = document.querySelector('.tc-pluglayer').getBoundingClientRect();
  return Math.abs(a.width / b.width - 92 / 160) < 0.005 && Math.abs((a.right - b.left) / b.width - 151 / 160) < 0.005; }));
await shot(s.page, 'dashboard-small');

// 4. keys pressed inside a plugin still move the deck
await s.page.mouse.click(900, 300); await sleep(100);
await sf.locator('main').click({position: {x: 5, y: 5}}); await s.page.keyboard.press('PageUp'); await sleep(200);
check('a clicker works after a click in the plugin', (await s.page.evaluate(() => TeXCast.deck.pos)).slide === 2, await s.page.evaluate(() => TeXCast.deck.pos));

// 5. the game goes away and comes back
await go(s.page, 1); await sleep(700); ps.forEach(p => { p.over = true; p.s.end(); });
await stopGame();
check('a lost game shows as lost', !!(await until(async () => (await session(s.page)).state === 'lost', 20000)), await session(s.page));
check('the slide says so', (await text(sf, '.chip')).join().includes('Reconnecting'));
await startGame();
check('it reconnects by itself', !!(await until(async () => (await session(s.page)).state === 'live', 25000)), await session(s.page));
await plug.getByRole('button', {name: 'Disconnect'}).click();
check('Disconnect ends the connection', !!(await until(() => conns() === 1)) && !(await session(s.page)).on, conns());   // the visitor's is left

// 6. host controls are not in the copy for others
await v.page.keyboard.press('c');
const panel = v.page.locator('#tc-plugpanel');
check('C opens the panel', await panel.isVisible());
check('the public copy offers no host controls', (await panel.getByRole('button').allTextContents()).join() === 'Disconnect,Stop', await panel.getByRole('button').allTextContents());
check('nor does it take one from a message', await v.page.evaluate(() => { dispatchEvent(new CustomEvent('texcast:addon', {detail: {k: 'do', key: 'chsh-game', what: 'action', id: 'start'}})); return TeXCast.plugins.sessions()[0].actions.length === 0; }));
await v.c.close(); await s.c.close(); await stopGame();

// 7. the demo: a simulated game, no network at all; dark mode; the QR code stays dark on light
const d = await open(DEMO);
await go(d.page, 1); await sleep(7000);
check('the demo runs a simulated game', (await text(frame(d.page), '.chip')).join().startsWith('Simulated game') && (await text(frame(d.page), '.row .name')).length > 1);
await shot(d.page, 'demo-dashboard');
// nothing on the dashboard runs into anything else or out of its place, with every team in
await sleep(9000); await shot(d.page, 'demo-full');
const clash = await frame(d.page).evaluate(() => {
  const all = [...document.querySelectorAll('.tile,.chip,.head .r,.line span,.name,.value')].filter(e => e.textContent && e.offsetParent).map(e => [e.className || e.textContent, e.getBoundingClientRect()]);
  const bad = all.filter(([, r]) => r.bottom > innerHeight + 1 || r.right > innerWidth + 1).map(([n]) => n + ' runs out');
  all.forEach(([n, a], i) => all.slice(i + 1).forEach(([m, b]) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) bad.push(n + ' over ' + m); }));
  return bad; });
check('the dashboard fits its place', clash.length === 0, clash);
await go(d.page, 4); await sleep(1500);
check('the countdown runs, a plugin from the deck\'s own folder', /^1:5\d$/.test((await text(d.page.frames().find(x => x !== d.page.mainFrame() && x.parentFrame() && x !== frame(d.page)) || frame(d.page), 'body > div')).join()), (await session(d.page, 'countdown')));
await go(d.page, 0, 2); await sleep(600); await shot(d.page, 'qr-light');
await d.page.evaluate(() => TeXCast.dark.set('on')); await sleep(400); await shot(d.page, 'qr-dark');
await go(d.page, 1); await sleep(600); await shot(d.page, 'demo-dark');
check('the demo connects to nothing', d.net.length === 0 && d.sockets.length === 0, [d.net, d.sockets.length]);
await d.c.close();
await browser.close();
console.log(bad ? `${bad} check(s) failed` : 'All plugin checks passed.');
process.exit(bad ? 1 : 0);
