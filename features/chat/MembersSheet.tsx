import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { Icon } from '@/components/ui/Icon';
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
        <Text className="text-lg font-bold text-text-light dark:text-text-dark">
          {t('room.members')} · {members.length}
        </Text>
        <ScrollView
          className="mt-3"
          style={{ maxHeight: 380 }}
          showsVerticalScrollIndicator={false}
        >
          {members.map((m) => {
            const memberIsHost = m.id === event.creator_id;
            return (
              <View key={m.id} className="flex-row items-center gap-3 py-2">
                <Pressable
                  onPress={() => {
                    onClose();
                    router.navigate({ pathname: '/user/[username]', params: { username: m.username } });
                  }}
                  className="flex-1 flex-row items-center gap-3"
                >
                  <Avatar name={m.display_name} uri={m.avatar_url} size="sm" />
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text
                        className="text-sm font-semibold text-text-light dark:text-text-dark"
                        numberOfLines={1}
                      >
                        {m.display_name}
                      </Text>
                      {memberIsHost ? (
                        <Icon name="star" size={12} tone="brand" />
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
                    variant="destructive-outline"
                    size="sm"
                    accessibilityLabel={t('group.removeMember', { name: m.display_name })}
                    onPress={() => setPendingRemove(m)}
                  />
                ) : null}
              </View>
            );
          })}
        </ScrollView>
        <WaitingList people={waiting} />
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
