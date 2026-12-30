import { forwardRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

/** A bare text input whose placeholder and caret follow the theme. For a
 *  labelled form field, use `Input`; this is for search boxes, composers
 *  and anything else that draws its own container. */
export const TextField = forwardRef<TextInput, TextInputProps>(function TextField(
  props,
  ref,
) {
  const c = useThemeColors();
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={c.textTertiary}
      selectionColor={c.brandText}
      {...props}
    />
  );
});
