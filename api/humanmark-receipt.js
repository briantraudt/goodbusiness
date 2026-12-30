import { createHmac, timingSafeEqual } from 'node:crypto';

const HASH = /^[a-f0-9]{64}$/;
const CLAIMS = new Set(['human', 'assisted', 'generated', 'unknown']);
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']);
const MAX_MEDIA_BYTES = 75 * 1024 * 1024;
const clean = (value, max) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : '';
const optionalHash = value => value == null || value === '' ? null : typeof value === 'string' && HASH.test(value) ? value : undefined;

export function makeRecord(input, now = new Date()) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.attested !== true) throw new Error('An accurate creator declaration is required.');
  const { originalHash, mediaType, size, claim } = input;
  if (typeof originalHash !== 'string' || !HASH.test(originalHash) || !TYPES.has(mediaType) || !Number.isSafeInteger(size) || size < 1 || size > MAX_MEDIA_BYTES || !CLAIMS.has(claim)) throw new Error('The file fingerprint, type, size or declaration is invalid.');
  const title = clean(input.title, 100), creator = clean(input.creator, 80), markedHash = optionalHash(input.markedHash), evidenceHash = optionalHash(input.evidenceHash);
  if (!title || markedHash === undefined || evidenceHash === undefined || (markedHash && (!mediaType.startsWith('image/') || markedHash === originalHash))) throw new Error('Invalid work title or supporting fingerprint.');
  return { version: 1, kind: 'submission-not-certification', id: `HM-${originalHash.slice(0, 12).toUpperCase()}`, issuedAt: now.toISOString(), title, creator, claim, originalHash, markedHash, evidenceHash, mediaType, size, processNoteProvided: input.processNoteProvided === true, sample: input.sample === true, status: 'review_pending' };
}

function mac(payload, secret) { return createHmac('sha256', secret).update(`humanmark-receipt-v1.${payload}`).digest(); }
export function signRecord(record, secret) {
  const payload = Buffer.from(JSON.stringify(record), 'utf8').toString('base64url');
  return `${payload}.${mac(payload, secret).toString('base64url')}`;
}
export function verifyToken(token, secret) {
  if (typeof token !== 'string' || token.length > 6000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid receipt token.');
  const [payload, signature] = token.split('.');
  const provided = Buffer.from(signature, 'base64url');
  const expected = mac(payload, secret);
  if (provided.length !== expected.length || provided.toString('base64url') !== signature || !timingSafeEqual(provided, expected)) throw new Error('Receipt signature is invalid or has been altered.');
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (decoded.version !== 1 || decoded.kind !== 'submission-not-certification' || decoded.status !== 'review_pending') throw new Error('Unsupported receipt version.');
  return decoded;
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  const secret = process.env.HUMANMARK_RECEIPT_SECRET;
  if (!secret || secret.length < 32) return res.status(503).json({ error: 'Receipt signing is not configured for this environment.' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== 'object' || JSON.stringify(body).length > 8500) return res.status(400).json({ error: 'Invalid or oversized request.' });
    if (body.action === 'issue') {
      const record = makeRecord(body.record);
      return res.status(201).json({ record, token: signRecord(record, secret) });
    }
    if (body.action === 'verify') return res.status(200).json({ record: verifyToken(body.token, secret), signatureValid: true });
    return res.status(400).json({ error: 'Unknown receipt action.' });
  } catch (error) { return res.status(400).json({ error: error instanceof SyntaxError ? 'Invalid receipt or request.' : error.message }); }
}
