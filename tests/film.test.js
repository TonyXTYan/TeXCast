/* Tests of tools/html/film.js without a browser: its settings, what it films, and the clock it puts in the page.
     node tests/film.test.js
   tests/film.sh films real decks in Chrome. Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert'), vm = require('vm');
const {settings, plan, clock} = require('../tools/html/film.js');
let n = 0; const test = (name, f) => { try { f(); console.log('ok    ' + name); } catch (e) { n++; console.log('FAIL  ' + name + '\n' + e.stack); } };

test('settings: the defaults, the values, and what is wrong is said', () => {
  assert.deepStrictEqual(settings([]), {steps: null, hold: 1.5, width: null, fps: 25, dark: false, each: false, prores: false});
  assert.deepStrictEqual(settings(['steps=a+b.2', 'hold=0', 'width=640', 'fps=12.5', 'dark=on', 'each', 'prores']), {steps: 'a+b.2', hold: 0, width: 640, fps: 12.5, dark: true, each: true, prores: true});
  assert.strictEqual(settings(['width=500']).width, 512);   // 9/16 of it is a whole, even number
  for (const bad of ['zoom=2', 'fps=0', 'fps=', 'hold=x', 'width=9']) assert.throws(() => settings([bad]), /setting|is a number/);
});
test('what to film: all but the backups, slides, steps, by name or number', () => {
  const deck = [{id: 'light', number: '1', steps: 3}, {id: 'v1.2', number: '2', steps: 2}, {id: 'extra', number: 'B1', steps: 1}];
  assert.deepStrictEqual(plan(null, deck), [[0, 1], [0, 2], [0, 3], [1, 1], [1, 2]]);
  assert.deepStrictEqual(plan('light.2-3+v1.2+extra', deck), [[0, 2], [0, 3], [1, 1], [1, 2], [2, 1]]);
  assert.deepStrictEqual(plan('2.2+1.1', deck), [[1, 2], [0, 1]]);
  assert.throws(() => plan('dark', deck), /no slide "dark".*light, v1\.2, extra/);
  assert.throws(() => plan('light.4', deck), /3 steps/); assert.throws(() => plan('light.3-2', deck), /3 steps/);
});

// a window with the few things the clock takes over
function page() {
  const anims = [], w = {setTimeout: f => { f(); return 1; }, clearTimeout() {}, Date, Math: Object.create(Math), performance: {now: () => 12345}, console,
    document: {getAnimations: () => anims.filter(a => a.playState !== 'gone'), querySelector: () => null}};
  w.window = w.top = w; vm.createContext(w); vm.runInContext(`(${clock})()`, w);
  const anim = end => { const a = {playState: 'running', currentTime: 7, playbackRate: 1, effect: {getComputedTiming: () => ({endTime: end})},
    pause() { this.playState = 'paused'; }, finish() { this.playState = 'finished'; this.currentTime = end; }}; anims.push(a); return a; };
  return {w, F: w.__film, anim};
}
test('time stands still between frames, and every clock agrees', () => {
  const {w, F} = page(), d0 = w.Date.now(); assert.strictEqual(w.performance.now(), 0);
  F.tick(40); assert.strictEqual(w.performance.now(), 40); assert.strictEqual(w.Date.now(), d0 + 40); assert.strictEqual(+new w.Date(), d0 + 40);
  assert.strictEqual(new w.Date(2020, 0, 2).getDate(), 2); assert(new w.Date() instanceof w.Date);
});
test('a frame is asked for once, called once, and can be called off', () => {
  const {w, F} = page(), got = [], f = t => { got.push(t); if (got.length < 3) w.requestAnimationFrame(f); };
  w.requestAnimationFrame(f); w.cancelAnimationFrame(w.requestAnimationFrame(() => got.push('no')));
  assert.strictEqual(F.tick(0), 1); F.tick(40); F.tick(40); assert.strictEqual(F.tick(40), 0); assert.deepStrictEqual(got, [0, 40, 80]);
});
test('timers run in order at their own times, and intervals go on', () => {
  const {w, F} = page(), got = [], at = s => () => got.push(s + w.performance.now());
  w.setTimeout(at('b'), 30); w.setTimeout(at('a'), 10); const i = w.setInterval(at('i'), 15); w.clearTimeout(w.setTimeout(at('no'), 5));
  F.tick(40); assert.deepStrictEqual(got, ['a10', 'i15', 'b30', 'i30']); w.clearInterval(i); F.tick(40); assert.strictEqual(got.length, 4);
});
test("the browser's animations move with the frames and end on time", () => {
  const {F, anim} = page(), a = anim(100), forever = anim(Infinity); F.tick(0); assert.strictEqual(a.currentTime, 0); assert.strictEqual(a.playState, 'paused');
  F.tick(40); assert.strictEqual(a.currentTime, 40); F.tick(40); F.tick(40); assert.strictEqual(a.playState, 'finished'); assert.strictEqual(forever.currentTime, 120); assert(F.tick(40) > 0);
});
test('a film starts with the first step there: its fade is over, its other animations are at their start', () => {
  const {F, anim} = page(), fade = Object.assign(anim(450), {transitionProperty: 'opacity'}), a = anim(100); F.begin(); F.tick(0);
  assert.strictEqual(fade.playState, 'finished'); assert.strictEqual(a.currentTime, 0); assert.strictEqual(F.busy(), false);
});
test('chance is the same every time', () => {
  const a = page().w, b = page().w, x = [a.Math.random(), a.Math.random()]; assert.deepStrictEqual(x, [b.Math.random(), b.Math.random()]); assert(x[0] !== x[1] && x.every(v => v >= 0 && v < 1));
});
process.exit(n ? 1 : 0);
