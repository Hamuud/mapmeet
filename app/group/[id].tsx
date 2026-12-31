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
import { NotificationsRow } from '@/components/chat/NotificationsRow';
import { RoleTag } from '@/components/chat/RoleTag';
import { RoomFailed } from '@/components/chat/RoomFailed';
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
import { ShareSheet } from '@/components/ui/ShareSheet';
import { useToast } from '@/components/ui/Toast';
import { AddGroupMembersSheet } from '@/features/chat/AddGroupMembersSheet';
import { GroupEditSheet } from '@/features/chat/GroupEditSheet';
import { GroupAvatar } from '@/components/chat/GroupAvatar';
import { PollComposerSheet } from '@/features/chat/PollComposerSheet';
import { PollResultsSheet } from '@/features/chat/PollResultsSheet';
import { useVoiceRecorder } from '@/features/chat/useVoiceRecorder';
import { useAuth } from '@/hooks/useAuth';
import { groupsService, type GroupMember } from '@/services/groups.service';
import { invitesService } from '@/services/invites.service';
import { pollsService } from '@/services/polls.service';
import { useModerationStore } from '@/store/moderation.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { goBack } from '@/utils/nav';
import { isPending, pendingMessage } from '@/utils/pendingMessage';
import type { MessageWithSender, PollDetails } from '@/types';

/** Quick-reaction palette — matches the toggle_group_reaction whitelist. */
const REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🔥'] as const;

/** Standalone group chat room (not tied to an event). Same messaging
 *  features as event chats — replies, reactions, voice — reusing the
 *  shared MessageBubble + MessageInput. */
export default function GroupRoomScreen() {
  const t = useT();
  const { id: groupId } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { session, profile } = useAuth();
  const viewerId = session?.user.id ?? null;
  const favoriteReaction = usePreferencesStore((s) => s.favoriteReaction);
  const moderationGuard = useModerationStore((s) => s.guard);
  const recorder = useVoiceRecorder();
  const listRef = useRef<FlatList<MessageWithSender> | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [group, setGroup] = useState<
    {
      id: string;
      name: string;
      emoji: string;
      avatar_url: string | null;
      creator_id: string;
    } | null
  >(null);
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [failed, setFailed] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [replyingTo, setReplyingTo] = useState<MessageWithSender | null>(null);
  const [actionTarget, setActionTarget] = useState<MessageWithSender | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollDetails, setPollDetails] = useState<Map<string, PollDetails>>(new Map());
  const [resultsTarget, setResultsTarget] = useState<MessageWithSender | null>(null);
  const [pendingRemove, setPendingRemove] = useState<GroupMember | null>(null);

  const isCreator = !!group && group.creator_id === viewerId;

  const refetch = useCallback(async () => {
    if (!groupId) return;
    const msgs = await groupsService.listMessages(groupId);
    setMessages(msgs);
    void groupsService.markRead(groupId).catch(() => {});
  }, [groupId]);

  const load = useCallback(async () => {
    if (!groupId) return;
    setFailed(null);
    try {
      const [g, msgs, mem] = await Promise.all([
        groupsService.getById(groupId),
        groupsService.listMessages(groupId),
        groupsService.listMembers(groupId),
      ]);
      setGroup(g);
      setMessages(msgs);
      setMembers(mem);
      void groupsService.markRead(groupId).catch(() => {});
    } catch (e) {
      setFailed(e instanceof Error ? e.message : t('group.couldNotOpen'));
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Realtime — refetch on any change (new message, reaction, read receipt).
  useEffect(() => {
    if (!groupId || !viewerId) return;
    const ch = groupsService.subscribe(groupId, () => void refetch());
    return () => groupsService.unsubscribe(ch);
  }, [groupId, viewerId, refetch]);

  const visible = useMemo(() => {
    if (!viewerId) return [];
    return messages.filter((m) => !m.deleted_for.includes(viewerId)).reverse();
  }, [messages, viewerId]);

  // Resolve reply quotes from the loaded window.
  const byId = useMemo(() => {
    const map = new Map<string, MessageWithSender>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  // Re-fetch per-poll details (my choice + voter avatars) whenever a poll
  // appears or its tallies move (realtime delivers the vote UPDATEs).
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
      if (!groupId) return;
      await pollsService.createGroupPoll(groupId, question, options, anonymous);
      await refetch();
    },
    [groupId, refetch],
  );

  const handleVotePoll = useCallback(
    async (message: MessageWithSender, optionId: string) => {
      try {
        await pollsService.vote(message.id, optionId);
        await refetch();
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('room.couldNotVote'), 'error');
      }
    },
    [refetch, toast],
  );

  const handleSend = useCallback(
    async (text: string) => {
      if (!groupId || !viewerId) return false;
      if (!moderationGuard()) return false;
      const replyTo = replyingTo?.id ?? null;
      const me = {
        id: viewerId,
        username: profile?.username ?? '',
        display_name: profile?.display_name ?? '',
        avatar_url: profile?.avatar_url ?? null,
        role: profile?.role ?? 'user',
      };
      const draft = pendingMessage(groupId, text, me, replyTo);
      setReplyingTo(null);
      setMessages((prev) => [...prev, draft]);
      try {
        await groupsService.send(groupId, text, replyTo);
      } catch (e) {
        setMessages((prev) => prev.filter((m) => m.id !== draft.id));
        throw e;
      }
      // It is sent by now. A refresh that fails must not hand the text back
      // as if it wasn't, or it gets sent twice.
      await refetch().catch(() => {});
      return true;
    },
    [groupId, viewerId, profile, replyingTo, refetch, moderationGuard],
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
    if (!groupId || !viewerId) return;
    try {
      const rec = await recorder.finish();
      if (!rec) return;
      const replyTo = replyingTo?.id ?? null;
      setReplyingTo(null);
      await groupsService.sendVoice(groupId, viewerId, rec.uri, rec.durationMs, rec.waveform, replyTo);
      await refetch();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('room.couldNotSendVoice'), 'error');
    }
  }, [groupId, viewerId, recorder, replyingTo, refetch, toast]);

  const handleToggleReaction = useCallback(
    async (message: MessageWithSender, emoji: string) => {
      try {
        await groupsService.toggleReaction(message.id, emoji);
        await refetch();
      } catch (e) {
        toast.show(e instanceof Error ? e.message : t('room.couldNotReact'), 'error');
      }
    },
    [refetch, toast],
  );

  const refetchMembers = useCallback(async () => {
    if (!groupId) return;
    try {
      setMembers(await groupsService.listMembers(groupId));
    } catch {
      /* keep the current list on a transient error */
    }
  }, [groupId]);

  // Mint a fresh 24h link, then open the share sheet (Telegram / WhatsApp
  // / Viber / Copy). Opening the sheet first with a null url shows the
  // "Creating link…" state so the tap feels instant.
  const handleShare = useCallback(async () => {
    if (!groupId) return;
    setShareUrl(null);
    setShareOpen(true);
    try {
      const token = await groupsService.createInvite(groupId);
      setShareUrl(invitesService.groupShareUrl(token));
    } catch (e) {
      setShareOpen(false);
      toast.show(e instanceof Error ? e.message : t('group.couldNotCreateLink'), 'error');
    }
  }, [groupId, toast]);

  const handleRemoveMember = useCallback(async () => {
    if (!groupId || !pendingRemove) return;
    const target = pendingRemove;
    setPendingRemove(null);
    try {
      await groupsService.removeMember(groupId, target.id);
      setMembers((prev) => prev.filter((m) => m.id !== target.id));
      toast.show(t('members.removed', { name: target.display_name }), 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('room.couldNotRemove'), 'error');
    }
  }, [groupId, pendingRemove, toast]);

  const handleLeave = useCallback(async () => {
    if (!groupId) return;
    setConfirmLeave(false);
    try {
      await groupsService.leave(groupId);
      toast.show(t('group.left'), 'success');
      goBack('/(tabs)/chat');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('group.couldNotLeave'), 'error');
    }
  }, [groupId, toast]);

  const latestOwnId = visible.find((m) => m.sender_id === viewerId)?.id ?? null;

  const [headerHeight, setHeaderHeight] = useRoomHeaderHeight();
  const extras = useRoomExtras({
    scope: 'group',
    targetId: groupId ?? null,
    viewerId,
    displayName: profile?.display_name ?? '',
    messages,
    listRef,
  });

  if (failed && !group) {
    return <RoomFailed reason={failed} onRetry={() => void load()} />;
  }

  if (!group) {
    return (
      <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark">
        <RoomLoading />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-light dark:bg-surface-dark" edges={['top']}>
      <ScreenColumn>
        {/* Header — back · emoji/name/count · share */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <FlatList
            ref={listRef}
            data={visible}
            inverted
            keyExtractor={(m) => m.id}
            showsVerticalScrollIndicator={false}
            onScroll={extras.onScroll}
            scrollEventThrottle={64}
            onViewableItemsChanged={extras.onViewableItemsChanged}
            viewabilityConfig={extras.viewabilityConfig}
            onScrollToIndexFailed={extras.onScrollToIndexFailed}
            ListHeaderComponent={<TypingIndicator names={extras.typerNames} />}
            ListFooterComponent={
              visible.length > 0 ? <WhoReads text={t('group.whoReads')} /> : null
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
                    onPressAvatar={(sender) =>
                      router.navigate({ pathname: '/user/[username]', params: { username: sender.username } })
                    }
                    onToggleReaction={handleToggleReaction}
                    onVotePoll={handleVotePoll}
                    onViewResults={(m) => setResultsTarget(m)}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              <View className="flex-1" style={{ transform: [{ scaleY: -1 }] }}>
                <EmptyState
                  emoji="👋"
                  title={t('room.sayHi')}
                  description={t('room.sayHiGroupHint')}
                />
              </View>
            }
          />

          <FloatingDate iso={extras.dateIso} visible={extras.dateVisible} top={headerHeight + 4} />

          <JumpToLatest
            visible={extras.showJump}
            count={extras.missedCount}
            onPress={extras.jumpToLatest}
            bottom={insets.bottom + 70}
          />

          <View style={{ paddingBottom: insets.bottom }}>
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
          </View>
        </KeyboardAvoidingView>

        {/* After the list, so it is painted over it. */}
        <RoomHeader
          onBack={() => goBack('/(tabs)/chat')}
          avatar={
            <GroupAvatar emoji={group.emoji} avatarUrl={group.avatar_url} size={34} radius={12} />
          }
          title={group.name}
          subtitle={t('chat.kindGroup', {
            members: t('chat.members', { count: members.length }),
          })}
          muted={extras.muted}
          onPressTitle={() => setDetailsOpen(true)}
          titleLabel={t('group.details')}
          onHeight={setHeaderHeight}
          actions={[
            {
              icon: 'search',
              label: t('room.search'),
              onPress: () => setSearchOpen(true),
            },
            {
              icon: 'people-outline',
              label: t('room.members'),
              onPress: () => setDetailsOpen(true),
            },
          ]}
        />
      </ScreenColumn>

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

      {/* Details sheet — members, share, leave */}
      <BottomSheet open={detailsOpen} onClose={() => setDetailsOpen(false)} autoHeight>
        <View className="gap-3 pb-2">
          <View className="flex-row items-center gap-3">
            <GroupAvatar emoji={group.emoji} avatarUrl={group.avatar_url} size={48} />
            <View className="flex-1">
              <Text className="text-lg font-bold text-text-light dark:text-text-dark" numberOfLines={1}>
                {group.name}
              </Text>
              <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
                {t('chat.members', { count: members.length })}
              </Text>
            </View>
            {/* Creator only. The RPC refuses anyone else regardless, so
                hiding this is about not offering what would be denied. */}
            {isCreator ? (
              <PrimaryButton
                label={t('settings.edit')}
                variant="secondary"
                size="sm"
                leftIcon={<Icon name="create-outline" size={16} />}
                onPress={() => {
                  setDetailsOpen(false);
                  setEditOpen(true);
                }}
                accessibilityLabel={t('group.editAction')}
              />
            ) : null}
            <IconButton
              icon="close"
              onPress={() => setDetailsOpen(false)}
              accessibilityLabel={t('common.close')}
            />
          </View>
          <View className="gap-2">
            {members.map((m) => {
              const memberIsCreator = m.id === group.creator_id;
              return (
                <View key={m.id} className="flex-row items-center gap-3 py-1.5">
                  <Pressable
                    // The panel stays open underneath, so Back returns to it.
                    onPress={() =>
                      router.navigate({
                        pathname: '/user/[username]',
                        params: { username: m.username },
                      })
                    }
                    accessibilityRole="button"
                    className="flex-1 flex-row items-center gap-3 active:opacity-70"
                  >
                    <Avatar name={m.display_name} uri={m.avatar_url} size="sm" />
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text
                          className="text-sm font-semibold text-text-light dark:text-text-dark"
                          numberOfLines={1}
                        >
                          {m.display_name}
                          {m.id === viewerId ? ` (${t('common.you').toLowerCase()})` : ''}
                        </Text>
                        {memberIsCreator ? (
                          <RoleTag label={t('group.owner')} />
                        ) : null}
                      </View>
                      <Text className="text-xs text-muted-light dark:text-muted-dark" numberOfLines={1}>
                        @{m.username}
                      </Text>
                    </View>
                  </Pressable>
                  {isCreator && !memberIsCreator ? (
                    <PrimaryButton
                      label={t('common.remove')}
                      // Red words and no more, like Leave below: both ask
                      // again first, and people open this only to look.
                      variant="ghost-destructive"
                      size="sm"
                      accessibilityLabel={t('group.removeMember', { name: m.display_name })}
                      onPress={() => setPendingRemove(m)}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
          {/* Right above the two ways of letting somebody in. */}
          <Text className="text-[13px] leading-[18px] text-muted-light dark:text-muted-dark">
            {t('group.whoReads')}
          </Text>
          <PrimaryButton
            label={t('group.inviteFriends')}
            variant="secondary"
            leftIcon={<Icon name="person-add-outline" size={14} tone="brand" />}
            onPress={() => {
              setDetailsOpen(false);
              setAddOpen(true);
            }}
            fullWidth
          />
          <PrimaryButton
            label={t('group.shareInviteLink')}
            variant="secondary"
            leftIcon={<Icon name="share-social-outline" size={14} tone="brand" />}
            onPress={() => {
              setDetailsOpen(false);
              void handleShare();
            }}
            fullWidth
          />
          <NotificationsRow muted={extras.muted} onToggle={extras.toggleMute} />
          <PrimaryButton
            label={t('group.leave')}
            variant="ghost-destructive"
            leftIcon={<Icon name="exit-outline" size={16} tone="danger" />}
            onPress={() => {
              setDetailsOpen(false);
              setConfirmLeave(true);
            }}
            fullWidth
          />
        </View>
      </BottomSheet>

      {/* Rename / re-emoji / re-photo the group (creator-only) */}
      <GroupEditSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        group={group}
        canEdit={isCreator}
        viewerId={viewerId ?? ''}
        onSaved={() => void load()}
      />

      <AddGroupMembersSheet
        open={addOpen}
        viewerId={viewerId}
        groupId={group.id}
        existingIds={members.map((m) => m.id)}
        onClose={() => setAddOpen(false)}
        onAdded={() => void refetchMembers()}
      />

      {/* Share the 24h invite link via Telegram / WhatsApp / Viber / Copy */}
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        text={t('group.shareText', { emoji: group.emoji, name: group.name })}
        title={group.name}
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

      <ConfirmationDialog
        open={confirmLeave}
        title={t('group.leaveTitle', { name: group.name })}
        message={t('group.leaveMessage')}
        confirmLabel={t('group.leaveConfirm')}
        destructive
        onConfirm={handleLeave}
        onCancel={() => setConfirmLeave(false)}
      />

      <ConfirmationDialog
        open={!!pendingRemove}
        title={t('group.removeTitle', { name: pendingRemove?.display_name ?? '' })}
        message={t('group.removeMessage')}
        confirmLabel={t('common.remove')}
        destructive
        onConfirm={handleRemoveMember}
        onCancel={() => setPendingRemove(null)}
      />
      <MessageSearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        search={(q) => (groupId ? groupsService.searchMessages(groupId, q) : Promise.resolve([]))}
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
