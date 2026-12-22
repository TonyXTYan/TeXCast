/* The figures of the stress test's deck (stress.tex). Part of TeXCast. LPPL 1.3c or later (see LICENSE).

   hole: what a camera sees of a spinning black hole with a disc of rings around it, with one light ray traced back through curved
   spacetime for each pixel. params: time (M), lines (rays from top to bottom; 16/9 as many across), by (graphics: a WebGL 2 shader;
   processor: the same sums in JavaScript). A ray is a null geodesic of Kerr's metric, exact, in ingoing Kerr-Schild coordinates:
     H = g^ab p_a p_b / 2,   g^ab = eta^ab - f l^a l^b,   f = 2 r^3 / (r^4 + a^2 z^2),
   followed back in time by fourth-order Runge-Kutta steps. The spin is a = 0.9. The camera is at rest, 40 M away and 8 degrees above the disc.
   The disc is thin and lies in the plane z = 0, from the last stable orbit, 2.32 M, to 15 M. Its gas moves on circular orbits, and the
   shift between its light and the camera's sets its colour and brightness, so the side that comes nearer is brighter and bluer. The
   temperature falls off as in a thin disc. The rings, the streaks and the stars are made up. Units: G = c = 1, mass M = 1. */
(() => {
  'use strict';
  const {abs, acos, cos, exp, floor, hypot, log, max, min, pow, round, sin, sqrt} = Math;   // by name: a still is drawn in a sandbox, where looking up Math is slow
  const A = .9, A2 = A * A, CAM = 40, UP = 8 * Math.PI / 180, OPEN = .3, STEPS = 160, OUT = 60, HOLE = 1.52, INNER = 2.3209, OUTER = 15, TURN = 60, STEP = .2, NEAR = 1.35;
  // HOLE is between the horizon, 1.436, and the innermost light orbit, 1.558: light that comes in this far does not get out again

  // ---------------------------------------------------------------- the rays, in JavaScript
  // y = x, y, z, t, p_x, p_y, p_z, for a ray of energy 1; d gets dy/dlambda; returns r
  function slope(y, d) {
    const X = y[0], Y = y[1], Z = y[2], px = y[4], py = y[5], pz = y[6], b = X * X + Y * Y + Z * Z - A2;
    const r2 = (b + sqrt(b * b + 4 * A2 * Z * Z)) / 2, r = sqrt(r2), D = r2 + A2, q = A2 * Z / r2, S = r2 + q * Z, f = 2 * r / S;   // S is Sigma
    const lx = (r * X + A * Y) / D, ly = (r * Y - A * X) / D, lz = Z / r, lp = lx * px + ly * py + lz * pz, L = 1 + lp, fL = f * L;
    d[0] = px - fL * lx; d[1] = py - fL * ly; d[2] = pz - fL * lz; d[3] = 1 + fL;
    const c = X * px + Y * py, k = c / D - 2 * r * (lp - lz * pz) / D - lz * pz / r;                    // d(l.p)/dr
    const u = 1 / (r * S), rx = r2 * X * u, ry = r2 * Y * u, rz = (r2 + A2) * Z * u;                    // grad r
    const g = f / r - f / S * (2 * r - 2 * q * Z / r), h = L * (g * L / 2 + f * k);                     // what goes with grad r
    d[4] = h * rx + fL * (r * px - A * py) / D; d[5] = h * ry + fL * (r * py + A * px) / D; d[6] = h * rz + fL * pz / r - L * L * f / S * q;
    return r; }
  const k1 = new Float64Array(7), k2 = new Float64Array(7), k3 = new Float64Array(7), k4 = new Float64Array(7), z = new Float64Array(7), was = new Float64Array(7), slow = new Float64Array(7);
  const energy = y => { slope(y, z); return (z[0] * y[4] + z[1] * y[5] + z[2] * y[6] - z[3]) / 2; };     // 2 H = p . dH/dp, and 0 for light
  // follows y back in time until it leaves (true) or falls in (false); hit(x, y, t) hears where it goes through the plane of the disc, and ends it with true
  function trace(y, hit, steps = STEPS) {
    let h = 0; const n = y.length;
    for (let i = 0; i < steps; i++) {
      const r = slope(y, k1);
      if (i && hit && was[2] * y[2] < 0) { // between the last two points: a cubic through both, with their slopes
        let s = was[2] / (was[2] - y[2]); const at = (j, s) => { const u = 1 - s; return u * u * ((1 + 2 * s) * was[j] + s * h * slow[j]) + s * s * ((3 - 2 * s) * y[j] - u * h * k1[j]); };
        for (let m = 0; m < 3; m++) { const u = 1 - s, dz = 6 * s * u * (y[2] - was[2]) + h * (u * (1 - 3 * s) * slow[2] + s * (3 * s - 2) * k1[2]); s = max(0, min(1, s - at(2, s) / dz)); }
        if (hit(at(0, s), at(1, s), at(3, s))) return false; }
      if (r < HOLE) return false; if (r > OUT && y[0] * y[4] + y[1] * y[5] + y[2] * y[6] < 0) return true;
      for (let j = 0; j < n; j++) { was[j] = y[j]; slow[j] = k1[j]; } h = -STEP * (r - NEAR);
      for (let j = 0; j < n; j++) z[j] = y[j] + h / 2 * k1[j]; slope(z, k2);
      for (let j = 0; j < n; j++) z[j] = y[j] + h / 2 * k2[j]; slope(z, k3);
      for (let j = 0; j < n; j++) z[j] = y[j] + h * k3[j]; slope(z, k4);
      for (let j = 0; j < n; j++) y[j] += h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); }
    return false; }

  // the camera: its place, and the covectors of its own time, sight line, right and up, square to each other in Kerr's metric
  const EYE = [CAM * cos(UP), 0, CAM * sin(UP)], FRAME = (() => {
    const r2 = (b => (b + sqrt(b * b + 4 * A2 * EYE[2] ** 2)) / 2)(EYE[0] ** 2 + EYE[2] ** 2 - A2), r = sqrt(r2), f = 2 * r * r2 / (r2 * r2 + A2 * EYE[2] ** 2), l = [r * EYE[0] / (r2 + A2), -A * EYE[0] / (r2 + A2), EYE[2] / r, 1];
    const low = v => { const s = f * (v[0] * l[0] + v[1] * l[1] + v[2] * l[2] + v[3]); return [v[0] + s * l[0], v[1] + s * l[1], v[2] + s * l[2], -v[3] + s]; }, dot = (v, w) => { const q = low(w); return v[0] * q[0] + v[1] * q[1] + v[2] * q[2] + v[3] * q[3]; };
    const out = []; for (const v of [[0, 0, 0, 1], [-cos(UP), 0, -sin(UP), 0], [0, 1, 0, 0], [-sin(UP), 0, cos(UP), 0]]) { let w = v; out.forEach((e, i) => { const c = dot(v, e) * (i ? -1 : 1); w = w.map((x, j) => x + c * e[j]); }); const n = sqrt(abs(dot(w, w))); out.push(w.map(x => x / n)); }
    return out.map(low); })();
  const ray = new Float64Array(7); let shift = 0;
  function aim(sx, sy, time) { // the ray through sx, sy (-1..1 from bottom to top) of the picture, scaled to energy 1; shift is its energy at the camera
    const n = sqrt(1 + OPEN * OPEN * (sx * sx + sy * sy)), p = i => FRAME[0][i] - (FRAME[1][i] + OPEN * sx * FRAME[2][i] + OPEN * sy * FRAME[3][i]) / n, E = -p(3);
    ray[0] = EYE[0]; ray[1] = EYE[1]; ray[2] = EYE[2]; ray[3] = time; for (let i = 0; i < 3; i++) ray[4 + i] = p(i) / E; shift = 1 / E; return ray; }

  const step = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const streaks = (p, l) => .3 * sin(2 * p + 9 * l) + .25 * sin(5 * p - 17 * l + 2) + .2 * sin(9 * p + 31 * l + 4) + .15 * sin(16 * p + 60 * l);
  // the disc's light at x, y and time t for a ray of angular momentum L: c gets red, green, blue and how much it covers
  function disc(x, y, t, L, seen, c) {
    const r = sqrt(max(0, x * x + y * y - A2)); if (!(r > INNER && r < OUTER)) return false;
    const w = 1 / (r * sqrt(r)), turn = w / (1 + A * w), g = seen * sqrt(1 - 3 / r + 2 * A * w) / ((1 + A * w) * (1 - turn * L)), l = log(r), phi = Math.atan2(y, x);
    // the streaks are wound up by the flow, so two sets take turns, each starting again when it does not show
    const a = t / TURN - floor(t / TURN), b = a + .5 - floor(a + .5), s = mix(streaks(phi - turn * TURN * (b - .5), l + 7), streaks(phi - turn * TURN * (a - .5), l), 1 - abs(2 * a - 1));
    const rings = .55 + .2 * sin(21 * l) + .15 * sin(47 * l + 1.3) + .1 * sin(83 * l + .4), edge = step(INNER, 2.7, r) * (1 - step(10, OUTER, r));
    const heat = g * pow(INNER / r, .75) * pow(1 - sqrt(INNER / r), .25) / .488, power = 3.2 * pow(heat, 2.4) * rings * (1 + .8 * s);
    const lo = step(.2, .75, heat), mid = step(.7, 1.15, heat), hi = step(1.1, 1.8, heat);
    c[0] = power * mix(1, .72, hi); c[1] = power * mix(mix(mix(.22, .5, lo), .84, mid), .86, hi); c[2] = power * mix(mix(mix(.03, .16, lo), .62, mid), 1.1, hi); c[3] = edge * min(.96, .45 + .7 * rings); return true; }
  const hash = (a, b, c) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
  function sky(x, y, z, c) { // stars in the cells of a cube around everything, and a pale band
    const ax = abs(x), ay = abs(y), az = abs(z), m = max(ax, ay, az), face = m === ax ? x > 0 ? 0 : 1 : m === ay ? y > 0 ? 2 : 3 : z > 0 ? 4 : 5;
    const u = ((face < 2 ? y : x) / m + 1) * 24, v = ((face < 4 ? z : y) / m + 1) * 24, i = floor(u), j = floor(v), h = hash(i + 1, j + 1, face + 1);
    const du = u - i - .2 - .6 * (h & 255) / 255, dv = v - j - .2 - .6 * (h >>> 8 & 255) / 255, b = (h >>> 16 & 255) / 255, star = b > .55 ? exp(-(du * du + dv * dv) * 160) * (b - .5) * 2.4 : 0, tint = (h >>> 24 & 255) / 255;
    const s = .5 * x + .35 * y + .79 * z, band = exp(-14 * s * s) * (1 + .4 * sin(7 * x + 3 * y) + .3 * sin(13 * y - 9 * x + 1));
    c[0] = .012 + .05 * band + star * mix(1, .7, tint); c[1] = .018 + .055 * band + star * .85; c[2] = .04 + .1 * band + star * mix(.7, 1.1, tint); }
  const C = new Float64Array(4);
  function pixels(time, w, h) { // the whole picture, four bytes a pixel, top line first
    const out = new Uint8ClampedArray(4 * w * h); let at = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++, at += 4) {
      const y = aim((2 * i + 1 - w) / h, (h - 2 * j - 1) / h, time), L = y[0] * y[5] - y[1] * y[4], seen = shift; let R = 0, G = 0, B = 0, through = 1;
      const add = a => { R += through * a * C[0]; G += through * a * C[1]; B += through * a * C[2]; through *= 1 - a; };
      if (trace(y, (x, yy, t) => { if (disc(x, yy, t, L, seen, C)) add(C[3]); return through < .02; })) { const n = -1 / hypot(y[4], y[5], y[6]); sky(y[4] * n, y[5] * n, y[6] * n, C); add(1); }
      out[at] = 255 * (1 - exp(-R)); out[at + 1] = 255 * (1 - exp(-G)); out[at + 2] = 255 * (1 - exp(-B)); out[at + 3] = 255; }
    return out; }

  // ---------------------------------------------------------------- the same rays, in a shader
  const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; }, vec = v => `vec${v.length}(${v.map(f).join()})`;
  const SHADER = `#version 300 es
precision highp float; precision highp int; out vec4 colour; uniform vec2 size; uniform float time;
const float A = ${f(A)}, A2 = ${f(A2)}, INNER = ${f(INNER)}, OUTER = ${f(OUTER)}, TURN = ${f(TURN)};
struct Ray { vec3 x; float t; vec3 p; };
float slope(Ray y, out Ray d) {
  vec3 x = y.x, p = y.p; float b = dot(x, x) - A2, r2 = (b + sqrt(b * b + 4. * A2 * x.z * x.z)) / 2., r = sqrt(r2), D = r2 + A2, q = A2 * x.z / r2, S = r2 + q * x.z, f = 2. * r / S;
  vec3 l = vec3((r * x.x + A * x.y) / D, (r * x.y - A * x.x) / D, x.z / r); float lp = dot(l, p), L = 1. + lp, fL = f * L;
  d.x = p - fL * l; d.t = 1. + fL;
  float k = dot(x.xy, p.xy) / D - 2. * r * (lp - l.z * p.z) / D - l.z * p.z / r, g = f / r - f / S * (2. * r - 2. * q * x.z / r), h = L * (g * L / 2. + f * k);
  d.p = h * vec3(r2 * x.xy, D * x.z) / (r * S) + fL * vec3((r * p.x - A * p.y) / D, (r * p.y + A * p.x) / D, p.z / r) - vec3(0., 0., L * L * f / S * q);
  return r; }
Ray go(Ray y, Ray d, float h) { return Ray(y.x + h * d.x, y.t + h * d.t, y.p + h * d.p); }
float streaks(float p, float l) { return .3 * sin(2. * p + 9. * l) + .25 * sin(5. * p - 17. * l + 2.) + .2 * sin(9. * p + 31. * l + 4.) + .15 * sin(16. * p + 60. * l); }
vec4 disc(vec3 at, float L, float seen) {   // at = x, y, t
  float r = sqrt(max(0., dot(at.xy, at.xy) - A2)); if (!(r > INNER && r < OUTER)) return vec4(0.);
  float w = 1. / (r * sqrt(r)), turn = w / (1. + A * w), g = seen * sqrt(1. - 3. / r + 2. * A * w) / ((1. + A * w) * (1. - turn * L)), l = log(r), phi = atan(at.y, at.x);
  float a = fract(at.z / TURN), b = fract(a + .5), s = mix(streaks(phi - turn * TURN * (b - .5), l + 7.), streaks(phi - turn * TURN * (a - .5), l), 1. - abs(2. * a - 1.));
  float rings = .55 + .2 * sin(21. * l) + .15 * sin(47. * l + 1.3) + .1 * sin(83. * l + .4), edge = smoothstep(INNER, 2.7, r) * (1. - smoothstep(10., OUTER, r));
  float heat = g * pow(INNER / r, .75) * pow(1. - sqrt(INNER / r), .25) / .488, power = 3.2 * pow(heat, 2.4) * rings * (1. + .8 * s);
  vec3 c = mix(mix(mix(vec3(1., .22, .03), vec3(1., .5, .16), smoothstep(.2, .75, heat)), vec3(1., .84, .62), smoothstep(.7, 1.15, heat)), vec3(.72, .86, 1.1), smoothstep(1.1, 1.8, heat));
  return vec4(power * c, edge * min(.96, .45 + .7 * rings)); }
vec3 sky(vec3 d) {
  vec3 a = abs(d); float m = max(max(a.x, a.y), a.z); int face = m == a.x ? (d.x > 0. ? 0 : 1) : m == a.y ? (d.y > 0. ? 2 : 3) : (d.z > 0. ? 4 : 5);
  vec2 u = (vec2(face < 2 ? d.y : d.x, face < 4 ? d.z : d.y) / m + 1.) * 24., i = floor(u);
  uint h = (uint(i.x + 1.) * 73856093u) ^ (uint(i.y + 1.) * 19349663u) ^ (uint(face + 1) * 83492791u); h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16;
  vec2 o = u - i - .2 - .6 * vec2(h & 255u, (h >> 8) & 255u) / 255.; float b = float((h >> 16) & 255u) / 255., tint = float(h >> 24) / 255.;
  float star = b > .55 ? exp(-dot(o, o) * 160.) * (b - .5) * 2.4 : 0., s = dot(d, vec3(.5, .35, .79)), band = exp(-14. * s * s) * (1. + .4 * sin(7. * d.x + 3. * d.y) + .3 * sin(13. * d.y - 9. * d.x + 1.));
  return vec3(.012, .018, .04) + band * vec3(.05, .055, .1) + star * vec3(mix(1., .7, tint), .85, mix(.7, 1.1, tint)); }
void main() {
  vec2 s = (2. * gl_FragCoord.xy - size) / size.y * ${f(OPEN)};
  vec4 k = ${vec(FRAME[0])} - (${vec(FRAME[1])} + s.x * ${vec(FRAME[2])} + s.y * ${vec(FRAME[3])}) / sqrt(1. + dot(s, s));
  float seen = -1. / k.w, L, h = 0., through = 1.; Ray y = Ray(${vec(EYE)}, time, k.xyz * seen), was, slow, a, b, c, d; L = y.x.x * y.p.y - y.x.y * y.p.x; vec3 light = vec3(0.);
  for (int i = 0; i < ${STEPS}; i++) {
    float r = slope(y, a);
    if (i > 0 && was.x.z * y.x.z < 0.) {
      vec4 A0 = vec4(was.x, was.t), A1 = vec4(y.x, y.t), B0 = h * vec4(slow.x, slow.t), B1 = h * vec4(a.x, a.t), at; float s = was.x.z / (was.x.z - y.x.z), u;
      for (int m = 0; m < 4; m++) { u = 1. - s; at = u * u * ((1. + 2. * s) * A0 + s * B0) + s * s * ((3. - 2. * s) * A1 - u * B1);
        if (m < 3) s = clamp(s - at.z / (6. * s * u * (A1.z - A0.z) + u * (1. - 3. * s) * B0.z + s * (3. * s - 2.) * B1.z), 0., 1.); }
      vec4 g = disc(at.xyw, L, seen); light += through * g.a * g.rgb; through *= 1. - g.a; if (through < .02) break; }
    if (r < ${f(HOLE)}) break;
    if (r > ${f(OUT)} && dot(y.x, y.p) < 0.) { light += through * sky(-normalize(y.p)); break; }
    was = y; slow = a; h = -${f(STEP)} * (r - ${f(NEAR)}); slope(go(y, a, h / 2.), b); slope(go(y, b, h / 2.), c); slope(go(y, c, h), d);
    y = Ray(y.x + h / 6. * (a.x + 2. * b.x + 2. * c.x + d.x), y.t + h / 6. * (a.t + 2. * b.t + 2. * c.t + d.t), y.p + h / 6. * (a.p + 2. * b.p + 2. * c.p + d.p)); }
  colour = vec4(1. - exp(-light), 1.);
}`;

  StressRays.figure('hole', {pixels, shader: SHADER, slope, trace, energy, aim, spin: A});   // the rest is for the tests
})();
