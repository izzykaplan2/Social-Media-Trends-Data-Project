// Draws the loader's popcorn box: an isometric carton with soft, fluted red stripes,
// a scalloped rim, striped inside walls and a scalloped long shadow.
// Returns SVG markup strings so the same drawing is used on the site and in Figma.
window.emberPopBox = function emberPopBox() {
  const rim = { l: [70, 110], f: [110, 128], r: [150, 110], b: [110, 92] };
  const base = { l: [78, 186], f: [110, 202], r: [142, 186] };
  const DEPTH = 34;   // how far the inside walls show before the front walls hide them
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const down = (p, d) => [p[0], p[1] + d];
  const pt = p => p[0].toFixed(1) + ' ' + p[1].toFixed(1);

  // One rounded red bar inside a face slice; the top bulges up past the rim to make the scallop.
  function bar(top0, top1, bot0, bot1, t0, t1, bulge) {
    const w = t1 - t0, a = t0 + w * 0.2, b = t1 - w * 0.2;   // leaves a clear white stripe between bars
    const P1 = mix(top0, top1, a), P2 = mix(top0, top1, b);
    const Q1 = mix(bot0, bot1, a), Q2 = mix(bot0, bot1, b);
    const topMid = mix(P1, P2, 0.5), botMid = mix(Q1, Q2, 0.5);
    return `M${pt(Q1)} L${pt(P1)} Q${pt([topMid[0], topMid[1] - bulge * 2])} ${pt(P2)} L${pt(Q2)} Q${pt([botMid[0], botMid[1] + 2.5])} ${pt(Q1)} Z`;
  }
  // A white face with its own small scallops between the red bars, then the bars on top.
  function face(top0, top1, bot0, bot1, n, shade, bulge) {
    const red = shade === 'front' ? '#C8412F' : shade === 'side' ? '#A9362A' : '#7E2A22';
    const white = shade === 'front' ? '#FBF4EC' : shade === 'side' ? '#E3D6CC' : '#B9A79D';
    const line = shade === 'back' ? '#5E1F19' : '#8A2C23';
    let whiteTop = `M${pt(bot0)} L${pt(top0)}`;
    for (let i = 0; i < n; i++) {
      const s = mix(top0, top1, (i + 1) / n), m = mix(top0, top1, (i + 0.5) / n);
      whiteTop += ` Q${pt([m[0], m[1] - bulge])} ${pt(s)}`;
    }
    whiteTop += ` L${pt(bot1)} Z`;
    let out = `<path d="${whiteTop}" fill="${white}" stroke="${line}" stroke-width="1" stroke-linejoin="round"/>`;
    for (let i = 0; i < n; i++) {
      out += `<path d="${bar(top0, top1, bot0, bot1, i / n, (i + 1) / n, bulge)}" fill="${red}" stroke="${line}" stroke-width="0.8" stroke-linejoin="round"/>`;
    }
    return out;
  }

  const N = 8;
  const back =
    `<path d="M${pt(rim.l)} L${pt(rim.b)} L${pt(rim.r)} L${pt(rim.f)} Z" fill="#3A1512"/>` +
    // Inside walls follow the taper of the outer edges so they never poke out past the sides.
    face(rim.l, rim.b, mix(rim.l, base.l, DEPTH / 76), down(rim.b, DEPTH), N, 'back', 2.2) +
    face(rim.b, rim.r, down(rim.b, DEPTH), mix(rim.r, base.r, DEPTH / 76), N, 'back', 2.2);
  const front =
    face(rim.l, rim.f, base.l, base.f, N, 'front', 3) +
    face(rim.f, rim.r, base.f, base.r, N, 'side', 3);

  // Long shadow with a scalloped far edge, falling to the bottom right.
  const s0 = base.f, s1 = base.r, s2 = [206, 222], s3 = [174, 238];
  let sh = `M${pt(s0)} L${pt(s1)} L${pt(s2)}`;
  for (let i = 0; i < 6; i++) {
    const p = mix(s2, s3, (i + 1) / 6), m = mix(s2, s3, (i + 0.5) / 6);
    sh += ` Q${pt([m[0] + 3, m[1] + 4])} ${pt(p)}`;
  }
  sh += ' Z';
  const shadow = `<path d="${sh}" fill="black" fill-opacity="0.45"/>`;
  return { back, front, shadow };
};
