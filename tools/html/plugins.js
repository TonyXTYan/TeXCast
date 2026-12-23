/* TeXCast plugins in the HTML player. LPPL 1.3c or later (see LICENSE). In the page only when the deck
   uses plugins (\tcPlugin); docs/PLUGINS.md is the guide, decisions 54 to 58 the reasons.
   A session is one running copy of a plugin, in one sandboxed frame. The slides show it at places
   (data-plugins): the frame moves to the place of the step on screen and hides, still running, on
   slides without one, so a live game keeps its connection and its state. Until it runs, and wherever it
   cannot, the slide shows the still that the PDF shows.
   A plugin that would connect to a server starts only when someone presses its button (on the still while
   the pointer moves, in the panel that C opens, or in the presenter window), so opening a deck, or
   reaching the slide, never joins a live game by itself. One that connects nowhere starts with its slide.
   The presenter window runs nothing of its own: its picture of the slide is fed with what the running copy
   shares, and its buttons work that copy. Host actions exist only in the speaker's copy (texcast -N). */
(function () {
  'use strict';
  const TC = window.TeXCast, D = TC && TC.deck, src = document.getElementById('tc-plugins-data');
  if (!D || !src) return;
  const DATA = JSON.parse(src.textContent), S = D.slides, MM = 6, root = document.documentElement;
  const Q = new URLSearchParams(location.search), PR = TC.present || {};
  const role = PR.presenter ? 'presenter' : PR.mirror ? 'mirror' : 'deck';
  const VIEWS = S.map(el => JSON.parse(el.dataset.plugins || '[]'));
  const sessions = new Map();   // key -> session, in the deck's order
  VIEWS.flat().forEach(v => { if (!sessions.has(v.session)) sessions.set(v.session, {key: v.session, plugin: v.plugin,
    spec: DATA.plugins[v.plugin], title: v.title, on: false, up: false, state: '', text: '', actions: [], shared: undefined, at: null}); });
  const all = () => [...sessions.values()];
  const host = s => s.spec.reach.length ? s.spec.reach[0].replace(/^https?:\/\//, '') : '';
  const here = () => { const p = D.pos; return VIEWS[p.slide].filter(v => p.step >= v.from && (v.until == null || p.step <= v.until)); };
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls;
    if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };

  // ---------------------------------------------------------------- the panel: what runs, and its buttons
  function draw(box, list, act) {
    box.textContent = '';
    if (!list.length) { make('div', 'none', box, 'No plugin on this slide, and none running.'); return; }
    list.forEach(s => {
      const pl = make('div', 'pl', box), hd = make('div', 'hd', pl);
      make('b', '', hd, s.title);
      make('span', 'st', hd, s.on ? s.text || (s.up ? 'Running' : 'Starting') : 'Not running').dataset.state = s.on ? s.state : '';
      if (s.host) make('div', 'to', pl, (s.on ? 'Connected to ' : 'Connects to ') + s.host);
      const bt = make('div', 'bt', pl);
      if (s.on) (s.actions || []).forEach(a => {
        const b = make('button', '', bt, a.label); b.type = 'button';
        b.addEventListener('click', ev => { ev.stopPropagation();
          if (a.confirm && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Sure? ' + a.label;
            setTimeout(() => { b.classList.remove('sure'); b.textContent = a.label; }, 3000); return; }
          act(s.key, 'action', a.id); }); });
      const b = make('button', '', bt, s.on ? (s.host ? 'Disconnect' : 'Stop') : (s.host ? 'Connect' : 'Start')); b.type = 'button';
      b.addEventListener('click', ev => { ev.stopPropagation(); act(s.key, s.on ? 'stop' : 'start'); });
    });
  }
  const told = s => ({key: s.key, title: s.title, host: host(s), on: s.on, up: s.up, state: s.state, text: s.text,
    actions: DATA.host ? s.actions : [], start: s.spec.reach.length > 0});

  // ================================================================== the presenter window
  if (role === 'presenter') {
    const pv = document.querySelector('#tc-pv .side'), box = make('div', 'plug tc-plugs');
    pv.insertBefore(box, pv.querySelector('.notes'));
    let last = '';
    const show = m => { const key = JSON.stringify([m.list, m.here]); if (key === last) return; last = key;   // a redraw would take a press away
      const list = m.list.filter(s => s.on || m.here.includes(s.key)); box.hidden = !list.length; draw(box, list, (key, what, id) => PR.tell({k: 'do', key, what, id})); };
    box.hidden = true;
    addEventListener('texcast:addon', e => { const m = e.detail; if (m && m.k === 'plugins') show(m); });
    addEventListener('texcast:mirror-ready', () => PR.tell({k: 'plugins?'}));
    PR.tell({k: 'plugins?'});
    return;
  }

  // ================================================================== the deck, and the presenter window's picture of it
  const layer = make('div', 'tc-pluglayer', document.getElementById('deck'));
  const place = (el, v) => { const [W, H] = v.canvas; el.style.left = 100 * v.x / W + '%'; el.style.top = 100 * (H - v.y - v.h) / H + '%';
    el.style.width = v.w * MM + 'px'; el.style.height = v.h * MM + 'px'; };
  const scale = s => { if (s.frame && s.at) s.frame.style.transform = 'scale(' + layer.clientWidth / (s.at.canvas[0] * MM) + ')'; };
  const post = (s, m) => { if (s.port) s.port.postMessage(m); };
  const at = v => ({view: v.view, options: Object.assign({}, DATA.plugins[v.plugin].options, v.options), slide: S[D.pos.slide].id,
    step: D.pos.step, first: v.from, width: v.w * MM, height: v.h * MM});

  function start(s) {
    if (s.on) return;
    Object.assign(s, {on: true, up: false, state: 'starting', text: '', actions: [], at: null});
    const f = s.frame = make('iframe', 'tc-plugin'); let loads = 0;
    f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('referrerpolicy', 'no-referrer'); f.title = s.title; f.dataset.session = s.key;
    f.srcdoc = s.spec.html.replace('%CONNECT%', role === 'deck' && s.spec.reach.length ? s.spec.reach.join(' ') : "'none'");
    f.addEventListener('load', () => {
      if (s.frame !== f) return;
      if (++loads > 1) { stop(s); s.state = 'problem'; s.text = 'It tried to open another page, so it was stopped'; changed(); return; }
      const ch = new MessageChannel(); s.port = ch.port1; ch.port1.onmessage = e => { if (s.frame === f) heard(s, e.data || {}); };
      f.contentWindow.postMessage({texcast: 'plugin', plugin: s.plugin, session: s.key, options: s.spec.options, colors: s.spec.colors, role}, '*', [ch.port2]);
      if (s.shared !== undefined && role === 'mirror') post(s, {type: 'shared', data: s.shared});
      sync();
    });
    layer.appendChild(f); changed();
  }
  function stop(s) {
    if (!s.on) return;
    const f = s.frame, port = s.port; post(s, {type: 'stop'});
    Object.assign(s, {on: false, up: false, state: '', text: '', actions: [], shared: undefined, at: null, frame: null, port: null});
    f.classList.remove('on'); setTimeout(() => { f.remove(); if (port) port.close(); }, 120); changed();
  }
  const WORDS = ['starting', 'connecting', 'live', 'lost', 'off', 'problem'];
  function heard(s, m) { // from the plugin: text and names only, never markup
    if (m.type === 'ready') { if (!s.up) { s.up = true; sync(); } }
    else if (m.type === 'status') { s.state = WORDS.includes(m.state) ? m.state : ''; s.text = String(m.text || '').slice(0, 200); }
    else if (m.type === 'problem') { s.state = 'problem'; s.text = 'Problem: ' + String(m.text || '').slice(0, 200); console.error('TeXCast plugin ' + s.plugin + ':', m.text); }
    else if (m.type === 'actions') s.actions = (Array.isArray(m.list) ? m.list : []).filter(a => a && a.id != null).slice(0, 8).map(a => ({id: String(a.id).slice(0, 40), label: String(a.label).slice(0, 40), confirm: !!a.confirm}));
    else if (m.type === 'share') { s.shared = m.data; if (role === 'deck' && PR.tell) PR.tell({k: 'shared', key: s.key, data: m.data}); return; }
    else if (m.type === 'key') { key(s, m); return; }
    else return;
    changed();
  }

  // a key pressed inside a plugin (plugin-frame.js), so that a clicker still works after a click in there. The frame passes on only the
  // keys that move the slides, but what comes out of a frame is the plugin's word: so the list is checked here, the frame must be the
  // one that has the keyboard, and the key is acted on as a move and not pressed again on the page (decision 74)
  const NEXT = ['PageDown', 'ArrowRight', 'ArrowDown', ' '], BACK = ['PageUp', 'ArrowLeft', 'ArrowUp'];
  function key(s, m) {
    const k = m.key; if (role !== 'deck' || document.activeElement !== s.frame || ![...NEXT, ...BACK, 'Home', 'End', 'Escape'].includes(k)) return;
    if (k === 'Escape' && !panel.hidden) open(false);
    else if (PR.pluginKey) PR.pluginKey(k, !!m.shift, !!m.repeat);
    else if (k === 'ArrowDown' || k === 'ArrowUp') return;   // (the plain player leaves these alone)
    else if (NEXT.includes(k)) D.next(); else if (BACK.includes(k)) D.prev();
    else if (k === 'Home') D.show(0, 1, true); else if (k === 'End') D.show(S.length - 1, 1, true);
    else if (D.explore) D.explore(false);
  }

  // the step on screen: put each running session at its place, hide the rest, offer the ones to start
  function sync() {
    const now = here(), inst = root.classList.contains('tc-instant');
    layer.dataset.dark = S[D.pos.slide].dataset.dark || '';
    all().forEach(s => {
      const v = now.find(v => v.session === s.key);
      if (role === 'deck' && v && !s.on && v.start === 'show' && !s.halted) { start(s); return; }
      if (!v) {
        if (s.at) { s.at = null; if (document.activeElement === s.frame) s.frame.blur(); s.frame.classList.remove('on', 'tc-glide'); post(s, {type: 'hide'}); }
        const p = VIEWS.flat().find(x => x.session === s.key);
        if (s.on && role === 'deck' && p.keep === 'slide' && !VIEWS[D.pos.slide].some(x => x.session === s.key)) stop(s);
        return;
      }
      if (!s.on || !s.port) return;
      const was = s.at; s.at = v;
      if (was !== v) { s.frame.classList.toggle('tc-glide', !!was && s.up && !inst); place(s.frame, v); scale(s); }
      s.frame.classList.toggle('on', s.up);
      post(s, {type: was !== v ? 'show' : 'step', at: at(v)});
    });
    offer(now);
  }
  let buttons = [];
  function offer(now) {
    buttons.forEach(b => b.remove()); buttons = [];
    if (role !== 'deck') return;
    now.forEach(v => { const s = sessions.get(v.session); if (s.on && (s.up || !host(s)) || v.start === 'show' && !s.halted && !s.on) return;
      const b = make('button', 'tc-plugstart', layer); b.type = 'button'; b.dataset.session = s.key;
      b.textContent = !s.on ? (s.state === 'problem' ? s.text : '\u25B6 ' + (host(s) ? 'Connect' : 'Start')) : s.text || (host(s) ? 'Connecting' : 'Starting');
      b.classList.toggle('busy', s.on);
      b.title = s.title + (host(s) ? ': connects to ' + host(s) : '');
      b.style.left = 100 * (v.x + v.w) / v.canvas[0] + '%'; b.style.top = 100 * (v.canvas[1] - v.y) / v.canvas[1] + '%';
      b.addEventListener('click', ev => { ev.stopPropagation(); act(s.key, 'start'); b.blur(); });
      buttons.push(b); });
  }
  function act(key, what, id) {
    const s = sessions.get(key); if (!s) return;
    if (what === 'start') { s.halted = false; start(s); }
    else if (what === 'stop') { s.halted = true; stop(s); sync(); }
    else if (what === 'action' && DATA.host && s.actions.some(a => a.id === id)) post(s, {type: 'action', id});
  }

  // ---- the panel on this screen (C), and what the presenter window hears
  const panel = make('div', 'tc-panel tc-plugs', document.body); panel.id = 'tc-plugpanel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Plugins'); panel.addEventListener('click', ev => ev.stopPropagation());
  let seen = '';
  function changed() {
    const now = here(), list = all().map(told), ids = now.map(v => v.session), key = JSON.stringify([list, ids]);
    if (key === seen) return; seen = key;
    if (role === 'deck' && PR.tell) PR.tell({k: 'plugins', list, here: ids});
    offer(now); if (!panel.hidden) fill();
  }
  const fill = () => { const ids = here().map(v => v.session); draw(panel, all().map(told).filter(s => s.on || ids.includes(s.key)), act); };
  function open(on) { panel.hidden = !on; if (on) fill(); }
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (role === 'deck' && (e.key === 'c' || e.key === 'C')) open(panel.hidden);
    else if (e.key === 'Escape' && !panel.hidden) open(false);
  });
  addEventListener('texcast:addon', e => { const m = e.detail || {};
    if (role === 'deck') {
      if (m.k === 'plugins?') { PR.tell({k: 'plugins', list: all().map(told), here: here().map(v => v.session)});
        all().forEach(s => { if (s.on && s.shared !== undefined) PR.tell({k: 'shared', key: s.key, data: s.shared}); }); }
      else if (m.k === 'do') act(m.key, m.what, m.id);
    } else if (!Q.has('static')) { // a live picture of the slide in the presenter window
      if (m.k === 'plugins') m.list.forEach(t => { const s = sessions.get(t.key); if (s && !t.on) stop(s); });
      else if (m.k === 'shared') { const s = sessions.get(m.key); if (!s) return; s.shared = m.data; if (!s.on) start(s); else post(s, {type: 'shared', data: m.data}); }
    } });
  addEventListener('texcast:show', () => { sync(); changed(); });
  addEventListener('pagehide', e => { if (!e.persisted) all().forEach(s => post(s, {type: 'stop'})); });
  if (window.ResizeObserver) new ResizeObserver(() => all().forEach(scale)).observe(layer); else addEventListener('resize', () => all().forEach(scale));
  TC.plugins = {sessions: () => all().map(told), panel: on => open(on == null ? panel.hidden : on), start: k => act(k, 'start'), stop: k => act(k, 'stop')};
  sync(); changed();
})();
