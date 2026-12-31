// lib/guest-page.js: reads the records the PMS writes (PMS Firestore; there: src/lib/guest-page.js and api/guest.js). This app never writes them (guestTvs: see tv.js).
//   guestCodes/{code}        { propertyId, unitId, active }   a replaced code has active false
//   guestPages/{propertyId}  langs [..]   info { <lang>: { welcome, place, wifi, times, bus, rules } }   unitInfo { <unitId>: { <lang>: {...} } }
//     priv { wpw, note }   unitPriv { <unitId>: {...} }   the Wi-Fi password and a note (parking); everyone who scans that unit's code sees them (31 Dec 2026)
//   guestShared/media        { media [{ id, type 'songs' | 'movies', cat, title }] }   one list for every property
//   guestShared/contacts     { contacts { cs | bus | fo: { no, hrs, wa } } }   for every property. guestPages/{propertyId}.contacts (same shape) = a property's own,
//                              which wins contact by contact, together with its hours and WhatsApp tick
//   guestShared/shop         { on, no, items [{ id, name, price (sen), about, opts [..], img, out }] }   one shop for every property; no = the WhatsApp number orders go to (shop.js)
//   guestShared/ads          { on, secs, skip, slides [{ id, img, name, go '' | 'shop' | https address }] }   shown after every scan (components/AdScreen.vue)
//   guestImages/{id}         { type, data }   the pictures of both (data: base64)
//   guestPhotos/{propertyId} { fileId, v, type, data }   a small copy of the building photo on Portfolio > Properties (data: base64)
//   properties/{propertyId}  name, photoFileId, location { lat, lng, approx } (the Property Map's pin), info { address, city }
// 'place' = the building and what is in it; 'bus' = Transport (it was only the shuttle bus at first).
// KEEP IN STEP with the PMS: these keys, LANGS, CATS and the shape of a code.
export const LANGS = { en: 'English', ms: 'Bahasa Melayu', zh: '中文', ta: 'தமிழ்', ja: '日本語' };
const INFO = ['welcome', 'place', 'wifi', 'times', 'bus', 'rules'], CONTACTS = ['cs', 'bus', 'fo'], MEDIA = ['songs', 'movies'];
// In the order guests see them. Their names are in guest-words.js
export const CATS = { songs: ['emotional', 'party', 'workout', 'chill', 'other'], movies: ['action', 'scifi', 'comedy', 'romance', 'drama', 'horror', 'family', 'other'] };
export const CODE_OK = /^[a-hjkmnp-z2-9]{10}$/;

export const IMG_OK = /^[0-9a-f]{20}$/;
const pic = id => (IMG_OK.test(id || '') ? `/api/guest?image=${id}` : '');
// null = off, or nothing to show
function shopOf(s) {
  const to = phoneDigits(s?.no), items = (s?.items || []).filter(i => i?.id && i.name && Number.isInteger(i.price) && i.price > 0)
    .map(i => ({ id: i.id, name: i.name, price: i.price, about: i.about || '', opts: Array.isArray(i.opts) ? i.opts : [], img: pic(i.img), out: i.out === true }));
  return s?.on === true && to && items.length ? { to, items } : null;
}
function adsOf(a, shop) {
  const slides = (a?.slides || []).filter(s => s?.id && pic(s.img)).map(s => ({ id: s.id, img: pic(s.img), name: s.name || '', go: s.go === 'shop' ? (shop ? 'shop' : '') : /^https:\/\//.test(s.go || '') ? s.go : '' }));
  return a?.on === true && slides.length && a.secs > 0 ? { secs: a.secs, skip: a.skip >= 0 ? a.skip : 5, slides } : null;
}

// International digits for tel: and wa.me. 012-345 6789 -> 60123456789 (Malaysia when it starts with 0). '' = not a number
export function phoneDigits(no) {
  const s = String(no || '').trim(), d = s.replace(/\D/g, '');
  const full = !s.startsWith('+') && d.startsWith('0') ? '6' + d : d;
  return full.length >= 8 && full.length <= 15 ? full : '';
}

// One text for one unit: its own, else the property's; a missing translation shows English.
// A unit with its own English text never falls back to the property's translation: that would say something else.
export function infoText(page, unitId, lang, key) {
  const own = page.unitInfo?.[unitId] || {}, all = page.info || {};
  return own[lang]?.[key] || (!own.en?.[key] && all[lang]?.[key]) || own.en?.[key] || all.en?.[key] || '';
}
export const ownOf = (page, unitId, key) => page.unitPriv?.[unitId]?.[key] || page.priv?.[key] || '';   // wpw or note: the unit's, else the property's

// Everything a guest may see without signing in. Anything not listed here never leaves the server.
// place = { photo, address, lat, lng, approx }: where the building is and the address of its photo ('' = no photo; the page then starts with the key card).
export function publicPage(raw, { unitId, unit, property, place = {} }) {
  const langs = Object.keys(LANGS).filter(l => l === 'en' || raw.langs?.includes(l));
  const p = { info: {}, media: [], ...raw };
  const contact = key => { const own = p.contacts?.[key]; return (phoneDigits(own?.no) ? own : p.sharedContacts?.[key]) || {}; };
  const media = p.media.filter(m => /^[\w-]{11}$/.test(m?.id || '') && MEDIA.includes(m.type)).map(m => ({ id: m.id, type: m.type, cat: CATS[m.type].includes(m.cat) ? m.cat : 'other', title: m.title || '' }));
  const shop = shopOf(p.shop);
  return {
    property, unit, langs, media, shop, ads: adsOf(p.ads, shop), photo: place.photo || '', place: { address: place.address || '', lat: place.lat, lng: place.lng, approx: place.approx === true }, wpw: ownOf(p, unitId, 'wpw'), note: ownOf(p, unitId, 'note'),
    info: Object.fromEntries(langs.map(l => [l, Object.fromEntries(INFO.map(key => [key, infoText(p, unitId, l, key)]))])),
    contacts: CONTACTS.map(key => { const c = contact(key); return { key, no: c.no || '', hrs: c.hrs || '', digits: phoneDigits(c.no), wa: c.wa === true }; }).filter(c => c.digits)
  };
}
// What the page needs from properties/{id}; the photo's address is added by whoever serves it
export const placeOf = p => ({ address: [p?.info?.address, p?.info?.city].filter((v, i, all) => v && !(i && all[0]?.includes(v))).join(', '), lat: p?.location?.lat, lng: p?.location?.lng, approx: p?.location?.approx === true });
