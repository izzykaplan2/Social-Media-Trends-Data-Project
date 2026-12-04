// Home page, following Bua's sketch:
// 1. Loading screen: popcorn bucket fills to show progress.
// 2. Scroll: an ember wash sweeps right to left from the hero to the trending page, then the top 6 trailer cards spiral down around
//    an invisible rod, wrapped by one continuous see-through film ribbon.
// 3. The cards combine into a YouTube-style grid with search, ranking chips and a Next arrow.
// Live rows come from ../api/top-trailers.php. If that can't be reached, the dated archive snapshot is displayed.
(function () {
  const TOP = 6;
  const $ = id => document.getElementById(id);
  const wrap = $('spiral'), stage = $('spiral-stage');
  if (!wrap || !stage) return;
  const intro = $('spiral-intro'), gridTitle = $('spiral-grid-title');
  const reel = stage.querySelector('.reel');
  const wipe = $('ember-wipe'), wipeBand = wipe && wipe.firstElementChild;
  const hero = document.querySelector('.hero');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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
  let collection = [], cards = [], sortKey = 'eng', source = '';

  function popcornBadge(n) {
    // Each rank gets its own piece of popcorn from the artwork, with the number on top.
    return `<img src="assets/popcorn/kernel-${String(n).padStart(2, '0')}.png" alt=""><span>${n}</span>`;
  }

  // Film ribbon: one continuous, see-through strip of film wound around the invisible rod as a helix.
  // Turning the helix makes the film look like it is flowing downward, like a barber pole.
  const ctx = reel && reel.getContext('2d');
  function drawReel(spin, tt, cx, cy, W, H, narrow) {
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (reel.width !== Math.round(W * dpr) || reel.height !== Math.round(H * dpr)) {
      reel.width = Math.round(W * dpr); reel.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fade = 1 - tt;
    if (fade <= 0.01) return;
    const Rr = Math.min(W * (narrow ? 0.3 : 0.2), 280);   // radius of the film around the rod
    const bw = Math.min(narrow ? 46 : 72, H * 0.09);       // film width
    const span = H * 1.7, turns = 3.2, P = 1400, n = 420;
    const k = turns * Math.PI * 2, phase = spin * Math.PI * 2 * 1.33;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, th = -u * k + phase;
      const z = Math.sin(th) * Rr, sc = P / (P - z);
      const yw = (u - 0.5) * span;
      const x = cx + Math.cos(th) * Rr * sc;
      pts.push({ x, t: cy + (yw - bw / 2) * sc, b: cy + (yw + bw / 2) * sc, front: Math.sin(th), sc });
    }
    const quad = (p, q, f0, f1, style) => {
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.moveTo(p.x, lerp(p.t, p.b, f0)); ctx.lineTo(q.x, lerp(q.t, q.b, f0));
      ctx.lineTo(q.x, lerp(q.t, q.b, f1)); ctx.lineTo(p.x, lerp(p.t, p.b, f1));
      ctx.closePath(); ctx.fill();
    };
    const FRAME = 9;                                          // samples per film frame
    for (const pass of [0, 1]) {                              // far side first, near side on top
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[i + 1];
        const isFront = (p.front + q.front) / 2 > 0;
        if (isFront !== (pass === 1)) continue;
        const ymid = (p.t + p.b) / 2;
        const v = fade * clamp(1 - Math.abs(ymid - cy) / (H * 0.62)) * (isFront ? 1 : 0.55);
        if (v <= 0.01) continue;
        quad(p, q, 0, 1, `rgb(255 236 220 / ${0.05 * v})`);                      // film base
        const fi = Math.floor(i / FRAME);
        if (i % FRAME !== 0) quad(p, q, 0.2, 0.8, `oklch(0.7 0.13 ${35 + (fi * 47) % 60} / ${0.07 * v})`);  // picture
        if (i % 3 === 0) {                                                      // sprocket holes
          quad(p, q, 0.05, 0.13, `rgb(255 255 255 / ${0.28 * v})`);
          quad(p, q, 0.87, 0.95, `rgb(255 255 255 / ${0.28 * v})`);
        }
        ctx.strokeStyle = `rgb(255 255 255 / ${0.16 * v})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.t); ctx.lineTo(q.x, q.t); ctx.moveTo(p.x, p.b); ctx.lineTo(q.x, q.b); ctx.stroke();
      }
    }
  }

  function build(data, saved) {
    collection = data.map(r => {
      const views = Number(r.views), likes = Number(r.likes), comments = Number(r.comment_count);
      return { ...r, views, likes, comments, eng: views ? (likes + comments) / views : 0 };
    });
    source = saved ? 'Saved Dec 4, 2026' : 'Class database';
    window.emberTop = { rows: ranked('eng').map(r => ({ title: r.title, eng: r.eng })), isSample: false };
    dispatchEvent(new CustomEvent('ember:top'));
    setTarget(100);
    loaded = true;
    sortBy(sortKey);
  }

  function ranked(key) {
    return [...collection].sort((a, b) => b[key] - a[key] || b.views - a.views ||
      a.video_id.localeCompare(b.video_id)).slice(0, TOP);
  }

  function sortBy(key) {
    sortKey = key;
    const rows = ranked(key);
    const metric = key === 'eng' ? 'engagement' : key;
    $('trending-title').textContent = (rows.length ? 'Top ' + rows.length : 'Top trailers') + ' by ' + metric;
    $('rank-source').textContent = collection.length ? source + ' · ' + collection.length + ' trailers' +
      (key === 'eng' ? ' · (Likes + comments) ÷ views' : '') : 'No trailers available.';
    cards.forEach(c => c.remove());
    cards = rows.map((t, rank) => {
      const el = document.createElement('article');
      el.className = 'rank-card';
      el.innerHTML = `<div class="pop-rank"></div><div class="rank-thumb"></div>
        <div class="rank-info"><h3></h3>
        <p class="rank-stats"><span><strong></strong> engagement</span><span><strong></strong> views</span></p>
        <div class="rank-bar"><span></span></div></div>`;
      if (t.video_id && /^[\w-]{6,20}$/.test(t.video_id)) {
        const img = document.createElement('img');
        // The archived Showman upload lost its thumbnail. Use the studio's UK trailer artwork.
        img.src = t.video_id === 'jr9QtXwC9vc'
          ? 'assets/greatest-showman-trailer.jpg'
          : 'https://i.ytimg.com/vi/' + t.video_id + '/hqdefault.jpg';
        img.alt = '';
        el.querySelector('.rank-thumb').append(img);
      }
      el.querySelector('h3').textContent = t.title;   // database text stays plain text
      const s = el.querySelectorAll('.rank-stats strong');
      s[0].textContent = key === 'eng' ? (t.eng * 100).toFixed(1) + '%' : fmt(t[key]);
      s[0].parentElement.lastChild.textContent = ' ' + metric;
      s[1].textContent = fmt(t.views);
      s[1].parentElement.hidden = key === 'views';
      el.querySelector('.rank-bar span').style.width = (rows[0][key] ? 100 * t[key] / rows[0][key] : 0) + '%';
      el.querySelector('.pop-rank').innerHTML = popcornBadge(rank + 1);
      el.dataset.rank = rank;
      stage.append(el);
      return el;
    });
    document.querySelectorAll('.sort-chips button, .side [data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === key)));
    onScroll();
  }
  document.querySelectorAll('.sort-chips button, .side [data-sort]').forEach(b => b.addEventListener('click', () => sortBy(b.dataset.sort)));

  // Grid search hands off to the dataset search further down the page.
  // Search: looks up trailer titles in the dataset. If the database can't be reached, the error shows
  // right in the search bar instead of a banner on the page.
  const gridSearch = $('grid-search'), gridQuery = $('grid-query'), gridResults = $('grid-results');
  const PLACEHOLDER = gridQuery ? gridQuery.placeholder : '';
  function searchError(msg) {
    gridSearch.classList.add('is-error');
    gridQuery.value = '';
    gridQuery.placeholder = msg;
    gridQuery.setAttribute('aria-invalid', 'true');
    gridResults.hidden = true;
  }
  if (gridQuery) gridQuery.addEventListener('input', () => {
    if (!gridSearch.classList.contains('is-error')) return;
    gridSearch.classList.remove('is-error');
    gridQuery.placeholder = PLACEHOLDER;
    gridQuery.removeAttribute('aria-invalid');
  });
  if (gridSearch) gridSearch.addEventListener('submit', async e => {
    e.preventDefault();
    const q = gridQuery.value.trim();
    if (!q) { gridQuery.focus(); return; }
    const btn = gridSearch.querySelector('button');
    btn.disabled = true; btn.textContent = 'Searching…';
    try {
      const res = await fetch('../api/search-trailers.php?search=' + encodeURIComponent(q), { cache: 'no-store' });
      if (!res.ok) throw new Error('feed');
      const rows = await res.json();
      if (!Array.isArray(rows)) throw new Error('feed');
      // one row per video, highest views first
      const seen = new Set(), list = [];
      for (const r of rows) { if (seen.has(r.video_id || r.title)) continue; seen.add(r.video_id || r.title); list.push(r); }
      gridResults.textContent = '';
      if (!list.length) {
        const p = document.createElement('p'); p.className = 'grid-results-empty';
        p.textContent = 'No trailers in our dataset match “' + q + '”.';
        gridResults.append(p);
      } else {
        const ul = document.createElement('ul');
        list.slice(0, 8).forEach(r => {
          const li = document.createElement('li');
          const t = document.createElement('strong'); t.textContent = r.title;
          const m = document.createElement('span'); m.textContent = (r.channel_title || '') + ' · ' + fmt(+r.views) + ' views · ' + (+r.views ? ((+r.likes + +r.comment_count) / +r.views * 100).toFixed(1) + '% engagement' : '');
          li.append(t, m); ul.append(li);
        });
        gridResults.append(ul);
      }
      gridResults.hidden = false;
    } catch (err) {
      searchError('Couldn’t reach the trailer data. Try again in a minute.');
    } finally {
      btn.disabled = false; btn.textContent = 'Search';
    }
  });
  document.addEventListener('click', e => { if (gridResults && !gridSearch.contains(e.target)) gridResults.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && gridResults) gridResults.hidden = true; });


  // ---------- 3. Scroll: spiral, then grid ----------
  function layout(p) {
    const N = cards.length;
    if (!N) return;
    const W = stage.clientWidth, H = Math.min(stage.clientHeight, window.innerHeight);   // spiral uses the screen height
    const narrow = W < 700;
    const cols = narrow ? 1 : 3;          // phones: one-column list, like YouTube search results
    const nrows = Math.ceil(N / cols);
    const headerH = document.querySelector('.site-header')?.offsetHeight || 0;   // sticky nav sits over the stage
    document.documentElement.style.setProperty('--header-h', headerH + 'px');
    const tt = reduceMotion.matches ? 1 : ease(clamp((p - 0.6) / 0.4));
    // Sidebar opens by itself once the grid forms (like landing on YouTube's home page).
    const dock = window.emberSide ? window.emberSide.update(tt, W) : 0;
    const GW = W - dock;                         // width left for the grid
    const gap = narrow ? 8 : (GW > 1100 ? 56 : 40);
    const rowGap = narrow ? gap : 56;
    // Bua's Figma (1440): heading, search, chips, then the cards start 360px down with room for the note.
    const headRoom = narrow ? 272 + headerH - 16
      : gridTitle.getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 48;   // 48px under the chips
    const footRoom = narrow ? 72 : 24;        // Next arrow sits in the corner, clear of the cards (as in Figma)
    const infoH = narrow ? 76 : 75;           // Figma card: 300 x 244, picture 169 + info 75
    // Desktop: roomy spacing, and the cards grow as large as the screen allows while the whole grid still fits.
    const byWidth = (GW * 0.96 - gap * (cols - 1)) / cols;
    const byHeight = ((H - headRoom - footRoom - rowGap * (nrows - 1)) / nrows - infoH) / 0.42;
    const cardW = narrow ? 0 : Math.max(180, Math.min(460, byWidth, byHeight));
    let cardH = cardW * 0.42 + infoH;
    // Phones: wide list rows (thumbnail left, info right) sized to fit all six under the search bar.
    const listW = W * 0.92, listH = Math.max(56, Math.min(100, (H - headRoom - footRoom - gap * (nrows - 1)) / nrows));
    const asList = narrow;
    if (asList) cardH = listH;
    const R = Math.min(W * (narrow ? 0.28 : 0.36), 560);   // keeps the cards on screen at the sides
    const bigW = Math.min(W * 0.36, 520, W - 64), bigH = bigW * 0.5625 + infoH;
    const spin = ease(clamp(p / 0.6));
    const cx = (W + dock * tt) / 2, cy = H / 2;
    const gridTop = narrow ? headRoom + (H - headRoom - footRoom - (nrows * cardH + (nrows - 1) * gap)) / 2 : headRoom;

    intro.style.opacity = 1 - tt;
    gridTitle.style.opacity = tt;
    gridTitle.style.visibility = tt > 0.05 ? 'visible' : 'hidden';
    const isGrid = tt > 0.98;
    wrap.classList.toggle('is-grid', isGrid);
    wrap.classList.toggle('is-list', asList && tt > 0.5);
    drawReel(spin, tt, cx, cy, W, H, narrow);

    cards.forEach((el, i) => {
      const rank = +el.dataset.rank;
      // Cards ride the spiral in order: #1 leads, #2 follows, then 3 to 6. Each one crosses the front
      // from right to left while rising, slips behind the rod, and comes round higher up.
      const t = 0.12 + spin * 1.33 - rank * 0.19;          // this card's place along the path (0 = start, 1 = one full turn)
      const phi = t * Math.PI * 2;
      const c = Math.sin(phi), s = Math.cos(phi);          // c > 0: in front of the rod; s: +1 right, -1 left
      const depth = (c + 1) / 2;
      const show = clamp(t * 8) * clamp((1.15 - t) * 6); // fades in at the start of the path, out at the end
      const xr = s * R, yr = H * 0.2 - t * H * 0.5;       // right to left across the front, rising as it goes
      const sr = lerp(0.62, 1, depth), or = (c > 0 ? lerp(0.5, 1, c) : lerp(0.5, 0.12, -c)) * show;

      const col = rank % cols, row = Math.floor(rank / cols);
      const gx = (col - (cols - 1) / 2) * (cardW + gap);
      const gy = gridTop + row * (cardH + rowGap) + cardH / 2 - cy;

      const x = lerp(xr, gx, tt), y = lerp(yr, gy, tt);
      const scale = lerp(sr, 1, tt), opacity = lerp(or, 1, tt);
      const ry = (1 - tt) * (s * 32);   // turn to face along the path
      const w = lerp(bigW, asList ? listW : cardW, tt), h = lerp(bigH, cardH, tt);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.transform = `translate(${cx + x - w / 2}px, ${cy + y - h / 2}px) rotateY(${ry}deg) scale(${scale})`;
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

  async function loadRanking() {
    if (location.protocol !== 'file:') {
      try {
        const response = await fetch('../api/top-trailers.php?scope=collection', { cache: 'no-store' });
        if (response.ok && response.headers.get('X-Ember-Ranking') === 'trailer-collection-v2') {
          const data = await response.json();
          if (Array.isArray(data)) return build(data, false);
        }
      } catch {
        // A saved result keeps the archive readable during a server outage.
      }
    }
    build(window.emberRankingSnapshot, true);
  }
  loadRanking();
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
  side.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (!link) return;
    close();
    if (link.hash === '#trailer-search') {
      e.preventDefault();
      document.getElementById('trailer-search').scrollIntoView({ block: 'start' });
      document.getElementById('search-query').focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer) { close(); btn.focus(); } });
  render();
})();
