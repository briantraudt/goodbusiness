import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { parsePreviewQuery, normalizeInspectionRows, fetchInspectionPreview } from '../lib/agent-data-preview.js';

const dataset = 'chicago-food-inspections';
test('preview accepts only a bounded known dataset and integer limit', () => {
  assert.deepEqual(parsePreviewQuery({ dataset }), { limit: 5 });
  assert.deepEqual(parsePreviewQuery({ dataset, limit: '25' }), { limit: 25 });
  for (const query of [
    {}, { dataset: 'other' }, { dataset, limit: '0' }, { dataset, limit: '26' },
    { dataset, limit: ['5', '6'] }, { dataset, limit: '2.5' }, { dataset, url: 'https://example.com' },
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
  assert.equal('violations' in result.records[0], false);
  assert.throws(() => normalizeInspectionRows({}, 5, '2026-01-01'));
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
});
