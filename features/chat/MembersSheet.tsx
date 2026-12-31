import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { NotificationsRow } from '@/components/chat/NotificationsRow';
import { RoleTag } from '@/components/chat/RoleTag';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useToast } from '@/components/ui/Toast';
import { eventsService } from '@/services/events.service';
import { messagesService } from '@/services/messages.service';
import { WaitingList } from '@/features/events/AttendeesSheet';
import type { EventWithCreator, ProfileRef } from '@/types';

type Member = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

type Props = {
  event: EventWithCreator;
  open: boolean;
  viewerId: string | null;
  /** Friends the viewer invited who can't read the chat yet. */
  waiting?: ProfileRef[];
  muted: boolean;
  onToggleMute: () => Promise<boolean>;
  onInvite?: () => void;
  onClose: () => void;
};

/** Member list for a chat. Everyone can view; the host additionally
 *  gets a Remove button per member (with confirmation). Removal goes
 *  through the host-only `remove_participant` RPC — the DB trigger
 *  posts the "<name> was removed" system message. */
export function MembersSheet({
  event,
  open,
  viewerId,
  waiting = [],
  muted,
  onToggleMute,
  onInvite,
  onClose,
}: Props) {
  const t = useT();
  const toast = useToast();
  const isHost = viewerId === event.creator_id;
  const [members, setMembers] = useState<Member[]>([]);
  const [pendingRemove, setPendingRemove] = useState<Member | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    eventsService
      .listAttendees(event.id, 50)
      .then((rows) => {
        if (!cancelled) setMembers(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, event.id]);

  // The panel stays open underneath, so Back returns to the list of people
  // and not to the chat behind it.
  const openProfile = (username: string) => {
    router.navigate({ pathname: '/user/[username]', params: { username } });
  };

  const confirmRemove = async () => {
    if (!pendingRemove) return;
    const target = pendingRemove;
    setPendingRemove(null);
    try {
      await messagesService.removeParticipant(event.id, target.id);
      setMembers((prev) => prev.filter((m) => m.id !== target.id));
      toast.show(t('members.removed', { name: target.display_name }), 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : t('room.couldNotRemove'), 'error');
    }
  };

  return (
    <>
      <BottomSheet open={open} onClose={onClose} heightPct={0.7} autoHeight>
        <View className="flex-row items-center gap-3">
          <Text className="flex-1 text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            {t('room.members')}
          </Text>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>
        <Text className="mt-3 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
          {t('members.canRead')} · {members.length}
        </Text>
        <ScrollView
          className="mt-1"
          style={{ maxHeight: 380 }}
          showsVerticalScrollIndicator={false}
        >
          {members.map((m) => {
            const memberIsHost = m.id === event.creator_id;
            return (
              <View key={m.id} className="flex-row items-center gap-3 py-2">
                <Pressable
                  onPress={() => openProfile(m.username)}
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
                      {memberIsHost ? (
                        <RoleTag label={t('sheet.host')} />
                      ) : null}
                    </View>
                    <Text className="text-xs text-muted-light dark:text-muted-dark" numberOfLines={1}>
                      @{m.username}
                    </Text>
                  </View>
                </Pressable>
                {isHost && !memberIsHost ? (
                  <PrimaryButton
                    label={t('common.remove')}
                    // Quiet: it asks again before doing anything.
                    variant="ghost"
                    size="sm"
                    accessibilityLabel={t('group.removeMember', { name: m.display_name })}
                    onPress={() => setPendingRemove(m)}
                  />
                ) : null}
              </View>
            );
          })}
        </ScrollView>
        {waiting.length > 0 ? (
          <View className="mt-3">
            <Text className="text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
              {t('members.invited')} · {waiting.length}
            </Text>
            <WaitingList people={waiting} onPress={(p) => openProfile(p.username)} />
          </View>
        ) : null}
        <View className="pt-3">
          <NotificationsRow muted={muted} onToggle={onToggleMute} />
        </View>
        {onInvite ? (
          <View className="pt-3">
            <PrimaryButton
              label={t('invite.title')}
              leftIcon={<Icon name="person-add-outline" size={16} tone="inverse" />}
              onPress={onInvite}
              fullWidth
            />
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        open={!!pendingRemove}
        title={t('members.removeTitle', { name: pendingRemove?.display_name ?? '' })}
        message={t('members.removeMessage')}
        confirmLabel={t('common.remove')}
        destructive
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </>
  );
}
