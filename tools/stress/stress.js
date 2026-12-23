/* The stress test: plays a TeXCast deck of black holes and confetti in this browser and gives it more and more to draw, until it
   no longer moves smoothly. Part of TeXCast. LPPL 1.3c or later (see LICENSE). docs/BROWSER-CHECK.md says how to read it.
   The deck (deck/stress.tex) is an ordinary build; the test turns up the same values as the sliders on its slides, frame by frame,
   through TeXCast.deck.setUser, and for the confetti goes to a later step, where TeXCast's own animations move more pieces. Each amount runs for about a second. A frame counts when the browser asks for the next one, and its
   cost is the time from asking the figure to draw to the picture being there (for graphics, one pixel is read back).
     smooth   as many frames as the screen shows, up to 60 a second (nine in ten of them)
     usable   27 frames a second or more, about a film's
   For scripts: window.TeXCastStress {state: 'ready' | 'running' | 'done', scenes, display, screen, held, text()}, and ?seconds=
   sets how long each amount runs. A slow result is never an error. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), runB = $('#run'), holdB = $('#hold'), copyB = $('#copy'), pick = $('#pick'), now = $('#now'), held = $('#held'), stage = $('#stage');
  const SECONDS = Math.max(.1, +new URLSearchParams(location.search).get('seconds') || 1.1), FROM = -60, TO = 60, SPEED = 40;   // the figures' time, in M, and M a second
  const wide = h => 2 * Math.round(h * 8 / 9), size = h => `${wide(h)} \u00d7 ${h}`, count = n => n.toLocaleString('en');
  const LINES = [90, 128, 180, 256, 360, 512, 720, 1080, 1440, 2160, 2880, 4320], rays = {key: 'lines', say: size, rate: h => wide(h) * h, of: 'light rays'};
  // id: the slide, and the figure on it; figure: the component, for those whose picture is checked; steps: the loads are the slide's steps
  const SCENES = [
    {id: 'merger', tab: 'Merger', figure: 'merger', name: 'the merger', title: 'Two black holes merging, drawn by the graphics card', about: 'A heavy figure in WebGL, one light ray for each pixel', loads: LINES, ...rays},
    {id: 'hole', tab: 'Black hole', figure: 'hole', name: 'the spinning black hole', title: 'A spinning black hole and its rings, drawn by the graphics card', about: 'A lighter one: a single hole, and a glowing disc around it', loads: LINES, ...rays},
    {id: 'processor', tab: 'Black hole, processor', name: 'the hole without the graphics card', title: 'The same hole, drawn by the processor', about: 'The same sums in plain JavaScript, on a canvas', loads: [18, 26, 36, 52, 72, 104, 144, 208, 288, 416, 576, 1080], ...rays},
    {id: 'confetti', tab: 'Confetti', name: 'confetti', title: 'Confetti, moved by TeXCast alone', about: 'No figure of its own: pieces drawn in LaTeX, each falling by one of TeXCast\'s animations', steps: true, loads: [25, 50, 100, 200, 400, 800, 1600, 3200, 6400, 12800], say: n => count(n) + ' pieces'},
    {id: 'dots', tab: 'Wave', key: 'dots', name: 'the wave', title: 'A gravitational wave, in dots', about: 'A figure that redraws its shapes for every frame, as most figures do', loads: [250, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000], say: n => count(n) + ' dots', rate: n => n, of: 'dots'}
  ];
  const API = window.TeXCastStress = {state: 'loading', scenes: [], display: 0, screen: 0, held: null, browser: navigator.userAgent, text};
  let W, D, stop = false, time = FROM;
  const sleep = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => { const t = setTimeout(r, 1500); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0, round = (x, n = 1) => +x.toFixed(n);
  const title = (t, cls) => { const h = $('#verdict'); h.textContent = t; h.className = cls || ''; };

  // ---------------------------------------------------------------- drawing and timing
  const canvas = s => D.slides[D.find(s.id)].querySelector('canvas');
  async function open(s) { D.show(D.find(s.id), 1, true); await sleep(60); const c = canvas(s); return c && c.dataset.problem || ''; }
  function draw(s, load) { // one frame, to the end; its cost in ms
    const t = performance.now(); D.setUser(D.find(s.id), {[s.id]: {time: round(time, 3), [s.key]: load}});
    if (s.figure) { const gl = canvas(s).getContext('webgl2'); if (gl.isContextLost()) throw new Error('the graphics card gave up'); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    else if (s.id === 'dots') D.slides[D.find(s.id)].querySelector('svg').getBoundingClientRect();
    return performance.now() - t; }
  async function pace(s, load, seconds) { // frames a second and the cost of one, over some seconds, after a moment to settle
    const settle = Math.min(.3, seconds / 3) * 1000, times = [], cost = [], real = W.requestAnimationFrame; let last = performance.now(), own = 0; const t0 = last;
    if (s.steps) { // the player draws these frames itself, so its own time is what is measured
      W.requestAnimationFrame = f => real.call(W, t => { const a = performance.now(); try { f(t); } finally { own += performance.now() - a; } }); D.show(D.find(s.id), s.loads.indexOf(load) + 1, true); }
    try {
      for (;;) { await frame(); if (stop) return null; if (document.hidden) throw new Error('hidden'); const t = performance.now(); time += SPEED * Math.min(.1, (t - last) / 1000); last = t; if (time > TO) time = FROM;
        const c = s.steps ? own : draw(s, load); own = 0; if (t - t0 >= settle || times.length) { times.push(t); cost.push(c); }
        if (times.length > 3 && t - times[0] >= seconds * 1000 || t - t0 > 6000 && times.length > 1) break; }
    } finally { W.requestAnimationFrame = real; }
    return {fps: round(1000 * (times.length - 1) / (times[times.length - 1] - times[0])), ms: round(median(cost), 2)}; }
  const smooth = r => r.fps >= .9 * Math.min(API.display, 60), usable = r => r.fps >= 27;

  // what the shader draws against the same rays in JavaScript, at a small size: the share of the pixels that are lit in either that agree
  function agree(s) {
    const h = 54, w = wide(h), was = time, a = new Uint8Array(4 * w * h), T = -20; D.setUser(D.find(s.id), {}); time = T; draw(s, h); const gl = canvas(s).getContext('webgl2'); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); time = was;
    const b = W.TeXCast.components[s.figure].pixels(T, w, h); let ok = 0, lit = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = 4 * (j * w + i), q = 4 * ((h - 1 - j) * w + i), d = [0, 1, 2].map(k => Math.abs(a[p + k] - b[q + k])); if (Math.max(a[p], a[p + 1], a[p + 2], b[q], b[q + 1], b[q + 2]) < 24) continue; lit++; if (Math.max(...d) < 24) ok++; }
    return round(ok / Math.max(1, lit), 3); }

  // ---------------------------------------------------------------- the test
  const rows = {};
  for (const s of SCENES) { const d = rows[s.id] = document.createElement('section'); d.innerHTML = '<h2></h2><p class="what"></p><div class="table" hidden><table><thead><tr><th>Size</th><th>Frames a second</th><th>Time for one</th><th></th></tr></thead><tbody></tbody></table></div><p class="sum" hidden></p>';
    d.querySelector('h2').textContent = s.title; d.querySelector('.what').textContent = s.about + '.'; $('#list').append(d); }
  const word = r => smooth(r) ? 'smooth' : usable(r) ? 'usable' : 'slow';
  function line(s, r) { const b = rows[s.id].querySelector('tbody'), tr = document.createElement('tr'); rows[s.id].querySelector('.table').hidden = false;
    [s.say(r.load), Math.round(r.fps), (r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)) + ' ms', word(r)].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.append(td); }); tr.dataset.word = word(r); b.append(tr); }
  function sum(s, out) { const p = rows[s.id].querySelector('.sum'); p.hidden = false; p.textContent = out.note; }
  async function climb(s) {
    const out = {id: s.id, title: s.title, levels: [], smooth: 0, usable: 0, top: false, rate: 0, note: ''}; API.scenes.push(out);
    const why = await open(s); if (why) { out.problem = why; out.note = `${why}, so this was not tried.`; sum(s, out); return; }
    if (s.figure) { out.agree = agree(s); out.wrong = out.agree < .8; const gl = canvas(s).getContext('webgl2'), i = gl.getExtension('WEBGL_debug_renderer_info'); out.card = i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); out.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(out.card); out.most = Math.min(...gl.getParameter(gl.MAX_VIEWPORT_DIMS), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); }
    try {
      for (const load of s.loads) {
        if (out.most && wide(load) > out.most) break;
        now.textContent = `${s.title}: ${s.say(load)}`; let r = await pace(s, load, SECONDS); if (!r) break;
        if (!smooth(r) && out.levels.every(x => x.word === 'smooth') || !usable(r)) { const again = await pace(s, load, SECONDS); if (!again) break; if (again.fps > r.fps) r = again; }   // a busy moment can spoil one try
        r.load = load; r.word = word(r); out.levels.push(r); line(s, r); if (!usable(r) || r.ms > 80) break; }
    } catch (e) { if (e.message === 'hidden') throw e; out.problem = e.message; }
    const best = f => Math.max(0, ...out.levels.filter(f).map(r => r.load)); out.smooth = best(smooth); out.usable = best(usable);
    const last = out.levels[out.levels.length - 1]; out.top = !!last && last.load === s.loads[s.loads.length - 1] && smooth(last);
    if (s.rate) out.rate = Math.max(0, ...out.levels.map(r => Math.round(s.rate(r.load) / Math.max(.05, r.ms) * 1000)));
    out.note = (out.smooth ? `Smooth ${out.top ? 'at every size, up to' : 'up to'} ${s.say(out.smooth)}` : 'Not smooth at any size') + (out.usable > out.smooth ? `, usable up to ${s.say(out.usable)}` : '') + '.' + (s.rate ? ` ${big(out.rate)} ${s.of} a second.` : '') + (out.wrong ? ' But the picture is wrong: the graphics card does not draw what the same sums give in JavaScript.' : '') + (out.software ? ' The browser is drawing without the graphics card, which is slow. Turn on hardware acceleration in its settings.' : '') + (out.problem ? ` It ended early: ${out.problem}.` : '');
    sum(s, out); }
  const big = n => n >= 1e9 ? round(n / 1e9) + ' billion' : n >= 1e6 ? round(n / 1e6) + ' million' : count(n >= 1e4 ? Math.round(n / 1e3) * 1e3 : n);

  function busy(on, label) { document.body.classList.toggle('running', on); API.state = on ? 'running' : 'done'; stop = false; looking = 0; pickable(!on); runB.disabled = false; runB.textContent = on ? 'Stop' : label || 'Test again'; runB.classList.toggle('again', true); copyB.hidden = on || !API.scenes.length; holdB.hidden = on || !best(); }
  const best = () => API.scenes.find(s => s.id !== 'dots' && !s.wrong && s.usable);
  async function run() {
    if (API.state === 'running') { stop = true; runB.disabled = true; return; }
    busy(true); API.scenes = []; API.held = null; held.hidden = true; Object.values(rows).forEach(d => { d.querySelector('tbody').textContent = ''; d.querySelector('.table').hidden = d.querySelector('.sum').hidden = true; }); title('Testing this browser');
    let ended = '';
    try {
      const gaps = []; let t = performance.now(); await frame(); for (let i = 0; i < 40; i++) { await frame(); const n = performance.now(); gaps.push(n - t); t = n; } API.display = Math.max(1, Math.round(1000 / median(gaps)));
      API.screen = Math.round(Math.min(screen.height, screen.width * 9 / 16) * devicePixelRatio);
      for (const s of SCENES) { if (stop) break; await climb(s); }
      if (stop) ended = 'You stopped the test';
    } catch (e) { ended = e.message === 'hidden' ? 'The page was hidden, so the test stopped' : 'The test stopped: ' + e.message; API.problem = e.message; }
    await rest(); busy(false); shown(); finish(ended); }
  // ---------------------------------------------------------------- choosing what the preview shows, while no test runs
  let looking = 0;   // which choice is playing; 0 when none is
  const tabs = SCENES.map(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.tab; b.disabled = true; b.onclick = () => look(s); pick.append(b); return b; });
  const pickable = on => tabs.forEach(b => { b.disabled = !on; });
  function shown() { // the slide that is up, however it came there: a button, a test, or a click on the slide itself
    const s = SCENES.find(x => x.id === D.slides[D.pos.slide].id); tabs.forEach((b, i) => b.setAttribute('aria-pressed', SCENES[i] === s)); if (API.state !== 'running') now.textContent = s.title + (s.steps ? `: ${s.say(s.loads[D.pos.step - 1])}` : ''); }
  async function look(s) { // play one figure at the most that was smooth here, or as its slide has it; the slide's own slider still works
    const me = looking = Math.random(), got = API.scenes.find(x => x.id === s.id), load = got && !got.wrong && (got.smooth || got.usable), i = D.find(s.id);
    D.show(i, s.steps ? s.loads.indexOf(load || 400) + 1 : 1, true); if (s.steps) return;
    const set = v => { const u = D.user(i); u[s.id] = {...u[s.id], ...v}; D.setUser(i, u); }; set({time: round(time, 3), ...(load ? {[s.key]: s.figure ? Math.min(1080, load) : load} : {})});
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let last = performance.now();;) { await frame(); if (looking !== me || D.pos.slide !== i) return; const t = performance.now(); time += SPEED / 4 * Math.min(.1, (t - last) / 1000); last = t; if (time > TO) time = FROM; set({time: round(time, 3)}); } }

  async function rest() { // the hole with its rings, as a picture to end on
    const got = API.scenes.find(s => s.id === 'hole' && s.levels.length && !s.wrong), s = SCENES[got ? 1 : 2]; time = -5; try { await open(s); draw(s, got ? Math.min(1080, Math.max(270, got.smooth)) : 144); } catch (e) {} }
  function finish(ended) {
    if (ended) { title(ended); return; }
    const by = id => API.scenes.find(s => s.id === id), G = SCENES.filter(s => s.figure).map(s => ({...by(s.id), name: s.name})), ran = G.filter(g => g.levels.length), wrong = ran.filter(g => g.wrong), good = ran.filter(g => g.smooth && !g.wrong), c = by('confetti'), S = API.screen;
    if (!ran.length) title('No WebGL here, so only the processor was tested', 'bad');
    else if (wrong.length) title(`The graphics card draws ${wrong.map(g => g.name).join(' and ')} wrongly here`, 'bad');
    else title(good.length ? 'Smooth here: ' + good.map(g => `${g.name} up to ${size(g.smooth)}`).join(', ') : 'Neither black hole is smooth here at any size', good.length ? 'good' : 'bad');
    const full = ran.filter(g => !g.wrong && (g.smooth >= S || g.top)), most = Math.max(0, ...ran.map(g => g.smooth || g.usable));
    $('#about').textContent = (wrong.length ? 'Please report it with the results, which Copy the results gives. ' : ran.length ? `A slide that fills this screen is ${size(S)}. ` + (full.length === G.length ? 'So figures as heavy as these can fill it. ' : full.length ? `So a figure as heavy as ${full[0].name} can fill it, but not one like ${G.find(g => !full.some(f => f.id === g.id)).name}. ` : `Figures as heavy as these are better drawn at ${most ? size(most) : 'a lower resolution'} and enlarged, or shown as a video. `) : 'Turn on hardware acceleration in the browser\'s settings to use WebGL. ')
      + (c && c.smooth ? `TeXCast's own animations move ${count(c.smooth)} pieces at once${c.top ? ', the most that was tried' : ''}. ` : '') + `The screen draws ${API.display} frames a second when nothing moves. Speed changes with the battery and with what else is open.`; }

  async function hold() { // the heaviest size that was smooth, for a minute: a computer that heats up slows down
    const s = best(), sc = SCENES.find(x => x.id === s.id), load = s.smooth || s.usable, out = API.held = {id: s.id, load, parts: []}; busy(true); held.hidden = false; const n = 12, each = SECONDS < 1 ? SECONDS : 5;
    try { await open(sc); for (let i = 0; i < n && !stop; i++) { now.textContent = `${sc.title}: ${sc.say(load)}, ${Math.round(i * each)} of ${Math.round(n * each)} seconds`; const r = await pace(sc, load, each); if (r) out.parts.push(r); } } catch (e) { out.problem = e.message; }
    await rest();
    const a = out.parts[0], z = out.parts[out.parts.length - 1], secs = Math.round(out.parts.length * each);
    if (a) { out.slower = round(z.ms / Math.max(.05, a.ms) - 1, 2); held.textContent = `Held at ${sc.say(load)} for ${secs} seconds: one frame took ${round(a.ms)} ms at the start and ${round(z.ms)} ms at the end, ${Math.round(a.fps)} and ${Math.round(z.fps)} frames a second. ` + (out.slower > .15 ? 'It slows down as it works, as a computer does when it heats up.' : 'It did not slow down.'); }
    busy(false); shown(); }

  function text() {
    const out = [`TeXCast stress test, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, $('#verdict').textContent + '.', API.browser, ...(API.scenes[0] && API.scenes[0].card ? ['Graphics: ' + API.scenes[0].card] : []), `The screen draws ${API.display} frames a second; a slide that fills it is ${size(API.screen)}`];
    for (const s of API.scenes) { const say = SCENES.find(x => x.id === s.id).say; out.push('', `${s.title}. ${s.note}`, ...s.levels.map(r => `  ${say(r.load).padEnd(13)} ${String(Math.round(r.fps)).padStart(4)} frames a second  ${String(r.ms).padStart(7)} ms  ${r.word}`)); }
    if (API.held && API.held.parts.length) out.push('', held.textContent); return out.join('\n'); }
  copyB.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(text()); } catch (e) { const a = document.createElement('textarea'); a.id = 'copied'; a.value = text(); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
    copyB.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { copyB.textContent = 'Copy the results'; }, 1500); };
  runB.onclick = run; holdB.onclick = hold;

  const f = document.createElement('iframe'); f.title = 'What the test plays'; f.src = 'deck.html?motion=on&dark=off&controls=none'; stage.append(f);
  (async () => { for (let i = 0; i < 600; i++) { W = f.contentWindow; if (W && W.TeXCast && W.TeXCast.present && W.document.readyState === 'complete') break; await sleep(50); }
    D = W && W.TeXCast && W.TeXCast.deck; if (!D) { API.state = 'done'; API.problem = 'the deck did not start'; title(location.protocol === 'file:' ? 'Open this page from the web' : 'TeXCast does not start in this browser', 'bad'); runB.textContent = 'Reload the page'; runB.disabled = false; runB.onclick = () => location.reload(); return; }
    API.state = 'ready'; W.addEventListener('texcast:show', shown); shown(); pickable(true); runB.disabled = false; runB.textContent = 'Start the test'; })();
})();
