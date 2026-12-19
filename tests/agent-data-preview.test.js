import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { parsePreviewQuery, normalizeInspectionRows, fetchInspectionPreview, getInspectionSnapshot } from '../lib/agent-data-preview.js';
import handler from '../api/agent-data.js';

const dataset = 'chicago-food-inspections';
test('preview accepts only a bounded known dataset and integer limit', () => {
  assert.deepEqual(parsePreviewQuery({ dataset }), { limit: 5, mode: 'live' });
  assert.deepEqual(parsePreviewQuery({ dataset, limit: '25' }), { limit: 25, mode: 'live' });
  assert.deepEqual(parsePreviewQuery({ dataset, limit: '1', mode: 'snapshot' }), { limit: 1, mode: 'snapshot' });
  for (const query of [
    {}, { dataset: 'other' }, { dataset, limit: '0' }, { dataset, limit: '26' },
    { dataset, limit: ['5', '6'] }, { dataset, limit: '2.5' }, { dataset, url: 'https://example.com' }, { dataset, mode: 'unknown' }, { dataset, mode: ['live', 'snapshot'] },
  ]) assert.throws(() => parsePreviewQuery(query));
});
test('preview retains source and retrieval metadata and never fabricates unavailable fields', () => {
  const rows = [
    { inspection_id: '123', dba_name: 'Example only', inspection_date: '2025-01-01T09:00:00', results: 'Pass', violations: 'not included' },
    { inspection_id: '123' }, { inspection_id: '456', dba_name: '' }, { dba_name: 'Missing ID' },
  ];
  const result = normalizeInspectionRows(rows, 25, '2026-01-01T00:00:00.000Z');
  assert.equal(result.count, 2);
  assert.equal(result.records[0].inspection_date, '2025-01-01T09:00:00');
  assert.equal(result.records[0].result, 'Pass');
  assert.equal(result.records[1].business_name, null);
  assert.equal(result.source.dataset_id, '4ijn-s7e5');
  assert.equal(result.retrieved_at, '2026-01-01T00:00:00.000Z');
  assert.equal(result.data_mode, 'live');
  assert.equal('violations' in result.records[0], false);
  assert.throws(() => normalizeInspectionRows({}, 5, '2026-01-01'));
});
test('saved snapshot is historical, source-attributed, bounded, and independent of upstream availability', async () => {
  const data = getInspectionSnapshot({ limit: 25 });
  assert.equal(data.count, 5);
  assert.equal(data.data_mode, 'snapshot');
  assert.equal(data.retrieved_at, '2026-12-17T16:09:27.649Z');
  assert.equal(data.source.dataset_id, '4ijn-s7e5');
  assert.equal(data.records[0].inspection_id, '2646831');
  assert.equal(data.records[0].facility_type, null);
  assert.ok(data.limitations.some(s => s.includes('Not live')));
  assert.equal(getInspectionSnapshot({ limit: 1 }).count, 1);
  const headers = {};
  const res = { setHeader(key,value) { headers[key]=value; }, status(code) { this.code=code; return this; }, json(body) { this.body=body; return this; } };
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error('Simulated upstream outage'); };
    await handler({ method: 'GET', query: { dataset, limit: '1', mode: 'snapshot' } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.data_mode, 'snapshot');
    assert.equal(res.body.count, 1);
    assert.match(headers['Cache-Control'], /s-maxage/);
    await handler({ method: 'GET', query: { dataset, limit: '1' } }, res);
    assert.equal(res.code, 503);
    assert.equal(res.body.error, 'source_unavailable');
    assert.ok(res.body.snapshot_url.endsWith('limit=1&mode=snapshot'));
    assert.equal(headers['Cache-Control'], 'no-store');
  } finally { globalThis.fetch = originalFetch; }
});
test('upstream is fixed, ordered, limited, and source outage or malformed data fails cleanly', async () => {
  const result = await fetchInspectionPreview({
    limit: 1, now: () => new Date('2026-01-01T00:00:00Z'),
    fetchImpl: async (url, opts) => {
      assert.equal(url.origin, 'https://data.cityofchicago.org');
      assert.equal(url.pathname, '/resource/4ijn-s7e5.json');
      assert.equal(url.searchParams.get('$limit'), '25');
      assert.equal(url.searchParams.get('$order'), 'inspection_date DESC,inspection_id DESC');
      assert.equal(opts.redirect, 'error');
      return new Response(JSON.stringify([{ inspection_id: '1' }, { inspection_id: '2' }]));
    }
  });
  assert.equal(result.count, 1);
  await assert.rejects(fetchInspectionPreview({ limit: 5, fetchImpl: async () => new Response('down', { status: 503 }) }));
  await assert.rejects(fetchInspectionPreview({ limit: 5, fetchImpl: async () => new Response('{}') }));
  await assert.rejects(fetchInspectionPreview({ limit: 5, fetchImpl: async () => new Response('x'.repeat(200000)) }));
});
test('catalog and OpenAPI describe the live interface without claiming the other focus areas are live', () => {
  const read = path => JSON.parse(readFileSync(new URL('../public/static/agent-data/' + path, import.meta.url)));
  const catalog = read('catalog.json');
  const spec = read('openapi.json');
  assert.equal(catalog.datasets.filter(d => d.access_status === 'public_preview').length, 1);
  assert.equal(catalog.datasets[0].id, dataset);
  assert.equal(catalog.industry_focus.length, 6);
  assert.ok(catalog.industry_focus.every(d => d.access_status === 'request_access' && d.coverage === null));
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/api/agent-data'].get.responses['503']);
  const unavailable = spec.paths['/api/agent-data'].get.responses['503'];
  assert.ok(unavailable.headers['Retry-After']);
  assert.ok(unavailable.content['application/json'].schema.required.includes('snapshot_url'));
  assert.ok(catalog.datasets[0].api.snapshot_url.endsWith('mode=snapshot'));
  assert.ok(spec.paths['/api/agent-data'].get.parameters.some(p => p.name === 'mode' && p.schema.enum.includes('snapshot')));
});
