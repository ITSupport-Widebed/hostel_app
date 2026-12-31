// lib/shop.js (31 Dec 2026): the guest's cart and the order. No payment and no order record: the order is a WhatsApp message the guest sends to the number
// staff set in the PMS (Portfolio > Guest QR > Shop). A cart is [{ id, opt, n }]; names and prices always come from the products of the page.
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no look-alikes: the number may be read out on the phone
export const MAX_QTY = 20, MAX_LINES = 30;
export const money = sen => `RM ${(sen / 100).toFixed(2)}`;
const same = (a, b) => a.id === b.id && a.opt === b.opt;

// What of a cart can still be ordered: a product, size or colour may be gone or sold out since
export function linesOf(cart, items) {
  return (Array.isArray(cart) ? cart : []).slice(0, MAX_LINES).flatMap(({ id, opt = '', n } = {}) => {
    const item = items.find(i => i.id === id), count = Math.min(MAX_QTY, Math.floor(n));
    if (!item || item.out || !(count > 0) || (item.opts.length ? !item.opts.includes(opt) : opt)) return [];
    return [{ key: `${id}:${opt}`, id, opt, n: count, item, sum: item.price * count }];
  });
}
export const totalOf = lines => lines.reduce((s, l) => s + l.sum, 0);
export const countOf = lines => lines.reduce((s, l) => s + l.n, 0);
export function addTo(cart, line) {
  const old = cart.find(l => same(l, line));
  return old ? setCount(cart, line, old.n + line.n) : cart.length < MAX_LINES ? [...cart, line] : cart;
}
export const setCount = (cart, line, n) => cart.flatMap(l => (!same(l, line) ? [l] : n > 0 ? [{ ...l, n: Math.min(MAX_QTY, n) }] : []));

export const newRef = (random = n => crypto.getRandomValues(new Uint8Array(n))) => `W-${[...random(5)].map(b => CHARS[b % CHARS.length]).join('')}`;
// What the guest must fill in before ordering: which of the fields are missing or can't be right
export function badFields({ name, phone, email }) {
  const p = String(phone || '').trim(), n = p.replace(/\D/g, '').length, e = String(email || '').trim();
  return [!String(name || '').trim() && 'name', !(/^[+\d\s().-]+$/.test(p) && n >= 8 && n <= 15) && 'phone', e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && 'email'].filter(Boolean);
}
// In English, whatever language the guest reads: staff read it. A line break typed by the guest can't pass for a line of the order
export function orderText({ ref, property, unit, lines, name, phone, email, note }) {
  const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
  return [`*New order ${ref}*`, `${property}, unit ${unit}`, flat(name) && `Name: ${flat(name)}`, flat(phone) && `Phone: ${flat(phone)}`, flat(email) && `Email: ${flat(email)}`, '',
    ...lines.map(l => `${l.n} x ${l.item.name}${l.opt ? ` (${l.opt})` : ''} = ${money(l.sum)}`), '', `*Total: ${money(totalOf(lines))}*`, flat(note) && `Note: ${flat(note)}`].filter(s => s !== undefined && s !== false).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
export const orderUrl = (to, text) => `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
