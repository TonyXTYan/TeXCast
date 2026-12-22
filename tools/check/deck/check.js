/* The figures of the browser check's deck (check.tex). Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   bar: a bar as long as its value, with a point for a label at its tip; bands: a backdrop; dial: drawn on a
   canvas by mount(), as larger figures are, and turned by a drag or by the device's tilt. */
TeXCast.component('bar', {
  svg: (p, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm">` +
    `<rect width="${b.width}" height="${b.height}" fill="#F4F6F8"/><rect class="value" y="10" width="${(b.width * p.value).toFixed(2)}" height="10" fill="#${String(p.colour).replace('#', '')}"/></svg>`,
  anchors: (p, b) => ({tip: [b.width * p.value, 20]})
});
TeXCast.component('bands', {
  svg(p, b) {
    let s = '';
    for (let i = -6; i < 12; i++) { const x = i * 24 + p.shift % 48; s += `<path d="M${x} ${b.height}h12l${b.height} -${b.height}h-12Z" fill="#2040C0" opacity="0.1"/>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm"><rect width="${b.width}" height="${b.height}" fill="#FFFFFF"/>${s}</svg>`;
  }
});
TeXCast.component('dial', {
  svg: (p, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" width="${b.width}mm" height="${b.height}mm"><circle cx="15" cy="15" r="14" fill="#109030"/><path d="M15 15V3" stroke="#FFFFFF" stroke-width="2"/></svg>`,
  mount(el, params) {
    const c = el.appendChild(document.createElement('canvas')), g = c.getContext('2d'); c.width = c.height = 300;
    let turn = +params.turn;
    const draw = () => {
      g.setTransform(10, 0, 0, 10, 150, 150); g.clearRect(-15, -15, 30, 30); g.fillStyle = '#109030'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill();
      g.rotate(turn * Math.PI / 180); g.fillStyle = '#FFFFFF'; g.fillRect(-1, -12, 2, 12); c.dataset.turn = turn.toFixed(1); };
    draw();
    return {update(p) { turn = +p.turn; draw(); }, destroy() {}, drag(d) { if (d.phase === 'move') { turn += 180 * d.dx; draw(); } },
      tilt(t) { c.dataset.tilt = t ? [t.alpha, t.beta, t.gamma].join() : ''; if (t && t.gamma != null) { turn = t.gamma; draw(); } }};
  }
});
