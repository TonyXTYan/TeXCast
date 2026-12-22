/* A clock that counts down on a slide: the example plugin of docs/PLUGINS.md.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
let tc, end = 0;
const face = document.body.appendChild(document.createElement('div'));
face.style.cssText = 'height:100%;display:grid;place-items:center;border-radius:12px;background:var(--panel);font-weight:700;font-variant-numeric:tabular-nums;font-size:calc(10.5*var(--mm))';

function paint(left) {
  const s = Math.max(0, Math.ceil(left / 1000));
  face.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  tc.status('live', face.textContent + ' left');
}
TeXCastPlugin({
  start(t) {
    tc = t;
    tc.actions([{id: 'again', label: 'Start again'}]);                  // a button for the presenter
    setInterval(() => { if (end) { paint(end - Date.now()); tc.share(end); } }, 250);
    tc.ready();                                                          // it has something to show
  },
  show(at) { if (!end && tc.role === 'deck') end = Date.now() + at.options.minutes * 60000; tc.minutes = at.options.minutes; },
  action(id) { if (id === 'again') end = Date.now() + tc.minutes * 60000; },
  shared(data) { end = data; }                                          // the presenter window's picture follows
});
