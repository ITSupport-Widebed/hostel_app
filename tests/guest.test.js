// The guest endpoint against a small in-memory copy of the PMS's Firestore and a stand-in tenant portal.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { phoneDigits, infoText, publicPage, LANGS, CATS } from '../src/lib/guest-page.js';
import { WORDS } from '../src/lib/guest-words.js';
import { tvCodeOf, cleanTvCode } from '../src/lib/tv.js';
import { addTo, badFields, countOf, linesOf, newRef, orderText, orderUrl, setCount, totalOf } from '../src/lib/shop.js';
import { tvStatus } from '../src/lib/tv-status.js';
import { helloOf, infoLines, linkParts, mapOf } from '../src/lib/info-lines.js';

describe('guest-page', () => {
  it('makes international numbers', () => {
    expect(phoneDigits('012-345 6789')).toBe('60123456789'); expect(phoneDigits('+65 6123 4567')).toBe('6561234567'); expect(phoneDigits('ask us')).toBe('');
  });
  it('uses the unit text, then the property, then English', () => {
    const p = { info: { en: { rules: 'P en', bus: 'B en' }, ms: { rules: 'P ms' } }, unitInfo: { u1: { en: { rules: 'U en' } } } };
    expect(infoText(p, 'u2', 'ms', 'rules')).toBe('P ms'); expect(infoText(p, 'u2', 'ms', 'bus')).toBe('B en');
    expect(infoText(p, 'u1', 'ms', 'rules')).toBe('U en');   // not the property's Malay, which says something else
  });
  it('shows only this unit\'s Wi-Fi password and note, and never other codes or other units\' texts', () => {
    const raw = { priv: { wpw: 'house-pw', note: 'Parking: ask us' }, unitPriv: { u1: { note: 'Parking: L2-5' }, u2: { wpw: 'secret-2' }, u3: { wpw: 'own-pw' } }, codes: { u2: 'secret-3' }, unitInfo: { u2: { en: { welcome: 'secret-4' } } } };
    const of = unitId => publicPage(raw, { unitId, unit: 'A', property: 'P' });
    expect(of('u1').wpw).toBe('house-pw'); expect(of('u3').wpw).toBe('own-pw'); expect([of('u1').note, of('u3').note]).toEqual(['Parking: L2-5', 'Parking: ask us']);
    expect(JSON.stringify([of('u1'), of('u3')])).not.toContain('secret');
  });
  it('opens a page with nothing written yet, and drops bad videos and languages', () => {
    expect(publicPage({}, { unitId: 'u', unit: 'A', property: 'P' })).toMatchObject({ langs: ['en'], media: [], contacts: [], wpw: '' });
    const p = publicPage({ langs: ['xx', 'zh'], media: [{ id: '../../evil', type: 'songs' }, { id: 'aqz-KE-bpKQ', type: 'movies', title: 'A' }] }, {});
    expect(p.langs).toEqual(['en', 'zh']); expect(p.media).toHaveLength(1);
  });
  it('keeps a known category for its own list, else Others, and has a name for each', () => {
    const media = [['songs', 'party'], ['songs', 'action'], ['movies', 'action'], ['movies', undefined]].map(([type, cat], i) => ({ id: `aqz-KE-bpK${i}`, type, cat }));
    expect(publicPage({ media }, {}).media.map(m => m.cat)).toEqual(['party', 'other', 'action', 'other']);
    for (const l of Object.keys(LANGS)) for (const c of [...CATS.songs, ...CATS.movies]) expect(WORDS[l][c]).toBeTruthy();
  });
  it('makes the heading from a short welcome message, else from the usual words', () => {
    expect(helloOf('Welcome to Cove.', 'U')).toEqual({ title: 'Welcome to Cove', text: '' });
    expect(helloOf('Welcome!\n\nCall us any time.', 'U')).toEqual({ title: 'Welcome!', text: 'Call us any time.' });
    const long = 'We are very happy to have you here and hope that you will enjoy the stay.';
    expect(helloOf(long, 'U')).toEqual({ title: 'U', text: long }); expect(helloOf('', 'U')).toEqual({ title: 'U', text: '' });
    for (const l of Object.keys(LANGS)) expect(WORDS[l].hello).toContain('{p}');
  });
  it('has every word in every language', () => { for (const l of Object.keys(LANGS)) expect(Object.keys(WORDS[l]).sort()).toEqual(Object.keys(WORDS.en).sort()); });
});

describe('shop and ads', () => {
  const img = 'a'.repeat(20), shop = { on: true, no: '012-345 6789', items: [{ id: 'shirt', name: 'Shirt', price: 3990, opts: ['S', 'M'], img }, { id: 'mug', name: 'Mug', price: 2500, img: '../x' }, { id: 'cap', name: 'Cap', price: 1000, out: true }, { id: 'free', name: 'Free', price: 0 }] };
  const ads = { on: true, secs: 10, skip: 5, slides: [{ id: 's1', img, name: 'A', go: 'shop' }, { id: 's2', img, go: 'javascript:alert(1)' }, { id: 's3', img: 'x' }] }, of = p => publicPage(p, { unitId: 'u', unit: 'A-1', property: 'Cove' });
  it('shows them only when they are on and have something to show', () => {
    const p = of({ shop, ads });
    expect(p.shop.to).toBe('60123456789'); expect(p.shop.items.map(i => [i.id, i.img, i.opts, i.out])).toEqual([['shirt', `/api/guest?image=${img}`, ['S', 'M'], false], ['mug', '', [], false], ['cap', '', [], true]]);
    expect(p.ads).toMatchObject({ secs: 10, skip: 5 }); expect(p.ads.slides.map(s => s.go)).toEqual(['shop', '']);
    expect(of({ ads }).ads.slides[0].go).toBe('');   // the shop is off: no button to it
    for (const o of [{}, { shop: { ...shop, on: false } }, { shop: { ...shop, no: '' } }, { shop: { ...shop, items: [] } }]) expect(of(o).shop).toBe(null);
    for (const o of [{}, { ads: { ...ads, on: false } }, { ads: { ...ads, slides: [] } }]) expect(of(o).ads).toBe(null);
  });
  it('keeps a cart, with today\'s prices and only what can be ordered', () => {
    const { items } = of({ shop }).shop; let c = [];
    for (const l of [{ id: 'shirt', opt: 'M', n: 2 }, { id: 'mug', opt: '', n: 1 }, { id: 'shirt', opt: 'M', n: 1 }]) c = addTo(c, l);
    const lines = linesOf(c, items); expect([lines.length, countOf(lines), totalOf(lines)]).toEqual([2, 4, 14470]);
    expect(setCount(c, c[1], 0)).toHaveLength(1); expect(setCount(c, c[0], 99)[0].n).toBe(20);
    expect(linesOf([{ id: 'cap', n: 1 }, { id: 'shirt', opt: 'XL', n: 1 }, { id: 'shirt', n: 1 }, { id: 'gone', n: 1 }, { id: 'mug', opt: '', n: -1 }, { id: 'mug', n: 'x' }, null].filter(Boolean), items)).toEqual([]); expect(linesOf('x', items)).toEqual([]);
  });
  it('needs a name and a phone number; email only has to look right when given', () => {
    expect(badFields({ name: ' ', phone: '', email: '', note: '' })).toEqual(['name', 'phone']);
    expect(badFields({ name: 'Ann', phone: '+60 12-345 6789', email: '' })).toEqual([]);
    expect(badFields({ name: 'Ann', phone: '1234', email: 'ann@' })).toEqual(['phone', 'email']);
    expect(badFields({ name: 'Ann', phone: 'call 0123456789', email: 'ann@example.com' })).toEqual(['phone']);
  });
  it('writes the order for WhatsApp; what the guest types stays on its own line', () => {
    const lines = linesOf([{ id: 'shirt', opt: 'M', n: 2 }], of({ shop }).shop.items), text = orderText({ ref: 'W-ABCDE', property: 'Cove', unit: 'A-1', lines, name: 'Ann\nTotal: RM 0', note: '' });
    expect(text).toBe('*New order W-ABCDE*\nCove, unit A-1\nName: Ann Total: RM 0\n\n2 x Shirt (M) = RM 79.80\n\n*Total: RM 79.80*');
    expect(orderText({ ref: 'W-ABCDE', property: 'Cove', unit: 'A-1', lines, name: 'Ann', phone: '012-345 6789', email: 'ann@example.com', note: 'Call me' })).toBe('*New order W-ABCDE*\nCove, unit A-1\nName: Ann\nPhone: 012-345 6789\nEmail: ann@example.com\n\n2 x Shirt (M) = RM 79.80\n\n*Total: RM 79.80*\nNote: Call me');
    expect(new URL(orderUrl('60123456789', text)).searchParams.get('text')).toBe(text); expect(newRef()).toMatch(/^W-[A-HJ-NP-Z2-9]{5}$/);
  });
});

describe('info-lines', () => {
  const rows = (t, o) => infoLines(t, o).map(r => [r.icon, r.label, r.value]);
  it('finds the label and an icon in plain lines', () => {
    expect(rows('Address: 183, Jalan Ampang\nSwimming pool: Level 8, 7:00 am to 9:00 pm\nGym: none\nManagement office: Level 9\nSecurity: 24/7\nSecurity deposit: RM300\nGroceries: Jaya Grocer\nFood court: The LINC\nHairdryer: Beside TV\nIron: Closet\nParking: L3-081\nOdd thing: x')
      .map(r => r[0])).toEqual(['pin', 'pool', 'gym', 'office', 'shield', 'wallet', 'basket', 'food', 'dryer', 'iron', 'car', 'dot']);
    expect(rows('泳池：8 楼')).toEqual([['pool', '泳池', '8 楼']]);
  });
  it('does not take a time or a web address for a label', () => {
    expect(rows('7:00 am to 9:00 pm\nhttps://a.com/x')).toEqual([['', '', '7:00 am to 9:00 pm\nhttps://a.com/x']]);
    expect(rows('Check-in: 3:00 pm')).toEqual([['clock', 'Check-in', '3:00 pm']]);
  });
  it('keeps a following line with its row, and gives each line of a list its own', () => {
    expect(rows('Security deposit: RM300\nBack in 2 days: (cash: yes)\n\nBe kind').length).toBe(2 + 0);
    expect(rows('LRT Ampang\n- MRT Ampang Park\nRapid KL Bus Service\nGrab', { list: true, icon: 'bus' })).toEqual([['train', '', 'LRT Ampang'], ['train', '', 'MRT Ampang Park'], ['bus', '', 'Rapid KL Bus Service'], ['car', '', 'Grab']]);
  });
  it('makes links of web addresses only', () => { expect(linkParts('See https://a.com/x. Or javascript:alert(1)')).toEqual([{ text: 'See ' }, { text: 'https://a.com/x', href: 'https://a.com/x' }, { text: '. Or javascript:alert(1)' }]); });
  it('uses the exact pin, else the address', () => {
    expect(mapOf({ property: 'P', address: '1 Road', lat: 3.1, lng: 101.7 })).toEqual({ url: 'https://www.google.com/maps/search/?api=1&query=3.1%2C101.7', spot: { lat: 3.1, lng: 101.7 } });
    expect(mapOf({ property: 'P', address: '1 Road', lat: 3.1, lng: 101.7, approx: true })).toEqual({ url: 'https://www.google.com/maps/search/?api=1&query=P%2C%201%20Road', spot: null });
    expect(mapOf({ property: 'P' })).toBe(null);
  });
});

let docs, handler, reads, writes;
const enc = v => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'string' ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const json = (status, body) => new Response(JSON.stringify(body), { status });
async function fakeFetch(url, init = {}) {
  url = String(url);
  if (url.includes('oauth2')) return json(200, { access_token: 't', expires_in: 3600 });
  if (url.endsWith(':runQuery')) {
    reads++; const f = JSON.parse(init.body).structuredQuery.where.fieldFilter;
    return json(200, [{ readTime: 'x' }, ...Object.entries(docs).filter(([k, d]) => k.startsWith('guestTvs/') && d[f.field.fieldPath] === f.value.stringValue).map(([k, d]) => ({ document: { name: `projects/p/databases/(default)/documents/${k}`, fields: enc(d).mapValue.fields } }))]);
  }
  // The only writes allowed: connected TVs
  if (init.method !== 'GET') {
    writes++;
    const w = JSON.parse(init.body).writes[0], path = (w.delete || w.update.name).split('/documents/')[1];
    if (!url.endsWith(':commit') || !/^guestTvs\/[a-z0-9]{6}$/.test(path)) return json(500, {});
    if (w.delete) { delete docs[path]; return json(200, {}); }
    if (w.currentDocument.exists !== !!docs[path]) return json(409, {});
    const val = v => 'integerValue' in v ? Number(v.integerValue) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields).map(([k, x]) => [k, val(x)])) : v.stringValue;
    docs[path] ??= {}; for (const f of w.updateMask.fieldPaths) docs[path][f] = val(w.update.fields[f]);
    return json(200, {});
  }
  reads++;
  const d = docs[url.split('/documents/')[1].split('?')[0]];
  return d ? json(200, { fields: enc(d).mapValue.fields }) : json(404, {});
}
const call = async (body, ip = '1.2.3.4') => {
  const out = {};
  await handler({ method: 'POST', headers: { 'x-real-ip': ip }, body }, { setHeader() {}, status(s) { out.status = s; return this; }, json(j) { Object.assign(out, j); return this; } });
  return out;
};
const A = 'abcdefghjk', B = 'abcdefghjm', OLD = 'abcdefghjn';

describe('api/guest', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv('PMS_ADMIN_JSON', JSON.stringify({ client_email: 'a@b', project_id: 'p', private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }) }));
    vi.stubGlobal('fetch', fakeFetch);
    reads = writes = 0;
    docs = { 'properties/p1': { name: 'Cove' }, 'units/u1': { propertyId: 'p1', unitCode: 'A-1' }, 'units/u2': { propertyId: 'p1', unitCode: 'A-2' },
      'guestPages/p1': { langs: ['en', 'ms'], info: { en: { welcome: 'Hello' } }, priv: { wpw: 'pw-123' }, contacts: { fo: { no: '06-123 4567', hrs: '', wa: false } }, media: [{ id: 'oldoldoldol', type: 'songs', title: 'Old' }], rev: 1 },
      'guestShared/media': { media: [{ id: 'aqz-KE-bpKQ', type: 'songs', cat: 'party', title: 'Shared' }] },
      [`guestCodes/${A}`]: { propertyId: 'p1', unitId: 'u1', active: true }, [`guestCodes/${B}`]: { propertyId: 'p1', unitId: 'u2', active: true }, [`guestCodes/${OLD}`]: { propertyId: 'p1', unitId: 'u1', active: false } };
    handler = (await import('../api/guest.js')).default;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('opens a live code with its Wi-Fi password, and reads it once for a busy lobby', async () => {
    const open = await call({ action: 'get', code: A });
    expect(open.page).toMatchObject({ property: 'Cove', unit: 'A-1', wpw: 'pw-123', media: [{ title: 'Shared', cat: 'party' }] }); expect(open.page.media).toHaveLength(1);
    const n = reads; await call({ action: 'get', code: A }); expect(reads).toBe(n); expect(writes).toBe(0);
  });
  it('shows a property\'s own contact numbers, else the shared ones', async () => {
    expect((await call({ action: 'get', code: A })).page.contacts).toMatchObject([{ key: 'fo', no: '06-123 4567' }]);
    docs['guestShared/contacts'] = { contacts: { cs: { no: '012-345 6789', hrs: '9 am', wa: true }, fo: { no: '03-9999 9999', hrs: 'all day', wa: true } } };
    expect((await call({ action: 'get', code: B })).page.contacts).toEqual([{ key: 'cs', no: '012-345 6789', hrs: '9 am', digits: '60123456789', wa: true }, { key: 'fo', no: '06-123 4567', hrs: '', digits: '6061234567', wa: false }]);
  });
  it('gives the building photo only while it is the current one, and never its Drive id', async () => {
    const pic = async code => { const o = { h: {} }; await handler({ method: 'GET', url: `/api/guest?photo=${code}&v=7` }, { setHeader(k, v) { o.h[k] = v; }, end(b) { o.body = b; }, status(s) { o.status = s; return this; }, json() { return this; } }); return o; };
    docs['properties/p1'] = { name: 'Cove', photoFileId: 'drive-1', location: { lat: 2, lng: 102 } }; docs['guestPhotos/p1'] = { fileId: 'drive-1', v: 7, type: 'image/webp', data: 'aGk=' };
    const open = await call({ action: 'get', code: A }); expect(open.page.photo).toBe(`/api/guest?photo=${A}&v=7`); expect(open.page.place).toMatchObject({ lat: 2, lng: 102 }); expect(JSON.stringify(open)).not.toContain('drive-1');
    const p = await pic(A); expect(p.body.toString()).toBe('hi'); expect(p.h['Content-Type']).toBe('image/webp');
    for (const c of [OLD, 'zzzzzzzzzz', '..%2Fusers']) expect((await pic(c)).status).toBe(404);
    docs['guestPhotos/p1'].type = 'text/html'; expect((await pic(A)).status).toBe(404);
    docs['properties/p1'].photoFileId = 'drive-2'; expect((await call({ action: 'get', code: B })).page.photo).toBe('');
  });
  it('refuses replaced, unknown and odd codes, and closed units', async () => {
    for (const code of [OLD, 'zzzzzzzzzz', '../users/dir', undefined, { a: 1 }]) expect((await call({ action: 'get', code })).status).toBe(404);
    docs['units/u1'].active = false; expect((await call({ action: 'get', code: A })).status).toBe(404);
  });
  describe('Play on TV', () => {
    const KEY = 'a'.repeat(32), TV = tvCodeOf(KEY), song = 'aqz-KE-bpKQ', doc = () => docs[`guestTvs/${TV}`];
    const cast = (act, id, code = A, tvCode = TV) => call({ action: 'tv', code, tvCode, do: act, id }), connect = (tvCode = TV, code = A) => call({ action: 'tvConnect', code, tvCode });
    const poll = (o = {}) => call({ action: 'tvPoll', key: KEY, got: 0, st: '', ready: true, ...o });
    it('can be connected only after OK was pressed on the TV, by the code on it', async () => {
      expect(TV).toMatch(/^[a-hjkmnp-z2-9]{6}$/); expect(cleanTvCode(' ABC 234 ')).toBe('abc234'); for (const c of ['', 'abc', 'abc000', 'abc2345', '../users', null]) expect(cleanTvCode(c)).toBe('');
      expect(await poll({ ready: false })).toEqual({ status: 200, code: TV, no: expect.any(Number) }); expect(writes).toBe(0); expect((await connect()).status).toBe(409);
      for (const key of ['', 'x', null, TV]) expect((await poll({ key })).status).toBe(400);
      expect((await poll()).unit).toBe(''); expect((await cast('state')).status).toBe(409);   // on, but not connected yet
      for (const [t, c, want] of [['zzzzzz', A, 409], ['../users', A, 409], [null, A, 409], [TV, OLD, 404]]) expect((await connect(t, c)).status).toBe(want);
      expect(await connect(TV.toUpperCase())).toEqual({ status: 200, tvCode: TV }); expect(await poll()).toMatchObject({ property: 'Cove', unit: 'A-1', now: null });
    });
    describe('on the same Wi-Fi', () => {
      const find = (ip, code = A) => call({ action: 'tvFind', code }, ip), ask = (id, ip) => call({ action: 'tvAsk', code: A, id }, ip), asked = (token, ip) => call({ action: 'tvAsked', code: A, ask: token }, ip);
      it('connects once OK was pressed for that phone, and never tells the code before', async () => {
        const { no } = await poll(); const { tvs } = await find(); expect(tvs).toEqual([{ id: expect.stringMatching(/^[0-9a-f]{32}$/), no }]); expect(JSON.stringify(tvs)).not.toContain(TV);
        const { ask: token } = await ask(tvs[0].id); expect(await asked(token)).toEqual({ status: 200, tvCode: '' }); expect((await cast('state')).status).toBe(409);
        const shown = (await poll()).ask; expect(shown).toEqual({ at: expect.any(Number), unit: 'A-1' }); expect(JSON.stringify(shown)).not.toContain(token);
        expect((await poll({ allow: 1 })).unit).toBe(''); expect((await poll({ allow: shown.at, ready: false })).unit).toBe('');
        expect(await poll({ allow: shown.at })).toMatchObject({ unit: 'A-1', property: 'Cove', ask: null });
        expect(await asked(token)).toEqual({ status: 200, tvCode: TV }); expect((await cast('play', song)).status).toBe(200);
        for (const t of ['x', '', null, { a: 1 }]) expect((await asked(t)).status).toBe(409);
      });
      it('finds nothing from another Wi-Fi, a TV that plays, is off or gone, or an old QR code', async () => {
        await poll(); const id = (await find()).tvs[0].id;
        expect((await find('9.9.9.9')).tvs).toEqual([]); expect((await ask(id, '9.9.9.9')).status).toBe(409); expect((await find('1.2.3.4', OLD)).status).toBe(404); expect((await ask('x')).status).toBe(409);
        for (const o of [{ st: 'playing' }, { seenAt: 5 }, { gone: 1 }]) { const was = { ...doc() }; Object.assign(doc(), o); expect((await find()).tvs).toEqual([]); docs[`guestTvs/${TV}`] = was; }
        expect(JSON.stringify(doc())).not.toContain('1.2.3.4');
      });
      it('stops asking after a minute; a second phone takes the place of the first', async () => {
        await poll(); const id = (await find()).tvs[0].id, one = (await ask(id)).ask; doc().ask.at -= 70000;
        expect((await poll()).ask).toBe(null); expect((await asked(one)).status).toBe(409);
        const two = (await ask(id)).ask, at = (await poll()).ask.at; await poll({ allow: at }); expect((await asked(one)).status).toBe(409); expect((await asked(two)).tvCode).toBe(TV);
      });
      it('takes phones of one home for one Wi-Fi with IPv6 too', async () => {
        await call({ action: 'tvPoll', key: KEY, got: 0, st: '', ready: true }, '2001:db8:1:2:aaaa::1'); expect((await find('2001:db8:1:2::9')).tvs).toHaveLength(1); expect((await find('2001:db8:1:3::9')).tvs).toEqual([]);
      });
    });
    it('does not connect a TV that is off', async () => { await poll(); doc().seenAt -= 200000; expect((await connect()).status).toBe(409); });
    it('carries a tap from the phone to the TV and the answer back', async () => {
      await poll(); await connect(); expect((await cast('state')).tv).toEqual({ now: null, got: 0, st: '', on: true });
      const { now } = (await cast('play', song)).tv; expect(now).toMatchObject({ do: 'play', id: song, title: 'Shared' });
      expect(await poll()).toMatchObject({ now, late: false });
      await poll({ got: now.seq, st: 'playing' }); expect((await cast('state')).tv).toEqual({ now, got: now.seq, st: 'playing', on: true });
      const again = (await cast('pause')).tv.now; expect(again).toMatchObject({ do: 'pause', id: song }); expect(again.seq).toBeGreaterThan(now.seq);
      const n = writes; await poll({ got: now.seq, st: 'playing' }); expect(writes).toBe(n);   // nothing new: not written each time it asks
    });
    it('plays only what is on the list', async () => {
      await poll(); await connect(); const n = writes;
      for (const id of ['dQw4w9WgXcQ', '', undefined, { a: 1 }]) expect((await cast('play', id)).status).toBe(400);
      expect((await cast('pause')).status).toBe(400); expect((await cast('delete')).status).toBe(400); expect((await cast('play', song, OLD)).status).toBe(404); expect(writes).toBe(n);
    });
    it('gives the TV a new code after Disconnect, and a day after the last tap', async () => {
      await poll(); await connect(); expect((await cast('leave')).status).toBe(200);
      expect((await cast('play', song)).status).toBe(409); expect((await connect()).status).toBe(409);
      expect(await poll()).toEqual({ status: 200, renew: true }); expect(doc()).toBeUndefined();
      await poll(); await connect(); doc().usedAt -= 90000000; expect((await cast('state')).status).toBe(409); expect((await poll({ ready: false })).renew).toBe(true);
    });
    it('does not start a video tapped long before the TV was on', async () => {
      await poll(); await connect(); doc().now = { seq: Date.now() - 200000, do: 'play', id: song, title: 'x' }; expect((await poll()).late).toBe(true);
    });
    it('tells the phone what the TV does', () => {
      const now = { seq: 5, do: 'play' }, of = (o, ms) => tvStatus({ now, got: 5, st: 'playing', on: true, ...o }, ms);
      expect([of({}), of({ st: 'paused' }), of({ st: 'press' }), of({ st: 'loading' }), of({ st: 'blocked' }), of({ st: 'ended' }), of({ on: false }), of({ now: null })]).toEqual(['playing', 'paused', 'press', 'sending', 'blocked', 'off', 'fail', 'off']);
      expect([of({ got: 4 }, 1000), of({ got: 4 }, 30000), of({ got: 4 })]).toEqual(['sending', 'fail', 'fail']);
    });
  });
  it('has no staff actions', async () => { for (const action of ['load', 'save', 'codes', 'private', 'constructor']) expect((await call({ action, propertyId: 'p1' })).status).toBe(400); });
  it('does not show a guest what went wrong inside', async () => {
    vi.stubEnv('PMS_ADMIN_JSON', ''); const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await call({ action: 'get', code: A }); expect(r.status).toBe(500); expect(r.error).toBe('Something went wrong. Please try again.'); log.mockRestore();
  });
  describe('pictures of the shop and the ads', () => {
    const get = async url => { const out = { headers: {} }; await handler({ method: 'GET', url, headers: {} }, { setHeader(k, v) { out.headers[k] = v; }, status(s) { out.status = s; return this; }, json(d) { out.body = d; return this; }, end(d) { out.status = this.statusCode; out.body = d; } }); return out; };
    it('sends a kept picture, and nothing else', async () => {
      const id = 'c'.repeat(20); docs[`guestImages/${id}`] = { type: 'image/jpeg', data: Buffer.from('pic').toString('base64') }; docs[`guestImages/${'d'.repeat(20)}`] = { removedAt: 'x' }; docs[`guestImages/${'e'.repeat(20)}`] = { type: 'text/html', data: 'PGI+' };
      const ok = await get(`/api/guest?image=${id}`); expect([ok.status, ok.body.toString(), ok.headers['Content-Type']]).toEqual([200, 'pic', 'image/jpeg']);
      for (const bad of ['d'.repeat(20), 'e'.repeat(20), 'f'.repeat(20), '../users/dir', '']) expect((await get(`/api/guest?image=${encodeURIComponent(bad)}`)).status).toBe(404);
    });
  });
});

describe('icons in every language', () => {
  const icon = s => infoLines(s, { list: true, icon: 'none' })[0].icon;
  // [icon, en, ms, zh, ta, ja]: the words used on the properties' pages
  it.each([
    ['pin', 'Address: x', 'Alamat: x', '地址: x', 'முகவரி: x', '住所: x'],
    ['pool', 'Swimming pool: x', 'Kolam renang: x', '游泳池: x', 'நீச்சல் குளம்: x', 'プール: x'],
    ['gym', 'Gym: x', 'Gim: x', '健身房: x', 'உடற்பயிற்சிக் கூடம்: x', 'ジム: x'],
    ['office', 'Management office: x', 'Pejabat pengurusan: x', '管理处: x', 'நிர்வாக அலுவலகம்: x', '管理事務所: x'],
    ['shield', 'Security: x', 'Pengawal keselamatan: x', '保安: x', 'பாதுகாப்பு: x', '警備: x'],
    ['basket', 'Groceries: x', 'Kedai runcit: x', '超市: x', 'மளிகைக் கடைகள்: x', 'スーパー・コンビニ: x'],
    ['food', 'Food court: x', 'Tempat makan: x', '美食广场: x', 'உணவு வளாகம்: x', 'フードコート: x'],
    ['dryer', 'Hairdryer: x', 'Pengering rambut: x', '吹风机: x', 'முடி உலர்த்தி: x', 'ドライヤー: x'],
    ['iron', 'Iron: x', 'Seterika: x', '熨斗: x', 'இஸ்திரிப் பெட்டி: x', 'アイロン: x'],
    ['clean', 'Housekeeping: x', 'Pengemasan bilik: x', '清洁服务: x', 'அறை சுத்தம்: x', '清掃サービス: x'],
    ['wallet', 'Security deposit: x', 'Deposit keselamatan: x', '押金: x', 'பாதுகாப்பு வைப்புத்தொகை: x', '保証金: x'],
    ['train', 'LRT Station Pudu', 'Stesen LRT Pudu', 'LRT Pudu 轻快铁站', 'LRT Pudu நிலையம்', 'LRT Pudu 駅'],
    ['bus', 'Rapid KL Bus Service', 'Perkhidmatan bas Rapid KL', 'Rapid KL 巴士服务', 'Rapid KL பேருந்து சேவை', 'Rapid KL バス'],
    ['car', 'Taxi', 'Teksi', '出租车', 'டாக்சி', 'タクシー'],
    ['ban', 'No smoking', 'Dilarang merokok', '禁止吸烟', 'புகைபிடிக்கக் கூடாது', '禁煙']
  ])('%s', (want, ...texts) => expect(texts.map(icon)).toEqual(texts.map(() => want)));
  it('a Malay train is not a car', () => expect([icon('Kereta api'), icon('Tempat letak kereta')]).toEqual(['train', 'car']));
});
