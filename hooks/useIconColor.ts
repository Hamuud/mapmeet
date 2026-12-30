import { useThemeColors } from './useThemeColors';

/** Returns the "ink" color for UI chrome icons in the current theme —
 *  dark on light, light on dark. */
export function useIconColor(): string {
  return useThemeColors().text;
}
