import { Text, View } from 'react-native';

import { useT } from '@/i18n';
import { IconButton } from './IconButton';

type Props = {
  title: string;
  onBack: () => void;
  /** Sits opposite the back button; the title stays centred either way. */
  trailing?: React.ReactNode;
};

/** Header for every pushed screen: glass back button, centred title. */
export function ScreenHeader({ title, onBack, trailing }: Props) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-3 px-4 py-1">
      <IconButton
        icon="chevron-back"
        material="glass"
        onPress={onBack}
        accessibilityLabel={t('common.back')}
      />
      <Text
        className="flex-1 text-center text-[17px] font-semibold text-text-light dark:text-text-dark"
        numberOfLines={1}
        accessibilityRole="header"
      >
        {title}
      </Text>
      <View className="min-w-[44px] items-end">{trailing}</View>
    </View>
  );
}
