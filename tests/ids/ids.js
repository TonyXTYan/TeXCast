// A tile whose colour, size and place say which slide and step it belongs to (tests/ids.sh)
TeXCast.component('tile', (() => {
  const draw = (p, b) => `<rect width="${b.width}" height="${b.height}" fill="#fff"/><rect x="0" y="0" width="${+p.size}" height="${b.height}" fill="#${p.hue}"/>`;
  return {
    svg: (p, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm">${draw(p, b)}</svg>`,
    mount(el, p, b) {
      const born = (window.tiles = (window.tiles || 0) + 1), up = q => { el.innerHTML = `<svg viewBox="0 0 ${b.width} ${b.height}" width="100%" height="100%" data-born="${born}" data-hue="${q.hue}" data-size="${Math.round(q.size)}">${draw(q, b)}</svg>`; };
      up(p); return {update: up, destroy() {}, anchors: () => ({tip: [40, 20, 1]})}; },
    anchors: p => ({tip: [+p.size, 20, 1]})
  };
})());
TeXCast.component('disc', {svg: (p, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}mm" height="${b.height}mm"><circle cx="20" cy="10" r="${+p.size}" fill="#${p.hue}"/></svg>`});
