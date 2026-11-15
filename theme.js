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
