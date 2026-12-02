// Home page, following Bua's sketch:
// 1. Loading screen: popcorn bucket fills to show progress.
// 2. Scroll: a flame-like wash rises out of the hero, then the top 6 trailer cards spin up a film-strip spine.
// 3. The cards combine into a YouTube-style grid with search, ranking chips and a Next arrow.
// Live rows come from ../api/top-trailers.php. If that can't be reached, labelled sample cards show instead.
(function () {
  const TOP = 6;
  const $ = id => document.getElementById(id);
  const wrap = $('spiral'), stage = $('spiral-stage');
  if (!wrap || !stage) return;
  const intro = $('spiral-intro'), gridTitle = $('spiral-grid-title');
  const spine = stage.querySelector('.spine');
  const sourceNote = $('spiral-source');
  const wash = $('flame-wash');
  const hero = document.querySelector('.hero');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // SAMPLE ONLY: invented numbers, shown when the database feed isn't reachable.
  const SAMPLE = [
    { title: 'Sample trailer A', views: 412000, likes: 21000, comment_count: 1900 },
    { title: 'Sample trailer B', views: 188000, likes: 15600, comment_count: 1700 },
    { title: 'Sample trailer C', views: 96000, likes: 9800, comment_count: 1100 },
    { title: 'Sample trailer D', views: 530000, likes: 48000, comment_count: 5200 },
    { title: 'Sample trailer E', views: 260000, likes: 14000, comment_count: 1500 },
    { title: 'Sample trailer F', views: 140000, likes: 9800, comment_count: 700 }
  ];

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);

  // ---------- 1. Loading screen: popcorn falls into a 3D striped box ----------
  const loader = $('loader'), pctText = $('loader-pct');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const KERNEL = 'M-6 2c-3-1-3-5 0-6 0-3 4-5 6-3 2-3 6-2 6 1 3 0 4 4 2 6 1 3-2 5-4 4-2 2-5 2-6 0-3 1-5-1-4-2z';
  let shown = 0, target = 0, loaded = false;
  const started = performance.now();
  const MIN_MS = 2200, MAX_MS = 3600;   // long enough to watch a few kernels land, never longer than ~3.6s
  function setTarget(p) { target = Math.max(target, p); }

  // Box geometry (isometric, slightly tapered): rim corners and base corners.
  const rim = { l: [70, 110], f: [110, 128], r: [150, 110] };
  const base = { l: [78, 186], f: [110, 202], r: [142, 186] };
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  function stripes(group, top0, top1, bot0, bot1, n) {
    // Alternate red and white vertical stripes across one face.
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n;
      const pts = [mix(top0, top1, a), mix(top0, top1, b), mix(bot0, bot1, b), mix(bot0, bot1, a)];
      const poly = document.createElementNS(SVGNS, 'polygon');
      poly.setAttribute('points', pts.map(p => p.join(',')).join(' '));
      poly.setAttribute('class', i % 2 ? 'pop-white' : 'pop-red');
      group.append(poly);
    }
  }
  function kernel(x, y, scale, rot) {
    const k = document.createElementNS(SVGNS, 'path');
    k.setAttribute('d', KERNEL);
    k.setAttribute('class', 'pop-kernel');
    k.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${scale})`);
    return k;
  }

  const pile = $('pop-pile'), fall = $('pop-fall');
  const drops = [], slots = [];
  let landed = 0;
  if (loader) {
    stripes($('pop-left'), rim.l, rim.f, base.l, base.f, 7);
    stripes($('pop-right'), rim.f, rim.r, base.f, base.r, 7);
    // Pile slots, bottom row first: each falling kernel lands in the next slot and stays there,
    // so the mound builds up over the rim of the box.
    const rowsSpec = [[118, 64, 7], [110, 54, 6], [102, 42, 5], [94, 30, 4], [87, 18, 3], [81, 6, 2], [76, 0, 1]];
    rowsSpec.forEach(([y, half, n]) => {
      for (let i = 0; i < n; i++) {
        const x = 110 + (n === 1 ? 0 : -half / 2 + (half / (n - 1)) * i) + (Math.random() - 0.5) * 4;
        slots.push([x, y + (Math.random() - 0.5) * 3]);
      }
    });
  }
  function spawnDrop(now) {
    // A narrow column pouring from above the screen, like a stream into the box.
    const x = 110 + (Math.random() - 0.5) * 16;
    const size = 0.8 + Math.random() * 0.9;
    const el = kernel(x, FALL_FROM, size, 0);
    fall.append(el);
    const slot = slots[Math.min(landed + drops.length, slots.length - 1)];
    drops.push({ el, x, size, slot, born: now, spin: (Math.random() - 0.5) * 400, dur: 700 + Math.random() * 300 });
  }
  let nextDrop = 0;
  const FALL_FROM = -260;   // starts well above the box, off the top of the panel

  function finishLoader() {
    if (!loader || loader.classList.contains('is-done')) return;
    pctText.textContent = '100';
    loader.classList.add('is-done');
    loader.setAttribute('aria-busy', 'false');
    setTimeout(() => loader.remove(), 600);
  }
  function tickLoader(now) {
    if (!loader.isConnected || loader.classList.contains('is-done')) return;
    const t = now - started;
    shown = Math.max(shown, Math.min(t / MIN_MS, 1) * Math.max(target, 60) * 0.97);
    pctText.textContent = Math.round(shown);
    // Drop kernels at the pace of loading, so the pile is full when loading is.
    const wanted = Math.round(shown / 100 * slots.length);
    if (now > nextDrop && landed + drops.length < Math.max(wanted + 2, 3) && landed + drops.length < slots.length) {
      spawnDrop(now); nextDrop = now + 50 + Math.random() * 60;
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], p = Math.min((now - d.born) / d.dur, 1);
      const [sx, sy] = d.slot;
      const y = FALL_FROM + (sy - FALL_FROM) * p;      // steady pour, like the reference
      const x = d.x + (sx - d.x) * Math.max(0, (p - 0.75) / 0.25);   // drifts onto its spot at the end
      d.el.setAttribute('transform', `translate(${x} ${y}) rotate(${d.spin * p}) scale(${d.size})`);
      if (p >= 1) { pile.append(d.el); drops.splice(i, 1); landed++; }   // it stays on the pile
    }
    // Finish once loading is done and the pile is (nearly) built, or at the time limit.
    if ((loaded && t > MIN_MS && landed >= slots.length - 2) || t > MAX_MS) return finishLoader();
    requestAnimationFrame(tickLoader);
  }
  if (loader) {
    if (reduceMotion.matches) { loader.remove(); }
    else {
      loader.setAttribute('aria-busy', 'true');
      document.fonts && document.fonts.ready.then(() => setTarget(40));
      window.addEventListener('load', () => setTarget(70));
      setTimeout(finishLoader, MAX_MS + 200);   // safety net, even if animation frames are paused
      requestAnimationFrame(tickLoader);
    }
  }

  // ---------- 2. Cards ----------
  let rows = [], cards = [], sortKey = 'eng', order = [];

  function popcornBadge(n) {
    return `<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M14 46c-8 0-12-7-9-13-6-4-4-14 4-15 0-8 9-12 15-7 4-7 15-7 19 0 6-5 15-1 15 7 8 1 10 11 4 15 3 6-1 13-9 13z"/></svg><span>${n}</span>`;
  }

  function build(data, isSample) {
    rows = data.map(r => {
      const views = +r.views, likes = +r.likes, comments = +r.comment_count;
      return { ...r, views, likes, comments, eng: views ? (likes + comments) / views : 0 };
    }).sort((a, b) => b.eng - a.eng).slice(0, TOP);

    const topEng = rows[0] ? rows[0].eng : 1;
    cards.forEach(c => c.remove());
    cards = rows.map(t => {
      const el = document.createElement('article');
      el.className = 'glass-card';
      el.innerHTML = `<div class="pop-rank"></div><div class="glass-thumb"></div>
        <div class="glass-info"><h3></h3>
        <p class="glass-stats"><span><strong></strong> engagement</span><span><strong></strong> views</span></p>
        <div class="glass-bar"><span></span></div></div>`;
      if (t.video_id && /^[\w-]{6,20}$/.test(t.video_id)) {
        const img = document.createElement('img');
        img.src = 'https://i.ytimg.com/vi/' + t.video_id + '/hqdefault.jpg';
        img.alt = '';
        el.querySelector('.glass-thumb').append(img);
      }
      el.querySelector('h3').textContent = t.title;   // database text stays plain text
      const s = el.querySelectorAll('.glass-stats strong');
      s[0].textContent = (t.eng * 100).toFixed(1) + '%';
      s[1].textContent = fmt(t.views);
      el.querySelector('.glass-bar span').style.width = Math.round(t.eng / topEng * 100) + '%';
      stage.append(el);
      return el;
    });

    sourceNote.textContent = isSample
      ? 'Sample data: the database feed isn’t reachable from here, so these numbers are invented.'
      : 'Engagement = (likes + comments) ÷ views. Trailers with 1M+ views from our YouTube trending dataset.';
    wrap.classList.toggle('is-sample', isSample);
    setTarget(100);
    loaded = true;
        sortBy('eng');
  }

  // Ranking chips: re-rank the six cards. The popcorn badges renumber and the cards glide to their new spots.
  function sortBy(key) {
    sortKey = key;
    order = rows.map((r, i) => i).sort((a, b) => rows[b][key] - rows[a][key]);
    order.forEach((cardIndex, rank) => {
      cards[cardIndex].querySelector('.pop-rank').innerHTML = popcornBadge(rank + 1);
      cards[cardIndex].dataset.rank = rank;
    });
    document.querySelectorAll('.sort-chips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === key)));
    onScroll();
  }
  document.querySelectorAll('.sort-chips button').forEach(b => b.addEventListener('click', () => sortBy(b.dataset.sort)));

  // Grid search hands off to the dataset search further down the page.
  const gridSearch = $('grid-search');
  if (gridSearch) gridSearch.addEventListener('submit', e => {
    e.preventDefault();
    const q = $('grid-query').value.trim();
    const main = $('search-query');
    if (!main) return;
    main.value = q;
    document.querySelector('.search-band').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    $('search-form').requestSubmit();
  });

  // ---------- 3. Scroll: spiral, then grid ----------
  function layout(p) {
    const N = cards.length;
    if (!N) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    const narrow = W < 700;
    const cols = narrow ? 2 : 3;
    const nrows = Math.ceil(N / cols);
    const gap = narrow ? 14 : 24;
    const headerH = document.querySelector('.site-header')?.offsetHeight || 0;   // glass nav floats over the stage
    document.documentElement.style.setProperty('--header-h', headerH + 'px');
    const headRoom = (narrow ? 272 : 250) + headerH - 16;      // nav, heading, search bar, chips
    const footRoom = narrow ? 72 : 76;        // Next arrow
    const infoH = narrow ? 76 : 84;
    const cardW = Math.min(300, (W * 0.9 - gap * (cols - 1)) / cols,
      ((H - headRoom - footRoom - gap * (nrows - 1)) / nrows - infoH) / 0.5625);
    const cardH = cardW * 0.5625 + infoH;
    const R = Math.min(W * 0.62, 900);
    const bigW = Math.min(W * 0.44, 520, W - 64), bigH = bigW * 0.5625 + infoH;
    const spin = ease(clamp(p / 0.6));
    const tt = reduceMotion.matches ? 1 : ease(clamp((p - 0.6) / 0.4));
    const cx = W / 2, cy = H / 2;
    const gridTop = headRoom + (H - headRoom - footRoom - (nrows * cardH + (nrows - 1) * gap)) / 2;

    intro.style.opacity = 1 - tt;
    spine.style.opacity = 1 - tt;
    gridTitle.style.opacity = tt;
    gridTitle.style.visibility = tt > 0.05 ? 'visible' : 'hidden';
    const isGrid = tt > 0.98;
    wrap.classList.toggle('is-grid', isGrid);

    cards.forEach((el, i) => {
      const rank = +el.dataset.rank;
      const ang = (rank / N) * Math.PI * 2 - spin * Math.PI * 2;
      const c = Math.cos(ang), s = Math.sin(ang);
      const depth = (c + 1) / 2;
      const frac = ((rank / N) - spin + 1.5) % 1;         // #1 starts at the front and cards rise as you scroll
      const edge = clamp(Math.min(frac, 1 - frac) * 5);
      const xr = s * R, yr = (frac - 0.5) * H * 0.85;
      const sr = lerp(0.7, 1, depth), or = lerp(0.45, 1, depth) * edge;

      const col = rank % cols, row = Math.floor(rank / cols);
      const gx = (col - (cols - 1) / 2) * (cardW + gap);
      const gy = gridTop + row * (cardH + gap) + cardH / 2 - cy;

      const x = lerp(xr, gx, tt), y = lerp(yr, gy, tt);
      const scale = lerp(sr, 1, tt), opacity = lerp(or, 1, tt);
      const ry = (1 - tt) * (-s * 30);
      const w = lerp(bigW, cardW, tt), h = lerp(bigH, cardH, tt);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.transform = `translate(${cx + x - w / 2}px, ${cy + y - h / 2}px) rotateY(${ry}deg) scale(${scale})`;
      el.style.opacity = opacity;
      el.style.zIndex = isGrid ? 10 : Math.round(depth * 100);
    });
  }

  function onScroll() {
    // Flame wash: rises out of the hero as you start scrolling.
    if (wash && hero) {
      const hp = clamp(-hero.getBoundingClientRect().top / (hero.offsetHeight * 0.8));
      wash.style.transform = `translateY(${(1 - hp) * 60}%)`;
      wash.style.opacity = 0.25 + hp * 0.45;
    }
    const r = wrap.getBoundingClientRect();
    const range = wrap.offsetHeight - stage.offsetHeight;
    layout(range > 0 ? clamp(-r.top / range) : 1);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  new ResizeObserver(onScroll).observe(stage);
  reduceMotion.addEventListener('change', onScroll);

  fetch('../api/top-trailers.php?limit=' + TOP)
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(d => Array.isArray(d) && d.length ? build(d, false) : build(SAMPLE, true))
    .catch(() => build(SAMPLE, true));
})();
