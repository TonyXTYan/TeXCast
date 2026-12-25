/* A deck that plays by itself (tests/autoplay/autoplay.tex) in Chromium, Firefox and WebKit, opened alone and embedded in a page of another site:
     node tests/browsers/autoplay.mjs DIR SHOTS [chromium firefox webkit]
   DIR is what sh tests/autoplay.sh DIR built. Every step that shows is noted with its time, so the order, the times and the way round are measured, not
   assumed. Needs playwright (.github/workflows/browsers.yml). Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [DIR, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const deck = fs.readFileSync(path.join(DIR, 'autoplay.html')), sleep = ms => new Promise(r => setTimeout(r, ms));
const serve = body => new Promise(r => { const s = http.createServer((q, a) => a.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(body(q))); s.listen(0, '127.0.0.1', () => r(s)); });
const decks = await serve(() => deck), DECK = `http://127.0.0.1:${decks.address().port}/`;
// the deck lies far down a page of another site (localhost is not 127.0.0.1), 640 pixels wide
const pages = await serve(() => `<!doctype html><title>A page</title><body style="margin:0"><p style="height:3000px">Text above</p>
  <iframe src="${DECK}?motion=on" title="A deck" allow="fullscreen" style="display:block;width:640px;aspect-ratio:16/9;border:0"></iframe><p style="height:3000px">Text below</p>`), PAGE = `http://localhost:${pages.address().port}/`;
// what each step takes: its own time, the deck's, or its animation's and a moment more (.6 + .8)
const TIMES = [['times.1', 1.4], ['times.2', .8], ['times.3', .5], ['plain.1', .8], ['said.1', 1.2], ['said.2', .6]], ALL = TIMES.reduce((a, x) => a + x[1], 0);
const note = () => { window.trail = []; addEventListener('texcast:show', e => { const D = window.TeXCast.deck, n = `${D.slides[e.detail.slide].id}.${e.detail.step}`, l = window.trail;
  if (!l.length || l[l.length - 1][0] !== n) l.push([n, performance.now()]);
  if (n === 'times.1') setTimeout(() => { window.written = (window.written || 0) + (window.TeXCast.play.busy() ? 1 : 0); }, 250); }); };
const where = f => f.evaluate(() => { const D = TeXCast.deck, G = TeXCast.guide; return {at: `${D.slides[D.pos.slide].id}.${D.pos.step}`, playing: G.playing, waiting: G.waiting, voice: G.voiceOn}; });
let bad = 0;
for (const n of engines) {
  const b = await PW[n].launch();
  const test = async (name, f) => { try { await f(); console.log(`ok    ${n}: ${name}`); } catch (e) { bad++; console.log(`FAIL  ${n}: ${name}  ${e.message}`); } };
  const open = async (url, opts) => { const c = await b.newContext({viewport: {width: 1280, height: 720}, ...opts}), p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(String(e))); await p.addInitScript(note); await p.goto(url); return p; };
  try {
    const p = await open(DECK);
    // the steps that show from now on, one by one
    const after = async () => { let i = await p.evaluate(() => window.trail.length); return async () => { const k = i++; await p.waitForFunction(k => window.trail.length > k, k, {timeout: 6000}); return p.evaluate(k => window.trail[k][0], k); }; };
    await test('it starts by itself, silent, with no button over it', async () => {
      await p.waitForFunction(() => window.trail.length > 1, null, {timeout: 6000}); const w = await where(p); assert.ok(w.playing && !w.waiting && !w.voice, JSON.stringify(w));
      await p.mouse.move(300, 300); await sleep(100); assert.strictEqual(await p.evaluate(() => [...document.querySelectorAll('.tc-tools button')].filter(x => x.getBoundingClientRect().width).length), 0); });
    await p.screenshot({path: path.join(SHOTS, `${n}-autoplay.png`)});
    await test('each step has its time, the backup slide is left out, and it goes round', async () => {
      await p.waitForFunction(() => window.trail.length > 13, null, {timeout: 4000 * ALL}); const t = await p.evaluate(() => window.trail);
      const want = TIMES.map(x => x[0]); assert.deepStrictEqual(t.slice(0, 13).map(x => x[0]), [...want, ...want, want[0]]);
      const off = []; for (let i = 1; i < 12; i++) { const s = (t[i + 1][1] - t[i][1]) / 1000, w = TIMES[i % 6][1]; if (s < w - .05 || s > w + .5) off.push(`${t[i][0]} ${s.toFixed(2)} s, not ${w}`); } assert.deepStrictEqual(off, []); });
    await test('the first step plays its animation each time round', async () => assert.ok(await p.evaluate(() => window.written) >= 2));
    await test('K pauses it and plays it on; a step by hand plays on from there', async () => {
      await p.keyboard.press('k'); const w = await where(p); assert.ok(!w.playing); await sleep(2200); assert.strictEqual((await where(p)).at, w.at);
      await p.keyboard.press('Home'); await p.keyboard.press('ArrowRight'); await sleep(1200); assert.strictEqual((await where(p)).at, 'times.2'); const then = await after(); await p.keyboard.press('k'); assert.strictEqual(await then(), 'times.3');
      await p.keyboard.press('Home'); const next = await after(); await p.mouse.click(900, 300); assert.strictEqual(await next(), 'times.2'); assert.strictEqual(await next(), 'times.3'); });
    await test('hidden in its tab it waits, and goes on when it is back', async () => {
      const tab = s => p.evaluate(s => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => s}); document.dispatchEvent(new Event('visibilitychange')); }, s);
      await tab('hidden'); const w = await where(p); assert.ok(w.playing && w.waiting); await sleep(2200); assert.strictEqual((await where(p)).at, w.at); await tab('visible'); await sleep(1900); assert.notStrictEqual((await where(p)).at, w.at); });
    await test('nothing went wrong', async () => assert.deepStrictEqual(p.errors, [])); await p.context().close();

    // looked at by the clock: a browser draws no frames for a deck that is out of view, so waiting for one of them would wait for ever
    const IN = {timeout: 6000, polling: 100};
    const q = await open(PAGE), f = q.frames().find(x => x.url().startsWith(DECK)); await f.waitForFunction(() => window.TeXCast && TeXCast.guide, null, IN);
    await test('embedded further down a page of another site, it waits until it is in view', async () => {
      await sleep(2500); const w = await where(f); assert.deepStrictEqual(w, {at: 'times.1', playing: true, waiting: true, voice: false}); });
    const to = y => q.evaluate(y => scrollTo(0, y), y);
    await test('then plays from the beginning, its first animation too', async () => {
      await f.evaluate(() => { window.written = 0; });   // the step is shown again, and its animation is on its way a moment later
      await to(2900); await f.waitForFunction(() => TeXCast.deck.pos.step === 2, null, IN); assert.strictEqual(await f.evaluate(() => window.written), 1); });
    await q.screenshot({path: path.join(SHOTS, `${n}-autoplay-embedded.png`)});
    await test('stops out of view, and goes on with the same step', async () => {
      await to(0); await f.waitForFunction(() => TeXCast.guide.waiting, null, IN); const w = await where(f); await sleep(2500); assert.strictEqual((await where(f)).at, w.at);
      await to(2900); await f.waitForFunction(a => `${TeXCast.deck.slides[TeXCast.deck.pos.slide].id}.${TeXCast.deck.pos.step}` !== a, w.at, IN); });
    await test('the page around it keeps its place, its keyboard and its address', async () => {
      assert.deepStrictEqual(await q.evaluate(() => [scrollY, document.activeElement === document.body, location.href]), [2900, true, PAGE]); });
    await test('nothing went wrong there', async () => assert.deepStrictEqual(q.errors, [])); await q.context().close();

    const still = await open(DECK, {reducedMotion: 'reduce'});
    await test('with reduced motion it does not start, and K plays it', async () => {
      await sleep(2500); let w = await where(still); assert.ok(w.at === 'times.1' && !w.playing, JSON.stringify(w)); await still.keyboard.press('k'); await sleep(2600); w = await where(still); assert.ok(w.playing && w.at !== 'times.1', JSON.stringify(w)); }); await still.context().close();
    const none = await open(DECK + '?guided=none');
    await test('?guided=none: it waits for K', async () => { await sleep(2500); const w = await where(none); assert.ok(w.at === 'times.1' && !w.playing, JSON.stringify(w)); }); await none.context().close();
    const off = await open(DECK + '?motion=off');
    await test('?motion=off: it does not start, though the system asks for nothing', async () => { await sleep(2500); const w = await where(off); assert.ok(w.at === 'times.1' && !w.playing, JSON.stringify(w)); }); await off.context().close();
    const once = await open(DECK + '?guided=autoplay');
    await test('?guided=autoplay: once, to the end, before the backup slide', async () => { await once.waitForFunction(() => window.trail.length > 1 && !TeXCast.guide.playing, null, {timeout: 4000 * ALL});
      assert.strictEqual((await where(once)).at, 'said.2'); assert.ok((await once.evaluate(() => location.search)) === '?guided=autoplay'); }); await once.context().close();
  } catch (e) { bad++; console.log(`FAIL  ${n} showed the deck  ${String(e).slice(0, 400)}`); } finally { await b.close(); }
}
decks.close(); pages.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nThe deck plays by itself.'); process.exit(bad ? 1 : 0);
