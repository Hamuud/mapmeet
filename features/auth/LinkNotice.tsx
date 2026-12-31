import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useT } from '@/i18n';
import { useAuthLinkStore } from '@/store/authLink.store';

/** Says what became of the email link that led to the sign-in screen. */
export function LinkNotice({ confirmed }: { confirmed: boolean }) {
  const t = useT();
  const status = useAuthLinkStore((s) => (s.recovery ? 'idle' : s.status));

  // A failed link points at the same address as a good one, `confirmed`
  // included, so the failure has to be looked at first.
  if (status === 'expired' || status === 'failed') {
    return (
      <View
        accessibilityRole="alert"
        className="flex-row gap-2.5 rounded-2xl bg-warning-light/10 px-4 py-3 dark:bg-warning-dark/15"
      >
        <Icon name="time-outline" size={20} tone="warning" />
        <Text className="flex-1 text-sm leading-5 text-text-light dark:text-text-dark">
          {t(status === 'expired' ? 'auth.linkExpired' : 'auth.linkFailed')}
        </Text>
      </View>
    );
  }
  if (!confirmed && status !== 'confirmed') return null;
  return (
    <View className="flex-row items-center gap-2.5 rounded-2xl bg-success-light/10 px-4 py-3 dark:bg-success-dark/15">
      <Icon name="checkmark-circle" size={20} tone="success" />
      <Text className="flex-1 text-sm font-medium text-success-light dark:text-success-dark">
        {t('auth.emailConfirmed')}
      </Text>
    </View>
  );
}
