TeXCast.scripts.fromAComponent = () => {};   // a component's file may define scripts too
TeXCast.component('dot', {
  svg: (p, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="${b.width}mm" height="${b.height}mm"><circle cx="10" cy="10" r="${10 * p.r}"/></svg>`,
  anchors: () => ({mid: [10, 10]}),
});
