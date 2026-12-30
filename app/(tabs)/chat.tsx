import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { IconButton } from '@/components/ui/IconButton';
import { CountBadge } from '@/components/ui/CountBadge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { NewGroupSheet } from '@/features/chat/NewGroupSheet';
import { SearchBar } from '@/components/events/SearchBar';
import { GroupAvatar } from '@/components/chat/GroupAvatar';
import { muteKey, mutesService } from '@/services/mutes.service';
import { GuestGate } from '@/features/auth/GuestGate';
import { useT, type TFunction } from '@/i18n';
import { useAuth } from '@/hooks/useAuth';
// Types only now — the fetching moved to the store, so this screen no
// longer talks to either service directly.
import type { DmRoom } from '@/services/dms.service';
import type { GroupRoom } from '@/services/groups.service';
import { type ChatPreview } from '@/services/messages.service';
import { useChatStore } from '@/store/chat.store';
import { useEventsStore } from '@/store/events.store';
import { isEventPast } from '@/utils/eventTime';
import { formatRelativeTime } from '@/utils/format';
import type { EventWithCreator } from '@/types';

type Folder = 'active' | 'archive' | 'direct';

export default function ChatScreen() {
  const t = useT();

  return (
    <ErrorBoundary where={t('boundary.chat')}>
      <ChatListBody />
    </ErrorBoundary>
  );
}

/** One row per chat the viewer belongs to — i.e. every event they host
 *  or joined. The chat id IS the event id, so membership falls straight
 *  out of the events store with zero extra fetches. */
function ChatListBody() {
  const t = useT();
  const { session } = useAuth();
  const isGuest = !session;
  const viewerId = session?.user.id ?? null;
  const events = useEventsStore((s) => s.events);
  const [folder, setFolder] = useState<Folder>('active');

  // One box filters whichever folder is open. Client-side on purpose:
  // the rows are already loaded, so the answer is instant and works
  // offline — and a conversation list is short enough that a query per
  // keystroke would be all cost and no benefit.
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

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

  // Same per-minute tick the Events tab uses, so a chat migrates from
  // Active → Archive at the moment its event crosses the 1h-grace
  // cutoff, without a refetch.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Chats = hosted or joined events. Active holds live events;
  // Archive keeps every wrapped event's chat readable as history.
  const { active, archive } = useMemo(() => {
    if (!viewerId) return { active: [], archive: [] };
    const mine = events.filter((e) => e.creator_id === viewerId || e.is_joined);
    return {
      active: mine.filter((e) => !isEventPast(e, now)),
      archive: mine.filter((e) => isEventPast(e, now)),
    };
  }, [events, viewerId, now]);

  const chats = folder === 'active' ? active : archive;

  // Previews (last message + unread) come from the shared chat store,
  // kept live by `useChatSync` in the tabs layout — so the list and the
  // tab-bar badge always agree, from one subscription.
  const previews = useChatStore((s) => s.previews);

  // Sort: chats with newest messages first; chats without messages fall
  // back to event creation order.
  const sorted = useMemo(() => {
    const matched = q
      ? chats.filter((e) => e.title.toLowerCase().includes(q))
      : chats;
    return [...matched].sort((a, b) => {
      const ta = previews.get(a.id)?.lastMessage?.created_at ?? a.created_at;
      const tb = previews.get(b.id)?.lastMessage?.created_at ?? b.created_at;
      return tb.localeCompare(ta);
    });
  }, [chats, previews, q]);

  // Unread across the archive still matters (a chat can wrap with
  // messages the viewer never opened) — badge the folder tab.
  const archiveUnread = archive.reduce(
    (sum, e) => sum + (previews.get(e.id)?.unreadCount ?? 0),
    0,
  );
  const activeUnread = active.reduce(
    (sum, e) => sum + (previews.get(e.id)?.unreadCount ?? 0),
    0,
  );

  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const tabBarInset = useTabBarInset();

  // Direct folder = 1:1 DMs + friend group chats, one list sorted by
  // last activity.
  //
  // Read from the shared store, not fetched here. This screen used to
  // load them itself when the Direct segment was picked, which had two
  // consequences: the tab badge could not count a direct message
  // because nothing outside this screen had ever loaded one, and the
  // list only changed when you tapped the segment — a DM that arrived
  // while you were looking at it did not appear. Both go away when the
  // rooms live where the badge can see them, kept current by the same
  // subscription that already feeds the event chats.
  const dms = useChatStore((s) => s.dms);
  const groups = useChatStore((s) => s.groups);
  const directLoaded = useChatStore((s) => s.directLoaded);
  const directFailed = useChatStore((s) => s.directFailed);
  const refreshDirect = useChatStore((s) => s.refreshDirect);
  const loadDirect = useCallback(async () => {
    if (!viewerId) return;
    await refreshDirect(viewerId);
  }, [viewerId, refreshDirect]);

  // Interleave DMs + groups by last activity (falls back to nothing →
  // sorts to the bottom for brand-new empty chats).
  const directItems = useMemo(() => {
    const items: Array<
      | { kind: 'dm'; ts: string; room: DmRoom }
      | { kind: 'group'; ts: string; room: GroupRoom }
    > = [
      ...dms.map((room) => ({ kind: 'dm' as const, ts: room.lastMessage?.created_at ?? '', room })),
      ...groups.map((room) => ({ kind: 'group' as const, ts: room.lastMessage?.created_at ?? '', room })),
    ];
    const matched = q
      ? items.filter((i) =>
          i.kind === 'dm'
            ? i.room.other.display_name.toLowerCase().includes(q) ||
              i.room.other.username.toLowerCase().includes(q)
            : i.room.name.toLowerCase().includes(q),
        )
      : items;
    return matched.sort((a, b) => b.ts.localeCompare(a.ts));
  }, [dms, groups, q]);
  const directUnread =
    dms.reduce((s, r) => s + r.unreadCount, 0) +
    groups.reduce((s, r) => s + r.unreadCount, 0);
  const directCount = dms.length + groups.length;

  // Every hook above has already run: this refusal has to sit
  // below them or the screen would break the rules of hooks the
  // first time a guest opens it.
  if (isGuest) return <GuestGate reason="chat" />;

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        <View className="px-5 pb-3 pt-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-[32px] font-bold leading-[38px] text-text-light dark:text-text-dark">
              {t('chat.title')}
            </Text>
            {/* New group chat — friends only. */}
            <IconButton
              icon="create-outline"
              onPress={() => setNewGroupOpen(true)}
              accessibilityLabel={t('chat.newGroup')}
            />
          </View>
          <View className="mt-3">
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={t('chat.searchPlaceholder')}
            />
          </View>

          {/* Active / Direct / Archive folders */}
          <View className="mt-3">
            <SegmentedControl
              value={folder}
              onChange={setFolder}
              options={[
                { value: 'active', label: t('chat.tabActive'), count: active.length, badge: activeUnread },
                { value: 'direct', label: t('chat.tabDirect'), count: directCount, badge: directUnread },
                { value: 'archive', label: t('chat.tabArchive'), count: archive.length, badge: archiveUnread },
              ]}
            />
          </View>
        </View>

        {folder === 'direct' ? (
          <FlatList
            data={directItems}
            keyExtractor={(item) => `${item.kind}:${item.room.id}`}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: tabBarInset,
              gap: 8,
              flexGrow: 1,
            }}
            renderItem={({ item }) =>
              item.kind === 'group' ? (
                <GroupRow
                  room={item.room}
                  viewerId={viewerId}
                  muted={mutedKeys.has(muteKey('group', item.room.id))}
                />
              ) : (
                <DmRow
                  room={item.room}
                  viewerId={viewerId}
                  muted={mutedKeys.has(muteKey('dm', item.room.id))}
                />
              )
            }
            ListEmptyComponent={
              !directLoaded ? (
                <EmptyState emoji="⏳" title={t('common.loading')} />
              ) : directFailed ? (
                // Not the same thing as having no messages, and it used to
                // render as though it were: the fetch swallowed its own
                // error and returned an empty array, so a dropped
                // connection produced "no direct messages yet — find
                // friends". An invitation to fix a problem you do not have.
                <EmptyState
                  emoji="📡"
                  title={t('chat.directFailed')}
                  description={t('chat.directFailedHint')}
                  actionLabel={t('common.retry')}
                  onAction={() => void loadDirect()}
                />
              ) : (
                <EmptyState
                  emoji="✉️"
                  title={t('chat.emptyDirect')}
                  description={t('chat.emptyDirectHint')}
                  actionLabel={t('chat.findFriends')}
                  onAction={() => router.navigate('/friends')}
                />
              )
            }
          />
        ) : (
          <FlatList
            data={sorted}
            keyExtractor={(e) => e.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: tabBarInset,
              gap: 8,
              flexGrow: 1,
            }}
            renderItem={({ item }) => (
              <ChatRow
                event={item}
                muted={mutedKeys.has(muteKey('event', item.id))}
                preview={previews.get(item.id)}
                isHost={item.creator_id === viewerId}
                viewerId={viewerId}
              />
            )}
            ListEmptyComponent={
              folder === 'active' ? (
                <EmptyState
                  emoji="💬"
                  title={t('chat.emptyActive')}
                  description={t('chat.emptyActiveHint')}
                  actionLabel={t('events.openMap')}
                  onAction={() => router.navigate('/(tabs)/map')}
                />
              ) : (
                <EmptyState
                  emoji="🗂️"
                  title={t('chat.emptyArchive')}
                  description={t('chat.emptyArchiveHint')}
                />
              )
            }
          />
        )}
      </ScreenColumn>

      <NewGroupSheet
        open={newGroupOpen}
        viewerId={viewerId}
        onClose={() => setNewGroupOpen(false)}
        onCreated={() => void loadDirect()}
      />
    </SafeAreaView>
  );
}

function previewText(preview: ChatPreview | undefined, t: TFunction): string {
  const m = preview?.lastMessage;
  if (!m) return t('chat.noMessages');
  switch (m.type) {
    case 'text':
      return m.text ?? '';
    case 'image':
      return t('chat.photo');
    case 'video':
      return t('chat.video');
    case 'location':
      return t('chat.locationMsg');
    case 'audio':
      return t('chat.voiceMessage');
    case 'poll':
      return `📊 ${m.text ?? t('chat.poll')}`;
    case 'system':
      return m.text ?? '';
  }
}

function DmRow({
  room,
  viewerId,
  muted,
}: {
  room: DmRoom;
  viewerId: string | null;
  muted?: boolean;
}) {
  const t = useT();
  const last = room.lastMessage;
  const lastIsOwn = !!(last && viewerId && last.sender_id === viewerId);
  return (
    <Pressable
      onPress={() =>
        router.navigate({
          pathname: '/dm/[username]',
          params: { username: room.other.username },
        })
      }
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      <Avatar
        name={room.other.display_name}
        uri={room.other.avatar_url}
        size="row"
      />
      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text
            className="shrink text-[17px] font-semibold text-text-light dark:text-text-dark"
            numberOfLines={1}
          >
            {room.other.display_name}
          </Text>
          <VerifiedBadge role={room.other.role} size={12} />
          <View className="flex-1" />
          {muted ? (
            <Icon name="notifications-off" size={14} tone="muted" />
          ) : null}
          {last ? (
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {formatRelativeTime(last.created_at)}
            </Text>
          ) : null}
        </View>
        <Text
          className={[
            'mt-0.5 text-[15px]',
            room.unreadCount > 0
              ? 'font-semibold text-text-light dark:text-text-dark'
              : 'text-muted-light dark:text-muted-dark',
          ].join(' ')}
          numberOfLines={1}
        >
          {last?.type === 'invite'
            ? `${lastIsOwn ? t('chat.youPrefix') : ''}${t('chat.eventInvite')}`
            : last?.type === 'audio'
              ? `${lastIsOwn ? t('chat.youPrefix') : ''}${t('chat.voiceMessage')}`
              : last
                ? `${lastIsOwn ? t('chat.youPrefix') : ''}${last.text ?? ''}`
                : t('chat.sayHiTo', { username: room.other.username })}
        </Text>
      </View>
      {room.unreadCount > 0 ? (
        <CountBadge count={room.unreadCount} />
      ) : null}
    </Pressable>
  );
}

function GroupRow({
  room,
  viewerId,
  muted,
}: {
  room: GroupRoom;
  viewerId: string | null;
  muted?: boolean;
}) {
  const t = useT();
  const last = room.lastMessage;
  const lastIsOwn = !!(last && viewerId && last.sender_id === viewerId);
  return (
    <Pressable
      onPress={() => router.navigate({ pathname: '/group/[id]', params: { id: room.id } })}
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      {/* No tinted wrapper: GroupAvatar paints its own tile for the emoji
          case, and a photo has to fill the square rather than float in a
          2px ring of background. */}
      <GroupAvatar emoji={room.emoji} avatarUrl={room.avatar_url} size={48} radius={14} />
      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text
            className="flex-1 text-[17px] font-semibold text-text-light dark:text-text-dark"
            numberOfLines={1}
          >
            {room.name}
          </Text>
          <Icon name="people" size={14} tone="muted" />
          <Text className="text-[12px] text-muted-light dark:text-muted-dark">{room.memberCount}</Text>
          {muted ? (
            <Icon name="notifications-off" size={14} tone="muted" />
          ) : null}
          {last ? (
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {formatRelativeTime(last.created_at)}
            </Text>
          ) : null}
        </View>
        <Text
          className={[
            'mt-0.5 text-[15px]',
            room.unreadCount > 0
              ? 'font-semibold text-text-light dark:text-text-dark'
              : 'text-muted-light dark:text-muted-dark',
          ].join(' ')}
          numberOfLines={1}
        >
          {last?.type === 'system'
            ? (last.text ?? '')
            : last?.type === 'audio'
              ? `${lastIsOwn ? t('chat.youPrefix') : ''}${t('chat.voiceMessage')}`
              : last
                ? `${lastIsOwn ? t('chat.youPrefix') : ''}${last.text ?? ''}`
                : t('chat.noMessages')}
        </Text>
      </View>
      {room.unreadCount > 0 ? (
        <CountBadge count={room.unreadCount} />
      ) : null}
    </Pressable>
  );
}

function ChatRow({
  event,
  preview,
  isHost,
  viewerId,
  muted,
}: {
  event: EventWithCreator;
  preview: ChatPreview | undefined;
  /** Silenced — the row says so, since the unread badge alone would
      otherwise look like a notification that never arrived. */
  muted?: boolean;
  isHost: boolean;
  viewerId: string | null;
}) {
  const t = useT();
  const unread = preview?.unreadCount ?? 0;
  const last = preview?.lastMessage;
  const lastIsOwn = !!(last && viewerId && last.sender_id === viewerId);

  return (
    <Pressable
      onPress={() => router.navigate({ pathname: '/chat/[id]', params: { id: event.id } })}
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
        <Text style={{ fontSize: 22 }}>{event.emoji}</Text>
      </View>

      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text
            className="flex-1 text-[17px] font-semibold text-text-light dark:text-text-dark"
            numberOfLines={1}
          >
            {event.title}
          </Text>
          {isHost ? (
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {t('sheet.host')}
            </Text>
          ) : null}
          {muted ? (
            <Icon name="notifications-off" size={14} tone="muted" />
          ) : null}
          {last ? (
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {formatRelativeTime(last.created_at)}
            </Text>
          ) : null}
        </View>
        <Text
          className={[
            'mt-0.5 text-[15px]',
            unread > 0
              ? 'font-semibold text-text-light dark:text-text-dark'
              : 'text-muted-light dark:text-muted-dark',
          ].join(' ')}
          numberOfLines={1}
        >
          {lastIsOwn && last?.type === 'text' ? t('chat.youPrefix') : ''}
          {previewText(preview, t)}
        </Text>
      </View>

      {unread > 0 ? (
        <CountBadge count={unread} />
      ) : null}
    </Pressable>
  );
}
