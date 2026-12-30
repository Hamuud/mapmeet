// The one place a colour is written down.
//
// Read by `tailwind.config.js` (classes) and by `useThemeColors` (icons,
// blur tints, anything that needs a value rather than a class), so the
// two can no longer drift apart. Names and values match the variables in
// the Figma file — see docs/design/liquid-glass.md.
//
// Every text colour here clears 4.5:1 on `page` and `card` in its theme,
// except light `accentText`: 4.64 on `card` but 4.22 on `page`, so orange
// text belongs on cards and sheets.

const light = {
  page: '#F6F4EE',
  card: '#FFFFFF',
  raised: '#FFFFFF',
  sunken: '#EDEAE1',
  /** Selected segment: must stay lighter than the track in both themes. */
  thumb: '#FFFFFF',
  text: '#14141A',
  textSecondary: '#4F4C45',
  textTertiary: '#69655D',
  textInverse: '#F6F4EE',
  hairline: 'rgba(20, 20, 26, 0.08)',
  control: '#8A867C',
  brandText: '#4B5FE0',
  brandFill: '#4B5FE0',
  brandTint: 'rgba(75, 95, 224, 0.12)',
  accentText: '#CF4600',
  dangerText: '#C4261D',
  successText: '#187238',
  warningText: '#8F5400',
  glass: 'rgba(255, 255, 255, 0.66)',
  glassThick: 'rgba(253, 252, 248, 0.88)',
  glassEdge: 'rgba(255, 255, 255, 0.70)',
  glassSelected: 'rgba(75, 95, 224, 0.13)',
  scrim: 'rgba(20, 20, 26, 0.40)',
};

const dark = {
  page: '#0B0B0E',
  card: '#17171C',
  raised: '#1D1D23',
  sunken: '#24242C',
  thumb: '#3E3E4A',
  text: '#F5F5F2',
  textSecondary: '#B4B4BC',
  textTertiary: '#9A9AA5',
  textInverse: '#0B0B0E',
  hairline: 'rgba(255, 255, 255, 0.10)',
  control: '#74747F',
  brandText: '#A3AEF2',
  brandFill: '#5468E8',
  brandTint: 'rgba(163, 174, 242, 0.18)',
  accentText: '#FF7A33',
  dangerText: '#FF8A7F',
  successText: '#63D68B',
  warningText: '#F2B85C',
  glass: 'rgba(29, 29, 35, 0.60)',
  glassThick: 'rgba(23, 23, 28, 0.88)',
  glassEdge: 'rgba(255, 255, 255, 0.18)',
  glassSelected: 'rgba(163, 174, 242, 0.20)',
  scrim: 'rgba(0, 0, 0, 0.60)',
};

/** Fills that carry white content and do not change with the theme. */
const fixed = {
  white: '#FFFFFF',
  /** Create button only: a large glyph, so 3:1 is enough. */
  accent: '#FE5800',
  /** Anything orange with small white text on it. */
  accentStrong: '#CF4600',
  danger: '#C4261D',
};

module.exports = { light, dark, fixed };
