// Tests of the played animations (tools/html/play.js), without a browser or LaTeX:  node tests/play.test.js
// Part of TeXCast. LPPL 1.3c or later (see LICENSE).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const P = require('../tools/html/play.js'), root = path.join(__dirname, '..');
let n = 0; const test = (name, f) => { f(); n++; console.log('ok    ' + name); };

// a page of 160 x 90 mm at 2 points a mm; glyphs: a square, a triangle, a tall box
const glyphs = ['M0 0L4 0L4 -4L0 -4Z', 'M0 0L4 0L2 -4Z', 'M0 0L2 0L2 -6L0 -6Z'], S = 2, H = 180;
const glyph = (g, x, y, names, f) => Object.assign({g, x, y, f: f || '112233'}, names ? {n: names} : {});
const text = (word, x, y, names) => [...word].map((c, i) => glyph('abc'.indexOf(c), x + 6 * i, y, names && names[i]));
const obj = (id, parts, syms, more) => Object.assign({id, box: [10, 40, 30, 10], layer: {glyphs, parts, syms: syms || {}}}, more);
const line = (d, more) => Object.assign({d, s: 'AA0000', sw: 1}, more);
const digits = () => { const parts = [], syms = {'@num:1.50:2:0': [40, 60, 64, 60]}; [...'1.50'].forEach((c, i) => parts.push(glyph(2, 40 + 6 * i, 60, ['@num:1.50:2:0'])));
  [...'0123456789.-+'].forEach((c, i) => { parts.push(glyph(c.charCodeAt(0) % 3, 70 + 6 * i, 60, ['@' + c])); syms['@' + c] = [70 + 6 * i, 60, 76 + 6 * i, 60]; }); return obj('num', parts, syms); };
const scene = (plays, steps, objects) => P.scene({canvas: [160, 90], w: 160 * S, h: H, steps: steps || 6, plays: plays.map(p => Object.assign({when: 'at', targets: [], opts: {}}, p)),
  objects: objects || [obj('a', text('abcab', 20, 60, [['x'], ['x'], null, null, ['y']])), obj('b', text('bcaa', 120, 100, [['x'], null, null, ['y']])),
    obj('c', [line('M40 90L100 90'), line('M10 10L30 10L30 30Z', {f: '00AA00'})]), digits()]});
const finite = items => { for (const it of items) { const a = P.svg([it], 320, 180); assert(!/NaN|Infinity|undefined/.test(a), a.slice(0, 200)); } };
const need = {GrowFromPoint: {point: '10,10'}, Transform: {to: 'b'}, FadeToColor: {color: '00FF00'}, ApplyMatrix: {matrix: '0,-1,1,0'}, ApplyPointwiseFunction: {x: 'x+y', y: 'y'},
  ApplyPointwiseFunctionToCenter: {x: 'x+1', y: 'y'}, ApplyComplexFunction: {f: 'z^2'}, Homotopy: {x: 'x+t', y: 'y+sin(x)*t'}, ComplexHomotopy: {f: 'z*exp(i*t)'}, PhaseFlow: {dx: '-y', dy: 'x'},
  MoveAlongPath: {path: 'c'}, MaintainPositionRelativeTo: {to: 'b'}, UpdateFromAlphaFunc: {x: '10*t', rotate: '90*t'}, ChangeDecimalToValue: {value: '-20.25'}, ChangingDecimal: {f: '10*t'},
  ScaleInPlace: {scale_factor: '2'}, Animate: {shift: '10,5', scale: '2', color: '0000FF'}, UpdateFromFunc: {y: 'sin(t)'}, AlwaysShift: {direction: 'up', rate: '3'}};

test('every animation draws finite shapes at every moment, forward and at its end', () => {
  for (const name in P.EFFECTS) { const D = P.EFFECTS[name], base = Object.keys(P.EFFECTS).find(k => P.EFFECTS[k] === D), o = Object.assign({}, need[name] || need[base], D.kind === 'to' ? {to: 'b'} : {}), num = /Decimal/.test(name);
    const s = scene([{effect: name, step: 2, targets: D.kind === 'wait' ? [] : [num ? 'num' : 'a'], opts: o}, ...(D.kind === 'wait' ? [] : [{effect: name, step: 3, targets: [num ? 'num' : 'c'], opts: o}])], 4), T = s.duration(2);
    for (const u of [0, .1, .35, .5, .75, .95, 1]) { finite(s.frame(2, T * u, () => 1.3 * u)); finite(s.frame(3, s.duration(3) * u, () => 1.3 * u)); }
    finite(s.frame(4, Infinity)); } });

test('objects wait until they are brought in, and go when they are taken away', () => {
  const s = scene([{effect: 'Write', step: 2, targets: ['a']}, {effect: 'FadeOut', step: 3, targets: ['a']}, {effect: 'FadeIn', step: 4, targets: ['b.y']}]);
  const vis = k => { const q = s.state(k); return ['a', 'b', 'c'].map(i => q[i].vis ? q[i].items.length : 0).join(); };
  assert.equal(vis(1), '0,3,2'); assert.equal(vis(2), '5,3,2'); assert.equal(vis(3), '0,3,2'); assert.equal(vis(4), '0,4,2');
  assert.equal(s.state(2).a.items, s.base('a')); assert.equal(s.state(4).b.items, s.base('b')); });

test('Transform keeps the name, ReplacementTransform the target, TransformFromCopy both', () => {
  for (const [e, a, b] of [['Transform', 1, 0], ['ReplacementTransform', 0, 1], ['TransformFromCopy', 1, 1]]) { const q = scene([{effect: e, step: 2, targets: ['a'], opts: {to: 'b'}}]).state(2); assert.equal(+q.a.vis, a, e); assert.equal(+q.b.vis, b, e); }
  const s = scene([{effect: 'Transform', step: 2, targets: ['a'], opts: {to: 'b'}}]); assert.equal(s.state(2).a.items, s.base('b')); });

test('there-and-back animations leave the object as LaTeX set it', () => {
  for (const e of ['Indicate', 'Wiggle', 'ApplyWave', 'Blink', 'Circumscribe', 'Flash', 'FocusOn', 'ShowPassingFlash']) { const s = scene([{effect: e, step: 2, targets: ['a']}]); assert.equal(s.state(2).a.items, s.base('a'), e); }
  const s = scene([{effect: 'Animate', step: 2, targets: ['a'], opts: {shift: '10,0', rotate: '90'}}, {effect: 'Restore', step: 3, targets: ['a']}]); assert.notEqual(s.state(2).a.items, s.base('a')); assert.equal(s.state(3).a.items, s.base('a')); });

test('with, then, lag, delay and speed set the times', () => {
  const s = scene([{effect: 'FadeIn', step: 2, targets: ['a'], opts: {time: '2'}}, {effect: 'FadeIn', step: 2, when: 'with', targets: ['b'], opts: {delay: '0.5'}}, {effect: 'FadeOut', step: 2, when: 'then', targets: ['a', 'b', 'c'], opts: {lag: '0.5'}},
    {effect: 'Rotate', step: 3, targets: ['c'], opts: {speed: '0:1,1:3'}}, {effect: 'Create', step: 4, targets: ['num'], opts: {run_time: '3'}}]);
  assert.deepEqual(s.plays.map(p => p.start), [0, .5, 2, 0, 0]); assert.equal(s.duration(2), 4); assert(Math.abs(s.duration(3) - .5) < 1e-9); assert.equal(s.duration(4), 3); });

test('symbols go to the same symbols, in runs that keep their order', () => {
  const it = (w, x, y) => P.itemsOf({glyphs, parts: text(w, x, y)}, [0, 0, 1, 1]), A = it('abcab', 0, 50), B = it('abacb', 0, 50), m = P.match(A, B);
  assert.equal(m.pairs.length, 5); for (const q of m.pairs) assert.equal(q.a.g, q.b.g); assert.equal(m.out.length + m.in.length, 0);
  assert(m.pairs.some(q => q.cross), 'symbols that change places pass on arcs');
  const u = P.match(it('ab', 0, 50), it('ac', 0, 50)); assert.equal(u.pairs.length, 1); assert.equal(u.out.length, 1); assert.equal(u.in.length, 1);
  const end = P.glide(m, 1, null), start = P.glide(m, 0, null); assert.deepEqual(end.map(q => q.m[4]).sort(), B.map(q => q.m[4]).sort()); assert.deepEqual(start.map(q => q.m[4]).sort(), A.map(q => q.m[4]).sort()); });

test('a symbol finds itself at another size, but not another symbol', () => {
  const big = {glyphs: ['M0 0L8 0L8 -8L0 -8Z', 'M0 0L8 0L4 -8Z'], parts: [glyph(0, 0, 50), glyph(1, 10, 50)]}, A = P.itemsOf({glyphs, parts: text('ab', 0, 50)}, [0, 0, 1, 1]), B = P.itemsOf(big, [0, 0, 1, 1]), m = P.match(A, B);
  assert.equal(m.pairs.length, 2); for (const q of m.pairs) assert.equal(q.a.i, q.b.i); });

test('named parts go to the part of that name, whatever they look like, and key_map pairs two names', () => {
  const A = P.itemsOf({glyphs, parts: text('abc', 0, 50, [['p'], null, ['q']])}, [0, 0, 1, 1]), B = P.itemsOf({glyphs, parts: text('cba', 0, 50, [['p'], null, ['q']])}, [0, 0, 1, 1]);
  const to = (m, i) => m.pairs.find(q => q.a.i === i).b.i; let m = P.match(A, B); assert.deepEqual([0, 1, 2].map(i => to(m, i)), [0, 1, 2]);
  m = P.match(A, B, {map: {p: 'q', q: 'p'}}); assert.deepEqual([0, 1, 2].map(i => to(m, i)), [2, 1, 0]); });

test('a number is rewritten with its own digits', () => {
  const s = scene([{effect: 'ChangeDecimalToValue', step: 2, targets: ['num'], opts: {value: '-12.25'}}, {effect: 'Animate', step: 3, targets: ['num'], opts: {shift: '5,0'}}, {effect: 'ChangeDecimalToValue', step: 4, targets: ['num'], opts: {value: '7'}}]);
  const read = k => s.state(k).num.items.map(it => it.m[4]); assert.equal(read(1).length, 4); assert.deepEqual(read(2), [40, 46, 52, 58, 64, 70]); assert.deepEqual(read(4), [50, 56, 62, 68]); });

test('with each, a formula moves every part by its number and place', () => {
  const s = scene([{effect: 'UpdateFromAlphaFunc', step: 2, targets: ['a'], opts: {each: 'true', x: 'k*t', y: '10*n*t-y*t', rotate: '180*t'}}, {effect: 'UpdateFromFunc', step: 3, targets: ['b'], opts: {each: 'true', x: 'x*t'}}]);
  const was = s.base('a').map(it => P.box([it])), now = s.state(2).a.items.map(it => P.box([it])), c = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  was.forEach((b, i) => { const [x, y] = c(b), [X, Y] = c(now[i]); assert(Math.abs(X - x - S * (i + 1)) < 1e-6); assert(Math.abs(Y - (H - S * 50)) < 1e-6, 'all at 10 n mm'); });
  const at = s.moment(3, 1, () => 1).st.get('b').items.map(it => c(P.box([it]))[0]); s.base('b').forEach((it, i) => assert(Math.abs(at[i] - 2 * c(P.box([it]))[0]) < 1e-6));
  assert.throws(() => scene([{effect: 'UpdateFromFunc', step: 2, targets: ['a'], opts: {x: 'k'}}]).frame(2, 1, () => 1), /no value called k/); });

test('formulas are read, and nothing else is', () => {
  const f = (s, ...v) => P.formula(s, ['x', 'y', 't'])(...v); assert(Math.abs(f('x + 0.3*sin(y + t*pi)^2 - -1', 1, 2, .5) - (2 + .3 * Math.sin(2 + Math.PI / 2) ** 2)) < 1e-9);
  assert.equal(f('2^3^2', 0, 0, 0), 512); assert.equal(f('-x^2', 3, 0, 0), -9); assert.equal(f('max(x, y)', 3, 5, 0), 5);
  for (const s of ['x +', 'alert(1)', 'constructor', 'x; y', 'sin', '(x', 'x y', 'max(x)', 'toString(x)']) assert.throws(() => f(s, 1, 1, 1), /formula/, s); });

test('mistakes are named', () => {
  const bad = (p, re) => assert.throws(() => { const s = scene([Object.assign({step: 2}, p)]); s.state(2); }, re);
  bad({effect: 'Wrote', targets: ['a']}, /no such animation/); bad({effect: 'Write', targets: ['z']}, /no object with id=z/); bad({effect: 'Write', targets: ['a'], opts: {colour: 'x'}}, /no option colour/);
  bad({effect: 'Transform', targets: ['a']}, /needs to=/); bad({effect: 'Indicate', targets: ['a.q']}, /nothing called q/); bad({effect: 'Write', targets: ['a'], opts: {ease: 'fast'}}, /no speed curve/);
  bad({effect: 'Write', step: 9, targets: ['a']}, /only 6 steps/); bad({effect: 'Homotopy', targets: ['a'], opts: {x: 'x+', y: 'y'}}, /formula/); });

test('speed curves start at 0 and end at 1, or back at 0', () => {
  for (const k in P.EASES) { const f = P.EASES[k]; assert(Math.abs(f(0)) < 1e-6, k); const e = f(1); assert(Math.abs(e - 1) < 1e-3 || Math.abs(e) < 1e-6 || k === 'not_quite_there', k + ' ' + e); }
  assert.equal(P.easeOf('there and back')(.5).toFixed(3), '1.000'); assert.equal(P.easeOf('squish(linear, 0.5, 1)')(.75), .5); });

test('the kinds in texcast-play.sty are the ones in play.js', () => {
  const sty = fs.readFileSync(path.join(root, 'tex/texcast-play.sty'), 'utf8').replace(/%\n\s*/g, ''), got = {};
  for (const m of sty.matchAll(/^\\texcast@playkind (\w)\{([^}]*)\}/gm)) for (const e of m[2].split(',')) got[e.trim()] = m[1];
  const letter = D => ({intro: 'i', outro: 'o', change: 'c', over: 'v', trace: 'v', wait: 'w', always: D.over ? 'v' : 'c', to: {become: 't', replace: 'r', copy: 'f'}[D.keep]})[D.kind];
  assert.deepEqual(got, Object.fromEntries(Object.keys(P.EFFECTS).map(k => [k, letter(P.EFFECTS[k])]))); });

test('docs/ANIMATIONS.md names every animation and every speed curve', () => {
  const doc = fs.readFileSync(path.join(root, 'docs/ANIMATIONS.md'), 'utf8');
  for (const k of [...Object.keys(P.EFFECTS), ...Object.keys(P.EASES)]) assert(new RegExp('[`{]' + k + '[`}]').test(doc), k + ' is not in docs/ANIMATIONS.md');
  for (const k in P.EFFECTS) for (const o in P.EFFECTS[k].opts || {}) assert(new RegExp('[`\\[,]' + o.replace(/_/g, ' ') + '\\b').test(doc), k + ': ' + o + '= is not in docs/ANIMATIONS.md'); });
// ---- the browser part, on a page of stand-ins: its frame clock runs behind the page's, as it does after a pause
const page = data => {
  const node = tag => ({tag, a: {}, kids: [], style: {}, setAttribute(k, v) { this.a[k] = String(v); }, setAttributeNS() {}, removeAttribute(k) { delete this.a[k]; }, appendChild(c) { this.kids.push(c); }, replaceChild(c, o) { this.kids[this.kids.indexOf(o)] = c; }, remove() {}});
  let clock = 5000, due = null; const on = {}, slide = {kids: [], querySelector: q => q === 'script.tc-plays' ? {textContent: JSON.stringify(data)} : null, insertBefore(c) { this.kids.push(c); }}, other = {querySelector: () => null};
  const box = {console, Math, JSON, performance: {now: () => clock}, matchMedia: () => ({matches: false}), requestAnimationFrame: f => { due = f; return 1; }, cancelAnimationFrame: () => { due = null; },
    document: {documentElement: {classList: {contains: () => false}}, createElementNS: (ns, t) => node(t), querySelectorAll: () => [slide, other]}, addEventListener: (k, f) => { on[k] = f; }};
  require('vm').runInNewContext(fs.readFileSync(path.join(root, 'tools/html/play.js'), 'utf8'), box);
  return {show: (step, from, more) => on['texcast:show']({detail: Object.assign({slide: 0, step, from}, more)}), run: ms => { for (let t = 0; t < ms; t += 20) { clock += 20; const f = due; due = null; if (f) f(clock - 4000); } }, busy: () => box.TeXCast.play.busy(),
    x: () => slide.kids[0].kids.filter(k => k.style.display !== 'none').map(k => +k.a.transform.match(/[-\d.]+/g)[4])}; };
test('the player plays a step, plays it back, and shows a jump at once', () => {
  const p = page({canvas: [160, 90], w: 160 * S, h: H, steps: 3, objects: [obj('a', [glyph(0, 20, 60)])], plays: [{step: 2, when: 'at', effect: 'Animate', targets: ['a'], opts: {shift: '10,0', time: '4', ease: 'linear'}}, {step: 3, when: 'at', effect: 'FadeOut', targets: ['a'], opts: {}}]});
  p.show(1, null); assert.deepEqual(p.x(), [20]); p.show(2, {slide: 0, step: 1}); assert.deepEqual(p.x(), [20]); assert(p.busy());
  p.run(2020); assert(Math.abs(p.x()[0] - 30) < .5, 'half way: ' + p.x()); p.run(2100); assert.deepEqual(p.x(), [40]); assert(!p.busy());
  p.show(1, {slide: 0, step: 2}); assert(Math.abs(p.x()[0] - 40) < .01); p.run(620); assert(Math.abs(p.x()[0] - 30) < .5, 'half way back: ' + p.x()); p.run(700); assert.deepEqual(p.x(), [20]);
  p.show(3, {slide: 0, step: 1}); assert.deepEqual(p.x(), []); p.show(2, {slide: 1, step: 1}); assert.deepEqual(p.x(), [40]); assert(!p.busy()); });
console.log(n + ' tests passed.');
