import { Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useT } from '@/i18n';
import { formatEventTime } from '@/utils/format';
import type { EventWithCreator, ProfileRef } from '@/types';

import { friendlyDate } from './dates';

export type SentInvite = { friend: ProfileRef; ok: boolean };

type Props = {
  event: EventWithCreator;
  invites: SentInvite[];
  onOpenChat: () => void;
  onOpenInvitation: (username: string) => void;
  onInvite: () => void;
  onViewOnMap: () => void;
};

/** What the sheet turns into once the event exists: that it worked, who
 *  has been asked, and the things people do next. */
export function CreatedPanel({
  event,
  invites,
  onOpenChat,
  onOpenInvitation,
  onInvite,
  onViewOnMap,
}: Props) {
  const t = useT();
  const isPrivate = event.visibility === 'private';
  const reached = invites.filter((i) => i.ok);
  const only = reached.length === 1 ? reached[0]!.friend : null;

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 24, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-3">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-success-light/10 dark:bg-success-dark/20">
            <Icon name="checkmark" size={34} tone="success" />
          </View>
          <Text
            accessibilityRole="header"
            className="text-center text-[22px] font-bold leading-7 text-text-light dark:text-text-dark"
          >
            {t('createEvent.doneTitle')}
          </Text>
          <Text className="text-center text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
            {t(isPrivate ? 'createEvent.donePrivate' : 'createEvent.donePublic')}{' '}
            {t('createEvent.doneWhere')}
          </Text>
        </View>

        <View className="flex-row items-center gap-3 rounded-2xl bg-elevated-light p-4 dark:bg-elevated-dark">
          <Text style={{ fontSize: 30 }}>{event.emoji}</Text>
          <View className="flex-1 gap-0.5">
            <Text
              className="text-[17px] font-semibold leading-[22px] text-text-light dark:text-text-dark"
              numberOfLines={2}
            >
              {event.title}
            </Text>
            <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
              {t('createEvent.startsAt', {
                date: friendlyDate(event.event_date, t),
                time: formatEventTime(event.event_time),
              })}
            </Text>
            {event.address ? (
              <Text
                className="text-[13px] text-ink2-light dark:text-ink2-dark"
                numberOfLines={1}
              >
                {event.address}
              </Text>
            ) : null}
          </View>
        </View>

        {invites.length > 0 ? (
          <View className="gap-1">
            {invites.map(({ friend, ok }) => (
              <View key={friend.id} className="min-h-[52px] flex-row items-center gap-3">
                <Avatar name={friend.display_name} uri={friend.avatar_url} />
                <View className="flex-1">
                  <Text
                    className="text-[15px] font-semibold text-text-light dark:text-text-dark"
                    numberOfLines={1}
                  >
                    {friend.display_name}
                  </Text>
                  <Text
                    className="text-[13px] text-ink2-light dark:text-ink2-dark"
                    numberOfLines={1}
                  >
                    @{friend.username}
                  </Text>
                </View>
                <Icon
                  name={ok ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  tone={ok ? 'success' : 'danger'}
                />
                <Text
                  className={[
                    'text-[13px] font-semibold',
                    ok
                      ? 'text-success-light dark:text-success-dark'
                      : 'text-danger-light dark:text-danger-dark',
                  ].join(' ')}
                >
                  {t(ok ? 'createEvent.inviteSent' : 'createEvent.inviteFailed')}
                </Text>
              </View>
            ))}
            {reached.length > 0 ? (
              <Text className="mt-1 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
                {t('createEvent.inviteNext')}
              </Text>
            ) : null}
            {only ? (
              <Pressable
                onPress={() => onOpenInvitation(only.username)}
                accessibilityRole="button"
                hitSlop={8}
                className="mt-1 self-start active:opacity-60"
              >
                <Text className="text-[13px] font-semibold leading-[18px] text-brand-500 dark:text-brand-300">
                  {t('invite.whereItIs', { count: 1 })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View className="gap-2 pt-3">
        <PrimaryButton
          label={t(invites.length > 0 ? 'createEvent.inviteMore' : 'invite.title')}
          size="lg"
          variant={invites.length > 0 ? 'secondary' : 'primary'}
          leftIcon={
            <Icon
              name="person-add-outline"
              size={18}
              tone={invites.length > 0 ? 'brand' : 'inverse'}
            />
          }
          onPress={onInvite}
          fullWidth
        />
        <PrimaryButton
          label={t('createEvent.openChat')}
          size="lg"
          variant={invites.length > 0 ? 'primary' : 'secondary'}
          leftIcon={
            <Icon
              name="chatbubbles-outline"
              size={18}
              tone={invites.length > 0 ? 'inverse' : 'brand'}
            />
          }
          onPress={onOpenChat}
          fullWidth
        />
        <PrimaryButton
          label={t('createEvent.viewOnMap')}
          variant="ghost"
          onPress={onViewOnMap}
          fullWidth
        />
      </View>
    </View>
  );
}
