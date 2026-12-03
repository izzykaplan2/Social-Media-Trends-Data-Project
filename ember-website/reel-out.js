// The reel runs out: the film strip between the top 6 and Predict moves only with scroll.
// It slides right to left and comes to rest with its last, empty frame in the middle, which then lights up.
(function () {
  const track = document.getElementById('film-track');
  if (!track) return;
  const strip = track.parentElement;
  const last = track.querySelector('.frame-last');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function update() {
    const r = strip.getBoundingClientRect(), vh = innerHeight;
    // 0 when the strip enters at the bottom of the screen, 1 once it reaches 40% from the top.
    const p = still ? 1 : Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.6)));
    const endX = strip.clientWidth / 2 - (last.offsetLeft + last.offsetWidth / 2);
    const startX = endX + track.scrollWidth * 0.55;
    const eased = 1 - Math.pow(1 - p, 3);
    track.style.transform = `translateX(${startX + (endX - startX) * eased}px)`;
    last.classList.toggle('is-lit', p > 0.97);
  }
  let queued = false;
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
})();
