const stages = [
  ['lot', 'Open land'],
  ['foundation', '30 days to foundation'],
  ['set', '45 days to initial framing'],
  ['roof', '60 days till frame complete'],
  ['exterior', '90 days to completion and permitting'],
  ['finished', '120 days to move in']
];
const frames = document.querySelector('#frames');
const scene = frames.closest('main');
const progress = document.querySelector('#progress');
const scrubber = progress.parentElement;
const caption = document.querySelector('#slider-caption');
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
  }
  const position = value * (pictures.length - 1);
  const lower = Math.floor(position);
  const transition = position - lower;
  const stage = value > 0 ? Math.max(1, Math.round(position)) : 0;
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
  const milestone = stages[stage][1];
  if (scene.classList.contains('has-scrubbed')) {
    const label = stage === 0 ? '' : milestone;
    if (caption.textContent !== label) caption.textContent = label;
  }
  const stageDescription = complete ? 'Welcome Home! ' + milestone : milestone;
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
