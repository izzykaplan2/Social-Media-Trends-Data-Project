// Guided tour of the homepage: the scripted narrative.
// It walks a visitor through the site in order:
//   1. the top trailers grid  2. one trailer pulled out and enlarged, pointing at views, likes and comments
//   3. re-ranking with the sort chips  4. that film's box office  5. "dive deeper" links to the Conclusions page
//   6. the Hit or Flop game  7. the trailer search
// Start it with any button that has data-tour-start, or open index.html?tour=1.
(function () {
  const byId = id => document.getElementById(id);
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
  const number = new Intl.NumberFormat('en-US');
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scrollTo = (y) => window.scrollTo({ top: y, behavior: reduceMotion.matches ? 'auto' : 'smooth' });

  // Box office for trailers in the ranking, from the team's box_office_2000_2024 import
  // (same figures as narrative.js): title, year, worldwide, domestic, international (USD).
  const RELEASES = {
    coOKvrsmQiI: ['Rampage', 2018, 428128233, 101028233, 327100000],
    '8-Cjsnq8kVU': ['Deadpool 2', 2018, 734546611, 318491426, 416055185],
    ZJDMWVZta3M: ['Incredibles 2', 2018, 1242805359, 608581744, 634223615],
    p9wE8dyzEJE: ['A Quiet Place', 2018, 340939361, 188024361, 152915000],
    jr9QtXwC9vc: ['The Greatest Showman', 2017, 434993183, 174340174, 260653009],
    fNtLIcyjsnI: ['Game Night', 2018, 117679066, 69179066, 48500000],
    uiA4B5Y63IQ: ['The Shape of Water', 2017, 195243464, 63859435, 131384029]
  };

  // ---------- build the tour layer once ----------
  const layer = document.createElement('div');
  layer.className = 'tour-layer';
  layer.hidden = true;
  layer.innerHTML = `
    <div class="tour-dim" hidden></div>
    <div class="tour-spot" hidden></div>
    <section class="tour-panel" role="dialog" aria-modal="false" aria-labelledby="tour-title" hidden>
      <p class="tour-step-count" id="tour-count"></p>
      <h2 id="tour-title"></h2>
      <div id="tour-body"></div>
      <div class="tour-nav">
        <button type="button" class="tour-skip" data-tour="close">Exit tour</button>
        <button type="button" class="tour-btn" data-tour="back">Back</button>
        <button type="button" class="tour-btn primary" data-tour="next">Next</button>
      </div>
      <div class="tour-dots" aria-hidden="true"></div>
    </section>
    <section class="tour-focus" role="dialog" aria-modal="true" aria-labelledby="tour-focus-title" hidden>
      <div class="tour-card">
        <div class="tour-card-thumb"><img id="tour-thumb" alt=""><span class="tour-card-rank" id="tour-rank"></span></div>
        <p class="tour-card-title" id="tour-film"></p>
        <p class="tour-card-channel" id="tour-channel"></p>
        <dl class="tour-stats" id="tour-stats">
          <div data-stat="views"><dt>Views</dt><dd></dd></div>
          <div data-stat="likes"><dt>Likes</dt><dd></dd></div>
          <div data-stat="comments"><dt>Comments</dt><dd></dd></div>
          <div data-stat="eng"><dt>Engagement</dt><dd></dd></div>
        </dl>
        <div class="tour-revenue" id="tour-revenue" hidden>
          <h3 id="tour-revenue-title">At the box office</h3>
          <dl class="tour-receipts" id="tour-receipts"></dl>
        </div>
      </div>
      <div class="tour-copy">
        <p class="tour-step-count" id="tour-focus-count"></p>
        <h2 id="tour-focus-title"></h2>
        <div id="tour-focus-body"></div>
        <div class="tour-nav">
          <button type="button" class="tour-skip" data-tour="close">Exit tour</button>
          <button type="button" class="tour-btn" data-tour="back">Back</button>
          <button type="button" class="tour-btn primary" data-tour="next">Next</button>
        </div>
        <div class="tour-dots" aria-hidden="true"></div>
      </div>
    </section>`;
  document.body.append(layer);
  const dim = layer.querySelector('.tour-dim');
  const spot = layer.querySelector('.tour-spot');
  const panel = layer.querySelector('.tour-panel');
  const focus = layer.querySelector('.tour-focus');

  // ---------- the trailer we follow ----------
  let film = null;   // { id, title, channel, views, likes, comments, eng, rank, release }
  function rows() {
    const live = window.emberSpiral && window.emberSpiral.collection();
    if (live && live.length) return live;
    return (window.emberRankingSnapshot || []).map(r => {
      const views = +r.views, likes = +r.likes, comments = +r.comment_count;
      return { ...r, views, likes, comments, eng: views ? (likes + comments) / views : 0 };
    });
  }
  function rankOf(id, key) {
    const sorted = [...rows()].sort((a, b) => b[key] - a[key] || b.views - a.views);
    return sorted.findIndex(r => r.video_id === id) + 1;
  }
  function pickFilm() {
    const all = rows();
    const byEng = [...all].sort((a, b) => b.eng - a.eng || b.views - a.views).slice(0, 6);
    // follow the highest-ranked trailer we have box office for; Rampage if none are in the top 6
    const row = byEng.find(r => RELEASES[r.video_id]) || all.find(r => r.video_id === 'coOKvrsmQiI') || byEng[0];
    if (!row) return null;
    return {
      id: row.video_id, title: row.title, channel: row.channel_title || '',
      views: row.views, likes: row.likes, comments: row.comments, eng: row.eng,
      rank: rankOf(row.video_id, 'eng'), release: RELEASES[row.video_id] || null
    };
  }
  const filmName = () => film && film.release ? film.release[0] : (film ? film.title : 'this trailer');
  const cardFor = id => [...document.querySelectorAll('.rank-card')].find(c => (c.querySelector('h3 a') || {}).href?.includes(encodeURIComponent(id)));

  // ---------- page positions ----------
  function showGrid() {
    const wrap = byId('spiral'), stage = byId('spiral-stage');
    if (!wrap || !stage) return;
    const range = wrap.offsetHeight - stage.offsetHeight;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + Math.max(range, 0) + 2, behavior: 'auto' });   // jump straight to the finished grid
  }
  function cardsRect() {
    const cards = [...document.querySelectorAll('.rank-card')].map(c => c.getBoundingClientRect());
    if (!cards.length) return null;
    const l = Math.min(...cards.map(r => r.left)), t = Math.min(...cards.map(r => r.top));
    const r = Math.max(...cards.map(r => r.right)), b = Math.max(...cards.map(r => r.bottom));
    return { left: l, top: t, width: r - l, height: b - t };
  }
  const intoView = el => { if (!el) return; const r = el.getBoundingClientRect(); scrollTo(window.scrollY + r.top - Math.max(80, (innerHeight - r.height) / 2)); };

  // ---------- the steps ----------
  const DEEPER = () => `
    <ul class="tour-deeper">
      <li><a href="analytics.html#claim1"><strong>Do more trailer views mean more box office?</strong><span>See how little views explain.</span></a></li>
      <li><a href="analytics.html#claim2"><strong>Do likes and comments sell tickets?</strong><span>Find the trailer number that tracks box office best.</span></a></li>
      <li><a href="analytics.html#claim3"><strong>Which movies beat their hype?</strong><span>Meet the sleeper hits and the overhyped.</span></a></li>
    </ul>`;

  const steps = [
    { // 0
      center: true,
      title: 'From trailer to box office',
      body: () => `<p>In about a minute, we'll follow one trailer from YouTube to the box office, then show you where to find out <strong>whether trailer hype predicts a hit</strong>.</p>`
    },
    { // 1
      enter: () => { showGrid(); window.emberSpiral && window.emberSpiral.sortBy('eng'); },
      target: cardsRect,
      title: 'The top trailers',
      body: () => `<p>These are the most-engaged trailers from YouTube's U.S. trending list in 2017&ndash;18.</p><p><strong>Engagement</strong> = likes + comments, divided by views: how strongly viewers reacted, not just how many watched.</p>`
    },
    { // 2
      enter: () => { showGrid(); window.emberSpiral && window.emberSpiral.sortBy('eng'); },
      target: () => cardFor(film.id),
      title: () => `Let's follow ${filmName()}`,
      body: () => `<p>It ranks <strong>#${film.rank}</strong> for engagement. Let's open it up and look at its numbers.</p>`
    },
    { // 3
      focus: 'views',
      title: 'Views: who pressed play',
      body: () => `<p>The trailer reached <strong>${number.format(film.views)} views</strong>. That's reach: how many times it was watched. A repeat play counts too.</p>`
    },
    { // 4
      focus: 'likes',
      title: 'Likes: who reacted',
      body: () => `<p><strong>${number.format(film.likes)}</strong> viewers liked it. A like takes more effort than a view: it means someone cared enough to tap.</p>`
    },
    { // 5
      focus: 'comments',
      title: 'Comments and engagement',
      body: () => `<p><strong>${number.format(film.comments)}</strong> people commented. Add likes and comments, divide by views, and you get an engagement rate of <strong>${(film.eng * 100).toFixed(1)}%</strong>.</p>`
    },
    { // 6
      enter: () => { showGrid(); window.emberSpiral && window.emberSpiral.sortBy('views'); },
      leave: () => window.emberSpiral && window.emberSpiral.sortBy('eng'),
      target: () => document.querySelector('.sort-chips'),
      title: 'Re-rank the trailers',
      body: () => {
        const r = rankOf(film.id, 'views');
        const move = r === film.rank
          ? `${filmName()} stays at <strong>#${r}</strong>, but the rest of the order changes`
          : `${filmName()} moves from #${film.rank} to <strong>#${r}</strong>`;
        return `<p>Use these buttons to rank by <strong>views, likes or comments</strong>. We just switched to <strong>Views</strong>: ${move}.</p><p>Try the other buttons. The order keeps changing, because each number measures something different.</p>`;
      }
    },
    { // 7
      focus: 'revenue',
      title: 'Did the hype pay off?',
      body: () => film.release
        ? `<p>${filmName()}'s trailer had ${fmt(film.views)} views and a ${(film.eng * 100).toFixed(1)}% engagement rate. How much do you think the movie earned?</p>
           <button type="button" class="tour-btn primary tour-compare" data-tour="compare">Compare box office revenue</button>
           <p id="tour-after" hidden></p>`
        : `<p>We don't have a box office match for this trailer, so try the <strong>Rampage</strong> trailer on the Narrative page to see one.</p>`
    },
    { // 8
      focus: 'deeper',
      title: 'So does hype predict a hit?',
      body: () => `<p>One movie can't answer that. Our Conclusions page compares <strong>69 movies</strong>:</p>${DEEPER()}`
    },
    { // 9
      enter: () => intoView(document.querySelector('#hitflop .hf-game') || byId('hitflop')),
      target: () => document.querySelector('#hitflop .hf-game') || byId('hitflop'),
      title: 'Now test your instincts',
      body: () => `<p>In <strong>Hit or Flop</strong>, you see a trailer and its YouTube numbers, guess whether the movie was a hit, then see its real box office.</p><p>Each guess unlocks one of our questions.</p>`
    },
    { // 10
      enter: () => intoView(byId('trailer-search')),
      target: () => byId('trailer-search'),
      title: 'Look up any trailer',
      body: () => `<p>Search the full dataset for any trailer, like <strong>Deadpool</strong> or <strong>Rampage</strong>, to see its views, likes, comments and box office.</p>`
    },
    { // 11
      center: true,
      title: "That's the tour",
      body: () => `<p>You've seen how trailers rank, how one did at the box office, and where to dig in.</p>
        <ul class="tour-deeper">
          <li><a href="analytics.html"><strong>See our conclusions</strong><span>Why trailer hype barely predicts hits.</span></a></li>
          <li><a href="narrative.html?trailer=${encodeURIComponent(film.id)}"><strong>Follow a trailer step by step</strong><span>Pick any trailer and compare its box office.</span></a></li>
        </ul>`
    }
  ];

  // ---------- running the tour ----------
  let index = -1, raf = 0;
  const val = v => typeof v === 'function' ? v() : v;

  function fillFocus() {
    const thumb = byId('tour-thumb');
    thumb.hidden = false;
    thumb.onerror = () => { thumb.hidden = true; };
    thumb.src = film.id === 'jr9QtXwC9vc' ? 'assets/greatest-showman-trailer.jpg' : 'https://i.ytimg.com/vi/' + encodeURIComponent(film.id) + '/hqdefault.jpg';
    byId('tour-rank').textContent = '#' + film.rank + ' by engagement';
    byId('tour-film').textContent = film.title;
    byId('tour-channel').textContent = film.channel;
    const vals = { views: fmt(film.views), likes: fmt(film.likes), comments: fmt(film.comments), eng: (film.eng * 100).toFixed(1) + '%' };
    byId('tour-stats').querySelectorAll('div').forEach(d => { d.querySelector('dd').textContent = vals[d.dataset.stat]; });
  }
  function showRevenue() {
    if (!film.release) return;
    const [title, year, world, dom, intl] = film.release;
    byId('tour-revenue-title').textContent = 'At the box office: ' + title + ' (' + year + ')';
    const list = byId('tour-receipts');
    list.replaceChildren();
    [['Worldwide', world], ['Domestic', dom], ['International', intl]].forEach(([label, amount]) => {
      const g = document.createElement('div');
      const dt = document.createElement('dt'); dt.textContent = label;
      const dd = document.createElement('dd'); dd.textContent = money.format(amount);
      g.append(dt, dd); list.append(g);
    });
    byId('tour-revenue').hidden = false;
    const after = byId('tour-after');
    if (after) {
      after.hidden = false;
      after.innerHTML = `${title} earned <strong>${money.format(world)}</strong> worldwide. Would its trailer numbers have told you that? Next: what 69 movies say.`;
    }
    const btn = layer.querySelector('[data-tour="compare"]');
    if (btn) btn.remove();
  }

  function dots() {
    layer.querySelectorAll('.tour-dots').forEach(box => {
      box.replaceChildren(...steps.map((_, i) => { const s = document.createElement('span'); if (i === index) s.className = 'on'; return s; }));
    });
  }

  function place() {
    cancelAnimationFrame(raf);
    const step = steps[index];
    if (!step || step.focus || step.center) return;
    const el = step.target && step.target();
    const r = el && (el.getBoundingClientRect ? el.getBoundingClientRect() : el);
    if (!r || !r.width) { spot.hidden = true; panel.classList.add('is-center'); return; }
    const pad = 10;
    spot.hidden = false;
    Object.assign(spot.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    panel.classList.remove('is-center');
    const pw = panel.offsetWidth, ph = panel.offsetHeight, gap = 18, m = 16;
    let left, top;
    if (r.bottom + gap + ph < innerHeight - m) { top = r.bottom + gap; left = r.left + r.width / 2 - pw / 2; }
    else if (r.top - gap - ph > m) { top = r.top - gap - ph; left = r.left + r.width / 2 - pw / 2; }
    else if (r.right + gap + pw < innerWidth - m) { left = r.right + gap; top = r.top + r.height / 2 - ph / 2; }
    else if (r.left - gap - pw > m) { left = r.left - gap - pw; top = r.top + r.height / 2 - ph / 2; }
    else { left = innerWidth - pw - m; top = innerHeight - ph - m; }
    panel.style.left = Math.max(m, Math.min(left, innerWidth - pw - m)) + 'px';
    panel.style.top = Math.max(m, Math.min(top, innerHeight - ph - m)) + 'px';
  }
  const replace = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };

  function go(i) {
    if (i < 0 || i >= steps.length) return;
    const prev = steps[index];
    if (prev && prev.leave) prev.leave();
    index = i;
    const step = steps[index];
    if (step.enter) step.enter();
    const isFocus = !!step.focus;

    dim.hidden = !(step.center || isFocus);
    focus.hidden = !isFocus;
    panel.hidden = isFocus;
    spot.hidden = true;

    const count = 'Step ' + (index + 1) + ' of ' + steps.length;
    if (isFocus) {
      fillFocus();
      byId('tour-focus-count').textContent = count;
      byId('tour-focus-title').textContent = val(step.title);
      byId('tour-focus-body').innerHTML = step.body();
      const stats = byId('tour-stats');
      const lit = ['views', 'likes', 'comments'].includes(step.focus) ? step.focus : null;
      stats.classList.toggle('has-lit', !!lit);
      stats.querySelectorAll('div').forEach(d => d.classList.toggle('lit', d.dataset.stat === lit || (step.focus === 'comments' && d.dataset.stat === 'eng')));
      // box office stays visible once revealed (and on the step after it)
      if (step.focus === 'deeper' && film.release) showRevenue();
      else byId('tour-revenue').hidden = true;
      focus.querySelector('[data-tour="next"]').focus({ preventScroll: true });
    } else {
      byId('tour-count').textContent = count;
      byId('tour-title').textContent = val(step.title);
      byId('tour-body').innerHTML = step.body();
      panel.classList.toggle('is-center', !!step.center);
      panel.querySelector('[data-tour="next"]').focus({ preventScroll: true });
      // let the page settle after scrolling or re-sorting, then point at the target
      setTimeout(place, reduceMotion.matches ? 0 : 450);
      place();
    }
    layer.querySelectorAll('[data-tour="back"]').forEach(b => { b.disabled = index === 0; b.style.visibility = index === 0 ? 'hidden' : 'visible'; });
    layer.querySelectorAll('[data-tour="next"]').forEach(b => { b.textContent = index === steps.length - 1 ? 'Finish' : 'Next'; });
    dots();
  }

  let opener = null;
  function start(e) {
    film = pickFilm();
    if (!film) return;
    opener = e && e.currentTarget;
    layer.hidden = false;
    document.documentElement.classList.add('tour-open');
    go(0);
  }
  function close() {
    const step = steps[index];
    if (step && step.leave) step.leave();
    index = -1;
    layer.hidden = true;
    document.documentElement.classList.remove('tour-open');
    if (opener) opener.focus({ preventScroll: true });
  }

  layer.addEventListener('click', e => {
    const action = e.target.closest('[data-tour]');
    if (!action) return;
    const a = action.dataset.tour;
    if (a === 'next') index === steps.length - 1 ? close() : go(index + 1);
    if (a === 'back') go(index - 1);
    if (a === 'close') close();
    if (a === 'compare') showRevenue();
  });
  document.addEventListener('keydown', e => {
    if (layer.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') go(index + 1);
    if (e.key === 'ArrowLeft') go(index - 1);
  });
  window.addEventListener('scroll', replace, { passive: true });
  window.addEventListener('resize', replace);

  document.querySelectorAll('[data-tour-start]').forEach(b => b.addEventListener('click', start));
  if (new URLSearchParams(location.search).get('tour') === '1') {
    // wait for the trailer ranking to load
    const begin = () => setTimeout(() => start(), 300);
    if (window.emberSpiral && window.emberSpiral.collection().length) begin();
    else addEventListener('ember:top', begin, { once: true });
  }
})();
