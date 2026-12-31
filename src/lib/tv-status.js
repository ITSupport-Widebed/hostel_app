// What the phone says about the TV, from what api/guest.js knows ({ now, got, st, on }). waited = ms since the tap.
// 'off' = nothing on, 'sending', 'press' = the TV wants an OK on its remote, 'playing', 'paused', 'blocked' = YouTube only, 'fail' = the TV doesn't answer
export function tvStatus({ now, got, st, on }, waited = Infinity) {
  if (!now || now.do === 'stop') return 'off';
  if (got !== now.seq) return waited < 20000 ? 'sending' : 'fail';
  if (st === 'ended') return 'off';
  if (st === 'blocked') return 'blocked';
  if (!on) return 'fail';
  return st === 'press' || st === 'paused' || st === 'playing' ? st : 'sending';
}
