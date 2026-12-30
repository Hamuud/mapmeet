import { Ionicons } from '@expo/vector-icons';

import { useThemeColors } from '@/hooks/useThemeColors';

export type IconName = keyof typeof Ionicons.glyphMap;

type Tone =
  | 'text'
  | 'muted'
  | 'inverse'
  | 'brand'
  | 'accent'
  | 'danger'
  | 'success'
  | 'warning'
  | 'white';

type Props = {
  name: IconName;
  size?: number;
  tone?: Tone;
};

/** An icon coloured by role, so it follows the theme on its own.
 *
 *  Screens used to pass one grey to `Ionicons` for both themes, which was
 *  too faint on paper and too faint on black. */
export function Icon({ name, size = 20, tone = 'text' }: Props) {
  const c = useThemeColors();
  const color: Record<Tone, string> = {
    text: c.text,
    muted: c.textTertiary,
    inverse: c.textInverse,
    brand: c.brandText,
    accent: c.accentText,
    danger: c.dangerText,
    success: c.successText,
    warning: c.warningText,
    white: c.white,
  };
  return <Ionicons name={name} size={size} color={color[tone]} />;
}
