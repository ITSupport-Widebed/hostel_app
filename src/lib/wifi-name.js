// lib/wifi-name.js (30 Dec 2026): the network's name in the Wi-Fi text staff wrote ("Network: Cove-Guest"), for My stay. '' = not written that way.
import { infoLines, iconOf } from './info-lines.js';

const PASSWORD = /password|passcode|kata laluan|密码|パスワード|கடவுச்சொல்/i;
export function wifiName(text) {
  for (const r of infoLines(text)) {
    const name = r.value.split('\n')[0].trim();
    // A network's name has 32 letters at most, so a sentence is not taken for one
    if (r.label && (iconOf(r.label) === 'wifi' || /\bssid\b|ネットワーク|நெட்வொர்க்/i.test(r.label)) && !PASSWORD.test(r.label) && name.length <= 32 && !/[.。]$/.test(name)) return name;
  }
  return '';
}
