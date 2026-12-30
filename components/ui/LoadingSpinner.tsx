import { ActivityIndicator, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  size?: 'small' | 'large';
  fullScreen?: boolean;
};

export function LoadingSpinner({ size = 'large', fullScreen }: Props) {
  const c = useThemeColors();
  return (
    <View
      className={[
        'items-center justify-center',
        fullScreen ? 'flex-1 bg-surface-light dark:bg-surface-dark' : '',
      ].join(' ')}
    >
      <ActivityIndicator size={size} color={c.brandText} />
    </View>
  );
}
