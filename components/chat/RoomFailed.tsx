import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useT } from '@/i18n';
import { goBack } from '@/utils/nav';

type Props = { reason: string; onRetry: () => void };

/** A conversation that would not open. It used to stay on "Loading…" for
 *  good, with no way forward and no way back. */
export function RoomFailed({ reason, onRetry }: Props) {
  const t = useT();
  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
      <ScreenHeader title="" onBack={() => goBack('/(tabs)/chat')} />
      <EmptyState
        emoji="📡"
        title={t('room.openFailed')}
        description={reason}
        actionLabel={t('common.retry')}
        onAction={onRetry}
      />
    </SafeAreaView>
  );
}
