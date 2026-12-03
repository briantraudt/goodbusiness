const stages = [
  ['lot', 'Open land'],
  ['foundation', '30 days to foundation'],
  ['set', 'Day 45 · Modules set in place'],
  ['roof', '60 days till frame complete'],
  ['exterior', '90 days to completion and permitting'],
  ['finished', '120 days to move in']
];
const frames = document.querySelector('#frames');
const scene = frames.closest('main');
const progress = document.querySelector('#progress');
const scrubber = progress.parentElement;
const caption = document.querySelector('#slider-caption');
const openingPrompt = caption.textContent;
const timelineLabel = document.querySelector('#timeline-label');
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
  progress.value = String(Math.round(Math.max(0, Math.min(1, next)) * Number(progress.max)));
  const value = Number(progress.value) / Number(progress.max);
  if (value > 0 && !scene.classList.contains('has-scrubbed')) {
    scene.classList.add('has-scrubbed');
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
  const complete = progress.value === progress.max;
  const milestone = complete ? 'Welcome Home!' : stages[stage][1];
  const label = value === 0 ? openingPrompt : milestone;
  if (caption.textContent !== label) caption.textContent = label;
  timelineLabel.hidden = value === 0 || complete;
  if (value === 0) {
    progress.setAttribute('aria-describedby', caption.id);
  } else {
    progress.removeAttribute('aria-describedby');
  }
  const description = timelineLabel.hidden ? milestone : timelineLabel.textContent + ': ' + milestone;
  progress.setAttribute('aria-valuetext', description + ', ' + Math.round(value * 100) + ' percent');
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
