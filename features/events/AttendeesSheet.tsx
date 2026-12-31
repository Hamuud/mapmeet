import { FlatList, Pressable, Text, View } from 'react-native';

import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { useT } from '@/i18n';
import type { EventAttendee, ProfileRef } from '@/types';

type Props = {
  open: boolean;
  attendees: EventAttendee[];
  /** From the event, not from `attendees.length` — the list is filtered
   *  by each person's own visibility setting and the count is not. */
  total: number;
  /** True when the list couldn't be fetched. Without this an empty list
   *  and a failed request look identical, and the sheet would tell the
   *  user that everyone had chosen to be unlisted. */
  failed?: boolean;
  viewerId: string | null;
  /** Friends the viewer invited who haven't answered. */
  waiting?: ProfileRef[];
  /** Omitted when the viewer can't invite, or the event is over. */
  onInvite?: () => void;
  onClose: () => void;
  onViewProfile: (person: ProfileRef) => void;
};

/** The full list of people going.
 *
 *  Reachable from the event sheet before joining, which is the whole
 *  point — until now this list only existed inside the members-only chat,
 *  so you could see who was coming only after committing to come.
 *
 *  Friends come first (the RPC orders them), and every row opens a
 *  profile, because "who is that" is the immediate next question. */
export function AttendeesSheet({
  open,
  attendees,
  total,
  failed = false,
  viewerId,
  waiting = [],
  onInvite,
  onClose,
  onViewProfile,
}: Props) {
  const t = useT();
  const hidden = failed ? 0 : Math.max(0, total - attendees.length);

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.8} autoHeight>
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('attendees.title', { count: total })}
          </Text>
          <IconButton icon="close" onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>

        <FlatList
          data={attendees}
          keyExtractor={(a) => a.id}
          style={{ maxHeight: 380 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 2 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onViewProfile(item)}
              className="flex-row items-center gap-3 rounded-2xl py-2 active:opacity-70"
            >
              <Avatar
                name={item.display_name}
                uri={item.avatar_url}
                size="sm"
              />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text
                    className="shrink text-[15px] font-semibold text-text-light dark:text-text-dark"
                    numberOfLines={1}
                  >
                    {item.id === viewerId ? t('common.you') : item.display_name}
                  </Text>
                  <VerifiedBadge role={item.role} size={14} />
                  {item.is_friend ? (
                    <View className="rounded-full bg-brand-500/10 dark:bg-brand-300/20 px-2 py-0.5">
                      <Text className="text-[11px] font-semibold text-brand-500 dark:text-brand-300">
                        {t('attendees.friend')}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  className="text-xs text-muted-light dark:text-muted-dark"
                  numberOfLines={1}
                >
                  @{item.username}
                </Text>
              </View>
              <Icon name="chevron-forward" size={14} tone="muted" />
            </Pressable>
          )}
          ListEmptyComponent={
            <Text className="py-4 text-sm text-muted-light dark:text-muted-dark">
              {failed ? t('attendees.failed') : t('attendees.none')}
            </Text>
          }
        />

        {/* Somebody chose not to be listed. Say so rather than letting the
            numbers quietly disagree — "12 going" over eight faces looks
            like a bug until you know it isn't. */}
        {hidden > 0 ? (
          <Text className="text-[13px] text-muted-light dark:text-muted-dark">
            {t('attendees.hidden', { count: hidden })}
          </Text>
        ) : null}

        <WaitingList people={waiting} onPress={onViewProfile} />

        {/* "Who's going" is where people look for a way to add someone. */}
        {onInvite ? (
          <PrimaryButton
            label={t('invite.title')}
            leftIcon={<Icon name="person-add-outline" size={16} tone="inverse" />}
            onPress={onInvite}
            fullWidth
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

/** People asked but not in yet. Shared with the chat's member list, so
 *  "1 going" is never the only trace of an invitation. */
export function WaitingList({
  people,
  onPress,
}: {
  people: ProfileRef[];
  onPress: (person: ProfileRef) => void;
}) {
  const t = useT();
  if (people.length === 0) return null;
  return (
    <View>
      {people.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => onPress(p)}
          accessibilityRole="button"
          className="flex-row items-center gap-3 py-2 active:opacity-70"
        >
          <View style={{ opacity: 0.5 }}>
            <Avatar name={p.display_name} uri={p.avatar_url} size="sm" />
          </View>
          <View className="flex-1">
            <Text
              className="text-[15px] font-semibold text-text-light dark:text-text-dark"
              numberOfLines={1}
            >
              {p.display_name}
            </Text>
            <Text className="text-xs text-muted-light dark:text-muted-dark" numberOfLines={1}>
              @{p.username}
            </Text>
          </View>
          <Text className="text-[13px] text-ink2-light dark:text-ink2-dark">
            {t('invite.waitingTag')}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
