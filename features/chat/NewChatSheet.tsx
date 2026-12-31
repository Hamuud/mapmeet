import { router } from 'expo-router';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FriendPicker } from '@/components/events/FriendPicker';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Icon, type IconName } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useFriends } from '@/hooks/useFriends';
import { useT } from '@/i18n';

type Props = {
  open: boolean;
  viewerId: string | null;
  onClose: () => void;
  onNewGroup: () => void;
};

/** Start writing to somebody: pick a friend, or gather a few in a group.
 *  Nothing is sent and nobody is told until the first message. */
export function NewChatSheet({ open, viewerId, onClose, onNewGroup }: Props) {
  const t = useT();
  const { height } = useWindowDimensions();
  const friends = useFriends(viewerId, open);

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.9} autoHeight>
      <View className="gap-4 pb-1">
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('newChat.title')}
          </Text>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>

        <ScrollView
          style={{ maxHeight: Math.round(height * 0.6) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-4">
            <Option
              icon="people"
              title={t('newGroup.title')}
              body={t('newChat.groupHint')}
              onPress={onNewGroup}
            />
            <View className="gap-2">
              <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {t('newChat.writeToFriend')}
              </Text>
              <FriendPicker
                mode="open"
                friends={friends}
                onPress={(f) => {
                  onClose();
                  router.navigate({
                    pathname: '/dm/[username]',
                    params: { username: f.username },
                  });
                }}
              />
            </View>
            {/* After the friends: above them, with their own search right
                below, it was unclear which of the two to use. */}
            <Option
              icon="person-add"
              title={t('newChat.findSomeone')}
              body={t('newChat.findSomeoneHint')}
              // This panel stays open underneath, so Back returns to it.
              onPress={() =>
                router.navigate({ pathname: '/friends', params: { find: '1' } })
              }
            />
          </View>
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

function Option({
  icon,
  title,
  body,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-[60px] flex-row items-center gap-3 active:opacity-70"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-500/10 dark:bg-brand-300/20">
        <Icon name={icon} size={20} tone="brand" />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-text-light dark:text-text-dark">
          {title}
        </Text>
        <Text className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {body}
        </Text>
      </View>
      <Icon name="chevron-forward" size={16} tone="muted" />
    </Pressable>
  );
}
