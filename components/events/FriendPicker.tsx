import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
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
  | 'joined';

type Props = {
  /** null while the list is loading. */
  friends: ProfileRef[] | null;
  stateOf: (friend: ProfileRef) => FriendRowState;
  onPress: (friend: ProfileRef) => void;
  /** `select` can be undone, so the whole row is the target. `send` can't,
   *  so only the button is. */
  mode?: 'select' | 'send';
};

/** Rows shown before you search. Past this the list is a scroll, and
 *  typing two letters is quicker. */
const VISIBLE = 6;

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
      <View className="h-12 flex-row items-center rounded-xl border border-border-light bg-panel-light px-4 dark:border-border-dark dark:bg-panel-dark">
        <Icon name="search" size={18} tone="muted" />
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t('invite.searchPlaceholder')}
          accessibilityLabel={t('invite.searchPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          className="ml-2 h-full flex-1 text-[16px] text-text-light outline-none dark:text-text-dark"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('address.clear')}
          >
            <Icon name="close-circle" size={18} tone="muted" />
          </Pressable>
        ) : null}
      </View>

      {shown.length === 0 ? (
        <Text className="px-1 py-3 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
          {t('invite.noMatch', { q: query.trim() })}
        </Text>
      ) : (
        <View>
          {shown.map((f) => (
            <FriendRow
              key={f.id}
              friend={f}
              state={stateOf(f)}
              mode={mode}
              onPress={() => {
                onPress(f);
                // Found and picked: the search has done its job.
                if (mode === 'select') setQuery('');
              }}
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
  mode: 'select' | 'send';
  onPress: () => void;
}) {
  const c = useThemeColors();
  const t = useT();
  const on = state === 'selected';
  const settled = state === 'sent' || state === 'joined';
  const label = {
    // Nothing is sent by picking, so the button must not say it is.
    idle: t(mode === 'send' ? 'invite.add' : 'createEvent.add'),
    selected: t('invite.added'),
    sending: t('invite.add'),
    sent: t('invite.sent'),
    joined: t('invite.joined'),
  }[state];

  const touch = {
    onPress,
    disabled: settled || state === 'sending',
    accessibilityRole: 'button' as const,
    accessibilityLabel: `${friend.display_name}, @${friend.username}, ${label}`,
    accessibilityState: { selected: on || settled, busy: state === 'sending' },
  };
  const Row = mode === 'select' ? Pressable : View;
  const Pill = mode === 'send' ? Pressable : View;

  return (
    <Row
      {...(mode === 'select' ? touch : null)}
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
    </Row>
  );
}
