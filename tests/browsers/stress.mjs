/* The stress test (tools/stress) in Chromium, Firefox and WebKit, as a visitor runs it:
     node tests/browsers/stress.mjs SITE SHOTS [chromium firefox webkit]
   SITE is the folder that tools/stress/build.sh made. It fails when a part does not run, when the graphics card's picture is not the one that the
   same sums in JavaScript give, or on an error. How fast a shared machine draws is printed and never fails. Needs playwright and its browsers
   (.github/workflows/browsers.yml). Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js')), PW = require('playwright');
const [SITE, SHOTS, ...only] = process.argv.slice(2), engines = only.length ? only : ['chromium', 'firefox', 'webkit'];
fs.mkdirSync(SHOTS, {recursive: true});
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css'};
const server = http.createServer((q, r) => { const f = path.join(SITE, path.basename(new URL(q.url, 'http://x').pathname) || 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const URL0 = `http://localhost:${server.address().port}/`;
let bad = 0; const say = (name, ok, more) => { console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok || more === undefined ? '' : '  ' + JSON.stringify(more)}`); if (!ok) bad++; };
const MAC = process.platform === 'darwin';
const NO_CARD = ['firefox'];   // the test machine has no graphics card, and only the other two draw WebGL without one

for (const n of engines) {
  const b = await PW[n].launch(MAC && n === 'chromium' ? {channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist']} : {});
  try {
    const p = await b.newPage({viewport: {width: 1280, height: 800}}), wrong = [], state = s => p.waitForFunction(s => TeXCastStress.state === s, s, {timeout: 200000}); p.on('pageerror', e => wrong.push(String(e)));
    await p.goto(URL0 + '?seconds=0.3'); await state('ready');
    const seen = []; for (const what of ['Confetti', 'Wave', 'Merger', 'Black hole']) { await p.getByRole('button', {name: what, exact: true}).click();
      const at = () => p.evaluate(() => { const D = document.querySelector('iframe').contentWindow.TeXCast.deck, s = D.slides[D.pos.slide]; return [s.id, document.querySelector('#pick [aria-pressed=true]').textContent, (D.user(D.pos.slide)[s.id] || {}).time]; });
      await p.waitForTimeout(300); const a = await at(); await p.waitForTimeout(500); const b = await at(); seen.push([...a, a[0] === 'confetti' || b[2] !== a[2]]); }
    say(`${n}: the buttons change what the preview shows, and it moves`, JSON.stringify(seen.map(x => [x[0], x[1], x[3]])) === JSON.stringify([['confetti', 'Confetti', true], ['dots', 'Wave', true], ['merger', 'Merger', true], ['hole', 'Black hole', true]]), seen);
    await p.getByRole('button', {name: 'Start the test'}).click(); await state('done');
    const o = await p.evaluate(() => ({scenes: TeXCastStress.scenes, problem: TeXCastStress.problem, text: TeXCastStress.text() + '\nagree ' + TeXCastStress.scenes.map(s => s.agree)})); console.log(`\n== ${n} ${b.version()}\n${o.text}\n`);
    await p.screenshot({path: path.join(SHOTS, `${n}-stress.png`), fullPage: true}); const G = o.scenes.slice(0, 2), rest = o.scenes.slice(2);
    say(`${n}: all five parts ran`, o.scenes.length === 5 && !o.problem && rest.every(s => s.levels.length > 0 && !s.problem), [o.problem, o.scenes.map(s => [s.id, s.levels.length, s.problem])]);
    for (const g of G) if (g.problem && NO_CARD.includes(n)) say(`${n}: without WebGL the page says so (${g.id})`, /WebGL/.test(o.text), g.problem);
    else say(`${n}: the graphics card draws the picture that the sums in JavaScript give (${g.id})`, g.levels.length > 0 && g.agree > .95, [g.agree, g.problem]);
    say(`${n}: after it the preview can be changed again`, await p.getByRole('button', {name: 'Confetti'}).isEnabled() && await p.locator('#pick [aria-pressed=true]').count() === 1);
    const hold = p.getByRole('button', {name: 'Hold it'});
    if (await hold.isVisible()) { await hold.click(); await state('running'); await state('done'); const h = await p.evaluate(() => [TeXCastStress.held.parts.length, document.querySelector('#held').textContent]); say(`${n}: the long run tells how it went`, h[0] === 12 && /^Held at /.test(h[1]), h); console.log('     ' + h[1]); }
    await p.getByRole('button', {name: 'Test again'}).click(); await p.getByRole('button', {name: 'Stop'}).click(); await state('done'); say(`${n}: it can be stopped`, /You stopped/.test(await p.locator('h1').textContent()));
    for (const [what, step] of [['merger', 1], ['hole', 1], ['confetti', 7]]) { await p.goto(URL0 + `deck.html?motion=${what === 'confetti' ? 'on' : 'off'}#${what}.${step}`); await p.reload(); await p.waitForTimeout(2500); const shot = await p.screenshot({path: path.join(SHOTS, `${n}-${what}.png`)});
      const lit = await p.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 160; c.height = 90; g.drawImage(i, 0, 0, 160, 90); const d = g.getImageData(0, 10, 160, 60).data; let k = 0; for (let q = 0; q < d.length; q += 4) k += d[q] + d[q + 1] + d[q + 2] > 90; return k / 9600; }, shot.toString('base64'));
      say(`${n}: the ${what} shows on its slide when nothing moves`, lit > .1, lit); }
    say(`${n}: nothing else went wrong`, !wrong.length, wrong);
  } catch (e) { say(`${n} ran the page`, false, String(e).slice(0, 400)); }
  finally { await b.close(); }
}
server.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nThe stress test runs.'); process.exit(bad ? 1 : 0);
