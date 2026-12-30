import { Modal, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Icon } from '@/components/ui/Icon';
import { useT } from '@/i18n';
import { useModerationStore } from '@/store/moderation.store';

function formatUntil(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Shown when a muted or banned account tries to post, join, or otherwise
 *  act. Mounted once in the tabs layout; the moderation store opens it. */
export function RestrictionDialog() {
  const t = useT();
  const open = useModerationStore((s) => s.blockedOpen);
  const hide = useModerationStore((s) => s.hideBlocked);
  const banned = useModerationStore((s) => s.banned);
  const mutedUntil = useModerationStore((s) => s.mutedUntil);

  const stillMuted = !!mutedUntil && new Date(mutedUntil).getTime() > Date.now();

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={hide}>
      <View className="flex-1 items-center justify-center bg-scrim-light dark:bg-scrim-dark px-6">
        <View className="w-full max-w-[400px] gap-3 rounded-3xl bg-panel-light p-6 dark:bg-panel-dark">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-danger-light/10 dark:bg-danger-dark/15">
            <Icon
              name={banned ? 'ban' : 'time-outline'}
              size={24}
              tone="danger"
            />
          </View>

          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {banned ? t('restriction.blockedTitle') : t('restriction.mutedTitle')}
          </Text>

          <Text className="text-[15px] leading-snug text-ink2-light dark:text-ink2-dark">
            {banned
              ? t('restriction.blockedBody')
              : t('restriction.mutedBody')}
          </Text>

          {!banned && stillMuted && mutedUntil ? (
            <View className="gap-0.5 rounded-2xl bg-elevated-light px-4 py-3 dark:bg-elevated-dark">
              <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                {t('restriction.availableAgain')}
              </Text>
              <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
                {formatUntil(mutedUntil)}
              </Text>
            </View>
          ) : null}

          <PrimaryButton label={t('restriction.gotIt')} size="lg" fullWidth onPress={hide} />
        </View>
      </View>
    </Modal>
  );
}
