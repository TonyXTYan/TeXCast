/* The presenter window and the keys that a plugin passes on (tests/present/present.tex), in Chromium, Firefox and WebKit:
     node tests/browsers/present.mjs DIR SHOTS [chromium firefox webkit]
   DIR holds present.html, built with tools/texcast -N, and plain.html, the same deck built with -H. From a site and from a file: two copies of the deck, each with
   a presenter window, have to stay two presentations, over reloads too, and hear nobody else. A plugin that sends the player whatever it likes has
   to move the slides and do nothing more. Needs playwright (.github/workflows/browsers.yml).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [DIR, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const files = Object.fromEntries(['present.html', 'plain.html'].map(f => ['/' + f, fs.readFileSync(path.join(DIR, f))]));
const server = http.createServer((q, r) => { const u = new URL(q.url, 'http://x');   // /around: a page of another site (127.0.0.1) with the deck in it
  const body = u.pathname === '/around' ? `<iframe src="http://localhost:${server.address().port}/present.html" style="width:900px;height:500px"></iframe>` : files[u.pathname];
  r.writeHead(body ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}).end(body || ''); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const PORT = server.address().port, SITE = `http://localhost:${PORT}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms)), OPTS = '?motion=off&dark=off&controls=none';
async function until(f, ms = 5000) { const t = Date.now(); let v; for (;;) { try { v = await f(); } catch (e) { v = undefined; } if (v || Date.now() - t > ms) return v; await sleep(50); } }
const pos = p => p.evaluate(() => { const {slide, step} = TeXCast.deck.pos; return `${slide + 1}.${step}`; });
const at = async (p, want) => { await until(async () => await pos(p) === want, 3000); assert.strictEqual(await pos(p), want); };
const loaded = p => p.waitForFunction(() => window.TeXCast && TeXCast.present);
const shows = (pw, text) => until(async () => (await pw.locator('#tc-pv .pos').textContent()).includes(text) && /^connected/.test(await pw.locator('#tc-pv .conn').textContent()));
// what the two windows say to each other, kept in each page and printed when a check fails
const listen = () => { const L = window.heardLog = [], t0 = performance.timeOrigin, note = (how, d, more = '') => { if (d && /^texcast-pair/.test(d.chan)) L.push(`${((t0 + performance.now()) % 1e5 / 1e3).toFixed(2)} ${how} ${d.type} ${d.cmd || ''}${d.i == null ? '' : `${d.i + 1}.${d.k}`} ${more}`); };
  addEventListener('message', e => note('hears', e.data, `${e.ports.length ? 'with a port ' : ''}from ${!e.source ? 'nobody' : e.source === window.opener ? 'its opener' : 'a window'}`), true);
  const C = window.MessageChannel; window.MessageChannel = function () { const c = new C(); c.port1.addEventListener('message', e => note('hears by port', e.data)); return c; };
  for (const [K, how] of [[MessagePort, 'answers by port'], [BroadcastChannel, 'says to all']]) { const say = K.prototype.postMessage; K.prototype.postMessage = function (d, ...x) { note(how, d); return say.call(this, d, ...x); }; } };
const talk = async pages => { for (const [who, p] of Object.entries(pages)) try { const s = await p.evaluate(() => [`opener ${window.opener ? window.opener.closed ? 'closed' : 'there' : 'none'}, motion ${TeXCast.motion.choice}, ${location.search}`, ...window.heardLog.slice(-24)]); for (const x of s) console.log(`      ${who}: ${x}`); } catch (e) { console.log(`      ${who}: ${String(e).split('\n')[0]}`); } };
let bad = 0;
for (const n of engines) {
  const b = await PW[n].launch();
  const test = async (name, f) => { try { await f(); console.log(`ok    ${n}: ${name}`); } catch (e) { bad++; console.log(`FAIL  ${n}: ${name}  ${e.message}`); } };
  try {
    for (const [where, base] of [['site', SITE], ['file', pathToFileURL(path.resolve(DIR)).href + '/']]) {
      const c = await b.newContext({viewport: {width: 1280, height: 720}}), errors = []; c.on('page', p => p.on('pageerror', e => errors.push(String(e))));
      await c.addInitScript(listen);
      const open = async () => { const p = await c.newPage(); await p.goto(base + 'present.html' + OPTS); await loaded(p); return p; };
      const present = async p => { const [pw] = await Promise.all([c.waitForEvent('page'), p.keyboard.press('p')]); await loaded(pw); return pw; };
      const T = async (name, f) => { const was = bad; await test(`${where}: ${name}`, f); if (bad > was && pa) await talk({slides: A, presenter: pa}); }, A = await open(), B = await open(); let pa, pb;
      await T('P opens a presenter window that shows the slide and the notes', async () => { pa = await present(A); assert.ok(await shows(pa, 'step 1 of 2')); assert.match(await pa.locator('#tc-pv .notes').textContent(), /A note for the speaker/); });
      await T('its keys move its slides, one step a press', async () => { await pa.keyboard.press('PageDown'); await at(A, '1.2'); await sleep(200); assert.deepStrictEqual([await pos(A), await pos(B)], ['1.2', '1.1']); });
      await T('it follows the slides, and so does its live picture', async () => { await A.keyboard.press('PageDown'); assert.ok(await shows(pa, 'slide 2'));
        const live = pa.frames().find(f => f.url().includes('mirror') && !f.url().includes('static')); assert.ok(await until(async () => await live.evaluate(() => TeXCast.deck.pos.slide) === 1)); });
      await T('a second copy of the deck has a presentation of its own', async () => { pb = await present(B); assert.notStrictEqual(pb, pa); assert.ok(await shows(pb, 'slide 1'));
        await pb.keyboard.press('PageDown'); await at(B, '1.2'); await pb.keyboard.press('b'); assert.ok(await until(() => B.evaluate(() => document.getElementById('tc-blank').className === 'black')));
        assert.deepStrictEqual([await pos(A), await A.evaluate(() => document.getElementById('tc-blank').className)], ['2.1', '']); assert.ok(await shows(pa, 'slide 2')); assert.strictEqual(await pa.locator('#tc-pv .blank').textContent(), ''); await pb.keyboard.press('b'); });
      await pa.screenshot({path: path.join(SHOTS, `${n}-presenter-${where}.png`)});
      await T('after a reload of the slides their presenter window goes on', async () => { await A.goto(await A.evaluate(() => location.href.replace(/#.*/, ''))); await loaded(A); await A.reload(); await loaded(A);
        console.log(`note  ${n}: ${where}: after a reload the browser ${await A.evaluate(() => new Promise(r => addEventListener('message', e => r(!!e.source), {once: true}))) ? 'names' : 'does not name'} the window that speaks to the slides`);
        assert.ok(await until(async () => { await pa.keyboard.press('End'); return await pos(A) === '4.1'; })); await A.keyboard.press('Home'); assert.ok(await shows(pa, 'slide 1'), 'it follows the slides'); await A.keyboard.press('PageDown'); assert.ok(await shows(pa, 'step 2 of 2'), 'step by step'); await A.keyboard.press('Home'); await at(B, '1.2'); });
      await T('and after a reload of its own', async () => { await pa.reload(); await loaded(pa); assert.ok(await shows(pa, 'slide 1')); await pa.keyboard.press('PageDown'); await at(A, '1.2'); });
      if (where === 'site') await T('it also works when the browser keeps the two windows apart', async () => { await pa.evaluate(() => { window.opener = null; }); assert.strictEqual(await pa.evaluate(() => window.opener), null);
        await pa.keyboard.press('PageUp'); await at(A, '1.1'); await A.keyboard.press('PageDown'); assert.ok(await shows(pa, 'step 2 of 2')); await at(B, '1.2'); });
      await T('closed slides leave a presenter window that moves no other copy', async () => { await A.close(); const C = await open(); await sleep(2200); await pa.keyboard.press('PageDown'); await sleep(300);
        assert.deepStrictEqual([await pos(C), await pos(B)], ['1.1', '1.2']); assert.ok(await until(async () => /^not connected/.test(await pa.locator('#tc-pv .conn').textContent()), 6000)); });
      await T('nothing else went wrong', async () => assert.deepStrictEqual(errors, []));
      await c.close();
    }
    { // a page of another site around the deck: what it says is not heard
      const c = await b.newContext({viewport: {width: 1000, height: 600}}), p = await c.newPage(); await p.goto(`http://127.0.0.1:${PORT}/around`); const f = await until(() => p.frames().find(f => f.url().startsWith(SITE))); await f.waitForFunction(() => window.TeXCast && TeXCast.present);
      await test('site: a page around the deck does not move it', async () => { for (const chan of ['texcast-pair', 'texcast-pair  4', undefined]) await p.evaluate(chan => frames[0].postMessage({chan, from: 'presenter', type: 'cmd', cmd: 'next'}, '*'), chan);
        await sleep(200); assert.strictEqual(await pos(f), '1.1'); });
      await c.close();
    }
    for (const file of ['present.html', 'plain.html']) { // keys from a plugin's frame
      const add = file === 'present.html', c = await b.newContext({viewport: {width: 1280, height: 720}}), p = await c.newPage(), opened = []; c.on('page', x => opened.push(x));
      await p.goto(SITE + file + OPTS + '#plugin.1'); await p.waitForFunction(() => window.TeXCast && TeXCast.deck && (TeXCast.plugins || {}).sessions && TeXCast.plugins.sessions()[0].up);
      const T = (name, f) => test(`${add ? 'with' : 'without'} the add-on: ${name}`, f), f = p.frames().find(x => x.parentFrame() === p.mainFrame());
      const show = (i, k = 1) => p.evaluate(([i, k]) => TeXCast.deck.show(i, k, true), [i, k]), say = (key, more = {}) => f.evaluate(m => window.say(m), {type: 'key', key, ...more});
      const inside = async () => { await show(1); await sleep(100); await p.mouse.click(640, 360); await sleep(50); }, has = () => p.evaluate(() => !!document.activeElement && document.activeElement.tagName === 'IFRAME');
      const state = () => p.evaluate(() => JSON.stringify([TeXCast.deck.pos, [...document.querySelectorAll('#tc-notesbox,#tc-help,#tc-grid,#tc-menu,#tc-goto,#tc-progress,#tc-hud')].map(e => e.className), (document.getElementById('tc-blank') || {}).className,
        document.body.className.replace('tc-idle', '').trim(), document.getElementById('tc-plugpanel').hidden, document.getElementById('tc-explore').hidden, !!document.fullscreenElement, TeXCast.dark.on, document.documentElement.className]));
      await inside(); await T('a click inside a plugin gives it the keyboard, and does not step the deck', async () => { assert.ok(await has()); assert.strictEqual(await pos(p), '2.1'); });
      await T('a clicker pressed in it goes on moving the slides, on the next ones too', async () => { for (const want of ['2.2', '3.1', '3.2']) { await p.keyboard.press('PageDown'); await at(p, want); } for (const want of ['3.1', '2.2']) { await p.keyboard.press('PageUp'); await at(p, want); } });
      await inside(); await T('it can pass on the keys that move the slides', async () => { for (const [k, want] of [['PageDown', '2.2'], ['PageUp', '2.1'], ['ArrowRight', '2.2'], ['ArrowLeft', '2.1'], [' ', '2.2']]) { await say(k); await at(p, want); }
        await say('End'); await at(p, '4.1'); await inside(); await say('Home'); await at(p, '1.1'); });
      await inside(); await T('and no other', async () => { const was = await state(); for (const k of [...'gobwfsdpnathreickvl?.,[]3', 'F5', 'Tab', 'Enter', 'Backspace', 'ContextMenu', 'constructor', '', null, 7, ['PageDown']]) { await say(k); await sleep(20); assert.strictEqual(await state(), was, 'after ' + JSON.stringify(k)); } await sleep(300); assert.strictEqual(await state(), was); assert.strictEqual(opened.length, 0); });
      await T('nor any while the keyboard is elsewhere', async () => { await p.evaluate(() => TeXCast.deck.keysBack()); assert.ok(!await has()); await say('PageDown'); await sleep(200); assert.strictEqual(await pos(p), '2.1'); });
      if (add) {
        const cls = id => p.evaluate(id => document.getElementById(id).className, id);
        await inside(); await T('Escape pressed in it closes the notes', async () => { await p.evaluate(() => TeXCast.present.openNotes(true)); await p.keyboard.press('Escape'); assert.ok(await until(async () => !/show/.test(await cls('tc-notesbox')))); });
        await inside(); await T('a black screen stays until the speaker ends it', async () => { await p.evaluate(() => TeXCast.present.setBlank('black')); assert.ok(!await has(), 'the keyboard is back with the slides'); await f.evaluate(() => window.focus()); for (const k of ['PageDown', 'Escape', 'Home']) await say(k); await sleep(200);
          assert.strictEqual(await cls('tc-blank'), 'black'); await p.evaluate(() => TeXCast.deck.keysBack()); await p.keyboard.press('PageDown'); assert.ok(await until(async () => !await cls('tc-blank'))); assert.strictEqual(await pos(p), '2.1'); });
      }
      await c.close();
    }
  } catch (e) { bad++; console.log(`FAIL  ${n} showed the deck  ${String(e).slice(0, 400)}`); } finally { await b.close(); }
}
server.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nEach presentation is its own, and a plugin only moves the slides.'); process.exit(bad ? 1 : 0);
