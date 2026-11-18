// theme.js — the one look of OBEtrack.
//
// These values are the admin portal's (Manage Teachers / Performance
// screens): light slate page, white bordered cards, blue actions. The
// teacher, coordinator and student portals read the same tokens through
// components/ui.js, so every portal looks and behaves the same.

export const C = {
  ink: '#0F172A', // titles
  text: '#334155', // body, field labels
  muted: '#64748B', // secondary text
  faint: '#94A3B8', // placeholders, empty states
  line: '#E2E8F0', // card and input borders
  lineStrong: '#CBD5E1', // chip borders
  bg: '#F8FAFC', // page background
  card: '#FFFFFF',
  blue: '#2563EB',
  blueSoft: '#DBEAFE',
  green: '#16A34A',
  greenSoft: '#DCFCE7',
  red: '#DC2626',
  redSoft: '#FEE2E2',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  violet: '#7C3AED',
  violetSoft: '#EDE9FE',
  slateSoft: '#E2E8F0',
  navy: '#0F172A', // login background
};

export const RADIUS = { card: 10, input: 8, button: 8, chip: 20 };
export const SPACE = { page: 20, gap: 10 };
export const FONT = { title: 22, section: 14, body: 14, small: 12, label: 13 };
