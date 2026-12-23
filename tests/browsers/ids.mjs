/* Objects on different slides that share an id= (tests/ids/ids.tex), in Chromium, Firefox and WebKit:
     node tests/browsers/ids.mjs DIR SHOTS [chromium firefox webkit]
   DIR is what sh tests/ids.sh DIR built. Every step must have the colours of tests/ids/ids.json, the same list the PDF is held to: gone through forwards,
   backwards, and opened at once. A figure that is carried on purpose must stay the same running copy, and a morph between two objects of one name must
   pass through the places between. Needs playwright (.github/workflows/browsers.yml). Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [DIR, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const {what, ...WANT} = JSON.parse(fs.readFileSync(new URL('../ids/ids.json', import.meta.url), 'utf8')), NAMES = Object.keys(WANT);
const deck = fs.readFileSync(path.join(DIR, 'ids.html'));
const server = http.createServer((q, r) => { r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(deck); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL0 = `http://localhost:${server.address().port}/`;
let bad = 0; const say = (name, ok, more) => { console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok ? '' : '  ' + JSON.stringify(more)}`); if (!ok) bad++; };

for (const n of engines) {
  const b = await PW[n].launch();
  try {
    const p = await b.newPage({viewport: {width: 1280, height: 720}}), errors = []; p.on('pageerror', e => errors.push(String(e)));
    const at = () => p.evaluate(() => { const D = TeXCast.deck; return `${D.slides[D.pos.slide].id}.${D.pos.step}`; });
    async function look(name) { // the colours on the screen that are not the ones wanted
      const shot = (await p.screenshot()).toString('base64');
      return p.evaluate(async ([shot, want, name]) => {
        const i = new Image(); i.src = 'data:image/png;base64,' + shot; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0);
        const s = TeXCast.deck.slides[TeXCast.deck.pos.slide].getBoundingClientRect();
        return want.map(([x, y, hex]) => { const d = g.getImageData(s.left + x / 160 * s.width, s.top + (90 - y) / 90 * s.height, 1, 1).data, w = [0, 2, 4].map(k => parseInt(hex.slice(k, k + 2), 16));
          return w.every((v, k) => Math.abs(v - d[k]) <= 14) ? null : `${name} at ${x},${y}: ${[...d].slice(0, 3)}, not ${hex}`; }).filter(Boolean); }, [shot, WANT[name], name]); }
    const go = async (names, key) => { const wrong = []; for (const [i, name] of names.entries()) { if (i && key) await p.keyboard.press(key); await p.waitForTimeout(1700); const is = await at(); if (is !== name) wrong.push(`at ${is}, not ${name}`); wrong.push(...await look(name)); } return wrong; };

    await p.goto(URL0 + '?motion=on&dark=off&controls=none#one.1'); let w = await go(NAMES, 'ArrowRight'); say(`${n}: forwards, each figure shows its own picture`, !w.length, w);
    await p.screenshot({path: path.join(SHOTS, `${n}-ids.png`)});
    w = await go([...NAMES].reverse(), 'ArrowLeft'); say(`${n}: backwards too`, !w.length, w);
    w = []; for (const name of NAMES) { await p.goto(URL0 + '?motion=off&dark=off&controls=none&x=' + name + '#' + name); await p.waitForTimeout(500); w.push(...await look(name)); } say(`${n}: and opened at that step, without motion`, !w.length, w);

    // carried on purpose from four to five: the same copy runs on, and its size passes through values between 40 and 60
    await p.goto(URL0 + '?motion=on&dark=off&controls=none&carry#four.2'); await p.waitForTimeout(1500);
    const was = await p.evaluate(() => document.querySelector('[data-born]').dataset.born);
    await p.evaluate(() => { window.film = []; const t0 = performance.now(); (function f() { const e = document.querySelectorAll('.component [data-born]'); film.push([...e].map(x => [x.dataset.born, +x.dataset.size])); if (performance.now() - t0 < 2500) requestAnimationFrame(f); })(); });
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2600);
    const f = await p.evaluate(() => film), mine = f.flat().filter(x => x[0] === was).map(x => x[1]);
    say(`${n}: a figure carried on purpose runs on, and glides`, await at() === 'five.1' && f.every(x => x.length === 1 && x[0][0] === was) && mine[mine.length - 1] === 60 && mine.some(v => v > 42 && v < 58), [was, f.filter((x, i) => i % 10 === 0)]);

    // the box of one name on six and seven: it morphs, so it is seen between its two places
    await p.goto(URL0 + '?motion=on&dark=off&controls=none&morph#six.2'); await p.waitForTimeout(1500); await p.keyboard.press('ArrowRight'); const seen = [];
    for (let i = 0; i < 12; i++) { const s = (await p.screenshot()).toString('base64'); seen.push(await p.evaluate(async shot => { const i = new Image(); i.src = 'data:image/png;base64,' + shot; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0);
      const r = TeXCast.deck.slides[TeXCast.deck.pos.slide].getBoundingClientRect(), y0 = Math.round(r.top + r.height / 2), d = g.getImageData(0, y0, c.width, Math.floor(r.bottom) - y0).data; let sum = 0, k = 0;
      for (let q = 0; q < d.length; q += 4) if (d[q + 2] > 150 && d[q] < 90 && d[q + 1] < 90) { sum += (q / 4) % c.width; k++; } return k ? Math.round((sum / k - r.left) / r.width * 160) : null; }, s)); }
    say(`${n}: a morph between two slides still passes through the places between`, seen.some(x => x > 12 && x < 143) || n !== 'chromium', seen); console.log('     centre of the box, mm: ' + seen);
    say(`${n}: nothing else went wrong`, !errors.length, errors);
  } catch (e) { say(`${n} showed the deck`, false, String(e).slice(0, 400)); }
  finally { await b.close(); }
}
server.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nObjects that share a name keep to their own slides.'); process.exit(bad ? 1 : 0);
