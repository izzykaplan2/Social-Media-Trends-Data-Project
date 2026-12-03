// Home page, following Bua's sketch:
// 1. Loading screen: popcorn bucket fills to show progress.
// 2. Scroll: an ember wash sweeps right to left from the hero to the trending page, then the top 6 trailer cards turn on a 3D ring
//    in front of a see-through film-reel ribbon (inspired by the ring gallery on photoyoshi.com).
// 3. The cards combine into a YouTube-style grid with search, ranking chips and a Next arrow.
// Live rows come from ../api/top-trailers.php. If that can't be reached, labelled sample cards show instead.
(function () {
  const TOP = 6;
  const $ = id => document.getElementById(id);
  const wrap = $('spiral'), stage = $('spiral-stage');
  if (!wrap || !stage) return;
  const intro = $('spiral-intro'), gridTitle = $('spiral-grid-title');
  const reel = stage.querySelector('.reel');
  let reelFrames = [];
  const sourceNote = $('spiral-source');
  const wipe = $('ember-wipe'), wipeBand = wipe && wipe.firstElementChild;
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
  let shown = 0, target = 0, loaded = false;
  const started = performance.now();
  const MIN_MS = 2200, MAX_MS = 3600;   // long enough to watch a few kernels land, never longer than ~3.6s
  function setTarget(p) { target = Math.max(target, p); }

  // Bua's popcorn artwork: 12 pieces in assets/popcorn, cut from her sheet.
  const POPCORN = Array.from({ length: 12 }, (_, i) => `assets/popcorn/kernel-${String(i + 1).padStart(2, '0')}.png`);
  POPCORN.forEach(src => { const im = new Image(); im.src = src; });   // warm the cache before they start falling
  function kernel(x, y, scale, rot) {
    const k = document.createElementNS(SVGNS, 'g');
    k.setAttribute('class', 'pop-kernel');
    const img = document.createElementNS(SVGNS, 'image');
    img.setAttribute('href', POPCORN[Math.floor(Math.random() * POPCORN.length)]);
    img.setAttribute('x', -11); img.setAttribute('y', -10);
    img.setAttribute('width', 22); img.setAttribute('height', 20);
    img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    k.append(img);
    k.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${scale})`);
    return k;
  }

  const pile = $('pop-pile'), fall = $('pop-fall');
  const drops = [], slots = [];
  let landed = 0;
  if (loader) {
    const box = window.emberPopBox();
    $('pop-shadow').innerHTML = box.shadow;
    $('pop-back').innerHTML = box.back;
    $('pop-front').innerHTML = box.front;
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
    const size = 0.7 + Math.random() * 0.6;
    const el = kernel(x, FALL_FROM, size, 0);
    fall.append(el);
    const slot = slots[Math.min(landed + drops.length, slots.length - 1)];
    drops.push({ el, x, size, slot, born: now, phase: Math.random() * 6, spin: (Math.random() - 0.5) * 720, dur: 700 + Math.random() * 300 });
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
      if (p < 1) {
        // Falling: a steady pour with a gentle side-to-side sway, drifting onto its spot at the end.
        const y = FALL_FROM + (sy - FALL_FROM) * p;
        const sway = Math.sin((now - d.born) / 90 + d.phase) * 2.5 * (1 - p);
        const x = d.x + sway + (sx - d.x) * Math.max(0, (p - 0.75) / 0.25);
        d.el.setAttribute('transform', `translate(${x} ${y}) rotate(${d.spin * p}) scale(${d.size})`);
      } else {
        // Landed: a small hop and squash, then it settles and stays on the pile.
        if (!d.landedAt) { d.landedAt = now; pile.append(d.el); }
        const q = Math.min((now - d.landedAt) / 320, 1);
        const hop = -5 * Math.sin(Math.PI * q) * (1 - q);
        const squash = 1 + 0.18 * Math.sin(Math.PI * Math.min(q * 2, 1)) * (1 - q);
        d.el.setAttribute('transform', `translate(${sx} ${sy + hop}) rotate(${d.spin + 8 * Math.sin(q * 6) * (1 - q)}) scale(${d.size * squash} ${d.size / squash})`);
        if (q >= 1) { drops.splice(i, 1); landed++; }
      }
    }
    // Finish once loading is done and the pile is (nearly) built, or at the time limit.
    if ((loaded && t > MIN_MS && landed >= slots.length - 2) || t > MAX_MS) return finishLoader();
    requestAnimationFrame(tickLoader);
  }
  let seenLoader = false;
  try { seenLoader = sessionStorage.getItem('ember-entered') === '1'; sessionStorage.setItem('ember-entered', '1'); } catch (e) {}
  if (loader) {
    if (reduceMotion.matches || seenLoader) { loader.remove(); }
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
    // Each rank gets its own piece of popcorn from the artwork, with the number on top.
    return `<img src="assets/popcorn/kernel-${String(n).padStart(2, '0')}.png" alt=""><span>${n}</span>`;
  }

  // Film-reel ribbon: a long, see-through strip of frames that flows around the ring behind the cards.
  const REEL_FRAMES = 20;
  function buildReel() {
    if (!reel) return;
    reel.textContent = '';
    reelFrames = [];
    for (let k = 0; k < REEL_FRAMES; k++) {
      const f = document.createElement('div');
      f.className = 'reel-frame';
      const t = rows[k % Math.max(1, rows.length)];
      if (t && t.video_id && /^[\w-]{6,20}$/.test(t.video_id)) {
        const img = document.createElement('img');
        img.src = 'https://i.ytimg.com/vi/' + t.video_id + '/mqdefault.jpg';
        img.alt = ''; img.loading = 'lazy';
        f.append(img);
      } else {
        f.style.setProperty('--hue', String(30 + (k * 37) % 80));
      }
      reel.append(f);
      reelFrames.push(f);
    }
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
      el.className = 'rank-card';
      el.innerHTML = `<div class="pop-rank"></div><div class="rank-thumb"></div>
        <div class="rank-info"><h3></h3>
        <p class="rank-stats"><span><strong></strong> engagement</span><span><strong></strong> views</span></p>
        <div class="rank-bar"><span></span></div></div>`;
      if (t.video_id && /^[\w-]{6,20}$/.test(t.video_id)) {
        const img = document.createElement('img');
        img.src = 'https://i.ytimg.com/vi/' + t.video_id + '/hqdefault.jpg';
        img.alt = '';
        el.querySelector('.rank-thumb').append(img);
      }
      el.querySelector('h3').textContent = t.title;   // database text stays plain text
      const s = el.querySelectorAll('.rank-stats strong');
      s[0].textContent = (t.eng * 100).toFixed(1) + '%';
      s[1].textContent = fmt(t.views);
      el.querySelector('.rank-bar span').style.width = Math.round(t.eng / topEng * 100) + '%';
      stage.append(el);
      return el;
    });

    buildReel();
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
    document.querySelectorAll('.sort-chips button, .side [data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === key)));
    onScroll();
  }
  document.querySelectorAll('.sort-chips button, .side [data-sort]').forEach(b => b.addEventListener('click', () => sortBy(b.dataset.sort)));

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
    const cols = narrow ? 1 : 3;          // phones: one-column list, like YouTube search results
    const nrows = Math.ceil(N / cols);
    const headerH = document.querySelector('.site-header')?.offsetHeight || 0;   // sticky nav sits over the stage
    document.documentElement.style.setProperty('--header-h', headerH + 'px');
    const tt = reduceMotion.matches ? 1 : ease(clamp((p - 0.6) / 0.4));
    // Sidebar opens by itself once the grid forms (like landing on YouTube's home page).
    const dock = window.emberSide ? window.emberSide.update(tt, W) : 0;
    const GW = W - dock;                         // width left for the grid
    const gap = narrow ? 8 : (GW > 1100 ? 80 : GW > 900 ? 48 : 32);   // Bua's Figma: 80px between cards at 1440
    const rowGap = narrow ? gap : Math.min(gap, 43);
    // Bua's Figma (1440): heading, search, chips, then the cards start 360px down with room for the note.
    const headRoom = narrow ? 272 + headerH - 16 : Math.min(360, 288 + headerH, H * 0.4);
    const footRoom = narrow ? 72 : 76;        // Next arrow
    const infoH = narrow ? 76 : 84;
    const cardW = Math.min(300, (GW * 0.92 - gap * (cols - 1)) / cols,
      ((H - headRoom - footRoom - rowGap * (nrows - 1)) / nrows - infoH) / 0.5625);
    let cardH = cardW * 0.5625 + infoH;
    // Phones: wide list rows (thumbnail left, info right) sized to fit all six under the search bar.
    const listW = W * 0.92, listH = Math.max(56, Math.min(100, (H - headRoom - footRoom - gap * (nrows - 1)) / nrows));
    const asList = narrow;
    if (asList) cardH = listH;
    const R = Math.min(W * (narrow ? 0.62 : 0.4), 640);   // ring radius
    const tilt = H * (narrow ? 0.06 : 0.1);                 // ring seen from a little above: the far side sits higher
    const bigW = Math.min(W * (narrow ? 0.5 : 0.3), 440, W - 64), bigH = bigW * 0.5625 + infoH;
    const spin = ease(clamp(p / 0.6));
    // Sidebar docks on wide screens once the grid forms, like YouTube's home page.
    const cx = (W + dock * tt) / 2, cy = H / 2;
    const gridTop = narrow ? headRoom + (H - headRoom - footRoom - (nrows * cardH + (nrows - 1) * gap)) / 2 : headRoom;

    intro.style.opacity = 1 - tt;
    // Ribbon: frames ride a slightly larger ring, drifting a bit faster than the cards, with a slow wave.
    if (reelFrames.length) {
      const Rr = R * 1.05, F = reelFrames.length;
      const fw = 2 * Rr * Math.sin(Math.PI / F) + 1, fh = fw * 0.8;
      reel.style.opacity = 1 - tt;
      reel.style.visibility = tt > 0.98 ? 'hidden' : 'visible';
      reelFrames.forEach((f, k) => {
        const a = (k / F) * Math.PI * 2 - spin * Math.PI * 2.6 + 0.3;
        const c = Math.cos(a), sn = Math.sin(a);
        const y = cy + c * tilt * 1.2 + H * 0.02 + Math.sin(a * 2 + spin * 5) * H * 0.03 - fh / 2;
        f.style.width = fw + 'px';
        f.style.height = fh + 'px';
        f.style.transform = `translate3d(${cx + sn * Rr - fw / 2}px, ${y}px, ${(c - 1) * Rr}px) rotateY(${a * 180 / Math.PI}deg)`;
        f.style.opacity = (0.16 + 0.2 * (1 - c) / 2).toFixed(3);   // the far side, seen behind the cards, is the clearest
      });
    }
    gridTitle.style.opacity = tt;
    gridTitle.style.visibility = tt > 0.05 ? 'visible' : 'hidden';
    const isGrid = tt > 0.98;
    wrap.classList.toggle('is-grid', isGrid);
    wrap.classList.toggle('is-list', asList && tt > 0.5);

    cards.forEach((el, i) => {
      const rank = +el.dataset.rank;
      const ang = (rank / N) * Math.PI * 2 - spin * Math.PI * 2;   // one slow turn of the ring; #1 starts and ends at the front
      const c = Math.cos(ang), s = Math.sin(ang);
      const depth = (c + 1) / 2;
      // Ring position: cards face outward, so they thin out to slivers at the sides like the reference.
      const xr = s * R, yr = c * tilt + H * 0.04, zr = (c - 1) * R, ryr = ang * 180 / Math.PI;
      const or = c > 0 ? lerp(0.35, 1, c) : lerp(0.35, 0.12, -c);   // back of the ring stays faint

      const col = rank % cols, row = Math.floor(rank / cols);
      const gx = (col - (cols - 1) / 2) * (cardW + gap);
      const gy = gridTop + row * (cardH + rowGap) + cardH / 2 - cy;

      const x = lerp(xr, gx, tt), y = lerp(yr, gy, tt), z = lerp(zr, 0, tt);
      const ry = lerp(((ryr + 180) % 360 + 360) % 360 - 180, 0, tt);
      const opacity = lerp(or, 1, tt);
      const w = lerp(bigW, asList ? listW : cardW, tt), h = lerp(bigH, cardH, tt);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.transform = `translate3d(${cx + x - w / 2}px, ${cy + y - h / 2}px, ${z}px) rotateY(${ry}deg)`;
      el.style.opacity = opacity;
      el.style.zIndex = isGrid ? 10 : 10 + Math.round(depth * 100);
    });
  }

  function onScroll() {
    // Ember wipe: as the hero scrolls away, an orange wash sweeps in from the right, covers the
    // screen while the trending page arrives, then leaves to the left and disappears.
    if (wipe && hero && !reduceMotion.matches) {
      const hr = hero.getBoundingClientRect();
      const navH = document.querySelector('.site-header')?.offsetHeight || 0;
      const wp = clamp((navH - hr.top) / hr.height);   // 0 = hero fills the screen, 1 = trending page has arrived
      const active = wp > 0.02 && wp < 0.995;
      wipe.style.visibility = active ? 'visible' : 'hidden';
      if (active) {
        const vw = window.innerWidth;
        wipeBand.style.transform = `translateX(${vw - wp * 3.6 * vw}px)`;   // from just off the right edge to fully off the left
      }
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

// ---------- Sidebar: docks beside the grid on wide screens, opens as a drawer from the menu button ----------
(function () {
  const side = document.getElementById('side'), btn = document.getElementById('menu-btn'), scrim = document.getElementById('side-scrim');
  const spiral = document.getElementById('spiral');
  if (!side || !btn) return;
  const SIDE_W = 240;
  let drawer = false, userClosed = false, docked = false;
  function render() {
    const shown = drawer || (docked && !userClosed);
    document.body.classList.toggle('side-docked', docked && !userClosed && !drawer);
    side.classList.toggle('is-open', shown);
    scrim.hidden = !(drawer && !docked);
    btn.setAttribute('aria-expanded', String(shown));
    btn.setAttribute('aria-label', shown ? 'Close the sidebar' : 'Open the sidebar');
    side.inert = !shown;
  }
  window.emberSide = {
    update(tt, W) {
      const r = spiral.getBoundingClientRect();
      const inGrid = tt > 0.5 && r.bottom > window.innerHeight * 0.6;
      const wide = window.innerWidth >= 900;
      if (docked !== (inGrid && wide)) { docked = inGrid && wide; if (!docked) userClosed = false; render(); }
      const d = docked && !userClosed ? SIDE_W : 0;
      document.documentElement.style.setProperty('--dock', d + 'px');
      return d;
    }
  };
  btn.addEventListener('click', () => {
    const shown = side.classList.contains('is-open');
    if (shown) { drawer = false; if (docked) userClosed = true; }
    else { if (docked) userClosed = false; else drawer = true; }
    render(); window.dispatchEvent(new Event('scroll'));
  });
  const close = () => { if (drawer) { drawer = false; render(); } };
  scrim.addEventListener('click', close);
  side.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer) { close(); btn.focus(); } });
  render();
})();
