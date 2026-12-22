/* tween.js: how TeXCast moves a value from one key step to the next.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   Shared by the HTML player (in the browser) and by tools/html/stills.js (in Node), so a
   figure's PDF stills and its live HTML version come from the same numbers.

   A track is one value that changes over a slide's steps:
     {type, initial, keys: [{step, value, ease, duration}, ..]}   (keys sorted by step)
   The value holds at its latest key; it moves only on the step where its next key is
   reached. A slide's position p runs over its steps: p = 2 is step 2, p = 2.5 is halfway
   through the change from step 2 to step 3. The change into step s lasts D[s] seconds, the
   longest duration of any key on that step; a key with a shorter duration finishes early.

   Types:
     number  straight line between the values (also used for angles, in degrees)
     speed   a speed as a fraction of c; moves evenly in rapidity, so a boost turns steadily
     log     a positive number; moves evenly in its logarithm (distances, scales)
     color   six hex digits, RRGGBB; moves in the OKLab colour space
     discrete anything else (text, flags): switches when the change has finished
     switch   the same, but switches as soon as the change starts: for a value whose change the
              figure animates itself (a chart that morphs to another), or that should be seen at once
   Easings: linear, ease-in, ease-out, ease-in-out (default; cubic). */
(function (root) {
  'use strict';
  const EASES = {
    'linear': u => u,
    'ease-in': u => u * u * u,
    'ease-out': u => 1 - Math.pow(1 - u, 3),
    'ease-in-out': u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2,
  };
  const DEFAULT_EASE = 'ease-in-out', DEFAULT_DURATION = 1;
  function ease(name, u) {
    const f = EASES[name || DEFAULT_EASE];
    if (!f) throw new Error('TeXCast tween: unknown ease "' + name + '"');
    return f(Math.min(1, Math.max(0, u)));
  }
  // colours: sRGB hex <-> OKLab, Björn Ottosson's colour space and matrices, put in the public domain by its author
  // (https://bottosson.github.io/posts/oklab/)
  const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const gam = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  function hexToLab(h) {
    h = String(h).replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error('TeXCast tween: colour "' + h + '" is not six hex digits');
    const [r, g, b] = [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function labToHex([L, A, B]) {
    const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    const s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    return '#' + rgb.map(c => Math.round(255 * Math.min(1, Math.max(0, gam(c)))).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const clampSpeed = v => Math.max(-0.999999999, Math.min(0.999999999, v));
  function interp(type, a, b, u) {
    switch (type || 'number') {
      case 'number': case 'angle': return a + (b - a) * u;
      case 'speed': return Math.tanh(Math.atanh(clampSpeed(a)) + (Math.atanh(clampSpeed(b)) - Math.atanh(clampSpeed(a))) * u);
      case 'log':
        if (!(a > 0 && b > 0)) throw new Error('TeXCast tween: a log value must be positive');
        return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u);
      case 'color': {
        const x = hexToLab(a), y = hexToLab(b);
        return labToHex(x.map((v, i) => v + (y[i] - v) * u));
      }
      case 'discrete': return u < 1 ? a : b;
      case 'switch': return u > 0 ? b : a;
      default: throw new Error('TeXCast tween: unknown type "' + type + '"');
    }
  }
  // the colour form handed to draw functions: #RRGGBB
  const show = (type, v) => type === 'color' ? '#' + String(v).replace(/^#/, '').toUpperCase() : v;
  // D[s]: how long the change into step s lasts, from every track on the slide
  function durations(tracks) {
    const D = {};
    tracks.forEach(t => (t.keys || []).forEach(k => {
      const d = k.duration == null ? DEFAULT_DURATION : +k.duration;
      D[k.step] = Math.max(D[k.step] || 0, d);
    }));
    return D;
  }
  function at(track, p, D) {
    const keys = track.keys || [], type = track.type || 'number';
    const s = Math.floor(p + 1e-9), f = p - s;
    let v = track.initial;
    if (v == null && keys.length) v = keys[0].value;  // no starting value: the first key's
    for (const k of keys) if (k.step <= s) v = k.value;
    if (f > 1e-9) {
      const k = keys.find(k => k.step === s + 1);
      if (k) {
        const d = k.duration == null ? DEFAULT_DURATION : +k.duration, Ds = (D && D[s + 1]) || d;
        const local = d > 0 ? Math.min(1, f * Ds / d) : 1;
        return show(type, interp(type, v, k.value, type === 'discrete' || type === 'switch' ? local : ease(k.ease, local)));
      }
    }
    return show(type, v);
  }
  // every value of a set of named tracks at position p
  function values(tracks, p, D) {
    const out = {};
    for (const name in tracks) out[name] = at(tracks[name], p, D);
    return out;
  }
  const api = {ease, interp, durations, at, values, EASES, DEFAULT_EASE, DEFAULT_DURATION};
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TeXCastTween = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
