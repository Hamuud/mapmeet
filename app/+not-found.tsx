import { Stack, router } from 'expo-router';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { useT } from '@/i18n';

export default function NotFoundScreen() {
  const t = useT();
  return (
    <>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <View className="flex-1 bg-surface-light dark:bg-surface-dark">
        <EmptyState
          emoji="🧭"
          title={t('notFound.body')}
          actionLabel={t('notFound.goHome')}
          onAction={() => router.replace('/')}
        />
      </View>
    </>
  );
}
