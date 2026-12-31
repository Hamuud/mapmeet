import { Pressable, Text } from 'react-native';

import { useCopyUsername } from '@/hooks/useCopyUsername';
import { useT } from '@/i18n';

/** The @username on a profile. A tap copies it. */
export function Username({ username }: { username: string }) {
  const t = useT();
  const copy = useCopyUsername();
  return (
    <Pressable
      onPress={() => copy(username)}
      // Up to the name above and out to a comfortable size below.
      hitSlop={{ top: 6, bottom: 16, left: 12, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel={`@${username}`}
      accessibilityHint={t('profile.copyUsername')}
      // Only as wide as the name, so the empty space beside it does nothing.
      className="max-w-full self-start active:opacity-50"
    >
      <Text
        className="text-[15px] text-muted-light dark:text-muted-dark"
        numberOfLines={1}
      >
        @{username}
      </Text>
    </Pressable>
  );
}
