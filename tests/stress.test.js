// The stress test's rays (tools/stress/deck/merger.js) against Schwarzschild's metric: node tests/stress.test.js
// Long after the merger the two holes are one of mass 1, so its light must bend by the exact amount and its shadow's edge must be at
// an impact parameter of sqrt(27). Part of TeXCast. LPPL 1.3c or later (see LICENSE).
'use strict';
const fs = require('fs'), path = require('path'), made = {};
new Function('TeXCast', fs.readFileSync(path.join(__dirname, '../tools/stress/deck/merger.js'), 'utf8'))({component: (n, c) => { made[n] = c; }});
const M = made.merger, box = {width: 160, height: 90}; let bad = 0;
const say = (name, ok, more) => { console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${ok ? '' : '  ' + JSON.stringify(more)}`); if (!ok) bad++; };
const near = (a, b, by) => Math.abs(a - b) <= by;

const Y = new Float64Array(8);
function shoot(y, time = 1e5) { // a ray from far away, at height y: did it leave, its impact parameter, its bending and how far it is from null
  Y.set([5000, y, 0, time, 1, 0, 0, 1]); M.start(Y); const b = Math.abs(Y[0] * Y[5] - Y[1] * Y[4]) / Y[7], out = M.trace(Y, 2000); return {out, b, bend: Math.atan2(Y[5], Y[4]), H: M.energy(Y) / (Y[7] * Y[7])}; }
function exact(b) { // 2 int du / sqrt(1/b^2 - u^2 + 2 u^3) - pi, from far away to the nearest point
  let r = b; for (let i = 0; i < 300; i++) r = Math.sqrt(b * b * (1 - 2 / r)); const n = 1e5; let s = 0;
  for (let i = 0; i < n; i++) { const q = (i + .5) / n * Math.PI / 2, u = Math.sin(q) / r; s += Math.cos(q) / r / Math.sqrt(1 / b / b - u * u + 2 * u * u * u); } return s * Math.PI / n - Math.PI; }
for (const y of [5.5, 7, 10, 20]) { const r = shoot(y), e = exact(r.b); say(`light passing at ${r.b.toFixed(2)} M bends by ${e.toFixed(4)}`, r.out && near(r.bend, e, 5e-4), [r.bend, e]); say('  and stays light', near(r.H, 0, 5e-5), r.H); }
let lo = 3, hi = 8; for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (shoot(c).out) hi = c; else lo = c; }
say('the shadow of the hole that is left ends at sqrt(27) M', near(shoot(hi).b, Math.sqrt(27), 2e-3), shoot(hi).b);

const o = new Float64Array(6), q = new Float64Array(6); let worst = 0, fast = 0;
for (let t = -120; t <= 60; t += .5) { M.orbit(t + 1e-4, o); M.orbit(t - 1e-4, q); const v = [(o[0] - q[0]) / 2e-4, (o[1] - q[1]) / 2e-4]; M.orbit(t, o); worst = Math.max(worst, Math.hypot(v[0] - o[2], v[1] - o[3])); fast = Math.max(fast, Math.hypot(o[2], o[3])); }
say('the holes move at the speed that their places say, below that of light', worst < 1e-5 && fast < .5, [worst, fast]);

const w = M.wide(36), dark = t => { const p = M.pixels(t, w, 36); let n = 0; for (let i = 0; i < p.length; i += 4) n += p[i] + p[i + 1] + p[i + 2] === 0; return n / (w * 36); };
const end = dark(200), want = Math.PI * 27 / (40 * .32) ** 2 / 4 * 9 / 16;   // roughly: the shadow's disc on a picture 2 x 0.32 high, from 40 M
say('the last shadow has the size it should from 40 M away', near(end / want, 1, .12), [end, want]);
const s = M.svg({time: 0, lines: 36}, box); say('its still is a picture for the PDF', /^<svg .*data:image\/png;base64,iVBORw0KGgo/.test(s), s.slice(0, 200));
say('the wave has the dots it is asked for', near((made.wave.svg({time: 0, dots: 4000}, box).match(/<circle/g) || []).length, 4000, 60) && !/NaN/.test(made.wave.svg({time: 0, dots: 400}, box)));
console.log(bad ? `${bad} failed` : 'All stress figure tests passed.'); process.exit(bad ? 1 : 0);
