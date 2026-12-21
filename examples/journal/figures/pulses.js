/* Opposing Gaussian pulses. Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
TeXCast.component('pulses', {
  svg({distance: d}) {
    const a = '#007d76', b = '#ba5026', ink = '#192e46';
    const x = u => 44 + 6 * u, y = v => 44 - 16 * v;
    const left = u => Math.exp(-((u + d) ** 2));
    const right = u => Math.exp(-((u - d) ** 2));
    function line(x1, y1, x2, y2, color, width = .17) {
      return '<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+
        '" stroke="'+color+'" stroke-width="'+width+'"/>';
    }
    function label(x, y, s, anchor = 'middle') {
      return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+s+'</text>';
    }
    function trace(fn, color, dash = '') {
      const points = Array.from({length: 241}, (_, i) => {
        const u = (i-120)/20;
        return x(u).toFixed(2)+','+y(fn(u)).toFixed(2);
      }).join(' ');
      return '<polyline points="'+points+'" stroke="'+color+'" stroke-width=".55" '+
        'stroke-dasharray="'+(dash || 'none')+'" fill="none"/>';
    }
    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="84mm" height="53mm" viewBox="0 0 84 53" font-size="3.1" font-family="serif" fill="'+ink+'">';
    s += '<rect width="84" height="53" fill="white"/>';
    for (const [i, color, name] of [[0,a,'Rightward'],[1,b,'Leftward'],[2,ink,'Total']]) {
      const pos = 8 + i*26;
      s += line(pos,5,pos+5,5,color,.65) + label(pos+6,6,name,'start');
    }
    for (const u of [-6,-4,-2,0,2,4,6]) {
      s += line(x(u),10,x(u),44,'#dbe4e5') + label(x(u),48,u);
    }
    for (const v of [0,1,2]) s += line(8,y(v),80,y(v),'#becbce')+label(5,y(v)+1,v);
    s += label(44,52,'Position in pulse widths');
    s += trace(u => left(u)+right(u),ink) + trace(left,a,'1.4 1') + trace(right,b,'.7 1.7');
    return s+'</svg>';
  }
});
