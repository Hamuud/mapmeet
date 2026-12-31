import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConversationRow } from '@/components/chat/ConversationRow';
import { GroupAvatar } from '@/components/chat/GroupAvatar';
import { SearchBar } from '@/components/events/SearchBar';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { Icon } from '@/components/ui/Icon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { GuestGate } from '@/features/auth/GuestGate';
import { NewChatSheet } from '@/features/chat/NewChatSheet';
import { NewGroupSheet } from '@/features/chat/NewGroupSheet';
import { useAuth } from '@/hooks/useAuth';
import { useFriends } from '@/hooks/useFriends';
import { useT } from '@/i18n';
import { muteKey, mutesService } from '@/services/mutes.service';
import { useChatStore } from '@/store/chat.store';
import { useEventsStore } from '@/store/events.store';
import type { ProfileRef } from '@/types';
import { isEventPast } from '@/utils/eventTime';
import { formatEventDate, formatEventTime } from '@/utils/format';

type Kind = 'events' | 'people' | 'groups' | 'past';
type Filter = Kind | 'all' | 'unread';

/** One conversation, whichever of the three kinds it is. */
type Item = {
  key: string;
  kind: Kind;
  /** Last activity, for sorting. */
  ts: string;
  unread: number;
  /** What a search looks through, lower case. */
  words: string;
  row: ReactElement;
};

type ListItem =
  | { type: 'chat'; key: string; row: ReactElement }
  | { type: 'heading'; key: string; text: string }
  | { type: 'friend'; key: string; friend: ProfileRef };

export default function ChatScreen() {
  const t = useT();

  return (
    <ErrorBoundary where={t('boundary.chat')}>
      <ChatListBody />
    </ErrorBoundary>
  );
}

/** Every conversation the viewer is in: events they host or joined,
 *  people, and groups, newest first, in one list. It opens on all of them,
 *  so a new message is never behind a tab you didn't think to open. */
function ChatListBody() {
  const t = useT();
  const { session } = useAuth();
  const isGuest = !session;
  const viewerId = session?.user.id ?? null;
  const events = useEventsStore((s) => s.events);
  const [chosen, setFilter] = useState<Filter>('all');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const tabBarInset = useTabBarInset();

  // Searches every conversation, not just the filter in view: somebody
  // looking for a name doesn't know which one it is under. Client-side on
  // purpose, since the rows are already loaded.
  const [query, setQuery] = useState('');
  const q = query.trim().replace(/^@/, '').toLowerCase();
  const searching = q.length > 0;
  const friends = useFriends(viewerId, searching);

  // Coming back to half a list reads as conversations having vanished. A
  // search is over once you have left; a filter lasts while you go in and
  // out of its conversations, but not after visiting another tab.
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(
      () => () => {
        // Or the field takes the keyboard back on return.
        Keyboard.dismiss();
        const state = navigation.getState();
        const otherTab = state?.routes[state.index]?.name !== 'chat';
        // After the transition, so the list isn't seen changing.
        setTimeout(() => {
          setQuery('');
          if (otherTab) setFilter('all');
        }, 400);
      },
      [navigation],
    ),
  );

  // Which rooms are silenced, so the list can say so. Muting happens in
  // the room; this is only for the marker.
  const [mutedKeys, setMutedKeys] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!viewerId) return;
    let cancelled = false;
    mutesService
      .list()
      .then((keys) => {
        if (!cancelled) setMutedKeys(keys);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewerId]);

  // Same per-minute tick the Events tab uses, so a chat moves to Past at
  // the moment its event does, without a refetch.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // All of it comes from the shared chat store, kept live by `useChatSync`
  // in the tabs layout, so the list and the tab-bar badge always agree.
  const previews = useChatStore((s) => s.previews);
  const dms = useChatStore((s) => s.dms);
  const groups = useChatStore((s) => s.groups);
  const directLoaded = useChatStore((s) => s.directLoaded);
  const directFailed = useChatStore((s) => s.directFailed);
  const refreshDirect = useChatStore((s) => s.refreshDirect);
  const loadDirect = useCallback(async () => {
    if (!viewerId) return;
    await refreshDirect(viewerId);
  }, [viewerId, refreshDirect]);

  const items = useMemo<Item[]>(() => {
    if (!viewerId) return [];
    const out: Item[] = [];
    // The chat id IS the event id, so membership falls straight out of the
    // events store with no extra fetches.
    for (const e of events) {
      const hosting = e.creator_id === viewerId;
      if (!hosting && !e.is_joined) continue;
      const past = isEventPast(e, now);
      const preview = previews.get(e.id);
      const when = formatEventDate(e.event_date);
      out.push({
        key: `event:${e.id}`,
        kind: past ? 'past' : 'events',
        ts: preview?.lastMessage?.created_at ?? e.created_at,
        unread: preview?.unreadCount ?? 0,
        words: e.title.toLowerCase(),
        row: (
          <ConversationRow
            mark="calendar"
            avatar={
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
                <Text style={{ fontSize: 22 }}>{e.emoji}</Text>
              </View>
            }
            title={e.title}
            kind={
              past
                ? t('chat.kindPast', { when })
                : t(hosting ? 'chat.kindYourEvent' : 'chat.kindEvent', {
                    when: `${when}, ${formatEventTime(e.event_time)}`,
                  })
            }
            last={preview?.lastMessage ?? null}
            lastSender={preview?.lastSender}
            empty={t('chat.noMessages')}
            viewerId={viewerId}
            unread={preview?.unreadCount ?? 0}
            muted={mutedKeys.has(muteKey('event', e.id))}
            onPress={() =>
              router.navigate({ pathname: '/chat/[id]', params: { id: e.id } })
            }
          />
        ),
      });
    }
    for (const room of dms) {
      // Looking at an empty conversation is not having one.
      if (!room.lastMessage) continue;
      out.push({
        key: `dm:${room.id}`,
        kind: 'people',
        ts: room.lastMessage.created_at,
        unread: room.unreadCount,
        words: `${room.other.display_name} ${room.other.username}`.toLowerCase(),
        row: (
          <ConversationRow
            avatar={
              <Avatar
                name={room.other.display_name}
                uri={room.other.avatar_url}
                size="row"
              />
            }
            title={room.other.display_name}
            badge={<VerifiedBadge role={room.other.role} size={12} />}
            kind={`@${room.other.username}`}
            last={room.lastMessage}
            empty=""
            viewerId={viewerId}
            unread={room.unreadCount}
            muted={mutedKeys.has(muteKey('dm', room.id))}
            onPress={() => openDm(room.other.username)}
          />
        ),
      });
    }
    for (const room of groups) {
      out.push({
        key: `group:${room.id}`,
        kind: 'groups',
        ts: room.lastMessage?.created_at ?? '',
        unread: room.unreadCount,
        words: room.name.toLowerCase(),
        row: (
          <ConversationRow
            mark="people"
            // No tinted wrapper: GroupAvatar paints its own tile for the
            // emoji case, and a photo has to fill the square.
            avatar={
              <GroupAvatar
                emoji={room.emoji}
                avatarUrl={room.avatar_url}
                size={48}
                radius={14}
              />
            }
            title={room.name}
            kind={t('chat.kindGroup', {
              members: t('chat.members', { count: room.memberCount }),
            })}
            last={room.lastMessage}
            lastSender={room.lastSender}
            empty={t('chat.noMessages')}
            viewerId={viewerId}
            unread={room.unreadCount}
            muted={mutedKeys.has(muteKey('group', room.id))}
            onPress={() =>
              router.navigate({ pathname: '/group/[id]', params: { id: room.id } })
            }
          />
        ),
      });
    }
    return out.sort((a, b) => b.ts.localeCompare(a.ts));
  }, [events, previews, dms, groups, viewerId, now, mutedKeys, t]);

  const unreadChats = items.filter((i) => i.unread > 0).length;
  // Reading the last of them takes the filter away with it.
  const filter = chosen === 'unread' && unreadChats === 0 ? 'all' : chosen;

  const data = useMemo<ListItem[]>(() => {
    const chat = (i: Item): ListItem => ({ type: 'chat', key: i.key, row: i.row });
    if (!searching) {
      return items
        .filter((i) =>
          // Past events stay out of the way until asked for, unless
          // somebody wrote in one since.
          filter === 'all'
            ? i.kind !== 'past' || i.unread > 0
            : filter === 'unread'
              ? i.unread > 0
              : i.kind === filter,
        )
        .map(chat);
    }
    const found = items.filter((i) => i.words.includes(q)).map(chat);
    // Friends with no conversation yet: searching for them is how people
    // expect to start one.
    const written = new Set(dms.filter((d) => d.lastMessage).map((d) => d.other.id));
    const others = (friends ?? []).filter(
      (f) =>
        !written.has(f.id) && `${f.display_name} ${f.username}`.toLowerCase().includes(q),
    );
    if (others.length === 0) return found;
    return [
      ...found,
      { type: 'heading', key: 'heading', text: t('chat.startWith') },
      ...others.map((f): ListItem => ({ type: 'friend', key: `f:${f.id}`, friend: f })),
    ];
  }, [items, filter, searching, q, friends, dms, t]);

  // Every hook above has already run: this refusal has to sit
  // below them or the screen would break the rules of hooks the
  // first time a guest opens it.
  if (isGuest) return <GuestGate reason="chat" />;

  const filters: Array<{ value: Filter; label: string; badge?: number }> = [
    { value: 'all', label: t('chat.filterAll') },
    // The same number as on the Chats tab, and what it is about.
    ...(unreadChats > 0
      ? [{ value: 'unread' as const, label: t('chat.filterUnread'), badge: unreadChats }]
      : []),
    { value: 'events', label: t('chat.tabActive') },
    { value: 'people', label: t('chat.tabDirect') },
    { value: 'groups', label: t('chat.filterGroups') },
    { value: 'past', label: t('chat.tabArchive') },
  ];

  return (
    <SafeAreaView
      className="flex-1 bg-surface-light dark:bg-surface-dark"
      edges={['top']}
    >
      <ScreenColumn>
        <View className="pb-3 pt-2">
          <View className="flex-row items-center justify-between px-5">
            <Text className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark">
              {t('chat.title')}
            </Text>
            <PrimaryButton
              label={t('newChat.title')}
              size="sm"
              variant="secondary"
              leftIcon={<Icon name="create-outline" size={16} tone="brand" />}
              onPress={() => setNewChatOpen(true)}
            />
          </View>
          <View className="mt-3 px-5">
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={t('chat.searchPlaceholder')}
            />
          </View>

          {/* Gone while searching: results come from all of them. */}
          {searching ? null : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {filters.map((f) => (
                <Chip
                  key={f.value}
                  label={f.label}
                  selected={filter === f.value}
                  badge={f.badge}
                  onPress={() => setFilter(f.value)}
                />
              ))}
            </ScrollView>
          )}
        </View>

        <FlatList
          data={data}
          keyExtractor={(item) => item.key}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: tabBarInset,
            gap: 8,
            flexGrow: 1,
          }}
          renderItem={({ item }) =>
            item.type === 'chat' ? (
              item.row
            ) : item.type === 'heading' ? (
              <Text className="pt-2 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {item.text}
              </Text>
            ) : (
              <FriendResult friend={item.friend} />
            )
          }
          ListHeaderComponent={
            filter === 'groups' && !searching && data.length > 0 ? (
              <NewGroupRow onPress={() => setNewGroupOpen(true)} />
            ) : null
          }
          ListEmptyComponent={
            searching ? (
              <EmptyState
                emoji="🕵️"
                title={t('chat.searchNoResults')}
                description={t('chat.searchNoResultsHint')}
              />
            ) : (
              <NothingHere
                filter={filter}
                loaded={directLoaded}
                failed={directFailed}
                onRetry={() => void loadDirect()}
                onNewChat={() => setNewChatOpen(true)}
                onNewGroup={() => setNewGroupOpen(true)}
              />
            )
          }
        />
      </ScreenColumn>

      <NewChatSheet
        open={newChatOpen}
        viewerId={viewerId}
        onClose={() => setNewChatOpen(false)}
        onNewGroup={() => {
          setNewChatOpen(false);
          setNewGroupOpen(true);
        }}
      />
      <NewGroupSheet
        open={newGroupOpen}
        viewerId={viewerId}
        onClose={() => setNewGroupOpen(false)}
        onCreated={() => void loadDirect()}
      />
    </SafeAreaView>
  );
}

function openDm(username: string) {
  router.navigate({ pathname: '/dm/[username]', params: { username } });
}

/** A friend you haven't written to yet, found by searching. */
function FriendResult({ friend }: { friend: ProfileRef }) {
  const t = useT();
  return (
    <Pressable
      onPress={() => openDm(friend.username)}
      accessibilityRole="button"
      accessibilityLabel={t('chat.writeTo', { name: friend.display_name })}
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      <Avatar name={friend.display_name} uri={friend.avatar_url} size="row" />
      <View className="flex-1">
        <Text
          className="text-[17px] font-semibold text-text-light dark:text-text-dark"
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
      <Icon name="chatbubble-outline" size={18} tone="brand" />
    </Pressable>
  );
}

/** Top of the Groups filter: where people look for a way to make one. */
function NewGroupRow({ onPress }: { onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 dark:bg-brand-300/20">
        <Icon name="add" size={24} tone="brand" />
      </View>
      <Text className="flex-1 text-[17px] font-semibold text-text-light dark:text-text-dark">
        {t('newGroup.title')}
      </Text>
      <Icon name="chevron-forward" size={16} tone="muted" />
    </Pressable>
  );
}

/** An empty list, and what would fill it. */
function NothingHere({
  filter,
  loaded,
  failed,
  onRetry,
  onNewChat,
  onNewGroup,
}: {
  filter: Filter;
  loaded: boolean;
  failed: boolean;
  onRetry: () => void;
  onNewChat: () => void;
  onNewGroup: () => void;
}) {
  const t = useT();
  if (filter === 'events') {
    return (
      <EmptyState
        emoji="💬"
        title={t('chat.emptyActive')}
        description={t('chat.emptyActiveHint')}
        actionLabel={t('events.openMap')}
        onAction={() => router.navigate('/(tabs)/map')}
      />
    );
  }
  if (filter === 'past') {
    return (
      <EmptyState
        emoji="🗂️"
        title={t('chat.emptyArchive')}
        description={t('chat.emptyArchiveHint')}
      />
    );
  }
  if (!loaded) return <EmptyState emoji="⏳" title={t('common.loading')} />;
  if (failed) {
    // Not the same thing as having no messages, and it used to render as
    // though it were: an invitation to fix a problem you do not have.
    return (
      <EmptyState
        emoji="📡"
        title={t('chat.directFailed')}
        description={t('chat.directFailedHint')}
        actionLabel={t('common.retry')}
        onAction={onRetry}
      />
    );
  }
  if (filter === 'groups') {
    return (
      <EmptyState
        emoji="👥"
        title={t('chat.emptyGroups')}
        description={t('chat.emptyGroupsHint')}
        actionLabel={t('newGroup.title')}
        onAction={onNewGroup}
      />
    );
  }
  return (
    <EmptyState
      emoji="✉️"
      title={t('chat.emptyDirect')}
      description={t('chat.emptyDirectHint')}
      actionLabel={t('newChat.title')}
      onAction={onNewChat}
    />
  );
}
