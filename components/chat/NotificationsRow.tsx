import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { Toggle } from '@/components/ui/Toggle';
import { useT } from '@/i18n';

type Props = {
  muted: boolean;
  /** Resolves to whether the chat is muted now. */
  onToggle: () => Promise<boolean>;
};

/** Notifications for one conversation, on or off. A switch with words: as
 *  a bell in the header it said neither what it was set to nor what a tap
 *  would do, and people were afraid to press it. */
export function NotificationsRow({ muted, onToggle }: Props) {
  const t = useT();
  const toast = useToast();
  return (
    <View className="min-h-[56px] flex-row items-center gap-3 rounded-2xl bg-elevated-light px-4 py-2 dark:bg-elevated-dark">
      <Icon
        name={muted ? 'notifications-off' : 'notifications-outline'}
        size={20}
        tone="muted"
      />
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
          {t('chat.notifications')}
        </Text>
        <Text className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {t(muted ? 'chat.notificationsOff' : 'chat.notificationsOn')}
        </Text>
      </View>
      <Toggle
        value={!muted}
        accessibilityLabel={t('chat.notifications')}
        onValueChange={() => {
          onToggle().catch(() => toast.show(t('chat.muteFailed'), 'error'));
        }}
      />
    </View>
  );
}
