// Predict section (bottom of the home page), based on Bua's Predict Page Mockup.
// Scene 1 matches a pasted YouTube link against trailers in our dataset (a static page can't fetch
// live YouTube numbers). Scene 2 is a what-if builder with a DEMO score: placeholder weights, not a
// trained model, and it says so on screen. Swap in fitted coefficients from the dataset later.
(function () {
  const $ = id => document.getElementById(id);
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);

  // ---------- Scene 1: trailer link ----------
  const form = $('predict-link'), url = $('predict-url'), out = $('link-result');
  function videoId(text) {
    try {
      const u = new URL(text.trim());
      if (u.hostname.endsWith('youtu.be')) return u.pathname.slice(1).split('/')[0];
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/\/(?:shorts|embed)\/([\w-]{6,20})/);
      return m ? m[1] : '';
    } catch (e) { return /^[\w-]{11}$/.test(text.trim()) ? text.trim() : ''; }
  }
  function say(cls, text) {
    out.textContent = '';
    const p = document.createElement('p'); p.className = cls; p.textContent = text; out.append(p);
  }
  if (form) form.addEventListener('submit', async e => {
    e.preventDefault();
    const id = videoId(url.value);
    if (!id || !/^[\w-]{6,20}$/.test(id)) { say('link-error', 'That doesn’t look like a YouTube link. Try one like youtube.com/watch?v=…'); return; }
    say('link-empty', 'Looking for this trailer in our dataset…');
    try {
      const res = await fetch('../api/search-trailers.php?video_id=' + encodeURIComponent(id), { cache: 'no-store' });
      if (!res.ok) throw new Error('feed');
      const rows = await res.json();
      const hit = Array.isArray(rows) && rows.find(r => r.video_id === id);
      if (!hit) { say('link-empty', 'This trailer isn’t in our dataset yet, so we can’t match it. Set its details in Scene 2 below for a what-if estimate.'); return; }
      const views = +hit.views, eng = views ? (+hit.likes + +hit.comment_count) / views * 100 : 0;
      out.textContent = '';
      const card = document.createElement('div'); card.className = 'link-hit';
      const t = document.createElement('strong'); t.textContent = hit.title;
      const m = document.createElement('span'); m.textContent = (hit.channel_title || '') + ' · ' + fmt(views) + ' views · ' + eng.toFixed(1) + '% engagement';
      card.append(t, m); out.append(card);
    } catch (err) {
      say('link-error', 'Couldn’t reach the trailer data right now. Try again in a minute.');
    }
  });

  // ---------- Scene 2: build a trailer on the slate, then see where it lands in today's top 6 ----------
  // DEMO: the estimate below uses placeholder weights, and the page says so.
  const slate = $('slate'); if (!slate) return;
  const title = $('b-title'), studio = $('b-studio'), rating = $('b-rating'), day = $('b-day');
  const weeks = $('b-weeks'), len = $('b-len'), sequel = $('b-sequel');
  const chips = [...document.querySelectorAll('#b-genres button')];
  const list = $('lineup-list'), verdict = $('lineup-verdict'), stick = $('slate-stick');
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const STUDIO = { big: 6, mid: 2, indie: 0, short: -4 }, RATING = { G: -1, PG: 1, 'PG-13': 3, R: 0 };
  const called = true;   // the ranking is live from the start; no Action button
  let snapTimer;

  function score() {
    const w = +weeks.value, l = +len.value, g = chips.filter(c => c.getAttribute('aria-pressed') === 'true').length;
    let s = 50 + (w >= 3 && w <= 6 ? 8 : w < 3 ? 0 : -4) + (l <= 150 ? 5 : -5) + STUDIO[studio.value] + RATING[rating.value]
          + (/Thursday|Friday/.test(day.value) ? 3 : 0) + Math.min(g, 3) * 2 + (sequel.checked ? 6 : 0);
    return Math.max(15, Math.min(95, s));
  }
  function top() {
    const t = window.emberTop;
    return t && t.rows.length ? t.rows : [];
  }
  function render() {
    const rows = top().map(r => ({ ...r, yours: false }));
    if (!rows.length) return;
    const lo = Math.min(...rows.map(r => r.eng)), hi = Math.max(...rows.map(r => r.eng));
    if (called) {
      // Map the 15-95 demo score onto a little past the top 6's own range, so a trailer can land anywhere in it.
      const eng = lo * 0.7 + (score() - 15) / 80 * (hi * 1.15 - lo * 0.7);
      rows.push({ title: title.value.trim() || 'Untitled film', eng, yours: true });
    }
    rows.sort((a, b) => b.eng - a.eng);
    const max = rows[0].eng;
    // FLIP: remember where rows were, rebuild, then glide them from old to new spots.
    const before = new Map([...list.children].map(li => [li.dataset.key, li.getBoundingClientRect().top]));
    list.textContent = '';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      li.dataset.key = r.yours ? '__yours' : r.title;
      if (r.yours) li.className = 'is-yours';
      li.innerHTML = '<span class="lu-rank"></span><span class="lu-title"></span><span class="lu-eng"></span><span class="lu-bar"><i></i></span>';
      li.querySelector('.lu-rank').textContent = String(i + 1).padStart(2, '0');
      li.querySelector('.lu-title').textContent = r.title;
      li.querySelector('.lu-eng').textContent = (r.eng * 100).toFixed(1) + '%';
      li.querySelector('.lu-bar i').style.width = (r.eng / max * 100) + '%';
      list.append(li);
    });
    [...list.children].forEach(li => {
      const was = before.get(li.dataset.key), now = li.getBoundingClientRect().top;
      if (was == null) { li.animate([{ opacity: 0, transform: 'translateY(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' }); return; }
      if (was !== now) li.animate([{ transform: `translateY(${was - now}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    if (called) {
      const i = rows.findIndex(r => r.yours), name = rows[i].title;
      verdict.textContent = i === 0 ? `${name} would top today’s list.`
        : i === rows.length - 1 ? `${name} would land just below today’s top 6.`
        : `${name} would land at #${i + 1}, between ${rows[i - 1].title} and ${rows[i + 1].title}.`;
    }
  }
  function sync() {
    $('o-weeks').textContent = weeks.value;
    $('o-len').textContent = mmss(+len.value);
    if (called) render();
  }
  chips.forEach(c => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); sync(); slate.dispatchEvent(new Event('input')); }));
  [title, studio, rating, day, weeks, len, sequel].forEach(el => el.addEventListener('input', sync));
  slate.addEventListener('submit', e => e.preventDefault());
  // The clapper snaps once you pause after changing something.
  slate.addEventListener('input', () => {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { stick.classList.remove('snap'); void stick.offsetWidth; stick.classList.add('snap'); }, 450);
  });
  addEventListener('ember:top', render);
  sync(); render();
})();
