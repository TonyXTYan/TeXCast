/* bands.js: a made-up example backdrop for TeXCast: soft diagonal bands.
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   Parameters: shift (mm), hue (RRGGBB). */
TeXCast.component('bands', {
  svg(p, box) {
    const W = box.width, H = box.height;
    let bands = '';
    for (let i = -6; i < 12; i++) {
      const x = i * 24 + (p.shift % 48);
      bands += `<path d="M${x} ${H}L${x + 12} ${H}L${x + 12 + H} 0L${x + H} 0Z" fill="${p.hue}" opacity="0.08"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` +
      `<rect width="${W}" height="${H}" fill="#FFFFFF"/>${bands}</svg>`;
  }
});
