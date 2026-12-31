// POST /api/guest   What a guest gets after scanning a unit's QR code. Reads the PMS's Firestore with a service account and never writes to it.
//   { action: 'get', code }              -> { page }   only what publicPage() lists
//   GET /api/guest?photo=<code>&v=..   -> the building photo (guestPhotos/{propertyId}, a copy the PMS makes)
// Codes and content are made in the PMS (Portfolio > Guest QR). Variable: PMS_ADMIN_JSON.
import { createSign } from 'node:crypto';
import { CODE_OK, publicPage, placeOf } from '../src/lib/guest-page.js';

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

// ---- Firestore over REST, read only ----
function adminKey() {
  try { const k = JSON.parse(process.env.PMS_ADMIN_JSON || ''); if (k.client_email && k.private_key && k.project_id) return k; } catch { /* below */ }
  throw new Error('PMS_ADMIN_JSON is missing or is not a service account.');
}
let cached = { token: '', exp: 0 };
async function googleToken(key) {
  if (cached.token && cached.exp > Date.now() + 60000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const claim = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600, scope: 'https://www.googleapis.com/auth/datastore' })}`;
  const sig = createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claim}.${sig}` }) });
  if (!r.ok) throw new Error(`Google sign-in failed (${r.status}).`);
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}
const dec = v => 'integerValue' in v ? Number(v.integerValue) : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'mapValue' in v ? plain(v.mapValue) : 'nullValue' in v ? null : Object.values(v)[0];
const plain = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)]));

async function firestore(path, body) {
  const key = adminKey(), token = await googleToken(key);
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${key.project_id}/databases/(default)/documents${path}`,
    { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore answered ${r.status}.`);
  return r.json();
}
async function read(path) { const d = await firestore(`/${path}`); return d && plain(d); }

// ---- the answers ----
const gone = () => new HttpError(404, 'This QR code is no longer in use. Please ask the front office for help.');
async function live(code) {
  if (typeof code !== 'string' || !CODE_OK.test(code)) throw gone();
  const c = await read(`guestCodes/${code}`);
  if (!c || c.active !== true) throw gone();
  return c;
}
async function opened(code) {
  const c = await live(code);
  const [photo, page, shared, contacts, property, unit] = await Promise.all([read(`guestPhotos/${c.propertyId}?mask.fieldPaths=fileId&mask.fieldPaths=v`), read(`guestPages/${c.propertyId}`), read('guestShared/media'), read('guestShared/contacts'), read(`properties/${c.propertyId}`), read(`units/${c.unitId}`)]);
  if (!page || !property || property.active === false || !unit || unit.active === false) throw gone();
  return { unitId: c.unitId, page: { ...page, media: shared?.media || [], sharedContacts: contacts?.contacts || {} }, property, unit,
    // Only a copy of the photo the property has now
    photo: photo?.fileId && photo.fileId === property.photoFileId ? `/api/guest?photo=${code}&v=${photo.v}` : '' };
}

const KEEP_MS = 30000;   // a scan reads eight records; the answer is kept this long, so a busy lobby does not read them each time
const kept = new Map();
async function get({ code }) {
  const hit = kept.get(code);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.answer;
  const o = await opened(code);
  const answer = { page: publicPage(o.page, { unitId: o.unitId, unit: o.unit.unitCode || '', property: o.property.name || '', place: { ...placeOf(o.property), photo: o.photo } }) };
  if (kept.size > 500) kept.clear();
  kept.set(code, { at: Date.now(), answer });
  return answer;
}

// A new photo gets a new v, so phones may keep this one
async function sendPhoto(code, res) {
  const { propertyId } = await live(code), p = await read(`guestPhotos/${propertyId}`);
  if (!p?.data || !/^image\/(webp|jpeg|png)$/.test(p.type)) throw new HttpError(404, 'No photo.');
  res.setHeader('Content-Type', p.type); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.statusCode = 200; res.end(Buffer.from(p.data, 'base64'));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return await sendPhoto(new URL(req.url, 'http://x').searchParams.get('photo'), res);
    if (req.method !== 'POST') throw new HttpError(405, 'POST only.');
    let b; try { b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {}; } catch { throw new HttpError(400, 'Bad request.'); }
    const run = b.action === 'get' ? get : null;
    if (!run) throw new HttpError(400, 'Unknown action.');
    res.status(200).json(await run(b));
  } catch (e) {
    // Unexpected errors are logged for us, never shown to a guest
    if (!e.status) console.error('[guest]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Please try again.' });
  }
}
