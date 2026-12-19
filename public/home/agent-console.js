// This is an actual client of Agent Data, not a simulated terminal.
// It automatically reads the static catalog only on wide desktops;
// a source-attributed historical sample is requested on a deliberate button press.
const panel = document.querySelector('.agent-console');
const desktop = matchMedia('(min-width: 1280px) and (min-height: 700px)');
const catalogURL = '/agent-data/catalog.json';
const dataURL = '/api/agent-data?dataset=chicago-food-inspections&limit=1&mode=snapshot';
const status = panel.querySelector('.console-status');
const path = panel.querySelector('.console-path');
const params = panel.querySelector('.console-params');
const output = panel.querySelector('.console-output');
const responseBox = panel.querySelector('.console-response');
const run = panel.querySelector('.console-run');
const raw = panel.querySelector('.console-raw');
let active = null;
let mode = 'catalog';
let started = false;

function excerpt(payload, type) {
  if (type === 'catalog') {
    if (!Array.isArray(payload.datasets)) throw new Error('Unexpected catalog response');
    const dataset = payload.datasets.find(entry => entry.id === 'chicago-food-inspections');
    if (!dataset?.source?.publisher || !dataset?.source?.dataset_id || !dataset?.access_status) throw new Error('Dataset not found in catalog');
    // This excerpt is taken from a real dataset entry, not an invented response.
    return { id: dataset.id, access_status: dataset.access_status, source: { publisher: dataset.source.publisher, dataset_id: dataset.source.dataset_id } };
  }
  if (payload.dataset_id !== 'chicago-food-inspections' || payload.data_mode !== 'snapshot' || !Number.isInteger(payload.count) || !payload.source?.dataset_id || typeof payload.retrieved_at !== 'string' || !Array.isArray(payload.records) || !payload.records[0]?.inspection_id) {
    throw new Error('Unexpected data response');
  }
  const record = payload.records[0];
  return { inspection_id: record.inspection_id, business_name: record.business_name, inspection_date: record.inspection_date, result: record.result, data_mode: payload.data_mode, retrieved_at: payload.retrieved_at };
}

function state(label, value) {
  status.textContent = label;
  status.dataset.state = value;
  responseBox.dataset.state = value;
}

function setRunLabel(label) {
  // Reuse the existing decorative arrow.
  run.firstChild.textContent = label + ' ';
}

async function query(type) {
  active?.abort();
  const request = new AbortController();
  active = request;
  mode = type;
  const endpoint = type === 'catalog' ? catalogURL : dataURL;
  path.textContent = type === 'catalog' ? catalogURL : '/api/agent-data';
  params.hidden = type === 'catalog';
  params.textContent = type === 'catalog' ? '' : 'dataset=chicago-food-inspections\nlimit=1&mode=snapshot';
  raw.href = endpoint;
  state('Requesting…', 'loading');
  output.textContent = type === 'catalog' ? 'Fetching catalog…' : 'Fetching saved sample…';
  run.disabled = true;
  const timeout = setTimeout(() => request.abort(), 12500);
  try {
    const result = await fetch(endpoint, { signal: request.signal, headers: { Accept: 'application/json' } });
    if (active !== request) return;
    if (!result.ok) {
      state(String(result.status) + ' · Error', 'error');
      output.textContent = type === 'data' && result.status === 503 ? 'Sample temporarily unavailable.' : 'Request failed. Please try again.';
      return;
    }
    const payload = await result.json();
    if (active !== request) return;
    output.textContent = JSON.stringify(excerpt(payload, type), null, 2);
    state(String(result.status) + (type === 'catalog' ? ' OK' : ' · Snapshot'), 'success');
  } catch (err) {
    if (active !== request) return;
    state('Unavailable', 'error');
    output.textContent = err.name === 'AbortError' ? 'Request timed out. Try again.' : 'Could not read the response.';
  } finally {
    clearTimeout(timeout);
    if (active === request) {
      active = null;
      run.disabled = false;
      setRunLabel(mode === 'catalog' ? 'Run sample query' : 'Discover catalog');
    }
  }
}

run.addEventListener('click', () => query(mode === 'catalog' ? 'data' : 'catalog'));

function syncVisibility() {
  panel.hidden = !desktop.matches;
  if (!desktop.matches) {
    active?.abort();
    active = null;
    started = false;
    return;
  }
  if (!started) {
    started = true;
    query('catalog');
  }
}
desktop.addEventListener('change', syncVisibility);
syncVisibility();
