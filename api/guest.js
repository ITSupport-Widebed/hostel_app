// POST /api/guest   What a guest gets after scanning a unit's QR code. Reads the PMS's Firestore with a service account; it writes only guestTvs (connected TVs).
//   { action: 'get', code }              -> { page }   only what publicPage() lists
//   { action: 'tvConnect', code, tvCode }    -> { tvCode }   connects the TV that shows this code now (lib/tv.js); 409 = no such TV
//   { action: 'tvFind', code }               -> { tvs [{ id, no }] }   the TVs on the phone's own Wi-Fi that play nothing now; never their codes
//   { action: 'tvAsk', code, id }            -> { ask }     asks that TV; someone presses OK on its remote
//   { action: 'tvAsked', code, ask }         -> { tvCode }  '' = no OK yet; 409 = too late
//   { action: 'tv', code, tvCode, do, id }   -> { tv }   'state', 'play' (id: a video on our list), 'pause', 'resume', 'stop', 'leave' = disconnect; 409 = not connected any more
//   { action: 'tvPoll', key, got, st, ready, allow }   -> { code, no, property, unit, now, late, ask } or { renew }   the TV itself, from /tv: its code, and what to play once connected
//   GET /api/guest?image=<id>          -> a picture of the shop or the ads (guestImages/{id})
//   GET /api/guest?photo=<code>&v=..   -> the building photo (guestPhotos/{propertyId}, a copy the PMS makes)
// Codes and content are made in the PMS (Portfolio > Guest QR). Variable: PMS_ADMIN_JSON.
import { createHmac, createSign, randomBytes } from 'node:crypto';
import { CODE_OK, IMG_OK, publicPage, placeOf } from '../src/lib/guest-page.js';
import { tvCodeOf, cleanTvCode, TV_KEY, DOES, STATES, LATE_MS, SEEN_MS, FORGET_MS, ASK_MS } from '../src/lib/tv.js';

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
  const [photo, page, shared, contacts, shop, ads, property, unit] = await Promise.all([read(`guestPhotos/${c.propertyId}?mask.fieldPaths=fileId&mask.fieldPaths=v`), read(`guestPages/${c.propertyId}`), read('guestShared/media'), read('guestShared/contacts'), read('guestShared/shop'), read('guestShared/ads'), read(`properties/${c.propertyId}`), read(`units/${c.unitId}`)]);
  if (!page || !property || property.active === false || !unit || unit.active === false) throw gone();
  return { unitId: c.unitId, page: { ...page, media: shared?.media || [], sharedContacts: contacts?.contacts || {}, shop, ads }, property, unit,
    // Only a copy of the photo the property has now
    photo: photo?.fileId && photo.fileId === property.photoFileId ? `/api/guest?photo=${code}&v=${photo.v}` : '' };
}

const KEEP_MS = 30000;   // a scan reads ten records; the answer is kept this long, so a busy lobby does not read them each time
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
  await patch(`guestTvs/${id}`, { ...await namesOf(c), usedAt: Date.now() });
  return { tvCode: id };
}
async function namesOf(c) {
  const [property, unit] = await Promise.all([read(`properties/${c.propertyId}`), read(`units/${c.unitId}`)]);
  return { property: String(property?.name || ''), unit: String(unit?.unitCode || '-') };
}
// ---- the same Wi-Fi ----
// Scrambled with our own key: neither an internet address nor a TV's code can be read back from it
const scramble = s => createHmac('sha256', adminKey().private_key).update(s).digest('hex').slice(0, 32);
// Vercel writes x-real-ip itself. IPv6 gives every device its own address; the first half is the home's
function netOf(req) {
  const ip = String(req.headers?.['x-real-ip'] || req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
  if (!ip) return '';
  if (/^(::1|127\..*)$/.test(ip)) return scramble('net:local');
  if (!ip.includes(':')) return scramble(`net:${ip}`);
  const [a, b] = ip.split('::'), left = a.split(':'), right = b ? b.split(':') : [];
  const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return scramble(`net:${all.slice(0, 4).map(x => parseInt(x || '0', 16)).join(':')}`);
}
const tvId = code => scramble(`id:${code}`);
const tvNo = code => 10 + parseInt(scramble(`no:${code}`).slice(0, 8), 16) % 90;   // TV 10 to TV 99, also on its screen
async function near(req) {
  const net = netOf(req);
  if (!net) return [];
  const rows = await firestore(':runQuery', { structuredQuery: { from: [{ collectionId: 'guestTvs' }], where: { fieldFilter: { field: { fieldPath: 'net' }, op: 'EQUAL', value: enc(net) } }, limit: 50 } });
  return (rows || []).filter(r => r.document).map(r => ({ code: r.document.name.split('/').pop(), ...plain(r.document) })).filter(d => isOn(d) && !over(d));
}
const idle = d => !['loading', 'press', 'playing', 'paused'].includes(d.st);
async function tvFind({ code }, req) {
  await stillLive(code);
  return { tvs: (await near(req)).filter(idle).slice(0, 8).map(d => ({ id: tvId(d.code), no: tvNo(d.code) })) };
}
async function tvAsk({ code, id }, req) {
  const c = await stillLive(code), d = (await near(req)).find(x => idle(x) && tvId(x.code) === id);
  if (!d) throw new HttpError(409, 'That TV is not on this Wi-Fi any more.');
  const ask = { id: randomBytes(16).toString('hex'), at: Date.now(), ...await namesOf(c) };
  await patch(`guestTvs/${d.code}`, { ask });
  return { ask: ask.id };
}
async function tvAsked({ code, ask }, req) {
  await stillLive(code);
  const d = typeof ask === 'string' && ask && (await near(req)).find(x => x.ask?.id === ask);
  if (!d || (d.allowed !== ask && Date.now() - d.ask.at > ASK_MS + 5000)) throw new HttpError(409, 'The TV did not allow it.');
  return { tvCode: d.allowed === ask ? d.code : '' };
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
async function tvPoll({ key, got, st, ready, allow }, req) {
  if (typeof key !== 'string' || !TV_KEY.test(key)) throw new HttpError(400, 'Bad request.');
  const code = tvCodeOf(key), path = `guestTvs/${code}`, net = netOf(req);
  let d = await read(path);
  if (d && over(d)) { await commit({ delete: nameOf(path) }); return { renew: true }; }
  if (!d && ready !== true) return { code, no: tvNo(code) };
  const seen = { got: Number.isSafeInteger(got) && got > 0 ? got : 0, st: STATES.includes(st) ? st : '' };
  if (!d || ((d.unit || ready === true) && (Date.now() - (d.seenAt || 0) > 60000 || seen.got !== (d.got || 0) || seen.st !== (d.st || '') || net !== (d.net || '')))) await patch(path, { ...seen, net, seenAt: Date.now() }, !!d);
  let ask = ready === true && d?.ask && d.allowed !== d.ask.id && Date.now() - d.ask.at < ASK_MS ? d.ask : null;
  // OK pressed on the remote, for the phone it was showing
  if (ask && allow === ask.at) {
    const yes = { allowed: ask.id, property: ask.property, unit: ask.unit, usedAt: Date.now() };
    await patch(path, yes); d = { ...d, ...yes }; ask = null;
  }
  return { code, no: tvNo(code), ask: ask && { at: ask.at, unit: ask.unit }, property: d?.property || '', unit: d?.unit || '', now: d?.now || null, late: !!d?.now && Date.now() - d.now.seq > LATE_MS };
}

// A new photo gets a new v, so phones may keep this one
async function sendPhoto(code, res) {
  const { propertyId } = await live(code);
  send(await read(`guestPhotos/${propertyId}`), 'public, max-age=604800', res);
}
// A changed picture gets another id, so phones and Vercel may keep this one: a scan then costs no read for the ads
async function sendImage(id, res) {
  if (!IMG_OK.test(id)) throw new HttpError(404, 'No picture.');
  send(await read(`guestImages/${id}`), 'public, max-age=2592000, s-maxage=2592000, immutable', res);
}
function send(p, keep, res) {
  if (!p?.data || !/^image\/(webp|jpeg|png)$/.test(p.type)) throw new HttpError(404, 'No photo.');
  res.setHeader('Content-Type', p.type); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', keep);
  res.statusCode = 200; res.end(Buffer.from(p.data, 'base64'));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') { const q = new URL(req.url, 'http://x').searchParams; return q.has('image') ? await sendImage(q.get('image'), res) : await sendPhoto(q.get('photo'), res); }
    if (req.method !== 'POST') throw new HttpError(405, 'POST only.');
    let b; try { b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {}; } catch { throw new HttpError(400, 'Bad request.'); }
    const run = b.action === 'get' ? get : b.action === 'tv' ? tv : b.action === 'tvConnect' ? tvConnect : b.action === 'tvFind' ? tvFind : b.action === 'tvAsk' ? tvAsk : b.action === 'tvAsked' ? tvAsked : b.action === 'tvPoll' ? tvPoll : null;
    if (!run) throw new HttpError(400, 'Unknown action.');
    res.status(200).json(await run(b, req));
  } catch (e) {
    // Unexpected errors are logged for us, never shown to a guest
    if (!e.status) console.error('[guest]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Please try again.' });
  }
}
