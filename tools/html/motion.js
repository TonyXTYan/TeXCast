/* TeXCast motion setting. LPPL 1.3c or later (see LICENSE).
   Runs first, in <head> after the styles, in every HTML build. With nothing set it changes
   nothing: the reader's system setting (prefers-reduced-motion) decides, as before.
   ?motion=on   animate even when the system asks for reduced motion
   ?motion=off  never animate (fades, glides, slide transitions), whatever the system says
   ?motion=auto forget the choice and follow the system again
   The choice is kept in localStorage (key "texcast:motion"), so it holds on reload and for
   other TeXCast decks on the same site, and the parameter is taken out of the address.
   While a choice is in force, every check of prefers-reduced-motion answers with it: the
   page's CSS @media rules (rewritten in place) and window.matchMedia, which the player, the
   add-on and component scripts use. Embedded pages (iframes) keep the system setting.
   window.TeXCast.motion: {choice: 'on'|'off'|'auto', system: true when the system asks for
   reduced motion, reduced: what is in force, set(choice): save it and reload at the same step}. */
(function(){
  'use strict';
  const KEY = 'texcast:motion', HAS = /prefers-reduced-motion/i;
  const FEAT = /\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/gi;
  const store = {get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    put(v) { try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) {} }};
  const ok = v => v === 'on' || v === 'off' || v === 'auto';
  const url = new URL(location.href), q = (url.searchParams.get('motion') || '').toLowerCase();
  if (ok(q)) {
    store.put(q);
    // take only this parameter out, leaving the others as written (?static stays ?static)
    const rest = url.search.slice(1).split('&').filter(p => p && decodeURIComponent(p.split('=')[0]).toLowerCase() !== 'motion');
    url.search = rest.length ? '?' + rest.join('&') : '';
    try { history.replaceState(history.state, '', url.href); } catch (e) {}
  }
  const saved = store.get(), choice = ok(q) ? q : ok(saved) ? saved : 'auto';   // the address first: a page in a frame may not be able to store it
  const native = window.matchMedia ? window.matchMedia.bind(window) : null;
  const system = !!(native && native('(prefers-reduced-motion: reduce)').matches);
  const reduced = choice === 'auto' ? system : choice === 'off';
  // a query with the feature replaced by one that is always true or always false
  const T = '(min-width: 0px)', F = '(max-width: -1px)';
  const fix = q => q.replace(FEAT, (m, v) => (v && v.toLowerCase() === 'no-preference' ? !reduced : reduced) ? T : F);
  function rewrite(rules) {
    for (const r of rules || []) {
      if (r.media && r.cssRules && HAS.test(r.tcMotion || r.media.mediaText)) {
        if (!r.tcMotion) r.tcMotion = r.media.mediaText;
        try { r.media.mediaText = fix(r.tcMotion); } catch (e) {}
      }
      if (r.cssRules) rewrite(r.cssRules);
    }
  }
  function sheets() { for (const s of document.styleSheets) { try { rewrite(s.cssRules); } catch (e) {} } }
  if (choice !== 'auto' && native) {
    window.matchMedia = q => native(HAS.test(q) ? fix(String(q)) : q);
    sheets();
    document.addEventListener('DOMContentLoaded', sheets);
    addEventListener('load', sheets);
  }
  const TC = window.TeXCast = window.TeXCast || {};
  TC.motion = {choice, system, reduced,
    reload() { location.reload(); },
    set(v) { if (!ok(v)) return; store.put(v); TC.motion.reload(); }};
  document.documentElement.classList.toggle('tc-reduced', reduced);
})();
