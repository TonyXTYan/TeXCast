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
    await p.goto(URL0 + '?seconds=0.3'); await state('ready'); await p.getByRole('button', {name: 'Start the test'}).click(); await state('done');
    const o = await p.evaluate(() => ({scenes: TeXCastStress.scenes, problem: TeXCastStress.problem, text: TeXCastStress.text() + '\nagree ' + (TeXCastStress.scenes[0] || {}).agree})); console.log(`\n== ${n} ${b.version()}\n${o.text}\n`);
    await p.screenshot({path: path.join(SHOTS, `${n}-stress.png`), fullPage: true}); const [g, c, d] = o.scenes;
    say(`${n}: all three parts ran`, o.scenes.length === 3 && !o.problem && c.levels.length > 0 && d.levels.length > 0, [o.problem, o.scenes.map(s => [s.id, s.levels.length, s.problem])]);
    if (g.problem && NO_CARD.includes(n)) say(`${n}: without WebGL the page says so`, /WebGL/.test(o.text), g.problem);
    else say(`${n}: the graphics card draws the picture that the sums in JavaScript give`, g.levels.length > 0 && g.agree > .97, [g.agree, g.problem]);
    const hold = p.getByRole('button', {name: 'Hold it'});
    if (await hold.isVisible()) { await hold.click(); await state('running'); await state('done'); const h = await p.evaluate(() => [TeXCastStress.held.parts.length, document.querySelector('#held').textContent]); say(`${n}: the long run tells how it went`, h[0] === 12 && /^Held at /.test(h[1]), h); console.log('     ' + h[1]); }
    await p.getByRole('button', {name: 'Test again'}).click(); await p.getByRole('button', {name: 'Stop'}).click(); await state('done'); say(`${n}: it can be stopped`, /You stopped/.test(await p.locator('h1').textContent()));
    await p.goto(URL0 + `deck.html?motion=off#graphics.1`); await p.waitForTimeout(3000); await p.screenshot({path: path.join(SHOTS, `${n}-merger.png`)});
    say(`${n}: nothing else went wrong`, !wrong.length, wrong);
  } catch (e) { say(`${n} ran the page`, false, String(e).slice(0, 400)); }
  finally { await b.close(); }
}
server.close(); console.log(bad ? `\n${bad} check(s) failed` : '\nThe stress test runs.'); process.exit(bad ? 1 : 0);
