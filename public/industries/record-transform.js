// Runs a small, local, deterministic example. No unconfirmed data API is called.
export function normalizeValue(raw, type) {
  const value = String(raw).trim();
  switch (type) {
    case 'number': {
      const matched = value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      if (!matched) return null;
      const result = Number(matched[0]);
      return Number.isFinite(result) ? result : null;
    }
    case 'slug': return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    case 'date': {
      const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (!match) return null;
      return match[3] + '-' + match[1].padStart(2,'0') + '-' + match[2].padStart(2,'0');
    }
    case 'month': {
      const [month, year] = value.split(/\s+/);
      const index = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(month.toLowerCase());
      return index < 0 || !/^\d{4}$/.test(year) ? null : year + '-' + String(index+1).padStart(2,'0');
    }
    default: return value || null;
  }
}
export function transformFields(fields) {
  return Object.fromEntries(fields.map(([,raw,key,type]) => [key, normalizeValue(raw,type)]));
}
function mount(lab) {
  const config = JSON.parse(lab.querySelector('.transform-data').textContent);
  const {fields, selected} = config;
  const inputs = [...lab.querySelectorAll('[data-field]')];
  const outputs = [...lab.querySelectorAll('[data-output]')];
  const note = lab.querySelector('#mapping-description');
  const run = lab.querySelector('[data-run]');
  const copy = lab.querySelector('[data-copy]');
  const status = lab.querySelector('.lab-status');
  const actions = lab.querySelector('.lab-actions');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const result = transformFields(fields);
  let running = false;
  function select(index) {
    inputs.forEach((button,i) => {
      button.classList.toggle('selected',i===index);
      button.setAttribute('aria-pressed', String(i===index));
    });
    outputs.forEach((row,i) => row.classList.toggle('selected',i===index));
    note.textContent = fields[index][4];
  }
  function populate(i) {
    const key=fields[i][2];
    const value=result[key];
    const el=outputs[i].querySelector('.json-value');
    el.textContent=JSON.stringify(value);
    el.classList.toggle('numeric',typeof value==='number');
    outputs[i].classList.remove('pending');
  }
  function setRunning(value) {
    running=value;
    run.disabled=value;
    copy.disabled=value;
    inputs.forEach(button=>button.disabled=value);
  }
  function finish() {
    fields.forEach((_,i)=>populate(i));
    select(selected);
    setRunning(false);
    run.firstChild.textContent='Run again ';
    status.textContent=fields.length+' fields transformed.';
  }
  inputs.forEach((button,i)=>{
    button.disabled=false;
    button.addEventListener('click',()=>{if(!running){select(i);status.textContent='';}});
  });
  run.addEventListener('click',()=>{
    if(running)return;
    setRunning(true);
    status.textContent='Transforming record…';
    run.firstChild.textContent='Transforming ';
    outputs.forEach(row=>{row.classList.remove('reveal');row.classList.add('pending')});
    if(reducedMotion.matches){finish();return;}
    // Reveal actual converted values one at a time, tracking the corresponding source field.
    fields.forEach((_,i)=>setTimeout(()=>{
      select(i);populate(i);outputs[i].classList.add('reveal');
      status.textContent='Mapped '+(i+1)+' of '+fields.length+' fields.';
      if(i===fields.length-1)setTimeout(finish,280);
    },100+i*290));
  });
  copy.addEventListener('click',async()=>{
    if(running)return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result,null,2));
      status.textContent='JSON copied.';
    } catch {
      status.textContent='Copy unavailable. Select the JSON text to copy it.';
    }
  });
  fields.forEach((_,i)=>populate(i));
  select(selected);
  actions.hidden=false;
}
if (typeof document !== 'undefined') document.querySelectorAll('.transform-lab').forEach(mount);
