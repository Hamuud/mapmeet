const { light, dark, fixed } = require('./theme/palette');

/** A colour that differs by theme: `text-muted-light dark:text-muted-dark`. */
const pair = (key) => ({ light: light[key], dark: dark[key] });

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './features/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Indigo: selected, linked, interactive. As text, pair 500 with
        // `dark:text-brand-300`; 500 alone is too dim on black.
        brand: {
          50:  '#EEF0FB',
          100: '#DDE2F7',
          200: '#C3CAF5',
          300: dark.brandText,
          400: '#6A78DE',
          450: dark.brandFill,     // the fill on dark: 500, lifted
          500: light.brandFill,
          600: '#3B4CC4',
          700: '#2E3CA0',
          800: '#25307E',
          900: '#1C2560',
        },
        // Orange: create, and unread counts. Nothing else.
        accent: {
          100: '#FFE3D5',
          300: dark.accentText,
          400: fixed.accent,       // large glyphs only
          500: fixed.accentStrong, // safe under small white text
          600: '#A83900',
          700: '#8A2F00',
        },
        surface: pair('page'),
        panel: pair('card'),
        elevated: pair('sunken'),
        thumb: pair('thumb'),
        scrim: pair('scrim'),
        border: pair('hairline'),
        muted: pair('textTertiary'),
        text: pair('text'),
        ink2: pair('textSecondary'),
        danger: { ...pair('dangerText'), fill: fixed.danger },
        success: pair('successText'),
        warning: pair('warningText'),
      },
      // iOS always used the system font; the web now does too, with
      // Manrope for the systems that don't have San Francisco.
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Manrope', 'sans-serif'],
      },
      // Named by what they are for: tile, control, card, sheet.
      borderRadius: {
        lg: '10px',
        xl: '14px',
        '2xl': '20px',
        '3xl': '28px',
      },
      spacing: {
        18: '4.5rem',
      },
    },
  },
  plugins: [],
};
