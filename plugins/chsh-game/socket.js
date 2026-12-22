/* A small Socket.IO client over one WebSocket: enough to hear and send plain JSON events (Socket.IO
   protocol 5 on Engine.IO 4). Written for the CHSH Game plugin, so that a talk loads nothing from a CDN.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   const s = CHSH.socket(address, {open(), event(name, data), close()});  s.send(name, data); s.end();
   It comes back by itself after a break, waiting 1 s, then up to 15 s. */
var CHSH = {};
CHSH.socket = function (address, on) {
  'use strict';
  const url = address.replace(/^http/, 'ws').replace(/\/+$/, '') + '/socket.io/?EIO=4&transport=websocket';
  let ws = null, up = false, over = false, wait = 1000, timer = 0, watch = 0, quiet = 60000;
  // the server pings every few seconds; when it has been silent for longer than it allows, the line is dead
  const alive = () => { clearTimeout(watch); watch = setTimeout(() => lost(ws), quiet); };
  function lost(w) {
    if (w !== ws || !ws) return;
    const was = up; ws = null; up = false; clearTimeout(watch);
    try { w.close(); } catch (e) { /* it is gone */ }
    if (over) return;
    on.close(was); timer = setTimeout(open, wait); wait = Math.min(15000, wait * 1.7);
  }
  function open() {
    if (over) return;
    let w; try { w = ws = new WebSocket(url); } catch (e) { ws = null; on.close(false); timer = setTimeout(open, wait); wait = Math.min(15000, wait * 1.7); return; }
    alive();
    w.onclose = w.onerror = () => lost(w);
    w.onmessage = e => {
      if (w !== ws || typeof e.data !== 'string') return;
      alive();
      const d = e.data;
      if (d[0] === '0') { // Engine.IO open: how often it pings; then ask for the main namespace
        try { const h = JSON.parse(d.slice(1)); quiet = (h.pingInterval || 25000) + (h.pingTimeout || 20000) + 1000; } catch (err) { /* keep the default */ }
        w.send('40');
      } else if (d === '2') w.send('3');
      else if (d === '1' || d.startsWith('41') || d.startsWith('44')) lost(w);
      else if (d.startsWith('40')) { up = true; wait = 1000; on.open(); }
      else if (d.startsWith('42')) {
        let m; try { m = JSON.parse(d.slice(d.indexOf('['))); } catch (err) { return; }
        if (Array.isArray(m)) on.event(String(m[0]), m[1]);
      }
    };
  }
  open();
  return {
    send(name, data) { if (!up || !ws || ws.readyState !== 1) return false; ws.send('42' + JSON.stringify(data === undefined ? [name] : [name, data])); return true; },
    end() { over = true; clearTimeout(timer); clearTimeout(watch); const w = ws; ws = null; up = false; if (w) try { w.close(); } catch (e) { /* it is gone */ } }};
};
