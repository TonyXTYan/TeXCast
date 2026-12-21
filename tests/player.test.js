/* Unit tests for tools/html/theme.js (dark mode) and tools/html/guide.js (guided mode). Run from
   the repository root: node tests/player.test.js. The browser is stood in for by small fakes.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'tools', 'html', f), 'utf8');
const THEME = read('theme.js'), GUIDE = read('guide.js');
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { e.message = `${name}: ${e.message}`; throw e; } };

function events() {
  const L = {};
  return {L, on: (e, f) => { (L[e] = L[e] || []).push(f); }, fire: (e, ev) => (L[e] || []).forEach(f => f(ev || {}))};
}
class CustomEvent { constructor(type, o) { this.type = type; this.detail = o && o.detail; } }

// ---------------------------------------------------------------- dark mode
function themePage({dark = false, stored = null, href = 'https://example.org/deck.html#2.1', meta = null} = {}) {
  const store = new Map(stored ? [['texcast:dark', stored]] : []);
  const loc = new URL(href), classes = new Set(), win = events(), mqL = [], fired = [];
  const mq = {get matches() { return dark; }, addEventListener: (e, f) => mqL.push(f)};
  const w = {
    location: {get href() { return loc.href; }},
    history: {state: null, replaceState(s, t, u) { loc.href = new URL(u, loc.href).href; }},
    localStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    matchMedia: q => { assert.strictEqual(q, '(prefers-color-scheme: dark)'); return mq; },
    document: {documentElement: {classList: {toggle: (c, on) => on ? classes.add(c) : classes.delete(c)}},
      querySelector: s => s === 'meta[name="texcast-dark"]' && meta ? {content: meta} : null},
    addEventListener: win.on, dispatchEvent: e => { fired.push(e.detail); win.fire(e.type, e); },
    URL, CustomEvent,
  };
  w.window = w;
  vm.runInNewContext(THEME, w);
  return {w, store, loc, classes, fired, D: w.TeXCast.dark,
    system(v) { dark = v; mqL.forEach(f => f()); }, storage(v) { if (v == null) store.delete('texcast:dark'); else store.set('texcast:dark', v); win.fire('storage', {key: 'texcast:dark'}); }};
}
test('by default dark mode follows the device', () => {
  for (const dark of [false, true]) {
    const p = themePage({dark});
    assert.strictEqual(p.D.choice, 'auto'); assert.strictEqual(p.D.on, dark); assert.strictEqual(p.classes.has('tc-dark'), dark);
  }
  const p = themePage();
  p.system(true); assert.ok(p.D.on && p.classes.has('tc-dark'), 'the device turns dark: so do the slides');
  p.system(false); assert.ok(!p.D.on && !p.classes.has('tc-dark'), 'and back');
  assert.deepStrictEqual(p.fired.map(f => f.on), [false, true, false], 'an event for the first state and each change');
});
test('?dark=on overrides the device, is kept, and leaves the address', () => {
  const p = themePage({href: 'https://example.org/deck.html?dark=on&static#2.1'});
  assert.ok(p.D.on); assert.strictEqual(p.store.get('texcast:dark'), 'on');
  assert.strictEqual(p.loc.href, 'https://example.org/deck.html?static#2.1');
  p.system(true); p.system(false); assert.ok(p.D.on, 'the device no longer decides');
  const q = themePage({dark: true, href: 'https://example.org/deck.html?dark=off'});
  assert.ok(!q.D.on); assert.strictEqual(q.store.get('texcast:dark'), 'off');
  const r = themePage({dark: true, stored: 'off', href: 'https://example.org/deck.html?dark=auto'});
  assert.ok(r.D.on && !r.store.has('texcast:dark'), 'auto forgets the choice');
});
test('the toggle overrides the device, and toggling back follows it again', () => {
  const p = themePage({dark: false});
  p.D.toggle(); assert.ok(p.D.on); assert.strictEqual(p.D.choice, 'on'); assert.strictEqual(p.store.get('texcast:dark'), 'on');
  p.D.toggle(); assert.ok(!p.D.on); assert.strictEqual(p.D.choice, 'auto'); assert.ok(!p.store.has('texcast:dark'));
  const q = themePage({dark: true});
  q.D.toggle(); assert.ok(!q.D.on); assert.strictEqual(q.D.choice, 'off');
  q.D.toggle(); assert.ok(q.D.on); assert.strictEqual(q.D.choice, 'auto');
});
test('another window changes the choice: this one follows', () => {
  const p = themePage();
  p.storage('on'); assert.ok(p.D.on && p.classes.has('tc-dark'));
  p.storage(null); assert.ok(!p.D.on);
});
test('the older ?invert= still works, for this visit only', () => {
  const p = themePage({href: 'https://example.org/deck.html?invert=on'});
  assert.ok(p.D.on); assert.ok(!p.store.has('texcast:dark'));
  assert.ok(!themePage({href: 'https://example.org/deck.html?invert=dark'}).D.on);
  assert.ok(themePage({dark: true, stored: 'off', href: 'https://example.org/deck.html?invert=dark'}).D.on);
});
test('a page marked texcast-dark off (a figure in a web edition) is never dark', () => {
  const p = themePage({dark: true, stored: 'on', meta: 'off', href: 'https://example.org/f.html?dark=on'});
  assert.ok(!p.D.on && p.D.fixed); p.D.toggle(); assert.ok(!p.D.on);
  assert.strictEqual(p.store.get('texcast:dark'), 'on', 'the stored choice is left as it was');
});

// ---------------------------------------------------------------- guided mode
function guidePage({caps, steps, speech = true}) {
  const win = events(), doc = events(), timers = [], spoken = [], played = [];
  let now = 0, pos = {slide: 0, step: 1};
  const slides = steps.map((n, i) => ({dataset: {captions: JSON.stringify(caps[i] || [])}}));
  const buttons = [];
  const mk = () => { const b = {className: '', attrs: {}, classList: {toggle(c, on) { const s = new Set(b.className.split(' ')); on ? s.add(c) : s.delete(c); b.className = [...s].join(' '); }},
    setAttribute(k, v) { b.attrs[k] = String(v); }, addEventListener: (e, f) => { b['on' + e] = f; }}; buttons.push(b); return b; };
  const deck = {slides, get pos() { return {...pos}; }, steps: i => steps[i],
    show(i, k) { pos = {slide: i, step: k}; w.dispatchEvent(new CustomEvent('texcast:show', {detail: {}})); },
    next() { if (pos.step < steps[pos.slide]) deck.show(pos.slide, pos.step + 1); else if (pos.slide + 1 < steps.length) deck.show(pos.slide + 1, 1); }};
  class Utter { constructor(t) { this.text = t; } }
  const synth = {speaking: false, pending: false, cancel() { synth.cur = null; synth.speaking = false; },
    speak(u) { spoken.push(u.text); synth.cur = u; synth.speaking = true; }, end() { const u = synth.cur; synth.speaking = false; synth.cur = null; u.onend(); }};
  const w = {
    TeXCast: {deck}, setTimeout: (f, ms) => { timers.push({at: now + ms, f}); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].f = null; },
    document: {documentElement: {lang: 'en'}, visibilityState: 'visible', querySelector: () => ({appendChild() {}}), body: {appendChild() {}},
      createElement: mk, addEventListener: doc.on},
    addEventListener: win.on, dispatchEvent: e => win.fire(e.type, e), CustomEvent,
    Audio: class { constructor(src) { this.src = src; this.L = {}; played.push(this); } addEventListener(e, f) { this.L[e] = f; } play() { return Promise.resolve(); } pause() { this.paused = true; } },
  };
  if (speech) Object.assign(w, {speechSynthesis: synth, SpeechSynthesisUtterance: Utter});
  w.window = w;
  vm.runInNewContext(GUIDE, w);
  const run = ms => { const end = now + ms; for (;;) { const t = timers.filter(x => x.f && x.at <= end).sort((a, b) => a.at - b.at)[0];
    if (!t) break; now = t.at; const f = t.f; t.f = null; f(); } now = end; };
  return {w, G: w.TeXCast.guide, run, spoken, played, synth, buttons, get pos() { return pos; },
    key: k => doc.fire('keydown', {key: k, target: {tagName: 'BODY'}, preventDefault() {}})};
}
const CAPS = [[{from: 1, until: 1, say: 'one two three'}, {from: 2, until: null, say: 'a longer caption with quite a few more words in it, to read'}],
  [], [{from: 1, until: null, say: 'last', audio: 'data:audio/mpeg;base64,AAAA'}]];
test('Play moves on by itself, each step as long as its caption takes to read, and stops at the end', () => {
  const p = guidePage({caps: CAPS, steps: [3, 1, 1]});
  assert.ok(!p.G.playing && !p.G.voiceOn, 'paused, voiceover off, until asked');
  p.G.play(); assert.ok(p.G.playing);
  p.run(2400); assert.deepStrictEqual(p.pos, {slide: 0, step: 1}, 'a short caption still stays 2.5 s');
  p.run(200); assert.deepStrictEqual(p.pos, {slide: 0, step: 2});
  p.run(4000); assert.deepStrictEqual(p.pos, {slide: 0, step: 2}, 'a longer one stays longer');
  p.run(1500); assert.deepStrictEqual(p.pos, {slide: 0, step: 3});
  p.run(2600); assert.deepStrictEqual(p.pos, {slide: 1, step: 1}, 'a step that goes on with the same caption stays 2.5 s');
  p.run(4100); assert.deepStrictEqual(p.pos, {slide: 2, step: 1}, 'a step with no caption stays 4 s');
  p.run(10000); assert.ok(!p.G.playing, 'at the end it stops'); assert.strictEqual(p.spoken.length + p.played.length, 0, 'and was silent');
});
test('with the voice on, each caption is spoken (or played) once, and the deck waits for it', () => {
  const p = guidePage({caps: CAPS, steps: [3, 1, 1]});
  p.key('v'); assert.ok(p.G.voiceOn); p.key('k'); assert.ok(p.G.playing);
  assert.deepStrictEqual(p.spoken, ['one two three']);
  p.run(30000); assert.deepStrictEqual(p.pos, {slide: 0, step: 1}, 'waits until the voice ends');
  p.synth.end(); p.run(700); assert.deepStrictEqual(p.pos, {slide: 0, step: 2});
  assert.strictEqual(p.spoken.length, 2); p.synth.end(); p.run(700);
  assert.deepStrictEqual(p.pos, {slide: 0, step: 3}); assert.strictEqual(p.spoken.length, 2, 'a caption that goes on is not said again');
  p.run(2600); p.run(4100); assert.deepStrictEqual(p.pos, {slide: 2, step: 1});
  assert.strictEqual(p.played.length, 1, 'a recording plays instead of the browser voice'); assert.strictEqual(p.spoken.length, 2);
  p.played[0].L.ended(); p.run(700); assert.ok(!p.G.playing);
});
test('pause stops the voice; stepping by hand plays on from there', () => {
  const p = guidePage({caps: CAPS, steps: [3, 1, 1]});
  p.G.voice(true); p.G.play(); assert.ok(p.synth.cur);
  p.G.pause(); assert.ok(!p.synth.cur, 'the voice stops'); p.run(60000); assert.deepStrictEqual(p.pos, {slide: 0, step: 1});
  p.G.voice(false); p.G.play(); p.w.TeXCast.deck.show(1, 1); assert.ok(p.G.playing);
  p.run(4100); assert.deepStrictEqual(p.pos, {slide: 2, step: 1}, 'plays on from the slide chosen');
});
test('without the browser voice, captions are read for their time', () => {
  const p = guidePage({caps: [[{from: 1, until: null, say: 'one two three'}], []], steps: [1, 1], speech: false});
  p.G.voice(true); p.G.play(); p.run(2600); assert.deepStrictEqual(p.pos, {slide: 1, step: 1});
});
console.log(`${n} player tests passed.`);
