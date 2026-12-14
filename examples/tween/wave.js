/* wave.js: a made-up example component for TeXCast: a travelling wave.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   Parameters: phase (degrees), amplitude (0 to 1), colour (RRGGBB), label (text).
   Points for labels (\tcLabel): crest, the first crest from the left, in mm from the lower left, y up. */
TeXCast.component('wave', {
  svg(p, box) {
    const W = box.width, H = box.height, n = 120, amp = 0.4 * H * p.amplitude;
    let d = '';
    for (let i = 0; i <= n; i++) {
      const x = W * i / n, y = H / 2 - amp * Math.sin(2 * Math.PI * 2 * i / n + p.phase * Math.PI / 180);
      d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` +
      `<rect width="${W}" height="${H}" fill="#F4F6F8"/>` +
      `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#9AA4AE" stroke-width="0.3"/>` +
      `<path d="${d}" fill="none" stroke="${p.colour}" stroke-width="0.8"/>` +
      `<text x="3" y="6" font-family="sans-serif" font-size="4" fill="#3B4650">${p.label}</text></svg>`;
  },
  anchors(p, box) {
    const W = box.width, H = box.height, ph = (+p.phase || 0) * Math.PI / 180;
    // sin(4 pi u + phase) = 1 at u = (pi/2 - phase + 2 pi k) / (4 pi): the first one past 5% of the width
    let u = (Math.PI / 2 - ph) / (4 * Math.PI);
    u -= Math.floor(u * 2) / 2;                       // crests come every half width
    if (u < 0.05) u += 0.5;
    return {crest: [W * u, H / 2 + 0.4 * H * (+p.amplitude || 0)]};
  }
});
