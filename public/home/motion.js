import { draw } from './renderer.js';

(() => {
  const canvas = document.querySelector('.stage canvas');
  const stage = canvas.closest('.stage');
  const ctx = canvas.getContext('2d');
  if (!ctx || document.documentElement.classList.contains('type-only')) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let wantsMotion = !reduced.matches;
  let visible = true;
  let frame = 0;
  let time = 0;
  let lastPaint;
  let width = 0;
  let height = 0;
  let targetX = 0, targetY = 0, leanX = 0, leanY = 0;
  function paint() {
    draw(ctx,time,width,height,leanX,leanY);
    stage.classList.add('ready');
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    width = Math.max(1,Math.round(bounds.width*dpr));
    height = Math.max(1,Math.round(bounds.height*dpr));
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width; canvas.height=height;
    }
    paint();
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (lastPaint !== undefined && now-lastPaint < 1000/32) return;
    if (lastPaint !== undefined) time += Math.min((now-lastPaint)/1000,.12);
    lastPaint = now;
    leanX += (targetX-leanX)*.105;
    leanY += (targetY-leanY)*.105;
    paint();
  }
  function update() {
    const running = wantsMotion && visible && !document.hidden;
    if (running && !frame) { lastPaint=undefined; frame=requestAnimationFrame(tick); }
    if (!running && frame) { cancelAnimationFrame(frame); frame=0; lastPaint=undefined; }
    stage.setAttribute('aria-checked', String(wantsMotion));
  }
  function toggleMotion() {
    wantsMotion = !wantsMotion;
    update();
  }
  stage.setAttribute('aria-description', stage.getAttribute('aria-label'));
  stage.setAttribute('role', 'switch');
  stage.setAttribute('aria-label', 'Animate the paper airplane');
  stage.tabIndex = 0;
  stage.addEventListener('click', toggleMotion);
  stage.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) toggleMotion();
    }
  });
  reduced.addEventListener('change',event => { wantsMotion=!event.matches; update(); });
  document.addEventListener('visibilitychange',update);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize',resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; update(); }).observe(stage);
  }
  stage.addEventListener('pointermove', event => {
    if (event.pointerType!=='mouse' || !wantsMotion) return;
    const b=stage.getBoundingClientRect();
    targetX = 2*(event.clientX-b.left)/b.width-1;
    targetY = 2*(event.clientY-b.top)/b.height-1;
  });
  stage.addEventListener('pointerleave', () => {targetX=0; targetY=0;});
  resize(); update();
})();
