import { useState } from 'react';
import { ActivityIndicator, Pressable, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useT } from '@/i18n';

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (value: string) => void;
  /** Looking things up; the spinner takes the place of the clear button. */
  busy?: boolean;
};

/** A search box inside a form. Lights up while you type in it, the same
 *  way `Input` does, and clears with one tap. */
export function SearchField({ value, onChangeText, busy, ...rest }: Props) {
  const c = useThemeColors();
  const t = useT();
  const [focused, setFocused] = useState(false);

  return (
    <View
      className={[
        'h-12 flex-row items-center rounded-xl border bg-panel-light px-4 dark:bg-panel-dark',
        focused
          ? 'border-brand-500 dark:border-brand-300'
          : 'border-border-light dark:border-border-dark',
      ].join(' ')}
    >
      <Icon name="search" size={18} tone={focused ? 'brand' : 'muted'} />
      <TextField
        {...rest}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={rest.accessibilityLabel ?? rest.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="ml-2 h-full flex-1 text-[16px] text-text-light outline-none dark:text-text-dark"
      />
      {busy ? (
        <ActivityIndicator size="small" color={c.brandText} />
      ) : value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('address.clear')}
        >
          <Icon name="close-circle" size={18} tone="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}
