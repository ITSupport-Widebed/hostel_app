// lib/guest-page.js: reads the records the PMS writes (PMS Firestore; there: src/lib/guest-page.js and api/guest.js). This app never writes them.
//   guestCodes/{code}        { propertyId, unitId, active }   a replaced code has active false
//   guestPages/{propertyId}  langs [..]   info { <lang>: { welcome, wifi, times, bus, rules } }   unitInfo { <unitId>: { <lang>: {...} } }
//     contacts { cs | bus | fo: { no, hrs, wa } }   media [{ id, type 'songs' | 'movies', cat, title }]   priv { wpw, note }   unitPriv { <unitId>: {...} }
// KEEP IN STEP with the PMS: these keys, LANGS, CATS and the shape of a code.
export const LANGS = { en: 'English', ms: 'Bahasa Melayu', zh: '中文', ta: 'தமிழ்', ja: '日本語' };
const INFO = ['welcome', 'wifi', 'times', 'bus', 'rules'], PRIVATE = ['wpw', 'note'], CONTACTS = ['cs', 'bus', 'fo'], MEDIA = ['songs', 'movies'];
// In the order guests see them. Their names are in guest-words.js
export const CATS = { songs: ['emotional', 'party', 'workout', 'chill', 'other'], movies: ['action', 'comedy', 'romance', 'horror', 'family', 'other'] };
export const CODE_OK = /^[a-hjkmnp-z2-9]{10}$/;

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
export const privateInfo = (page, unitId) => Object.fromEntries(PRIVATE
  .map(key => [key, page.unitPriv?.[unitId]?.[key] || page.priv?.[key] || '']).filter(([, v]) => v));

// Everything a guest may see without signing in. Anything not listed here never leaves the server; hasPrivate only says there is more.
export function publicPage(raw, { unitId, unit, property }) {
  const langs = Object.keys(LANGS).filter(l => l === 'en' || raw.langs?.includes(l));
  const p = { info: {}, contacts: {}, media: [], ...raw };
  const media = p.media.filter(m => /^[\w-]{11}$/.test(m?.id || '') && MEDIA.includes(m.type)).map(m => ({ id: m.id, type: m.type, cat: CATS[m.type].includes(m.cat) ? m.cat : 'other', title: m.title || '' }));
  return {
    property, unit, langs, media, hasPrivate: Object.keys(privateInfo(p, unitId)).length > 0,
    info: Object.fromEntries(langs.map(l => [l, Object.fromEntries(INFO.map(key => [key, infoText(p, unitId, l, key)]))])),
    contacts: CONTACTS.map(key => ({ key, no: p.contacts[key]?.no || '', hrs: p.contacts[key]?.hrs || '', digits: phoneDigits(p.contacts[key]?.no), wa: p.contacts[key]?.wa === true })).filter(c => c.digits)
  };
}
