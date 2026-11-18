<<<<<<< HEAD
// theme.js
// One place for colours, type sizes and spacing so every admin screen
// looks like part of the same app.

export const colors = {
  ink: '#14213D', // header band, primary text
  inkSoft: '#2A3A5C',
  paper: '#EEF1EC', // app background (cool, chalk-tinted)
  surface: '#FFFFFF',
  line: '#D9DED8',
  lineSoft: '#E8ECE6',
  text: '#14213D',
  muted: '#5B6676',
  faint: '#8A94A3',

  primary: '#1F6F5C', // chalkboard green: actions, active states
  primarySoft: '#DCEBE5',
  amber: '#A86F00', // needs attention
  amberSoft: '#F7ECD2',
  brick: '#B3412E', // clashes, destructive actions
  brickSoft: '#F6DEDA',
  onInk: '#FFFFFF',
  onInkMuted: '#AEB8CC',
};

// Course types from the teacher module (Theory / Lab / Project).
export const typeColors = {
  Theory: { fg: '#2D4A7A', bg: '#DFE6F2' },
  Lab: { fg: '#1F6F5C', bg: '#DCEBE5' },
  Project: { fg: '#7A3E6B', bg: '#F0E1EC' },
};

export const type = {
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.text },
  small: { fontSize: 12, color: colors.muted },
  code: { fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 };
=======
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
>>>>>>> 0762fc6 (added backend portions)
