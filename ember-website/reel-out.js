// Film ribbon between the top 6 and Predict: the holes and frames slide along the curve, only as you scroll.
(function () {
  const holes = document.getElementById('fw-holes'), frames = document.getElementById('fw-frames');
  if (!holes) return;
  const wave = holes.ownerSVGElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function update() {
    if (still) return;
    const r = wave.getBoundingClientRect();
    const p = (innerHeight - r.top) / (innerHeight + r.height);   // 0 entering at the bottom, 1 leaving at the top
    const off = -p * 900;
    holes.style.strokeDashoffset = off;
    frames.style.strokeDashoffset = off;
  }
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }, { passive: true });
  update();
})();
