#!/usr/bin/env node
/* plays.js: what the PDF shows of a deck's played animations (\tcPlay).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).

     node plays.js LAYERS.texcast.jsonl LAYERS.parts.json OUT-DIR [SAMPLES]

   With play.js, the code the HTML player uses, it works out each object after each step's plays
   (and, with SAMPLES, on the pages in between) and writes OUT-DIR/plays.tex for LaTeX to read:
     \texcast@playstate{<slide>}{<step>}{<in-between page>}{<object>}{1}   show it, as LaTeX set it
     \texcast@playstill{<slide>}{<step>}{<in-between page>}{<file>}        and draw this picture too
   An object not named for a page is hidden there. Only what LaTeX cannot show itself (an object
   turned, scaled, recoloured, bent, or half way) goes into a picture, play-<slide>-<step>.pdf, made
   with rsvg-convert; everything else stays LaTeX's own text. Mistakes in a \tcPlay (an unknown
   option, an object that isn't there) stop the build with a message.
   Prints "plays: <n> plays, <made> made, <kept> kept", then "changed" when LaTeX has to run again. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), Play = require('./play.js');

// the scenes of a deck, by slide, from its layers build
function scenes(manifest, parts) {
  const recs = fs.readFileSync(manifest, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)), out = {};
  const slides = Object.fromEntries(recs.filter(r => 'slide' in r && 'number' in r && 'layout' in r).map(r => [r.slide, r]));
  for (const r of recs) {
    if (!('obj' in r) && !('play' in r)) continue;
    const s = out[r.slide] = out[r.slide] || {canvas: null, w: 0, h: 0, steps: slides[r.slide] ? +slides[r.slide].steps : 1, objects: [], plays: []};
    if ('obj' in r) {
      const layer = parts.layers[r.slide + '/' + r.obj];
      if (!layer) throw new Error(`slide ${r.slide}: no page for the object ${r.obj}`);
      s.canvas = r.canvas; s.w = layer.w; s.h = layer.h; if (r.accent) s.accent = r.accent;
      s.objects.push({id: r.obj, hidden: !!r.hidden, box: [r.x, r.y, r.w, r.h], layer});
    } else s.plays.push({step: r.step, when: r.when, effect: r.effect, targets: r.targets, opts: r.opts});
  }
  return out;
}

function main() {
  const [manifest, partsFile, outdir, samples] = process.argv.slice(2);
  if (!outdir) { console.error('usage: node plays.js LAYERS.texcast.jsonl LAYERS.parts.json OUT-DIR [SAMPLES]'); process.exit(2); }
  fs.mkdirSync(outdir, {recursive: true});
  const all = scenes(manifest, JSON.parse(fs.readFileSync(partsFile, 'utf8'))), lines = [], n = +samples || 0;
  let made = 0, kept = 0, plays = 0, failed = 0;
  for (const name in all) {
    const data = all[name];
    if (!data.plays.length) continue;
    try {
      const sc = Play.scene(data); plays += data.plays.length;
      for (let s = 1; s <= sc.steps; s++) for (let j = 0; j <= (s < sc.steps ? n : 0); j++) {
        // page j of n between step s and the next is part way through the plays of step s + 1
        const m = j ? sc.moment(s + 1, sc.duration(s + 1) * j / (n + 1)) : sc.moment(s, Infinity), own = new Set(), rest = [...m.under];
        for (const id of sc.order) { const q = m.st.get(id); if (!q.vis) continue;
          const whose = sc.order.find(o => sc.base(o) === q.items); if (whose && !own.has(whose)) own.add(whose); else if (!whose) rest.push(...q.items); }
        if (j) rest.push(...m.over);
        for (const id of own) lines.push(`\\texcast@playstate{${name}}{${s}}{${j}}{${id}}{1}%`);
        lines.push(`\\texcast@playknown{${name}}{${s}}{${j}}%`);
        const shown = rest.filter(it => it.o > 0 && it.g.subs.length);
        if (!shown.length) continue;
        const file = `play-${name}-${s}${j ? '-' + j : ''}`, svg = Play.svg(shown, data.w, data.h), f = path.join(outdir, file);
        lines.push(`\\texcast@playstill{${name}}{${s}}{${j}}{${file}}%`);
        // (a raw piece's ids are numbered as the pictures are made, so compare without the numbers)
        const same = t => t.replace(/\br\d+-/g, 'r-');
        if (fs.existsSync(f + '.pdf') && fs.existsSync(f + '.svg') && same(fs.readFileSync(f + '.svg', 'utf8')) === same(svg)) { kept++; continue; }
        fs.writeFileSync(f + '.svg', svg);
        // rsvg-convert draws at 96 dpi: -d and -p 72 keep the page's size in points
        cp.execFileSync('rsvg-convert', ['-f', 'pdf', '-d', '72', '-p', '72', '-o', f + '.pdf', f + '.svg']);
        made++;
      }
    } catch (e) { console.error(`plays: slide ${name}: ${e.message}`); failed++; }
  }
  const tex = lines.join('\n') + '\n', file = path.join(outdir, 'plays.tex'), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (!failed && old !== tex) fs.writeFileSync(file, tex);
  console.log(`plays: ${plays} plays, ${made} made, ${kept} kept${made || old !== tex ? ', changed' : ''}`);
  process.exit(failed ? 1 : 0);
}
module.exports = {scenes};
if (require.main === module) main();
