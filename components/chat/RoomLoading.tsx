import { ActivityIndicator, Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';
import { useT } from '@/i18n';

/** Messages on their way. In words, because a conversation that is merely
 *  empty for a second reads as one that was lost. */
export function RoomLoading() {
  const c = useThemeColors();
  const t = useT();
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator color={c.brandText} />
      <Text className="text-[15px] text-ink2-light dark:text-ink2-dark">
        {t('common.loading')}
      </Text>
    </View>
  );
}
