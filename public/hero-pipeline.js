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
let active = 0, playing = !reduced.matches, visible = true, timer;
function showStep(index) {
  active = index;
  pipeline.dataset.step = String(index);
  steps.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
  description.textContent = descriptions[index];
}
function schedule() {
  clearInterval(timer);
  pipeline.classList.toggle('is-playing', playing && visible && !document.hidden);
  if (playing && visible && !document.hidden) timer = setInterval(() => showStep((active + 1) % steps.length), 3100);
}
function setPlaying(value) {
  playing = value;
  motion.textContent = playing ? 'Pause' : 'Play';
  motion.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
  schedule();
}
steps.forEach((button,i) => {
  button.disabled = false;
  button.addEventListener('click', () => { setPlaying(false); showStep(i); });
});
motion.hidden = reduced.matches;
motion.addEventListener('click', () => setPlaying(!playing));
reduced.addEventListener('change', event => { motion.hidden = event.matches; setPlaying(!event.matches); });
document.addEventListener('visibilitychange', schedule);
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { visible = entries[0].isIntersecting; schedule(); }, { threshold: 0.1 }).observe(pipeline);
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
  } catch {
    status.textContent = 'API unavailable · saved example shown';
  } finally {
    run.disabled = false;
  }
});
