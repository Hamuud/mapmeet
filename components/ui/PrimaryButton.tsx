import { forwardRef } from 'react';
import type { PressableProps, View } from 'react-native';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Variant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'ghost'
  | 'ghost-destructive'
  | 'destructive'
  | 'destructive-outline';
type Size = 'sm' | 'md' | 'lg';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  fullWidth?: boolean;
};

// primary     = ink on paper, the one main action
// accent      = orange, creating an event and nothing else
// secondary   = tinted fill, no outline
// ghost       = text only; `-destructive` in red, for the way in to
//               something that asks again first
// destructive = red fill for the final step, `-outline` for the way in
const container: Record<Variant, string> = {
  primary: 'bg-text-light dark:bg-text-dark active:opacity-80',
  accent: 'bg-accent-500 active:bg-accent-600',
  secondary: 'bg-elevated-light dark:bg-elevated-dark active:opacity-70',
  ghost: 'bg-transparent active:opacity-60',
  'ghost-destructive': 'bg-transparent active:opacity-60',
  destructive: 'bg-danger-fill active:opacity-80',
  'destructive-outline':
    'bg-danger-light/10 dark:bg-danger-dark/15 active:opacity-70',
};

const text: Record<Variant, string> = {
  primary: 'text-surface-light dark:text-surface-dark',
  accent: 'text-white',
  secondary: 'text-text-light dark:text-text-dark',
  ghost: 'text-text-light dark:text-text-dark',
  'ghost-destructive': 'text-danger-light dark:text-danger-dark',
  destructive: 'text-white',
  'destructive-outline': 'text-danger-light dark:text-danger-dark',
};

// Capsules at every size: controls are round, content is not.
const sizing: Record<Size, string> = {
  sm: 'h-9 px-4 rounded-full',
  md: 'h-11 px-5 rounded-full',
  lg: 'h-[52px] px-6 rounded-full',
};

const labelSize: Record<Size, string> = {
  sm: 'text-[13px] font-semibold',
  md: 'text-[15px] font-semibold',
  lg: 'text-[17px] font-semibold',
};

export const PrimaryButton = forwardRef<View, Props>(function PrimaryButton(
  {
    label,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    leftIcon,
    fullWidth,
    className,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  const c = useThemeColors();
  // Same colour as the label it stands in for.
  const spinnerColor: Record<Variant, string> = {
    primary: c.textInverse,
    accent: c.white,
    secondary: c.text,
    ghost: c.text,
    'ghost-destructive': c.dangerText,
    destructive: c.white,
    'destructive-outline': c.dangerText,
  };
  return (
    <Pressable
      ref={ref}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 4 : undefined}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      accessibilityRole="button"
      className={[
        'flex-row items-center justify-center',
        sizing[size],
        container[variant],
        fullWidth ? 'w-full' : '',
        isDisabled ? 'opacity-50' : '',
        className ?? '',
      ].join(' ')}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor[variant]} />
      ) : (
        <>
          {leftIcon ? <>{leftIcon}</> : null}
          <Text
            numberOfLines={1}
            className={[labelSize[size], text[variant], leftIcon ? 'ml-2' : ''].join(' ')}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
});
