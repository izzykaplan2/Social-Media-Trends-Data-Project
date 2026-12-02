// Home page spiral: the top 6 trailers wind up a film-strip spine as you scroll,
// then settle into a grid. Live rows come from ../api/top-trailers.php.
// If the API can't be reached (e.g. opened from disk or GitHub Pages), labelled sample cards show instead.
(function () {
  const TOP = 6;
  const wrap = document.getElementById('spiral');
  const stage = document.getElementById('spiral-stage');
  if (!wrap || !stage) return;
  const intro = document.getElementById('spiral-intro');
  const gridTitle = document.getElementById('spiral-grid-title');
  const spine = stage.querySelector('.spine');
  const sourceNote = document.getElementById('spiral-source');

  // SAMPLE ONLY: invented numbers, shown when the database feed isn't reachable.
  const SAMPLE = [
    { title: 'Sample trailer A', channel_title: 'Sample studio', views: 412000, likes: 21000, comment_count: 1900 },
    { title: 'Sample trailer B', channel_title: 'Sample studio', views: 188000, likes: 15600, comment_count: 1700 },
    { title: 'Sample trailer C', channel_title: 'Sample studio', views: 96000, likes: 9800, comment_count: 1100 },
    { title: 'Sample trailer D', channel_title: 'Sample studio', views: 530000, likes: 48000, comment_count: 5200 },
    { title: 'Sample trailer E', channel_title: 'Sample studio', views: 260000, likes: 14000, comment_count: 1500 },
    { title: 'Sample trailer F', channel_title: 'Sample studio', views: 140000, likes: 9800, comment_count: 700 }
  ];

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let cards = [];

  function build(rows, isSample) {
    rows = rows.map(r => {
      const views = +r.views, likes = +r.likes, comments = +r.comment_count;
      return { ...r, views, likes, comments, eng: views ? (likes + comments) / views : 0 };
    }).sort((a, b) => b.eng - a.eng).slice(0, TOP);

    const top = rows[0] ? rows[0].eng : 1;
    cards.forEach(c => c.remove());
    cards = rows.map((t, i) => {
      const el = document.createElement('article');
      el.className = 'glass-card';
      const thumb = document.createElement('div');
      thumb.className = 'glass-thumb';
      if (t.video_id && /^[\w-]{6,20}$/.test(t.video_id)) {
        const img = document.createElement('img');
        img.src = 'https://i.ytimg.com/vi/' + t.video_id + '/hqdefault.jpg';
        img.alt = '';
        img.loading = 'lazy';
        thumb.append(img);
      }
      const rank = document.createElement('span');
      rank.className = 'glass-rank';
      rank.textContent = '#' + (i + 1);
      thumb.append(rank);

      const info = document.createElement('div');
      info.className = 'glass-info';
      const h = document.createElement('h3');
      h.textContent = t.title;           // textContent keeps database text as plain text
      const stats = document.createElement('p');
      stats.className = 'glass-stats';
      stats.innerHTML = '<span><strong></strong> engagement</span><span><strong></strong> views</span>';
      stats.querySelectorAll('strong')[0].textContent = (t.eng * 100).toFixed(1) + '%';
      stats.querySelectorAll('strong')[1].textContent = fmt(t.views);
      const bar = document.createElement('div');
      bar.className = 'glass-bar';
      bar.innerHTML = '<span></span>';
      bar.firstChild.style.width = Math.round(t.eng / top * 100) + '%';
      info.append(h, stats, bar);

      el.append(thumb, info);
      stage.append(el);
      return el;
    });

    sourceNote.textContent = isSample
      ? 'Sample data: the database feed isn’t reachable from here, so these numbers are invented.'
      : 'Engagement = (likes + comments) ÷ views. Trailers with 1M+ views, from our YouTube trending dataset.';
    wrap.classList.toggle('is-sample', isSample);
    onScroll();
  }

  // Scroll phases: 0 → 0.6 the cards spiral up the spine; 0.6 → 1 they glide into the grid.
  function layout(p) {
    const N = cards.length;
    if (!N) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    const cols = W < 700 ? 2 : 3;
    const rows = Math.ceil(N / cols);
    const gap = W < 700 ? 12 : 20;
    const headRoom = W < 700 ? 110 : 140;
    // Grid card size: fit the columns across, and fit the rows into the space under the heading.
    const cardW = Math.min(300, (W * 0.92 - gap * (cols - 1)) / cols,
      ((H - headRoom - 24 - gap * (rows - 1)) / rows - 92) / 0.5625);
    const cardH = cardW * 0.5625 + 92;
    const R = Math.min(W * 0.62, 900);
    const bigW = Math.min(W * 0.44, 560, W - 48), bigH = bigW * 0.5625 + 92;
    const spin = ease(clamp(p / 0.6));
    const tt = reduceMotion.matches ? 1 : ease(clamp((p - 0.6) / 0.4));
    const cx = W / 2, cy = H / 2;

    intro.style.opacity = 1 - tt;
    spine.style.opacity = 1 - tt;
    gridTitle.style.opacity = tt;
    wrap.classList.toggle('is-grid', tt > 0.98);

    cards.forEach((el, i) => {
      const ang = (i / N) * Math.PI * 2 - spin * Math.PI * 2;
      const c = Math.cos(ang), s = Math.sin(ang);
      const depth = (c + 1) / 2;                       // 0 = back of the spiral, 1 = front
      const frac = ((i / N) - spin + 1.5) % 1;         // cards rise up the spine as you scroll down
      const edge = clamp(Math.min(frac, 1 - frac) * 5); // fade at the ends so cards don't pop
      const xr = s * R, yr = (frac - 0.5) * H * 0.85;
      const sr = lerp(0.7, 1, depth), or = lerp(0.45, 1, depth) * edge;

      const col = i % cols, row = Math.floor(i / cols);
      const gx = (col - (cols - 1) / 2) * (cardW + gap);
      const gy = (row - (rows - 1) / 2) * (cardH + gap) + headRoom / 2;

      const x = lerp(xr, gx, tt), y = lerp(yr, gy, tt);
      const scale = lerp(sr, 1, tt), opacity = lerp(or, 1, tt);
      const ry = (1 - tt) * (-s * 30);
      const w = lerp(bigW, cardW, tt), h = lerp(bigH, cardH, tt);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.transform = `translate(${cx + x - w / 2}px, ${cy + y - h / 2}px) rotateY(${ry}deg) scale(${scale})`;
      el.style.opacity = opacity;
      el.style.zIndex = Math.round(depth * 100);
    });
  }

  function onScroll() {
    const r = wrap.getBoundingClientRect();
    const range = wrap.offsetHeight - stage.offsetHeight;
    layout(range > 0 ? clamp(-r.top / range) : 1);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  reduceMotion.addEventListener('change', onScroll);

  fetch('../api/top-trailers.php?limit=' + TOP)
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(rows => Array.isArray(rows) && rows.length ? build(rows, false) : build(SAMPLE, true))
    .catch(() => build(SAMPLE, true));
})();
