const SOURCE = Object.freeze({
  publisher: 'City of Chicago, Department of Public Health',
  dataset_id: '4ijn-s7e5',
  url: 'https://data.cityofchicago.org/Health-Human-Services/Food-Inspections/4ijn-s7e5',
});
const FIELDS = 'inspection_id,dba_name,facility_type,inspection_date,inspection_type,results,city,state,zip';
const DATASET_ID = 'chicago-food-inspections';
const LIMITATIONS = [
  'Source reports may contain duplicates.',
  'Results describe the conditions observed at the time of the inspection.',
  'Inspection violation definitions changed on July 1, 2018.',
  'This limited preview does not include violation text, historical pagination, or private contact details.',
];

export function parsePreviewQuery(query) {
  if (query.dataset !== DATASET_ID) throw new Error('Unknown dataset. See /agent-data/catalog.json.');
  if (Object.keys(query).some(key => !['dataset', 'limit'].includes(key))) {
    throw new Error('Unsupported query parameter. Use dataset and limit.');
  }
  const input = query.limit ?? '5';
  if (typeof input !== 'string' || !/^(?:[1-9]|1[0-9]|2[0-5])$/.test(input)) {
    throw new Error('limit must be an integer from 1 to 25.');
  }
  return { limit: Number(input) };
}

function textOrNull(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const result = String(value).trim();
  return result ? result.slice(0, 300) : null;
}

export function normalizeInspectionRows(rows, limit, retrievedAt) {
  if (!Array.isArray(rows)) throw new Error('Unexpected source response.');
  const records = [];
  const seen = new Set();
  for (const row of rows.slice(0, 25)) {
    if (!row || typeof row !== 'object') continue;
    const id = textOrNull(row.inspection_id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    records.push({
      inspection_id: id,
      business_name: textOrNull(row.dba_name),
      facility_type: textOrNull(row.facility_type),
      inspection_date: textOrNull(row.inspection_date),
      inspection_type: textOrNull(row.inspection_type),
      result: textOrNull(row.results),
      city: textOrNull(row.city),
      state: textOrNull(row.state),
      postal_code: textOrNull(row.zip),
    });
    if (records.length >= limit) break;
  }
  return {
    schema_version: '1.0.0',
    dataset_id: DATASET_ID,
    source: { ...SOURCE },
    record_grain: 'one published inspection, deduplicated by source inspection ID',
    coverage: 'Chicago, Illinois, USA; recent source rows only',
    retrieved_at: retrievedAt,
    count: records.length,
    records,
    limitations: [...LIMITATIONS],
  };
}

// Deliberately query a fixed, bounded source. No user-provided URLs or expressions.
export async function fetchInspectionPreview({ limit, fetchImpl = fetch, now = () => new Date() }) {
  const url = new URL('https://data.cityofchicago.org/resource/4ijn-s7e5.json');
  url.searchParams.set('$select', FIELDS);
  url.searchParams.set('$order', 'inspection_date DESC,inspection_id DESC');
  url.searchParams.set('$limit', '25');
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Source unavailable.');
  // Refuse unexpectedly large payloads, including chunked responses.
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Source returned no body.');
  const decoder = new TextDecoder();
  let body = '', size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 192 * 1024) {
        await reader.cancel();
        throw new Error('Unexpected source payload size.');
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } finally { reader.releaseLock(); }
  return normalizeInspectionRows(JSON.parse(body), limit, now().toISOString());
}
