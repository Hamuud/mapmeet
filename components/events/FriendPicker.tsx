import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useT } from '@/i18n';
import type { ProfileRef } from '@/types';

/** What the button on a friend's row is for right now. */
export type FriendRowState =
  | 'idle'
  /** Picked, but nothing has been sent yet. Tap again to undo. */
  | 'selected'
  | 'sending'
  | 'sent'
  /** Already in the event. */
  | 'joined'
  /** Already in the group. */
  | 'member';

type Props = {
  /** null while the list is loading. */
  friends: ProfileRef[] | null;
  stateOf?: (friend: ProfileRef) => FriendRowState;
  onPress: (friend: ProfileRef) => void;
  /** `select` can be undone, so the whole row is the target. `send` can't,
   *  so only the button is. `open` goes to the person, and has no button. */
  mode?: Mode;
};

type Mode = 'select' | 'send' | 'open';

/** Rows shown before you search. Past this the list is a scroll, and
 *  typing two letters is quicker. */
const VISIBLE = 6;
/** Height of one row. */
const ROW = 60;

/** Friends to invite: a search field for a name or @username, and a row
 *  each with a button that says what it will do, then what it did.
 *
 *  Used while creating an event and from the event afterwards, so
 *  inviting looks the same in both places. */
export function FriendPicker({ friends, stateOf, onPress, mode = 'select' }: Props) {
  const c = useThemeColors();
  const t = useT();
  const [query, setQuery] = useState('');

  const q = query.trim().replace(/^@/, '').toLocaleLowerCase();
  const matches = useMemo(
    () =>
      (friends ?? []).filter(
        (f) =>
          !q ||
          f.username.toLocaleLowerCase().includes(q) ||
          f.display_name.toLocaleLowerCase().includes(q),
      ),
    [friends, q],
  );
  const shown = matches.slice(0, VISIBLE);

  if (friends === null) {
    return (
      <View className="h-24 items-center justify-center">
        <ActivityIndicator color={c.brandText} />
      </View>
    );
  }

  if (friends.length === 0) {
    return (
      <View className="flex-row items-start gap-3 rounded-2xl bg-elevated-light p-4 dark:bg-elevated-dark">
        <Icon name="people-outline" size={20} tone="muted" />
        <Text className="flex-1 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {t('invite.noFriends')}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-2">
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t('invite.searchPlaceholder')}
        // The last name stays after picking, so the list doesn't move
        // under your finger; tapping back in replaces it.
        selectTextOnFocus
      />

      {shown.length === 0 ? (
        <Text className="px-1 py-3 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {t('invite.noMatch', { q: query.trim() })}
        </Text>
      ) : (
        // As tall as the list was before the search, so the panel it is in
        // stays where it is while you type.
        <View style={{ minHeight: Math.min(friends.length, VISIBLE) * ROW }}>
          {shown.map((f) => (
            <FriendRow
              key={f.id}
              friend={f}
              state={stateOf?.(f) ?? 'idle'}
              mode={mode}
              onPress={() => onPress(f)}
            />
          ))}
        </View>
      )}

      {matches.length > shown.length ? (
        <Text className="px-1 text-[13px] text-ink2-light dark:text-ink2-dark">
          {t('invite.moreFriends', { count: matches.length - shown.length })}
        </Text>
      ) : null}
    </View>
  );
}

function FriendRow({
  friend,
  state,
  mode,
  onPress,
}: {
  friend: ProfileRef;
  state: FriendRowState;
  mode: Mode;
  onPress: () => void;
}) {
  const c = useThemeColors();
  const t = useT();
  const on = state === 'selected';
  const settled = state === 'sent' || state === 'joined' || state === 'member';
  const label = {
    // Nothing is sent by picking, so the button must not say it is.
    idle: t(mode === 'send' ? 'invite.add' : 'createEvent.add'),
    selected: t('invite.added'),
    sending: t('invite.add'),
    sent: t('invite.sent'),
    joined: t('invite.joined'),
    member: t('newGroup.alreadyIn'),
  }[state];

  const touch = {
    onPress,
    disabled: settled || state === 'sending',
    accessibilityRole: 'button' as const,
    accessibilityLabel:
      mode === 'open'
        ? t('chat.writeTo', { name: friend.display_name })
        : `${friend.display_name}, @${friend.username}, ${label}`,
    accessibilityState: { selected: on || settled, busy: state === 'sending' },
  };
  const Row = mode === 'send' ? View : Pressable;
  const Pill = mode === 'send' ? Pressable : View;

  return (
    <Row
      {...(mode === 'send' ? null : touch)}
      className="min-h-[60px] flex-row items-center gap-3 active:opacity-70"
    >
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
      {mode === 'open' ? (
        <Icon name="chevron-forward" size={16} tone="muted" />
      ) : (
        <Pill
          {...(mode === 'send' ? { ...touch, hitSlop: 6 } : null)}
          className={[
            'h-9 min-w-[84px] flex-row items-center justify-center gap-1.5 rounded-full px-3.5',
            on
              ? 'bg-brand-500'
              : settled
                ? 'bg-success-light/10 dark:bg-success-dark/20'
                : 'bg-brand-500/10 dark:bg-brand-300/20',
          ].join(' ')}
        >
          {state === 'sending' ? (
            <ActivityIndicator size="small" color={c.brandText} />
          ) : (
            <>
              <Icon
                name={on || settled ? 'checkmark' : 'add'}
                size={16}
                tone={on ? 'white' : settled ? 'success' : 'brand'}
              />
              <Text
                className={[
                  'text-[13px] font-semibold',
                  on
                    ? 'text-white'
                    : settled
                      ? 'text-success-light dark:text-success-dark'
                      : 'text-brand-500 dark:text-brand-300',
                ].join(' ')}
              >
                {label}
              </Text>
            </>
          )}
        </Pill>
      )}
    </Row>
  );
}

/** Who has been picked so far, each a tap away from being taken off. Goes
 *  below the list: above it, adding somebody pushes the next row under the
 *  finger that has just tapped. */
export function PickedFriends({
  friends,
  onRemove,
  hint,
  problem = false,
}: {
  friends: ProfileRef[];
  onRemove: (friend: ProfileRef) => void;
  /** Shown while nobody is picked. With it the row keeps one height, which
   *  a panel standing on the bottom of the screen needs: it grows upwards,
   *  so a new row there moves the whole list under the finger. */
  hint?: string;
  /** The hint is what is wrong, not advice. */
  problem?: boolean;
}) {
  const t = useT();
  const chips = friends.map((f) => (
    <Pressable
      key={f.id}
      onPress={() => onRemove(f)}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={t('invite.removeNamed', { name: f.display_name })}
      className="h-9 flex-row items-center gap-1.5 rounded-full bg-brand-500/10 px-3 active:opacity-70 dark:bg-brand-300/20"
    >
      <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">
        @{f.username}
      </Text>
      <Icon name="close" size={14} tone="brand" />
    </Pressable>
  ));

  if (hint === undefined) {
    return chips.length > 0 ? (
      <View className="flex-row flex-wrap gap-2">{chips}</View>
    ) : null;
  }
  return (
    <View className="h-9 justify-center">
      {chips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8 }}
        >
          {chips}
        </ScrollView>
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          numberOfLines={2}
          className={[
            'text-[13px] leading-[18px]',
            problem
              ? 'text-danger-light dark:text-danger-dark'
              : 'text-ink2-light dark:text-ink2-dark',
          ].join(' ')}
        >
          {hint}
        </Text>
      )}
    </View>
  );
}
