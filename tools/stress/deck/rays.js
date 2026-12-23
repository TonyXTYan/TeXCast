/* What the stress test's two black hole figures share (merger.js, hole.js). Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   figure(name, {pixels, shader, ..}) registers a component that draws one light ray for each pixel. pixels(time, width, height) gives
   the picture in JavaScript, four bytes a pixel, top line first; shader is the same in GLSL, a fragment shader with the uniforms size
   and time. params: time, lines (from top to bottom; 16/9 as many across) and by (graphics or processor). */
var StressRays = (() => {
  'use strict';
  const wide = lines => 2 * Math.round(lines * 8 / 9);
  function gpu(canvas, code) { // a function that draws one frame, or null without WebGL 2
    const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); if (!gl) return null;
    let size, time;
    const make = () => {
      const p = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, code]]) {
        const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('the shader: ' + gl.getShaderInfoLog(s)); }
      gl.linkProgram(p); gl.useProgram(p); size = gl.getUniformLocation(p, 'size'); time = gl.getUniformLocation(p, 'time'); };
    make(); let last = 0; const draw = t => { last = t; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width, canvas.height); gl.uniform1f(time, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    // a computer that sleeps or changes its graphics card may drop the picture: draw it again when the card is back
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { make(); draw(last); });
    // a browser may drop what was drawn while the slide was hidden and show black: draw it again when it comes into view
    draw.seen = new IntersectionObserver(e => { if (e.some(q => q.isIntersecting)) draw(last); }); draw.seen.observe(canvas);
    return draw; }
  function figure(name, {pixels, shader, ...more}) {
    TeXCast.component(name, {pixels, wide, ...more,
      svg(p, b) { const h = Math.min(270, Math.round(+p.lines)), w = wide(h); return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm"><image width="${b.width}" height="${b.height}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${png(pixels(+p.time, w, h), w, h)}"/></svg>`; },
      mount(el, p) {
        const c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;height:100%;background:#000'; el.append(c); let draw, was = '';
        let most = Infinity; if (p.by === 'graphics' && !(draw = gpu(c, shader))) { c.dataset.problem = 'WebGL 2 is off or missing'; most = 36; }   // then the processor draws a small one
        if (!draw) { const g = c.getContext('2d'); draw = t => g.putImageData(new ImageData(pixels(t, c.width, c.height), c.width, c.height), 0, 0); }
        const update = q => { const h = Math.min(most, Math.max(9, Math.round(+q.lines))), w = wide(h), now = q.time + ' ' + h; if (now === was) return; was = now;
          if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } draw(+q.time); };
        update(p);
        return {update, destroy() { if (draw.seen) draw.seen.disconnect(); const gl = p.by === 'graphics' && c.getContext('webgl2'), x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }}; }
    }); }

  // a PNG, not squeezed, in base64: for the still in the PDF, which is made without a browser
  function png(px, w, h) {
    const raw = new Uint8Array((3 * w + 1) * h); for (let j = 0, o = 0, i = 0; j < h; j++) { raw[o++] = 0; for (let k = 0; k < w; k++, i += 4) { raw[o++] = px[i]; raw[o++] = px[i + 1]; raw[o++] = px[i + 2]; } }
    const table = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; }), out = [137, 80, 78, 71, 13, 10, 26, 10], u32 = x => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255];
    const chunk = (name, data) => { const d = [...name].map(c => c.charCodeAt(0)); for (const x of data) d.push(x); let c = 0xFFFFFFFF; for (const x of d) c = table[(c ^ x) & 255] ^ c >>> 8; for (const x of [...u32(data.length), ...d, ...u32((c ^ 0xFFFFFFFF) >>> 0)]) out.push(x); };
    const z = [120, 1]; let a = 1, b = 0; for (const x of raw) { a = (a + x) % 65521; b = (b + a) % 65521; }
    for (let i = 0; i < raw.length; i += 65535) { const n = Math.min(65535, raw.length - i); z.push(i + n === raw.length ? 1 : 0, n & 255, n >> 8, ~n & 255, ~n >> 8 & 255); for (let k = 0; k < n; k++) z.push(raw[i + k]); }
    z.push(b >> 8, b & 255, a >> 8, a & 255); chunk('IHDR', [...u32(w), ...u32(h), 8, 2, 0, 0, 0]); chunk('IDAT', z); chunk('IEND', []);
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; let s = '';
    for (let i = 0; i < out.length; i += 3) { const n = out[i] << 16 | (out[i + 1] || 0) << 8 | (out[i + 2] || 0); s += A[n >> 18] + A[n >> 12 & 63] + (i + 1 < out.length ? A[n >> 6 & 63] : '=') + (i + 2 < out.length ? A[n & 63] : '='); }
    return s; }
  return {figure};
})();
