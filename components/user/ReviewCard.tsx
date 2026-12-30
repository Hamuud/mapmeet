import { Text, View } from 'react-native';

import { useT } from '@/i18n';
import { Icon } from '@/components/ui/Icon';
import type { UserReview } from '@/services/ratings.service';
import { formatRelativeTime } from '@/utils/format';

/** One anonymous review. Author is never shown — the list RPC omits it —
 *  so this renders "Anonymous" for every review, including the ones a
 *  user reads about themselves. */
export function ReviewCard({ review }: { review: UserReview }) {
  const t = useT();
  return (
    <View className="gap-1.5 rounded-2xl bg-panel-light p-4 dark:bg-panel-dark">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Icon name="person-circle-outline" size={14} tone="muted" />
          <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
            {t('review.anonymous')}
          </Text>
        </View>
        <Text className="text-[11px] font-semibold text-muted-light dark:text-muted-dark">
          {formatRelativeTime(review.created_at)}
        </Text>
      </View>
      <Text className="text-[14px] leading-snug text-text-light dark:text-text-dark">
        {review.text}
      </Text>
    </View>
  );
}
