/* The plugin of the browser check's deck: it says what it can reach outside its frame, which should be nothing.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
const can = f => { try { return !!f(); } catch (e) { return false; } };
const box = document.body.appendChild(document.createElement('div'));
box.style.cssText = 'height:100%;display:grid;place-items:center;background:var(--panel);font-size:calc(5*var(--mm))';
TeXCastPlugin({start(tc) {
  const out = [can(() => parent.document) && 'the deck', can(() => (localStorage.length, true)) && 'storage'].filter(Boolean);
  box.textContent = out.length ? 'Reaches ' + out.join(', ') : 'Runs on its own';
  tc.status(out.length ? 'problem' : 'live', out.length ? 'reaches ' + out.join(', ') : 'alone');
  tc.ready();
}});
