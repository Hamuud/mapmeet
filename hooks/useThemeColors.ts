// NativeWind's hook, not React Native's: the built-in one only reports
// the OS setting and ignores the Light / Dark choice made in Settings.
import { useColorScheme } from 'nativewind';

import { dark, fixed, light } from '@/theme/palette';

const LIGHT = { ...light, ...fixed, isDark: false };
const DARK = { ...dark, ...fixed, isDark: true };

export type ThemeColors = typeof LIGHT;

/** The palette for the current theme, for the places a class name can't
 *  reach: icon colours, blur tints, spinners, switches. Prefer Tailwind
 *  classes everywhere else. */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return colorScheme === 'dark' ? DARK : LIGHT;
}
