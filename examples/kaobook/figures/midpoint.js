/* Displacement at the midpoint. Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
TeXCast.component('midpoint', {
  svg({distance}) {
    const x = d => 41 - 12*d, y = d => 25 - 20*Math.exp(-d*d);
    const curve = Array.from({length:121}, (_, i) => {
      const d = (120-i)/40;
      return x(d).toFixed(2) + ',' + y(d).toFixed(2);
    });
    const tick = (x,y,label) => '<text x="'+x+'" y="'+y+'">'+label+'</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="46mm" height="32mm" viewBox="0 0 46 32" font-size="3.2" text-anchor="middle" font-family="serif" fill="#192e46">'+
      '<rect width="46" height="32" fill="white"/>'+
      '<path d="M5 5H41V25H5V5 M5 15H41 M17 5V25 M29 5V25" fill="none" stroke="#c4d6d6" stroke-width=".18"/>'+
      '<polyline stroke-width=".6" stroke="#007d76" fill="none" points="'+curve.join(' ')+'"/>'+
      [0,1,2].map(v => tick(2.2,26-10*v,v)).join('')+
      [3,2,1,0].map(d => tick(x(d),29,d)).join('')+
      tick(23,29,'d')+tick(11,3.5,'u(0, d)')+
      '<circle cx="'+x(distance)+'" cy="'+y(distance)+'" r="1.35" fill="#ba5026" stroke="white" stroke-width=".3"/></svg>';
  }
});
