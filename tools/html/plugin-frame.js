/* TeXCast plugin frame: runs first inside a plugin's sandboxed frame and gives the plugin its interface
   (docs/PLUGINS.md, plugin interface 1). LPPL 1.3c or later (see LICENSE).
   A plugin calls TeXCastPlugin({start(tc), show(at), step(at), hide(), action(id), shared(data), stop()}).
   The frame has an origin of its own: it cannot see the deck, its notes or the browser's storage.
   It talks to the player over one message port, and only through what tc offers. */
(function () {
  'use strict';
  let port = null, def = null, hello = null, tc = null;
  const early = [];
  const send = m => { if (port) port.postMessage(m); };
  const problem = e => send({type: 'problem', text: String((e && e.message) || e).slice(0, 300)});
  function call(name, arg) {
    if (typeof def[name] !== 'function') return;
    try { const r = def[name](arg); if (r && r.catch) r.catch(problem); } catch (e) { problem(e); console.error(e); }
  }
  function hear(m) {
    if (!tc) { early.push(m); return; }
    if (m.type === 'show' || m.type === 'step') { tc.at = m.at; call(m.type, m.at); }
    else if (m.type === 'hide') { tc.at = null; call('hide'); }
    else if (m.type === 'action') call('action', m.id);
    else if (m.type === 'shared') call('shared', m.data);
    else if (m.type === 'stop') call('stop');
  }
  function begin() {
    if (tc || !def || !hello) return;
    const css = document.documentElement.style;
    for (const k in hello.colors) css.setProperty('--' + k, '#' + hello.colors[k]);
    tc = {api: 1, plugin: hello.plugin, session: hello.session, options: hello.options, colors: hello.colors,
      role: hello.role, at: null,
      ready: () => send({type: 'ready'}),
      status: (state, text) => send({type: 'status', state: String(state), text: String(text == null ? '' : text).slice(0, 200)}),
      actions: list => send({type: 'actions', list: (list || []).map(a => ({id: String(a.id), label: String(a.label), confirm: !!a.confirm}))}),
      share: data => { if (hello.role === 'deck') send({type: 'share', data}); }};
    call('start', tc);
    early.splice(0).forEach(hear);
  }
  window.TeXCastPlugin = d => { if (def) throw new Error('TeXCastPlugin was called twice'); def = d || {}; begin(); };
  addEventListener('message', function first(e) {
    if (port || e.source !== parent || !e.data || e.data.texcast !== 'plugin' || !e.ports[0]) return;
    removeEventListener('message', first);
    hello = e.data; port = e.ports[0]; port.onmessage = ev => hear(ev.data); begin();
  });
  addEventListener('error', e => problem(e.error || e.message));
  addEventListener('unhandledrejection', e => problem(e.reason));
  // the keys that move the deck go on to it, so a clicker still works after a click in here; a field
  // being typed in and a focused button keep their own keys, except the page keys that clickers send
  const PAGE = ['PageDown', 'PageUp'], MOVE = PAGE.concat(['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', ' ', 'Home', 'End', 'Escape']);
  addEventListener('keydown', e => {
    if (e.defaultPrevented || !MOVE.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, own = t && t.closest && t.closest('input,textarea,select,[contenteditable]');
    if (own && !PAGE.includes(e.key)) return;
    if (e.key === ' ' && t && t.closest && t.closest('button,a,summary')) return;
    e.preventDefault(); send({type: 'key', key: e.key, shift: e.shiftKey, repeat: e.repeat});
  });
})();
