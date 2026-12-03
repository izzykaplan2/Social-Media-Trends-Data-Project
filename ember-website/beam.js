// Projector beam between the top 6 and Predict. The light starts at a small point high on the right
// and lands on the Predict heading. As you scroll in, it fades up and widens to cover the heading.
(function () {
  const beam = document.getElementById('beam');
  if (!beam) return;
  const bridge = beam.parentElement, head = document.querySelector('.predict-head h2');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function update() {
    const b = bridge.getBoundingClientRect(), h = head.getBoundingClientRect();
    const height = h.bottom - b.top + 20;
    beam.style.height = height + 'px';
    const W = b.width, srcX = W * 0.78;
    const p = still ? 1 : Math.min(1, Math.max(0, (innerHeight - b.top) / (innerHeight * 0.9)));
    const e = 1 - Math.pow(1 - p, 3);
    const left = h.left - b.left - 24, right = h.right - b.left + 24, mid = (left + right) / 2, half = (right - left) / 2 * (0.25 + 0.75 * e);
    beam.firstElementChild.style.clipPath = `polygon(${srcX - 3}px 0, ${srcX + 3}px 0, ${mid + half}px ${height}px, ${mid - half}px ${height}px)`;
    beam.style.opacity = e.toFixed(3);
  }
  let queued = false;
  const on = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  addEventListener('scroll', on, { passive: true });
  addEventListener('resize', on);
  update();
})();
