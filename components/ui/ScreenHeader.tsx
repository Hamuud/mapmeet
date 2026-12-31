import { Text, View } from 'react-native';

import { useT } from '@/i18n';
import { IconButton } from './IconButton';

type Props = {
  title: string;
  onBack: () => void;
  onTitlePress?: () => void;
  /** Sits opposite the back button; the title stays centred either way. */
  trailing?: React.ReactNode;
};

/** Header for every pushed screen: glass back button, centred title. */
export function ScreenHeader({ title, onBack, onTitlePress, trailing }: Props) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-3 px-4 py-1">
      <IconButton
        icon="chevron-back"
        material="glass"
        onPress={onBack}
        accessibilityLabel={t('common.back')}
      />
      <View className="flex-1 items-center">
        <Text
          className="text-center text-[17px] font-semibold text-text-light dark:text-text-dark"
          numberOfLines={1}
          accessibilityRole="header"
          onPress={onTitlePress}
        >
          {title}
        </Text>
      </View>
      <View className="min-w-[44px] items-end">{trailing}</View>
    </View>
  );
}
