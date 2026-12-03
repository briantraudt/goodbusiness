const button = document.querySelector('.flight');
const plane = button.querySelector('img');
const page = document.querySelector('.page');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let flight;

function land() {
  flight?.cancel();
  flight = undefined;
  button.setAttribute('aria-label', 'Replay the paper plane flight');
}

function launch() {
  land();
  const area = page.getBoundingClientRect();
  const dock = button.getBoundingClientRect();
  const x = dock.left + dock.width / 2 - area.left;
  const y = dock.top + dock.height / 2 - area.top;
  const w = area.width, h = area.height;
  const cruiseWidth = Math.min(116, Math.max(44, w * .085));
  const turnX = Math.max(x, w - cruiseWidth * .65);
  const approachY = y + Math.min(.13 * h, 110);

  // Curve around the words, then pull up to the baseline from below.
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', [
    `M ${.17*w} ${.25*h}`,
    `C ${.34*w} ${.12*h}, ${.73*w} ${.10*h}, ${.83*w} ${.23*h}`,
    `S ${turnX} ${y - .09*h}, ${turnX} ${y}`,
    `C ${turnX} ${approachY}, ${x} ${approachY}, ${x} ${y}`
  ].join(' '));

  const length = path.getTotalLength();
  const frames = [];
  let previousAngle;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const point = path.getPointAtLength(t * length);
    const next = path.getPointAtLength(Math.min(length, t * length + 1));
    const prev = path.getPointAtLength(Math.max(0, t * length - 1));
    // The artwork's nose already points 38 degrees above horizontal.
    let angle = Math.atan2(next.y - prev.y, next.x - prev.x) * 180 / Math.PI + 38;
    if (previousAngle !== undefined) angle += 360 * Math.round((previousAngle - angle) / 360);
    previousAngle = angle;
    const shrink = Math.min(1, Math.max(0, (t - .52) / .48));
    const scale = 1 + (cruiseWidth / dock.width - 1) * (1 - shrink * shrink * (3 - 2 * shrink));
    frames.push({transform: `translate(${point.x-x}px, ${point.y-y}px) rotate(${angle}deg) scale(${scale})`});
  }
  flight = plane.animate(frames, {duration: 4200, easing: 'cubic-bezier(.3,0,.35,1)'});
  flight.onfinish = land;
  button.setAttribute('aria-label', 'Finish the paper plane flight');
}

if (!document.documentElement.classList.contains('type-only') && typeof plane.animate === 'function') {
  button.disabled = false;
  button.addEventListener('click', () => flight ? land() : launch());
  reducedMotion.addEventListener('change', land);
  window.addEventListener('resize', land);
  Promise.all([document.fonts.ready, plane.decode()]).then(() => {
    if (!flight && !reducedMotion.matches && !document.hidden) launch();
  }).catch(land);
}
