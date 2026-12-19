import { parsePreviewQuery, fetchInspectionPreview, getInspectionSnapshot } from '../lib/agent-data-preview.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  let params;
  try { params = parsePreviewQuery(req.query || {}); }
  catch (error) {
    return res.status(400).json({ error: 'invalid_query', message: error.message, catalog: 'https://www.goodbusinesshq.com/agent-data/catalog.json' });
  }
  try {
    if (params.mode === 'snapshot') {
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
      return res.status(200).json(getInspectionSnapshot(params));
    }
    const data = await fetchInspectionPreview(params);
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=1800');
    return res.status(200).json(data);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '300');
    return res.status(503).json({
      error: 'source_unavailable',
      dataset_id: 'chicago-food-inspections',
      message: 'The public data source is temporarily unavailable. Please retry later.',
      source_url: 'https://data.cityofchicago.org/Health-Human-Services/Food-Inspections/4ijn-s7e5',
      snapshot_url: `https://www.goodbusinesshq.com/api/agent-data?dataset=chicago-food-inspections&limit=${params.limit}&mode=snapshot`,
    });
  }
}
