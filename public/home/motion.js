const stage = document.querySelector('.stage');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if (!document.documentElement.classList.contains('type-only')) {
  let enabled = !reducedMotion.matches;

  function updateMotion() {
    stage.setAttribute('aria-checked', String(enabled));
    stage.classList.toggle('flying', enabled && !document.hidden);
    if (!enabled) {
      stage.style.removeProperty('--bank');
      stage.style.removeProperty('--pitch');
    }
  }

  function toggle() {
    enabled = !enabled;
    updateMotion();
  }

  stage.setAttribute('role', 'switch');
  stage.setAttribute('aria-label', 'Animate the paper airplane');
  stage.tabIndex = 0;
  stage.addEventListener('click', toggle);
  stage.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) toggle();
    }
  });
  stage.addEventListener('pointermove', event => {
    if (!enabled || event.pointerType !== 'mouse') return;
    const bounds = stage.getBoundingClientRect();
    stage.style.setProperty('--bank', ((event.clientX - bounds.left) / bounds.width - .5) * 12 + 'deg');
    stage.style.setProperty('--pitch', (.5 - (event.clientY - bounds.top) / bounds.height) * 8 + 'deg');
  });
  stage.addEventListener('pointerleave', () => {
    stage.style.removeProperty('--bank');
    stage.style.removeProperty('--pitch');
  });
  reducedMotion.addEventListener('change', () => {
    enabled = !reducedMotion.matches;
    updateMotion();
  });
  document.addEventListener('visibilitychange', updateMotion);
  updateMotion();
}
