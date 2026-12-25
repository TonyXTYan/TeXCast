/* play.js: TeXCast's played animations (\tcPlay) and symbol morphs.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   The names, defaults and speed curves of the animations are those of Manim Community
   (https://www.manim.community), so a talk written for one reads like the other. The speed curves,
   the timing rules and ApplyWave's wave are adapted from Manim's code, and the back, elastic and bounce
   curves are Robert Penner's equations; their notice is below. The rest is TeXCast's own. Decisions 59 to 62, docs/CREDITS.md.

   Shared by the HTML player (in the browser) and tools/html/plays.js (in Node, for the PDF's
   stills), so both show the same picture. The first part is pure: from an object's parts
   (svgparts.py: one per glyph or line) and the slide's plays it works out what is drawn at any
   moment. The last part, in the browser only, plays it when the deck steps.

   A scene is one slide:
     TeXCastPlay.scene({canvas: [160, 90], w, h, steps, objects: [{id, hidden, box, layer}],
       plays: [{step, when: 'at' | 'with' | 'then', effect, targets: [..], opts: {..}}]})
   scene.duration(step)            seconds the plays of a step take
   scene.frame(step, t, clock)     what is drawn t seconds into a step: a list of items
   scene.state(step)               each object after a step's plays: {id: {vis, items}}
   An item is one glyph or line: its shape (geometry), a matrix, its colours. Positions are in
   the page's points, y down; lengths and positions given in \tcPlay are in mm, y up. */
/*! Parts of this file: Manim, copyright (c) 2018 3Blue1Brown LLC and copyright (c) 2024, the Manim Community
   Developers. Easing equations, copyright (c) 2001 Robert Penner. Both under the MIT License:

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */
(function (root) {
  'use strict';
  const Tween = typeof require === 'function' && typeof module === 'object' ? require('./tween.js') : root.TeXCastTween;
  const TAU = 2 * Math.PI, RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;

  // ---------------------------------------------------------------- speed curves (Manim's rate functions; back, elastic and bounce: Robert Penner)
  const sigmoid = x => 1 / (1 + Math.exp(-x));
  const smooth = (t, k = 10) => { const e = sigmoid(-k / 2); return clamp((sigmoid(k * (t - .5)) - e) / (1 - 2 * e), 0, 1); };
  const back1 = 1.70158, back2 = back1 * 1.525;
  const outBounce = t => { const n = 7.5625, d = 2.75;
    return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; };
  const thereAndBack = t => smooth(t < .5 ? 2 * t : 2 * (1 - t));
  const EASES = {
    linear: t => t, smooth: t => smooth(t),
    smoothstep: t => t * t * (3 - 2 * t), smootherstep: t => t * t * t * (t * (6 * t - 15) + 10),
    smoothererstep: t => t * t * t * t * (35 + t * (-84 + t * (70 - 20 * t))),
    rush_into: t => 2 * smooth(t / 2), rush_from: t => 2 * smooth(t / 2 + .5) - 1,
    slow_into: t => Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))),
    double_smooth: t => t < .5 ? .5 * smooth(2 * t) : .5 * (1 + smooth(2 * t - 1)),
    there_and_back: thereAndBack,
    there_and_back_with_pause: t => t < 1 / 3 ? smooth(3 * t) : t < 2 / 3 ? 1 : smooth(3 - 3 * t),
    running_start: t => { const m = 1 - t, p = -.5; return 15 * t * t * m ** 4 * p + 20 * t ** 3 * m ** 3 * p + 15 * t ** 4 * m * m + 6 * t ** 5 * m + t ** 6; },
    not_quite_there: t => .7 * smooth(t), wiggle: t => thereAndBack(t) * Math.sin(2 * Math.PI * t),
    squish: t => smooth(clamp((t - .4) / .2, 0, 1)), lingering: t => clamp(t / .8, 0, 1),
    exponential_decay: t => 1 - Math.exp(-t / .1),
    ease_in_back: t => (back1 + 1) * t * t * t - back1 * t * t,
    ease_out_back: t => 1 + (back1 + 1) * (t - 1) ** 3 + back1 * (t - 1) ** 2,
    ease_in_out_back: t => t < .5 ? (2 * t) ** 2 * ((back2 + 1) * 2 * t - back2) / 2 : ((2 * t - 2) ** 2 * ((back2 + 1) * (2 * t - 2) + back2) + 2) / 2,
    ease_in_elastic: t => t <= 0 || t >= 1 ? clamp(t, 0, 1) : -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * TAU / 3),
    ease_out_elastic: t => t <= 0 || t >= 1 ? clamp(t, 0, 1) : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1,
    ease_in_out_elastic: t => t <= 0 || t >= 1 ? clamp(t, 0, 1) : t < .5 ? -(2 ** (20 * t - 10) * Math.sin((20 * t - 11.125) * TAU / 4.5)) / 2
      : 2 ** (-20 * t + 10) * Math.sin((20 * t - 11.125) * TAU / 4.5) / 2 + 1,
    ease_in_bounce: t => 1 - outBounce(1 - t), ease_out_bounce: outBounce,
    ease_in_out_bounce: t => t < .5 ? (1 - outBounce(1 - 2 * t)) / 2 : (1 + outBounce(2 * t - 1)) / 2,
  };
  // the in / out / in-out families that are mirror images of one curve
  const family = {sine: t => 1 - Math.cos(t * Math.PI / 2), quad: t => t * t, cubic: t => t ** 3, quart: t => t ** 4, quint: t => t ** 5,
    expo: t => t <= 0 ? 0 : 2 ** (10 * t - 10), circ: t => 1 - Math.sqrt(Math.max(0, 1 - t * t))};
  for (const n in family) { const f = family[n];
    EASES['ease_in_' + n] = f; EASES['ease_out_' + n] = t => 1 - f(1 - t);
    EASES['ease_in_out_' + n] = t => t < .5 ? f(2 * t) / 2 : 1 - f(2 - 2 * t) / 2; }
  EASES.ease_in = EASES.ease_in_cubic; EASES.ease_out = EASES.ease_out_cubic; EASES.ease_in_out = EASES.ease_in_out_cubic;
  const easeName = s => String(s).trim().toLowerCase().replace(/[ -]+/g, '_');
  // "smooth", or with the part of the time it takes: "squish(smooth, 0.2, 0.6)", "not_quite_there(linear, 0.5)"
  function easeOf(name) {
    const s = easeName(name), m = s.match(/^(squish|not_quite_there|wiggle)\((.*)\)$/);
    if (m) {
      const a = m[2].split(',').map(x => x.replace(/^_+|_+$/g, '')), f = isNaN(+a[0]) ? easeOf(a[0]) : null, n = a.map(Number);
      if (m[1] === 'squish' && f) return t => f(clamp((t - n[1]) / Math.max(1e-9, n[2] - n[1]), 0, 1));
      if (m[1] === 'not_quite_there' && f) return t => (n[1] || .7) * f(t);
      if (m[1] === 'wiggle') return t => thereAndBack(t) * Math.sin((n[0] || 2) * Math.PI * t);
    }
    if (!Object.prototype.hasOwnProperty.call(EASES, s)) throw new Error('no speed curve called "' + name + '"');
    return EASES[s];
  }

  // ---------------------------------------------------------------- formulas in \tcPlay (x + 0.3*sin(y + t))
  // A small reader of its own: numbers, names, + - * / ^, brackets and the functions below; nothing else runs.
  // Values are complex pairs [re, im], so the same reader serves f = z^2 and x = x + sin(t).
  const cx = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    exp: a => { const r = Math.exp(a[0]); return [r * Math.cos(a[1]), r * Math.sin(a[1])]; },
    ln: a => [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])],
    pow: (a, b) => { if (!a[1] && !b[1] && (a[0] >= 0 || Number.isInteger(b[0]))) return [Math.pow(a[0], b[0]), 0];
      return a[0] || a[1] ? cx.exp(cx.mul(b, cx.ln(a))) : [0, 0]; },
    sin: a => [Math.sin(a[0]) * Math.cosh(a[1]), Math.cos(a[0]) * Math.sinh(a[1])],
    cos: a => [Math.cos(a[0]) * Math.cosh(a[1]), -Math.sin(a[0]) * Math.sinh(a[1])],
  };
  const re1 = f => a => [f(a[0]), 0];
  const FUN = {sin: cx.sin, cos: cx.cos, tan: a => cx.div(cx.sin(a), cx.cos(a)), exp: cx.exp, ln: cx.ln, log: cx.ln,
    sqrt: a => cx.pow(a, [.5, 0]), sinh: a => cx.div(cx.sub(cx.exp(a), cx.exp([-a[0], -a[1]])), [2, 0]),
    cosh: a => cx.div(cx.add(cx.exp(a), cx.exp([-a[0], -a[1]])), [2, 0]), tanh: re1(Math.tanh),
    asin: re1(Math.asin), acos: re1(Math.acos), atan: re1(Math.atan), abs: a => [Math.hypot(a[0], a[1]), 0],
    arg: a => [Math.atan2(a[1], a[0]), 0], re: a => [a[0], 0], im: a => [a[1], 0], conj: a => [a[0], -a[1]],
    floor: re1(Math.floor), round: re1(Math.round), sign: re1(Math.sign), deg: a => [a[0] / RAD, 0], rad: a => [a[0] * RAD, 0],
    atan2: (a, b) => [Math.atan2(a[0], b[0]), 0], min: (a, b) => [Math.min(a[0], b[0]), 0], max: (a, b) => [Math.max(a[0], b[0]), 0],
    mod: (a, b) => [a[0] - b[0] * Math.floor(a[0] / b[0]), 0]};
  const CONST = {pi: [Math.PI, 0], tau: [TAU, 0], e: [Math.E, 0], i: [0, 1]};
  function formula(src, names) {
    const tok = String(src).match(/\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+|[A-Za-z_]\w*|[-+*/^(),]|\S/g) || [];
    let k = 0;
    const bad = w => { throw new Error('cannot read the formula "' + src + '"' + (w ? ' (' + w + ')' : '')); };
    const need = c => { if (tok[k++] !== c) bad('expected ' + c); };
    function sum() { let a = product(); while (tok[k] === '+' || tok[k] === '-') { const op = tok[k++] === '+' ? cx.add : cx.sub, l = a, r = product(); a = v => op(l(v), r(v)); } return a; }
    function product() { let a = sign(); while (tok[k] === '*' || tok[k] === '/') { const op = tok[k++] === '*' ? cx.mul : cx.div, l = a, r = sign(); a = v => op(l(v), r(v)); } return a; }
    function sign() { if (tok[k] === '-') { k++; const a = sign(); return v => { const x = a(v); return [-x[0], -x[1]]; }; } if (tok[k] === '+') { k++; return sign(); } return power(); }
    function power() { const a = atom(); if (tok[k] === '^') { k++; const b = sign(); return v => cx.pow(a(v), b(v)); } return a; }
    function atom() {
      const t = tok[k++];
      if (t === undefined) bad('it ends too early');
      if (t === '(') { const a = sum(); need(')'); return a; }
      if (/^[\d.]/.test(t)) { const c = [+t, 0]; return () => c; }
      if (/^[A-Za-z_]/.test(t)) {
        if (tok[k] === '(') { const f = Object.prototype.hasOwnProperty.call(FUN, t) ? FUN[t] : bad('no function ' + t);
          k++; const args = [sum()]; while (tok[k] === ',') { k++; args.push(sum()); } need(')');
          if (args.length !== f.length) bad(t + ' takes ' + f.length + ' value' + (f.length > 1 ? 's' : ''));
          return args.length === 1 ? v => f(args[0](v)) : v => f(args[0](v), args[1](v)); }
        const i = names.indexOf(t); if (i >= 0) return v => v[i];
        if (Object.prototype.hasOwnProperty.call(CONST, t)) { const c = CONST[t]; return () => c; }
        bad('no value called ' + t);
      }
      return bad(t);
    }
    const f = sum(); if (k < tok.length) bad(tok[k]);
    return f;
  }
  const real = (src, names) => { const f = formula(src, names); return (...v) => f(v.map(x => [x, 0]))[0]; };

  // ---------------------------------------------------------------- shapes
  // A geometry is a list of subpaths, each {p: [x0, y0, then x1, y1, x2, y2, x, y per cubic], z: closed}
  const geoms = new Map();
  function geom(d) { // from SVG path data with M L C Z; one object per path text, so equal shapes are the same object
    let g = geoms.get(d); if (g) return g;
    const subs = []; let s = null;
    const line = (x, y) => { const n = s.p.length, a = s.p[n - 2], b = s.p[n - 1]; s.p.push(a + (x - a) / 3, b + (y - b) / 3, a + 2 * (x - a) / 3, b + 2 * (y - b) / 3, x, y); };
    for (const m of String(d).matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      const v = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
      if (m[1] === 'M') { s = {p: [v[0], v[1]], z: false}; subs.push(s); for (let i = 2; i < v.length; i += 2) line(v[i], v[i + 1]); }
      else if (m[1] === 'L') for (let i = 0; i < v.length; i += 2) line(v[i], v[i + 1]);
      else if (m[1] === 'C') for (let i = 0; i < v.length; i++) s.p.push(v[i]);
      else if (s) { const n = s.p.length, x = s.p[0], y = s.p[1]; if (Math.hypot(s.p[n - 2] - x, s.p[n - 1] - y) > 1e-3) line(x, y); s.z = true; }
    }
    g = {d, subs: subs.filter(q => q.p.length > 2)}; geoms.set(d, g); return g;
  }
  const n2 = v => Math.round(v * 1000) / 1000;
  function pathOf(g) { // the SVG path data of a geometry
    if (g.d != null) return g.d;
    let s = '';
    for (const q of g.subs) { const p = q.p; s += 'M' + n2(p[0]) + ' ' + n2(p[1]) + 'C'; for (let i = 2; i < p.length; i++) s += (i > 2 ? ' ' : '') + n2(p[i]); if (q.z) s += 'Z'; }
    return g.d = s;
  }
  const mapG = (g, f) => ({subs: g.subs.map(q => { const p = new Array(q.p.length); for (let i = 0; i < p.length; i += 2) { const r = f(q.p[i], q.p[i + 1]); p[i] = r[0]; p[i + 1] = r[1]; } return {p, z: q.z}; })});
  // matrices [a, b, c, d, e, f] as SVG writes them
  const ID = [1, 0, 0, 1, 0, 0];
  const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
    p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
  const inv = m => { const D = m[0] * m[3] - m[1] * m[2]; if (Math.abs(D) < 1e-12) return ID;
    return [m[3] / D, -m[1] / D, -m[2] / D, m[0] / D, (m[2] * m[5] - m[3] * m[4]) / D, (m[1] * m[4] - m[0] * m[5]) / D]; };
  const move = (x, y) => [1, 0, 0, 1, x, y];
  const about = (x, y, m) => mul(mul(move(x, y), m), move(-x, -y));
  const scaling = (x, y) => [x, 0, 0, y == null ? x : y, 0, 0];
  const turn = a => [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a), 0, 0]; // anticlockwise on the slide
  const isId = m => m === ID || (m[0] === 1 && !m[1] && !m[2] && m[3] === 1 && !m[4] && !m[5]);
  // an item's geometry in the page's own coordinates (for a raw piece, its box)
  function flat(it) {
    if (it.flat) return it.flat;
    const m = it.m, g = isId(m) ? it.g : mapG(it.g, (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    return it.flat = g;
  }
  const at = (p, i, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p[i - 2] + b * p[i] + c * p[i + 2] + d * p[i + 4], a * p[i - 1] + b * p[i + 1] + c * p[i + 3] + d * p[i + 5]]; };
  function gbox(g) { // [x0, y0, x1, y1]
    if (g.bb) return g.bb;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const {p} of g.subs) for (let i = 2; i < p.length; i += 6) for (let k = 0; k <= 4; k++) { const [x, y] = at(p, i, k / 4); if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    return g.bb = [a, b, c, d];
  }
  function box(items) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const it of items) { const q = gbox(flat(it)); a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[2]); d = Math.max(d, q[3]); }
    return a > c ? [0, 0, 0, 0] : [a, b, c, d];
  }
  const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const lenOf = (p, i) => { let l = 0, a = [p[i - 2], p[i - 1]]; for (let k = 1; k <= 4; k++) { const b = at(p, i, k / 4); l += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } return l; };
  function lengths(g) { if (g.len) return g.len; const seg = g.subs.map(q => { const l = []; for (let i = 2; i < q.p.length; i += 6) l.push(lenOf(q.p, i)); return l; });
    return g.len = {seg, all: seg.reduce((s, l) => s + l.reduce((a, b) => a + b, 0), 0)}; }
  // the piece of a cubic from parameter a to b, appended to out (which already holds its start when a is reached)
  function cut(p, i, a, b) {
    const P = [[p[i - 2], p[i - 1]], [p[i], p[i + 1]], [p[i + 2], p[i + 3]], [p[i + 4], p[i + 5]]];
    const blossom = (r, s, t) => { const l = (u, v, w) => [lerp(u[0], v[0], w), lerp(u[1], v[1], w)];
      const x = l(P[0], P[1], r), y = l(P[1], P[2], r), z = l(P[2], P[3], r), q = l(x, y, s), w = l(y, z, s); return l(q, w, t); };
    return [blossom(a, a, a), blossom(a, a, b), blossom(a, b, b), blossom(b, b, b)];
  }
  // the part of a geometry between two fractions of its length
  function partial(g, a, b) {
    if (a <= 0 && b >= 1) return g;
    const L = lengths(g), from = a * L.all, to = b * L.all, subs = []; let s = 0;
    if (to <= from) return {subs};
    g.subs.forEach((q, k) => { let out = null;
      L.seg[k].forEach((l, j) => { const lo = (from - s) / (l || 1e-9), hi = (to - s) / (l || 1e-9); s += l;
        if (hi <= 0 || lo >= 1) return;
        const c = cut(q.p, 2 + 6 * j, clamp(lo, 0, 1), clamp(hi, 0, 1));
        if (!out) { out = {p: [...c[0]], z: false}; subs.push(out); }
        out.p.push(...c[1], ...c[2], ...c[3]); });
      if (out && out.p.length === q.p.length && q.z && from <= s - L.seg[k].reduce((x, y) => x + y, 0) + 1e-9 && to >= s - 1e-9) out.z = true; });
    return {subs};
  }
  function pointAt(g, u) { // the point a fraction u along a geometry, and its direction
    const L = lengths(g); let s = clamp(u, 0, 1) * L.all;
    for (let k = 0; k < g.subs.length; k++) for (let j = 0; j < L.seg[k].length; j++) { const l = L.seg[k][j], last = k === g.subs.length - 1 && j === L.seg[k].length - 1;
      if (s <= l || last) { const t = l ? clamp(s / l, 0, 1) : 0, p = g.subs[k].p, i = 2 + 6 * j, a = at(p, i, t), b = at(p, i, Math.min(1, t + .01)), c = at(p, i, Math.max(0, t - .01));
        return {p: a, a: Math.atan2(-(b[1] - c[1]), b[0] - c[0])}; } s -= l; }
    return {p: [0, 0], a: 0};
  }
  // short enough curves for a bend to show in a straight line
  function refine(g, max) {
    const L = lengths(g);
    return {subs: g.subs.map((q, k) => { const p = [q.p[0], q.p[1]];
      L.seg[k].forEach((l, j) => { const n = Math.min(40, Math.max(1, Math.ceil(l / max))); for (let i = 0; i < n; i++) { const c = cut(q.p, 2 + 6 * j, i / n, (i + 1) / n); p.push(...c[1], ...c[2], ...c[3]); } });
      return {p, z: q.z}; })};
  }

  // ---- one shape into another: the same number of subpaths and curves, starting at matching points
  function area(p) { let s = 0; for (let i = 2; i < p.length; i += 6) s += p[i - 2] * p[i + 5] - p[i + 4] * p[i - 1]; return s / 2; }
  function split(p, n) { // the same curve in n pieces, the longest cut first
    const m = (p.length - 2) / 6; if (m >= n) return p;
    const len = [], cnt = []; for (let j = 0; j < m; j++) { len.push(lenOf(p, 2 + 6 * j) + 1e-6); cnt.push(1); }
    for (let k = m; k < n; k++) { let b = 0; for (let j = 1; j < m; j++) if (len[j] / cnt[j] > len[b] / cnt[b]) b = j; cnt[b]++; }
    const out = [p[0], p[1]];
    for (let j = 0; j < m; j++) for (let i = 0; i < cnt[j]; i++) { const c = cut(p, 2 + 6 * j, i / cnt[j], (i + 1) / cnt[j]); out.push(...c[1], ...c[2], ...c[3]); }
    return out;
  }
  const reversed = p => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
  const rotated = (p, r) => r ? [...p.slice(6 * r, p.length), ...p.slice(2, 6 * r + 2)] : p;
  function align(A, B) { // two flat geometries -> {a: [p..], b: [p..], z: [..]}
    const order = g => g.subs.map(q => ({q, s: Math.abs(area(q.p)) + 1e-6 * lenOf(q.p, 2)})).sort((x, y) => y.s - x.s).map(x => x.q);
    const a = order(A), b = order(B), n = Math.max(a.length, b.length), out = {a: [], b: [], z: []};
    const point = (q, like) => { const c = mid(gbox({subs: [q]})), p = []; for (let i = 0; i < like.p.length; i += 2) p.push(c[0], c[1]); return {p, z: like.z}; };
    for (let i = 0; i < n; i++) {
      let x = a[i], y = b[i];
      if (!x) x = point(a[0] || y, y); if (!y) y = point(b[0] || x, x);
      const k = Math.max((x.p.length - 2) / 6, (y.p.length - 2) / 6);
      let p = split(x.p, k), q = split(y.p, k);
      if (x.z && y.z) {
        if (area(p) * area(q) < 0) p = reversed(p);
        const c = mid(gbox({subs: [{p}]})), d = mid(gbox({subs: [{p: q}]})), sp = Math.max(1e-6, gsize(p)), sq = Math.max(1e-6, gsize(q));
        let best = 0, low = Infinity;
        for (let r = 0; r < k; r++) { let s = 0; for (let j = 0; j < k && s < low; j++) { const u = 6 * ((j + r) % k), v = 6 * j; s += ((p[u] - c[0]) / sp - (q[v] - d[0]) / sq) ** 2 + ((p[u + 1] - c[1]) / sp - (q[v + 1] - d[1]) / sq) ** 2; } if (s < low - 1e-9) { low = s; best = r; } }
        p = rotated(p, best);
      }
      out.a.push(p); out.b.push(q); out.z.push(x.z && y.z);
    }
    return out;
  }
  function gsize(p) { const b = gbox({subs: [{p}]}); return Math.max(b[2] - b[0], b[3] - b[1]); }
  const blend = (al, u) => ({subs: al.a.map((p, i) => { const q = al.b[i], o = new Array(p.length); for (let j = 0; j < p.length; j++) o[j] = p[j] + (q[j] - p[j]) * u; return {p: o, z: al.z[i]}; })});

  // ---------------------------------------------------------------- items
  function itemsOf(layer, bx) { // the parts of svgparts.py as items; bx: the object's box, for raw pieces
    return layer.parts.map((q, i) => {
      const it = {i, n: q.n || [], o: 1, m: q.g != null ? move(q.x, q.y) : q.m || ID};
      if (q.raw != null) { it.raw = q.raw; it.g = {subs: [{p: rect(bx), z: true}]}; return it; }
      it.g = geom(q.g != null ? layer.glyphs[q.g] : q.d);
      it.f = q.f || null; it.fo = q.f ? (q.fo == null ? 1 : q.fo) : 0; it.r = q.r || 0;
      it.s = q.s || null; it.so = q.s ? (q.so == null ? 1 : q.so) : 0; it.sw = q.s ? q.sw : 0;
      for (const k of ['cap', 'join', 'ml', 'dash', 'off']) if (q[k] != null) it[k] = q[k];
      return it; });
  }
  const seg = (o, x, y) => { const n = o.length, a = o[n - 2], b = o[n - 1]; o.push(a + (x - a) / 3, b + (y - b) / 3, a + 2 * (x - a) / 3, b + 2 * (y - b) / 3, x, y); return o; };
  const rect = b => seg(seg(seg(seg([b[0], b[1]], b[2], b[1]), b[2], b[3]), b[0], b[3]), b[0], b[1]);
  const ring = (x, y, r) => { const k = .5522847498 * r; return [x + r, y, x + r, y - k, x + k, y - r, x, y - r, x - k, y - r, x - r, y - k, x - r, y,
    x - r, y + k, x - k, y + r, x, y + r, x + k, y + r, x + r, y + k, x + r, y]; };
  const set = (it, c) => { const q = Object.assign({}, it, c); if (c.g || c.m) q.flat = undefined; return q; };
  // a matrix that keeps shapes (a turn, a uniform scale, a move) scales lines with them; one that
  // squeezes or shears moves the points and leaves the line its width
  const keeps = m => Math.abs(m[0] * m[2] + m[1] * m[3]) < 1e-6 * (1 + m[0] * m[0] + m[1] * m[1]) && Math.abs(Math.hypot(m[0], m[1]) - Math.hypot(m[2], m[3])) < 1e-6;
  const moved = (it, M) => isId(M) ? it : it.raw || !it.s || keeps(M) ? set(it, {m: mul(M, it.m)}) : set(it, {g: mapG(flat(it), (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]), m: ID, sw: wide(it)});
  const faded = (it, o) => o >= 1 ? it : set(it, {o: it.o * Math.max(0, o)});
  const shaped = (it, g) => set(it, {g, m: ID});
  const paint = (it, c) => set(it, {f: it.f ? c : null, s: it.s ? c : null});
  const mainColour = it => it.s && it.so ? it.s : it.f || '000000';
  const hue = (a, b, u) => a === b || u <= 0 ? a : u >= 1 ? b : Tween.interp('color', a, b, u).slice(1);
  function tinted(it, c, u) { return u <= 0 || !c ? it : set(it, {f: it.f && hue(it.f, c, u), s: it.s && hue(it.s, c, u)}); }
  // the colours, widths and opacity of a on the way to b
  function style(a, b, u) {
    const o = {o: lerp(a.o, b.o, u), f: null, s: null, fo: 0, so: 0, sw: 0, r: u < .5 ? a.r : b.r};
    if (a.f || b.f) { o.f = hue(a.f || b.f, b.f || a.f, u); o.fo = lerp(a.f ? a.fo : 0, b.f ? b.fo : 0, u); }
    if (a.s || b.s) { o.s = hue(a.s || b.s, b.s || a.s, u); o.so = lerp(a.s ? a.so : 0, b.s ? b.so : 0, u); o.sw = lerp(a.s ? wide(a) : wide(b), b.s ? wide(b) : wide(a), u); }
    const k = (u < .5 ? a : b).s ? (u < .5 ? a : b) : a.s ? a : b;
    for (const n of ['cap', 'join', 'ml', 'dash', 'off']) if (k[n] != null) o[n] = k[n];
    return o;
  }
  // a line's width on the page, whatever its matrix
  const wide = it => (it.sw || 0) * Math.sqrt(Math.abs(it.m[0] * it.m[3] - it.m[1] * it.m[2]));
  // a point on the arc from p to q that turns by th radians (0: the straight line), as Manim's path_arc
  function arc(p, q, u, th) {
    if (Math.abs(th) < 1e-3) return [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
    const t = -th, h = 1 / (2 * Math.tan(t / 2)), dx = q[0] - p[0], dy = q[1] - p[1];
    const c = [(p[0] + q[0]) / 2 - dy * h, (p[1] + q[1]) / 2 + dx * h], a = t * u, x = p[0] - c[0], y = p[1] - c[1];
    return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
  }
  // one item into another; pr is kept between frames
  function become(pr, u, th) {
    const {a, b} = pr;
    if (u <= 0) return [a]; if (u >= 1) return [b];
    if (a.raw || b.raw) return [faded(a, 1 - u), faded(b, u)];
    if (!pr.ca) { pr.ca = mid(gbox(flat(a))); pr.cb = mid(gbox(flat(b))); }
    const c = arc(pr.ca, pr.cb, u, th || 0), dx = c[0] - lerp(pr.ca[0], pr.cb[0], u), dy = c[1] - lerp(pr.ca[1], pr.cb[1], u), st = style(a, b, u);
    if (a.g === b.g) { // the same shape: move and scale it, with nothing recomputed
      const m = a.m.map((v, i) => lerp(v, b.m[i], u)); m[4] += dx; m[5] += dy;
      const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); if (st.s) st.sw = k > 1e-6 ? st.sw / k : 0;
      return [Object.assign({i: b.i, n: b.n, g: a.g, m}, st)];
    }
    if (!pr.al) pr.al = align(flat(a), flat(b));
    const g = blend(pr.al, u); if (dx || dy) for (const q of g.subs) for (let i = 0; i < q.p.length; i += 2) { q.p[i] += dx; q.p[i + 1] += dy; }
    return [Object.assign({i: b.i, n: b.n, g, m: ID}, st)];
  }
  // two lists of items paired in order, as Manim pairs submobjects: the shorter list is shared out
  function pairs(A, B) {
    const n = Math.max(A.length, B.length), out = [];
    for (let i = 0; i < n; i++) out.push({a: A.length ? A[Math.floor(i * A.length / n)] : null, b: B.length ? B[Math.floor(i * B.length / n)] : null});
    // one symbol shared by several: the others fade as they meet it, or fade in as they leave it
    const sa = new Set(), sb = new Set();
    for (const q of out) { if (q.a && q.b && sa.has(q.a)) q.a = faded(q.a, .001); else if (q.a && q.b && sb.has(q.b)) q.b = faded(q.b, .001); sa.add(q.a); sb.add(q.b); }
    return out.map(q => q.a && q.b ? q : q.a ? {a: q.a, b: faded(q.a, 0)} : {a: faded(q.b, 0), b: q.b});
  }

  // ---------------------------------------------------------------- matching symbols (decision 60)
  const isLine = it => !it.raw && it.s && !it.f && it.g.subs.length === 1 && it.g.subs[0].p.length === 8 && !it.g.subs[0].z;
  function kind(it) { if (it.raw) return 'raw'; if (isLine(it)) { const b = gbox(flat(it)); return b[3] - b[1] < .05 ? 'rule' : b[2] - b[0] < .05 ? 'bar' : 'line'; } return ''; }
  // a shape's look whatever its size: a 20 x 20 picture of it, and its proportions
  function look(g) {
    if (g.look) return g.look;
    const b = gbox(g), w = b[2] - b[0], h = b[3] - b[1], k = Math.max(w, h, 1e-6), N = 20, bits = new Uint8Array(N * N), poly = g.subs.map(q => { const o = []; for (let i = 2; i < q.p.length; i += 6) for (let j = 0; j < 4; j++) o.push(at(q.p, i, j / 4)); return o; });
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = (b[0] + b[2]) / 2 + ((c + .5) / N - .5) * k, y = (b[1] + b[3]) / 2 + ((r + .5) / N - .5) * k; let wn = 0;
      for (const o of poly) for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; if ((p[1] <= y) !== (q[1] <= y)) { const s = (q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1]); if (p[1] <= y ? s > 0 : s < 0) wn += p[1] <= y ? 1 : -1; } }
      bits[r * N + c] = wn ? 1 : 0; }
    let ink = 0; for (const v of bits) ink += v;
    return g.look = {bits, ink, w: w / k, h: h / k, n: g.subs.length};
  }
  const sameShape = (a, b) => a.g === b.g && kind(a) === kind(b);
  function alike(a, b) {
    const ka = kind(a), kb = kind(b); if (ka || kb) return ka === kb && ka !== 'raw';
    if (a.g === b.g) return true;
    if (!!a.f !== !!b.f) return false;
    const p = look(a.g), q = look(b.g);
    if (p.n !== q.n || Math.abs(p.w - q.w) > .16 || Math.abs(p.h - q.h) > .16) return false;
    let x = 0; for (let i = 0; i < p.bits.length; i++) x += p.bits[i] !== q.bits[i];
    return x <= .3 * Math.max(12, (p.ink + q.ink) / 2);
  }
  // the longest runs of symbols that keep their order, taken again and again from what is left:
  // in a^2+b^2=c^2 -> a^2=c^2-b^2 the first run is a 2 = c 2, the next b 2
  function runs(A, B, same, out) {
    let a = A.slice(), b = B.slice();
    while (a.length && b.length) {
      const n = a.length, m = b.length, T = Array.from({length: n + 1}, () => new Uint16Array(m + 1)), eq = a.map(x => b.map(y => same(x, y)));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = eq[i][j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
      if (!T[0][0]) break;
      const ua = new Set(), ub = new Set();
      for (let i = 0, j = 0; i < n && j < m;) if (eq[i][j] && T[i][j] === T[i + 1][j + 1] + 1) { out.push({a: a[i], b: b[j]}); ua.add(i++); ub.add(j++); } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
      a = a.filter((_, i) => !ua.has(i)); b = b.filter((_, i) => !ub.has(i));
    }
    return [a, b];
  }
  /* match(A, B, {map, mismatch}): which symbol of A goes to which of B.
     First the names: what \tcSym{x}{..} wraps in one goes to what wraps x in the other (map: {x: 'y'}
     pairs two names), symbol by symbol where they look alike and changing shape where they don't.
     Then equal shapes, then shapes that look alike at another size, both in runs that keep their
     order. What is left over fades out and in, or with mismatch = 'transform' changes shape. */
  function match(A, B, o = {}) {
    const out = [], map = o.map || {}, usedA = new Set(), usedB = new Set();
    const names = L => { const s = []; for (const it of L) for (const n of it.n) if (n[0] !== '@' && !s.includes(n)) s.push(n); return s; };
    const nb = names(B);
    const share = (a, b, all) => { let [x, y] = runs(a, b, sameShape, out); [x, y] = runs(x, y, alike, out); if (all && x.length && y.length) { for (const q of pairs(x, y)) out.push(q); return [[], []]; } return [x, y]; };
    let goA = [], goB = [];
    for (const n of names(A)) { const to = Object.prototype.hasOwnProperty.call(map, n) ? map[n] : n; if (!nb.includes(to)) continue;
      const a = A.filter(it => it.n.includes(n) && !usedA.has(it)), b = B.filter(it => it.n.includes(to) && !usedB.has(it)); if (!a.length || !b.length) continue;
      a.forEach(it => usedA.add(it)); b.forEach(it => usedB.add(it));
      const [x, y] = share(a, b, true); goA.push(...x); goB.push(...y); }
    const [x, y] = share(A.filter(it => !usedA.has(it)), B.filter(it => !usedB.has(it)), o.mismatch === 'transform');
    goA = goA.concat(x); goB = goB.concat(y);
    // what leaves or arrives drifts with the matched symbol nearest to it
    const cen = it => mid(gbox(flat(it))), ps = out.filter(q => q.a !== q.b).map(q => ({a: cen(q.a), b: cen(q.b)}));
    const drift = (it, side) => { const c = cen(it); let best = null, low = Infinity; for (const q of ps) { const d = Math.hypot(q[side][0] - c[0], q[side][1] - c[1]); if (d < low) { low = d; best = q; } } return best ? [best.b[0] - best.a[0], best.b[1] - best.a[1]] : [0, 0]; };
    // symbols that change places would run through each other: they pass on arcs instead
    const mv = out.map(q => ({a: gbox(flat(q.a)), b: gbox(flat(q.b)), q})), over = (p, q) => Math.min(p[3], q[3]) > Math.max(p[1], q[1]);
    for (let i = 0; i < mv.length; i++) for (let j = 0; j < i; j++) { const p = mv[i], q = mv[j];
      if ((p.a[0] + p.a[2] - q.a[0] - q.a[2]) * (p.b[0] + p.b[2] - q.b[0] - q.b[2]) < 0 && over(p.a, q.a) && over(p.b, q.b)) p.q.cross = q.q.cross = true; }
    return {pairs: out, out: goA.map(it => ({it, d: drift(it, 'a')})), in: goB.map(it => ({it, d: drift(it, 'b')}))};
  }
  function glide(mt, e, th, each) { // the items part of the way through a match; th: the arc, or null for the usual
    const out = [], u = each || (() => e);
    mt.out.forEach(q => { const o = 1 - clamp(e / .55, 0, 1); if (o > 0) out.push(faded(moved(q.it, move(q.d[0] * e, q.d[1] * e)), o)); });
    mt.pairs.forEach((q, i) => out.push(...become(q, u(i, mt.pairs.length), th == null ? (q.cross ? 100 * RAD : 0) : th)));
    mt.in.forEach(q => { const o = clamp((e - .45) / .55, 0, 1); if (o > 0) out.push(faded(moved(q.it, move(q.d[0] * (e - 1), q.d[1] * (e - 1))), o)); });
    return out;
  }

  // ---------------------------------------------------------------- the animations
  // Options are the text given in \tcPlay. Lengths in mm; angles in degrees, anticlockwise.
  const WAYS = {up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0], ul: [-1, 1], ur: [1, 1], dl: [-1, -1], dr: [1, -1],
    north: [0, 1], south: [0, -1], west: [-1, 0], east: [1, 0], 'north west': [-1, 1], 'north east': [1, 1], 'south west': [-1, -1], 'south east': [1, -1], center: [0, 0]};
  const way = s => WAYS[String(s).trim().toLowerCase().replace(/_/g, ' ')];
  const nums = s => String(s).split(/[,;]/).map(x => +x);
  const yes = (v, d) => v == null ? d : v === '' || /^(true|yes|1)$/i.test(v);
  // the drawing of one glyph: its outline, then its fill
  function border(x, it, u, w) {
    if (it.raw) return u <= 0 ? [] : [faded(it, u)];
    if (u <= 0) return []; if (u >= 1) return [it];
    const g = flat(it), c = x.o.stroke_color || mainColour(it), sw = w * x.S;
    if (u < .5) return [set(it, {g: partial(g, 0, 2 * u), m: ID, f: null, fo: 0, s: c, so: 1, sw, dash: undefined})];
    const v = 2 * u - 1, own = it.s ? wide(it) : 0;
    return [set(it, {g, m: ID, fo: it.fo * v, s: it.s ? hue(c, it.s, v) : c, so: it.s ? lerp(1, it.so, v) : 1 - v, sw: lerp(sw, own, v)})];
  }
  const each = (x, f) => { const out = []; x.items.forEach((it, i) => out.push(...f(it, x.sub(i, x.items.length), i))); return out; };
  // a change that ends at another state of the same items
  const toward = (x, want) => { const pr = x.keep('pairs', () => { const w = want(); return x.items.map((a, i) => ({a, b: w[i]})); }), th = x.num('path_arc', 0) * RAD; return pr.flatMap((q, i) => become(q, x.sub(i, pr.length), th)); };
  const pointwise = (x, f) => { // f takes and gives cm from the origin, y up; the shape bends with it
    const [ox, oy] = x.origin(), U = 10 * x.S, g = (px, py) => { const r = f((px - ox) / U, -(py - oy) / U); return [ox + U * r[0], oy - U * r[1]]; };
    const fine = x.keep('fine', () => x.items.map(it => it.raw ? null : refine(flat(it), 1.6 * x.S)));
    return x.items.map((it, i) => { if (it.raw) { const c = mid(gbox(flat(it))), q = g(c[0], c[1]); return moved(it, move(q[0] - c[0], q[1] - c[1])); } return set(shaped(it, mapG(fine[i], g)), {sw: wide(it)}); });
  };
  const complexOf = (x, n) => x.keep('f', () => formula(x.need(n), ['z', 't']));
  const lines = items => { // the lines of a text, top to bottom, each left to right
    const rows = []; items.forEach((it, i) => { const y = it.m[5], b = gbox(flat(it)); let r = rows.find(q => Math.abs(q.y - y) < 2.5 || (b[1] < q.b && b[3] > q.t && Math.abs(q.y - y) < 5)); if (!r) { r = {y, t: b[1], b: b[3], at: []}; rows.push(r); } r.t = Math.min(r.t, b[1]); r.b = Math.max(r.b, b[3]); r.at.push(i); });
    return rows; };
  function words(items) { // groups of neighbouring glyphs: a wider gap or a new line starts a new word
    const out = [], tall = {}; let last = null; lines(items).forEach(r => { const h = Math.max(...r.at.map(i => { const b = gbox(flat(items[i])); return b[3] - b[1]; })); r.at.forEach(i => { tall[i] = h; }); });
    items.forEach((it, i) => { const b = gbox(flat(it)), h = tall[i]; if (!last || b[0] - last[2] > .22 * h || b[0] < last[0] - h || b[1] > last[3] + .4 * h) out.push([]); out[out.length - 1].push(i); last = b; });
    return out; }
  function subset(x, groups, n) { const on = new Set(groups.slice(0, n).flat()); return x.items.filter((_, i) => on.has(i)); }
  function typed(x, n, on) { // the first n letters and a cursor after them
    const out = x.items.slice(0, n); if (!on) return out;
    const row = x.keep('rows', () => lines(x.items)).find(r => r.at.includes(Math.max(0, n - 1))) || {t: 0, b: 0}, b = gbox(flat(x.items[Math.max(0, n - 1)] || x.items[0])), bx = n ? b[2] + x.num('buff', .5) * x.S : b[0], h = Math.max(6, row.b - row.t);
    out.push({i: 1e6, n: ['@cursor'], o: 1, m: ID, g: {subs: [{p: rect([bx, row.b - h, bx + .35 * x.S, row.b]), z: true}]}, f: x.o.color || mainColour(x.items[0]), fo: 1, s: null, so: 0, sw: 0, r: 0});
    return out; }
  const line = (x, g, c, w, more) => Object.assign({i: 2e6, n: [], o: 1, m: ID, g, f: null, fo: 0, s: c, so: 1, sw: w * x.S, r: 0, cap: 'round'}, more);
  const accent = x => x.o.color || x.accent;
  function waveOf(x, t) { // the wave of Manim's ApplyWave: a hill (and valleys) that runs through
    const r = Math.max(1, Math.round(x.num('ripples', 1))), ph = 2 * r; t = 1 - t; if (t >= 1 || t <= 0) return 0;
    let p = Math.floor(t * ph); if (p === 0) return smooth(t * ph);
    if (p === ph - 1) return (1 - smooth((t - p / ph) * ph)) * (2 * (r % 2) - 1);
    p = Math.floor((p - 1) / 2); return (1 - 2 * smooth((t - (2 * p + 1) / ph) * r)) * (1 - 2 * (p % 2)); }
  function numberItems(x, v) { // a \tcDecimal showing another value, built from its own digits
    const nm = x.items.find(it => it.n.some(n => n.startsWith('@num:'))), info = x.layer.syms, key = Object.keys(info).find(k => k.startsWith('@num:'));
    if (!key) throw new Error('"' + x.id + '" holds no \\tcDecimal');
    const [, , dig, plus] = key.split(':'), base = x.keep('digits', () => itemsOf(x.layer, x.box)), rel = nm ? mul(nm.m, inv(nm.m0 || base[nm.i].m)) : ID; // m0: where it was set; the rest of its matrix is what other plays did
    let s = Math.abs(v).toFixed(+dig); s = (v < 0 && +s !== 0 ? '-' : plus === '1' ? '+' : '') + s;
    // (the mark before a number may stand before the space that TeX puts around a relation, so its first digit says where it starts)
    const old = base.filter(it => it.n.includes(key)).sort((p, q) => p.m[4] - q.m[4])[0], at0 = [old.m[4], old.m[5], info[key][2]], wOf = c => { const q = info['@' + c]; return q[2] - q[0]; }, W = [...s].reduce((a, c) => a + wOf(c), 0), edge = x.o.edge || 'left';
    let px = edge === 'right' ? at0[2] - W : edge === 'center' ? (at0[0] + at0[2] - W) / 2 : at0[0]; const out = x.items.filter(it => !it.n.includes(key)), look = nm || {};
    const shift = (edge === 'left' ? at0[0] + W - at0[2] : 0), rest = out.map(it => { const b = base[it.i]; return b && b.g === it.g && b.m[4] >= at0[2] - .5 ? set(it, {m: mul(rel, mul(move(shift, 0), b.m))}) : it; });
    [...s].forEach((c, j) => { const q = info['@' + c]; base.filter(it => it.n.includes('@' + c)).forEach(it => { const m0 = mul(move(px - q[0], at0[1] - q[1]), it.m); rest.push(set(it, {m: mul(rel, m0), m0, n: [key, ...(nm ? nm.n.filter(n => n !== key) : [])], i: nm ? nm.i : j, f: look.f || it.f, fo: look.fo == null ? it.fo : look.fo, o: look.o == null ? 1 : look.o})); }); px += wOf(c); });
    return rest; }
  const valueOf = x => { const it = x.items.find(q => q.val != null); if (it) return it.val; const k = Object.keys(x.layer.syms).find(n => n.startsWith('@num:')); return k ? +k.split(':')[1] : 0; };
  const withValue = (its, v) => its.map(it => it.n.some(n => n.startsWith('@num:')) ? set(it, {val: v}) : it);

  const fade = {shift: 1, scale: 1, target_position: 1, lag_ratio: 1}, grow = {point_color: 1, lag_ratio: 1}, tr = {to: 1, path_arc: 1, lag_ratio: 1};
  const fadeAt = (x, u, s) => { // u: 0 gone, 1 there; s: the side it comes from (-1) or goes to (1)
    const c = mid(x.bb()), k = x.num('scale', 1), P = x.o.target_position != null ? x.point(x.o.target_position) : null, v = P ? [P[0] - c[0], P[1] - c[1]] : x.vec('shift', [0, 0]).map(q => q * s), w = 1 - u;
    return it => faded(moved(it, mul(move(v[0] * w, v[1] * w), about(c[0], c[1], scaling(lerp(1, k, w))))), u); };
  const grown = (x, p, u, th) => { const col = x.o.point_color; return it => { const q = moved(it, mul(about(p[0], p[1], turn(-th * (1 - u))), about(p[0], p[1], scaling(Math.max(1e-4, u))))); return col ? tinted(q, col, 1 - u) : q; }; };
  const growIn = p => x => x.e <= 0 ? [] : each(x, (it, u) => u <= 0 ? [] : [grown(x, p(x), u, 0)(it)]);
  const plain = x => { const pr = x.keep('pairs', () => pairs(x.items, x.to)), th = x.num('path_arc', x.arc || 0) * RAD; return pr.flatMap((q, i) => become(q, x.sub(i, pr.length), th)); };
  const matched = x => { const mt = x.keep('match', () => match(x.items, x.to, {map: x.map(), mismatch: yes(x.o.transform_mismatches, false) ? 'transform' : 'fade'})); return glide(mt, x.e, x.o.path_arc == null ? null : x.num('path_arc', 0) * RAD, (i, n) => x.sub(i, n)); };
  const crossed = (x, A, B, u) => { const a = box(A), b = box(B), size = q => [Math.max(1e-3, q[2] - q[0]), Math.max(1e-3, q[3] - q[1])], sa = size(a), sb = size(b), st = yes(x.o.stretch, true), ca = mid(a), cb = mid(b);
    const fit = (c, s, d, t, v) => { const kx = lerp(1, t[0] / s[0], v), ky = lerp(1, t[1] / s[1], v), k = st ? [kx, ky] : [ky, ky]; return mul(move((d[0] - c[0]) * v, (d[1] - c[1]) * v), about(c[0], c[1], scaling(k[0], k[1]))); };
    const Ma = fit(ca, sa, cb, sb, u), Mb = fit(cb, sb, ca, sa, 1 - u); return [...A.map(it => faded(moved(it, Ma), 1 - u)), ...B.map(it => faded(moved(it, Mb), u))]; };
  const changed = (x, it, u) => { // the changes of Animate, u of the way
    const o = x.o, c = o.about ? x.point(o.about) : o.scale_about ? x.point(o.scale_about) : mid(x.bb()); let M = ID;
    if (o.scale != null || o.stretch != null) { const s = o.stretch != null ? nums(o.stretch) : [x.num('scale', 1)]; M = mul(about(c[0], c[1], scaling(lerp(1, s[0], u), lerp(1, s.length > 1 ? s[1] : s[0], u))), M); }
    if (o.rotate != null) M = mul(about(c[0], c[1], turn(x.num('rotate', 0) * RAD * u)), M);
    let d = o.shift != null ? x.vec('shift', [0, 0]) : [0, 0];
    if (o.move_to != null) { const p = x.point(o.move_to), b = mid(x.bb()); d = [p[0] - b[0], p[1] - b[1]]; }
    if (d[0] || d[1]) { const p = arc([0, 0], d, u, x.num('path_arc', 0) * RAD); M = mul(move(p[0], p[1]), M); }
    let q = moved(it, M); if (o.color) q = tinted(q, o.color, u);
    const more = {}; if (o.fill && !it.raw) { more.f = hue(it.f || o.fill, o.fill, u); more.fo = lerp(it.f ? it.fo : 0, x.num('fill_opacity', it.f ? it.fo : 1), u); } else if (o.fill_opacity != null && it.f) more.fo = lerp(it.fo, x.num('fill_opacity', 1), u);
    if (o.stroke && !it.raw) { more.s = hue(it.s || o.stroke, o.stroke, u); more.so = lerp(it.s ? it.so : 0, 1, u); if (!it.s) more.sw = .28 * x.S / Math.sqrt(Math.abs(q.m[0] * q.m[3] - q.m[1] * q.m[2]) || 1); }
    if (o.stroke_width != null && (it.s || more.s)) more.sw = lerp(it.s ? it.sw : 0, x.num('stroke_width', .3) * x.S / Math.sqrt(Math.abs(q.m[0] * q.m[3] - q.m[1] * q.m[2]) || 1), u);
    if (o.opacity != null) more.o = lerp(it.o, x.num('opacity', 1), u);
    return Object.keys(more).length ? set(q, more) : q; };
  const driven = (x, t) => { // shift, rotate, scale and opacity given as formulas in t; with each, one part at a time, from its number and place
    const each = yes(x.o.each, false), own = x.o.about ? x.point(x.o.about) : null, F = x.keep('driven', () => { const o = {}; for (const k of ['x', 'y', 'rotate', 'scale', 'opacity']) if (x.o[k] != null) o[k] = real(x.o[k], each ? ['t', 'k', 'n', 'x', 'y'] : ['t']); return o; });
    const one = (its, c, ...a) => { const v = (k, d) => F[k] ? F[k](t, ...a) : d, M = mul(move(v('x', 0) * x.S, -v('y', 0) * x.S), mul(about(c[0], c[1], turn(v('rotate', 0) * RAD)), about(c[0], c[1], scaling(Math.max(1e-4, v('scale', 1)))))), o = F.opacity ? clamp(v('opacity', 1), 0, 1) : 1;
      return its.map(it => { const q = moved(it, M); return F.opacity ? faded(q, o) : q; }); };
    if (!each) return one(x.items, own || mid(x.bb()));
    const at = x.keep('each', () => x.items.map(it => mid(box([it])))), n = x.items.length;
    return x.items.flatMap((it, i) => one([it], own || at[i], i + 1, n, at[i][0] / x.S, (x.h - at[i][1]) / x.S)); };
  const sliver = (x, it, a, b, w) => { const g = partial(flat(it), a, b); return g.subs.length ? [line(x, g, x.o.color || mainColour(it), w == null ? (it.s ? wide(it) / x.S : .35) : w)] : []; };
  const flashOf = (x, tw, w) => x.items.filter(it => !it.raw).flatMap((it, i) => { const u = x.sub(i, x.items.length); if (u <= 0 || u >= 1) return []; const hi = lerp(0, 1 + tw, u); return sliver(x, it, Math.max(0, hi - tw), Math.min(1, hi), w == null ? (x.o.stroke_width != null ? x.num('stroke_width', .5) : null) : w); });
  const flow = (x, u) => { const F = x.keep('flow', () => [real(x.need('dx'), ['x', 'y']), real(x.need('dy'), ['x', 'y'])]), T = x.num('virtual_time', 1) * u, n = Math.max(1, Math.ceil(Math.abs(T) * 10)), h = T / n;
    return pointwise(x, (px, py) => { for (let i = 0; i < n; i++) { const a = [F[0](px, py), F[1](px, py)], b = [F[0](px + a[0] * h / 2, py + a[1] * h / 2), F[1](px + a[0] * h / 2, py + a[1] * h / 2)]; px += b[0] * h; py += b[1] * h; } return [px, py]; }); };
  const cyc = x => { const c = x.keep('centres', () => x.group.map(q => mid(box(q)))), n = c.length, k = x.index, p = c[k], q = c[(k + 1) % n], r = arc(p, q, x.e, x.num('path_arc', 90) * RAD); return x.items.map(it => moved(it, move(r[0] - p[0], r[1] - p[1]))); };
  const turned = (x, a) => { const c = x.o.about ? x.point(x.o.about) : x.o.about_edge ? x.edge(x.o.about_edge) : mid(x.bb()), ax = x.o.axis || 'z', M = ax === 'x' ? scaling(1, Math.cos(a)) : ax === 'y' ? scaling(Math.cos(a), 1) : turn(a); return x.items.map(it => moved(it, about(c[0], c[1], M))); };

  /* kind: intro (it appears), outro (it goes), change (it stays, changed), to (into another object:
     keep = what is left after it), over (drawn over it for a while), always (runs until the slide or
     until= ends it), trace, wait. opts: what \tcPlay may give it. run gives the items at x.e
     (progress after the speed curve; x.a before it). */
  const NONE = {}, EFFECTS = {
    // ---- creation
    Create: {kind: 'intro', lag: 1, opts: {lag_ratio: 1, stroke_color: 1}, run: x => each(x, (it, u) => u <= 0 ? [] : u >= 1 ? [it] : it.raw ? [faded(it, u)] : it.s ? [set(it, {g: partial(flat(it), 0, u), m: ID, sw: wide(it), fo: it.fo * u})] : border(x, it, u, .18))},
    DrawBorderThenFill: {kind: 'intro', time: 2, ease: 'double_smooth', opts: {lag_ratio: 1, stroke_width: 1, stroke_color: 1}, run: x => each(x, (it, u) => border(x, it, u, x.num('stroke_width', .2)))},
    Write: {kind: 'intro', ease: 'linear', time: n => n < 15 ? 1 : 2, lag: n => Math.min(4 / Math.max(1, n), .2), opts: {lag_ratio: 1, stroke_width: 1, stroke_color: 1}, run: x => each(x, (it, u) => border(x, it, u, x.num('stroke_width', .16)))},
    SpiralIn: {kind: 'intro', opts: {scale_factor: 1, fade_in_fraction: 1}, run: x => { const c = mid(x.bb()), k = x.num('scale_factor', 8), f = x.num('fade_in_fraction', .3), u = x.e; return u <= 0 ? [] : x.items.map(it => { const p = mid(gbox(flat(it))), r = 1 + k * (1 - u), a = -TAU * u, dx = (p[0] - c[0]) * r, dy = (p[1] - c[1]) * r; return faded(moved(it, move(c[0] + dx * Math.cos(a) - dy * Math.sin(a) - p[0], c[1] + dx * Math.sin(a) + dy * Math.cos(a) - p[1])), Math.min(1, u / f)); }); }},
    ShowIncreasingSubsets: {kind: 'intro', opts: {}, run: x => x.items.slice(0, Math.floor(x.e * x.items.length + 1e-9))},
    ShowSubmobjectsOneByOne: {kind: 'intro', opts: {}, run: x => { const n = Math.ceil(x.e * x.items.length - 1e-9); return n > 0 ? [x.items[n - 1]] : []; }, end: x => x.items.slice(-1)},
    AddTextLetterByLetter: {kind: 'intro', ease: 'linear', time: (n, o) => n * (+o.time_per_char || .1), opts: {time_per_char: 1}, run: x => x.items.slice(0, Math.ceil(x.e * x.items.length - 1e-9))},
    AddTextWordByWord: {kind: 'intro', ease: 'linear', time: (n, o) => n * (+o.time_per_char || .06), opts: {time_per_char: 1}, run: x => { const w = x.keep('words', () => words(x.items)), N = x.items.length; let k = 0, s = 0; while (k < w.length && s < x.e * N - 1e-9) s += w[k++].length; return subset(x, w, k); }},
    TypeWithCursor: {kind: 'intro', ease: 'linear', time: (n, o) => n * (+o.time_per_char || .1), opts: {time_per_char: 1, buff: 1, color: 1, leave_cursor_on: 1}, run: x => typed(x, Math.ceil(x.e * x.items.length - 1e-9), true), end: x => yes(x.o.leave_cursor_on, false) ? typed(x, x.items.length, true) : x.items},
    // ---- and gone again
    Uncreate: {kind: 'outro', back: 'Create'}, Unwrite: {kind: 'outro', back: 'Write', opts: {reverse: 1}},
    RemoveTextLetterByLetter: {kind: 'outro', back: 'AddTextLetterByLetter'},
    UntypeWithCursor: {kind: 'outro', back: 'TypeWithCursor'},
    // ---- fading and growing
    FadeIn: {kind: 'intro', opts: fade, run: x => each(x, (it, u) => u <= 0 ? [] : [fadeAt(x, u, -1)(it)])},
    FadeOut: {kind: 'outro', opts: fade, run: x => each(x, (it, u) => u >= 1 ? [] : [fadeAt(x, 1 - u, 1)(it)])},
    GrowFromCenter: {kind: 'intro', opts: grow, run: growIn(x => mid(x.bb()))},
    GrowFromPoint: {kind: 'intro', opts: Object.assign({point: 1}, grow), run: growIn(x => x.point(x.need('point')))},
    GrowFromEdge: {kind: 'intro', opts: Object.assign({edge: 1}, grow), run: growIn(x => x.edge(x.o.edge || 'down'))},
    GrowArrow: {kind: 'intro', opts: grow, run: growIn(x => { const p = flat(x.items.find(it => it.s && !it.raw) || x.items[0]).subs[0].p; return [p[0], p[1]]; })},
    SpinInFromNothing: {kind: 'intro', opts: Object.assign({angle: 1}, grow), run: x => { const c = mid(x.bb()), a = x.num('angle', 90) * RAD; return x.e <= 0 ? [] : x.items.map(grown(x, c, x.e, a)); }},
    ShrinkToCenter: {kind: 'outro', opts: {lag_ratio: 1}, run: x => { const c = mid(x.bb()); return x.e >= 1 ? [] : x.items.map(it => moved(it, about(c[0], c[1], scaling(Math.max(1e-4, 1 - x.e))))); }},
    // ---- one object into another
    Transform: {kind: 'to', keep: 'become', opts: tr, run: plain},
    ReplacementTransform: {kind: 'to', keep: 'replace', opts: tr, run: plain},
    TransformFromCopy: {kind: 'to', keep: 'copy', opts: tr, run: plain},
    ClockwiseTransform: {kind: 'to', keep: 'become', arc: -180, opts: tr, run: plain},
    CounterclockwiseTransform: {kind: 'to', keep: 'become', arc: 180, opts: tr, run: plain},
    FadeTransform: {kind: 'to', keep: 'replace', opts: {to: 1, stretch: 1}, run: x => crossed(x, x.items, x.to, x.e)},
    FadeTransformPieces: {kind: 'to', keep: 'replace', opts: {to: 1, stretch: 1, lag_ratio: 1}, run: x => { const pr = x.keep('pairs', () => pairs(x.items, x.to)); return pr.flatMap((q, i) => crossed(x, [q.a], [q.b], x.sub(i, pr.length))); }},
    TransformMatchingShapes: {kind: 'to', keep: 'replace', opts: Object.assign({key_map: 1, transform_mismatches: 1}, tr), run: matched},
    TransformMatchingTex: {kind: 'to', keep: 'replace', opts: Object.assign({key_map: 1, transform_mismatches: 1}, tr), run: matched},
    // ---- changing an object
    Animate: {kind: 'change', opts: {shift: 1, move_to: 1, scale: 1, stretch: 1, rotate: 1, about: 1, scale_about: 1, color: 1, fill: 1, fill_opacity: 1, stroke: 1, stroke_width: 1, opacity: 1, path_arc: 1, lag_ratio: 1}, run: x => each(x, (it, u) => [changed(x, it, u)])},
    FadeToColor: {kind: 'change', opts: {color: 1, lag_ratio: 1}, run: x => { const c = x.need('color'); return each(x, (it, u) => [tinted(it, c, u)]); }},
    ScaleInPlace: {kind: 'change', opts: {scale_factor: 1}, run: x => { const c = mid(x.bb()), k = lerp(1, x.num('scale_factor', 1), x.e); return x.items.map(it => moved(it, about(c[0], c[1], scaling(k)))); }},
    Rotate: {kind: 'change', opts: {angle: 1, about: 1, about_edge: 1, axis: 1}, run: x => turned(x, x.num('angle', 180) * RAD * x.e)},
    Rotating: {kind: 'change', time: 5, ease: 'linear', opts: {angle: 1, about: 1, about_edge: 1, axis: 1}, run: x => turned(x, x.num('angle', 360) * RAD * x.e)},
    ApplyMatrix: {kind: 'change', time: 3, opts: {matrix: 1, about: 1, path_arc: 1, lag_ratio: 1}, run: x => { const v = nums(x.need('matrix')), c = x.origin(); if (v.length !== 4 || v.some(isNaN)) throw new Error('matrix= takes four numbers, row by row'); const M = about(c[0], c[1], [v[0], -v[2], -v[1], v[3], 0, 0]); return each(x, (it, u) => [moved(it, M.map((q, i) => lerp(ID[i], q, u)))]); }},
    ApplyPointwiseFunction: {kind: 'change', time: 3, opts: {x: 1, y: 1, about: 1}, run: x => { const F = x.keep('F', () => [real(x.need('x'), ['x', 'y']), real(x.need('y'), ['x', 'y'])]); return pointwise(x, (a, b) => [lerp(a, F[0](a, b), x.e), lerp(b, F[1](a, b), x.e)]); }},
    ApplyPointwiseFunctionToCenter: {kind: 'change', opts: {x: 1, y: 1, about: 1}, run: x => { const F = x.keep('F', () => [real(x.need('x'), ['x', 'y']), real(x.need('y'), ['x', 'y'])]), c = mid(x.bb()), o = x.o.about ? x.point(x.o.about) : [x.w / 2, x.h / 2], U = 10 * x.S, a = (c[0] - o[0]) / U, b = -(c[1] - o[1]) / U; return x.items.map(it => moved(it, move((F[0](a, b) - a) * U * x.e, -(F[1](a, b) - b) * U * x.e))); }},
    ApplyComplexFunction: {kind: 'change', time: 3, opts: {f: 1, about: 1}, run: x => { const f = complexOf(x, 'f'); return pointwise(x, (a, b) => { const r = f([[a, b], [1, 0]]); return [lerp(a, r[0], x.e), lerp(b, r[1], x.e)]; }); }},
    SaveState: {kind: 'change', time: 0, opts: {}, run: x => { x.save(x.items); return x.items; }},
    Restore: {kind: 'change', opts: {path_arc: 1, lag_ratio: 1}, run: x => { const w = x.saved(); return w.length === x.items.length ? toward(x, () => w) : x.keep('pairs', () => pairs(x.items, w)).flatMap(q => become(q, x.e, 0)); }, end: x => x.saved()},
    CyclicReplace: {kind: 'change', opts: {path_arc: 1}, run: cyc}, Swap: {kind: 'change', opts: {path_arc: 1}, run: cyc},
    // ---- movement
    Homotopy: {kind: 'change', time: 3, opts: {x: 1, y: 1, about: 1}, run: x => { const F = x.keep('F', () => [real(x.need('x'), ['x', 'y', 't']), real(x.need('y'), ['x', 'y', 't'])]); return pointwise(x, (a, b) => [F[0](a, b, x.e), F[1](a, b, x.e)]); }},
    ComplexHomotopy: {kind: 'change', time: 3, opts: {f: 1, about: 1}, run: x => { const f = complexOf(x, 'f'); return pointwise(x, (a, b) => f([[a, b], [x.e, 0]])); }},
    PhaseFlow: {kind: 'change', ease: 'linear', opts: {dx: 1, dy: 1, virtual_time: 1, about: 1}, run: x => flow(x, x.e)},
    MoveAlongPath: {kind: 'change', opts: {path: 1, turn: 1}, run: x => { const g = x.keep('path', () => { const its = x.other(x.need('path')); return {subs: its.filter(it => !it.raw).slice(0, 1).flatMap(it => flat(it).subs)}; }), q = pointAt(g, x.e), c = mid(x.bb()); return x.items.map(it => moved(it, mul(move(q.p[0] - c[0], q.p[1] - c[1]), yes(x.o.turn, false) ? about(c[0], c[1], turn(q.a)) : ID))); }},
    MaintainPositionRelativeTo: {kind: 'change', late: 1, opts: {to: 1}, run: x => { const id = x.need('to'), a = x.keep('from', () => mid(box(x.was(id)))), b = mid(box(x.other(id))); return x.items.map(it => moved(it, move(b[0] - a[0], b[1] - a[1]))); }},
    UpdateFromAlphaFunc: {kind: 'change', opts: {x: 1, y: 1, rotate: 1, scale: 1, opacity: 1, about: 1, each: 1}, run: x => driven(x, x.e)},
    // ---- pointing something out
    Indicate: {kind: 'change', ease: 'there_and_back', opts: {scale_factor: 1, color: 1}, run: x => { const c = mid(x.bb()), k = lerp(1, x.num('scale_factor', 1.2), x.e), M = about(c[0], c[1], scaling(k)); return x.items.map(it => tinted(moved(it, M), accent(x), x.e)); }},
    Wiggle: {kind: 'change', time: 2, ease: 'linear', opts: {scale_value: 1, rotation_angle: 1, n_wiggles: 1, about: 1}, run: x => { const c = x.o.about ? x.point(x.o.about) : mid(x.bb()), b = thereAndBack(x.a), M = mul(about(c[0], c[1], turn(x.num('rotation_angle', 3.6) * RAD * b * Math.sin(x.num('n_wiggles', 6) * Math.PI * x.a))), about(c[0], c[1], scaling(lerp(1, x.num('scale_value', 1.1), b)))); return x.items.map(it => moved(it, M)); }, end: x => x.items},
    ApplyWave: {kind: 'change', time: 2, opts: {direction: 1, amplitude: 1, time_width: 1, ripples: 1}, run: x => { const b = x.bb(), w = Math.max(1e-6, b[2] - b[0]), tw = x.num('time_width', 1), d = x.dir('direction', [0, 1]), A = x.num('amplitude', 2) * x.S, hi = lerp(0, 1 + tw, x.e), lo = hi - tw;
      const fine = x.keep('fine', () => x.items.map(it => it.raw ? null : refine(flat(it), 1.6 * x.S))), f = (p, q) => { const v = waveOf(x, ((p - b[0]) / w - lo) / (hi - lo)) * A; return [p + d[0] * v, q - d[1] * v]; };
      return x.items.map((it, i) => { if (it.raw) { const c = mid(gbox(flat(it))), q = f(c[0], c[1]); return moved(it, move(q[0] - c[0], q[1] - c[1])); } return set(shaped(it, mapG(fine[i], f)), {sw: wide(it)}); }); }, end: x => x.items},
    Blink: {kind: 'change', ease: 'linear', time: (n, o) => (+o.blinks || 1) * ((+o.time_on || .5) + (+o.time_off || .5)) + (yes(o.hide_at_end, false) ? 0 : +o.time_on || .5), opts: {time_on: 1, time_off: 1, blinks: 1, hide_at_end: 1},
      run: x => { const on = x.num('time_on', .5), off = x.num('time_off', .5), n = x.num('blinks', 1), t = x.a * (n * (on + off) + (yes(x.o.hide_at_end, false) ? 0 : on)); return t % (on + off) < on ? x.items : []; }, end: x => yes(x.o.hide_at_end, false) ? null : x.items},
    FocusOn: {kind: 'over', time: 2, opts: {opacity: 1, color: 1}, run: x => { const c = mid(x.bb()), r = (x.w + x.h) / 2 * (1 - x.e); return r < .05 ? [] : [{i: 2e6, n: [], o: 1, m: ID, g: {subs: [{p: ring(c[0], c[1], r), z: true}]}, f: x.o.color || '888888', fo: x.num('opacity', .2) * x.e, s: null, so: 0, sw: 0, r: 0}]; }},
    Flash: {kind: 'over', opts: {line_length: 1, num_lines: 1, flash_radius: 1, line_stroke_width: 1, color: 1, time_width: 1}, run: x => { const c = mid(x.bb()), n = Math.round(x.num('num_lines', 12)), r = x.num('flash_radius', Math.max(1, Math.hypot(x.bb()[2] - x.bb()[0], x.bb()[3] - x.bb()[1]) / 2 / x.S + 1)) * x.S, L = x.num('line_length', 2) * x.S, tw = x.num('time_width', 1), hi = lerp(0, 1 + tw, x.e), a = Math.max(0, hi - tw), b = Math.min(1, hi);
      if (x.e <= 0 || x.e >= 1 || b <= a) return []; const subs = []; for (let i = 0; i < n; i++) { const t = TAU * i / n, k = Math.cos(t), s = -Math.sin(t); subs.push({p: seg([c[0] + k * (r + L * a), c[1] + s * (r + L * a)], c[0] + k * (r + L * b), c[1] + s * (r + L * b)), z: false}); } return [line(x, {subs}, accent(x), x.num('line_stroke_width', .4))]; }},
    ShowPassingFlash: {kind: 'over', opts: {time_width: 1, color: 1, stroke_width: 1, lag_ratio: 1}, run: x => flashOf(x, x.num('time_width', .1))},
    ShowPassingFlashWithThinningStrokeWidth: {kind: 'over', opts: {time_width: 1, color: 1, stroke_width: 1, n_segments: 1}, run: x => { const n = Math.round(x.num('n_segments', 10)), out = [], it = x.items.find(q => q.s), w = x.num('stroke_width', it ? wide(it) / x.S : .5), tw = x.num('time_width', .1); for (let i = 1; i < n; i++) out.push(...flashOf(x, tw * (1 - i / (n - 1)) || 1e-3, w * i / (n - 1))); return out; }},
    Circumscribe: {kind: 'over', opts: {shape: 1, fade_in: 1, fade_out: 1, time_width: 1, buff: 1, color: 1, stroke_width: 1}, run: x => { const b = x.bb(), f = x.num('buff', 1) * x.S, c = mid(b), round = /^circle$/i.test(x.o.shape || ''), p = round ? ring(c[0], c[1], Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 + f) : rect([b[0] - f, b[1] - f, b[2] + f, b[3] + f]), g = {subs: [{p, z: true}]}, fi = yes(x.o.fade_in, false), fo = yes(x.o.fade_out, false), u = x.e, w = x.num('stroke_width', .45);
      if (u <= 0 || u >= 1) return []; const L = (q, o) => q.subs.length ? [line(x, q, accent(x), w, {o, join: 'round'})] : [];
      if (!fi && !fo) { const tw = x.num('time_width', .3), hi = lerp(0, 1 + tw, u); return L(partial(g, Math.max(0, hi - tw), Math.min(1, hi)), 1); }
      return u < .5 ? (fi ? L(g, 2 * u) : L(partial(g, 0, 2 * u), 1)) : fo ? L(g, 2 - 2 * u) : L(partial(g, 2 * u - 1, 1), 1); }},
    Broadcast: {kind: 'over', time: 3, opts: {focal_point: 1, n_mobs: 1, initial_opacity: 1, final_opacity: 1, initial_width: 1, lag_ratio: 1}, whole: 1, run: x => { const n = Math.round(x.num('n_mobs', 5)), lag = x.num('lag_ratio', .2), b = x.bb(), c = mid(b), p = x.o.focal_point ? x.point(x.o.focal_point) : c, w0 = x.num('initial_width', 0) * x.S / Math.max(1e-6, b[2] - b[0]), oi = x.num('initial_opacity', 1), of = x.num('final_opacity', 0), out = [];
      for (let i = 0; i < n; i++) { const v = clamp(x.a * (1 + (n - 1) * lag) - i * lag, 0, 1); if (v <= 0 || v >= 1) continue; const u = x.ease(v), k = Math.max(1e-4, lerp(w0, 1, u)), M = mul(move(p[0] - c[0], p[1] - c[1]), about(c[0], c[1], scaling(k))); x.items.forEach(it => out.push(set(faded(moved(it, M), lerp(oi, of, u)), {sw: (it.sw || 0) / k}))); } return out; }},
    // ---- numbers
    ChangeDecimalToValue: {kind: 'change', opts: {value: 1, edge: 1}, run: x => { const v = lerp(x.keep('v0', () => valueOf(x)), +x.need('value'), x.e); return withValue(numberItems(x, v), v); }},
    ChangingDecimal: {kind: 'change', opts: {f: 1, edge: 1}, run: x => { const v = x.keep('f', () => real(x.need('f'), ['t']))(x.e); return withValue(numberItems(x, v), v); }},
    // ---- running on by themselves
    AnimatedBoundary: {kind: 'always', over: 1, opts: {colors: 1, max_stroke_width: 1, cycle_rate: 1, back_and_forth: 1}, run: x => { const C = (x.o.colors || [accent(x), '7FA7D9', '1F3B63', '8A7F6A'].join(',')).split(',').map(s => s.trim()), t = x.T * x.num('cycle_rate', .5), n = C.length, i = Math.floor(t) % n, a = smooth(t % 1), w = x.num('max_stroke_width', .6), rev = yes(x.o.back_and_forth, true) && Math.floor(t) % 2 === 1;
      return x.items.filter(it => !it.raw).flatMap(it => { const out = []; if (t >= 1 && a < 1) out.push(line(x, flat(it), C[(i + n - 1) % n], w * (1 - a))); const g = partial(flat(it), rev ? 1 - a : 0, rev ? 1 : a); if (g.subs.length && a > 0) out.push(line(x, g, C[i], w)); return out; }); }},
    AlwaysRotate: {kind: 'always', opts: {rate: 1, about: 1}, run: x => turned(x, x.num('rate', 20) * RAD * x.T)},
    AlwaysShift: {kind: 'always', opts: {direction: 1, rate: 1}, run: x => { const d = x.dir('direction', [1, 0]), s = x.num('rate', 1) * x.S * x.T; return x.items.map(it => moved(it, move(d[0] * s, -d[1] * s))); }},
    UpdateFromFunc: {kind: 'always', opts: {x: 1, y: 1, rotate: 1, scale: 1, opacity: 1, about: 1, each: 1}, run: x => driven(x, x.T)},
    TracedPath: {kind: 'trace', time: 0, opts: {color: 1, stroke_width: 1, dissipating_time: 1}},
    // ---- on and off
    Add: {kind: 'intro', time: 0, opts: {}, run: x => x.items}, Remove: {kind: 'outro', time: 0, opts: {}, run: () => []}, Wait: {kind: 'wait', opts: {}},
  };
  const same = {ApplyMethod: 'Animate', MoveToTarget: 'Animate', ApplyFunction: 'Animate', SmoothedVectorizedHomotopy: 'Homotopy',
    always_rotate: 'AlwaysRotate', always_shift: 'AlwaysShift', always: 'UpdateFromFunc', f_always: 'UpdateFromFunc'};
  for (const n in same) EFFECTS[n] = EFFECTS[same[n]];
  for (const n in EFFECTS) { const d = EFFECTS[n]; if (!d.back) continue; // the same drawing backwards
    const f = EFFECTS[d.back]; d.time = f.time; d.ease = f.ease; d.lag = f.lag; d.opts = Object.assign({}, f.opts, d.opts); d.run = f.run; d.mirror = 1; }
  // what every \tcPlay takes besides its own options (LaTeX reads step, with, then; these arrive in opts)
  const COMMON = {time: 1, ease: 1, lag: 1, delay: 1, speed: 1, loop: 1, until: 1};
  const ALIAS = {run_time: 'time', rate_func: 'ease', arc: 'path_arc', mismatch: 'transform_mismatches', speedinfo: 'speed'};
  const optName = k => { k = String(k).trim().toLowerCase().replace(/[ -]+/g, '_'); return ALIAS[k] || k; };

  // ---------------------------------------------------------------- ChangeSpeed: speed={0:1, 0.3:0.2, 1:1}
  function speeds(text) {
    const v = String(text).split(',').map(q => q.split(':').map(Number)).filter(q => q.length === 2 && q.every(isFinite) && q[1] > 0).sort((a, b) => a[0] - b[0]);
    if (!v.length) throw new Error('speed= takes pairs such as {0:1, 0.3:0.2, 1:1}');
    if (v[0][0] > 0) v.unshift([0, 1]); if (v[v.length - 1][0] < 1) v.push([1, v[v.length - 1][1]]);
    const S = []; let t = 0; for (let i = 1; i < v.length; i++) { const d = v[i][0] - v[i - 1][0], T = 2 * d / (v[i][1] + v[i - 1][1]); S.push({t, T, p: v[i - 1][0], d, a: v[i - 1][1], b: v[i][1]}); t += T; }
    return {total: t, at: u => { const s = u * t, q = S.find(z => s <= z.t + z.T) || S[S.length - 1], w = clamp(q.T ? (s - q.t) / q.T : 1, 0, 1), y = q.T * (q.a * w + (q.b - q.a) * w * w / 2); return clamp(q.p + y, 0, 1); }};
  }

  // ---------------------------------------------------------------- a slide
  function scene(data) {
    const W = data.canvas[0], S = data.w / W, H = data.h, objs = {}, order = [];
    for (const o of data.objects) { const b = o.box, bx = [b[0] * S, H - (b[1] + b[3]) * S, (b[0] + b[2]) * S, H - b[1] * S];
      const all = itemsOf(o.layer, bx), items = all.filter(it => !it.n.some(n => /^@.$/.test(n))); // the spare digits of a \tcDecimal stay out
      objs[o.id] = {id: o.id, layer: o.layer, box: bx, items, hidden: !!o.hidden}; order.push(o.id); }
    const fail = (p, msg) => { throw new Error('step ' + p.step + ', ' + p.effect + (p.targets.length ? ' of ' + p.targets.join(', ') : '') + ': ' + msg); };
    const ref = r => { const s = String(r).trim(), i = s.indexOf('.'); return i < 0 ? {id: s, sym: null} : {id: s.slice(0, i), sym: s.slice(i + 1)}; };
    function pick(items, sym) { // the items a name stands for: a \tcSym, or a number or range of parts (eq.3, eq.2-4)
      if (!sym) return items; const m = items.filter(it => it.n.includes(sym)); if (m.length) return m;
      const r = sym.match(/^(\d+)(?:-(\d+))?$/); return r ? items.filter(it => it.i >= +r[1] - 1 && it.i <= +(r[2] || r[1]) - 1) : []; }
    const plays = data.plays.map((p, k) => {
      const D = EFFECTS[p.effect]; if (!D || !Object.prototype.hasOwnProperty.call(EFFECTS, p.effect)) fail(p, 'there is no such animation');
      const o = {}; for (const n in p.opts || {}) { const q = optName(n); if (!COMMON[q] && !(D.opts || NONE)[q]) fail(p, 'it has no option ' + n); o[q] = String(p.opts[n]).trim(); }
      const targets = p.targets.map(ref); if (!targets.length && D.kind !== 'wait') fail(p, 'it needs an object');
      for (const r of targets) { if (!objs[r.id]) fail(p, 'no object with id=' + r.id + ' on this slide'); if (r.sym && !pick(objs[r.id].items, r.sym).length) fail(p, 'nothing called ' + r.sym + ' in ' + r.id); }
      let to = null; if (D.kind === 'to') { if (!o.to) fail(p, 'it needs to='); to = ref(o.to); if (!objs[to.id]) fail(p, 'no object with id=' + to.id + ' on this slide'); if (to.sym && !pick(objs[to.id].items, to.sym).length) fail(p, 'nothing called ' + to.sym + ' in ' + to.id); }
      const count = targets.length ? pick(objs[targets[0].id].items, targets[0].sym).length : 0, val = (v, d) => typeof v === 'function' ? v(count, o) : v == null ? d : v, num = (n, d) => { if (o[n] == null || o[n] === '') return d; const v = +o[n]; if (!isFinite(v)) fail(p, n + '= takes a number'); return v; };
      let ease, sp = null; try { ease = easeOf(o.ease || D.ease || 'smooth'); if (o.speed) sp = speeds(o.speed); } catch (e) { fail(p, e.message); }
      const time = Math.max(0, num('time', val(D.time, 1))), lag = num('lag', 0), n = Math.max(1, targets.length), own = time * (1 + (n - 1) * lag);
      const forever = D.kind === 'always' || D.kind === 'trace' || (o.loop != null && o.loop !== 'false');
      return {k, step: p.step, when: p.when, effect: p.effect, D, o, targets, to, ease, sp, time, lag, own, total: D.kind === 'trace' || D.kind === 'always' ? 0 : own * (sp ? sp.total : 1), delay: num('delay', 0),
        lagRatio: num('lag_ratio', val(D.lag, 0)), forever, until: o.until ? +o.until : Infinity, memo: new Map(), name: p};
    });
    // when each play of a step starts
    const steps = Math.max(data.steps || 1, 1), line2 = {}; for (let s = 1; s <= steps; s++) line2[s] = [];
    { let last = null, end = 0; for (const p of plays) { if (!line2[p.step]) fail(p, 'the slide has only ' + steps + ' step' + (steps > 1 ? 's' : '') + ' (steps= on \\begin{tcslide})'); const L = line2[p.step], fresh = !L.length; if (fresh) { end = 0; last = null; }
      p.start = (p.when === 'then' ? end : p.when === 'with' && last ? last.start : 0) + p.delay; end = Math.max(end, p.start + (p.D.kind === 'always' ? 0 : p.total)); last = p; L.push(p); } }
    const duration = s => (line2[s] || []).reduce((m, p) => Math.max(m, p.start + p.total), 0);
    // before the first step: an object waits, unseen, for the play that brings it in
    const first = new Map(), seen = new Set();
    for (const id of order) first.set(id, {vis: !objs[id].hidden, items: objs[id].items});
    for (let s = 1; s <= steps; s++) for (const p of line2[s]) {
      const enter = r => { const key = r.id + (r.sym ? '.' + r.sym : ''); if (seen.has(key) || seen.has(r.id)) return; const q = first.get(r.id); if (r.sym) { const gone = new Set(pick(q.items, r.sym)); first.set(r.id, {vis: q.vis, items: q.items.filter(it => !gone.has(it))}); } else first.set(r.id, {vis: false, items: q.items}); };
      const mark = r => seen.add(r.id + (r.sym ? '.' + r.sym : ''));
      for (const r of p.targets) { if (p.D.kind === 'intro') enter(r); mark(r); }
      if (p.to) { enter(p.to); mark(p.to); } }
    const canon = (id, items) => { // the object as LaTeX set it is always the same list, so the PDF can use LaTeX's own
      const b = objs[id].items; return items.length === b.length && items.every((it, i) => it === b[i]) ? b : items; };
    const put = (st, id, sel, now) => { // the object with some of its items replaced
      const q = st.get(id); if (sel === q.items) { st.set(id, {vis: q.vis, items: canon(id, now), was: q.was}); return; }
      const gone = new Set(sel), out = []; let done = false; const from = now.length ? Math.min(...now.map(it => it.i)) : 0;
      for (const it of q.items) { if (!done && (gone.has(it) || it.i > from)) { out.push(...now); done = true; } if (!gone.has(it)) out.push(it); } if (!done) out.push(...now);
      st.set(id, {vis: q.vis, items: canon(id, out)}); };
    function context(p, st, before, r, index, items, extra) {
      const memo = (key, f) => { const k = index + ':' + key; let m = p.memo.get(k); if (!m || m.items !== items) { m = {items, v: f()}; p.memo.set(k, m); } return m.v; };
      const o = p.o, x = {o, id: r.id, layer: objs[r.id].layer, box: objs[r.id].box, S, w: data.w, h: H, items, index, accent: data.accent || 'D55181', ease: p.ease, arc: p.D.arc, keep: memo,
        num: (n, d) => { if (o[n] == null || o[n] === '') return d; const v = +o[n]; if (!isFinite(v)) fail(p, n + '= takes a number'); return v; },
        need: n => { if (o[n] == null || o[n] === '') fail(p, 'it needs ' + n + '='); return o[n]; },
        bb: () => memo('box', () => box(items)),
        dir: (n, d) => { const v = o[n] == null ? d : way(o[n]) || nums(o[n]); if (v.length < 2 || v.some(isNaN)) fail(p, n + '= takes a direction (up, left, ..) or x,y'); const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; },
        vec: (n, d) => { if (o[n] == null) return d; const w = way(o[n]), v = w ? w.map(q => 10 * q) : nums(o[n]); if (v.length < 2 || v.some(isNaN)) fail(p, n + '= takes x,y in mm, or a direction'); return [v[0] * S, -v[1] * S]; },
        point: v => { const q = nums(v); if (q.length === 2 && !q.some(isNaN)) return [q[0] * S, H - q[1] * S]; const a = String(v).match(/^(.*?)\.(north west|north east|south west|south east|north|south|west|east|center)$/), t = ref(a ? a[1] : v); if (!objs[t.id]) fail(p, 'no point or object ' + v); const b = box(pick(before(t.id), t.sym)); return a ? corner(b, way(a[2])) : mid(b); },
        edge: v => { const w = way(v); if (!w) fail(p, 'no edge called ' + v); return corner(memo('box', () => box(items)), w); },
        origin: () => o.about ? x.point(o.about) : memo('mid', () => mid(box(items))),
        other: v => { const t = ref(v); if (!objs[t.id]) fail(p, 'no object with id=' + t.id); const q = st.get(t.id); return pick(q.items, t.sym); }, was: v => { const t = ref(v); return pick(before(t.id), t.sym); },
        save: its => saved.set(r.id + '.' + (r.sym || ''), its), saved: () => saved.get(r.id + '.' + (r.sym || '')) || pick(objs[r.id].items, r.sym),
        map: () => { const m = {}; if (o.key_map) o.key_map.split(',').forEach(q => { const [a, b] = q.split(/=|:/).map(s => s.trim()); if (a && b) m[a] = b; }); return m; }};
      return Object.assign(x, extra); }
    const corner = (b, w) => [w[0] < 0 ? b[0] : w[0] > 0 ? b[2] : (b[0] + b[2]) / 2, w[1] > 0 ? b[1] : w[1] < 0 ? b[3] : (b[1] + b[3]) / 2];
    const saved = new Map();
    // one play at t seconds into its step; over collects what is drawn on top
    function apply(p, t, st, over, T) {
      const D = p.D; if (D.kind === 'wait' || D.kind === 'trace') return;
      const snap = new Map(st), before = id => { const q = snap.get(id); return q.items.length ? q.items : objs[id].items; };
      const cyclic = T != null, A = cyclic ? (p.time ? (T / p.time) % 1 : 0) : p.total > 0 ? clamp((t - p.start) / p.total, 0, 1) : t >= p.start ? 1 : 0, L = p.sp ? p.sp.at(A) : A;
      if (!cyclic && t < p.start) return;
      const group = p.targets.map(r => pick(snap.get(r.id).items, r.sym));
      p.targets.forEach((r, index) => {
        const a = cyclic || D.kind === 'always' ? A : p.own > 0 ? clamp((L * p.own - index * p.lag * p.time) / (p.time || 1e-9), 0, 1) : A;
        const cur = st.get(r.id), base = objs[r.id].items; let items = pick(cur.items, r.sym);
        if (D.kind === 'intro') { if (a <= 0 && p.total > 0) { if (!r.sym) st.set(r.id, {vis: false, items: cur.items}); return; } if (!items.length) items = pick(base, r.sym); }
        if (!items.length && D.kind !== 'to') return;
        if (D.kind === 'over' || D.over) { const x = context(p, st, before, r, index, items, prog(p, a, group, T)); over.push(...D.run(x)); return; }
        if (a <= 0 && D.kind !== 'always' && !cyclic) { return; }
        const extra = prog(p, a, group, T);
        if (D.kind === 'to') {
          const tq = st.get(p.to.id), tb = pick(tq.items.length ? tq.items : objs[p.to.id].items, p.to.sym), last = index === p.targets.length - 1;
          extra.to = tb;
          if (a >= 1) { if (D.keep === 'become') { if (r.sym) put(st, r.id, items, tb); else st.set(r.id, {vis: true, items: tb}); }
            else { if (D.keep === 'replace') { if (r.sym) put(st, r.id, items, []); else st.set(r.id, {vis: false, items: cur.items}); } if (last) { if (p.to.sym) { const q = st.get(p.to.id), miss = tb.filter(it => !q.items.includes(it)); if (miss.length) put(st, p.to.id, [], miss); st.set(p.to.id, {vis: true, items: st.get(p.to.id).items}); } else st.set(p.to.id, {vis: true, items: tq.items}); } } return; }
          const now = D.run(context(p, st, before, r, index, items, extra));
          if (D.keep === 'copy') { over.push(...now); return; }
          if (r.sym) put(st, r.id, items, now); else st.set(r.id, {vis: true, items: now}); return; }
        const x = context(p, st, before, r, index, items, extra); let now;
        if (D.kind === 'outro' && a >= 1) now = [];
        else if (!cyclic && a >= 1 && D.kind !== 'always') now = D.end ? D.end(x) : D.kind === 'intro' ? items : Math.abs(p.ease(1)) < 1e-9 ? items : D.run(x);
        else now = D.run(x);
        if (D.kind === 'intro' && !r.sym) st.set(r.id, {vis: true, items: cur.items});
        if (D.kind === 'intro' && r.sym && !pick(cur.items, r.sym).length) items = [];
        if (now === null || (D.kind === 'outro' && a >= 1 && !r.sym)) { st.set(r.id, {vis: false, items: cur.items}); return; }
        put(st, r.id, items, now); });
    }
    function prog(p, a, group, T) { // how far on, for the whole and for each of its parts
      const D = p.D, m = D.mirror ? 1 - a : a, ratio = p.lagRatio, flip = D.mirror && p.o.reverse === 'false';
      return {a: m, e: p.ease(m), T: T || 0, group, sub: (i, n) => { if (!ratio || n < 2) return p.ease(m); if (flip) i = n - 1 - i; return p.ease(clamp(m * (1 + (n - 1) * ratio) - i * ratio, 0, 1)); }}; }
    const ends = [first];
    function after(s) { // the objects once the plays of steps 1 to s are over
      for (let k = ends.length; k <= s; k++) { const st = new Map(ends[k - 1]); if (k === 1) saved.clear(); run(st, k, Infinity, []); ends.push(st); } return ends[s]; }
    function run(st, s, t, over) { const L = (line2[s] || []).filter(p => !p.forever); for (const p of L) if (!p.D.late) apply(p, t, st, over); for (const p of L) if (p.D.late) apply(p, t, st, over); }
    const rolling = s => plays.filter(p => p.forever && p.step <= s && s <= p.until);
    // where a traced object has been (60 points a step, joined by a smooth curve), and where it is
    const trails = new Map();
    function trail(p, s, t) {
      const pts = [], r = p.targets[0], now = (k, u) => { const st = new Map(after(k - 1)); run(st, k, u, []); const q = st.get(r.id), its = pick(q.items, r.sym); return q.vis && its.length ? mid(box(its)) : null; };
      for (let k = p.step; k <= s; k++) { const key = p.k + ':' + k, D = duration(k); if (!trails.has(key)) { const L = []; for (let i = 0; i <= 60; i++) L.push([D * i / 60, now(k, D * i / 60)]); trails.set(key, L); }
        for (const [u, q] of trails.get(key)) if (q && (k < s || u < t)) pts.push([k, u, q]); }
      const here = now(s, t); if (here) pts.push([s, t, here]);
      const keep = +p.o.dissipating_time, Q = keep ? pts.filter(q => q[0] === s && q[1] >= t - keep) : pts, line = []; for (const q of Q) { const z = line[line.length - 1]; if (!z || Math.hypot(z[0] - q[2][0], z[1] - q[2][1]) > .02) line.push(q[2]); }
      if (line.length < 2) return []; const o = [...line[0]], q = i => line[clamp(i, 0, line.length - 1)];
      for (let i = 1; i < line.length; i++) o.push(q(i - 1)[0] + (q(i)[0] - q(i - 2)[0]) / 6, q(i - 1)[1] + (q(i)[1] - q(i - 2)[1]) / 6, q(i)[0] - (q(i + 1)[0] - q(i - 1)[0]) / 6, q(i)[1] - (q(i + 1)[1] - q(i - 1)[1]) / 6, q(i)[0], q(i)[1]);
      return [{i: 3e6, n: [], o: 1, m: ID, g: {subs: [{p: o, z: false}]}, f: null, fo: 0, s: p.o.color || data.accent || 'D55181', so: 1, sw: (+p.o.stroke_width || .35) * S, r: 0, cap: 'round', join: 'round'}]; }
    function moment(s, t, clock) {
      const st = new Map(after(s - 1)), over = [], R = rolling(s), T = p => Math.max(0, clock ? clock(p.k) : 0);
      if (s > 1) for (const p of R) if (p.step < s && p.D.kind !== 'trace') apply(p, t, st, over, T(p));
      run(st, s, t, over);
      for (const p of R) if (p.step === s && p.D.kind !== 'trace') apply(p, t, st, over, T(p));
      const under = R.filter(p => p.D.kind === 'trace' && (p.step < s || t >= p.start)).flatMap(p => trail(p, s, t));
      return {st, over, under}; }
    function frame(s, t, clock) { const m = moment(s, t, clock), out = [...m.under]; for (const id of order) { const q = m.st.get(id); if (q.vis) for (const it of q.items) out.push(it); } out.push(...m.over); return out; }
    return {duration, frame, steps, plays, order, moment, running: s => rolling(s).some(p => p.D.kind !== 'trace'), base: id => objs[id].items,
      starts: s => plays.filter(p => p.step === s && p.forever).map(p => [p.k, p.start]), state: s => Object.fromEntries(after(s)), plain: s => duration(s) === 0};
  }

  // ---------------------------------------------------------------- drawing
  const M3 = m => 'matrix(' + m.map((v, i) => i < 4 ? Math.round(v * 1e5) / 1e5 : Math.round(v * 1e3) / 1e3).join(' ') + ')';
  function attrs(it) {
    const a = {d: pathOf(it.g)}; if (!isId(it.m)) a.transform = M3(it.m);
    if (it.f && it.fo * it.o > 0) { a.fill = '#' + it.f; const o = it.fo * it.o; if (o < .9995) a['fill-opacity'] = o.toFixed(3); if (it.r) a['fill-rule'] = 'evenodd'; } else a.fill = 'none';
    if (it.s && it.so * it.o > 0 && it.sw > 0) { a.stroke = '#' + it.s; a['stroke-width'] = +it.sw.toFixed(4); const o = it.so * it.o; if (o < .9995) a['stroke-opacity'] = o.toFixed(3);
      if (it.cap) a['stroke-linecap'] = it.cap; if (it.join) a['stroke-linejoin'] = it.join; if (it.ml) a['stroke-miterlimit'] = it.ml; if (it.dash) a['stroke-dasharray'] = it.dash.join(' '); if (it.off) a['stroke-dashoffset'] = it.off; }
    return a; }
  const shows = it => it.o > 0 && (it.raw || it.g.subs.length > 0);
  const b64 = s => typeof Buffer === 'function' ? Buffer.from(s, 'utf8').toString('base64') : btoa(unescape(encodeURIComponent(s)));
  const pics = new Map(), picture = raw => { let u = pics.get(raw); if (!u) { u = 'data:image/svg+xml;base64,' + b64(raw); pics.set(raw, u); } return u; };
  // a frame as SVG text (the PDF's stills); a raw piece is put in as nested SVG, its ids made its own
  let rawN = 0;
  function svg(items, w, h) {
    const body = items.filter(shows).map(it => { if (it.raw) { const k = 'r' + (++rawN) + '-'; const t = it.raw.replace(/\bid="/g, 'id="' + k).replace(/url\(#/g, 'url(#' + k).replace(/href="#/g, 'href="#' + k); return `<g transform="${M3(it.m)}" opacity="${it.o.toFixed(3)}">${t.replace('<svg ', `<svg width="${w}" height="${h}" `)}</g>`; }
      const a = attrs(it); return '<path ' + Object.keys(a).map(k => `${k}="${a[k]}"`).join(' ') + '/>'; }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}pt" height="${h}pt" viewBox="0 0 ${w} ${h}">${body}</svg>`; }

  const api = {EASES, EFFECTS, COMMON, easeOf, formula: real, geom, partial, itemsOf, match, glide, scene, svg, attrs, box, optName, thereAndBack};
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TeXCastPlay = api;
  if (typeof document === 'undefined') return;

  // ================================================================ in the browser
  const NS = 'http://www.w3.org/2000/svg', XL = 'http://www.w3.org/1999/xlink';
  const TC = root.TeXCast = root.TeXCast || {}, html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quiet = () => reduced || html.classList.contains('tc-static');
  function canvas(w, h, cls) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.pool = []; return s; }
  // put a frame into an <svg>, keeping its elements from frame to frame and writing only what changed
  function render(el, items, w, h) {
    let n = 0;
    for (const it of items) { if (!shows(it)) continue; const tag = it.raw ? 'image' : 'path'; let q = el.pool[n];
      if (!q || q.tag !== tag) { const node = document.createElementNS(NS, tag), nq = {tag, node, a: {}}; if (q) { el.replaceChild(node, q.node); } else el.appendChild(node); el.pool[n] = q = nq; if (it.raw) { node.setAttribute('width', w); node.setAttribute('height', h); } }
      const a = it.raw ? {href: picture(it.raw), transform: M3(it.m), opacity: it.o.toFixed(3)} : attrs(it);
      for (const k in a) if (q.a[k] !== a[k]) { q.node.setAttribute(k, a[k]); if (k === 'href') q.node.setAttributeNS(XL, 'xlink:href', a[k]); }
      for (const k in q.a) if (!(k in a)) q.node.removeAttribute(k);
      q.a = a; if (q.off) { q.node.style.display = ''; q.off = false; } n++; }
    for (; n < el.pool.length; n++) if (!el.pool[n].off) { el.pool[n].node.style.display = 'none'; el.pool[n].off = true; }
  }
  // ---- \tcPlay: a slide's plays run when the deck steps on, and backwards when it steps back
  function stage(el) {
    if (el._tcp !== undefined) return el._tcp;
    const src = el.querySelector('script.tc-plays'); if (!src) return el._tcp = null;
    const data = JSON.parse(src.textContent), sc = scene(data), pic = canvas(data.w, data.h, 'tc-play'), S = {sc, data, el: pic, step: 1, t: 0, raf: 0, since: {}, busy: false};
    el.insertBefore(pic, el.querySelector('.tc-links,.tc-text'));
    return el._tcp = S; }
  const draw = S => { try { const now = performance.now(), run = !quiet(); render(S.el, S.sc.frame(S.step, S.t, run ? k => S.since[k] == null ? 0 : (now - S.since[k]) / 1000 : null), S.data.w, S.data.h); } catch (e) { console.error('TeXCast play:', e.message); } };
  function start(S, step, how) { // how: 1 forward, -1 back from the step after, 0 at once
    cancelAnimationFrame(S.raf); S.raf = 0; const begun = performance.now(), live = !quiet();
    let now0 = null; const sec = now => { if (now == null) return 0; if (now0 == null) now0 = now; return (now - now0) / 1000; }; // from the first frame: its clock can lag the page's
    if (how < 0) { // undo the plays of the step being left
      const from = step + 1, D = S.sc.duration(from), T = Math.min(D, 1.2); S.step = from;
      if (!D) { settle(S, step); return; }
      const f = now => { const u = Math.min(1, sec(now) / T); S.t = D * (1 - u); S.busy = u < 1; if (u < 1) { draw(S); S.raf = requestAnimationFrame(f); } else settle(S, step); };
      f(); return; }
    S.step = step; const D = S.sc.duration(step);
    if (!how) { settle(S, step); return; }
    for (const [k, at] of S.sc.starts(step)) S.since[k] = begun + 1000 * at;
    const f = now => { S.t = sec(now); S.busy = S.t < D; draw(S); S.raf = S.busy || (live && S.sc.running(step)) ? requestAnimationFrame(f) : 0; };
    f(); }
  function settle(S, step) { // a step as it is once its plays are over; what runs on by itself runs on
    S.step = step; S.t = Infinity; S.busy = false; const now = performance.now();
    for (let s = 1; s <= step; s++) for (const [k] of S.sc.starts(s)) if (S.since[k] == null) S.since[k] = now;
    draw(S); if (!quiet() && S.sc.running(step)) { const f = () => { draw(S); S.raf = requestAnimationFrame(f); }; S.raf = requestAnimationFrame(f); } }
  const slides = () => [...document.querySelectorAll('.slide')];
  addEventListener('texcast:show', ev => {
    const d = ev.detail, all = slides(), el = all[d.slide], from = d.from || {}, moved = from.slide !== d.slide;
    all.forEach((q, i) => { if (i !== d.slide && q._tcp) { cancelAnimationFrame(q._tcp.raf); q._tcp.raf = 0; q._tcp.busy = false; } });
    const S = el && stage(el); if (!S) return;
    if (moved || !S.begun) { S.since = {}; }
    const k = S.begun && !moved ? d.step - from.step : 0; const first = !S.begun; S.begun = true;
    if (d.instant || quiet()) start(S, d.step, 0);
    else if (moved || first) start(S, d.step, d.step === 1 && (first || d.slide >= from.slide) ? 1 : 0);
    else if (k === 1) start(S, d.step, 1); else if (k === -1) start(S, d.step, -1); else start(S, d.step, 0); });
  // ---- symbol morphs, for the player's glides between the versions of one object
  const cache = new WeakMap();
  function layerOf(el, id) { let all = cache.get(el); if (!all) { const s = el.querySelector('script.tc-morphparts'); all = s ? JSON.parse(s.textContent) : {}; for (const k in all) { const q = all[k], S = q.w / q.canvas[0], b = q.box; q.items = itemsOf(q, [b[0] * S, q.h - (b[1] + b[3]) * S, (b[0] + b[2]) * S, q.h - b[1] * S]); } cache.set(el, all); } return all[id]; }
  // {frame(e)} drawing in box the glide from version a (on slide ea) to b (on eb), or null when either has no parts
  function morph(ea, a, eb, b, box) {
    const p = layerOf(ea, a.version), q = layerOf(eb, b.version); if (!p || !q) return null;
    const m = match(p.items, q.items), pic = canvas(q.w, q.h, 'tc-play'), arc = b.arc == null && a.arc == null ? null : +(b.arc == null ? a.arc : b.arc) * RAD; box.appendChild(pic);
    return {frame: e => render(pic, glide(m, e, arc), q.w, q.h), end: () => pic.remove()}; }
  api.morph = morph;
  /* For add-ons: how long the plays of a step take, and whether one is playing. */
  api.time = (i, step) => { const S = stage(slides()[i]); return S ? S.sc.duration(step) : 0; };
  /* and a step from its beginning again, for a deck that starts over (guide.js) */
  api.begin = (i, step) => { const S = stage(slides()[i]); if (!S) return; S.begun = true; S.since = {}; start(S, step, quiet() ? 0 : 1); };
  api.busy = () => slides().some(q => q._tcp && q._tcp.busy);
  TC.play = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
