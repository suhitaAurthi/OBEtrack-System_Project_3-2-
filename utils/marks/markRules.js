// markRules.js — the rules of a typed mark (components/ui.js MarkInput), kept
// free of React so the desktop grid, paste and import can share them.
// cleanMarkText: what typing leaves in the box (comma → point, digits and
//   points only); readMark: what a cleaned text means — empty is "not
//   entered" (null, never 0), anything negative, not a number or above max
//   is refused.
export const cleanMarkText = (t) => t.replace(',', '.').replace(/[^0-9.]/g, '');

export function readMark(clean, max) {
  if (clean.trim() === '') return { ok: true, value: null };
  const n = Number(clean);
  if (Number.isFinite(n) && n >= 0 && (max == null || n <= max)) return { ok: true, value: n };
  return { ok: false, value: null };
}

export const MARK_MAX_LENGTH = 6;
