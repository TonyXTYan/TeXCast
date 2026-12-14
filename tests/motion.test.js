/* Unit tests for tools/html/motion.js, the motion setting. Run from the repository root:
   node tests/motion.test.js. The browser is stood in for by small fakes.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'tools', 'html', 'motion.js'), 'utf8');
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { e.message = `${name}: ${e.message}`; throw e; } };

// a fake page: the system's setting, a stored choice, an address, and one style sheet
function page({system = false, stored = null, href = 'https://example.org/deck.html#3.2'} = {}) {
  const store = new Map(stored ? [['texcast:motion', stored]] : []);
  const loc = new URL(href);
  const asked = [];
  // native matchMedia: answers the reduced-motion feature from `system`, min-width 0 true, negative max-width false
  const native = q => {
    asked.push(q);
    let m = q.replace(/\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g, String(system))
      .replace(/\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/g, String(!system))
      .replace(/\(\s*prefers-reduced-motion\s*\)/g, String(system))
      .replace(/\(min-width: 0px\)/g, 'true').replace(/\(max-width: -1px\)/g, 'false');
    return {media: q, matches: /^(true|false)$/.test(m) ? m === 'true' : !/false/.test(m)};
  };
  const media = {mediaText: '(prefers-reduced-motion:reduce)'};
  const inner = {selectorText: '.step', cssRules: undefined};
  const rule = {media, cssRules: [inner]};
  const plain = {selectorText: 'body'};
  const classes = new Set();
  const listeners = {};
  const w = {
    location: {get href() { return loc.href; }, get search() { return loc.search; }, reload() { w.reloaded = true; }},
    history: {state: null, replaceState(s, t, u) { loc.href = new URL(u, loc.href).href; }},
    localStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    matchMedia: native,
    document: {styleSheets: [{cssRules: [plain, rule]}], documentElement: {classList: {toggle: (c, on) => on ? classes.add(c) : classes.delete(c)}},
      addEventListener: (e, f) => { (listeners[e] = listeners[e] || []).push(f); }},
    addEventListener: (e, f) => { (listeners[e] = listeners[e] || []).push(f); },
    URL, URLSearchParams,
  };
  w.window = w;
  vm.runInNewContext(SRC, w);
  return {w, store, loc, media, classes, asked, M: w.TeXCast.motion};
}

test('nothing set: the system decides and nothing is touched', () => {
  for (const system of [false, true]) {
    const p = page({system});
    assert.strictEqual(p.M.choice, 'auto'); assert.strictEqual(p.M.system, system); assert.strictEqual(p.M.reduced, system);
    assert.strictEqual(p.w.matchMedia('(prefers-reduced-motion: reduce)').matches, system);
    assert.strictEqual(p.media.mediaText, '(prefers-reduced-motion:reduce)', 'CSS left alone');
    assert.strictEqual(p.classes.has('tc-reduced'), system);
  }
});
test('?motion=on under reduced motion: animations on, saved, parameter taken out of the address', () => {
  const p = page({system: true, href: 'https://example.org/deck.html?motion=on&static#3.2'});
  assert.strictEqual(p.M.choice, 'on'); assert.strictEqual(p.M.system, true); assert.strictEqual(p.M.reduced, false);
  assert.strictEqual(p.store.get('texcast:motion'), 'on');
  assert.strictEqual(p.loc.href, 'https://example.org/deck.html?static#3.2', 'other parameters and the step stay');
  assert.strictEqual(p.w.matchMedia('(prefers-reduced-motion: reduce)').matches, false);
  assert.strictEqual(p.w.matchMedia('(prefers-reduced-motion: no-preference)').matches, true);
  assert.strictEqual(p.w.matchMedia('(prefers-color-scheme: dark)').media, '(prefers-color-scheme: dark)', 'other queries pass through');
  assert.strictEqual(p.media.mediaText, '(max-width: -1px)', 'the CSS rule no longer applies');
  assert.ok(!p.classes.has('tc-reduced'));
});
test('a stored "off" holds on a later visit, with the system not asking', () => {
  const p = page({system: false, stored: 'off'});
  assert.strictEqual(p.M.reduced, true);
  assert.strictEqual(p.w.matchMedia('(prefers-reduced-motion: reduce)').matches, true);
  assert.strictEqual(p.w.matchMedia('(prefers-reduced-motion)').matches, true);
  assert.strictEqual(p.media.mediaText, '(min-width: 0px)', 'the CSS rule applies');
});
test('?motion=auto forgets the choice', () => {
  const p = page({system: true, stored: 'on', href: 'https://example.org/d.html?motion=auto'});
  assert.strictEqual(p.M.choice, 'auto'); assert.strictEqual(p.M.reduced, true);
  assert.ok(!p.store.has('texcast:motion'));
});
test('a bad value or stored junk is ignored', () => {
  const p = page({system: true, stored: 'sideways', href: 'https://example.org/d.html?motion=maybe'});
  assert.strictEqual(p.M.choice, 'auto'); assert.strictEqual(p.M.reduced, true);
  assert.strictEqual(p.store.get('texcast:motion'), 'sideways', 'nothing written');
});
test('set() saves the choice and reloads (the hash keeps the step)', () => {
  const p = page({system: true});
  p.M.set('on');
  assert.strictEqual(p.store.get('texcast:motion'), 'on'); assert.ok(p.w.reloaded);
  assert.strictEqual(p.loc.hash, '#3.2');
  const q = page({system: true}); q.M.set('sideways'); assert.ok(!q.w.reloaded, 'bad value: nothing');
});
test('the key is TeXCast\'s own', () => {
  assert.ok(/'texcast:motion'/.test(SRC)); assert.ok(!/aip/i.test(SRC));
});
console.log(`motion.js: ${n} tests passed`);
