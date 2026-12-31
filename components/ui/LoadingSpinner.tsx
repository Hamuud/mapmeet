import { ActivityIndicator, Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  size?: 'small' | 'large';
  fullScreen?: boolean;
  /** Says what is being waited for, when that isn't obvious. */
  label?: string;
};

export function LoadingSpinner({ size = 'large', fullScreen, label }: Props) {
  const c = useThemeColors();
  return (
    <View
      className={[
        'items-center justify-center',
        fullScreen ? 'flex-1 bg-surface-light dark:bg-surface-dark' : '',
      ].join(' ')}
    >
      <ActivityIndicator size={size} color={c.brandText} />
      {label ? (
        <Text className="mt-3 text-[15px] text-ink2-light dark:text-ink2-dark">
          {label}
        </Text>
      ) : null}
    </View>
  );
}
