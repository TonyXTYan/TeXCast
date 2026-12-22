/* The figures of the stress test's deck (stress.tex). Part of TeXCast. LPPL 1.3c or later (see LICENSE).

   merger: what a camera sees of two black holes that spiral into one, with one light ray traced back through curved
   spacetime for each pixel. params: time (M), lines (rays from top to bottom; 16/9 as many across), by (graphics: a WebGL 2
   shader; processor: the same sums in JavaScript). A ray is a null geodesic of H = g^ab p_a p_b / 2, with
     g^ab = eta^ab - sum over the holes of (2 m / r) l^a l^b,
   each hole in ingoing Kerr-Schild form, boosted to its speed, and at its place when the light passed it. So light travel time,
   the holes' motion and their shadows on each other are in the picture. For one hole this is Schwarzschild's metric exactly, and
   so it is long after the merger. While there are two it is an approximation, not a solution of Einstein's equations, and
   the holes do not spin. The orbit is Peters' inspiral for equal masses, a^4 = 12.8 S with S = -t, bent smoothly to S = 0 over the
   last few M. Units: G = c = 1, total mass M = 1. The sky has four colours, with a line every 10 degrees.

   wave: a sheet of dots that the binary's gravitational wave stretches and squeezes, redrawn by svg() for every
   frame, as most figures are. params: time (M), dots. The stretch is drawn far larger than any real one. */
(() => {
  'use strict';
  const {abs, asin, atan2, cos, exp, hypot, log, max, min, round, sin, sqrt, floor} = Math;   // by name: a still is drawn in a sandbox, where looking up Math is slow
  const W = 4, HALF = Math.PI / 180, CAM = 40, TILT = 20 * HALF, OPEN = 0.32, STEPS = 120, OUT = 60;
  const NX = -cos(TILT), NZ = -sin(TILT);              // the camera, CAM away and TILT above the orbit, looks at the middle
  const SKY = [[38, 70, 122], [150, 84, 48], [46, 112, 104], [122, 52, 88]], LINE = [236, 232, 214];
  // half the separation, the phase, and the first hole's place and velocity at time t; the other hole is opposite
  function orbit(t, o) {
    const e = exp(-abs(t) / W), S = max(-t, 0) + W * log(1 + e) + 1e-7, dS = t < 0 ? 1 / (1 + e) : e / (1 + e);
    const a = sqrt(sqrt(12.8 * S)), ph = -a * a * sqrt(a) / 8, w = dS / (a * sqrt(a)), da = -3.2 * dS / (a * a * a), c = cos(ph), s = sin(ph);
    o[0] = a * c / 2; o[1] = a * s / 2; o[2] = (da * c - a * w * s) / 2; o[3] = (da * s + a * w * c) / 2; o[4] = a; o[5] = ph; return o; }

  // ---------------------------------------------------------------- the rays, in JavaScript
  // y = x, y, z, t, p_x, p_y, p_z, E; d gets dy/dlambda; returns the sum of 2 m / r, which is 1 at a horizon
  const O = new Float64Array(6);
  function slope(y, d) {
    orbit(y[3], O); const px = y[4], py = y[5], pz = y[6], E = y[7]; let depth = 0;
    let dx = px, dy = py, dz = pz, dt = E, fx = 0, fy = 0, fz = 0, dE = 0;
    for (let i = 1; i > -2; i -= 2) {
      const vx = i * O[2], vy = i * O[3], v2 = vx * vx + vy * vy, g = 1 / sqrt(1 - v2), k = g * g / (g + 1);   // k v v is (gamma - 1) along v
      const X = y[0] - i * O[0], Y = y[1] - i * O[1], q = k * (X * vx + Y * vy), rx = X + q * vx, ry = Y + q * vy, rz = y[2];
      const r = sqrt(rx * rx + ry * ry + rz * rz), nx = rx / r, ny = ry / r, nz = rz / r, nv = nx * vx + ny * vy;
      const k0 = g * (1 - nv), kx = nx + (k * nv - g) * vx, ky = ny + (k * nv - g) * vy, L = k0 * E + kx * px + ky * py + nz * pz, h = L / r;   // m = 1/2
      dx -= h * kx; dy -= h * ky; dz -= h * nz; dt += h * k0; depth += 1 / r;
      const pv = k * (px * vx + py * vy) - g * E, qx = px + pv * vx, qy = py + pv * vy, nq = nx * qx + ny * qy + nz * pz, u = h / (2 * r);
      const Fx = u * (2 * (qx - nq * nx) - L * nx), Fy = u * (2 * (qy - nq * ny) - L * ny), Fz = u * (2 * (pz - nq * nz) - L * nz), s = k * (Fx * vx + Fy * vy);
      const gx = Fx + s * vx, gy = Fy + s * vy; fx += gx; fy += gy; fz += Fz; dE += vx * gx + vy * gy; }
    d[0] = dx; d[1] = dy; d[2] = dz; d[3] = dt; d[4] = fx; d[5] = fy; d[6] = fz; d[7] = dE; return depth; }
  const k1 = new Float64Array(8), k2 = new Float64Array(8), k3 = new Float64Array(8), k4 = new Float64Array(8), z = new Float64Array(8);
  function start(y) { // the energy that makes H = 0, for momentum y[4..6]
    y[7] = 1; let E = 1; const p2 = y[4] * y[4] + y[5] * y[5] + y[6] * y[6];
    for (let n = 0; n < 8; n++) { y[7] = E; const h = energy(y); E -= h / -slopeE(y); } y[7] = E; return p2; }
  function energy(y) { slope(y, z); return (z[0] * y[4] + z[1] * y[5] + z[2] * y[6] - z[3] * y[7]) / 2; }   // H is quadratic in p, so 2 H = p . dH/dp
  function slopeE(y) { slope(y, z); return z[3]; }
  // follows y back in time until it leaves (true) or falls to a horizon (false)
  function trace(y, steps = STEPS) {
    for (let n = 0; n < steps; n++) {
      const depth = slope(y, k1); if (depth > .9) return false;
      const r2 = y[0] * y[0] + y[1] * y[1] + y[2] * y[2]; if (r2 > OUT * OUT && y[0] * y[4] + y[1] * y[5] + y[2] * y[6] < 0) return true;
      const h = -.3 * (1 / depth - .95);
      for (let i = 0; i < 8; i++) z[i] = y[i] + h / 2 * k1[i]; slope(z, k2);
      for (let i = 0; i < 8; i++) z[i] = y[i] + h / 2 * k2[i]; slope(z, k3);
      for (let i = 0; i < 8; i++) z[i] = y[i] + h * k3[i]; slope(z, k4);
      for (let i = 0; i < 8; i++) y[i] += h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); }
    return false; }
  const Y = new Float64Array(8);
  function aim(sx, sy, time) { // the ray through sx, sy (-1..1 from bottom to top) of the picture
    const nx = NX + OPEN * sy * NZ, ny = OPEN * sx, nz = NZ + OPEN * sy * -NX, l = sqrt(nx * nx + ny * ny + nz * nz);
    Y[0] = -CAM * NX; Y[1] = 0; Y[2] = -CAM * NZ; Y[3] = time; Y[4] = -nx / l; Y[5] = -ny / l; Y[6] = -nz / l; start(Y); return Y; }
  const near = x => { const f = abs(x - round(x)) * 10; return max(0, min(1, (.55 - f) / .3)); };   // 1 on a line, over a third of a degree
  function sky(x, y, z, out, at) {
    const l = sqrt(x * x + y * y + z * z), lat = asin(max(-1, min(1, z / l))) / HALF, lon = atan2(y, -x) / HALF;
    const c = SKY[(lon > 0 ? 1 : 0) + (lat > 0 ? 2 : 0)], g = max(near(lat / 10), abs(lat) < 80.5 ? near(lon / 10) : 0) * .8;
    for (let i = 0; i < 3; i++) out[at + i] = c[i] + g * (LINE[i] - c[i]); }
  function pixels(time, w, h) { // the whole picture, four bytes a pixel, top line first
    const out = new Uint8ClampedArray(4 * w * h); let at = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++, at += 4) { const y = aim((2 * i + 1 - w) / h, (h - 2 * j - 1) / h, time); if (trace(y)) sky(-y[4], -y[5], -y[6], out, at); out[at + 3] = 255; }
    return out; }

  // ---------------------------------------------------------------- the same rays, in a shader
  const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; }, vec = c => `vec3(${c.map(x => f(x / 255)).join()})`;
  const SHADER = `#version 300 es
precision highp float; out vec4 colour; uniform vec2 size; uniform float time;
struct Ray { vec3 x; float t; vec3 p; float E; };
float slope(Ray y, out Ray d) {
  float e = exp(-abs(y.t) / ${f(W)}), S = max(-y.t, 0.) + ${f(W)} * log(1. + e) + 1e-7, dS = (y.t < 0. ? 1. : e) / (1. + e);
  float a = sqrt(sqrt(12.8 * S)), ph = -a * a * sqrt(a) / 8., w = dS / (a * sqrt(a)), da = -3.2 * dS / (a * a * a), c = cos(ph), s = sin(ph), depth = 0.;
  vec3 place = vec3(a * c, a * s, 0.) / 2., speed = vec3(da * c - a * w * s, da * s + a * w * c, 0.) / 2.;
  d = Ray(y.p, y.E, vec3(0.), 0.);
  for (int i = 0; i < 2; i++) {
    float sign = i == 0 ? 1. : -1.; vec3 v = sign * speed, X = y.x - sign * place; float g = inversesqrt(1. - dot(v, v)), k = g * g / (g + 1.);
    vec3 r3 = X + k * dot(X, v) * v; float r = length(r3); vec3 n = r3 / r; float nv = dot(n, v), k0 = g * (1. - nv);
    vec3 l = n + (k * nv - g) * v; float L = k0 * y.E + dot(l, y.p), h = L / r;
    d.x -= h * l; d.t += h * k0; depth += 1. / r;
    vec3 q = y.p + (k * dot(y.p, v) - g * y.E) * v, F = h / (2. * r) * (2. * (q - dot(n, q) * n) - L * n); F += k * dot(F, v) * v; d.p += F; d.E += dot(v, F); }
  return depth; }
Ray go(Ray y, Ray d, float h) { return Ray(y.x + h * d.x, y.t + h * d.t, y.p + h * d.p, y.E + h * d.E); }
float near(float x) { return clamp((.55 - abs(x - round(x)) * 10.) / .3, 0., 1.); }
void main() {
  vec2 s = (2. * gl_FragCoord.xy - size) / size.y * ${f(OPEN)}; vec3 n = vec3(${f(NX)}, 0., ${f(NZ)}), up = vec3(${f(NZ)}, 0., ${f(-NX)});
  Ray y = Ray(-${f(CAM)} * n, time, -normalize(n + s.x * vec3(0., 1., 0.) + s.y * up), 1.), a, b, c, d; colour = vec4(0., 0., 0., 1.);
  for (int i = 0; i < 4; i++) { slope(y, a); y.E += (dot(a.x, y.p) - a.t * y.E) / (2. * a.t); }
  for (int i = 0; i < ${STEPS}; i++) {
    float depth = slope(y, a); if (depth > .9) return;
    if (dot(y.x, y.x) > ${f(OUT * OUT)} && dot(y.x, y.p) < 0.) {
      vec3 q = -normalize(y.p); float lat = degrees(asin(clamp(q.z, -1., 1.))), lon = degrees(atan(q.y, -q.x));
      vec3 base = lat > 0. ? (lon > 0. ? ${vec(SKY[3])} : ${vec(SKY[2])}) : (lon > 0. ? ${vec(SKY[1])} : ${vec(SKY[0])});
      colour.rgb = mix(base, ${vec(LINE)}, .8 * max(near(lat / 10.), abs(lat) < 80.5 ? near(lon / 10.) : 0.)); return; }
    float h = -.3 * (1. / depth - .95); slope(go(y, a, h / 2.), b); slope(go(y, b, h / 2.), c); slope(go(y, c, h), d);
    y = Ray(y.x + h / 6. * (a.x + 2. * b.x + 2. * c.x + d.x), y.t + h / 6. * (a.t + 2. * b.t + 2. * c.t + d.t), y.p + h / 6. * (a.p + 2. * b.p + 2. * c.p + d.p), y.E + h / 6. * (a.E + 2. * b.E + 2. * c.E + d.E)); }
}`;
  function shader(canvas) { // a function that draws one frame, or null without WebGL 2
    const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'high-performance'}); if (!gl) return null;
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('the merger\'s shader: ' + gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); gl.useProgram(p); const size = gl.getUniformLocation(p, 'size'), time = gl.getUniformLocation(p, 'time');
    return t => { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width, canvas.height); gl.uniform1f(time, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }; }

  // ---------------------------------------------------------------- the components
  const wide = lines => 2 * round(lines * 8 / 9);
  TeXCast.component('merger', {
    orbit, slope, trace, start, energy, pixels, wide,           // for the tests
    svg(p, b) { const h = min(270, round(+p.lines)), w = wide(h); return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm"><image width="${b.width}" height="${b.height}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${png(pixels(+p.time, w, h), w, h)}"/></svg>`; },
    mount(el, p) {
      const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;height:100%;background:#000'; el.append(c); let draw, was = '';
      let most = Infinity; if (p.by === 'graphics' && !(draw = shader(c))) { c.dataset.problem = 'WebGL 2 is off or missing'; most = 36; }   // then the processor draws a small one
      if (!draw) { const g = c.getContext('2d'); draw = t => g.putImageData(new ImageData(pixels(t, c.width, c.height), c.width, c.height), 0, 0); }
      const update = q => { const h = max(9, round(+q.lines)), w = wide(h), now = q.time + ' ' + h; if (now === was) return; was = now;
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } draw(+q.time); };
      update(p);
      return {update, destroy() { const gl = p.by === 'graphics' && c.getContext('webgl2'), x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }}; }
  });
  TeXCast.component('wave', {
    svg(p, b) {
      const across = max(1, round(sqrt(+p.dots * b.width / b.height))), rows = max(1, round(+p.dots / across)), step = b.width / across, r = (step * .22).toFixed(2); let s = '';
      for (let i = 0; i < across * rows; i++) {
        const x = (i % across + .5) * step - b.width / 2, y = (floor(i / across) + .5) * b.height / rows - b.height / 2, far = hypot(x, y) / 2; orbit(+p.time - far, O);
        const turning = 2 * (O[3] * cos(O[5]) - O[2] * sin(O[5])) / O[4], h = 40 * (O[4] * turning) ** 2 * far / (far * sqrt(far) + 20), a = 2 * O[5] - atan2(y, x);   // h+ and hx on the sheet, larger where it turns faster
        s += `<circle cx="${(x + h * cos(a) + b.width / 2).toFixed(2)}" cy="${(y + h * sin(a) + b.height / 2).toFixed(2)}" r="${r}"/>`; }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm" fill="#2040C0">${s}</svg>`; }
  });

  // a PNG, not squeezed, in base64: for the still in the PDF, which is made without a browser
  function png(px, w, h) {
    const raw = new Uint8Array((3 * w + 1) * h); for (let j = 0, o = 0, i = 0; j < h; j++) { raw[o++] = 0; for (let k = 0; k < w; k++, i += 4) { raw[o++] = px[i]; raw[o++] = px[i + 1]; raw[o++] = px[i + 2]; } }
    const table = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; }), out = [137, 80, 78, 71, 13, 10, 26, 10], u32 = x => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255];
    const chunk = (name, data) => { const d = [...name].map(c => c.charCodeAt(0)); for (const x of data) d.push(x); let c = 0xFFFFFFFF; for (const x of d) c = table[(c ^ x) & 255] ^ c >>> 8; for (const x of [...u32(data.length), ...d, ...u32((c ^ 0xFFFFFFFF) >>> 0)]) out.push(x); };
    const z = [120, 1]; let a = 1, b = 0; for (const x of raw) { a = (a + x) % 65521; b = (b + a) % 65521; }
    for (let i = 0; i < raw.length; i += 65535) { const n = min(65535, raw.length - i); z.push(i + n === raw.length ? 1 : 0, n & 255, n >> 8, ~n & 255, ~n >> 8 & 255); for (let k = 0; k < n; k++) z.push(raw[i + k]); }
    z.push(b >> 8, b & 255, a >> 8, a & 255); chunk('IHDR', [...u32(w), ...u32(h), 8, 2, 0, 0, 0]); chunk('IDAT', z); chunk('IEND', []);
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; let s = '';
    for (let i = 0; i < out.length; i += 3) { const n = out[i] << 16 | (out[i + 1] || 0) << 8 | (out[i + 2] || 0); s += A[n >> 18] + A[n >> 12 & 63] + (i + 1 < out.length ? A[n >> 6 & 63] : '=') + (i + 2 < out.length ? A[n & 63] : '='); }
    return s; }
})();
