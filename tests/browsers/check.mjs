/* The browser check (tools/check) in Chromium, Firefox and WebKit, as a visitor runs it: open the page, press the button, read the result.
     node tests/browsers/check.mjs SITE SHOTS [chromium firefox webkit]
   SITE is the folder that tools/check/build.sh made; SHOTS gets screenshots and each run's results as JSON. Needs playwright and its browsers
   (.github/workflows/browsers.yml). A failed check fails the run, and so does one that was not tried when it is not listed here with the
   reason. How smoothly things move is printed and never fails: a shared machine says little about it.
   Playwright's WebKit is the engine of Safari in a build of its own, not Safari. Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [SITE, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf'};
const server = http.createServer((q, r) => { const f = path.join(SITE, path.normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(path.resolve(SITE)) && !f.startsWith(SITE) || !fs.existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL0 = `http://localhost:${server.address().port}/`;
let bad = 0; const lines = [];
const say = (name, ok, more) => { lines.push(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok || more === undefined ? '' : '  ' + JSON.stringify(more)}`); if (!ok) bad++; };

// what these browsers cannot try or lack on the test machine, and why; anything else that is not "pass" fails the run
const KNOWN = {
  all: {tilt: 'no motion sensor', voice: 'no voices installed'},
  chromium: {awake: 'refused without a real screen', recorded: 'this build has no M4A'},
  firefox: {webgl: 'no graphics card', recorded: 'no M4A on the test machine'},
  webkit: {awake: 'refused without a real screen'}
};

async function visit(engine, name, context = {}, before) {
  const browser = await engine.b.newContext({viewport: {width: 1280, height: 800}, ...context}), p = await browser.newPage(), wrong = [], pressed = [];
  p.on('pageerror', e => wrong.push(String(e)));
  if (before) await browser.addInitScript(before);
  await p.goto(URL0); await p.waitForFunction(() => TeXCastCheck.state !== 'loading', null, {timeout: 40000});
  const mine = await p.evaluate(() => { localStorage.setItem('texcast:dark', 'on'); localStorage.setItem('texcast:controls', 'prev'); return JSON.stringify(localStorage); }).catch(() => null);
  const outside = []; p.on('request', r => { if (/^https?:/.test(r.url()) && !r.url().startsWith(URL0)) outside.push(r.url()); });
  await p.getByRole('button', {name: 'Check this browser'}).click().catch(() => {});
  await p.waitForFunction(() => TeXCastCheck.state === 'done', null, {timeout: 150000});
  // what the browser wanted another press for, pressed as a visitor would
  for (let i = 0; i < 4 && !before; i++) { const b = p.getByRole('button', {name: 'Try it'}).first(); if (!await b.count()) break;
    pressed.push(await b.locator('xpath=ancestor::*[@data-id]').getAttribute('data-id')); await b.click(); await p.waitForFunction(() => TeXCastCheck.state === 'done', null, {timeout: 40000}); }
  const out = await p.evaluate(() => ({results: TeXCastCheck.results, speed: TeXCastCheck.speed, summary: TeXCastCheck.summary, text: TeXCastCheck.text(), took: TeXCastCheck.took, fatal: TeXCastCheck.fatal, title: document.querySelector('h1').textContent}));
  const after = mine && await p.evaluate(() => JSON.stringify(localStorage));
  await p.screenshot({path: path.join(SHOTS, `${engine.n}-${name}.png`), fullPage: true});
  fs.writeFileSync(path.join(SHOTS, `${engine.n}-${name}.json`), JSON.stringify(out, null, 1));
  return {...out, pressed, page: p, wrong, outside, kept: mine === null || sorted(mine) === sorted(after), close: () => browser.close()}; }
const sorted = s => JSON.stringify(Object.entries(JSON.parse(s)).sort());
const status = (o, id) => (o.results.find(r => r.id === id) || {}).status;
function judge(engine, name, o, more = {}) {
  if (o.summary.ok && o.summary.left) say(`${engine.n}, ${name}: nothing is left to try`, false, o.title);
  const known = {...KNOWN.all, ...KNOWN[engine.n], ...more};
  lines.push('', `== ${engine.n} ${engine.v}, ${name}: ${o.title}, in ${Math.round(o.took / 1000)} s${o.pressed.length ? ', and another press for ' + o.pressed.join(', ') : ''}`, ...o.text.split('\n').slice(5).map(l => '     ' + l));
  for (const r of o.results) if (r.status !== 'pass' && !(r.id in known)) say(`${engine.n}, ${name}: ${r.title}`, false, [r.status, r.note]);
  say(`${engine.n}, ${name}: every check has a result, nothing else went wrong`, o.results.length > 20 && !o.wrong.length && !o.fatal, [o.results.length, o.wrong, o.fatal]);
  say(`${engine.n}, ${name}: nothing was sent anywhere, and the viewer's settings are as they were`, !o.outside.length && o.kept, [o.outside, o.kept]); }

// what the page cannot see for itself: the colours on the screen in dark mode, read off a screenshot
async function darkShot(engine, page) {
  const p = await page.context().newPage(); await p.goto(URL0 + 'deck.html?dark=on&motion=off#dark.1'); await p.waitForFunction(() => window.TeXCast && TeXCast.present); await p.setViewportSize({width: 1280, height: 720}); await p.waitForTimeout(500);
  const png = (await p.screenshot({path: path.join(SHOTS, `${engine.n}-dark.png`)})).toString('base64');
  const c = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    return [[10, 40], [30, 45], [80, 45], [122, 37], [130, 45]].map(([x, y]) => [...g.getImageData(x * 8, 720 - y * 8, 1, 1).data].slice(0, 3)); }, png);
  say(`${engine.n}: in dark mode the slide is dark and a red block turns light red`, Math.max(...c[0]) < 40 && c[1][0] > 230 && c[1][1] > 120, c);
  say(`${engine.n}: in dark mode a piece that keeps its colours stays red, and black on white`, c[2][0] > 140 && c[2][1] < 90 && c[2][2] < 90 && Math.min(...c[3]) > 235 && Math.max(...c[4]) < 25, c.slice(2)); await p.close(); }

async function runs(n) {
  const engine = {n, b: await PW[n].launch()}; engine.v = engine.b.version();
  try {
    const a = await visit(engine, 'desktop'); judge(engine, 'desktop', a); await darkShot(engine, a.page).catch(e => say(`${n}: dark mode screenshot`, false, String(e))); await a.close();
    if (n !== 'chromium') return;
    // the same browser with the reader's own wishes, on a phone, and with parts of it missing: the check has to notice
    const todo = [
      ['dark device, reduced motion', {colorScheme: 'dark', reducedMotion: 'reduce'}, null, o => judge(engine, 'dark-reduced', o)],
      ['phone', {viewport: {width: 390, height: 780}, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, null, o => { lines.push('', `== chromium, phone: ${o.title}`); say('on a phone the required checks pass', !o.results.some(r => r.status === 'fail'), o.results.filter(r => r.status === 'fail')); }],
      ['no animations', {}, () => { Element.prototype.animate = function () { return {cancel() {}, finished: new Promise(() => {})}; }; }, o => say('a browser that does not animate: slide transitions fail, and what does not need them passes', status(o, 'fades') === 'fail' && ['pictures', 'tools', 'moves', 'presenter'].every(i => status(o, i) === 'pass') && !o.summary.ok, [status(o, 'fades'), o.title])],
      ['windows blocked', {}, () => { window.open = () => null; }, o => say('a blocked window counts as not tested, never as working', status(o, 'presenter') === 'untested' && o.summary.ok && /one thing left to try/.test(o.title), [status(o, 'presenter'), o.title])],
      ['no pictures', {}, () => { const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth'); Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {get() { return /svg/.test(this.src.slice(0, 40)) ? 0 : d.get.call(this); }}); }, o => say('slides that are not drawn fail', status(o, 'pictures') === 'fail', status(o, 'pictures'))],
      ['no message ports', {}, () => { delete window.MessageChannel; }, o => say('without message ports plugins fail, and the error shows', status(o, 'plugin') === 'fail', status(o, 'plugin'))]
    ];
    await Promise.all(todo.map(async ([name, ctx, before, look]) => { try { const o = await visit(engine, name.replace(/\W+/g, '-'), ctx, before); look(o); await o.close(); } catch (e) { say('chromium, ' + name, false, String(e).slice(0, 300)); } }));
  } catch (e) { say(`${n} ran the page`, false, String(e).slice(0, 400)); }
  finally { await engine.b.close(); }
}
for (const n of engines) await runs(n);
server.close(); console.log(lines.join('\n')); console.log(bad ? `\n${bad} check(s) failed` : '\nAll browser checks passed.');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + lines.join('\n') + '\n```\n');
process.exit(bad ? 1 : 0);
