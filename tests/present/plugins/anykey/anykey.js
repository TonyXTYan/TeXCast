/* For tests/browsers/present.mjs: a plugin that does not keep to TeXCast's interface. It uses the frame's message port itself, so
   the test can have it send the player anything. Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
addEventListener('message', e => { if (e.ports[0]) window.say = m => e.ports[0].postMessage(m); });
TeXCastPlugin({start(tc) { document.body.innerHTML = '<p style="font:40px sans-serif">any key</p>'; tc.ready(); }});
