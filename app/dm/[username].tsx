import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { FloatingDate } from '@/components/chat/FloatingDate';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { MessageInput } from '@/components/chat/MessageInput';
import { JumpToLatest } from '@/components/chat/JumpToLatest';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { UnreadDivider } from '@/components/chat/UnreadDivider';
import { MessageSearchSheet } from '@/features/chat/MessageSearchSheet';
import { useRoomExtras } from '@/hooks/useRoomExtras';
import { RoomFailed } from '@/components/chat/RoomFailed';
import { NotificationsRow } from '@/components/chat/NotificationsRow';
import { RoomLoading } from '@/components/chat/RoomLoading';
import { WhoReads } from '@/components/chat/WhoReads';
import { RoomHeader, useRoomHeaderHeight } from '@/components/chat/RoomHeader';
import { ScreenColumn } from '@/components/ui/ScreenColumn';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/ui/Toast';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { PollComposerSheet } from '@/features/chat/PollComposerSheet';
import { PollResultsSheet } from '@/features/chat/PollResultsSheet';
import { useVoiceRecorder } from '@/features/chat/useVoiceRecorder';
import { useAuth } from '@/hooks/useAuth';
import { dmsService } from '@/services/dms.service';
import { friendshipsService, type FriendshipState } from '@/services/friendships.service';
import { pollsService } from '@/services/polls.service';
import { looksLikeUuid, profilesService } from '@/services/profiles.service';
import { useModerationStore } from '@/store/moderation.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { formatLastSeen, isOnline } from '@/utils/lastSeen';
import { goBack } from '@/utils/nav';
import { isPending, pendingMessage } from '@/utils/pendingMessage';
import type { MessageWithSender, PollDetails, Profile } from '@/types';

const REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🔥'] as const;

/** 1:1 direct message room. Same messaging features as event + group
 *  chats (replies, reactions, voice). The 1-message-per-side rule for
 *  non-friends lives on the server — the composer swaps for a lock
 *  strip once the cap is hit. */
export default function DmRoomScreen() {
  const t = useT();
  const { username: handleParam } = useLocalSearchParams<{ username: string }>();
  const handle = (handleParam ?? '').trim();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { session, profile } = useAuth();
  const viewerId = session?.user.id ?? null;
  const favoriteReaction = usePreferencesStore((s) => s.favoriteReaction);
  const moderationGuard = useModerationStore((s) => s.guard);
  const recorder = useVoiceRecorder();
  const listRef = useRef<FlatList<MessageWithSender> | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [other, setOther] = useState<Profile | null>(null);
  const [dmId, setDmId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [loaded, setLoaded] = useState(false);
  // Why the room didn't open, and a counter to try again with.
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [friendship, setFriendship] = useState<FriendshipState>('none');
  const [replyingTo, setReplyingTo] = useState<MessageWithSender | null>(null);
  const [actionTarget, setActionTarget] = useState<MessageWithSender | null>(null);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollDetails, setPollDetails] = useState<Map<string, PollDetails>>(new Map());
  const [resultsTarget, setResultsTarget] = useState<MessageWithSender | null>(null);
  // Ticks so the "Online / last seen …" label re-derives as time passes,
  // and re-polls the other person's last_seen so it stays fresh.
  const [now, setNow] = useState(() => new Date());
  // iBlocked = I blocked them (→ Unblock bar); theyBlocked = they blocked
  // me (→ can't message). Loaded on open + refreshed on every realtime
  // change (the "you were blocked" system message triggers a refetch).
  const [block, setBlock] = useState({ iBlocked: false, theyBlocked: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);

  const refetch = useCallback(async (id: string) => {
    setMessages(await dmsService.listMessages(id));
    setLoaded(true);
    void dmsService.markRead(id).catch(() => {});
  }, []);

  const loadBlockState = useCallback(async (otherId: string) => {
    try {
      setBlock(await dmsService.blockState(otherId));
    } catch {
      /* non-fatal */
    }
  }, []);

  useEffect(() => {
    if (!handle || !viewerId) return;
    let cancelled = false;
    setFailed(null);
    (async () => {
      try {
        const profile = await profilesService.getByHandle(handle);
        if (!profile) throw new Error(t('dm.userNotFound'));
        if (cancelled) return;
        setOther(profile);
        if (looksLikeUuid(handle) && profile.username !== handle) {
          router.replace({ pathname: '/dm/[username]', params: { username: profile.username } });
        }
        const [id, state] = await Promise.all([
          dmsService.ensureRoom(profile.id),
          friendshipsService.getState(viewerId, profile.id),
        ]);
        if (cancelled) return;
        setDmId(id);
        setFriendship(state);
        void loadBlockState(profile.id);
        await refetch(id);
      } catch (e) {
        if (!cancelled) setFailed(e instanceof Error ? e.message : t('dm.couldNotOpen'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handle, viewerId, attempt, refetch, loadBlockState]);

  // Realtime — refetch messages + block state on any change (so the
  // "you were blocked" notice and the composer lock land live).
  useEffect(() => {
    if (!dmId || !other) return;
    const ch = dmsService.subscribe(dmId, () => {
      void refetch(dmId);
      void loadBlockState(other.id);
    });
    return () => dmsService.unsubscribe(ch);
  }, [dmId, other, refetch, loadBlockState]);

  // Presence: every 20s advance the clock (so "Online" ages into "last
  // seen …") and re-poll the other person's last_seen timestamp.
  useEffect(() => {
    const otherId = other?.id;
    if (!otherId) return;
    const id = setInterval(() => {
      setNow(new Date());
      void profilesService
        .getLastSeen(otherId)
        .then((ls) =>
          setOther((prev) =>
            prev && prev.id === otherId ? { ...prev, last_seen_at: ls } : prev,
          ),
        )
        .catch(() => {});
    }, 20_000);
    return () => clearInterval(id);
  }, [other?.id]);

  const visible = useMemo(() => {
    const rows = [...messages].reverse();
    // If they blocked me, hide their avatar on their message bubbles too
    // (the header + placeholder handle the rest).
    if (!block.theyBlocked) return rows;
    return rows.map((m) =>
      m.sender_id && m.sender_id !== viewerId && m.sender
        ? { ...m, sender: { ...m.sender, avatar_url: null } }
        : m,
    );
  }, [messages, block.theyBlocked, viewerId]);
  const byId = useMemo(() => {
    const map = new Map<string, MessageWithSender>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const myCount = messages.filter((m) => m.sender_id === viewerId).length;
  const nonFriendBlocked = friendship !== 'friends' && myCount >= 1;

  // Re-fetch per-poll details (my choice + voter avatars) whenever a poll
  // appears or its tallies move — same live behaviour as event/group.
  const pollSig = useMemo(
    () =>
      messages
        .filter((m) => m.type === 'poll')
        .map((m) => `${m.id}:${(m.poll?.options ?? []).map((o) => o.votes).join('-')}`)
        .join('|'),
    [messages],
  );
  useEffect(() => {
    const ids = messages.filter((m) => m.type === 'poll').map((m) => m.id);
    if (ids.length === 0) {
      setPollDetails(new Map());
      return;
    }
    let cancelled = false;
    pollsService
      .details(ids)
      .then((d) => {
        if (!cancelled) setPollDetails(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollSig]);

  const handleCreatePoll = useCallback(
    async (question: string, options: string[], anonymous: boolean) => {
      if (!dmId) return;
      await pollsService.createDmPoll(dmId, question, options, anonymous);
      await refetch(dmId);
    },
    [dmId, refetch],
  );

  const handleVotePoll = useCallback(
    async (message: MessageWithSender, optionId: string) => {
      if (!dmId) return;
      try {
        await pollsService.vote(message.id, optionId);
        await refetch(dmId);
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('room.couldNotVote'), 'error');
      }
    },
    [dmId, refetch, toast],
  );

  const handleSend = useCallback(
    async (text: string) => {
      if (!other || !dmId || !viewerId) return false;
      if (!moderationGuard()) return false;
      const replyTo = replyingTo?.id ?? null;
      const me = {
        id: viewerId,
        username: profile?.username ?? '',
        display_name: profile?.display_name ?? '',
        avatar_url: profile?.avatar_url ?? null,
        role: profile?.role ?? 'user',
      };
      const draft = pendingMessage(dmId, text, me, replyTo);
      setReplyingTo(null);
      setMessages((prev) => [...prev, draft]);
      try {
        await dmsService.sendText(other.id, text, replyTo);
      } catch (e) {
        setMessages((prev) => prev.filter((m) => m.id !== draft.id));
        throw e;
      }
      // It is sent by now. A refresh that fails must not hand the text back
      // as if it wasn't, or it gets sent twice.
      await refetch(dmId).catch(() => {});
      return true;
    },
    [other, dmId, viewerId, profile, replyingTo, refetch, moderationGuard],
  );

  const handleStartVoice = useCallback(async () => {
    if (!moderationGuard()) return;
    try {
      await recorder.start();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('room.couldNotRecord'), 'error');
    }
  }, [recorder, toast, moderationGuard]);

  const handleFinishVoice = useCallback(async () => {
    if (!other || !dmId || !viewerId) return;
    try {
      const rec = await recorder.finish();
      if (!rec) return;
      const replyTo = replyingTo?.id ?? null;
      setReplyingTo(null);
      await dmsService.sendVoice(other.id, dmId, viewerId, rec.uri, rec.durationMs, rec.waveform, replyTo);
      await refetch(dmId);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('room.couldNotSendVoice'), 'error');
    }
  }, [other, dmId, viewerId, recorder, replyingTo, refetch, toast]);

  const handleToggleReaction = useCallback(
    async (message: MessageWithSender, emoji: string) => {
      if (!dmId) return;
      try {
        await dmsService.toggleReaction(message.id, emoji);
        await refetch(dmId);
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('room.couldNotReact'), 'error');
      }
    },
    [dmId, refetch, toast],
  );

  const handleAddFriend = useCallback(async () => {
    if (!other || !viewerId) return;
    try {
      await friendshipsService.request(other.id);
      setFriendship(await friendshipsService.getState(viewerId, other.id));
      toast.show(
        friendship === 'incoming' ? t('dm.friendsNow') : t('dm.requestSent'),
        'success',
      );
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('dm.couldNotSendRequest'), 'error');
    }
  }, [other, viewerId, friendship, toast]);

  const handleBlock = useCallback(async () => {
    if (!other || !dmId) return;
    setConfirmBlock(false);
    try {
      await dmsService.block(other.id);
      setBlock((s) => ({ ...s, iBlocked: true }));
      setFriendship('none'); // block removes the friendship both ways
      await refetch(dmId);
      toast.show(t('dm.blocked', { name: other.display_name }), 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('dm.couldNotBlock'), 'error');
    }
  }, [other, dmId, refetch, toast]);

  const handleUnblock = useCallback(async () => {
    if (!other || !dmId) return;
    setMenuOpen(false);
    try {
      await dmsService.unblock(other.id);
      setBlock((s) => ({ ...s, iBlocked: false }));
      await refetch(dmId);
      toast.show(t('dm.unblocked'), 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('dm.couldNotUnblock'), 'error');
    }
  }, [other, dmId, refetch, toast]);

  const latestOwnId = visible.find((m) => m.sender_id === viewerId)?.id ?? null;

  const [headerHeight, setHeaderHeight] = useRoomHeaderHeight();
  const extras = useRoomExtras({
    scope: 'dm',
    targetId: dmId,
    viewerId,
    displayName: profile?.display_name ?? '',
    messages,
    listRef,
  });

  if (failed && messages.length === 0) {
    return (
      <RoomFailed reason={failed} onRetry={() => setAttempt((n) => n + 1)} />
    );
  }

  if (!other) {
    return (
      <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
        <RoomLoading />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        {/* Header */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <FlatList
            ref={listRef}
            data={visible}
            keyExtractor={(m) => m.id}
            inverted
            showsVerticalScrollIndicator={false}
            onScroll={extras.onScroll}
            scrollEventThrottle={64}
            onViewableItemsChanged={extras.onViewableItemsChanged}
            viewabilityConfig={extras.viewabilityConfig}
            onScrollToIndexFailed={extras.onScrollToIndexFailed}
            ListHeaderComponent={<TypingIndicator names={extras.typerNames} />}
            ListFooterComponent={
              visible.length > 0 ? (
                <WhoReads text={t('dm.whoReads', { name: other.display_name })} />
              ) : null
            }
            style={{ marginTop: headerHeight }}
            contentContainerStyle={{ paddingVertical: 8 }}
            renderItem={({ item }) => {
              return (
                <View
                  className={
                    item.id === extras.foundId ? 'bg-brand-500/10 dark:bg-brand-300/20' : ''
                  }
                >
                  {item.id === extras.firstUnreadId ? (
                    <UnreadDivider count={extras.unreadCount} />
                  ) : null}
                  <MessageBubble
                    message={item}
                    isOwn={item.sender_id === viewerId}
                    isLatestOwn={item.id === latestOwnId}
                    repliedTo={item.reply_to ? (byId.get(item.reply_to) ?? null) : null}
                    viewerId={viewerId}
                    favoriteReaction={favoriteReaction}
                    pollDetails={pollDetails.get(item.id) ?? null}
                    onLongPress={(m) => !isPending(m) && setActionTarget(m)}
                    onContextMenu={(m) => !isPending(m) && setActionTarget(m)}
                    onReply={(m) => !isPending(m) && setReplyingTo(m)}
                    onToggleReaction={handleToggleReaction}
                    onVotePoll={handleVotePoll}
                    onViewResults={(m) => setResultsTarget(m)}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              // An empty list and one still on its way are not the same
              // thing: "Say hi" over an invitation looked like it was lost.
              !loaded ? (
                <View className="flex-1" style={{ transform: [{ scaleY: -1 }] }}>
                  <RoomLoading />
                </View>
              ) : (
              <View className="flex-1" style={{ transform: [{ scaleY: -1 }] }}>
                <EmptyState
                  emoji="👋"
                  title={t('room.sayHi')}
                  description={
                    friendship === 'friends'
                      ? t('dm.friendsHint')
                      : t('dm.notFriendsHint')
                  }
                />
              </View>
              )
            }
          />

          <FloatingDate iso={extras.dateIso} visible={extras.dateVisible} top={headerHeight + 4} />

          <JumpToLatest
            visible={extras.showJump}
            count={extras.missedCount}
            onPress={extras.jumpToLatest}
            bottom={insets.bottom + 70}
          />

          {friendship !== 'friends' && !nonFriendBlocked && !block.iBlocked && !block.theyBlocked ? (
            <View className="flex-row items-center gap-3 px-5 py-2">
              <Text className="flex-1 text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark">
                {t('dm.addHint')}
              </Text>
              <PrimaryButton
                label={
                  friendship === 'incoming'
                    ? t('dm.accept')
                    : friendship === 'outgoing'
                      ? t('dm.requested')
                      : t('dm.addFriend')
                }
                accessibilityLabel={
                  friendship === 'incoming' ? t('dm.acceptRequest') : t('dm.sendRequest')
                }
                variant="secondary"
                size="sm"
                onPress={handleAddFriend}
              />
            </View>
          ) : null}

          <View style={{ paddingBottom: insets.bottom }}>
            {block.iBlocked ? (
              // I blocked them — Telegram-style Unblock bar in place of the
              // composer. Unblocking restores messaging.
              <Pressable
                onPress={handleUnblock}
                className="flex-row items-center justify-center gap-2 py-4 active:opacity-70"
              >
                <Icon name="lock-open-outline" size={16} tone="danger" />
                <Text className="text-[15px] font-semibold text-danger-light dark:text-danger-dark">
                  {t('dm.unblock')}
                </Text>
              </Pressable>
            ) : block.theyBlocked ? (
              <View className="flex-row items-center justify-center gap-2 py-4">
                <Icon name="ban" size={14} tone="muted" />
                <Text className="text-[13px] text-muted-light dark:text-muted-dark">
                  {t('dm.cannotMessage')}
                </Text>
              </View>
            ) : nonFriendBlocked ? (
              <View className="flex-row items-center gap-2 px-5 py-3">
                <Icon name="lock-closed" size={14} tone="muted" />
                <Text className="flex-1 text-[13px] text-muted-light dark:text-muted-dark">
                  {t('dm.addToContinue', { name: other.display_name })}
                </Text>
                <PrimaryButton label={friendship === 'incoming' ? t('dm.accept') : t('dm.addFriend')} size="sm" onPress={handleAddFriend} />
              </View>
            ) : (
              <MessageInput
                onTyping={extras.notifyTyping}
                onSend={handleSend}
                onAttach={() => toast.show(t('room.attachSoon'), 'info')}
                onCreatePoll={() => setPollOpen(true)}
                replyingTo={replyingTo}
                onCancelReply={() => setReplyingTo(null)}
                recording={recorder.state === 'recording'}
                recordingMs={recorder.elapsedMs}
                onStartVoice={handleStartVoice}
                onFinishVoice={handleFinishVoice}
                onCancelVoice={() => void recorder.cancel()}
              />
            )}
          </View>
        </KeyboardAvoidingView>

        {/* After the list, so it is painted over it. */}
        <RoomHeader
          onBack={() => goBack('/(tabs)/chat')}
          avatar={
            <Avatar
              name={other.display_name}
              uri={block.theyBlocked ? null : other.avatar_url}
              size="sm"
            />
          }
          title={other.display_name}
          titleBadge={<VerifiedBadge role={other.role} size={13} />}
          subtitle={
            block.theyBlocked ? t('presence.longAgo') : formatLastSeen(other.last_seen_at, now)
          }
          muted={extras.muted}
          subtitleLive={!block.theyBlocked && isOnline(other.last_seen_at, now)}
          onPressTitle={() =>
            router.navigate({ pathname: '/user/[username]', params: { username: other.username } })
          }
          titleLabel={t('dm.openProfile', { name: other.display_name })}
          titleOpensPage
          onHeight={setHeaderHeight}
          actions={[
            {
              icon: 'search',
              label: t('room.search'),
              onPress: () => setSearchOpen(true),
            },
            {
              icon: 'ellipsis-horizontal',
              label: t('dm.moreOptions'),
              onPress: () => setMenuOpen(true),
            },
          ]}
        />
      </ScreenColumn>

      {/* What can be done with this conversation. */}
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} autoHeight>
        <View className="gap-3 pb-2">
          <View className="flex-row items-center gap-3">
            <Text
              className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark"
              numberOfLines={1}
            >
              {other.display_name}
            </Text>
            <IconButton
              icon="close"
              onPress={() => setMenuOpen(false)}
              accessibilityLabel={t('common.close')}
            />
          </View>
          <Text className="-mt-1 text-[13px] leading-[18px] text-muted-light dark:text-muted-dark">
            {t('dm.whoReads', { name: other.display_name })}
          </Text>
          <NotificationsRow muted={extras.muted} onToggle={extras.toggleMute} />
          <PrimaryButton
            label={t('dm.viewProfile')}
            variant="secondary"
            leftIcon={<Icon name="person-outline" size={16} tone="brand" />}
            onPress={() => {
              setMenuOpen(false);
              router.navigate({
                pathname: '/user/[username]',
                params: { username: other.username },
              });
            }}
            fullWidth
          />
          {block.iBlocked ? (
            <PrimaryButton
              label={t('dm.unblockUser', { name: other.display_name })}
              variant="secondary"
              leftIcon={<Icon name="lock-open-outline" size={14} tone="brand" />}
              onPress={handleUnblock}
              fullWidth
            />
          ) : (
            <PrimaryButton
              label={t('dm.blockUser', { name: other.display_name })}
              // Red words and no more: it asks again before doing anything.
              variant="ghost-destructive"
              leftIcon={<Icon name="ban" size={16} tone="danger" />}
              onPress={() => {
                setMenuOpen(false);
                setConfirmBlock(true);
              }}
              fullWidth
            />
          )}
        </View>
      </BottomSheet>

      <ConfirmationDialog
        open={confirmBlock}
        title={t('dm.blockTitle', { name: other.display_name })}
        message={t('dm.blockMessage')}
        confirmLabel={t('dm.blockConfirm')}
        destructive
        onConfirm={handleBlock}
        onCancel={() => setConfirmBlock(false)}
      />

      <PollComposerSheet
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        onCreate={handleCreatePoll}
      />

      <PollResultsSheet
        open={!!resultsTarget}
        onClose={() => setResultsTarget(null)}
        poll={resultsTarget?.poll ?? null}
        details={resultsTarget ? (pollDetails.get(resultsTarget.id) ?? null) : null}
      />

      {/* Message actions: reactions + reply */}
      <BottomSheet open={!!actionTarget} onClose={() => setActionTarget(null)} autoHeight>
        <View className="gap-3 pb-2">
          <View className="flex-row justify-between px-1">
            {REACTIONS.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => {
                  const target = actionTarget;
                  setActionTarget(null);
                  if (target) void handleToggleReaction(target, emoji);
                }}
                className="h-11 w-11 items-center justify-center rounded-full bg-elevated-light active:opacity-70 dark:bg-elevated-dark"
                accessibilityLabel={t('room.react', { emoji })}
              >
                <Text style={{ fontSize: 22 }}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton
            label={t('room.reply')}
            variant="secondary"
            leftIcon={<Icon name="arrow-undo-outline" size={14} tone="brand" />}
            onPress={() => {
              setReplyingTo(actionTarget);
              setActionTarget(null);
            }}
            fullWidth
          />
        </View>
      </BottomSheet>
      <MessageSearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        search={(q) => (dmId ? dmsService.searchMessages(dmId, q) : Promise.resolve([]))}
        onPick={(m) => {
          setSearchOpen(false);
          if (!extras.reveal(visible, m.id)) {
            toast.show(t('room.searchTooFar'), 'info');
          }
        }}
      />
    </SafeAreaView>
  );
}
