const stages = [
  ['lot', 'Open land'],
  ['foundation', 'Foundation in place'],
  ['set', 'Setting the modules'],
  ['roof', 'Roof taking shape'],
  ['exterior', 'Exterior complete'],
  ['finished', 'Move-in day']
];
const frames = document.querySelector('#frames');
const scene = frames.closest('main');
const progress = document.querySelector('#progress');
const scrubber = progress.parentElement;
const greeting = scene.querySelector('.road-greeting');
const pictures = [frames.firstElementChild];
for (const [name] of stages.slice(1)) {
  const frame = pictures[0].cloneNode(true);
  frame.style.visibility = 'hidden';
  frame.querySelector('source').srcset = 'media/portrait/' + name + '.webp';
  const image = frame.querySelector('img');
  image.removeAttribute('fetchpriority');
  image.src = 'media/' + name + '.webp';
  frames.append(frame);
  pictures.push(frame);
}

let dragPointer = null;
function render(next) {
  const value = Math.max(0, Math.min(1, next));
  if (value > 0 && !scene.classList.contains('has-scrubbed')) {
    scene.classList.add('has-scrubbed');
    progress.removeAttribute('aria-describedby');
    const heading = scene.querySelector('h1');
    const motion = heading.getAnimations().map(animation => animation.finished);
    Promise.allSettled(motion).then(() => {
      heading.textContent = 'Contact us today for our special financing rates.';
    });
  }
  const position = value * (pictures.length - 1);
  const lower = Math.floor(position);
  const transition = position - lower;
  const stage = Math.round(position);
  // Each pair of matched photos gets a soft, spatial reveal. Reversing a drag
  // recreates the exact same frame, including between two construction stages.
  for (const [index, picture] of pictures.entries()) {
    const incoming = index === lower + 1 && transition > 0;
    picture.style.visibility = index === lower || incoming ? 'visible' : 'hidden';
    const front = -20 + transition * 140;
    const mask = incoming ? 'linear-gradient(90deg, black ' + (front - 20) + '%, transparent ' + (front + 20) + '%)' : 'none';
    picture.style.maskImage = mask;
    picture.style.webkitMaskImage = mask;
  }
  progress.value = String(Math.round(value * 1000));
  const complete = progress.value === progress.max;
  greeting.hidden = !complete;
  const stageDescription = complete ? 'Welcome Home! Move-in day' : stages[stage][1];
  progress.setAttribute('aria-valuetext', stageDescription + ', ' + Math.round(value * 100) + ' percent');
  scrubber.style.setProperty('--pos', (value * 100) + '%');
}
progress.addEventListener('input', () => render(Number(progress.value) / 1000));

function scenePosition(event) {
  const bounds = frames.getBoundingClientRect();
  return (event.clientX - bounds.left) / bounds.width;
}
frames.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  dragPointer = event.pointerId;
  frames.setPointerCapture(event.pointerId);
  render(scenePosition(event));
});
frames.addEventListener('pointermove', event => {
  if (event.pointerId === dragPointer) render(scenePosition(event));
});
frames.addEventListener('lostpointercapture', () => { dragPointer = null; });
render(0);

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#home-navigation');
function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
}
menuToggle.addEventListener('click', () => {
  const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!expanded));
});
document.addEventListener('pointerdown', event => {
  if (!menuToggle.contains(event.target) && !navigation.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuToggle.focus();
  }
});
menuToggle.addEventListener('blur', closeMenu);
window.matchMedia('(max-width: 720px)').addEventListener('change', closeMenu);
