/* TeXCast dark mode for the HTML player. LPPL 1.3c or later (see LICENSE).
   Runs first, in <head> after the styles, in every HTML build (decision 48). By default the
   slides follow the device: when the system is in dark mode they are drawn inverted (light on
   dark, hues kept), and they turn back when the system turns light. The reader can override:
   ?dark=on     always dark
   ?dark=off    never dark
   ?dark=auto   forget the choice and follow the device again
   The I key and the dark mode button (player.js), and the menu of the presenting add-on, set
   the same choice. It is kept in localStorage (key "texcast:dark"), so it holds on reload, for
   other TeXCast decks on the same site and in an open presenter window, and the parameter is
   taken out of the address. The older ?invert=on and ?invert=dark of the presenting add-on
   still work: on is dark for this visit, dark follows the device.
   Text size does not change: the slides are pictures of the PDF pages, scaled to the window.
   A slide built with dark=keep (or a deck with \tcSetDark{keep}) is never inverted: a photo
   or a figure already drawn for a dark room. A page with <meta name="texcast-dark"
   content="off"> (a figure in a web edition, which has its own theme) is never dark, and its
   choice is not shown or kept.
   window.TeXCast.dark: {choice: 'on'|'off'|'auto', system: true when the device is dark,
   on: what is in force, set(choice), toggle()}; 'texcast:dark' fires on window on every change. */
(function(){
  'use strict';
  const KEY = 'texcast:dark', root = document.documentElement;
  const ok = v => v === 'on' || v === 'off' || v === 'auto';
  const store = {get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    put(v) { try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) {} }};
  const meta = document.querySelector('meta[name="texcast-dark"]');
  const fixed = meta && ok(meta.content) && meta.content !== 'auto' ? meta.content : null;
  const url = new URL(location.href), params = url.searchParams;
  let visit = null;   // a choice for this visit only (?invert=on)
  if (!fixed) {
    const q = (params.get('dark') || '').toLowerCase(), inv = (params.get('invert') || '').toLowerCase();
    if (ok(q)) {
      store.put(q);
      const rest = url.search.slice(1).split('&').filter(p => p && decodeURIComponent(p.split('=')[0]).toLowerCase() !== 'dark');
      url.search = rest.length ? '?' + rest.join('&') : '';
      try { history.replaceState(history.state, '', url.href); } catch (e) {}
    } else if (inv === 'on') visit = 'on';
    else if (inv === 'dark') visit = 'auto';
  }
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const D = {choice: 'auto', system: false, on: false, fixed: !!fixed,
    set(v, keep) { if (fixed || !ok(v)) return; visit = null; if (keep !== false) store.put(v); apply(); },
    toggle() { D.set(D.on ? (D.system ? 'off' : 'auto') : (D.system ? 'auto' : 'on')); }};
  function apply() {
    const saved = store.get();
    D.choice = fixed || visit || (ok(saved) ? saved : 'auto');
    D.system = !!(mq && mq.matches);
    const on = D.choice === 'auto' ? D.system : D.choice === 'on';
    const changed = on !== D.on; D.on = on;
    root.classList.toggle('tc-dark', on);
    if (changed || apply.first) { apply.first = false; dispatchEvent(new CustomEvent('texcast:dark', {detail: {on, choice: D.choice}})); }
  }
  apply.first = true;
  if (mq) { const f = () => apply(); if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }
  // another window of the same site (the presenter window, another deck) changed the choice
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) apply(); });
  const TC = window.TeXCast = window.TeXCast || {};
  TC.dark = D;
  apply();
})();
