import { Switch, type SwitchProps } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = Pick<
  SwitchProps,
  'value' | 'onValueChange' | 'disabled' | 'accessibilityLabel'
>;

/** The system switch in the app's colours. */
export function Toggle(props: Props) {
  const c = useThemeColors();
  return (
    <Switch
      trackColor={{ false: c.control, true: c.brandFill }}
      thumbColor={c.white}
      ios_backgroundColor={c.sunken}
      {...props}
    />
  );
}
