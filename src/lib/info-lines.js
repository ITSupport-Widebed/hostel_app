// lib/info-lines.js (29 Dec 2026): turns the plain text staff write in the PMS into rows with an icon, so they never have to format anything.
//   "Gym: Level 8, 7:00 am to 10:00 pm"  ->  a row: label "Gym", value, gym icon
//   a line without a label               ->  part of the row above it; else a paragraph, or its own row where `list` is on (Transport, House rules)
// First match wins, so the narrower word comes first ("Security deposit" is about money).
const FIND = [
  ['pin', /address|location|alamat|lokasi|地址|位置|முகவரி|住所/i],
  ['wallet', /deposit|payment|\bfees?\b|charges?|bayaran|押金|费用|支付|料金/i],
  ['wifi', /wi-?fi|network|internet|rangkaian|网络/i],
  ['pool', /\bpool|swim|kolam|泳池|游泳|プール/i],
  ['gym', /\bgym|fitness|\bgim|健身|ジム/i],
  ['food', /food|restaurant|caf[eé]|breakfast|dining|makan|餐|食/i],
  ['basket', /grocer|super\s?market|\w*mart\b|\bshops?\b|\bmall\b|kedai|超市|商店|スーパー/i],
  ['dryer', /hair\s?-?dryer|pengering rambut|吹风机|ドライヤー/i],
  ['iron', /\biron(ing)?\b|seterika|熨斗|アイロン/i],
  ['clean', /housekeep|clean|laundry|towels?|rubbish|sampah|清洁|洗衣|清掃/i],
  ['train', /\b(lrt|mrt|ktm|ets|erl|train|rail|monorail|station|stesen)\b|地铁|火车|駅/i],
  ['bus', /\bbus(es)?\b|shuttle|transport|\bbas\b|pengangkutan|巴士|交通|バス/i],
  ['car', /\bcars?\b|\bpark(ing)?\b|\bgrab\b|taxi|kereta|停车|出租|駐車/i],
  ['clock', /check-?\s?(in|out)|\btimes?\b|\bhours?\b|daftar|入住|退房|时间|チェック/i],
  ['shield', /security|guard|keselamatan|保安|警備/i],
  ['office', /office|reception|lobby|pejabat|管理处|前台|フロント/i],
  ['ban', /^no\b|not allowed|do not|don't|dilarang|jangan|禁止|请勿/i]
];
export const iconOf = (s, other) => FIND.find(([, re]) => re.test(s))?.[0] || other;
export const isAddress = s => FIND[0][1].test(s);

// A label is four words at most and has no digits: "7:00 am", "https://..." and "The deposit is paid back in:" are not labels
const LABEL = /^([^\s\d:：/][^\d:：]{0,39}?)\s*(?::\s+|：\s*)(\S.*)$/u;
export function infoLines(text, { list = false, icon = 'dot' } = {}) {
  const out = []; let open = false;   // open: the next line may still belong to the row above
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim().replace(/^[-•*]\s+/, '');
    if (!line) { open = false; continue; }
    const hit = LABEL.exec(line), m = hit && hit[1].split(/\s+/).length <= 4 ? hit : null, last = out[out.length - 1];
    if (m) out.push({ icon: iconOf(m[1], icon), label: m[1], value: m[2] });
    else if (open && last.label) last.value += '\n' + line;
    else if (list) out.push({ icon: iconOf(line, icon), label: '', value: line });
    else if (open) last.value += '\n' + line;
    else out.push({ icon: '', label: '', value: line });
    open = true;
  }
  return out;
}
// The heading of the guest page. Staff usually write one short line ("Welcome to Cove."): that is the heading, and any other lines go below the key card.
// A longer first line stays a text, under the usual heading.
export function helloOf(text, usual) {
  const [first, ...more] = String(text || '').trim().split('\n');
  return first && first.trim().length <= 60 ? { title: first.trim().replace(/[.。]$/, ''), text: more.join('\n').trim() } : { title: usual, text: String(text || '').trim() };
}
// Web addresses in a text open when tapped: [{ text, href? }]
export const linkParts = s => String(s).split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).filter(Boolean).map(text => (/^https?:\/\//.test(text) ? { text, href: text } : { text }));

// Where the building is. The pin on the PMS's Property Map wins; a pin marked "approximate" only counts when there is no address to search for.
export function mapOf({ property = '', address = '', lat, lng, approx } = {}) {
  const spot = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  const q = spot && !(approx && address) ? `${lat},${lng}` : address ? [property, address].filter(Boolean).join(', ') : '';
  return q ? { url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, spot: approx ? null : spot } : null;
}
