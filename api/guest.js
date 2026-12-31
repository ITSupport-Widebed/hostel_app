// POST /api/guest   What a guest gets after scanning a unit's QR code. Reads the PMS's Firestore with a service account; it writes only guestTvs (connected TVs).
//   { action: 'get', code }              -> { page }   only what publicPage() lists
//   { action: 'tvConnect', code, tvCode }    -> { tvCode }   connects the TV that shows this code now (lib/tv.js); 409 = no such TV
//   { action: 'tv', code, tvCode, do, id }   -> { tv }   'state', 'play' (id: a video on our list), 'pause', 'resume', 'stop', 'leave' = disconnect; 409 = not connected any more
//   { action: 'tvPoll', key, got, st, ready }   -> { code, property, unit, now, late } or { renew }   the TV itself, from /tv: its code, and what to play once connected
//   GET /api/guest?photo=<code>&v=..   -> the building photo (guestPhotos/{propertyId}, a copy the PMS makes)
// Codes and content are made in the PMS (Portfolio > Guest QR). Variable: PMS_ADMIN_JSON.
import { createSign } from 'node:crypto';
import { CODE_OK, publicPage, placeOf } from '../src/lib/guest-page.js';
import { tvCodeOf, cleanTvCode, TV_KEY, DOES, STATES, LATE_MS, SEEN_MS, FORGET_MS } from '../src/lib/tv.js';

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

// ---- Firestore over REST ----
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
const enc = v => typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'string' ? { stringValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const nameOf = path => `projects/${adminKey().project_id}/databases/(default)/documents/${path}`;
const commit = write => firestore(':commit', { writes: [write] });
// Changes only these fields. exists: true = never makes a record, false = never touches one that is there
const patch = (path, data, exists = true) => commit({ update: { name: nameOf(path), fields: enc(data).mapValue.fields }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists } });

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

// ---- Play on TV (lib/tv.js) ----
const lives = new Map();   // codes seen live, kept as long as a page is
async function stillLive(code) {
  const hit = lives.get(code);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.c;
  const c = await live(code);
  if (lives.size > 500) lives.clear();
  lives.set(code, { at: Date.now(), c });
  return c;
}
const isOn = d => Date.now() - (d.seenAt || 0) < SEEN_MS;
const over = d => !!d.gone || (!!d.unit && Date.now() - (d.usedAt || 0) > FORGET_MS);
async function tvConnect({ code, tvCode }) {
  const c = await stillLive(code), id = cleanTvCode(tvCode), d = id && await read(`guestTvs/${id}`);
  if (!d || over(d) || !isOn(d)) throw new HttpError(409, 'No TV is showing this code.');
  const [property, unit] = await Promise.all([read(`properties/${c.propertyId}`), read(`units/${c.unitId}`)]);
  await patch(`guestTvs/${id}`, { property: String(property?.name || ''), unit: String(unit?.unitCode || '-'), usedAt: Date.now() });
  return { tvCode: id };
}
async function tv({ code, tvCode, do: act, id }) {
  if (!['state', 'leave', ...DOES].includes(act)) throw new HttpError(400, 'Bad request.');
  await stillLive(code);
  const path = `guestTvs/${cleanTvCode(tvCode) || 'none'}`, [d, shared] = await Promise.all([read(path), act === 'play' ? read('guestShared/media') : null]);
  if (!d || !d.unit || over(d)) throw new HttpError(409, 'The TV is not connected.');
  if (act === 'leave') { await patch(path, { gone: 1 }); return { tv: null }; }
  let now = d.now || null;
  if (act !== 'state') {
    // Only videos staff put on the list
    const m = act === 'play' ? (shared?.media || []).find(x => x.id === id && /^[\w-]{11}$/.test(x.id)) : now;
    if (!m) throw new HttpError(400, 'That video is not on the list.');
    now = { seq: Math.max(Date.now(), (now?.seq || 0) + 1), do: act, id: m.id, title: String(m.title || '') };
    await patch(path, { now, usedAt: Date.now() });
  }
  return { tv: { now, got: d.got || 0, st: d.st || '', on: isOn(d) } };
}
// ready = someone pressed OK on this TV: from then on it can be connected
async function tvPoll({ key, got, st, ready }) {
  if (typeof key !== 'string' || !TV_KEY.test(key)) throw new HttpError(400, 'Bad request.');
  const code = tvCodeOf(key), path = `guestTvs/${code}`, d = await read(path);
  if (d && over(d)) { await commit({ delete: nameOf(path) }); return { renew: true }; }
  if (!d && ready !== true) return { code };
  const seen = { got: Number.isSafeInteger(got) && got > 0 ? got : 0, st: STATES.includes(st) ? st : '' };
  if (!d || ((d.unit || ready === true) && (Date.now() - (d.seenAt || 0) > 60000 || seen.got !== (d.got || 0) || seen.st !== (d.st || '')))) await patch(path, { ...seen, seenAt: Date.now() }, !!d);
  return { code, property: d?.property || '', unit: d?.unit || '', now: d?.now || null, late: !!d?.now && Date.now() - d.now.seq > LATE_MS };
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
    const run = b.action === 'get' ? get : b.action === 'tv' ? tv : b.action === 'tvConnect' ? tvConnect : b.action === 'tvPoll' ? tvPoll : null;
    if (!run) throw new HttpError(400, 'Unknown action.');
    res.status(200).json(await run(b));
  } catch (e) {
    // Unexpected errors are logged for us, never shown to a guest
    if (!e.status) console.error('[guest]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Please try again.' });
  }
}
