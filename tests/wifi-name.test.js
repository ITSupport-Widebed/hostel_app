import { it, expect } from 'vitest';
import { wifiName } from '../src/lib/wifi-name.js';

it('finds the network name in the Wi-Fi text, and never the password', () => {
  expect(wifiName('Network: Cove-Guest\nThe password is in My stay.')).toBe('Cove-Guest');
  expect(wifiName('Rangkaian: Cove 5G')).toBe('Cove 5G'); expect(wifiName('网络：Cove')).toBe('Cove'); expect(wifiName('ネットワーク：Cove')).toBe('Cove');
  expect(wifiName('Wi-Fi password: abc\nSSID: Cove')).toBe('Cove');
  for (const t of ['', undefined, 'Wifi item place', 'Wi-Fi password: abc', 'Wi-Fi: Please ask the front office for the details of it.']) expect(wifiName(t)).toBe('');
});
