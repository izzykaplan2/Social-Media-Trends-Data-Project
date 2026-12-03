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

  // ---------- Scene 2: build a trailer (demo score) ----------
  const studio = $('b-studio'), weeks = $('b-weeks'), len = $('b-len'), sequel = $('b-sequel');
  const chips = [...document.querySelectorAll('#b-genres button')];
  if (!studio) return;
  const STUDIO = { big: 6, mid: 2, indie: 0, short: -4 };
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function update() {
    const w = +weeks.value, l = +len.value;
    $('o-weeks').textContent = w;
    $('o-len').textContent = mmss(l);
    const genres = chips.filter(c => c.getAttribute('aria-pressed') === 'true').length;
    const parts = [
      ['Release timing', w >= 3 && w <= 6 ? 8 : w < 3 ? 0 : -4],
      ['Trailer length', l <= 150 ? 5 : -5],
      ['Studio', STUDIO[studio.value]],
      ['Genres', Math.min(genres, 3) * 2]
    ];
    if (sequel.checked) parts.push(['Franchise', 6]);
    const score = Math.max(15, Math.min(95, 50 + parts.reduce((a, p) => a + p[1], 0)));
    $('b-score').textContent = genres ? score : '--';
    $('b-range').textContent = genres ? 'out of 100 (demo)' : 'Pick at least one genre';
    $('b-bar').style.width = (genres ? score : 0) + '%';
    const d = $('b-drivers'); d.textContent = '';
    parts.forEach(([k, v]) => {
      const s = document.createElement('span');
      s.className = 'driver ' + (v > 0 ? 'up' : v < 0 ? 'down' : '');
      s.textContent = k + ' ' + (v > 0 ? '+' : '') + v;
      d.append(s);
    });
  }
  chips.forEach(c => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); update(); }));
  [studio, weeks, len, sequel].forEach(el => el.addEventListener('input', update));
  update();
})();
