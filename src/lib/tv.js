// lib/tv.js (31 Dec 2026): Play on TV. The TV shows /tv (public/tv.html) and asks api/guest.js every few seconds what to play; the phone's taps wait there.
// A guest connects by typing the code on the TV's screen (Connect TV). Only phones that typed it control the TV, so nobody from an earlier stay can.
// The PMS has no part in this.
//   guestTvs/{tvCode}   made when someone presses OK on the TV's page; deleted when the TV is disconnected, or a day after the last tap. The TV then shows a new code
//     seenAt, got, st    when the TV last asked, the last seq it took, what became of it
//     property, unit, usedAt    once connected: shown on the TV; the last tap
//     now { seq, do 'play' | 'pause' | 'resume' | 'stop', id, title }    the last tap; seq = when, in ms
//     gone    1 = disconnected
import { createHash } from 'node:crypto';

const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';   // as the QR codes: no look-alikes
export const TV_KEY = /^[0-9a-f]{32}$/;
// The TV keeps a long random key; its code is worked out from it, so knowing a code doesn't let anyone pose as the TV
export function tvCodeOf(key) {
  let out = '';
  for (let i = 0; out.length < 6; i++) for (const b of createHash('sha256').update(`widebed-tv:${i}:${key}`).digest()) if (b < 248 && out.length < 6) out += CHARS[b % 31];
  return out;
}
// As a guest types it: 'ABC 234' -> 'abc234'; '' = not a TV code
export const cleanTvCode = s => { const c = String(s || '').toLowerCase().replace(/[\s-]/g, ''); return /^[a-hjkmnp-z2-9]{6}$/.test(c) ? c : ''; };
export const DOES = ['play', 'pause', 'resume', 'stop'];
export const STATES = ['', 'loading', 'press', 'playing', 'paused', 'ended', 'blocked'];
export const LATE_MS = 120000;     // a TV turned on later than this after a tap doesn't start by itself
export const SEEN_MS = 150000;     // the TV writes seenAt once a minute: older than this = off
export const FORGET_MS = 86400000; // a day without a tap: disconnected
