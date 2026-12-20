/* Bolso: gráficos SVG (anel, barras, área, progresso) */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const svg = U.svg;
  const Ch = (B.Charts = {});

  const niceMax = (v) => {
    if (v <= 0) return 100;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  };
  const short = (c) => (U.hide ? '' : Math.round(c / 100) >= 1000 ? Math.round(c / 100000) + ' k€' : Math.round(c / 100) + ' €');

  /* anel de categorias */
  Ch.donut = (rows, centerLabel, centerValue) => {
    const size = 168;
    const cx = size / 2;
    const r = 62;
    const sw = 24;
    const circ = 2 * Math.PI * r;
    const total = rows.reduce((a, x) => a + x.value, 0);
    const root = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, class: 'ch-donut', role: 'img', 'aria-label': 'Despesas por categoria' });
    root.appendChild(svg('circle', { cx: cx, cy: cx, r: r, fill: 'none', 'stroke-width': sw, class: 'ch-track' }));
    let off = 0;
    if (total > 0) {
      rows.forEach((row) => {
        const len = (row.value / total) * circ;
        const gap = rows.length > 1 ? Math.min(3, len * 0.4) : 0;
        root.appendChild(
          svg('circle', {
            cx: cx, cy: cx, r: r, fill: 'none', stroke: row.color, 'stroke-width': sw,
            'stroke-dasharray': Math.max(0.1, len - gap) + ' ' + (circ - Math.max(0.1, len - gap)),
            'stroke-dashoffset': -off,
            transform: 'rotate(-90 ' + cx + ' ' + cx + ')',
          })
        );
        off += len;
      });
    }
    root.appendChild(svg('text', { x: cx, y: cx - 6, 'text-anchor': 'middle', class: 'ch-label' }, centerLabel));
    root.appendChild(svg('text', { x: cx, y: cx + 16, 'text-anchor': 'middle', class: 'ch-value' }, centerValue));
    return root;
  };

  /* barras: receitas e despesas por mês */
  Ch.bars = (series, selectedMk) => {
    const W = 340;
    const H = 168;
    const padL = 38;
    const padR = 6;
    const top = 8;
    const base = H - 24;
    const max = niceMax(Math.max.apply(null, series.map((s) => Math.max(s.inc, s.exp)).concat([1])));
    const y = (v) => base - (v / max) * (base - top);
    const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ch-bars', role: 'img', 'aria-label': 'Receitas e despesas dos últimos meses' });
    [0, 0.5, 1].forEach((f) => {
      const yy = y(max * f);
      root.appendChild(svg('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, class: 'ch-grid' }));
      const lab = short(max * f);
      if (lab) root.appendChild(svg('text', { x: padL - 6, y: yy + 3.5, 'text-anchor': 'end', class: 'ch-axis' }, lab));
    });
    const gw = (W - padL - padR) / series.length;
    const bw = Math.min(14, gw * 0.3);
    series.forEach((s, i) => {
      const gx = padL + gw * i + gw / 2;
      const sel = s.mk === selectedMk;
      const grp = svg('g', { class: sel ? 'ch-sel' : 'ch-dim' });
      const hi = Math.max(0, base - y(s.inc));
      const he = Math.max(0, base - y(s.exp));
      grp.appendChild(svg('rect', { x: gx - bw - 1, y: base - hi, width: bw, height: hi, rx: 3, class: 'ch-inc' }));
      grp.appendChild(svg('rect', { x: gx + 1, y: base - he, width: bw, height: he, rx: 3, class: 'ch-exp' }));
      root.appendChild(grp);
      root.appendChild(svg('text', { x: gx, y: H - 7, 'text-anchor': 'middle', class: sel ? 'ch-axis ch-axis-sel' : 'ch-axis' }, U.monthShort(s.mk)));
    });
    return root;
  };

  /* área: evolução do saldo */
  Ch.area = (points, opts) => {
    opts = opts || {};
    const W = opts.w || 340;
    const H = opts.h || 130;
    const padL = opts.mini ? 2 : 6;
    const padR = opts.mini ? 2 : 6;
    const top = opts.mini ? 3 : 18;
    const bot = opts.mini ? 3 : 24;
    const vals = points.map((p) => p.bal);
    let min = Math.min.apply(null, vals);
    let max = Math.max.apply(null, vals);
    if (min === max) {
      min -= 100;
      max += 100;
    }
    const x = (i) => padL + (i / Math.max(1, points.length - 1)) * (W - padL - padR);
    const y = (v) => top + (1 - (v - min) / (max - min)) * (H - top - bot);
    const line = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.bal).toFixed(1)).join(' ');
    const area = line + ' L' + x(points.length - 1).toFixed(1) + ' ' + (H - bot) + ' L' + x(0).toFixed(1) + ' ' + (H - bot) + ' Z';
    const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: opts.mini ? 'ch-area ch-mini' : 'ch-area', role: 'img', 'aria-label': opts.label || 'Evolução do saldo' });
    if (!opts.mini) root.appendChild(svg('line', { x1: padL, x2: W - padR, y1: H - bot, y2: H - bot, class: 'ch-grid' }));
    root.appendChild(svg('path', { d: area, class: 'ch-area-fill' }));
    root.appendChild(svg('path', { d: line, fill: 'none', class: 'ch-area-line' }));
    const li = points.length - 1;
    root.appendChild(svg('circle', { cx: x(li), cy: y(points[li].bal), r: opts.mini ? 2.5 : 4, class: 'ch-dot' }));
    if (!opts.mini) {
      let imin = 0;
      let imax = 0;
      points.forEach((p, i) => {
        if (p.bal < points[imin].bal) imin = i;
        if (p.bal > points[imax].bal) imax = i;
      });
      const mark = (i, below) => {
        if (U.hide) return;
        const anchor = i < points.length * 0.2 ? 'start' : i > points.length * 0.8 ? 'end' : 'middle';
        const yy = y(points[i].bal);
        let ty = below ? yy + 14 : yy - 7;
        if (ty > H - bot - 4) ty = yy - 8; /* não pisar a linha das datas */
        if (ty < 11) ty = yy + 14;
        root.appendChild(svg('text', { x: x(i), y: ty, 'text-anchor': anchor, class: 'ch-axis' }, U.eurWhole(points[i].bal)));
      };
      if (imax !== imin) {
        mark(imax, false);
        mark(imin, true);
      } else mark(li, false);
      root.appendChild(svg('text', { x: padL, y: H - 7, class: 'ch-axis' }, U.dateShort(points[0].date)));
      root.appendChild(svg('text', { x: W - padR, y: H - 7, 'text-anchor': 'end', class: 'ch-axis' }, U.dateShort(points[li].date)));
    }
    return root;
  };

  /* anel de progresso (metas) */
  Ch.ring = (pct, text, done) => {
    const size = 64;
    const c = size / 2;
    const r = 26;
    const circ = 2 * Math.PI * r;
    const root = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, class: 'ch-ring', role: 'img', 'aria-label': Math.round(pct * 100) + '% concluído' });
    root.appendChild(svg('circle', { cx: c, cy: c, r: r, fill: 'none', 'stroke-width': 7, class: 'ch-track' }));
    if (pct > 0)
      root.appendChild(
        svg('circle', {
          cx: c, cy: c, r: r, fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round',
          'stroke-dasharray': circ * pct + ' ' + circ, transform: 'rotate(-90 ' + c + ' ' + c + ')',
          class: done ? 'ch-ring-done' : 'ch-ring-arc',
        })
      );
    root.appendChild(svg('text', { x: c, y: c + 4.5, 'text-anchor': 'middle', class: 'ch-ring-text' }, text));
    return root;
  };
})(window);
