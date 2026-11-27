// theme.js — the one look of OBEtrack.
//
// Every portal (head, coordinator, teacher, student) draws from the single
// palette below: a cool chalk-paper page, navy ink text, chalkboard-green
// actions, white cards with a hairline border.
//
// Two sets of names point at the same values, so both UI kits stay in step:
//   C, RADIUS, SPACE, FONT        → components/ui.js     (teacher, student)
//   colors, type, space, radius   → components/headUi.js (head, coordinator)
// Change a colour here and every portal changes with it.

const PALETTE = {
  ink: '#14213D', // titles, headings
  inkSoft: '#2A3A5C', // body text
  muted: '#5B6676', // secondary text
  faint: '#8A94A3', // placeholders, empty states
  line: '#D9DED8', // card and input borders
  lineStrong: '#C5CCC3', // chip borders, chart axis
  lineSoft: '#E8ECE6', // tracks, segmented background
  paper: '#EEF1EC', // page background
  surface: '#FFFFFF', // cards, inputs

  primary: '#1F6F5C', // actions, active states, "good"
  primarySoft: '#DCEBE5',
  primaryFaint: '#EEF6F2',
  primaryLine: '#B9D8CC',
  amber: '#A86F00', // needs attention, drafts
  amberSoft: '#F7ECD2',
  amberFaint: '#FCF8EE',
  brick: '#B3412E', // errors, absences, destructive actions
  brickSoft: '#F6DEDA',
  brickDeep: '#7E2C1F',
  violet: '#5B4B8A', // retake students
  violetSoft: '#E7E3F2',
};

// Course types (Theory / Lab / Project) look the same in every portal.
export const typeColors = {
  Theory: { fg: '#2D4A7A', bg: '#DFE6F2' },
  Lab: { fg: '#1F6F5C', bg: '#DCEBE5' },
  Project: { fg: '#7A3E6B', bg: '#F0E1EC' },
};

// ─── Names used by components/ui.js (teacher and student portals) ─────────
export const C = {
  ink: PALETTE.ink,
  text: PALETTE.inkSoft,
  muted: PALETTE.muted,
  faint: PALETTE.faint,
  line: PALETTE.line,
  lineStrong: PALETTE.lineStrong,
  bg: PALETTE.paper,
  card: PALETTE.surface,
  // "blue" is the action colour: buttons, links, active tabs and chips.
  blue: PALETTE.primary,
  blueSoft: PALETTE.primarySoft,
  blueFaint: PALETTE.primaryFaint,
  blueLine: PALETTE.primaryLine,
  green: PALETTE.primary,
  greenSoft: PALETTE.primarySoft,
  red: PALETTE.brick,
  redSoft: PALETTE.brickSoft,
  redDeep: PALETTE.brickDeep,
  amber: PALETTE.amber,
  amberSoft: PALETTE.amberSoft,
  amberFaint: PALETTE.amberFaint,
  violet: PALETTE.violet,
  violetSoft: PALETTE.violetSoft,
  slateSoft: PALETTE.lineSoft,
  navy: PALETTE.ink, // login background
};

export const RADIUS = { card: 10, input: 10, button: 10, chip: 999 };
export const SPACE = { page: 20, gap: 10 };
export const FONT = { title: 26, section: 15, body: 14, small: 12, label: 13 };

// ─── Names used by components/headUi.js (head and coordinator portals) ────
export const colors = {
  ink: PALETTE.ink,
  inkSoft: PALETTE.inkSoft,
  paper: PALETTE.paper,
  surface: PALETTE.surface,
  line: PALETTE.line,
  lineSoft: PALETTE.lineSoft,
  text: PALETTE.ink,
  muted: PALETTE.muted,
  faint: PALETTE.faint,

  primary: PALETTE.primary,
  primarySoft: PALETTE.primarySoft,
  amber: PALETTE.amber,
  amberSoft: PALETTE.amberSoft,
  brick: PALETTE.brick,
  brickSoft: PALETTE.brickSoft,
  onInk: '#FFFFFF',
  onInkMuted: '#AEB8CC',
};

export const type = {
  title: { fontSize: FONT.title, fontWeight: '800', color: colors.text },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: FONT.body, color: colors.text },
  small: { fontSize: FONT.small, color: colors.muted },
  code: { fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 };
