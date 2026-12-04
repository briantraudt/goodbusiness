const dock = document.querySelector('.question-dot');
const plane = dock.querySelector('img');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let flight;

async function launch() {
  try {
    await Promise.all([document.fonts.ready, plane.decode()]);
  } catch {
    return;
  }
  if (reducedMotion.matches || document.hidden || !dock.isConnected) return;
  const { left, top, width, height } = dock.getBoundingClientRect();
  // Path coordinates are relative to the dot. Finish with a vertical descent.
  const x = width / 2;
  const y = height / 2;
  const startX = innerWidth * .07 - left;
  const startY = Math.max(24, top * .46) - top;
  const crestY = Math.max(18, top * .16) - top;
  const path = `path("M ${startX} ${startY} C ${startX * .70} ${crestY}, ${x} ${crestY}, ${x} ${y}")`;
  // The nose of the homepage artwork points 38 degrees above horizontal.
  const cruiseScale = Math.min(5, Math.max(2.6, innerWidth * .065 / width));
  const frame = (distance, scale) => ({
    offsetPath: path, offsetPosition: '0px 0px', offsetRotate: 'auto 38deg',
    offsetDistance: distance, transform: `scale(${scale})`
  });
  flight?.cancel();
  flight = plane.animate([
    frame('0%', cruiseScale),
    { ...frame('52%', cruiseScale * .82), offset: .52 },
    frame('100%', 1)
  ], { duration: 2300, easing: 'cubic-bezier(.25,.1,.25,1)' });
  dock.classList.add('is-flying');
  flight.onfinish = flight.oncancel = event => {
    if (event.target !== flight) return;
    dock.classList.remove('is-flying');
    flight = undefined;
  };
}

if (plane.animate && CSS.supports('offset-path', 'path("M 0 0 L 1 1")')) {
  launch();
  window.addEventListener('pageshow', event => { if (event.persisted) launch(); });
  const land = () => flight?.cancel();
  reducedMotion.addEventListener('change', land);
  window.addEventListener('resize', land);
  window.addEventListener('pagehide', land);
}
