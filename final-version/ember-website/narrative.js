// Matching releases from the team's box_office_2000_2024 import.
// Each entry holds the release title, year, worldwide, domestic and international gross in USD.
const releases = {
  coOKvrsmQiI: ['Rampage', 2018, 428128233, 101028233, 327100000],
  '8-Cjsnq8kVU': ['Deadpool 2', 2018, 734546611, 318491426, 416055185],
  ZJDMWVZta3M: ['Incredibles 2', 2018, 1242805359, 608581744, 634223615],
  p9wE8dyzEJE: ['A Quiet Place', 2018, 340939361, 188024361, 152915000],
  jr9QtXwC9vc: ['The Greatest Showman', 2017, 434993183, 174340174, 260653009],
  fNtLIcyjsnI: ['Game Night', 2018, 117679066, 69179066, 48500000],
  uiA4B5Y63IQ: ['The Shape of Water', 2017, 195243464, 63859435, 131384029]
};
const byId = id => document.getElementById(id);
const picker = byId('story-film');
const metrics = [...document.querySelectorAll('#story-stats > div')];
const notes = [...document.querySelectorAll('.story-notes section')];
const number = new Intl.NumberFormat('en-US');
const money = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0});
let trailers = window.emberRankingSnapshot;
let comparisonVersion = 0;

function populate(id) {
  picker.replaceChildren(...trailers.map(row => new Option(row.title, row.video_id)));
  picker.value = trailers.some(row => row.video_id === id) ? id : trailers[0].video_id;
  showTrailer();
}

function showTrailer() {
  comparisonVersion++;
  const film = trailers.find(row => row.video_id === picker.value);
  const values = [film.views, film.likes, film.comment_count].map(Number);
  byId('story-title').textContent = film.title;
  const image = byId('story-image');
  image.hidden = false;
  image.onerror = () => { image.hidden = true; };
  image.src = film.video_id === 'jr9QtXwC9vc' ? 'assets/greatest-showman-trailer.jpg' :
    'https://i.ytimg.com/vi/' + encodeURIComponent(film.video_id) + '/hqdefault.jpg';
  metrics.forEach((metric,i) => { metric.querySelector('dd').textContent = number.format(values[i]); });
  byId('reach-copy').textContent = 'This upload reached ' + number.format(values[0]) + ' recorded views. A repeat play counts toward that total, so views alone can’t tell us how many people saw it.';
  byId('likes-copy').textContent = 'Viewers left ' + number.format(values[1]) + ' likes. A like records a reaction to the trailer; buying a ticket is another decision.';
  const rate = values[0] ? ((values[1] + values[2]) / values[0] * 100).toFixed(1) + '%' : 'unavailable';
  byId('comments-copy').textContent = 'This upload drew ' + number.format(values[2]) + ' comments. Adding likes and comments, then dividing by views, gives an engagement rate of ' + rate + '.';
  byId('compare').setAttribute('aria-expanded','false');
  byId('revenue').hidden = true;
}

function highlight() {
  const target = window.innerHeight * (window.innerWidth <= 700 ? .72 : .54);
  let active = 0;
  notes.forEach((note,i) => { if (note.getBoundingClientRect().top <= target) active = i; });
  metrics.forEach((metric,i) => metric.classList.toggle('lit', i === active));
  document.querySelector('.story-film').classList.toggle('enlarged', notes[0].getBoundingClientRect().top <= target);
}
window.addEventListener('scroll', highlight, {passive:true});
window.addEventListener('resize', highlight);
highlight();
function renderRevenue(title, amounts, note) {
  byId('revenue-title').textContent = title;
  byId('revenue-note').textContent = note;
  const list = byId('receipts');
  list.replaceChildren();
  if (!amounts) return;
  ['Worldwide','Domestic','International'].forEach((label,i) => {
    const group = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = amounts[i] == null || amounts[i] === '' ? 'Unavailable' : money.format(amounts[i]);
    group.append(dt,dd);
    list.append(group);
  });
}
byId('compare').addEventListener('click',async () => {
  const release = releases[picker.value];
  const film = trailers.find(row => row.video_id === picker.value);
  const version = ++comparisonVersion;
  const sourceNote = 'Worldwide includes domestic and international sales. Figures are in US dollars.';
  if (release) {
    renderRevenue(release[0] + ' (' + release[1] + ')', release.slice(2), 'Class box-office dataset. ' + sourceNote);
  } else {
    renderRevenue(film.title, null, 'No matching theatrical release in our comparison data. Choose Rampage above to see a film with reported revenue.');
  }
  byId('compare').setAttribute('aria-expanded','true');
  const panel = byId('revenue');
  panel.hidden = false;
  panel.focus({preventScroll:true});
  panel.scrollIntoView({block:'start'});
  if (!release || location.protocol === 'file:') return;
  try {
    const response = await fetch('../api/boxoffice.php?search=' + encodeURIComponent(release[0]));
    if (!response.ok) return;
    const data = await response.json();
    const match = data.find(row => row.title.toLowerCase() === release[0].toLowerCase() && Number(row.year) === release[1]);
    if (version === comparisonVersion && match) {
      renderRevenue(release[0] + ' (' + release[1] + ')', [match.worldwide,match.domestic,match.foreign], 'Class database. ' + sourceNote);
    }
  } catch { /* The verified release from the class import is already displayed. */ }
});
const requested = new URLSearchParams(location.search).get('trailer') || 'coOKvrsmQiI';
populate(requested);
let interacted = false;
picker.addEventListener('change', () => { interacted = true; showTrailer(); });
if (location.protocol !== 'file:') {
  fetch('../api/top-trailers.php?scope=collection').then(r => r.ok ? r.json() : null).then(data => {
    if (Array.isArray(data) && data.length && !interacted && byId('revenue').hidden) {
      trailers = data;
      populate(requested);
    }
  }).catch(() => {});
}
