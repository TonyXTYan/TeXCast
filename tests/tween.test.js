/* Unit tests for tools/html/tween.js. Run from the repository root: node tests/tween.test.js
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert');
const T = require('../tools/html/tween.js');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);
let n = 0; const test = (name, f) => { f(); n++; };

test('easings run 0 to 1', () => {
  for (const e of Object.keys(T.EASES)) { near(T.ease(e, 0), 0, e); near(T.ease(e, 1), 1, e); }
  near(T.ease('ease-in-out', 0.5), 0.5, 'middle');
  assert.throws(() => T.ease('bounce', 0.5));
});
test('number holds, then moves on its key step', () => {
  const t = {type: 'number', initial: 0, keys: [{step: 2, value: 10, ease: 'linear', duration: 1}]};
  near(T.at(t, 1, {}), 0, 'step 1'); near(T.at(t, 1.5, {}), 5, 'halfway'); near(T.at(t, 2, {}), 10, 'step 2');
  near(T.at(t, 3, {}), 10, 'holds after');
});
test('no initial value: the first key', () => {
  near(T.at({keys: [{step: 3, value: 7}]}, 1, {}), 7, 'first key');
});
test('a shorter key finishes early', () => {
  const a = {initial: 0, keys: [{step: 2, value: 1, ease: 'linear', duration: 1}]};
  const b = {initial: 0, keys: [{step: 2, value: 1, ease: 'linear', duration: 2}]};
  const D = T.durations([a, b]); near(D[2], 2, 'longest');
  near(T.at(a, 1.5, D), 1, 'short key done'); near(T.at(b, 1.5, D), 0.5, 'long key halfway');
});
test('speed moves evenly in rapidity', () => {
  const t = {type: 'speed', initial: 0, keys: [{step: 2, value: 0.8, ease: 'linear'}]};
  near(T.at(t, 1.5, {}), Math.tanh(Math.atanh(0.8) / 2), 'half rapidity');
});
test('log moves evenly in the logarithm', () => {
  near(T.interp('log', 1, 100, 0.5), 10, 'geometric middle');
  assert.throws(() => T.interp('log', 0, 1, 0.5));
});
test('colours: ends exact, middle in OKLab', () => {
  assert.strictEqual(T.interp('color', 'FF0000', '0000FF', 0), '#FF0000');
  assert.strictEqual(T.interp('color', 'FF0000', '0000FF', 1), '#0000FF');
  assert.match(T.interp('color', 'FF0000', '0000FF', 0.5), /^#[0-9A-F]{6}$/);
  assert.throws(() => T.interp('color', 'red', '0000FF', 0.5));
});
test('discrete switches when the change finishes', () => {
  const t = {type: 'discrete', initial: 'a', keys: [{step: 2, value: 'b'}]};
  assert.strictEqual(T.at(t, 1.99, {}), 'a'); assert.strictEqual(T.at(t, 2, {}), 'b');
});
test('switch switches as soon as the change starts, eased or not', () => {
  const t = {type: 'switch', initial: 'gal', keys: [{step: 2, value: 'radar', duration: 4, ease: 'ease-in'}]};
  assert.strictEqual(T.at(t, 1, {}), 'gal'); assert.strictEqual(T.at(t, 1.01, {}), 'radar'); assert.strictEqual(T.at(t, 2, {}), 'radar');
  assert.strictEqual(T.interp('switch', 'a', 'b', 0), 'a');
});
console.log(`tween.js: ${n} tests passed`);
