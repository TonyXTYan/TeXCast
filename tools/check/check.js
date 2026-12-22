/* The browser check: plays a small TeXCast deck and a small web edition in this browser and measures what it shows.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). docs/BROWSER-CHECK.md says what it covers; decision 64 why it is so.
   deck.html, page.html and page-figures.html are ordinary TeXCast builds (build.sh), not changed for this. The check drives
   them as a speaker does, by keys, presses and TeXCast.deck, and reads places, sizes, colours and pictures back from the page.
   A result is one of
     pass      it was tried here and did what it should
     fail      it was tried here and did not
     limited   something a talk can do without is missing or partly there
     untested  it could not be tried, and the note says why; never counted as working
   For scripts: window.TeXCastCheck {state: 'ready' | 'running' | 'done', results, speed, summary, browser, text()}.
   Nothing leaves the page. The viewer's own TeXCast settings in this browser are put back at the end. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), stage = $('#stage'), runB = $('#run'), copyB = $('#copy'), now = $('#now');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  class Untested extends Error {}
  const untested = why => { throw new Untested(why); };
  const expect = (ok, what) => { if (!ok) throw new Error(what); };
  const near = (a, b, by) => Math.abs(a - b) <= by;
  const round = (x, n = 1) => +x.toFixed(n);
  async function until(f, ms = 3000) { const t = performance.now(); for (;;) { let v; try { v = f(); } catch (e) { v = null; } if (v || performance.now() - t > ms) return v; await sleep(30); } }

  // ---------------------------------------------------------------- the pages it plays
  let W, T, D, frame;               // the deck's window, its TeXCast and TeXCast.deck
  const errors = [];
  function put(src) {
    const f = document.createElement('iframe'); f.allow = 'fullscreen; autoplay'; f.allowFullscreen = true; f.tabIndex = -1; f.title = 'What the check plays';
    f.src = src; stage.append(f); return f; }
  function listen(w, where) {
    w.addEventListener('error', e => { if (!/ResizeObserver loop/.test(e.message)) errors.push(where + ': ' + e.message); });
    w.addEventListener('unhandledrejection', e => errors.push(where + ': ' + (e.reason && e.reason.message || e.reason)));
    const said = w.console.error; w.console.error = (...a) => { errors.push(where + ': ' + a.map(x => x && x.message || String(x)).join(' ').slice(0, 200)); said.apply(w.console, a); }; }
  async function load(src, ready) {   // a page of its own beside the deck, for one check
    const f = put(src), ok = await until(() => ready(f.contentWindow), 8000);
    if (!ok) { f.remove(); throw new Error('the page did not start'); }
    listen(f.contentWindow, src.split('?')[0]); return f; }
  const el = name => D.slides[D.find(name)];
  const mm = () => W.document.querySelector('.slide.on').getBoundingClientRect().width / 160;   // a slide is 160 mm wide
  const frames = n => new Promise(done => { const t = setTimeout(done, 400); (function f() { if (n-- > 0) W.requestAnimationFrame(f); else { clearTimeout(t); done(); } })(); });
  async function at(name, step = 1) { D.show(D.find(name), step, true); await frames(4); return el(name); }
  const key = (k, w = W) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', {key: k, bubbles: true, cancelable: true}));
  const style = (e, p) => W.getComputedStyle(e)[p];
  const matrix = e => new DOMMatrix(style(e, 'transform'));
  const layer = (s, id) => s.querySelector(`img.layer[data-layer="${CSS.escape(id)}"]`);
  // what read() gives on every frame the browser draws, for ms after start()
  function film(start, read, ms) {
    return new Promise(done => { const out = [], t = performance.now(), stop = setTimeout(() => done(out), ms + 1500);
      start();
      (function f() { let v; try { v = read(); } catch (e) { v = null; } if (v != null) out.push(v);
        if (performance.now() - t < ms) W.requestAnimationFrame(f); else { clearTimeout(stop); done(out); } })(); }); }
  // a value that went from a to b through places in between, and not in one jump
  function glided(v, a, b, by, what) {
    const lo = Math.min(a, b) + by, hi = Math.max(a, b) - by, mid = new Set(v.filter(x => x > lo && x < hi).map(x => x.toFixed(3)));
    expect(v.length, what + ' was never drawn');
    expect(near(v[v.length - 1], b, by), `${what} ended at ${round(v[v.length - 1], 2)}, not ${round(b, 2)}`);
    expect(mid.size > 1, what + ' jumped instead of moving'); }
  // the colours of a slide's picture, read off a canvas: at(x, y) in mm from the lower left corner
  function pixels(img) {
    const c = document.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true}); c.width = 640; c.height = 360; g.drawImage(img, 0, 0, 640, 360);
    return (x, y) => [...g.getImageData(Math.round(x * 4), Math.round(360 - y * 4), 1, 1).data]; }
  const is = (c, r, g, b) => c[3] > 250 && near(c[0], r, 14) && near(c[1], g, 14) && near(c[2], b, 14);
  const shownParts = svg => [...svg.children].filter(e => e.style.display !== 'none').map(e => e.getBoundingClientRect()).filter(r => r.width || r.height);

  // ---------------------------------------------------------------- the checks
  // {id, group, title, lost: what a failure means for a talk, extra: a talk can do without, press: may need a press of its own, run()}.
  // run() returns nothing, a note, or {limited: note}; it throws when the feature does not work.
  const CHECKS = [];
  const group = (name, list) => list.forEach(c => CHECKS.push(Object.assign({group: name}, c)));

  group('Slides', [
    {id: 'pictures', title: 'Slides are drawn, in the right colours', lost: 'Slides are missing or wrong. Present from the PDF.', async run() {
      const all = [...W.document.querySelectorAll('img.step,img.layer')];
      const ok = await until(() => all.every(i => i.complete && i.naturalWidth), 6000);
      expect(ok, `${all.filter(i => !i.naturalWidth).length} of ${all.length} slide pictures were not drawn`);
      const steps = el('pictures').querySelectorAll('.step'), one = pixels(steps[0]), three = pixels(steps[2]);
      expect(is(three(30, 45), 208, 32, 32) && is(three(80, 45), 16, 144, 48) && is(three(130, 45), 32, 64, 192), 'the shapes are not where or what they should be: ' + [three(30, 45), three(80, 45), three(130, 45)].join(' / '));
      expect(is(one(30, 45), 208, 32, 32) && is(one(80, 45), 255, 255, 255), 'the first step shows what comes later'); }},
    {id: 'keys', title: 'Keys, clickers and clicks step the deck', lost: 'A clicker or the keyboard will not move the slides.', async run() {
      await at('pictures'); const where = () => D.slides[D.pos.slide].id + '.' + D.pos.step, seen = [];
      for (const [k, want] of [['ArrowRight', 'pictures.2'], ['PageDown', 'pictures.3'], [' ', 'push.1'], ['PageUp', 'pictures.3'], ['ArrowLeft', 'pictures.2'], ['Home', 'pictures.1']]) {
        key(k); await frames(2); if (where() !== want) seen.push(`${k === ' ' ? 'Space' : k} led to ${where()}`); }
      expect(!seen.length, seen.join(', '));
      const m = (type, x) => W.document.elementFromPoint(x, W.innerHeight / 2).dispatchEvent(new W.MouseEvent(type, {clientX: x, clientY: W.innerHeight / 2, bubbles: true, cancelable: true}));
      const press = x => { for (const t of ['pointerdown', 'pointerup']) W.document.elementFromPoint(x, W.innerHeight / 2).dispatchEvent(new W.PointerEvent(t, {pointerId: 3, pointerType: 'mouse', clientX: x, clientY: W.innerHeight / 2, bubbles: true})); m('click', x); };
      await sleep(850); press(W.innerWidth * .8); await frames(2); expect(where() === 'pictures.2', 'a click on the right led to ' + where());
      expect(W.location.hash === '#pictures.2', 'the address does not follow the step'); }},
    {id: 'links', title: 'Links on slides', lost: 'Links on the slides cannot be clicked.', async run() {
      const s = await at('pictures', 3), a = s.querySelector('.tc-link[href="#zoom.1"]'), r = a.getBoundingClientRect();
      expect(!a.hidden && r.width > 5 && r.height > 2, 'the link has no place on the slide');
      expect(W.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === a, 'something covers the link');
      a.click(); expect(await until(() => D.slides[D.pos.slide].id === 'zoom', 1500), 'the link did not lead to its slide'); }},
    {id: 'fades', title: 'Fades and slide transitions', lost: 'Slides change without their transitions; everything on them still shows.', async run() {
      const s = await at('pictures'), st = s.querySelectorAll('.step')[1];
      glided(await film(() => D.next(), () => +style(st, 'opacity'), 650), 0, 1, .02, 'a fade');
      await at('pictures', 3); const p = el('push'), box = () => W.innerWidth;
      glided(await film(() => D.next(), () => p.getBoundingClientRect().left / box(), 950), 1, 0, .1, 'the slide that pushes in');
      const z = el('zoom'), full = p.getBoundingClientRect().width;
      glided(await film(() => D.next(), () => z.getBoundingClientRect().width / full, 950), .9, 1, .005, 'the slide that zooms in');
      expect(await until(() => !W.document.querySelector('.tc-leaving'), 800), 'the old slide stayed on top'); }},
    {id: 'dark', title: 'Dark mode', extra: true, lost: 'Dark mode does not show. Slides stay as they were made.', async run() {
      const s = await at('dark'), keep = s.querySelector('.tc-keep');
      T.dark.set('on'); await frames(2);
      const on = style(s, 'filter'), kept = style(el('kept'), 'filter'), box = keep.getBoundingClientRect(), back = style(keep, 'filter'), copy = keep.querySelector('img');
      const drawn = copy && await until(() => copy.complete && copy.naturalWidth, 1500); T.dark.set('off'); await frames(2);
      expect(/invert/.test(on) && /hue-rotate/.test(on), 'slides are not turned dark'); expect(kept === 'none', 'a slide that keeps its colours was turned dark');
      expect(drawn && box.width > 5 && /invert/.test(back), 'a piece that keeps its colours, such as a QR code, was turned dark'); expect(style(s, 'filter') === 'none', 'dark mode does not turn off'); }}
  ]);

  group('Movement', [
    {id: 'moves', title: 'Things that move, turn and fade between steps', lost: 'Moving objects jump or do not show in the right place.', async run() {
      const s = await at('moves'), i = layer(s, 'block'), w = i.getBoundingClientRect().width / 160;
      glided(await film(() => D.next(), () => matrix(i).e / w, 1100), 0, 80, .5, 'the block');
      const m = matrix(i); expect(near(m.a, 0, .01) && near(Math.abs(m.b), 1, .01), 'the block did not turn'); expect(near(+style(i, 'opacity'), .5, .01), 'the block did not fade'); }},
    {id: 'morph', title: 'Morphs, on a slide and from one slide to the next', lost: 'Morphing objects jump to their new place.', async run() {
      const s = await at('morph'), [a, b] = JSON.parse(s.dataset.morphs).map(v => layer(s, v.version));
      glided(await film(() => D.next(), () => matrix(b).a, 900), .5, 1, .01, 'the growing block');
      expect(+style(a, 'opacity') === 0 && +style(b, 'opacity') === 1, 'both versions stayed on the slide');
      const v = await film(() => D.next(), () => { const g = W.document.querySelectorAll('.tc-ghosts>img')[1]; return g ? matrix(g).e : null; }, 1000);
      expect(new Set(v.map(x => x.toFixed(1))).size > 2, 'the block did not glide to the next slide');
      expect(!W.document.querySelector('.tc-ghosts'), 'the glide did not end'); }},
    {id: 'symbols', title: 'Formulas that rearrange symbol by symbol', lost: 'Formulas change without their symbols moving.', async run() {
      const s = await at('symbols'), b = layer(s, JSON.parse(s.dataset.morphs)[1].version); let most = 0;
      const v = await film(() => D.next(), () => { const p = s.querySelector('.tc-play'); if (!p) return null; const r = shownParts(p); most = Math.max(most, r.length); return r.reduce((t, q) => t + q.left, 0); }, 1100);
      expect(most >= 6, `only ${most} symbols were drawn`); expect(new Set(v.map(x => x.toFixed(1))).size > 2, 'the symbols did not move');
      expect(!s.querySelector('.tc-play') && +style(b, 'opacity') === 1, 'the new formula did not take its place'); }},
    {id: 'plays', title: 'Played animations (\\tcPlay)', lost: 'Animations such as Write and Transform do not play.', async run() {
      const s = await at('plays'), svg = s.querySelector('.tc-play'), m = mm(); expect(svg, 'nothing was drawn');
      const look = () => svg.innerHTML;
      let v = await film(() => D.next(), look, 1000); expect(new Set(v).size > 2, 'Write did not play');
      v = await film(() => D.next(), look, 1000); expect(new Set(v).size > 2, 'Transform did not play');
      const right = Math.max(...[...svg.children].filter(e => e.tagName === 'path' && e.style.display !== 'none').map(e => { const r = e.getBBox(), m = e.transform.baseVal.consolidate(); return m ? m.matrix.a * (r.x + r.width) + m.matrix.e : r.x + r.width; })) / svg.viewBox.baseVal.width * 160;
      expect(near(right, 151, 1), `Transform ended at ${round(right)} mm, not 151`);
      const ball = [...svg.children].find(e => e.tagName === 'image' && e.style.display !== 'none'); expect(ball, 'a shaded ball was not drawn');
      const x0 = ball.getBoundingClientRect().left; glided(await film(() => D.next(), () => (ball.getBoundingClientRect().left - x0) / m, 1050), 0, 80, 1, 'the ball'); }}
  ]);

  const wide = s => s.querySelector('[data-component="bar"] rect.value').getBoundingClientRect().width / mm();
  group('Live figures', [
    {id: 'figure', title: 'Figures drawn by scripts, with labels that follow them', lost: 'Live figures are missing or do not move. The PDF has a picture of each.', async run() {
      const s = await at('figure'), label = layer(s, 'tc-label-1'), x = () => matrix(label).e / mm(), x0 = x();
      expect(await until(() => +style(label, 'opacity') === 1, 800), 'the label does not show');
      const xs = []; glided(await film(() => D.next(), () => { xs.push(x() - x0); return wide(s); }, 1150), 20, 80, .6, 'the bar');
      glided(xs, 0, 60, .8, 'the label');
      const c = s.querySelector('[data-component="dial"] canvas'), p = c.getContext('2d').getImageData(150, 220, 1, 1).data; expect(is(p, 16, 144, 48), 'a figure on a canvas is not drawn'); }},
    {id: 'controls', title: 'Sliders and buttons on slides', lost: 'Sliders and buttons on slides do not work.', async run() {
      const s = await at('figure'), r = s.querySelector('.tc-slider input'), b = s.querySelectorAll('.tc-buttons button');
      expect(r.getBoundingClientRect().width > 20 && b.length === 2 && b[1].getBoundingClientRect().width > 5, 'the controls have no place on the slide');
      r.value = 500; r.dispatchEvent(new W.Event('input', {bubbles: true})); await frames(2); expect(near(wide(s), 50, .6), `the slider set ${round(wide(s))}, not 50`);
      b[1].click(); await frames(2); expect(/109030/i.test(s.querySelector('rect.value').getAttribute('fill')), 'the button did not change the colour');
      key('e'); await frames(2); const ex = W.document.getElementById('tc-explore'); const rows = ex.hidden ? 0 : ex.querySelectorAll('.row').length; D.explore(false); expect(rows === 2, 'the explore panel does not open');
      D.resetControls(); await sleep(800); expect(near(wide(s), 20, .6), 'the figure did not go back to its own values'); }},
    {id: 'drag', title: 'Figures turned by dragging', lost: 'Figures cannot be dragged.', async run() {
      const s = await at('figure'), c = s.querySelector('canvas'), b = c.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      const p = (type, dx) => c.dispatchEvent(new W.PointerEvent(type, {pointerId: 7, isPrimary: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y, bubbles: true, cancelable: true}));
      p('pointerdown', 0); for (const f of [.1, .2, .3, .4, .5]) { p('pointermove', b.width * f); await frames(1); } p('pointerup', b.width * .5);
      c.dispatchEvent(new W.MouseEvent('click', {clientX: x + b.width * .5, clientY: y, bubbles: true}));
      expect(near(+c.dataset.turn, 90, 3), `a drag turned the figure by ${c.dataset.turn}, not 90`); expect(D.pos.step === 1, 'the drag stepped the deck'); }},
    {id: 'backdrop', title: 'Moving backdrops, carried from slide to slide', lost: 'Backdrops are missing or stand still.', async run() {
      const s = await at('behind'), node = s.querySelector('.component.behind'), d = () => node.querySelector('path').getAttribute('d');
      expect(pixels(s.querySelector('.step'))(20, 30)[3] === 0, 'the slide covers its backdrop');
      const v = await film(() => D.next(), d, 1100); expect(new Set(v).size > 2 && /^M-132 /.test(d()), 'the backdrop did not move');
      const u = await film(() => D.next(), d, 1200); expect(el('carried').contains(node), 'the backdrop was not carried to the next slide'); expect(new Set(u).size > 2 && /^M-102 /.test(d()), 'the backdrop did not move on'); }},
    {id: 'page', title: 'Web pages shown on a slide', lost: 'Pages embedded in slides do not show.', async run() {
      const s = await at('page'), dot = () => s.querySelector('iframe').contentDocument.querySelector('i').style.left;
      expect(await until(dot, 3000), 'the page did not open'); const v = new Set(); for (let i = 0; i < 6; i++) { v.add(dot()); await sleep(60); } expect(v.size > 2, 'the page does not run'); }},
    {id: 'plugin', title: 'Plugins, in a frame of their own', lost: 'Plugins such as the CHSH Game do not run. Their slides show a picture.', async run() {
      await at('plugin'); const p = () => T.plugins.sessions()[0]; await until(() => ['live', 'problem'].includes(p().state), 4000);
      expect(p().state === 'live', p().text || 'the plugin did not start'); expect(p().text === 'alone', 'the plugin is not kept apart: ' + p().text);
      expect(await until(() => W.document.querySelector('.tc-plugin.on'), 800), 'the plugin does not show on its slide'); }},
    {id: 'webgl', title: '3D figures (WebGL)', extra: true, lost: 'Figures whose own script needs WebGL do not draw.', async run() {
      const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('webgl', {preserveDrawingBuffer: true}); expect(g, 'WebGL is off or missing');
      g.clearColor(0, .5, 1, 1); g.clear(g.COLOR_BUFFER_BIT); const p = new Uint8Array(4); g.readPixels(4, 4, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p);
      expect(p[2] > 250 && near(p[1], 128, 3), 'WebGL draws the wrong colours'); const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }},
    {id: 'tilt', title: 'Figures that follow the device\'s tilt', extra: true, press: true, lost: 'Figures do not follow the tilt of this device.', async run(pressed) {
      if (!matchMedia('(pointer: coarse)').matches || !('DeviceOrientationEvent' in window)) untested('This is for phones and tablets.');
      const ask = DeviceOrientationEvent.requestPermission; if (typeof ask === 'function') { if (!pressed) untested('The device asks you first.'); if (await ask.call(DeviceOrientationEvent) !== 'granted') untested('Motion was not allowed.'); }
      const s = await at('figure'), b = [...W.document.querySelectorAll('.tc-tilt')].find(x => x.textContent === 'Motion'); expect(b && !b.hidden, 'the Motion button does not show');
      b.click(); const c = s.querySelector('canvas'), ok = await until(() => /\d/.test(c.dataset.tilt || ''), 1500); b.click(); if (!ok) untested('No reading came from the device\'s motion sensor.'); }}
  ]);

  group('Presenting', [
    {id: 'presenter', title: 'Presenter window, following the slides', press: true, lost: 'The presenter window does not work. Speaker notes can show on the slides\' own screen (N).', async run() {
      await at('pictures'); let pw = null; const real = W.open; W.open = (...a) => pw = real.apply(W, a);
      try {
        key('p'); W.open = real; if (!pw) untested('The browser did not let a window open.');
        const P = () => pw.document.querySelector('#tc-pv'), text = s => P().querySelector(s).textContent;
        expect(await until(() => pw.TeXCast.present.presenter && P(), 8000), 'the window opened but showed nothing');
        expect(await until(() => /^connected/.test(text('.conn')), 5000), 'the window does not hear the slides');
        expect(/A note for the speaker/.test(text('.notes')), 'the notes do not show');
        const live = i => pw.frames[i].TeXCast.deck.pos; expect(await until(() => live(0) && live(1).step === 2, 6000), 'the pictures of this step and the next do not show');
        D.next(); expect(await until(() => live(0).step === 2 && live(1).step === 3 && /step 2 of 3/.test(text('.pos')), 4000), 'the window does not follow the slides');
        pw.dispatchEvent(new pw.KeyboardEvent('keydown', {key: 'PageDown', cancelable: true})); expect(await until(() => D.pos.step === 3, 3000), 'keys in the window do not move the slides');
      } finally { W.open = real; if (pw) pw.close(); W.focus(); T.present.openNotes(false); await until(() => !document.hidden, 3000); } }},
    {id: 'fullscreen', title: 'Full screen', extra: true, press: true, lost: 'The F key cannot fill the screen. Use the browser\'s own full screen.', async run() {
      const d = W.document; await at('pictures'); if (!d.fullscreenEnabled) return {limited: 'This browser does not let a page fill the screen. Use its own full screen.'};
      key('f'); if (!await until(() => d.fullscreenElement, 1500)) untested('The browser did not allow it on this press.');
      await until(() => near(W.innerWidth, screen.width, 2), 700); const r = el('pictures').getBoundingClientRect(), w = W.innerWidth, h = W.innerHeight;
      await d.exitFullscreen().catch(() => {}); await until(() => !d.fullscreenElement && !document.fullscreenElement, 2000); await sleep(250);
      expect(near(r.width, Math.min(w, h * 16 / 9), 2), 'the slide does not fill the screen'); }},
    {id: 'overview', title: 'Overview and filmstrip', lost: 'The overview (G) or the filmstrip (S) does not show.', async run() {
      await at('pictures', 2); const g = W.document.getElementById('tc-grid'); key('g'); await sleep(500);
      const t = [...g.querySelectorAll('.tile')], r = t.map(x => x.getBoundingClientRect());
      expect(g.classList.contains('show') && t.length === D.slides.length, 'the overview does not open'); expect(r.every(x => x.width > 30 && x.right <= W.innerWidth + 1), 'slides run out of the overview');
      key('ArrowRight'); key('Enter'); expect(await until(() => !g.classList.contains('show'), 1500) && D.slides[D.pos.slide].id === 'push', 'a slide cannot be chosen in the overview');
      key('s'); await sleep(400); const strip = W.document.getElementById('tc-strip').getBoundingClientRect(), s = el('push').getBoundingClientRect(); key('s'); await sleep(400);
      expect(strip.height > 40 && strip.bottom <= W.innerHeight + 1, 'the filmstrip does not show'); expect(s.bottom <= strip.top + 2, 'the filmstrip covers the slide'); }},
    {id: 'tools', title: 'Black screen, notes, help and slide numbers', lost: 'Some of the presenter\'s keys do not work.', async run() {
      await at('pictures'); const id = i => W.document.getElementById(i), seen = [];
      key('b'); await frames(2); if (style(id('tc-blank'), 'display') !== 'block') seen.push('B (black screen)'); key('b'); await frames(1);
      key('n'); await frames(2); if (!/A note for the speaker/.test(id('tc-notesbox').textContent) || !id('tc-notesbox').getBoundingClientRect().height) seen.push('N (notes)'); key('n');
      key('?'); await frames(2); if (id('tc-help').getBoundingClientRect().height < 100) seen.push('? (help)'); key('Escape');
      key('3'); key('Enter'); await frames(2); if (D.slides[D.pos.slide].id !== 'zoom') seen.push('3 Enter (go to slide 3)');
      expect(!seen.length, 'These keys did nothing: ' + seen.join(', ')); }},
    {id: 'awake', title: 'Keeps the screen on', extra: true, lost: 'The screen may go dark during a long slide. Set the computer to stay awake.', async run() {
      expect(navigator.wakeLock, 'this browser cannot keep the screen on'); let l; try { l = await navigator.wakeLock.request('screen'); } catch (e) { return {limited: 'The browser refused just now, which it also does on low battery.'}; } await l.release(); }},
    {id: 'kept', title: 'Remembers your settings', extra: true, lost: 'Dark mode and other choices are forgotten when the deck is opened again.', async run() {
      try { localStorage.setItem('texcast:check', 'yes'); const ok = localStorage.getItem('texcast:check') === 'yes'; localStorage.removeItem('texcast:check'); expect(ok, ''); } catch (e) { throw new Error('storage is off, as in some private windows'); } }}
  ]);

  group('Sound and playing by itself', [
    {id: 'guided', title: 'A deck that plays by itself', lost: 'Guided mode (K) does not run.', async run() {
      await at('pictures'); key('k'); const ok = await until(() => D.pos.step === 3, 5000); T.guide.pause(); expect(ok, 'the deck did not move on by itself'); }},
    {id: 'recorded', title: 'Recorded voiceovers', extra: true, press: true, lost: 'Recordings do not play. Captions still show.', async run() {
      const a = new W.Audio(quietWav()); a.volume = 0; let ended = false; a.onended = () => { ended = true; };
      try { await a.play(); } catch (e) { if (e.name === 'NotAllowedError') untested('The browser did not allow sound on this press.'); throw new Error('sound does not play'); }
      expect(await until(() => ended, 3000), 'the recording did not end'); const no = [['MP3', 'audio/mpeg'], ['M4A', 'audio/mp4; codecs="mp4a.40.2"']].filter(([, t]) => !a.canPlayType(t)).map(([n]) => n);
      if (no.length) return {limited: `Plays recordings, but not ${no.join(' or ')} files.`}; return 'Played without sound. Listen to one in your own deck.'; }},
    {id: 'voice', title: 'The browser\'s own voice', extra: true, press: true, lost: 'Captions are not read out. Use recordings, or let people read them.', async run() {
      expect('speechSynthesis' in W, 'this browser has no voice'); const S = W.speechSynthesis; await until(() => S.getVoices().length, 1500); const n = S.getVoices().length; expect(n, 'this computer has no voices for the browser');
      const u = new W.SpeechSynthesisUtterance('Test'); u.lang = 'en'; u.volume = 0; let end = '', why = ''; u.onend = () => { end = 'end'; }; u.onerror = e => { end = 'error'; why = e.error; }; S.cancel(); S.speak(u);
      await until(() => end, 6000); S.cancel(); if (why === 'not-allowed') untested('The browser did not allow speech on this press.'); expect(end === 'end', 'the voice did not finish a word' + (why ? ` (${why})` : '')); return `${n} voices. Tried without sound.`; }}
  ]);

  group('Web editions of papers and theses', [
    {id: 'reader', title: 'The page, its settings and its live figures', lost: 'Web editions do not work properly. Read the PDF.', async run() {
      const f = await load('page.html', w => w.document.readyState === 'complete' && w.document.querySelector('.plate .controls:not([hidden])')), w = f.contentWindow, d = w.document;
      try {
        const bg = () => [d.body, d.documentElement].map(e => w.getComputedStyle(e).backgroundColor).join(), set = v => { const t = d.querySelector('#theme'); t.value = v; t.onchange(); };
        set('light'); const a = bg(); set('dark'); const b = bg(); set('light'); expect(a !== b, 'the theme does not change');
        const p = d.querySelector('.plate'), count = () => p.querySelector('.step').textContent; w.scrollTo(0, p.getBoundingClientRect().top + w.scrollY - 60); await sleep(150);
        p.querySelector('.next').click(); expect(await until(() => p.querySelector('.window.live iframe'), 5000), 'the figure does not come to life');
        const was = count(); p.querySelector('.next').click(); await sleep(100); expect(count() !== was, 'the figure does not step');
        p.querySelector('.zoom').click(); const z = d.querySelector('dialog'); expect(z.open && await until(() => z.querySelector('.window.live'), 4000), 'the figure does not enlarge'); z.close();
      } finally { f.remove(); } }},
    {id: 'math', title: 'Formulas in the page (MathML)', lost: 'Formulas in web editions are not laid out. Read the PDF, or use a newer browser.', async run() {
      const f = await load('page.html', w => w.document.readyState === 'complete' && w.document.querySelector('mfrac'));
      try { const q = f.contentWindow.document.querySelector('mfrac').getBoundingClientRect(), [n, m] = [...f.contentWindow.document.querySelector('mfrac').children].map(e => e.getBoundingClientRect());
        expect(q.width && n.bottom <= m.top + 3 && near(n.left + n.width / 2, m.left + m.width / 2, 3), 'a fraction is drawn in one line'); const r = f.contentWindow.document.querySelector('msqrt').getBoundingClientRect(); expect(r.height > n.height * 1.8, 'a root is not drawn around its fraction'); } finally { f.remove(); } }},
    {id: 'loop', title: 'Figures that play over and over', lost: 'Looping figures stand still.', async run() {
      const f = await load('page-figures.html?motion=on&dark=off', w => w.TeXCast && w.TeXCast.loop), d = f.contentWindow.TeXCast.deck;
      try { const a = d.pos.step, ok = await until(() => d.pos.step !== a, 4000); expect(ok, 'the figure did not move on'); f.contentWindow.document.querySelector('.tc-loop').click(); expect(!f.contentWindow.TeXCast.loop.on, 'the Pause button does not work'); } finally { f.remove(); } }}
  ]);
  group('All of it', [{id: 'errors', title: 'No errors while it ran', lost: 'Something went wrong inside TeXCast. Please report it with these results.', async run() { expect(!errors.length, [...new Set(errors)].slice(0, 3).join('; ')); }}]);
  // those that need the press come first, while the browser still counts it. Most browsers allow a window or full screen
  // for one press, not both, and a talk needs the window more; Firefox allows both when full screen is first
  const FIRST = [...(/Firefox\//.test(navigator.userAgent) ? ['fullscreen', 'presenter'] : ['presenter', 'fullscreen']), 'recorded', 'voice'];

  function quietWav() { // a tenth of a second of silence, 8 kHz, 8 bit
    const n = 800, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true);
    let t = ''; b.forEach(x => { t += String.fromCharCode(x); }); return 'data:audio/wav;base64,' + btoa(t); }

  // ---------------------------------------------------------------- how smoothly it moves: told, never a failure
  async function pace(ms, act, every) { // frames drawn in ms, while act() is called every so often; and the time the player's own scripts took
    const real = W.requestAnimationFrame, times = []; let cost = 0;
    W.requestAnimationFrame = f => real.call(W, t => { const a = performance.now(); try { f(t); } finally { cost += performance.now() - a; } });
    let i = 0; const go = () => act && act(i++); go(); const timer = act ? setInterval(go, every) : 0, t0 = performance.now();
    await new Promise(done => { const stop = setTimeout(done, ms + 2000); (function f(t) { if (t != null) times.push(performance.now()); if (performance.now() - t0 < ms) real.call(W, f); else { clearTimeout(stop); done(); } })(); });
    clearInterval(timer); W.requestAnimationFrame = real;
    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b), all = gaps.reduce((a, b) => a + b, 0) || 1;
    return {fps: round(1000 * gaps.length / all), median: gaps[gaps.length >> 1] || 0, longest: Math.round(gaps[gaps.length - 1] || 0), script: round(cost / Math.max(1, times.length), 2)}; }
  async function measure() {
    await at('kept'); const idle = await pace(700), hz = Math.round(1000 / (idle.median || 1000)), out = [];
    const scene = async (name, start, step, act, every) => { await at(start, step); const p = await pace(1900, act, every);
      out.push({scene: name, fps: p.fps, longest: p.longest, script: p.script, verdict: p.fps >= .9 * Math.min(hz, 60) && p.longest < 120 ? 'smooth' : p.fps >= 24 ? 'fair' : 'slow'}); await sleep(100); };
    await scene('Changing slides', 'pictures', 3, i => i % 4 < 2 ? D.next() : D.prev(), 800);
    await scene('A figure as large as the slide', 'behind', 1, i => D.show(D.find('behind'), 2 - i % 2), 900);
    await scene('A formula rearranging', 'symbols', 1, i => D.show(D.find('symbols'), 2 - i % 2), 900);
    return {display: hz, opened: opened, scenes: out}; }

  // ---------------------------------------------------------------- running them, and telling
  const WORD = {pass: 'Works', fail: 'Does not work', limited: 'Limited', untested: 'Not tested', running: 'Checking', waiting: ''};
  const API = window.TeXCastCheck = {state: 'loading', results: [], speed: null, summary: null, took: 0, browser: navigator.userAgent, text}, rows = {};
  { let g = ''; for (const c of CHECKS) { const list = $('#list'); if (c.group !== g) { g = c.group; const h = document.createElement('h2'); h.textContent = g; list.append(h); }
    const r = rows[c.id] = document.createElement('div'); r.className = 'item'; r.dataset.id = c.id; r.innerHTML = '<span class="name"></span><span class="state"></span><span class="note" hidden></span>'; r.children[0].textContent = c.title; list.append(r); } }
  function tell(c, status, note) {
    const r = rows[c.id], n = r.children[2]; r.dataset.status = status; r.children[1].textContent = WORD[status]; n.textContent = note || ''; n.hidden = !note;
    if (status === 'untested' && c.press && c.id !== 'tilt' || status === 'untested' && c.id === 'tilt' && /asks/.test(note)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Try it'; b.onclick = () => again(c); n.append(b); n.hidden = false; } }
  async function one(c, pressed) {
    tell(c, 'running'); now.textContent = c.title; const t = performance.now(); let status = 'pass', note = '', timer, tries = 0;
    for (;;) { status = 'pass'; note = ''; tries++; try { const out = await Promise.race([c.run(pressed), new Promise((_, no) => { timer = setTimeout(() => no(new Error('it took too long')), 25000); })]);
      if (out && out.limited) { status = 'limited'; note = out.limited; } else if (out) note = out;
    } catch (e) { status = e instanceof Untested ? 'untested' : c.extra ? 'limited' : 'fail'; note = e.message || String(e); note = note[0].toUpperCase() + note.slice(1) + (/[.?!]$/.test(note) ? '' : '.'); if (status === 'limited') note += ' ' + c.lost; }
    clearTimeout(timer);
    if (status !== 'fail' || c.id === 'errors') break;
    await deck();                             // what a failed check left open must not spoil the next one
    if (c.press || tries > 1) break; }        // and a busy moment can spoil one try, so a failure is tried again
    if (status === 'pass' && tries > 1) note = 'Worked on the second try.';
    if (document.hidden && status !== 'pass') { status = 'untested'; note = 'This page was hidden while it ran. Keep it in view and check again.'; }
    const i = CHECKS.indexOf(c), res = {id: c.id, group: c.group, title: c.title, status, note, lost: status === 'fail' ? c.lost : '', ms: Math.round(performance.now() - t)};
    API.results = API.results.filter(r => r.id !== c.id).concat(res).sort((a, b) => CHECKS.findIndex(x => x.id === a.id) - CHECKS.findIndex(x => x.id === b.id));
    tell(CHECKS[i], status, note); return res; }

  const MINE = k => k.startsWith('texcast:') || k === 'texcast-loop';
  let kept = null;
  const store = {save() { try { kept = Object.entries(localStorage).filter(([k]) => MINE(k)); kept.forEach(([k]) => localStorage.removeItem(k)); } catch (e) { kept = null; } },
    back() { if (!kept) return; try { Object.keys(localStorage).filter(MINE).forEach(k => localStorage.removeItem(k)); kept.forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} kept = null; }};
  addEventListener('pagehide', () => store.back());

  let opened = 0;
  async function deck() { // the test deck, new; the old one goes
    if (frame) frame.remove(); frame = put('deck.html?motion=on&dark=off&controls=default'); const f = frame;
    if (!await until(() => f.contentWindow.TeXCast && f.contentWindow.TeXCast.present && f.contentWindow.TeXCast.guide && f.contentWindow.document.readyState === 'complete', 30000)) return false;
    W = f.contentWindow; T = W.TeXCast; D = T.deck; listen(W, 'deck'); return true; }
  async function ready() { // before the press, so that nothing has to load between the press and what needs it
    const t = performance.now(); store.save(); const ok = await deck(); opened = Math.round(performance.now() - t); store.back();
    if (!ok) { runB.textContent = 'Reload the page'; runB.disabled = false; runB.onclick = () => location.reload(); return fatal(); }
    API.state = 'ready'; runB.disabled = false; runB.textContent = 'Check this browser'; }
  function fatal() { API.state = 'done'; API.summary = {ok: false, pass: 0, fail: CHECKS.length, limited: 0, untested: 0}; API.fatal = errors.join('; ') || 'the deck did not start';
    title(location.protocol === 'file:' ? 'Open this page from the web' : 'TeXCast does not start in this browser', 'bad');
    $('#about').textContent = location.protocol === 'file:' ? 'A page opened from a file may not look into another one. Use the page on the TeXCast site, or serve this folder.' : 'The test deck did not open. Try a current version of Chrome, Edge, Firefox or Safari, or present from the PDF.'; }
  const title = (t, cls) => { const h = $('#verdict'); h.textContent = t; h.className = cls || ''; };

  function busy(on) { document.body.classList.toggle('running', on); runB.disabled = on; copyB.hidden = on || !API.summary; API.state = on ? 'running' : 'done'; }
  async function run() {
    if (API.state === 'running') return; const began = performance.now(); API.results = []; API.summary = API.speed = null; errors.length = 0; busy(true); store.save(); runB.textContent = 'Checking'; $('#speed').hidden = $('#trouble').hidden = true; title('Checking this browser'); CHECKS.forEach(c => tell(c, 'waiting')); T.dark.set('off');
    try { const last = CHECKS[CHECKS.length - 1], order = FIRST.map(id => CHECKS.find(c => c.id === id)).concat(CHECKS.filter(c => !FIRST.includes(c.id) && c !== last));
      for (const c of order) await one(c);
      now.textContent = 'How smoothly it moves'; API.speed = await measure(); await one(last); await at('pictures'); API.took = Math.round(performance.now() - began);
    } finally { store.back(); } finish(); }
  async function again(c) { if (API.state === 'running') return; busy(true); store.save(); try { await one(c, true); await at('pictures'); } finally { store.back(); } finish(); }

  function finish() {
    const n = s => API.results.filter(r => r.status === s).length, S = API.summary = {pass: n('pass'), fail: n('fail'), limited: n('limited'), untested: n('untested')}; S.ok = !S.fail;
    S.left = API.results.filter(r => rows[r.id].querySelector('button')).length;   // could be tried with another press
    const bad = API.results.filter(r => r.status === 'fail');
    title(S.fail ? S.fail === 1 ? 'One thing does not work here' : `${S.fail} things do not work here` : S.left ? `TeXCast works here so far, with ${S.left === 1 ? 'one thing' : S.left + ' things'} left to try` : 'TeXCast works in this browser', S.fail ? 'bad' : 'good');
    $('#about').textContent = `${S.pass} of ${CHECKS.length} checks passed` + [[S.fail, 'failed'], [S.limited, 'limited'], [S.untested, 'not tested']].filter(x => x[0]).map(([k, w]) => `, ${k} ${w}`).join('') + '. ' + pacing() + ' These results stay on this computer unless you copy them.';
    const list = $('#trouble'); list.hidden = !bad.length; list.replaceChildren(...bad.map(r => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = r.title + ': '; li.append(b, r.lost); return li; }));
    if (API.speed) { $('#speed').hidden = false; $('#speed tbody').replaceChildren(...API.speed.scenes.map(s => { const tr = document.createElement('tr'); [s.scene, Math.round(s.fps), s.longest + ' ms', s.verdict].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.append(td); }); return tr; }));
      $('#speednote').textContent = `This screen draws ${API.speed.display} frames a second when nothing moves. The test deck opened in ${(API.speed.opened / 1000).toFixed(1)} s. Speed changes with the battery and with what else is open, so it never counts as a failure.`; }
    now.textContent = '\u00a0'; busy(false); runB.textContent = 'Check again'; runB.classList.add('again'); }
  function pacing() { if (!API.speed) return ''; const v = API.speed.scenes.map(s => s.verdict); return v.includes('slow') ? 'Animations are slow here.' : v.includes('fair') ? 'Animations are a little uneven here.' : 'Animations are smooth.'; }
  function text() {
    const S = API.summary || {}, line = r => `${WORD[r.status].padEnd(14)} ${r.title}${r.note ? '. ' + r.note : ''}`;
    return [`TeXCast browser check, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, $('#verdict').textContent + '. ' + `${S.pass} passed, ${S.fail} failed, ${S.limited} limited, ${S.untested} not tested.`, API.browser,
      `Window ${innerWidth} x ${innerHeight}, ${devicePixelRatio} pixels per point`, '', ...API.results.map(line), '', ...(API.speed ? [`Screen: ${API.speed.display} frames a second; the deck opened in ${API.speed.opened} ms`, ...API.speed.scenes.map(s => `${s.scene}: ${s.fps} frames a second, longest wait ${s.longest} ms, scripts ${s.script} ms a frame, ${s.verdict}`)] : [])].join('\n'); }
  copyB.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(text()); } catch (e) { const a = document.createElement('textarea'); a.id = 'copied'; a.value = text(); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
    copyB.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { copyB.textContent = 'Copy the results'; }, 1500); };
  runB.onclick = run;
  ready();
})();
