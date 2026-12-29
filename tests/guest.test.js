// The guest endpoint against a small in-memory copy of the PMS's Firestore and a stand-in tenant portal.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { phoneDigits, infoText, publicPage, LANGS, CATS } from '../src/lib/guest-page.js';
import { WORDS } from '../src/lib/guest-words.js';

describe('guest-page', () => {
  it('makes international numbers', () => {
    expect(phoneDigits('012-345 6789')).toBe('60123456789'); expect(phoneDigits('+65 6123 4567')).toBe('6561234567'); expect(phoneDigits('ask us')).toBe('');
  });
  it('uses the unit text, then the property, then English', () => {
    const p = { info: { en: { rules: 'P en', bus: 'B en' }, ms: { rules: 'P ms' } }, unitInfo: { u1: { en: { rules: 'U en' } } } };
    expect(infoText(p, 'u2', 'ms', 'rules')).toBe('P ms'); expect(infoText(p, 'u2', 'ms', 'bus')).toBe('B en');
    expect(infoText(p, 'u1', 'ms', 'rules')).toBe('U en');   // not the property's Malay, which says something else
  });
  it('never puts private info on the public page', () => {
    const out = JSON.stringify(publicPage({ priv: { wpw: 'secret-1' }, unitPriv: { u1: { note: 'secret-2' } }, codes: { u2: 'secret-3' }, unitInfo: { u2: { en: { welcome: 'secret-4' } } } }, { unitId: 'u1', unit: 'A', property: 'P' }));
    expect(out).not.toContain('secret'); expect(out).toContain('"hasPrivate":true');
  });
  it('opens a page with nothing written yet, and drops bad videos and languages', () => {
    expect(publicPage({}, { unitId: 'u', unit: 'A', property: 'P' })).toMatchObject({ langs: ['en'], media: [], contacts: [], hasPrivate: false });
    const p = publicPage({ langs: ['xx', 'zh'], media: [{ id: '../../evil', type: 'songs' }, { id: 'aqz-KE-bpKQ', type: 'movies', title: 'A' }] }, {});
    expect(p.langs).toEqual(['en', 'zh']); expect(p.media).toHaveLength(1);
  });
  it('keeps a known category for its own list, else Others, and has a name for each', () => {
    const media = [['songs', 'party'], ['songs', 'action'], ['movies', 'action'], ['movies', undefined]].map(([type, cat], i) => ({ id: `aqz-KE-bpK${i}`, type, cat }));
    expect(publicPage({ media }, {}).media.map(m => m.cat)).toEqual(['party', 'other', 'action', 'other']);
    for (const l of Object.keys(LANGS)) for (const c of [...CATS.songs, ...CATS.movies]) expect(WORDS[l][c]).toBeTruthy();
  });
  it('has every word in every language', () => { for (const l of Object.keys(LANGS)) expect(Object.keys(WORDS[l]).sort()).toEqual(Object.keys(WORDS.en).sort()); });
});

let docs, stay, handler, reads, writes;
const enc = v => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'string' ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const json = (status, body) => new Response(JSON.stringify(body), { status });
async function fakeFetch(url, init = {}) {
  url = String(url);
  if (url.includes('oauth2')) return json(200, { access_token: 't', expires_in: 3600 });
  if (url.startsWith('https://portal.test/api/tenant')) return stay && init.headers.Authorization === 'Tenant good.token' ? json(200, { stay }) : json(401, { error: 'Please sign in again.' });
  if (url.endsWith(':runQuery')) {
    const { from, where } = JSON.parse(init.body).structuredQuery, f = where.fieldFilter;
    return json(200, Object.entries(docs).filter(([k, d]) => k.startsWith(from[0].collectionId + '/') && d[f.field.fieldPath] === f.value.stringValue).map(([k, d]) => ({ document: { name: k, fields: enc(d).mapValue.fields } })));
  }
  if (init.method !== 'GET') { writes++; return json(500, {}); }
  reads++;
  const d = docs[url.split('/documents/')[1]];
  return d ? json(200, { fields: enc(d).mapValue.fields }) : json(404, {});
}
const call = async body => {
  const out = {};
  await handler({ method: 'POST', headers: {}, body }, { setHeader() {}, status(s) { out.status = s; return this; }, json(j) { Object.assign(out, j); return this; } });
  return out;
};
const A = 'abcdefghjk', B = 'abcdefghjm', OLD = 'abcdefghjn';

describe('api/guest', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv('PMS_ADMIN_JSON', JSON.stringify({ client_email: 'a@b', project_id: 'p', private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }) }));
    vi.stubEnv('VITE_TENANT_PORTAL_URL', 'https://portal.test/'); vi.stubGlobal('fetch', fakeFetch);
    stay = null; reads = writes = 0;
    docs = { 'properties/p1': { name: 'Cove' }, 'units/u1': { propertyId: 'p1', unitCode: 'A-1' }, 'units/u2': { propertyId: 'p1', unitCode: 'A-2' },
      'guestPages/p1': { langs: ['en', 'ms'], info: { en: { welcome: 'Hello' } }, priv: { wpw: 'pw-123' }, contacts: { fo: { no: '06-123 4567', hrs: '', wa: false } }, media: [], rev: 1 },
      [`guestCodes/${A}`]: { propertyId: 'p1', unitId: 'u1', active: true }, [`guestCodes/${B}`]: { propertyId: 'p1', unitId: 'u2', active: true }, [`guestCodes/${OLD}`]: { propertyId: 'p1', unitId: 'u1', active: false },
      'offlineBookings/b1': { bookingNo: 'DM-1', unitId: 'u1', status: 'confirmed' } };
    handler = (await import('../api/guest.js')).default;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('opens a live code without private info, and reads it once for a busy lobby', async () => {
    const open = await call({ action: 'get', code: A });
    expect(open.page).toMatchObject({ property: 'Cove', unit: 'A-1', hasPrivate: true }); expect(JSON.stringify(open)).not.toContain('pw-123');
    const n = reads; await call({ action: 'get', code: A }); expect(reads).toBe(n); expect(writes).toBe(0);
  });
  it('refuses replaced, unknown and odd codes, and closed units', async () => {
    for (const code of [OLD, 'zzzzzzzzzz', '../users/dir', undefined, { a: 1 }]) expect((await call({ action: 'get', code })).status).toBe(404);
    docs['units/u1'].active = false; expect((await call({ action: 'get', code: A })).status).toBe(404);
  });
  it('has no staff actions', async () => { for (const action of ['load', 'save', 'codes', 'constructor']) expect((await call({ action, propertyId: 'p1' })).status).toBe(400); });
  it('shows private info only for this unit, during the stay', async () => {
    const ask = (code, token = 'good.token') => call({ action: 'private', code, token });
    expect((await ask(A)).status).toBe(401);
    stay = { bookingNo: 'DM-1', arrival: '2026-12-28', departure: '2026-12-30', today: '2026-12-29' };
    expect((await ask(A, 'bad.token')).status).toBe(401); expect((await ask(A)).info).toEqual({ wpw: 'pw-123' }); expect((await ask(B)).status).toBe(403);
    stay.today = '2026-12-31'; expect((await ask(A)).status).toBe(403);
    stay.today = '2026-12-29'; docs['offlineBookings/b1'].status = 'Cancelled'; expect((await ask(A)).status).toBe(403);
  });
  it('does not show a guest what went wrong inside', async () => {
    vi.stubEnv('PMS_ADMIN_JSON', ''); const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await call({ action: 'get', code: A }); expect(r.status).toBe(500); expect(r.error).toBe('Something went wrong. Please try again.'); log.mockRestore();
  });
});
