#!/usr/bin/env node
/* film.js: film an animated deck, as a GIF or a video: MP4, MOV or WebM (tools/texcast -A).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). Decision 69.

     node film.js DECK.html OUT.gif [OUT.mp4 OUT.mov OUT.webm ..] [SETTING=VALUE ..]

   DECK.html is any HTML deck of TeXCast's, a file or an address. It is opened in a headless Chrome (CHROME,
   google-chrome, chromium, or Chrome on a Mac) and played step by step, as a speaker would click through it.
   Settings:
     steps=   what to film, joined by +: a slide (light), one step of it (light.2) or some (light.2-4), by the
              slide's name or number. Default: every slide but the backups
     hold=    seconds to stay on each step once it has stopped moving (1.5)
     width=   of the picture, in pixels (800 for a GIF, 1280 for MP4 and WebM, 1920 for MOV); the height is 9/16 of it
     fps=     pictures a second (25)
     dark=on  film it in dark mode
     each     one film for each slide: OUT-<slide>.gif
     prores   the MOV in ProRes 422, for editing, instead of H.264

   Time in the page is ours, not the clock's: performance.now, Date, setTimeout, setInterval, requestAnimationFrame
   and the browser's own animations and transitions stand still while a picture is taken and then all move on by one
   frame. So no frame is late or lost however heavy the slide is, and the same deck gives the same film (Math.random starts from a
   fixed seed). What runs on a time of its own is not held: videos, plugins and web pages of another origin.
   ffmpeg puts the pictures together. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os'), {pathToFileURL} = require('url');
const W = 1280, H = 720;           // the window the deck is laid out in, as on a laptop
const MOVES_AT_MOST = 60;          // seconds: a step that still moves then is taken to go on for ever

// ---- settings
const FORMATS = {gif: 800, mp4: 1280, mov: 1920, webm: 1280};   // and their usual widths
function settings(args) {
  const s = {steps: null, hold: 1.5, width: null, fps: 25, dark: false, each: false, prores: false};
  for (const a of args) {
    const m = /^(\w+)(?:=(.*))?$/s.exec(a), k = m && m[1], v = m && m[2], num = (lo, hi) => {
      const x = +v; if (!v || !(x >= lo && x <= hi)) throw new Error(`${k}= is a number from ${lo} to ${hi}, not "${v || ''}"`); return x; };
    if (k === 'steps') s.steps = v || null;
    else if (k === 'hold') s.hold = num(0, 60);
    else if (k === 'fps') s.fps = num(1, 50);
    else if (k === 'width') s.width = 32 * Math.max(1, Math.round(num(32, 3840) / 32));   // so that 9/16 of it is even
    else if (k === 'dark') s.dark = v !== 'off';
    else if (k === 'each') s.each = v !== 'off';
    else if (k === 'prores') s.prores = v !== 'off';
    else throw new Error(`no setting "${a}": there are steps=, hold=, width=, fps=, dark=, each and prores`);
  }
  return s;
}
// what to film: [[slide index, step], ..] from steps= and the deck's slides [{id, number, steps}]
function plan(text, slides) {
  const all = (i, a, b) => Array.from({length: b - a + 1}, (_, k) => [i, a + k]);
  if (!text) return slides.flatMap((x, i) => /^B/i.test(x.number || '') ? [] : all(i, 1, x.steps));
  return text.split('+').map(t => t.trim()).filter(Boolean).flatMap(t => {
    const at = n => { const i = slides.findIndex(x => x.id === n); return i >= 0 ? i : slides.findIndex(x => (x.number || '') === n); };
    let i = at(t); if (i >= 0) return all(i, 1, slides[i].steps);
    const m = /^(.*)\.(\d+)(?:-(\d+))?$/.exec(t); i = m ? at(m[1]) : -1;
    if (i < 0) throw new Error(`no slide "${m ? m[1] : t}" to film: the slides are ${slides.map(x => x.id).join(', ')}`);
    const a = +m[2], b = m[3] ? +m[3] : a;
    if (a < 1 || b < a || b > slides[i].steps) throw new Error(`"${t}": slide ${m[1]} has ${slides[i].steps} step${slides[i].steps > 1 ? 's' : ''}`);
    return all(i, a, b);
  });
}

// ---- in the page: the clock. It is put in before the page's own scripts, in every frame, and starts at 0, stopped.
function clock() {
  let F; try { F = window.top.__film; if (window !== window.top && !F) return; } catch (e) { return; }   // a frame of another origin keeps its own time
  if (!F) {
    F = {t: 0, born: Date.now(), timers: new Map(), id: 1e6, frames: [], docs: new Set(), anims: new Map(), did: 0, shown: 0, seed: 1};
    // the browser's animations and transitions: stopped as soon as seen, then moved by hand
    F.adopt = () => { for (const d of F.docs) for (const a of d.getAnimations ? d.getAnimations() : []) {
      if (F.anims.has(a) || a.playState === 'finished') continue;
      if (a.playState === 'paused') { F.anims.set(a, null); continue; }   // the page stopped it itself
      a.pause(); a.currentTime = 0; F.anims.set(a, {from: F.t, end: +a.effect.getComputedTiming().endTime, rate: Math.abs(a.playbackRate) || 1}); F.did++; } };
    const run = (f, ...x) => { F.did++; try { f(...x); } catch (e) { console.error(e); } };
    // one frame on, by dt milliseconds; how much happened in it (0: the picture is the same)
    F.tick = dt => { F.did = F.shown; F.shown = 0; F.adopt(); const end = F.t + dt;
      for (;;) { let q = null; for (const x of F.timers.values()) if (x.at <= end && (!q || x.at < q.at || x.at === q.at && x.id < q.id)) q = x;
        if (!q) break; F.t = Math.max(F.t, q.at); if (q.every) q.at += q.every; else F.timers.delete(q.id); run(q.f, ...q.x); }
      F.t = end;
      for (const [a, m] of F.anims) { if (!m) { if (a.playState !== 'paused') F.anims.delete(a); continue; }
        if (a.playState !== 'paused') { F.anims.delete(a); continue; }   // cancelled, or the page has taken it over
        const c = (F.t - m.from) * m.rate; F.did++; if (c >= m.end) { a.finish(); F.anims.delete(a); } else a.currentTime = c; }
      const list = F.frames; F.frames = []; for (const x of list) if (!x.off) run(x.f, F.t);
      F.adopt(); return F.did; };
    // whether the step shown is still on its way: a slide change, tweens, morphs, played animations, or anything
    // animated that ends. A figure that goes on for ever is not.
    F.busy = () => { const T = window.TeXCast, D = T && T.deck; if (!D) return false;
      const el = D.slides[D.pos.slide], st = el._tc, mo = el._tcm;
      return !!(document.querySelector('.tc-leaving,.tc-ghosts') || st && (st.raf || st.graf) || mo && mo.raf || T.play && T.play.busy && T.play.busy()
        || [...F.anims.values()].some(m => m && isFinite(m.end))); };
    // a page opened at a later step moves there from the deck's first, and fades it in; a film starts with that step there,
    // and only the animations that belong to it still to play. Showing the same step again ends any such move, and played
    // animations are then told that the slide is new
    F.begin = () => { const D = window.TeXCast && window.TeXCast.deck; if (D) { const {slide, step} = D.pos, st = D.slides[slide]._tc; if (st) st.glide = {};
        D.show(slide, step); dispatchEvent(new CustomEvent('texcast:show', {detail: {slide, step, from: {slide: -1, step: 1}, instant: false}})); }
      F.adopt(); for (const [a, m] of F.anims) if (m && a.transitionProperty) { a.finish(); F.anims.delete(a); } };
    F.slides = () => window.TeXCast && TeXCast.deck ? TeXCast.deck.slides.map((el, i) => ({id: el.id, number: el.dataset.number || String(i + 1), steps: TeXCast.deck.steps(i)})) : null;
    F.show = (i, k) => { TeXCast.deck.show(i, k); F.adopt(); F.shown = 1; };
    window.__film = F;
  }
  F.docs.add(document);
  const now = () => F.born + F.t, set0 = window.setTimeout.bind(window), clear0 = window.clearTimeout.bind(window), D0 = Date;
  performance.now = () => F.t;
  window.Date = new Proxy(D0, {construct: (T, a, N) => Reflect.construct(T, a.length ? a : [now()], N), apply: () => new D0(now()).toString(), get: (T, k) => k === 'now' ? now : Reflect.get(T, k)});
  const add = (f, ms, every, x) => { const id = ++F.id; if (typeof f !== 'function') f = new Function(String(f)); F.timers.set(id, {id, f, x, at: F.t + ms, every}); return id; };
  // a timer of no time is about order, not time: it runs by itself, also while the page loads
  window.setTimeout = (f, ms, ...x) => +ms > 0 ? add(f, +ms, 0, x) : set0(f, 0, ...x);
  window.setInterval = (f, ms, ...x) => add(f, Math.max(4, +ms || 0), Math.max(4, +ms || 0), x);
  window.clearTimeout = window.clearInterval = id => { F.timers.delete(id); clear0(id); };
  window.requestAnimationFrame = f => { const id = ++F.id; F.frames.push({id, f, off: false}); return id; };
  window.cancelAnimationFrame = id => { const x = F.frames.find(q => q.id === id); if (x) x.off = true; };
  Math.random = () => { F.seed = F.seed + 0x6D2B79F5 | 0; let t = Math.imul(F.seed ^ F.seed >>> 15, 1 | F.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // mulberry32
}
const HIDE = '.tc-tools,.tc-loop,.tc-panel,#tc-ui,#tc-strip,#tc-menu{display:none!important}*{cursor:none!important}';

// ---- the browser, spoken to through a pipe in the DevTools protocol
function findChrome() {
  const names = [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].filter(Boolean);
  for (const n of names) { try { cp.execFileSync('sh', ['-c', 'command -v "$1"', 'sh', n], {stdio: 'pipe'}); return n; } catch (e) { /* next */ } }
  return null;
}
function openBrowser(chrome, tmp) {
  const p = cp.spawn(chrome, ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + path.join(tmp, 'profile'), '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-checker-imaging', '--hide-scrollbars', '--mute-audio',
    '--force-color-profile=srgb', `--window-size=${W},${H}`, 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe']});
  const waiting = new Map(), heard = []; let id = 0, parts = [], said = '', gone = null;
  const end = why => { gone = gone || new Error(why); for (const w of waiting.values()) w.no(gone); waiting.clear(); };
  p.stderr.on('data', d => { said = (said + d).slice(-2000); });
  p.on('error', e => end(`could not start ${chrome}: ${e.message}`));
  p.on('exit', c => end(`the browser stopped (${c})\n${said.trim()}`));
  p.stdio[3].on('error', () => {});
  p.stdio[4].on('data', d => { for (let i; (i = d.indexOf(0)) >= 0; d = d.subarray(i + 1)) { parts.push(d.subarray(0, i)); const m = JSON.parse(Buffer.concat(parts).toString()); parts = [];
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) m.error ? w.no(new Error(m.error.message)) : w.yes(m.result); } else for (const f of heard) f(m); }
    if (d.length) parts.push(d); });
  const send = (method, params, sessionId) => new Promise((yes, no) => { if (gone) return no(gone); waiting.set(++id, {yes, no}); p.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0'); });
  return {send, on: f => heard.push(f), close: () => new Promise(r => { if (gone) return r(); p.on('exit', r); send('Browser.close').catch(() => {}); setTimeout(() => p.kill('SIGKILL'), 3000).unref(); })};
}

async function openPage(browser, url, scale, dark) {
  const {targetId} = await browser.send('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await browser.send('Target.attachToTarget', {targetId, flatten: true});
  const send = (m, p) => browser.send(m, p || {}, sessionId), errors = [];
  browser.on(m => { if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails; errors.push((x.exception && x.exception.description || x.text).split('\n')[0]); } });
  const ask = async expression => { const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: scale, mobile: false});
  await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'no-preference'}, {name: 'prefers-color-scheme', value: dark ? 'dark' : 'light'}]});
  await send('Page.addScriptToEvaluateOnNewDocument', {source: `(${clock})()`});
  const r = await send('Page.navigate', {url}); if (r.errorText) throw new Error(`could not open ${url}: ${r.errorText}`);
  for (const t0 = Date.now(); !await ask("location.href!=='about:blank'&&document.readyState==='complete'").catch(() => false);) {
    if (Date.now() - t0 > 120000) throw new Error(`${url} did not load in two minutes`); await new Promise(r => setTimeout(r, 50)); }
  await ask(`(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
    const s=document.createElement('style');s.textContent=${JSON.stringify(HIDE)};document.head.appendChild(s);if(window.TeXCast&&TeXCast.loop)TeXCast.loop.set(false);})()`);
  return {send, ask, errors, close: () => browser.send('Target.closeTarget', {targetId})};
}
const address = (url, s, at) => { const u = new URL(url); u.searchParams.set('dark', s.dark ? 'on' : 'off'); u.searchParams.set('controls', 'none'); u.searchParams.set('guided', 'none'); if (at) u.hash = at; return u.href; };

// play the steps and take the pictures: 000000.png, 000001.png, .. in dir; how many
async function shoot(browser, url, slides, steps, s, scale, dir) {
  const page = await openPage(browser, address(url, s, `${slides[steps[0][0]].id}.${steps[0][1]}`), scale, s.dark);
  let n = 0, last = null; const dt = 1000 / s.fps, file = i => path.join(dir, String(i).padStart(6, '0') + '.png');
  const frame = async ms => { const did = await page.ask(`__film.tick(${ms})`);
    if (last === null || did) { last = file(n); fs.writeFileSync(last, Buffer.from((await page.send('Page.captureScreenshot', {format: 'png', optimizeForSpeed: true})).data, 'base64')); }
    else fs.linkSync(last, file(n));   // nothing happened: the same picture again
    n++; };
  await page.ask('__film.begin()'); await frame(0);
  for (let j = 0; j < steps.length; j++) {
    if (j) await page.ask(`__film.show(${steps[j]})`);
    for (let k = 0; k < MOVES_AT_MOST * s.fps; k++) { await frame(dt); if (!await page.ask('__film.busy()')) break; }
    for (let k = Math.round(s.hold * s.fps); k > 0; k--) await frame(dt);
  }
  await page.close();
  for (const e of new Set(page.errors)) console.log(`note    the page reported: ${e}`);
  return n;
}

// ---- the pictures into a film
function ffmpeg(args) {
  const r = cp.spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 16 << 20});
  if (r.status !== 0) throw new Error('ffmpeg: ' + (r.error ? r.error.message : r.stderr.toString().trim().split('\n').slice(-4).join('\n')));
}
function encode(dir, out, s) {
  const kind = path.extname(out).slice(1).toLowerCase(), w = s.width || FORMATS[kind], h = w * 9 / 16, from = ['-framerate', String(s.fps), '-i', path.join(dir, '%06d.png')];
  const size = `scale=${w}:${h}:flags=lanczos`;
  if (kind === 'gif') {   // one palette for the whole film, made from all of it; a second pass, so that long films fit in memory
    const palette = path.join(dir, 'palette.png');
    ffmpeg([...from, '-vf', `${size},palettegen=stats_mode=full`, palette]);
    ffmpeg([...from, '-i', palette, '-lavfi', `${size}[a];[a][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', out]);
  } else {   // a MOV goes on into Keynote or an editor, which compresses it again: more bits than for an MP4
    const prores = kind === 'mov' && s.prores, codec = prores ? ['-c:v', 'prores_ks', '-profile:v', '2'] : kind === 'webm' ? ['-c:v', 'libvpx-vp9', '-crf', '30', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2']
      : ['-c:v', 'libx264', '-preset', 'slow', '-crf', kind === 'mov' ? '14' : '20', '-tune', 'animation'];
    ffmpeg([...from, '-vf', `${size}:out_color_matrix=bt709:out_range=tv,format=${prores ? 'yuv422p10le' : 'yuv420p'}`, ...codec,
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', ...(kind === 'webm' ? [] : ['-movflags', '+faststart']), '-an', out]);
  }
  return {w, h};
}

async function main(args) {
  const isOut = a => !/^\w+=/.test(a) && /\.(gif|mp4|mov|webm)$/i.test(a), outs = args.slice(1).filter(isOut);
  if (args.length < 2 || !outs.length) { console.error('usage: node film.js DECK.html OUT.gif [OUT.mp4 OUT.mov OUT.webm ..] [steps= hold= width= fps= dark=on each prores]'); return 2; }
  const s = settings(args.slice(1).filter(a => !isOut(a))), chrome = findChrome();
  const url = /^https?:\/\//.test(args[0]) ? args[0] : pathToFileURL(path.resolve(args[0])).href;
  if (s.prores && !outs.some(o => /\.mov$/i.test(o))) throw new Error('prores is for a MOV: film one too');
  if (!chrome) throw new Error('filming needs Chrome or Chromium: install it, or say where it is with CHROME');
  if (cp.spawnSync('ffmpeg', ['-version'], {stdio: 'ignore'}).status !== 0) throw new Error('filming needs ffmpeg');
  if (url.startsWith('file:') && !fs.existsSync(args[0])) throw new Error(`no file ${args[0]}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-film-')), scale = Math.max(1, ...outs.map(o => (s.width || FORMATS[path.extname(o).slice(1).toLowerCase()]) / W));
  const browser = openBrowser(chrome, tmp);
  try {
    const first = await openPage(browser, address(url, s), 1, s.dark), slides = await first.ask('__film.slides()'); await first.close();
    if (!slides) throw new Error(`${args[0]} is not an HTML deck of TeXCast's (build one with tools/texcast -H)`);
    const steps = plan(s.steps, slides); if (!steps.length) throw new Error('nothing to film');
    const reels = s.each ? [...new Set(steps.map(x => x[0]))].map(i => [slides[i].id.replace(/[^\w.-]+/g, '-'), steps.filter(x => x[0] === i)]) : [['', steps]];
    for (const [name, list] of reels) {
      const dir = path.join(tmp, 'film' + (name && '-' + name)); fs.mkdirSync(dir);
      const n = await shoot(browser, url, slides, list, s, scale, dir);
      for (const o of outs) { const out = name ? o.replace(/(\.\w+)$/, `-${name}$1`) : o, {w, h} = encode(dir, out, s);
        console.log(`ok      ${out} (${w} x ${h}, ${(n / s.fps).toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB)`); }
      fs.rmSync(dir, {recursive: true, force: true});
    }
  } finally { await browser.close(); fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 5}); }
  return 0;
}
if (require.main === module) main(process.argv.slice(2)).then(c => process.exit(c), e => { console.error('FAILED  ' + e.message); process.exit(1); });
else module.exports = {settings, plan, clock, findChrome, openBrowser};
