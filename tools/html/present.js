/* TeXCast "present" add-on for the HTML player. LPPL 1.3c or later (see LICENSE).
   Built in with `steps2html.py --present` (`tools/texcast -P`); without it the player is unchanged.
   Runs after player.js and pair.js, and drives the player through window.TeXCast.deck.

   Moving   → ↓ Space PgDn Enter: next step · ← ↑ PgUp Backspace: previous step
            the same with Shift, Ctrl, Alt or Cmd: no fade · Home / End · [ ]: previous / next slide
            a number then Enter (3, 3.2, B1, B1.2): go there · G or O: overview grid
            click or tap: right two thirds next, left third back · swipe sideways · long-press or right-click: menu
   Showing  B or . black screen · W or , white screen · F (F5, Shift+F5) full screen · S or D filmstrip
            P presenter window · N speaker notes here · A fades on/off · T progress bar · H position · R reset · ? help
   Remotes  keys are read from ev.key, older key names, ev.code and keyCode, so most presentation remotes work;
            a held move key moves at most every 0.4 s; F5 never reloads.
   URL      #<slide>.<step> or #<number>.<step> (#3.2, #B1): go there, also when the hash changes (internal links)
            ?static: start with fades off · ?dark=on|off|auto: dark mode (theme.js; default: follow the device)
            ?motion=on|off|auto: animate or not whatever the system's reduced-motion setting says (motion.js);
            under reduced motion, A turns animations on (saved) and reloads at the same step
            ?presenter=<id>: this page is the presenter window of the slides with that id (pair.js); ?mirror=<id>: a frame
            of it, showing what the slides window shows, live (it makes two: now, and the next step standing still)
   Events   'texcast:present' on window, detail {blank, static}, after each change of those. */
(function(){
  'use strict';
  const TC = window.TeXCast, D = TC && TC.deck;
  if (!D) return;
  const Q = new URLSearchParams(location.search);
  const S = D.slides, N = S.length;
  const LBL = S.map((el, i) => el.dataset.number || String(i + 1));
  const backup = i => /^B/i.test(LBL[i]);
  const notesEl = document.getElementById('tc-notes');
  const NOTES = notesEl ? JSON.parse(notesEl.textContent) : null;   // {slide id: [{from, text}]}
  const PAIR = TC.pair, FRAMES = 'texcast-mirror ' + PAIR.id;   // the other window (pair.js), and the presenter window's own frames
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const el = (tag, attrs, parent, html) => { const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const near = (ev, sel) => ev.target && ev.target.closest ? ev.target.closest(sel) : null;
  const isMod = ev => ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey;
  const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const name = i => (backup(i) ? 'backup ' : 'slide ') + LBL[i];
  const stepImg = (i, k) => { const st = S[i].querySelectorAll('.step'); return st[clamp(k, 1, st.length) - 1]; };
  // a still picture of slide i at step k: the step's page with the layers (moving objects,
  // morph versions) shown there drawn over it
  const pic = (i, k) => { const st = stepImg(i, k); if (!st) return '';
    const ly = D.layersAt ? D.layersAt(i, clamp(k, 1, D.steps(i))) : [];
    return `<span class="tc-pic"><img alt="" decoding="async" src="${esc(st.getAttribute('src'))}">` + ly.map(l =>
      `<img class="tc-pl" alt="" src="${esc(l.src)}" style="transform:${esc(l.transform)};transform-origin:${esc(l.origin)};opacity:${+l.opacity}">`).join('') + '</span>'; };
  // a slide with components (drawn live by their scripts) carries a picture of its last step
  // from the slides PDF, stills and all (data-thumb)
  const thumb = i => S[i].dataset.thumb ? `<span class="tc-pic"><img alt="" decoding="async" src="${esc(S[i].dataset.thumb)}"></span>` : pic(i, D.steps(i));

  // ---- keys. Remotes are keyboards: most send PageDown / PageUp, some arrows, F5 / Shift+F5 / Esc for
  // start and stop, B or . to blank; older browsers use other names. Missing names fall back to code and keyCode.
  const OLDKEY = {Right: 'ArrowRight', Left: 'ArrowLeft', Up: 'ArrowUp', Down: 'ArrowDown', Esc: 'Escape', Spacebar: ' ',
    Apps: 'ContextMenu', VolumeUp: 'AudioVolumeUp', VolumeDown: 'AudioVolumeDown', MediaNextTrack: 'MediaTrackNext',
    MediaPreviousTrack: 'MediaTrackPrevious'};
  const CODEKEY = {Space: ' ', Period: '.', Comma: ',', KeyB: 'b', KeyW: 'w', NumpadEnter: 'Enter'};
  const KC = {8: 'Backspace', 9: 'Tab', 13: 'Enter', 27: 'Escape', 32: ' ', 33: 'PageUp', 34: 'PageDown', 35: 'End',
    36: 'Home', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 66: 'b', 87: 'w', 93: 'ContextMenu',
    116: 'F5', 166: 'BrowserBack', 167: 'BrowserForward', 174: 'AudioVolumeDown', 175: 'AudioVolumeUp',
    176: 'MediaTrackNext', 177: 'MediaTrackPrevious', 188: ',', 190: '.'};
  function keyOf(ev) {
    let k = ev.key;
    if (k && OLDKEY[k]) k = OLDKEY[k];
    if (!k || k === 'Unidentified')
      k = (ev.code && (CODEKEY[ev.code] || (/^(Arrow\w+|Page\w+|Home|End|Enter|Escape|Tab|Backspace|F5|Audio\w+|Media\w+|Browser\w+)$/.test(ev.code) && ev.code)))
        || KC[ev.keyCode || ev.which] || '';
    return k;
  }
  const NEXT = ['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter', 'AudioVolumeUp', 'MediaTrackNext', 'BrowserForward'];
  const BACK = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'AudioVolumeDown', 'MediaTrackPrevious', 'BrowserBack'];
  const REPEAT_MS = 400;
  // '3', '3.2', 'B1', 'b1.2'; a plain number with no such label is a slide index from 1
  function find(txt) {
    const m = /^(b?)(\d+)(?:\.(\d*))?$/i.exec(String(txt).trim()); if (!m) return null;
    let i = LBL.findIndex(l => l.toUpperCase() === (m[1] ? 'B' : '') + String(+m[2]));
    if (i < 0 && !m[1] && +m[2] >= 1 && +m[2] <= N) i = +m[2] - 1;
    return i < 0 ? null : [i, clamp(+m[3] || 1, 1, D.steps(i))];
  }
  function fromHash() {
    const h = decodeURIComponent(location.hash.slice(1)); if (!h) return null;
    const m = /^(.*?)(?:\.(\d+))?$/.exec(h), i = D.find(m[1]);
    if (i >= 0) return [i, clamp(+m[2] || 1, 1, D.steps(i))];
    return find(h);
  }
  // for other add-ons (plugins.js): a message between the slides window and the presenter window, sent with
  // TeXCast.present.tell(m) and heard as 'texcast:addon' on window; what the slides window says also
  // reaches the presenter window's live view of the slide
  const addon = m => dispatchEvent(new CustomEvent('texcast:addon', {detail: m}));

  function notesHTML(i, k) {
    if (!NOTES) return '<p class="tc-dim">This page was built without speaker notes (build with -N).</p>';
    const list = NOTES[S[i].id] || [];
    if (!list.length) return `<p class="tc-dim">No notes for ${esc(name(i))}.</p>`;
    const now = Math.max(0, ...list.map(n => n.from || 1).filter(f => f <= k));
    return `<div class="tc-nh">${esc(name(i))}</div>` + list.map(n => { const f = n.from || 1;
      return `<div class="tc-ns${f === now ? ' now' : f > k ? ' later' : ''}"><div class="tc-sn">step ${f}</div><p>${esc(n.text)}</p></div>`; }).join('');
  }

  // dark mode is theme.js's (decision 48); the old ?invert=on|dark is read there
  const DK = TC.dark || {on: false, fixed: true, toggle() {}};
  const keep = i => S[i].dataset.dark === 'keep' ? ' keep' : '';
  const darkText = () => `Dark mode ${DK.on ? 'on' : 'off'}` + (DK.choice === 'auto' ? ' (following the device)' : '');
  function darkToggle() { if (DK.fixed) return; DK.toggle(); toast(darkText()); }
  // the on-screen buttons (player.js, decision 53): turned on or off in pairs from the menu
  const BAR = TC.bar || {has: () => false, set() {}, own: false, list: []};
  const barOn = names => names.every(n => BAR.has(n));
  function barToggle(names, what) { const on = barOn(names), l = BAR.list.filter(n => !names.includes(n));
    BAR.set(on ? l : l.concat(names)); toast(`${what} ${on ? 'hidden' : 'shown'}`); }

  if (PAIR.role === 'presenter') return presenter();
  if (PAIR.role === 'mirror') return mirror();

  // ================================================================== the deck window
  const root = document.documentElement, body = document.body;
  let staticMode = Q.has('static'), blankC = null, hudOn = false, progOn = false, presenting = false;
  const setStatic = on => { staticMode = on; root.classList.toggle('tc-static', on); announce(); };
  // the motion setting (motion.js): which one is in force, in words
  const M = TC.motion || {choice: 'auto', system: false, reduced: false, set() {}};
  const motionWhy = () => M.choice === 'off' ? 'motion=off' : M.choice === 'on' ? (M.system ? 'motion=on, system: reduce motion' : 'motion=on')
    : M.system ? 'system: reduce motion' : '';
  const animsOn = () => !staticMode && !M.reduced;
  const motionText = () => (M.reduced ? 'Animations off' : `Fades ${staticMode ? 'off' : 'on'}`) + (motionWhy() ? ` (${motionWhy()})` : '');
  function toggleAnims() {
    if (M.reduced) { toast('Animations on: reloading'); setTimeout(() => M.set('on'), 300); return; }
    setStatic(!staticMode); toast(staticMode ? 'Fades off' : 'Fades on');
  }
  setStatic(staticMode);
  const ui = el('div', {id: 'tc-ui'}, body);
  const blank = el('div', {id: 'tc-blank'}, ui), toastE = el('div', {id: 'tc-toast', role: 'status'}, ui);
  const gotoE = el('div', {id: 'tc-goto'}, ui), prog = el('div', {id: 'tc-progress'}, ui, '<i></i>'), hud = el('div', {id: 'tc-hud'}, ui);
  const notesBox = el('div', {id: 'tc-notesbox', class: 'tc-panel'}, ui);
  let toastT = 0;
  function toast(t, ms) { toastE.textContent = t; toastE.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastE.classList.remove('show'), ms || 1600); }
  function announce() { dispatchEvent(new CustomEvent('texcast:present', {detail: {blank: blankC, static: staticMode}})); }

  // ---- moving
  const total = (() => { let t = 0; for (let i = 0; i < N; i++) if (!backup(i)) t += D.steps(i); return t; })();
  const lastMain = (() => { for (let i = N - 1; i >= 0; i--) if (!backup(i)) return i; return N - 1; })();
  const instantFor = mod => mod || staticMode;
  function next(mod) { const p = D.pos;
    if (p.slide === N - 1 && p.step === D.steps(N - 1)) { toast('Last step of the deck'); return; }
    if (p.slide === lastMain && p.step === D.steps(lastMain) && p.slide + 1 < N && backup(p.slide + 1)) toast('Backup slides');
    D.next(instantFor(mod)); }
  function back(mod) { const p = D.pos; if (p.slide === 0 && p.step === 1) { toast('First step of the deck'); return; } D.prev(instantFor(mod)); }
  function go(i, k) { D.show(clamp(i, 0, N - 1), k, true); }
  function end() { const p = D.pos, atMainEnd = p.slide === lastMain && p.step === D.steps(lastMain);
    if (atMainEnd || p.slide > lastMain) go(N - 1, D.steps(N - 1)); else go(lastMain, D.steps(lastMain)); }
  function slideJump(d) { const p = D.pos;
    if (d < 0) go(p.step > 1 ? p.slide : p.slide - 1, 1); else if (p.slide + 1 < N) go(p.slide + 1, 1); else toast('Last slide of the deck'); }
  function setBlank(c) { blankC = c && blankC !== c ? c : null; blank.className = blankC || '';
    const a = document.activeElement; if (blankC && a && a.tagName === 'IFRAME') a.blur();   // the keys come back to the deck, not to a page under the blank
    announce(); sendState(); }

  // ---- links from the PDF: shown on the steps whose pages carry them
  function showLinks(i, k) { S[i].querySelectorAll('.tc-link').forEach(a => { a.hidden = !(' ' + a.dataset.steps + ' ').includes(' ' + k + ' '); }); }
  addEventListener('hashchange', () => { const f = fromHash(); if (f) go(f[0], f[1]); });

  addEventListener('texcast:show', e => {
    const {slide, step} = e.detail;
    if (blankC) setBlank(null);
    showLinks(slide, step); status(); markStrip(); if (notesBox.classList.contains('show')) drawNotes(); sendState();
  });
  function status() {
    const p = D.pos;
    let done = 0; for (let i = 0; i < p.slide; i++) if (!backup(i)) done += D.steps(i);
    prog.firstChild.style.width = (backup(p.slide) ? 100 : 100 * (done + p.step) / Math.max(1, total)) + '%';
    prog.classList.toggle('backup', backup(p.slide));
    prog.classList.toggle('show', progOn);
    hud.textContent = `${LBL[p.slide]} · ${p.step}/${D.steps(p.slide)}` + (M.reduced || M.choice !== 'auto' ? ` · ${motionText()}` : ''); hud.classList.toggle('show', hudOn);
  }

  // ---- full screen (in a frame without allow="fullscreen" the browser refuses: say so)
  function fullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen().catch(() => {}); return; }
    if (!document.fullscreenEnabled || !root.requestFullscreen) { toast('Full screen is not allowed here'); return; }
    root.requestFullscreen().catch(() => toast('Full screen is not allowed here'));
  }

  // ---- overview grid (G / O): tiles sized so that all fit the window; below MIN px the grid scrolls
  const grid = el('div', {id: 'tc-grid', class: 'tc-overlay', role: 'dialog', 'aria-label': 'All slides'}, body);
  const GMIN = 110;
  let gridSel = 0;
  function buildGrid() {
    const tiles = S.map((s, i) => `${i && backup(i) && !backup(i - 1) ? '<div class="gsep">Backup</div>' : ''}<button class="tile${keep(i)}" data-i="${i}">` +
      `${thumb(i)}<span class="lb">${esc(LBL[i])} <i>· ${D.steps(i)} step${D.steps(i) > 1 ? 's' : ''}</i></span></button>`).join('');
    grid.innerHTML = `<button class="x" aria-label="Close">×</button><div class="tiles">${tiles}</div>`;
  }
  function fitGrid() {
    const t = grid.querySelector('.tiles'); if (!t) return;
    const W = innerWidth - 40, H = innerHeight - 40, gap = 12, lab = 22, n = N + (grid.querySelector('.gsep') ? 1 : 0);
    let best = 0, bc = 1;
    for (let c = 1; c <= n; c++) { const w = Math.min((W - gap * (c - 1)) / c, ((H - gap * (Math.ceil(n / c) - 1)) / Math.ceil(n / c) - lab) * 16 / 9); if (w > best) { best = w; bc = c; } }
    if (best < GMIN) { bc = Math.max(1, Math.floor((W + gap) / (GMIN + gap))); best = (W - gap * (bc - 1)) / bc; grid.classList.add('scroll'); } else grid.classList.remove('scroll');
    t.style.setProperty('--gc', bc); t.style.setProperty('--gw', Math.floor(best) + 'px');
  }
  function markGrid() { grid.querySelectorAll('.tile').forEach(t => t.classList.toggle('sel', +t.dataset.i === gridSel));
    const s = grid.querySelector('.tile.sel'); if (s) s.scrollIntoView({block: 'nearest'}); }
  // the grid zooms out of the slide on screen and back into the slide chosen: the live slide itself
  // shrinks into its tile (and grows back out of the chosen one), lifted above the grid, while the
  // grid fades in and its tiles settle around it; the slide and the tile's picture cross over in the
  // last (opening) or first (closing) 30 %. Transforms and opacity only; nothing is left behind.
  const moves = () => !staticMode && !matchMedia('(prefers-reduced-motion: reduce)').matches && !!Element.prototype.animate;
  const EASE = 'cubic-bezier(.2,.7,.2,1)', GRID_MS = 360;
  let gridAnims = [], closing = false;
  function gridStop() { gridAnims.forEach(a => { try { a.cancel(); } catch (e) {} }); gridAnims = []; body.classList.remove('tc-gzoom'); }
  function gridZoom(i, out, done) {
    gridStop();
    if (!moves()) { if (done) done(); return; }
    const opening = !out, sl = S[D.pos.slide], t = grid.querySelector(`.tile[data-i="${i}"]`), pic = t && t.querySelector('.tc-pic'), tl = grid.querySelector('.tiles');
    const o = {duration: GRID_MS, easing: EASE}, full = sl && sl.getBoundingClientRect(), pr = pic && pic.getBoundingClientRect();
    const inView = pr && pr.width && pr.bottom > 0 && pr.top < innerHeight && pr.right > 0 && pr.left < innerWidth && full && full.width;
    gridAnims.push(grid.animate([{opacity: opening ? 0 : 1}, {opacity: opening ? 1 : 0}], o));
    if (tl && pr) { const tr = tl.getBoundingClientRect(), org = `${pr.left + pr.width / 2 - tr.left}px ${pr.top + pr.height / 2 - tr.top}px`;
      const kf = [{transformOrigin: org, transform: 'scale(.94)'}, {transformOrigin: org, transform: 'none'}];
      gridAnims.push(tl.animate(opening ? kf : kf.slice().reverse(), o)); }
    if (inView) {
      body.classList.add('tc-gzoom');
      const T = r => `translate(${r.left - full.left}px,${r.top - full.top}px) scale(${r.width / full.width})`;
      const kf = [{transformOrigin: '0 0', transform: T(full)}, {transformOrigin: '0 0', transform: T(pr)}];
      gridAnims.push(sl.animate(opening ? kf : kf.slice().reverse(), o));
      gridAnims.push(sl.animate(opening ? [{opacity: 1}, {opacity: 1, offset: .7}, {opacity: 0}] : [{opacity: 0}, {opacity: 1, offset: .3}, {opacity: 1}], GRID_MS));
      gridAnims.push(pic.animate(opening ? [{opacity: 0}, {opacity: 0, offset: .7}, {opacity: 1}] : [{opacity: 1}, {opacity: 0, offset: .3}, {opacity: 0}], GRID_MS));
    }
    gridAnims[0].onfinish = () => { gridStop(); if (done) done(); };
  }
  function openGrid(on, to) {
    if (closing) return;
    if (on) { if (!grid.firstChild) buildGrid(); gridSel = D.pos.slide; grid.classList.add('show'); fitGrid(); markGrid();
      gridZoom(gridSel, false); return; }
    if (!grid.classList.contains('show')) return;
    if (to != null) go(to, 1);
    const i = to != null ? to : D.pos.slide;
    closing = true;
    gridZoom(i, true, () => { closing = false; grid.classList.remove('show'); gridStop(); });
  }
  grid.addEventListener('click', ev => { const t = ev.target.closest('.tile'); openGrid(false, t ? +t.dataset.i : null); });
  addEventListener('resize', () => { if (grid.classList.contains('show')) fitGrid(); });
  function gridKey(k) {
    const cols = +getComputedStyle(grid.querySelector('.tiles')).getPropertyValue('--gc') || 1;
    if (k === 'ArrowRight') gridSel++; else if (k === 'ArrowLeft') gridSel--;
    else if (k === 'ArrowDown') gridSel += cols; else if (k === 'ArrowUp') gridSel -= cols;
    else if (k === 'Home') gridSel = 0; else if (k === 'End') gridSel = N - 1;
    else if (k === 'Enter' || k === ' ') { openGrid(false, gridSel); return true; }
    else if (k === 'Escape' || k === 'g' || k === 'o') { openGrid(false); return true; }
    else return false;
    gridSel = clamp(gridSel, 0, N - 1); markGrid(); return true;
  }

  // ---- filmstrip (S / D): thumbnails along the bottom, the slide fitted above
  const strip = el('div', {id: 'tc-strip', role: 'navigation', 'aria-label': 'Slides'}, body);
  function buildStrip() {
    strip.innerHTML = S.map((s, i) => `${i && backup(i) && !backup(i - 1) ? '<div class="fsep"><span>Backup</span></div>' : ''}` +
      `<button class="ft${keep(i)}" data-i="${i}" tabindex="-1">${thumb(i)}<span class="lb">${esc(LBL[i])}</span></button>`).join('');
  }
  // S glides: the strip slides up from the bottom (down on close) while the slide moves and shrinks
  // into its new place above it (a transform only, so nothing is laid out again each frame)
  const STRIP_MS = 280;
  let stripAnim = null;
  function openStrip(on) {
    const was = body.classList.contains('tc-strip');
    if (on && !strip.firstChild) buildStrip();
    const sl = was !== !!on && moves() ? S[D.pos.slide] : null, r0 = sl && sl.getBoundingClientRect();
    if (stripAnim) { stripAnim.cancel(); stripAnim = null; }
    body.classList.toggle('tc-strip', !!on);
    body.classList.toggle('tc-stripout', !!sl && !on);   // keeps the strip on screen while it slides away
    if (sl) {
      const r1 = sl.getBoundingClientRect(), k = r1.width ? r0.width / r1.width : 1;
      if (Math.abs(k - 1) > 0.002 || Math.abs(r0.top - r1.top) > 0.5)
        sl.animate([{transformOrigin: '0 0', transform: `translate(${r0.left - r1.left}px,${r0.top - r1.top}px) scale(${k})`},
          {transformOrigin: '0 0', transform: 'none'}], {duration: STRIP_MS, easing: EASE});
      const a = stripAnim = strip.animate(on ? [{transform: 'translateY(100%)'}, {transform: 'none'}] : [{transform: 'none'}, {transform: 'translateY(100%)'}],
        {duration: STRIP_MS, easing: EASE, fill: on ? 'none' : 'forwards'});
      a.finished.then(() => { if (stripAnim === a) stripAnim = null; if (!on) { body.classList.remove('tc-stripout'); a.cancel(); } }, () => {});
    }
    if (on) markStrip(true);
  }
  function markStrip(jump) {
    if (!body.classList.contains('tc-strip')) return;
    const p = D.pos;
    strip.querySelectorAll('.ft').forEach(f => { const c = +f.dataset.i === p.slide; f.classList.toggle('cur', c);
      f.querySelector('.lb').textContent = LBL[+f.dataset.i] + (c ? ` · ${p.step}/${D.steps(p.slide)}` : ''); });
    const c = strip.querySelector('.ft.cur'); if (!c) return;
    const left = c.offsetLeft - (strip.clientWidth - c.offsetWidth) / 2;   // the current slide to the middle, the page itself never scrolls
    if (Math.abs(strip.scrollLeft - left) > 2) strip.scrollTo({left, behavior: jump || !moves() ? 'auto' : 'smooth'});
  }
  // a mouse wheel scrolls the strip sideways
  strip.addEventListener('wheel', ev => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { strip.scrollLeft += ev.deltaY; ev.preventDefault(); } }, {passive: false});
  strip.addEventListener('click', ev => { const f = ev.target.closest('.ft'); if (!f) return; const i = +f.dataset.i; go(i, ev.shiftKey ? D.steps(i) : 1); });

  // ---- speaker notes here (N) and the presenter window (P)
  function drawNotes() { const p = D.pos; notesBox.innerHTML = notesHTML(p.slide, p.step); const n = notesBox.querySelector('.now'); if (n) notesBox.scrollTop = n.offsetTop - 30; }
  function openNotes(on) { notesBox.classList.toggle('show', on); if (on) drawNotes(); }
  let pw = null, heardAt = 0;   // the presenter window, and when it last said something
  const there = () => pw && !pw.closed ? pw : null;
  const sendP = PAIR.link(N, there, (d, w) => {
    heardAt = Date.now(); if (w) pw = w;   // (after a reload of the slides, their presenter window makes itself known)
    if (d.type === 'hello') { lastInstant = true; return sendState(); }
    if (d.type === 'addon') { addon(d.m); return; }
    if (d.type !== 'cmd') return;
    if (d.cmd === 'next') next(d.instant); else if (d.cmd === 'back') back(d.instant);
    else if (d.cmd === 'go') go(d.i, d.k); else if (d.cmd === 'black') setBlank('black'); else if (d.cmd === 'white') setBlank('white');
  });
  let lastInstant = true;   // the first state a presenter window hears jumps there
  function sendState() { const p = D.pos; sendP({type: 'state', i: p.slide, k: p.step, blank: blankC || '',
    instant: lastInstant || staticMode, user: D.user ? D.user(p.slide) : {}}); lastInstant = false; }
  addEventListener('texcast:show', e => { lastInstant = !!e.detail.instant; }, true);
  addEventListener('texcast:param', () => { if (there() || heardAt) sendState(); });
  addEventListener('texcast:drag', e => { if (there() || heardAt) sendP({type: 'drag', d: e.detail}); });
  function presenterWindow() {
    if (there()) { pw.focus(); return; }
    const u = new URL(location.href); u.searchParams.set('presenter', PAIR.id); u.hash = '';
    try { pw = open(u.href, 'texcast-presenter-' + PAIR.id, 'width=1200,height=760'); } catch (e) { pw = null; }
    if (!pw) { openNotes(true); toast('No presenter window here (pop-ups blocked?): notes shown on this screen', 3000); return; }
    const t0 = Date.now();
    const chk = setInterval(() => { const heard = heardAt >= t0; if (heard || Date.now() - t0 > 5000) { clearInterval(chk); if (!heard) { openNotes(true); toast('The presenter window did not connect: notes shown here', 3000); } } }, 250);
  }

  // ---- number entry: digits (B for backups, '.' for a step) then Enter; lapses after 5 s
  let buf = '', bufT = 0, asking = false;
  function setBuf(b, prompt) { buf = b; asking = !!prompt || (asking && !!b); clearTimeout(bufT);
    gotoE.textContent = buf || asking ? 'Go to ' + (buf || '…') : ''; gotoE.classList.toggle('show', !!(buf || asking));
    if (buf || asking) bufT = setTimeout(() => setBuf('', false), 5000); }

  // ---- the menu (right-click, long-press, the menu key)
  const menu = el('div', {id: 'tc-menu', role: 'menu'}, body);
  let menuOn = false, menuAct = [], menuIx = -1, eatClick = false;
  function menuItems() {
    const it = (label, key, act, on) => ({label, key, act, on});
    return [it('Next', '→', () => next()), it('Previous', '←', () => back()), it('First slide', 'Home', () => go(0, 1)), it('Last slide', 'End', end), null,
      it('Go to slide…', '3 ⏎', () => setBuf('', true)), it('Overview', 'G', () => openGrid(true)), it('Filmstrip', 'S', () => openStrip(!body.classList.contains('tc-strip')), body.classList.contains('tc-strip')), null,
      it('Full screen', 'F', fullscreen, !!document.fullscreenElement), it('Black screen', 'B', () => setBlank('black')), ...(DK.fixed ? [] : [it(DK.choice === 'auto' ? 'Dark mode (device)' : 'Dark mode', 'I', darkToggle, DK.on)]), it(M.reduced ? `Animations (${motionWhy()})` : motionWhy() ? `Fades (${motionWhy()})` : 'Fades', 'A', toggleAnims, animsOn()), null,
      it('Back and next buttons', '', () => barToggle(['prev', 'next'], 'Back and next buttons'), barOn(['prev', 'next'])),
      ...(TC.guide ? [it('Play and voice buttons', '', () => barToggle(['play', 'voice'], 'Play and voice buttons'), barOn(['play', 'voice']))] : []),
      ...(DK.fixed ? [] : [it('Dark mode button', '', () => barToggle(['dark'], 'Dark mode button'), barOn(['dark']))]),
      ...(BAR.own ? [it('Buttons as the deck sets them', '', () => { BAR.set(null); toast('Buttons as the deck sets them'); })] : []), null,
      it('Presenter window', 'P', presenterWindow), ...(TC.plugins ? [it('Plugins', 'C', () => TC.plugins.panel())] : []), it('Speaker notes here', 'N', () => openNotes(!notesBox.classList.contains('show')), notesBox.classList.contains('show')),
      it('Help', '?', () => openHelp(true))];
  }
  function openMenu(x, y, touch) {
    const items = menuItems(); menuAct = [];
    menu.innerHTML = items.map(m => m ? `<button class="mi" role="menuitem" data-n="${menuAct.push(m.act) - 1}"><i>${m.on ? '✓' : ''}</i><span>${esc(m.label)}</span><kbd>${esc(m.key)}</kbd></button>` : '<div class="sep"></div>').join('');
    menu.classList.toggle('touch', !!touch); menu.classList.add('show'); menuOn = true; menuIx = -1;
    const r = menu.getBoundingClientRect();
    menu.style.left = clamp(x, 4, innerWidth - r.width - 4) + 'px'; menu.style.top = clamp(y, 4, innerHeight - r.height - 4) + 'px';
  }
  function closeMenu() { if (!menuOn) return; menuOn = false; menu.classList.remove('show'); }
  function menuSel(n) { const b = [...menu.querySelectorAll('.mi')]; menuIx = (n + b.length) % b.length; b.forEach((e, j) => e.classList.toggle('sel', j === menuIx)); b[menuIx].focus(); }
  function menuRun(n) { const f = menuAct[n]; closeMenu(); if (f) f(); }
  menu.addEventListener('click', ev => { const b = ev.target.closest('.mi'); if (b) menuRun(+b.dataset.n); });
  addEventListener('contextmenu', ev => {
    if (ev.shiftKey || ev.altKey || near(ev, 'input,textarea,[contenteditable],#tc-notesbox') || String(getSelection())) return;
    ev.preventDefault(); openMenu(ev.clientX, ev.clientY, false);
  });
  addEventListener('pointerdown', ev => { if (menuOn && !menu.contains(ev.target)) { closeMenu(); eatClick = true; } }, true);
  function menuKey(k) {
    const b = menu.querySelectorAll('.mi');
    if (k === 'ArrowDown') menuSel(menuIx + 1); else if (k === 'ArrowUp') menuSel(menuIx - 1);
    else if (k === 'Home') menuSel(0); else if (k === 'End') menuSel(b.length - 1);
    else if ((k === 'Enter' || k === ' ') && menuIx >= 0) menuRun(+b[menuIx].dataset.n);
    else if (k === 'Escape') closeMenu();
    else { closeMenu(); return false; }
    return true;
  }

  const PLUGS = !!document.getElementById('tc-plugins-data');   // the deck uses plugins (plugins.js)
  // ---- help (?): every row that stands for a key does what the key does when clicked
  const KEYS = [
    ['Move', [['→ ↓ Space PgDn Enter', 'next step', 'ArrowRight'], ['← ↑ PgUp Backspace', 'previous step', 'ArrowLeft'],
      ['Shift + a move', 'the same, with no fade', null], ['Home · End', 'first slide · last slide', 'Home'], ['[ · ]', 'previous · next slide', ']'],
      ['3 Enter, 3.2 Enter, B1 Enter', 'go to a slide (and step)', 'goto']]],
    ['Views', [['G or O', 'overview of all slides', 'g'], ['S or D', 'filmstrip', 's'], ['F', 'full screen', 'f'], ['E', 'explore panel, on slides with controls', 'e'],
      ...(PLUGS ? [['C', 'plugins: connect, disconnect, host controls', 'c']] : []),
      ['B or .', 'black screen', 'b'], ['W or ,', 'white screen', 'w']]],
    ['Presenter', [['P', 'presenter window (notes, next step, timer)', 'p'], ['N', 'speaker notes on this screen', 'n']]],
    ['Display', [['A', 'fades on / off (under reduced motion: animations on, then reload)', 'a'], ['I', 'dark mode on / off (by default it follows the device)', 'i'], ['T', 'progress bar', 't'], ['H', 'slide and step number', 'h'],
      ['R', 'reset the view', 'r'], ['Right-click, long-press', 'menu', 'menu'], ['? · Esc', 'this help · close', null]]]];
  const help = el('div', {id: 'tc-help', class: 'tc-overlay', role: 'dialog', 'aria-label': 'Keys'}, body);
  help.innerHTML = '<div class="box"><button class="x" aria-label="Close">×</button><h2>Keys</h2><div class="groups">' +
    KEYS.map(([g, rows]) => `<section><h3>${esc(g)}</h3><dl>${rows.map(([k, w, a]) => `<div${a ? ` class="act" tabindex="0" data-a="${esc(a)}"` : ''}><dt>${esc(k)}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl></section>`).join('') +
    '</div><p class="st"></p></div>';
  function openHelp(on) { help.classList.toggle('show', on);
    if (on) help.querySelector('.st').textContent = `${motionText()} · ${darkText()} · speaker notes ${NOTES ? 'in this build' : 'not in this build'} · ${N} slides`; }
  function helpRun(a) { openHelp(false);
    if (a === 'goto') setBuf('', true); else if (a === 'menu') openMenu(innerWidth / 2 - 115, innerHeight / 3, false);
    else onKey({key: a, preventDefault() {}, repeat: false}); }
  help.addEventListener('click', ev => { const r = ev.target.closest('.act'); if (r) helpRun(r.dataset.a); else if (ev.target === help || ev.target.closest('.x')) openHelp(false); });
  help.addEventListener('keydown', ev => { const r = ev.target.closest('.act'); if (r && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.stopPropagation(); helpRun(r.dataset.a); } });

  function resetView() { if (D.resetControls) D.resetControls(); if (D.explore) D.explore(false); setStatic(Q.has('static')); setBlank(null); gridStop(); closing = false; grid.classList.remove('show'); openStrip(false); openNotes(false); openHelp(false);
    closeMenu(); setBuf('', false); hudOn = progOn = false; const p = D.pos; D.show(p.slide, p.step, true); toast('View reset'); }

  // ---- keyboard
  let lastRep = 0, lastB = 0;
  const TOGGLES = 'gobwfsdpnathrei?.,[]';
  function onKey(ev) {
    const k = keyOf(ev), lk = k.length === 1 ? k.toLowerCase() : k, mod = isMod(ev);
    if (k === 'F5' && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); if (!ev.repeat) fullscreen(); return; }   // remotes' start / stop: never a reload
    if ((ev.ctrlKey || ev.metaKey) && !NEXT.includes(k) && !BACK.includes(k)) return;   // the browser's shortcuts
    if (ev.repeat) {
      if (!NEXT.includes(k) && !BACK.includes(k) && k !== 'Tab' || TOGGLES.includes(lk) && lk.length === 1) { ev.preventDefault(); return; }
      if (Date.now() - lastRep < REPEAT_MS) { ev.preventDefault(); return; }
      lastRep = Date.now();
    }
    if (menuOn && menuKey(k)) { ev.preventDefault(); return; }
    if (help.classList.contains('show')) { if (k === 'Escape' || k === '?') { ev.preventDefault(); openHelp(false); } return; }
    if (grid.classList.contains('show')) { if (gridKey(lk)) ev.preventDefault(); return; }
    if (/^\d$/.test(k) && !buf && Date.now() - lastB < 1500 && blankC) { setBlank(null); setBuf('B' + k); ev.preventDefault(); return; }   // B then a digit: a backup
    if (/^\d$/.test(k) || (buf || asking) && (lk === 'b' && !buf || k === '.' && buf && !buf.includes('.'))) { setBuf(buf + (lk === 'b' ? 'B' : k)); ev.preventDefault(); return; }
    if (buf || asking) {
      if (k === 'Backspace') { setBuf(buf.slice(0, -1)); ev.preventDefault(); return; }
      if (k === 'Escape') { setBuf('', false); ev.preventDefault(); return; }
      if (k === 'Enter') { const f = find(buf); setBuf('', false); if (f) go(f[0], f[1]); else toast('No such slide'); ev.preventDefault(); return; }
    }
    if (blankC && (NEXT.includes(k) || BACK.includes(k) || k === 'Escape')) { setBlank(null); ev.preventDefault(); return; }   // any move first brings the slide back
    const inFrame = window !== window.top;
    if (k === 'Tab' && !ev.altKey && (!inFrame || document.fullscreenElement)) { ev.preventDefault(); ev.shiftKey ? back() : next(); }
    else if (NEXT.includes(k)) { ev.preventDefault(); next(mod); }
    else if (BACK.includes(k)) { ev.preventDefault(); back(mod); }
    else if (k === 'Home') { ev.preventDefault(); go(0, 1); }
    else if (k === 'End') { ev.preventDefault(); end(); }
    else if (k === '[') slideJump(-1);
    else if (k === ']') slideJump(1);
    else if (lk === 'g' || lk === 'o') openGrid(true);
    else if (lk === 'b' || k === '.') { lastB = Date.now(); setBlank('black'); }
    else if (lk === 'w' || k === ',') setBlank('white');
    else if (lk === 'f') fullscreen();
    else if (lk === 's' || lk === 'd') openStrip(!body.classList.contains('tc-strip'));
    else if (lk === 'p') presenterWindow();
    else if (lk === 'n') openNotes(!notesBox.classList.contains('show'));
    else if (lk === 'a') toggleAnims();
    else if (lk === 'i') darkToggle();
    else if (lk === 't') { progOn = !progOn; status(); }
    else if (lk === 'h') { hudOn = !hudOn; status(); }
    else if (lk === 'r') resetView();
    else if (lk === 'e') { if (D.explore) D.explore(); }
    else if (lk === 'c' && TC.plugins) TC.plugins.panel();
    else if (k === '?') openHelp(true);
    else if (k === 'ContextMenu') openMenu(innerWidth / 2 - 115, innerHeight / 3, false);
    else if (k === 'Escape') { if (D.explore && document.getElementById('tc-explore') && !document.getElementById('tc-explore').hidden) D.explore(false); else if (notesBox.classList.contains('show')) openNotes(false); else if (body.classList.contains('tc-strip')) openStrip(false); else return; }
    else return;
    ev.preventDefault(); startPresenting();
  }
  document.addEventListener('keydown', onKey);
  // a key that a plugin passes on (plugins.js has checked that it is one that moves the slides). It is a wish and not a key press: it
  // steps the slides, or with Escape closes what lies over them, and reaches no other key's work, no menu and no blank screen (decision 74)
  function pluginKey(k, mod, repeat) {
    if (blankC) return;
    if (k === 'Escape') { if (!repeat) onKey({key: k, preventDefault() {}, repeat: false}); return; }
    if (menuOn || help.classList.contains('show') || grid.classList.contains('show')) return;
    if (repeat) { if (Date.now() - lastRep < REPEAT_MS) return; lastRep = Date.now(); }
    if (NEXT.includes(k)) next(mod); else if (BACK.includes(k)) back(mod); else if (k === 'Home') go(0, 1); else if (k === 'End') end();
    startPresenting();
  }

  // ---- mouse: right two thirds next, left third back; a drag, a link or a panel does not move
  const NOTAP = 'a,button,input,select,textarea,label,iframe,.component,[contenteditable],.tc-panel,.tc-ctl,.tc-overlay,#tc-strip,#tc-menu';
  let down = null, lastTouch = 0;
  addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  addEventListener('click', ev => {
    if (eatClick) { eatClick = false; return; }
    if (near(ev, NOTAP) && ev.target !== blank) return;
    if (ev.target === blank) { setBlank(null); return; }
    if (Date.now() - lastTouch < 800 || ev.pointerType === 'touch') return;   // a tap moves on touchend, never twice
    if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    if (String(getSelection()) || D.justGrabbed && D.justGrabbed()) return;
    ev.clientX < innerWidth / 3 ? back(ev.shiftKey) : next(ev.shiftKey); startPresenting();
  });
  addEventListener('dragstart', ev => ev.preventDefault());
  // ---- touch: a tap as a click; a sideways swipe (not from the screen's edges, which the system uses); a long press opens the menu
  let T = null, lpT = 0;
  addEventListener('touchstart', e => {
    lastTouch = Date.now(); clearTimeout(lpT);
    if (e.touches.length !== 1) { T = null; return; }
    const t = e.touches[0], tg = e.target;
    T = {x: t.clientX, y: t.clientY, t: Date.now(), moved: 0, ui: !!(tg.closest && tg.closest(NOTAP)), eat: eatClick, edge: t.clientX < 20 || t.clientX > innerWidth - 20, lp: false};
    if (!T.ui && !T.eat) { const s = T; lpT = setTimeout(() => { if (T === s && s.moved < 10) { s.lp = true; openMenu(s.x, s.y, true); } }, 550); }
  }, {passive: true});
  addEventListener('touchmove', e => { if (!T || !e.touches.length) return; const t = e.touches[0];
    T.moved = Math.max(T.moved, Math.hypot(t.clientX - T.x, t.clientY - T.y)); if (T.moved >= 10) clearTimeout(lpT); }, {passive: true});
  addEventListener('touchcancel', () => { clearTimeout(lpT); T = null; }, {passive: true});
  addEventListener('touchend', e => {
    clearTimeout(lpT); lastTouch = Date.now();
    if (!T || e.touches.length) { T = null; return; }
    const s = T; T = null; const c = e.changedTouches[0], dx = c.clientX - s.x, dy = c.clientY - s.y;
    if (s.lp || s.eat) { if (e.cancelable) e.preventDefault(); eatClick = false; return; }
    if (s.ui || D.justGrabbed && D.justGrabbed()) return;
    if (Math.max(s.moved, Math.hypot(dx, dy)) < 10 && Date.now() - s.t < 450) {
      if (e.cancelable) e.preventDefault();
      if (blankC) setBlank(null); else c.clientX < innerWidth / 3 ? back() : next();
      startPresenting(); return;
    }
    if (s.edge || Math.abs(dx) <= 40 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    dx < 0 ? next() : back(); startPresenting();
  }, {passive: false});

  // ---- the cursor hides after 2 s still; the screen stays on while presenting, where the browser allows it
  let curT = 0;
  const wake = () => { body.classList.remove('tc-idle'); clearTimeout(curT); curT = setTimeout(() => body.classList.add('tc-idle'), 2000); };
  addEventListener('pointermove', wake, {passive: true}); wake();
  let lock = null;
  async function keepAwake() {
    if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) {}
  }
  function startPresenting() { if (!presenting) { presenting = true; keepAwake(); } }
  document.addEventListener('visibilitychange', () => { if (presenting && document.visibilityState === 'visible') keepAwake(); });
  document.addEventListener('fullscreenchange', startPresenting);

  // a #<number>.<step> hash (#3.2, #B1) also opens there; the player itself reads #<name>.<step>
  { const f = fromHash(), p = D.pos; if (f && (f[0] !== p.slide || f[1] !== p.step)) go(f[0], f[1]); }
  const p0 = D.pos; showLinks(p0.slide, p0.step); status();
  const tell = m => { if (there() || heardAt) sendP({type: 'addon', m}); };
  TC.present = {tell, pluginKey, next, back, go, find, setBlank, openGrid, openStrip, openHelp, openNotes, get static() { return staticMode; }};

  // ================================================================== the presenter window
  function presenter() {
    document.title = 'Presenter · ' + document.title;
    document.body.classList.add('tc-presenter');
    const pv = el('div', {id: 'tc-pv'}, document.body, `
      <header><b class="pos"></b><span class="blank"></span><span class="grow"></span>
        <button class="timer" title="Time since the first move. Click: pause or go on. R: from 0.">0:00</button><span class="clock"></span></header>
      <div class="main"><div class="frame cur"></div><div class="side"><div class="nl"></div><div class="frame nxt"></div><div class="notes"></div></div></div>
      <footer><span class="conn"></span> · → ← step (Shift: no fade) · number Enter: go · B / W black / white · R timer from 0 · + − note size</footer>`);
    const q = s => pv.querySelector(s);
    // the current and next views are the deck itself, in frames of its own (?mirror): what the room sees,
    // live (glides, morphs, transitions, components, control values, drags); the next one stands still at its step
    const mirrorURL = still => { const u = new URL(location.href); u.searchParams.delete('presenter');
      u.searchParams.set('mirror', PAIR.id); if (still) u.searchParams.set('static', ''); else u.searchParams.delete('static'); u.hash = ''; return u.href; };
    const fr = {};
    for (const [w, still] of [['cur', false], ['nxt', true]]) {
      const box = q('.frame.' + w), f = el('iframe', {src: mirrorURL(still), title: w === 'cur' ? 'Now' : 'Next', tabindex: '-1'}, box);
      el('div', {class: 'end', hidden: ''}, box, 'End of the deck');
      fr[w] = {f, want: null, ready: false};
    }
    const post = w => { const x = fr[w]; if (x.ready && x.want) try { x.f.contentWindow.postMessage(Object.assign({chan: FRAMES}, x.want), PAIR.to); } catch (e) {} };
    addEventListener('message', e => { const d = e.data; if (!d || d.chan !== FRAMES || d.type !== 'mirror-ready') return;
      for (const w in fr) if (fr[w].f.contentWindow === e.source) { fr[w].ready = true; post(w); dispatchEvent(new CustomEvent('texcast:mirror-ready')); } });
    let user = {}, instant = true;
    function put(w, i, k, inst) {
      const box = q('.frame.' + w), end = i == null;
      box.querySelector('.end').hidden = !end; fr[w].f.style.visibility = end ? 'hidden' : '';
      if (end) return;
      fr[w].want = {type: 'mirror', i, k, instant: inst, user: w === 'cur' ? user : null}; post(w);
    }
    let I = 0, K = 1, blankS = '', got = false, last = 0, t0 = null, held = null, size = 18, pbuf = '', lastB = 0, lastRep = 0;
    const elapsed = () => t0 == null ? 0 : ((held || Date.now()) - t0) / 1000;
    const send = PAIR.link(N, () => window.opener && !window.opener.closed ? window.opener : null, d => {
      last = Date.now();
      if (d.type === 'drag' && fr.cur.ready) try { fr.cur.f.contentWindow.postMessage({chan: FRAMES, type: 'mirror-drag', d: d.d}, PAIR.to); } catch (e) {}
      if (d.type === 'addon') { addon(d.m); if (fr.cur.ready) try { fr.cur.f.contentWindow.postMessage({chan: FRAMES, type: 'mirror-addon', m: d.m}, PAIR.to); } catch (e) {} return; }
      if (d.type !== 'state') return;
      if (got && t0 == null && (d.i !== I || d.k !== K)) t0 = Date.now();   // the timer starts with the first move
      got = true; I = clamp(d.i, 0, N - 1); K = clamp(d.k, 1, D.steps(I)); blankS = d.blank || '';
      user = d.user || {}; instant = !!d.instant; render();
    });

    function render() {
      if (got) put('cur', I, K, instant);
      const nx = K < D.steps(I) ? [I, K + 1] : I + 1 < N ? [I + 1, 1] : null;
      if (got) put('nxt', nx && nx[0], nx && nx[1], true);
      q('.nl').textContent = !nx ? 'Next: nothing (end of the deck)' : nx[0] === I ? `Next: step ${nx[1]} of ${D.steps(I)}` : `Next: ${name(nx[0])}`;
      q('.pos').textContent = `${name(I)} · step ${K} of ${D.steps(I)}` + (pbuf ? ` · go to ${pbuf}` : '');
      q('.blank').textContent = blankS ? `screen ${blankS} (B / W)` : '';
      const nb = q('.notes'); nb.innerHTML = notesHTML(I, K); const now = nb.querySelector('.now'); if (now) nb.scrollTop = now.offsetTop - nb.offsetTop - 8;
      tick();
    }
    function tick() {
      q('.clock').textContent = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      q('.timer').textContent = mmss(elapsed()) + (held ? ' (paused)' : '');
      const ok = Date.now() - last < 5000;
      q('.conn').textContent = ok ? 'connected to the slides' : 'not connected: is the slides window open? (press P there)';
      q('.conn').className = 'conn' + (ok ? '' : ' bad');
    }
    setInterval(tick, 500);
    setInterval(() => send({type: 'hello'}), 2000); send({type: 'hello'});
    q('.timer').addEventListener('click', () => { if (t0 == null) t0 = Date.now(); else if (held) { t0 += Date.now() - held; held = null; } else held = Date.now(); tick(); });
    q('.notes').style.fontSize = size + 'px';
    addEventListener('keydown', ev => {
      const k = keyOf(ev), mod = isMod(ev), lk = k.length === 1 ? k.toLowerCase() : k;
      if (k === 'F5' && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); return; }
      if ((ev.ctrlKey || ev.metaKey) && !NEXT.includes(k) && !BACK.includes(k)) return;
      if (ev.repeat) { if (!NEXT.includes(k) && !BACK.includes(k) || Date.now() - lastRep < REPEAT_MS) { ev.preventDefault(); return; } lastRep = Date.now(); }
      if (/^\d$/.test(k) && !pbuf && Date.now() - lastB < 1500) { send({type: 'cmd', cmd: 'black'}); pbuf = 'B' + k; }
      else if (/^\d$/.test(k) || pbuf && k === '.' && !pbuf.includes('.')) pbuf += k;
      else if (pbuf && k === 'Backspace') pbuf = pbuf.slice(0, -1);
      else if (pbuf && k === 'Escape') pbuf = '';
      else if (pbuf && k === 'Enter') { const f = find(pbuf); pbuf = ''; if (f) send({type: 'cmd', cmd: 'go', i: f[0], k: f[1]}); }
      else if (k === 'Tab' && !ev.altKey) send({type: 'cmd', cmd: ev.shiftKey ? 'back' : 'next'});
      else if (NEXT.includes(k)) send({type: 'cmd', cmd: 'next', instant: mod});
      else if (BACK.includes(k)) send({type: 'cmd', cmd: 'back', instant: mod});
      else if (k === 'Home') send({type: 'cmd', cmd: 'go', i: 0, k: 1});
      else if (k === 'End') send({type: 'cmd', cmd: 'go', i: N - 1, k: D.steps(N - 1)});
      else if (lk === 'b' || k === '.') { lastB = Date.now(); send({type: 'cmd', cmd: 'black'}); }
      else if (lk === 'w' || k === ',') send({type: 'cmd', cmd: 'white'});
      else if (lk === 'r') { t0 = Date.now(); held = null; }
      else if (k === '+' || k === '=') { size = Math.min(40, size + 2); q('.notes').style.fontSize = size + 'px'; }
      else if (k === '-') { size = Math.max(10, size - 2); q('.notes').style.fontSize = size + 'px'; }
      else return;
      ev.preventDefault(); render();
    });
    render();
    TC.present = {presenter: true, tell: m => send({type: 'addon', m})};
  }

  // ================================================================== a frame of the presenter window
  // it shows what the slides window shows, as the presenter window tells it; it takes no keys or clicks of its own
  function mirror() {
    const root = document.documentElement;
    root.classList.add('tc-mirror'); if (Q.has('static')) root.classList.add('tc-static');
    let at = null, inst = true;
    addEventListener('message', e => { const d = e.data; if (!d || d.chan !== FRAMES || e.source !== parent) return;
      if (d.type === 'mirror-drag') { if (D.drag) D.drag(d.d.id, d.d); return; }
      if (d.type === 'mirror-addon') { addon(d.m); return; }
      if (d.type !== 'mirror') return;
      const i = clamp(d.i, 0, N - 1), k = clamp(d.k, 1, D.steps(i)), key = i + '.' + k;
      if (key !== at) {
        // one step on or back, or the next slide, plays as in the room; a jump, or a still frame, does not
        inst = !!d.instant || Q.has('static'); at = key; D.show(i, k, inst);
      }
      if (d.user && D.setUser) D.setUser(i, d.user);
    });
    try { parent.postMessage({chan: FRAMES, type: 'mirror-ready'}, PAIR.to); } catch (e) {}
    TC.present = {mirror: true};
  }
})();
