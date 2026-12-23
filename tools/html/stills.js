#!/usr/bin/env node
/* stills.js: make the PDF stills of a deck's components (\tcComponent).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).

     node stills.js DECK.texcast.jsonl SOURCE-DIR OUT-DIR

   For every component in the manifest it computes the parameters of each build step (and
   of each sampled page between steps, when the deck was built with -T), with tween.js, the
   same code the HTML player uses, and asks the component for a picture:
     - a component with svg(params, box) is drawn here, in Node, as SVG;
     - a component with only mount(el, params, box) is drawn in a headless Chrome, when one
       is found (CHROME, google-chrome, chromium), and saved as PNG inside an SVG.
   Each SVG is turned into PDF with rsvg-convert. Files that are already up to date are left
   alone. Prints "stills: <made> made, <kept> kept"; exits 1 if a still could not be made.

   A component script is a plain script (not a module) that registers itself:
     TeXCast.component('name', {svg(params, box) {..}, mount(el, params, box) {..}})
   box is {width, height} in mm. svg returns an SVG string that fills the box. mount draws
   into the element el and returns {update(params), destroy()}.

   A still is called <id>-<step>, or <still>-<step> when the manifest gives the component a still name of its own,
   as it does when another slide has a component of the same id.

   Points for labels (\tcLabel): for a component that a label names, each still also gets
   <name>.points.tex, the points the component reports on that step, for LaTeX to place the
   labels: from anchors(params, box) on a component with svg(), or from the anchors() of what
   mount() returned, read in Chrome once the still has settled. Each line is
   \texcast@point{<name>}{<x mm>}{<y mm>}{<opacity>}, from the component's lower left corner, y up. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const Tween = require('./tween.js');

function readManifest(file) {
  return fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
}
function scriptsOf(rec) { return String(rec.script || '').split(',').map(s => s.trim()).filter(Boolean); }
function loadComponents(files, srcdir) {
  const comps = {};
  const sandbox = {TeXCast: {scripts: {}, component: (n, c) => { comps[n] = c; }}, TeXCastTween: Tween, console, Math};
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  // a script that needs a browser (document, WebAssembly, ...) fails here; its components then draw in Chrome
  let browserOnly = false;
  for (const f of files) {
    try { vm.runInContext(fs.readFileSync(path.resolve(srcdir, f), 'utf8'), sandbox, {filename: f}); } catch (e) { browserOnly = true; }
  }
  return {comps, browserOnly};
}
const crypto = require('crypto');
function stillKey(rec, params, srcdir) {   // what a browser still depends on: its size, its values and its scripts
  const h = crypto.createHash('sha256').update(JSON.stringify([rec.component, rec.w, rec.h, params]));
  for (const f of scriptsOf(rec)) h.update(fs.readFileSync(path.resolve(srcdir, f)));
  return h.digest('hex');
}
function findChrome() {
  const names = [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome'].filter(Boolean);
  for (const n of names) { try { cp.execFileSync('sh', ['-c', 'command -v "$1"', 'sh', n], {stdio: 'pipe'}); return n; } catch (e) { /* next */ } }
  return null;
}
const PX_PER_MM = 8;  // stills drawn in a browser: 8 px per mm (about 200 dpi)
function chromePage(rec, params, srcdir, W, H, tail) {
  const scripts = scriptsOf(rec).map(f => '<script>' + fs.readFileSync(path.resolve(srcdir, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>').join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff}#c{width:${W}px;height:${H}px}</style>
<script>window.TeXCast={components:{},scripts:{},component(n,c){this.components[n]=c;}};</script>
<script>${fs.readFileSync(path.join(__dirname, 'tween.js'), 'utf8')}</script>${scripts}</head>
<body><div id="c"></div><script>
const el=document.getElementById('c');let inst=null;
try{const c=TeXCast.components[${JSON.stringify(rec.component)}];
if(!c)throw new Error('no component called '+${JSON.stringify(JSON.stringify(rec.component))});
inst=c.mount(el,${JSON.stringify(params)},{width:${rec.w},height:${rec.h}});}
catch(e){console.error('TeXCast still: '+e.message);}
${tail || ''}</script></body></html>`;
}
// Chrome on one page, with a time limit. Its virtual clock gives a page three seconds to settle without waiting for them, but
// while a page keeps asking for frames that clock can all but stop, and an animation timed by performance.now() then takes many
// minutes. So a still asks for reduced motion (it shows a step as it ends), and a page that is not done in time is
// drawn once more on the real clock.
const LIMIT = process.env.TEXCAST_CHROME_TIMEOUT ? +process.env.TEXCAST_CHROME_TIMEOUT : 60;   // seconds for one try
let stuck = false;   // Chrome hung twice on one page: there is no point in asking it for the rest
function runChrome(chrome, html, W, H, args) {
  const run = clock => {
    const r = cp.spawnSync(chrome, ['--headless=new', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--hide-scrollbars', '--force-device-scale-factor=1', '--force-prefers-reduced-motion', '--enable-logging=stderr', `--window-size=${W},${H}`, clock,
      ...args, 'file://' + html], {stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, timeout: LIMIT * 1000, killSignal: 'SIGKILL'});
    if (r.error) { if (r.error.code === 'ETIMEDOUT') return null; throw r.error; }
    const said = String(r.stderr), wrong = said.match(/"TeXCast still: ([^\n]*?)", source:/);   // what chromePage reports
    if (wrong) throw new Error(wrong[1]);
    if (r.status !== 0) throw new Error(`Chrome stopped (${r.signal || r.status}) ${said.trim().split('\n').pop()}`);
    return r.stdout;
  };
  let out = run('--virtual-time-budget=3000');
  if (out === null) {
    console.error(`stills: Chrome did not finish in ${LIMIT} s; trying once more on the real clock`);
    out = run('--timeout=3000');
  }
  if (out === null) { stuck = true; throw new Error(`Chrome did not finish in ${LIMIT} s, twice, so no more stills are drawn (TEXCAST_CHROME_TIMEOUT sets the seconds)`); }
  return out;
}
// the points a component mounted in Chrome reports, once it has settled (for \tcLabel)
function chromePoints(chrome, rec, params, srcdir) {
  const W = Math.round(rec.w * PX_PER_MM), H = Math.round(rec.h * PX_PER_MM);
  const tail = `const out=document.createElement('pre');out.id='tc-points';document.body.appendChild(out);
const put=()=>{try{out.textContent=JSON.stringify(inst&&inst.anchors?inst.anchors()||{}:{});}catch(e){out.textContent='{}';}};
put();setInterval(put,50);`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-points-'));
  const html = path.join(tmp, 'points.html');
  fs.writeFileSync(html, chromePage(rec, params, srcdir, W, H, tail));
  let dom;
  try { dom = runChrome(chrome, html, W, H, ['--dump-dom']).toString(); } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  const m = dom.match(/<pre id="tc-points">([^<]*)<\/pre>/);
  const txt = m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '{}';
  return JSON.parse(txt || '{}');
}
// the .points.tex file: one \texcast@point line for each finite point
function pointsTeX(points) {
  const n = x => (Math.round(x * 1000) / 1000).toString();
  return Object.entries(points || {}).filter(([k, p]) => /^[A-Za-z0-9_.:+-]+$/.test(k) && Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]))
    .map(([k, p]) => `\\texcast@point{${k}}{${n(+p[0])}}{${n(+p[1])}}{${n(p[2] == null ? 1 : Math.max(0, Math.min(1, +p[2])))}}%`).join('\n') + '\n';
}
function chromeStill(chrome, rec, params, srcdir, outPng) {
  const W = Math.round(rec.w * PX_PER_MM), H = Math.round(rec.h * PX_PER_MM);
  const page = chromePage(rec, params, srcdir, W, H);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-still-'));
  const html = path.join(tmp, 'still.html');
  fs.writeFileSync(html, page);
  try { runChrome(chrome, html, W, H, [`--screenshot=${outPng}`]); } catch (e) { fs.rmSync(outPng, {force: true}); throw e; } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
  const b64 = fs.readFileSync(outPng).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${rec.w}mm" height="${rec.h}mm" viewBox="0 0 ${W} ${H}"><image width="${W}" height="${H}" xlink:href="data:image/png;base64,${b64}"/></svg>`;
}

function main() {
  const [manifest, srcdir, outdir] = process.argv.slice(2);
  if (!(LIMIT > 0 && LIMIT <= 86400)) { console.error(`stills: TEXCAST_CHROME_TIMEOUT is a number of seconds, not ${process.env.TEXCAST_CHROME_TIMEOUT}`); process.exit(2); }
  if (!outdir) { console.error('usage: node stills.js DECK.texcast.jsonl SOURCE-DIR OUT-DIR'); process.exit(2); }
  fs.mkdirSync(outdir, {recursive: true});
  const recs = readManifest(manifest);
  const tweens = recs.filter(r => 'tween' in r);
  let made = 0, kept = 0, failed = 0, nochrome = 0, chrome;
  const pinned = new Set(tweens.filter(r => r.kind === 'label').map(r => r.component));   // components that labels name
  each: for (const rec of tweens.filter(r => r.kind === 'component')) {
    const wantPoints = pinned.has(rec.tween);
    const {comps, browserOnly} = loadComponents(scriptsOf(rec), srcdir);
    const comp = comps[rec.component] || (browserOnly ? {mount() {}} : null);
    if (!comp) { console.error(`stills: ${rec.tween}: no component called "${rec.component}" in ${rec.script}`); failed++; continue; }
    // the change into each step lasts as long as its longest key on the whole slide
    const D = Tween.durations(tweens.filter(t => t.slide === rec.slide).flatMap(t => Object.values(t.tracks || {})));
    const n = +rec.samples || 0, box = {width: rec.w, height: rec.h};
    for (let s = 1; s <= rec.steps; s++) {
      for (let j = 0; j <= (s < rec.steps ? n : 0); j++) {
        const name = `${rec.still || rec.tween}-${s}${j ? '-' + j : ''}`;
        const params = Tween.values(rec.tracks, s + j / (n + 1), D);
        const svgFile = path.join(outdir, name + '.svg'), pdfFile = path.join(outdir, name + '.pdf');
        const ptsFile = path.join(outdir, name + '.points.tex');
        let svg;
        try {
          if (typeof comp.svg === 'function') {
            svg = String(comp.svg(params, box));
            if (wantPoints) {
              const tex = pointsTeX(typeof comp.anchors === 'function' ? comp.anchors(params, box) : {});
              if (!fs.existsSync(ptsFile) || fs.readFileSync(ptsFile, 'utf8') !== tex) { fs.writeFileSync(ptsFile, tex); made++; }
            }
          } else if (typeof comp.mount === 'function') {
            const key = stillKey(rec, params, srcdir), keyFile = path.join(outdir, name + '.key');
            const fresh = fs.existsSync(pdfFile) && fs.existsSync(keyFile) && fs.readFileSync(keyFile, 'utf8') === key;
            if (fresh && (!wantPoints || fs.existsSync(ptsFile))) { kept++; continue; }
            if (chrome === undefined) chrome = findChrome();
            if (!chrome) { nochrome++; continue; }   // the PDF keeps a placeholder; the HTML still draws it live
            if (wantPoints) fs.writeFileSync(ptsFile, pointsTeX(chromePoints(chrome, rec, params, srcdir)));
            if (fresh) { made++; continue; }
            svg = chromeStill(chrome, rec, params, srcdir, path.join(outdir, name + '.png'));
            fs.writeFileSync(svgFile, svg);
            cp.execFileSync('rsvg-convert', ['-f', 'pdf', '-o', pdfFile, svgFile]);
            fs.writeFileSync(keyFile, key);
            made++; continue;
          } else { console.error(`stills: "${rec.component}" has neither svg() nor mount()`); failed++; continue; }
        } catch (e) { console.error(`stills: ${name}: ${e.message}`); failed++; if (stuck) break each; continue; }
        if (fs.existsSync(pdfFile) && fs.existsSync(svgFile) && fs.readFileSync(svgFile, 'utf8') === svg) { kept++; continue; }
        fs.writeFileSync(svgFile, svg);
        cp.execFileSync('rsvg-convert', ['-f', 'pdf', '-o', pdfFile, svgFile]);
        made++;
      }
    }
  }
  if (nochrome) console.error(`stills: ${nochrome} stills draw only in a browser and no Chrome was found (set CHROME); the PDF shows placeholders`);
  console.log(`stills: ${made} made, ${kept} kept`);
  process.exit(failed ? 1 : 0);
}
main();
