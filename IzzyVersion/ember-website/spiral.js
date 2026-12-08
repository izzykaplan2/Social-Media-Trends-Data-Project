// Home page, following Bua's sketch:
// 1. Loading screen: popcorn bucket fills to show progress.
// 2. Scroll: an ember wash sweeps right to left from the hero to the trending page, then the top 6 trailer cards spiral down around
//    an invisible rod, wrapped by one continuous see-through film ribbon.
// 3. The cards combine into a YouTube-style grid. Lenses (Hot right now, Breakout debuts, ...) and the Adjust panel
//    pick the period and ranking; the full ranking table under the grid lists every trailer in the same view.
// Live rows come from ../api/trailer-days.php. If that can't be reached, ranking-snapshot.js is used instead.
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
  let collection = [], cards = [], sortKey = 'gain';
  // Period picker state. days: one row per trailer per trending day. dates: every recorded day, oldest first.
  let byVideo = new Map(), dates = [], isSnapshot = false;
  const view = { lens: 'hot', filter: 'all', preset: '3', from: '', to: '', compare: 'prev', minViews: 0, page: 0, boardShown: 25 };
  // Lenses: one click answers a common question by setting the period, group, ranking and floor together.
  const LENSES = {
    hot: { title: 'Hot right now', desc: 'Trailers that added the most views in the last 3 days',
      preset: '3', filter: 'all', sort: 'gain', minViews: 0 },
    debuts: { title: 'Breakout debuts', desc: 'Trailers that first trended in the last 7 days, by views gained',
      preset: '7', filter: 'new', sort: 'gain', minViews: 0 },
    staying: { title: 'Staying power', desc: 'Older trailers still trending over the last 30 days, by days on the trending list',
      preset: '30', filter: 'old', sort: 'days', minViews: 0 },
    engaging: { title: 'Most engaging', desc: '(Likes + comments) ÷ views over the last 7 days, for trailers with at least 100K views',
      preset: '7', filter: 'all', sort: 'eng', minViews: 100000 }
  };
  let compareRank = null;   // video_id -> rank in the comparison period (same metric)

  function popcornBadge(n) {
    // Each rank gets its own piece of popcorn from the artwork, with the number on top.
    const art = ((n - 1) % 12) + 1;   // 12 pieces of art; ranks past 12 reuse them
    return `<img src="assets/popcorn/kernel-${String(art).padStart(2, '0')}.png" alt=""><span>${n}</span>`;
  }

  // ---------- Periods ----------
  // trending_date is 'yy.dd.mm' text, e.g. '17.20.11' = 20 Nov 2017.
  function isoDay(r) {
    if (r.day) return r.day;
    const m = /^(\d\d)\.(\d\d)\.(\d\d)$/.exec(r.trending_date || '');
    return m ? `20${m[1]}-${m[3]}-${m[2]}` : '';
  }
  const fmtDay = (d, year) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US',
    { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
  const periodLabel = (a, b) => a === b ? fmtDay(a, true) : fmtDay(a) + ' – ' + fmtDay(b, true);

  function loadDays(rows) {
    byVideo = new Map();
    for (const r of rows) {
      const day = isoDay(r);
      if (!day || !r.video_id) continue;
      if (!byVideo.has(r.video_id)) byVideo.set(r.video_id, []);
      byVideo.get(r.video_id).push({ ...r, day, views: +r.views, likes: +r.likes, comments: +r.comment_count });
    }
    for (const list of byVideo.values()) list.sort((a, b) => a.day.localeCompare(b.day));
    dates = [...new Set([...byVideo.values()].flat().map(r => r.day))].sort();
    for (const id of ['period-from', 'period-to']) {
      $(id).replaceChildren(...dates.map(d => new Option(fmtDay(d, true), d)));
    }
    applyPreset(view.preset);
  }

  function applyPreset(p) {
    view.preset = p;
    if (!dates.length) return;
    if (p !== 'custom') {
      const n = p === 'all' ? dates.length : Math.min(+p, dates.length);
      view.from = dates[dates.length - n];
      view.to = dates[dates.length - 1];
    }
    $('period-preset').value = p;
    $('period-from').value = view.from;
    $('period-to').value = view.to;
  }

  // One summary per trailer that trended during [from, to]: its latest numbers in the period,
  // the views it added during the period, and whether it first trended inside the period.
  function summarize(from, to) {
    const out = [];
    for (const [id, list] of byVideo) {
      const inside = list.filter(r => r.day >= from && r.day <= to);
      if (!inside.length) continue;
      const last = inside[inside.length - 1];
      const before = list.filter(r => r.day < from).pop();
      out.push({
        video_id: id, title: last.title, channel_title: last.channel_title,
        views: last.views, likes: last.likes, comments: last.comments,
        eng: last.views ? (last.likes + last.comments) / last.views : 0,
        gain: Math.max(0, last.views - (before ? before.views : 0)),   // a debut counts all its views
        debut: list[0].day, days: inside.length, isNew: list[0].day >= from
      });
    }
    return out;
  }

  function comparePeriod() {
    if (view.compare === 'none' || !dates.length) return null;
    if (view.compare === 'all') return [dates[0], dates[dates.length - 1]];
    // Previous period: the same number of recorded days, just before this one.
    const i = dates.indexOf(view.from), j = dates.indexOf(view.to);
    const len = j - i + 1, end = i - 1, start = Math.max(0, i - len);
    return end >= 0 ? [dates[start], dates[end]] : null;
  }

  const order = key => (a, b) => b[key] - a[key] || b.views - a.views || a.video_id.localeCompare(b.video_id);
  const canSplit = () => dates.length && view.from > dates[0];   // new vs. older needs days before the period

  function refresh() {
    if (!dates.length) { collection = []; compareRank = null; return; }
    let rows = summarize(view.from, view.to).filter(r => r.views >= view.minViews);
    if (canSplit() && view.filter !== 'all') rows = rows.filter(r => view.filter === 'new' ? r.isNew : !r.isNew);
    collection = rows;
    const cp = comparePeriod();
    compareRank = null;
    if (cp) {
      compareRank = new Map();
      // With a filter on, rank the earlier period among the same trailers, so the arrows compare like with like.
      const shown = new Set(rows.map(r => r.video_id));
      summarize(cp[0], cp[1]).filter(r => r.views >= view.minViews).filter(r => view.filter === 'all' || !canSplit() || shown.has(r.video_id))
        .sort(order(sortKey)).forEach((r, i) => compareRank.set(r.video_id, i));
    }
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

  function build(data, snapshot) {
    isSnapshot = !!snapshot;
    loadDays(data);
    refresh();
    window.emberTop = { rows: ranked('eng', 0).map(r => ({ title: r.title, eng: r.eng })), isSample: false };
    dispatchEvent(new CustomEvent('ember:top'));
    setTarget(100);
    loaded = true;
    setLens(view.lens);
  }

  function ranked(key, page) {
    return [...collection].sort(order(key)).slice(page * TOP, page * TOP + TOP);
  }

  function setLens(name) {
    const L = LENSES[name];
    view.lens = name;
    if (L) {
      view.filter = L.filter; view.minViews = L.minViews; sortKey = L.sort;
      applyPreset(L.preset);
      $('min-views').value = String(L.minViews);
    }
    sortBy(sortKey);
  }
  // Any hand-made change to the controls turns the view into a custom one.
  const toCustom = () => { view.lens = 'custom'; };

  const METRIC = { eng: 'engagement', gain: 'views gained', days: 'days trending', views: 'views', likes: 'likes', comments: 'comments' };
  const NOTE = {
    eng: '(Likes + comments) ÷ views',
    gain: 'Views added during the period · a trailer’s first day counts all its views',
    views: 'Latest view count in the period', likes: 'Latest like count in the period',
    comments: 'Latest comment count in the period',
    days: 'Days on the trending list during the period'
  };
  const PRESET_NAME = { '1': 'Latest day', '3': 'Last 3 days', '7': 'Last 7 days', '30': 'Last 30 days', '90': 'Last 90 days', all: 'All dates' };
  const metricText = (t, key) => key === 'eng' ? (t.eng * 100).toFixed(1) + '%' : fmt(t[key]);

  function sortBy(key, keepPage) {
    if (key !== sortKey || !keepPage) view.page = 0;
    sortKey = key;
    refresh();
    const pages = Math.max(1, Math.ceil(collection.length / TOP));
    view.page = Math.min(view.page, pages - 1);
    const rows = ranked(key, view.page);
    const base = view.page * TOP;
    const metric = METRIC[key];
    const group = view.filter === 'new' && canSplit() ? 'new trailers' : view.filter === 'old' && canSplit() ? 'older trailers' : '';
    const L = LENSES[view.lens];
    const topText = (rows.length ? (base ? `Ranks ${base + 1}–${base + rows.length}` : 'Top ' + rows.length) : 'No trailers')
      + (group ? ' · ' + group : '') + ' by ' + metric;
    $('trending-title').textContent = L ? L.title : topText;

    // Caption: the metric, the period, what it is compared with, and why a filter can't apply.
    const cp = comparePeriod();
    const bits = [];
    if (dates.length) {
      bits.push(periodLabel(view.from, view.to) + ' · ' + collection.length + ' trailer' + (collection.length === 1 ? '' : 's'));
      if (cp) bits.push('▲▼ vs. ' + periodLabel(cp[0], cp[1]));
      else if (view.compare === 'prev') bits.push('No earlier days to compare with');
      if (view.filter !== 'all' && !canSplit()) bits.push('Start the period after ' + fmtDay(dates[0]) + ' to split new from older trailers');
      if (isSnapshot) bits.push('Saved copy of the database');
    }
    const caption = $('rank-source');
    caption.hidden = false;
    caption.textContent = dates.length ? (L ? L.desc : NOTE[key]) + ' · ' + bits.join(' · ') : 'No trailers available.';
    intro.textContent = (L ? L.title : 'Trailers and teasers') + ' · ' + (dates.length ? periodLabel(view.from, view.to) : 'No dates');
    // One-line summary of every setting, shown on the Adjust button.
    $('adjust-summary').textContent = [
      PRESET_NAME[view.preset] || periodLabel(view.from, view.to),
      view.filter === 'new' && canSplit() ? 'New only' : view.filter === 'old' && canSplit() ? 'Older only' : 'All trailers',
      METRIC[key],
      view.minViews ? fmt(view.minViews) + '+ views' : ''
    ].filter(Boolean).join(' · ');
    document.querySelectorAll('[data-lens]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lens === view.lens)));
    $('period-compare').value = view.compare;

    $('rank-page').textContent = collection.length ? `${base + 1}–${base + rows.length} of ${collection.length}` : '0 of 0';
    $('rank-prev').disabled = view.page === 0;
    $('rank-next').disabled = view.page >= pages - 1;
    document.querySelectorAll('.filter-chips [data-filter]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.filter === view.filter));
      if (b.dataset.filter !== 'all') b.disabled = !canSplit();
    });

    cards.forEach(c => c.remove());
    cards = rows.map((t, rank) => {
      const el = document.createElement('article');
      el.className = 'rank-card';
      el.innerHTML = `<div class="pop-rank"></div><div class="rank-thumb"><span class="rank-tag" hidden></span><span class="rank-delta" hidden></span></div>
        <div class="rank-info"><h3></h3>
        <p class="rank-stats"><span><strong></strong> engagement</span><span><strong></strong> views</span></p>
        <div class="rank-bar"><span></span></div></div>`;
      const overall = base + rank;
      // Movement against the comparison period.
      if (compareRank) {
        const d = el.querySelector('.rank-delta');
        const prev = compareRank.get(t.video_id);
        d.hidden = false;
        if (prev === undefined) { d.textContent = 'NEW'; d.className = 'rank-delta is-new'; d.title = 'Not trending in the comparison period'; }
        else {
          const diff = prev - overall;
          d.textContent = diff > 0 ? '▲ ' + diff : diff < 0 ? '▼ ' + -diff : '=';
          d.className = 'rank-delta ' + (diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : 'is-same');
          d.title = 'Ranked #' + (prev + 1) + ' in the comparison period';
        }
      }
      if (canSplit()) {
        const tag = el.querySelector('.rank-tag');
        tag.hidden = false;
        tag.textContent = t.isNew ? 'Debuted ' + fmtDay(t.debut) : 'Trending since ' + fmtDay(t.debut);
        tag.classList.toggle('is-new', t.isNew);
      }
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
      s[0].textContent = metricText(t, key);
      s[0].parentElement.lastChild.textContent = ' ' + metric;
      s[1].textContent = fmt(t.views);
      s[1].parentElement.hidden = key === 'views';
      const leader = ranked(key, 0)[0];
      el.querySelector('.rank-bar span').style.width = (leader && leader[key] ? 100 * t[key] / leader[key] : 0) + '%';
      el.querySelector('.pop-rank').innerHTML = popcornBadge(overall + 1);
      el.dataset.rank = rank;
      stage.append(el);
      return el;
    });
    document.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === key)));
    if (!keepPage) view.boardShown = 25;
    renderBoard();
    onScroll();
  }

  // ---------- Full ranking table under the cards: every trailer in the current view ----------
  const boardQuery = $('board-query');
  function renderBoard() {
    const body = $('board-body');
    if (!body) return;
    const all = [...collection].sort(order(sortKey));
    const q = boardQuery.value.trim().toLowerCase();
    const list = all.map((t, i) => ({ t, i }))
      .filter(({ t }) => !q || t.title.toLowerCase().includes(q) || String(t.channel_title || '').toLowerCase().includes(q));
    const shown = list.slice(0, view.boardShown);
    body.replaceChildren(...shown.map(({ t, i }) => {
      const tr = document.createElement('tr');
      const cell = (text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.append(td); return td; };
      cell(i + 1, 'num');
      let move = '';
      if (compareRank) {
        const prev = compareRank.get(t.video_id);
        move = prev === undefined ? 'NEW' : prev > i ? '▲ ' + (prev - i) : prev < i ? '▼ ' + (i - prev) : '=';
      }
      const m = cell(move, 'num move');
      m.classList.add(move === 'NEW' ? 'is-new' : move[0] === '▲' ? 'is-up' : move[0] === '▼' ? 'is-down' : 'is-same');
      const td = document.createElement('td');
      const a = document.createElement('a');
      a.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(t.video_id);
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = t.title;
      const ch = document.createElement('span'); ch.className = 'board-channel'; ch.textContent = t.channel_title || '';
      td.append(a, ch); tr.append(td);
      const first = cell(fmtDay(t.debut, true), 'nowrap');
      if (t.isNew && canSplit()) first.classList.add('is-new');
      for (const k of ['gain', 'views', 'eng', 'days']) cell(metricText(t, k), 'num' + (k === sortKey ? ' is-sorted' : ''));
      return tr;
    }));
    document.querySelectorAll('.board-table th[data-col]').forEach(th =>
      th.setAttribute('aria-sort', th.dataset.col === sortKey ? 'descending' : 'none'));
    const L = LENSES[view.lens];
    $('board-sub').textContent = dates.length
      ? (L ? L.title + ' · ' : '') + periodLabel(view.from, view.to) + ' · ranked by ' + METRIC[sortKey] + ' · select a column to re-rank'
      : '';
    $('board-status').textContent = q
      ? `${list.length} of ${all.length} trailers match “${boardQuery.value.trim()}”` + (list.length > shown.length ? `, showing ${shown.length}` : '')
      : `Showing ${shown.length} of ${all.length} trailers`;
    $('board-more').hidden = list.length <= shown.length;
  }
  if (boardQuery) boardQuery.addEventListener('input', () => { view.boardShown = 25; renderBoard(); });
  $('board-more').addEventListener('click', () => { view.boardShown += 25; renderBoard(); });
  document.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => { toCustom(); sortBy(b.dataset.sort); }));
  document.querySelectorAll('[data-lens]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.lens === 'custom') { toCustom(); $('adjust').open = true; sortBy(sortKey); }
    else setLens(b.dataset.lens);
  }));
  document.querySelectorAll('.filter-chips [data-filter]').forEach(b => b.addEventListener('click', () => {
    toCustom(); view.filter = b.dataset.filter; sortBy(sortKey);
  }));
  $('min-views').addEventListener('change', e => { toCustom(); view.minViews = +e.target.value; sortBy(sortKey); });
  // The Adjust panel floats over the cards: close it on Escape or a click elsewhere.
  document.addEventListener('click', e => { const d = $('adjust'); if (d.open && !d.contains(e.target) && !e.target.closest('[data-lens]')) d.open = false; });
  document.addEventListener('keydown', e => { const d = $('adjust'); if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
  $('period-preset').addEventListener('change', e => { toCustom(); applyPreset(e.target.value); sortBy(sortKey); });
  for (const id of ['period-from', 'period-to']) $(id).addEventListener('change', () => {
    let a = $('period-from').value, b = $('period-to').value;
    if (a > b) [a, b] = id === 'period-from' ? [a, a] : [b, b];   // keep From on or before To
    view.from = a; view.to = b;
    toCustom();
    applyPreset('custom');
    sortBy(sortKey);
  });
  $('period-compare').addEventListener('change', e => { view.compare = e.target.value; toCustom(); sortBy(sortKey); });
  $('rank-prev').addEventListener('click', () => { view.page--; sortBy(sortKey, true); });
  $('rank-next').addEventListener('click', () => { view.page++; sortBy(sortKey, true); });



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
    const headRoom = narrow ? Math.max(272 + headerH - 16, gridTitle.getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 24)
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
    const gridTop = narrow ? headRoom + Math.max(0, (H - headRoom - footRoom - (nrows * cardH + (nrows - 1) * gap)) / 2) : headRoom;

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
        // Every day each trailer trended, so the page can rank any period.
        const response = await fetch('../api/trailer-days.php', { cache: 'no-store' });
        if (response.ok && response.headers.get('X-Ember-Ranking') === 'trailer-days-v1') {
          const data = await response.json();
          if (Array.isArray(data) && data.length) return build(data, false);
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
