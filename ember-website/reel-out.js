// Film ribbon between the top 6 and Predict, shaped like Bua's reference photo:
// thin and far off at the left, one curl, then a wide sweep up to the right.
// Drawn as consecutive film pieces so later pieces sit on top where the curl crosses itself.
(function () {
  const svg = document.getElementById('film-wave');
  if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';

  // Centre line through these points (Catmull-Rom). The middle points make the curl.
  const P = [[-30, 400], [120, 372], [250, 340], [345, 285], [365, 215], [315, 170], [255, 195], [250, 265], [310, 318],
             [440, 330], [620, 290], [820, 215], [1050, 130], [1280, 70], [1490, 35]];
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      pts.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  function at(s) {   // point and unit normal at arc length s
    let i = 1; while (i < len.length - 1 && len[i] < s) i++;
    const a = pts[i - 1], b = pts[i], f = (s - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return { x: a[0] + dx * f, y: a[1] + dy * f, nx: -dy / d, ny: dx / d };
  }
  const half = s => 8 + 68 * Math.pow(s / total, 1.6);   // half-width: thin far away, wide up close
  const poly = (cls, ps) => { const e = document.createElementNS(NS, 'polygon'); e.setAttribute('class', cls); e.setAttribute('points', ps.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')); svg.appendChild(e); };
  const off = (q, k) => [q.x + q.nx * k, q.y + q.ny * k];

  let s = 0, n = 0;
  while (s < total) {
    const w = half(s), ds = Math.max(3.5, w * 0.5), s2 = Math.min(total, s + ds);
    const a = at(s), b = at(Math.min(total, s2 + 0.6)), wb = half(s2);
    poly('fw-piece', [off(a, w), off(b, wb), off(b, -wb), off(a, -w)]);
    poly('fw-frame', [off(a, w * 0.7), off(b, wb * 0.7), off(b, -wb * 0.7), off(a, -w * 0.7)]);
    // one sprocket hole on each edge per piece
    const m = at((s + s2) / 2), hw = half((s + s2) / 2), hs = ds * 0.28, tx = -m.ny, ty = m.nx;
    for (const side of [1, -1]) {
      const c = off(m, side * hw * 0.85), r = hw * 0.07;
      poly('fw-hole', [[c[0] - tx * hs - m.nx * r, c[1] - ty * hs - m.ny * r], [c[0] + tx * hs - m.nx * r, c[1] + ty * hs - m.ny * r],
                       [c[0] + tx * hs + m.nx * r, c[1] + ty * hs + m.ny * r], [c[0] - tx * hs + m.nx * r, c[1] - ty * hs + m.ny * r]]);
    }
    if (n % 4 === 0) { const l = document.createElementNS(NS, 'line'); const p1 = off(a, w * 0.7), p2 = off(a, -w * 0.7);
      l.setAttribute('class', 'fw-cut'); l.setAttribute('x1', p1[0]); l.setAttribute('y1', p1[1]); l.setAttribute('x2', p2[0]); l.setAttribute('y2', p2[1]); svg.appendChild(l); }
    s = s2; n++;
  }

  // Gentle drift with scroll: the whole ribbon eases a little to the left and lifts slightly.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function update() {
    const r = svg.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height))) - 0.5;
    svg.style.transform = `translate(${(-p * 60).toFixed(1)}px, ${(-p * 24).toFixed(1)}px) rotate(${(-p * 2).toFixed(2)}deg)`;
  }
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }, { passive: true });
  update();
})();
