// Full ranking table on the homepage: every trailer in the YouTube trending data, sortable.
// Data: EmberSite08/ranking_board.php (one row per video: peak views/likes/comments, days trending,
// views gained while trending, first trending day). If that can't be reached, the saved snapshot
// in ranking-snapshot.js is used, which has no days or views gained.
(function () {
  const $ = id => document.getElementById(id);
  const body = $('board-body');
  if (!body) return;

  const JSON_URL = 'EmberSite08/ranking_board.php';
  const PAGE = 25;
  const LABEL = { gain: 'views gained', days: 'days trending', views: 'views', likes: 'likes', comments: 'comments', eng: 'engagement' };
  let rows = [], sortKey = 'gain', shown = PAGE, hasDays = true;

  const num = n => Number(n || 0).toLocaleString();
  const value = (r, k) => k === 'eng' ? (r.eng * 100).toFixed(2) + '%'
    : (k === 'gain' || k === 'days') && !hasDays ? '—' : num(r[k]);
  const dateText = d => {
    if (!d) return '—';
    const t = new Date(d + 'T00:00:00');
    return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  function load(data, full) {
    hasDays = full;
    const seen = new Map();
    for (const r of data) {
      const views = +r.views, likes = +r.likes, comments = +r.comment_count;
      const row = { video_id: r.video_id, title: r.title, channel: r.channel_title || '', views, likes, comments,
        days: +r.days || 0, gain: +r.gain || 0, first: r.first_trended || '', eng: views ? (likes + comments) / views : 0 };
      const old = seen.get(row.video_id);
      if (!old || row.views > old.views) seen.set(row.video_id, row);   // snapshot can hold one row per day
    }
    rows = [...seen.values()];
    if (!hasDays && (sortKey === 'gain' || sortKey === 'days')) sortKey = 'views';
    document.querySelectorAll('#board [data-board-sort="gain"], #board [data-board-sort="days"]')
      .forEach(b => { b.disabled = !hasDays; });
    render();
  }

  function render() {
    const q = $('board-query').value.trim().toLowerCase();
    const list = rows
      .filter(r => !q || r.title.toLowerCase().includes(q) || r.channel.toLowerCase().includes(q))
      .sort((a, b) => b[sortKey] - a[sortKey] || b.views - a.views || a.video_id.localeCompare(b.video_id));
    body.textContent = '';
    list.slice(0, shown).forEach((r, i) => {
      const tr = document.createElement('tr');
      const cell = (text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.append(td); return td; };
      cell(i + 1, 'num');
      const t = cell('');
      const a = document.createElement('a');
      a.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(r.video_id);
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = r.title;   // database text stays plain text
      const ch = document.createElement('span'); ch.className = 'board-channel'; ch.textContent = r.channel;
      t.append(a, ch);
      cell(dateText(r.first), 'nowrap');
      for (const k of ['gain', 'views', 'likes', 'comments', 'eng', 'days']) cell(value(r, k), 'num' + (k === sortKey ? ' is-sorted' : ''));
      body.append(tr);
    });
    document.querySelectorAll('#board [data-board-sort]').forEach(b => {
      const on = b.dataset.boardSort === sortKey;
      if (b.closest('th')) b.closest('th').setAttribute('aria-sort', on ? 'descending' : 'none');
      else b.setAttribute('aria-pressed', String(on));
    });
    $('board-sub').textContent = rows.length
      ? `${rows.length} trailers from the YouTube trending data (Nov 2017 – Jun 2018), ranked by ${LABEL[sortKey]}.`
      : '';
    $('board-status').textContent = !rows.length ? 'Loading the ranking…'
      : q ? `${list.length} of ${rows.length} trailers match “${$('board-query').value.trim()}”`
      : hasDays ? `Showing ${Math.min(shown, list.length)} of ${list.length}.`
      : `Showing ${Math.min(shown, list.length)} of ${list.length} saved trailers. Days trending and views gained need the live database.`;
    $('board-more').hidden = list.length <= shown;
  }

  document.querySelectorAll('#board [data-board-sort]').forEach(b => b.addEventListener('click', () => {
    sortKey = b.dataset.boardSort; shown = PAGE; render();
  }));
  $('board-query').addEventListener('input', () => { shown = PAGE; render(); });
  $('board-more').addEventListener('click', () => { shown += PAGE; render(); });

  render();
  fetch(JSON_URL, { cache: 'no-store' })
    .then(res => { if (!res.ok) throw new Error('feed'); return res.json(); })
    .then(data => { if (!Array.isArray(data) || !data.length) throw new Error('feed'); load(data, true); })
    .catch(() => load(window.emberRankingSnapshot || [], false));
})();
