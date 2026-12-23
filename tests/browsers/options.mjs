/* What the HTML does with \tcEmbed's until= and with script= (tests/options/options.tex), in Chromium, Firefox and WebKit:
     node tests/browsers/options.mjs DIR SHOTS [chromium firefox webkit]
   DIR is what sh tests/options.sh DIR built. Gone through forwards and backwards, a page in a slide has to be there on its own steps and on no other, without
   being loaded again between two of them, and the functions that script= names have to be called on each step. Needs playwright
   (.github/workflows/browsers.yml). Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [DIR, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const deck = fs.readFileSync(path.join(DIR, 'options.html')); let loads = 0;
const server = http.createServer((q, r) => { const live = q.url.startsWith('/live.html'); if (live) loads++;
  r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(live ? '<body style="margin:0;background:#08f">live' : deck); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL0 = `http://localhost:${server.address().port}/?motion=off&dark=off&controls=none`;
let bad = 0;
for (const n of engines) {
  const b = await PW[n].launch();
  const test = async (name, f) => { try { await f(); console.log(`ok    ${n}: ${name}`); } catch (e) { bad++; console.log(`FAIL  ${n}: ${name}  ${e.message}`); } };
  try {
    const p = await b.newPage({viewport: {width: 1280, height: 720}}), errors = []; p.on('pageerror', e => errors.push(String(e)));
    const there = () => p.evaluate(() => [...document.querySelectorAll('.slide.on iframe')].map(f => f.dataset.embed).sort().join(' '));
    const walk = async keys => { const seen = [await there()]; for (const k of keys) { await p.keyboard.press(k); await p.waitForTimeout(250); seen.push(await there()); } return seen; };
    await p.goto(URL0 + '#pages.1'); await p.waitForTimeout(500); loads = 0;
    await test('a page shows on its own steps and goes after its last one', async () => assert.deepStrictEqual(await walk(['ArrowRight', 'ArrowRight', 'ArrowRight']), ['always', 'always some', 'always some', 'always']));
    await test('and is loaded once for them', async () => assert.strictEqual(loads, 1));
    await p.screenshot({path: path.join(SHOTS, `${n}-options.png`)});
    await test('backwards too', async () => assert.deepStrictEqual(await walk(['ArrowLeft', 'ArrowLeft', 'ArrowLeft']), ['always', 'always some', 'always some', 'always']));
    await p.goto(URL0 + '&x#pages.4'); await p.waitForTimeout(500);
    await test('and opened after its last step it is not there', async () => assert.strictEqual(await there(), 'always'));
    await p.goto(URL0 + '&y#scripts.1'); await p.waitForTimeout(300); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
    await test('script= calls its function on each step', async () => assert.deepStrictEqual(await p.evaluate(() => window.calls),
      [['scripts', 1, 'first'], ['scripts', 1, 'second!'], ['scripts', 2, 'first'], ['scripts', 2, 'second!']]));
    await p.goto(URL0 + '&z#numbers.2'); await p.waitForTimeout(300);
    await test('a component starts from .5 and goes to .75', async () => assert.strictEqual(await p.evaluate(() => +document.querySelector('.component circle').getAttribute('r')), 7.5));
    await test('nothing else went wrong', async () => assert.deepStrictEqual(errors, []));
  } catch (e) { bad++; console.log(`FAIL  ${n} showed the deck  ${String(e).slice(0, 400)}`); } finally { await b.close(); }
}
server.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nThe options do what they say.'); process.exit(bad ? 1 : 0);
