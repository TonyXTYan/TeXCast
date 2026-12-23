/* Unit tests for tools/html/pair.js: which messages the slides window and its presenter window hear. Run from the repository
   root: node tests/pair.test.js. Windows are stood in for by small fakes; real ones are in tests/browsers/present.mjs.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const PAIR = fs.readFileSync(path.join(__dirname, '..', 'tools', 'html', 'pair.js'), 'utf8');
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { e.message = `${name}: ${e.message}`; throw e; } };

// a window with the page in it. site: 'https:' or 'file:' (whose pages share no BroadcastChannel and have the origin "null")
function page(net, {site = 'https:', search = '', store = new Map()} = {}) {
  const L = {}, origin = site === 'file:' ? 'null' : 'https://talks.example', w = {heard: [], store, origin, fire: (t, e) => (L[t] || []).forEach(f => f(e || {}))};
  const g = {location: {protocol: site, pathname: '/talk/deck.html', search, origin: site === 'file:' ? 'file://' : origin}, URLSearchParams, Uint8Array, Array, Object,
    crypto: {getRandomValues: a => require('crypto').randomFillSync(a)}, addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); },
    sessionStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)},
    MessageChannel: class { constructor() { const end = other => ({postMessage: d => this[other].onmessage && this[other].onmessage({data: JSON.parse(JSON.stringify(d))})}); this.port1 = end('port2'); this.port2 = end('port1'); }},
    BroadcastChannel: class { constructor(name) { this.name = name; this.site = site; net.push(this); }
      postMessage(d) { net.filter(c => c !== this && c.name === this.name && site !== 'file:' && c.site === site).forEach(c => c.onmessage({data: JSON.parse(JSON.stringify(d))})); }}};
  g.window = g.self = w; vm.runInNewContext(PAIR, g); w.pair = w.TeXCast.pair;
  w.take = (d, to, from, ports = []) => { if (to === '*' || to === origin) w.fire('message', {data: JSON.parse(JSON.stringify(d)), source: from, ports}); };
  // pairs it with another window (null: not known); a browser tells who sends, so here the sender is put in for each message
  w.join = (peer, build = 3) => { w.peer = peer; w.send = w.pair.link(build, () => w.peer && Object.assign(w.peer, {postMessage: (d, to, ports) => w.peer.take(d, to, w.unnamed ? null : w, ports)}), d => w.heard.push(d.type)); return w; };
  return w;
}
const pair = (net, o = {}) => { const s = page(net, o), p = page(net, {...o, search: '?presenter=' + s.pair.id}); s.join(p); p.join(s); return [s, p]; };
const flush = w => w.heard.splice(0).join(' ');

for (const site of ['https:', 'file:']) {
  test(site + ' a pair hears each other, each message once', () => {
    const [s, p] = pair([], {site}); s.send({type: 'state'}); p.send({type: 'hello'});
    assert.strictEqual(flush(p), 'state'); assert.strictEqual(flush(s), 'hello');
  });
  test(site + ' two copies of a deck are two pairs', () => {
    const net = [], [a, pa] = pair(net, {site}), [b, pb] = pair(net, {site}); assert.notStrictEqual(a.pair.id, b.pair.id);
    pa.send({type: 'cmd'}); a.send({type: 'state'}); assert.deepStrictEqual([flush(a), flush(pa), flush(b), flush(pb)], ['cmd', 'state', '', '']);
  });
  test(site + ' only messages of the pair are heard, whether or not a presenter window is open', () => {
    const net = [], [s, p] = pair(net, {site}), other = page(net, {site}), lone = page(net, {site}).join(null), right = {chan: `texcast-pair ${s.pair.id} 3`, from: 'presenter', type: 'cmd'};
    s.take(right, '*', other); assert.strictEqual(flush(s), '', 'another window than the paired one');
    for (const d of [null, 'cmd', {}, {type: 'cmd'}, {...right, chan: 'texcast-pair  3'}, {...right, from: 'deck'}, {...right, chan: right.chan.replace(/ 3$/, ' 4')}]) s.take(d, '*', p);
    assert.strictEqual(flush(s), '', 'no id, another build of the deck, or its own kind'); lone.take(right, '*', other); assert.strictEqual(flush(lone), '');
    s.take(right, '*', p); assert.strictEqual(flush(s), 'cmd');
  });
  test(site + ' after a reload the slides know their presenter window, and it them', () => {
    const net = [], [s, p] = pair(net, {site}); p.send({type: 'hello'}); s.fire('pagehide'); net.splice(net.findIndex(c => c.onmessage && c.name.includes(s.pair.id)), 1);
    const again = page(net, {site, store: s.store}).join(null); assert.strictEqual(again.pair.id, s.pair.id);
    again.fire('pagehide'); const twice = page(net, {site, store: s.store}).join(null); assert.strictEqual(twice.pair.id, s.pair.id, 'reloaded again before the presenter window has spoken');
    p.join(twice); p.send({type: 'hello'}); assert.strictEqual(flush(twice), 'hello'); assert.strictEqual(s.store.size, 0, 'the id is stored only while the page is away');
  });
}
test('reloaded slides answer a presenter window that the browser does not name', () => {
  const [s, p] = pair([], {site: 'file:'}), old = s.pair.id; p.send({type: 'hello'}); s.fire('pagehide'); const again = page([], {site: 'file:', store: s.store}).join(null);
  p.join(again); p.unnamed = true; p.send({type: 'hello'}); again.send({type: 'state'}); assert.deepStrictEqual([again.pair.id, flush(again), flush(p)], [old, 'hello', 'state']);
  p.send({type: 'hello'}); again.send({type: 'state'}); again.send({type: 'drag'}); assert.strictEqual(flush(p), 'state drag');
});
test('where the windows do not know each other, the site\'s channel joins them', () => {
  const net = [], [s, p] = pair(net), [t, q] = pair(net); s.peer = p.peer = null; p.send({type: 'cmd'}); s.send({type: 'state'});
  assert.deepStrictEqual([flush(s), flush(p), flush(t), flush(q)], ['cmd', 'state', '', '']);
});
test('a duplicated tab, and a deck that never had a presenter window, start with a new id', () => {
  const [s, p] = pair([]); p.send({type: 'hello'}); assert.notStrictEqual(page([], {store: new Map(s.store)}).pair.id, s.pair.id);
  const quiet = page([]); quiet.join(null); quiet.fire('pagehide'); assert.strictEqual(quiet.store.size, 0);
  s.fire('pagehide'); s.fire('pageshow', {persisted: true}); assert.strictEqual(s.store.size, 0, 'nor is it left behind when the page comes back as it was');
});
test('a presenter window opened by hand pairs with nothing', () => {
  const net = [], a = page(net, {search: '?presenter'}).join(null), b = page(net, {search: '?presenter='}).join(a), s = page(net).join(null);
  a.send({type: 'cmd'}); b.send({type: 'cmd'}); s.send({type: 'state'}); assert.deepStrictEqual([flush(a), flush(b), flush(s)], ['', '', '']);
});
test('messages are addressed to the deck\'s own site, and to anywhere only from a file', () => {
  assert.strictEqual(page([]).pair.to, 'https://talks.example'); assert.strictEqual(page([], {site: 'file:'}).pair.to, '*');
});
console.log(`${n} pairing tests passed.`);
