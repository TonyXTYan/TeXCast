/* Tests of how tools/html/stills.js runs Chrome. With a stand-in for it: a picture that never ends is drawn once more on the real
   clock, a Chrome that always hangs stops the build instead of holding it, and what goes wrong is said. With a real Chrome, when there is one:
   a component is drawn, and an error while drawing it is found. The components' script fails outside a browser.
     node tests/stills.test.js      (needs rsvg-convert)
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let n = 0; const test = (name, f) => { try { f(); console.log('ok    ' + name); } catch (e) { n++; console.log('FAIL  ' + name + '\n' + e.stack); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-stills-test-'));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
fs.writeFileSync(path.join(tmp, 'dot.js'), `document;TeXCast.component('dot',{mount(el){el.style.background='#08f';return {anchors(){return {mid:[10,5]};},update(){},destroy(){}};}});
TeXCast.component('broken',{mount(){throw new Error('no such planet');}});`);
const dot = {tween: 'dot-1', slide: 's', kind: 'component', component: 'dot', script: 'dot.js', steps: 2, samples: 0, w: 20, h: 10, tracks: {}};
const label = {tween: 'label-1', slide: 's', kind: 'label', component: 'dot-1', tracks: {}};
function stills(name, chrome, recs, env) {
  const dir = path.join(tmp, name), out = path.join(dir, 'out'), t0 = Date.now();
  fs.mkdirSync(dir, {recursive: true}); fs.writeFileSync(path.join(dir, 'deck.jsonl'), recs.map(r => JSON.stringify(r) + '\n').join(''));
  const r = cp.spawnSync('node', [path.join(__dirname, '../tools/html/stills.js'), path.join(dir, 'deck.jsonl'), tmp, out],
    {env: {...process.env, CHROME: chrome, ...env}, encoding: 'utf8', timeout: 300000});
  const files = fs.existsSync(out) ? fs.readdirSync(out) : [], log = path.join(dir, 'log');
  return {...r, out, seconds: (Date.now() - t0) / 1000, runs: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [], of: end => files.filter(f => f.endsWith(end)).length};
}
// the stand-in notes its options, hangs when its clock is one of `hangs`, says and returns what it is told to, and saves a picture
function fake(name, {hangs = [], says = '', status = 0, recs = [dot], limit = '1'} = {}) {
  const chrome = path.join(tmp, name + '.sh');
  fs.writeFileSync(chrome, `#!/bin/sh
echo "$*" >>"$FAKE_LOG"
for a; do case $a in --screenshot=*) echo ${PNG} | base64 -d >"\${a#--screenshot=}" ;; --dump-dom) echo '<pre id="tc-points">{"mid":[10,5]}</pre>' ;; esac; done
for a; do case $a in ${hangs.map(h => `--${h}=*) exec sleep 60 ;; `).join('')}--none) ;; esac; done
[ -z "$FAKE_SAYS" ] || echo "$FAKE_SAYS" >&2
exit ${status}
`, {mode: 0o755});
  return stills(name, chrome, recs, {TEXCAST_CHROME_TIMEOUT: limit, FAKE_LOG: path.join(tmp, name, 'log'), FAKE_SAYS: says});
}
test('a still is drawn once, with reduced motion', () => {
  const r = fake('fine');
  assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /2 made/); assert.strictEqual(r.of('.pdf'), 2); assert.strictEqual(r.runs.length, 2);
  for (const l of r.runs) { assert.match(l, /--virtual-time-budget/); assert.match(l, /--force-prefers-reduced-motion/); }
});
test('one that never ends is drawn again on the real clock', () => {
  const r = fake('slow', {hangs: ['virtual-time-budget']});
  assert.strictEqual(r.status, 0, r.stderr); assert.strictEqual(r.of('.pdf'), 2); assert.strictEqual(r.runs.length, 4);
  assert.match(r.runs[1], /--timeout=/); assert.doesNotMatch(r.runs[1], /--virtual-time-budget/); assert.match(r.stderr, /trying once more/);
});
test('and so are the points of a component with labels', () => {
  const r = fake('points', {hangs: ['virtual-time-budget'], recs: [{...dot, steps: 1}, label]});
  assert.strictEqual(r.status, 0, r.stderr); assert.strictEqual(r.runs.length, 4); assert.match(r.runs[1], /--timeout=.*--dump-dom/);
  assert.match(fs.readFileSync(path.join(r.out, 'dot-1-1.points.tex'), 'utf8'), /\{mid\}\{10\}\{5\}/);
});
test('a Chrome that always hangs fails the build, after one still, and leaves no half-made picture', () => {
  const r = fake('stuck', {hangs: ['virtual-time-budget', 'timeout']});
  assert.strictEqual(r.status, 1); assert.strictEqual(r.runs.length, 2); assert.strictEqual(r.stderr.match(/twice/g).length, 1); assert.ok(r.seconds < 15, `${r.seconds} s`);
  assert.strictEqual(r.of('.png'), 0);
});
test('another failure is said and not tried again', () => {
  const r = fake('crash', {status: 3, says: 'no display'});
  assert.strictEqual(r.status, 1); assert.strictEqual(r.runs.length, 2); assert.match(r.stderr, /Chrome stopped \(3\) no display/); assert.doesNotMatch(r.stderr, /once more/);
});
test('the time limit has to be a number of seconds', () => {
  for (const limit of ['soon', '-5', '0', 'Infinity']) { const r = fake('limit' + limit, {limit}); assert.strictEqual(r.status, 2, limit); assert.match(r.stderr, /number of seconds/); assert.strictEqual(r.runs.length, 0); }
  assert.strictEqual(fake('unset', {limit: ''}).status, 0);
});
const real = [process.env.CHROME, 'google-chrome', 'chromium'].filter(Boolean).find(c => cp.spawnSync(c, ['--version']).status === 0);
if (!real) console.log('skip  no Chrome here (set CHROME): drawing in a real one');
else {
  test('Chrome draws a component and reports its points', () => {
    const r = stills('real', real, [dot, label], {});
    assert.strictEqual(r.status, 0, r.stderr); assert.strictEqual(r.of('.pdf'), 2);
    assert.match(fs.readFileSync(path.join(r.out, 'dot-1-1.points.tex'), 'utf8'), /\{mid\}\{10\}\{5\}/);
  });
  test('an error while Chrome draws, and a name that no script has, fail the build and are said', () => {
    const r = stills('wrong', real, [{...dot, component: 'broken', steps: 1}, {...dot, tween: 'dot-2', component: 'dott', steps: 1}], {});
    assert.strictEqual(r.status, 1); assert.match(r.stderr, /dot-1-1: no such planet/); assert.match(r.stderr, /dot-2-1: no component called "dott"/); assert.strictEqual(r.of('.png'), 0);
  });
}
fs.rmSync(tmp, {recursive: true, force: true});
process.exit(n ? 1 : 0);
