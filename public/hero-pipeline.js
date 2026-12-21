const pipeline = document.querySelector('#pipeline');
const steps = [...pipeline.querySelectorAll('[data-step]')];
const description = document.querySelector('#pipeline-description');
const motion = document.querySelector('#motionToggle');
const run = document.querySelector('#pipeline-run');
const status = document.querySelector('#pipeline-status');
const result = document.querySelector('#pipeline-result');
const date = document.querySelector('#pipeline-date');
const descriptions = [
  'Capture a published record from the City of Chicago.',
  'Map source fields into a consistent, documented schema.',
  'Retain a dated snapshot alongside its source and record identifiers.',
  'Retrieve the structured record through our public API preview.'
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const packets = document.querySelector('#pipeline-packets');
const sourceRows = [...pipeline.querySelectorAll('.mapping-cell.source')];
const outputRows = [...pipeline.querySelectorAll('.mapping-cell.output')];
const sourceHeading = pipeline.querySelector('.mapping-heading.source');
const storage = pipeline.querySelector('.pipeline-storage');
const endpoint = pipeline.querySelector('.pipeline-api');
const answer = pipeline.querySelector('.pipeline-result');
const phaseDuration = 4400;
let active = 0, playing = !reduced.matches, visible = true, timer;
let timeouts = [], signals = [], serial = 0;
function clearFlow() {
  serial++;
  timeouts.forEach(clearTimeout);
  timeouts = [];
  signals.forEach(animation => animation.cancel());
  signals = [];
  packets.replaceChildren();
  pipeline.querySelectorAll('.packet-arrival').forEach(node => node.classList.remove('packet-arrival'));
  pipeline.classList.remove('is-demonstrating');
}
function after(ms, callback) {
  const current = serial;
  timeouts.push(setTimeout(() => { if (serial === current) callback(); }, ms));
}
function arrival(node) {
  node.classList.remove('packet-arrival');
  // Restart the brief arrival highlight without changing the layout.
  void node.offsetWidth;
  node.classList.add('packet-arrival');
}
function carry(label, from, to, duration = 880, curve = false) {
  if (reduced.matches || !visible || document.hidden || !from || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), frame = pipeline.getBoundingClientRect();
  const chip = document.createElement('span');
  chip.className = 'data-packet';
  chip.textContent = label;
  packets.append(chip);
  // Coordinates are measured from real DOM elements so the flow follows the responsive layout.
  const w = chip.offsetWidth, h = chip.offsetHeight;
  const clamp = (value, max) => Math.max(5, Math.min(max - 5, value));
  const position = (r) => ({
    x: clamp(r.left + r.width / 2 - frame.left - w / 2, frame.width - w),
    y: clamp(r.top + r.height / 2 - frame.top - h / 2, frame.height - h)
  });
  const start = position(a), end = position(b);
  const mid = curve ? { x: end.x, y: start.y + (end.y - start.y) * .42 } : { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const place = p => 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px)';
  const animation = chip.animate([
    { transform: place(start) + ' scale(.78)', opacity: 0, offset: 0 },
    { transform: place(start) + ' scale(1)', opacity: 1, offset: .12 },
    { transform: place(mid) + ' scale(1)', opacity: 1, offset: .53 },
    { transform: place(end) + ' scale(1)', opacity: 1, offset: .85 },
    { transform: place(end) + ' scale(.77)', opacity: 0, offset: 1 }
  ], { duration, easing: 'cubic-bezier(.35,0,.2,1)', fill: 'both' });
  const current = serial;
  signals.push(animation);
  animation.onfinish = () => {
    chip.remove();
    if (serial === current) arrival(to);
  };
}
function animateFlow(index) {
  clearFlow();
  if (reduced.matches || !visible || document.hidden || typeof Element.prototype.animate !== 'function') return;
  pipeline.classList.add('is-demonstrating');
  if (index === 0) {
    after(150, () => carry('Record #2646831', steps[0], sourceHeading, 1000, true));
    sourceRows.forEach((row, i) => after(1300 + i * 440, () => arrival(row)));
  } else if (index === 1) {
    sourceRows.forEach((row, i) => after(170 + i * 1040, () => carry(row.querySelector('strong').textContent, row, outputRows[i], 950)));
  } else if (index === 2) {
    after(150, () => carry('Record #2646831', outputRows[2], storage, 1200, true));
  } else {
    // This is an illustrative delivery flow; it never sends an automatic network request.
    after(170, () => carry('Record #2646831', storage, endpoint, 1100, true));
    after(1500, () => carry('JSON · Pass', endpoint, answer, 1250, true));
  }
  after(4100, () => pipeline.classList.remove('is-demonstrating'));
}
function showStep(index, animate = false) {
  active = index;
  pipeline.dataset.step = String(index);
  steps.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
  description.textContent = descriptions[index];
  if (animate) animateFlow(index);
}
function schedule() {
  clearInterval(timer);
  clearFlow();
  pipeline.classList.toggle('is-playing', playing && visible && !document.hidden);
  if (playing && visible && !document.hidden && !reduced.matches) {
    animateFlow(active);
    timer = setInterval(() => showStep((active + 1) % steps.length, true), phaseDuration);
  }
}
function setPlaying(value) {
  playing = value;
  motion.textContent = playing ? 'Pause' : 'Play';
  motion.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
  schedule();
}
steps.forEach((button,i) => {
  button.disabled = false;
  button.addEventListener('click', () => { setPlaying(false); showStep(i, true); });
});
motion.hidden = reduced.matches;
motion.addEventListener('click', () => setPlaying(!playing));
reduced.addEventListener('change', event => { motion.hidden = event.matches; setPlaying(!event.matches); });
document.addEventListener('visibilitychange', schedule);
window.addEventListener('resize', () => { clearFlow(); if (playing) schedule(); });
if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
  const next = entries[0].isIntersecting;
  if (next !== visible) { visible = next; schedule(); }
}, { threshold: 0.1 }).observe(pipeline);
setPlaying(playing);
run.hidden = false;
run.addEventListener('click', async () => {
  setPlaying(false);
  showStep(3);
  run.disabled = true;
  status.textContent = 'Requesting historical snapshot…';
  try {
    const response = await fetch('/api/agent-data?dataset=chicago-food-inspections&limit=1&mode=snapshot');
    if (!response.ok) throw new Error('Preview unavailable');
    const data = await response.json();
    const record = data.records?.[0];
    if (data.data_mode !== 'snapshot' || data.count !== 1 || record?.inspection_id !== '2646831') throw new Error('Unexpected snapshot');
    result.textContent = record.result || 'Not reported';
    const parsed = new Date(record.inspection_date + 'T00:00:00Z');
    if (!Number.isNaN(parsed.valueOf())) date.textContent = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed);
    status.textContent = 'HTTP ' + response.status + ' · 1 historical record';
    clearFlow();
    carry('JSON · ' + (record.result || 'Result'), endpoint, answer, 850, true);
  } catch {
    status.textContent = 'API unavailable · saved example shown';
  } finally {
    run.disabled = false;
  }
});
