/* Tests of how tools/html/stills.js runs Chrome, with a stand-in for it: a picture that never ends is drawn once more on the real
   clock, and a Chrome that always hangs stops the build instead of holding it. The component's script fails outside a browser.
     node tests/stills.test.js      (needs rsvg-convert)
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let n = 0; const test = (name, f) => { try { f(); console.log('ok    ' + name); } catch (e) { n++; console.log('FAIL  ' + name + '\n' + e.stack); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-stills-test-'));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
fs.writeFileSync(path.join(tmp, 'dot.js'), "document;TeXCast.component('dot',{mount(){return {update(){},destroy(){}};}});");
const rec = {tween: 'dot-1', slide: 's', kind: 'component', component: 'dot', script: 'dot.js', steps: 2, samples: 0, w: 20, h: 10, tracks: {}};
fs.writeFileSync(path.join(tmp, 'deck.jsonl'), JSON.stringify(rec) + '\n');
// the stand-in notes its options, hangs when its clock is one of `hangs`, and otherwise saves a picture
function stills(name, hangs) {
  const out = path.join(tmp, name), log = path.join(tmp, name + '.log'), chrome = path.join(tmp, name + '.sh');
  fs.writeFileSync(chrome, `#!/bin/sh
echo "$*" >>'${log}'
for a; do case $a in ${hangs.map(h => `--${h}=*) exec sleep 60 ;; `).join('')}--screenshot=*) f=\${a#--screenshot=} ;; esac; done
echo ${PNG} | base64 -d >"$f"
`, {mode: 0o755});
  const t0 = Date.now(), r = cp.spawnSync('node', [path.join(__dirname, '../tools/html/stills.js'), path.join(tmp, 'deck.jsonl'), tmp, out],
    {env: {...process.env, CHROME: chrome, TEXCAST_CHROME_TIMEOUT: '1'}, encoding: 'utf8', timeout: 40000});
  if (!fs.existsSync(log)) throw new Error("Chrome was never started: " + r.stdout + r.stderr);
  return {...r, seconds: (Date.now() - t0) / 1000, runs: fs.readFileSync(log, 'utf8').trim().split('\n'), pdfs: fs.readdirSync(out).filter(f => f.endsWith('.pdf')).length};
}
test('a still is drawn once, with reduced motion', () => {
  const r = stills('fine', []);
  assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /2 made/); assert.strictEqual(r.pdfs, 2); assert.strictEqual(r.runs.length, 2);
  for (const l of r.runs) { assert.match(l, /--virtual-time-budget/); assert.match(l, /--force-prefers-reduced-motion/); }
});
test('one that never ends is drawn again on the real clock', () => {
  const r = stills('slow', ['virtual-time-budget']);
  assert.strictEqual(r.status, 0, r.stderr); assert.strictEqual(r.pdfs, 2); assert.strictEqual(r.runs.length, 4);
  assert.match(r.runs[1], /--timeout=/); assert.doesNotMatch(r.runs[1], /--virtual-time-budget/); assert.match(r.stderr, /trying once more/);
});
test('a Chrome that always hangs fails the build, after one still', () => {
  const r = stills('stuck', ['virtual-time-budget', 'timeout']);
  assert.strictEqual(r.status, 1); assert.strictEqual(r.runs.length, 2); assert.match(r.stderr, /did not finish in 1 s, twice/); assert.ok(r.seconds < 15, `${r.seconds} s`);
});
fs.rmSync(tmp, {recursive: true, force: true});
process.exit(n ? 1 : 0);
