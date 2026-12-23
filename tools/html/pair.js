/* TeXCast: the slides window and its presenter window, paired. LPPL 1.3c or later (see LICENSE).
   Part of the presenting add-on: in the page just before present.js, which uses TeXCast.pair.
   Every copy of a deck that is opened makes an id that nobody can guess, and opens its presenter window with it
   (?presenter=<id>; the frames in that window get ?mirror=<id>). A window hears a message only when it carries the id,
   comes from the other kind of window and, where the browser says who sent it, from the window it is paired with.
   So two copies of a deck never move each other, and no other page or frame can (decision 74). */
(function(){
  'use strict';
  const TC = window.TeXCast = window.TeXCast || {}, Q = new URLSearchParams(location.search);
  const role = Q.has('presenter') ? 'presenter' : Q.has('mirror') ? 'mirror' : 'deck';
  const KEY = 'texcast-pair:' + location.pathname;
  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  // The slides keep their id over a reload, so that their presenter window goes on. It is stored only while the page is away: a tab
  // that is duplicated copies the store, and would share the id of the slides it was copied from.
  function kept() { try { const v = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return /^[0-9a-f]{32}$/.test(v) ? v : null; } catch (e) { return null; } }
  const old = role === 'deck' ? kept() : null, id = role === 'deck' ? old || fresh() : Q.get(role) || '';
  let used = !!old;   // there is a presenter window: it has been heard, now or before a reload
  if (role === 'deck') {
    addEventListener('pagehide', () => { if (used) try { sessionStorage.setItem(KEY, id); } catch (e) {} });
    addEventListener('pageshow', e => { if (e.persisted) kept(); });
  }
  // the other window is the same page, so only its site may read a message; a file from disk has no site to name
  const to = /^https?:$/.test(location.protocol) && self.origin !== 'null' ? location.origin : '*';
  // peer(): the window this one is paired with, if it is known; on(message, its window or null); build: messages of another build of the
  // deck, whose slides may differ, are not heard. Answers the function that sends.
  // Slides that were reloaded know their presenter window only from its messages, and what they send to the window that a message came from
  // may not arrive (seen in Chromium, for a file). So until it is answered, the presenter window sends a line of its own along, a message
  // port, and the slides answer on that.
  function link(build, peer, on) {
    const chan = `texcast-pair ${id} ${build}`, ours = d => !!d && d.chan === chan && d.from !== role;
    let line = null, answered = false;
    const heard = (d, w) => { used = answered = true; on(d, w); };
    let bc = null;   // for when the browser keeps the two windows from knowing each other; its name holds the id
    if (id) try { bc = new BroadcastChannel(chan); bc.onmessage = e => { if (ours(e.data)) { line = null; heard(e.data, null); } }; } catch (e) { bc = null; }
    if (id) addEventListener('message', e => { if (!ours(e.data)) return; const w = peer(); if (w && e.source ? e.source !== w : e.source === window) return;
      if (role === 'deck' && e.ports && e.ports[0]) line = e.ports[0]; heard(e.data, e.source); });
    const port = () => { if (role !== 'presenter' || answered) return []; const c = new MessageChannel(); c.port1.onmessage = e => { if (ours(e.data)) heard(e.data, null); }; return [c.port2]; };
    return m => { if (!id) return; const w = peer(), d = Object.assign({}, m, {chan, from: role});
      try { if (line) line.postMessage(d); else if (w) { w.postMessage(d, to, port()); answered = false; } else if (bc) bc.postMessage(d); } catch (e) {} };
  }
  TC.pair = {role, id, to, link};
})();
