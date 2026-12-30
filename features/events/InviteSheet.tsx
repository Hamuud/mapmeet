import { useEffect, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { FriendPicker, type FriendRowState } from '@/components/events/FriendPicker';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ShareLinkOptions } from '@/components/ui/ShareSheet';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n';
import { eventsService } from '@/services/events.service';
import { friendshipsService } from '@/services/friendships.service';
import { invitesService } from '@/services/invites.service';
import type { EventWithCreator, ProfileRef } from '@/types';

type Props = {
  open: boolean;
  event: EventWithCreator | null;
  viewerId: string | null;
  onClose: () => void;
  onInvited?: (friend: ProfileRef) => void;
};

/** Invite people to an event that exists: friends by name, anyone else by
 *  link. Friends come first because one tap finishes the job; the link is
 *  only made once somebody asks for it. */
export function InviteSheet({ open, event, viewerId, onClose, onInvited }: Props) {
  const t = useT();
  const toast = useToast();
  const { height } = useWindowDimensions();
  const [friends, setFriends] = useState<ProfileRef[] | null>(null);
  const [joined, setJoined] = useState<Set<string>>(new Set());
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  // The list never gets shorter while you search, or the rows would slide
  // down under the finger about to tap one.
  const [listHeight, setListHeight] = useState(0);

  const eventId = event?.id ?? null;
  const since = event?.created_at ?? null;

  useEffect(() => {
    if (!open || !eventId || !since || !viewerId) return;
    let alive = true;
    setLinkOpen(false);
    setUrl(null);
    setListHeight(0);
    friendshipsService
      .listFriends(viewerId)
      .then((rows) => alive && setFriends(rows.map((r) => r.other)))
      .catch(() => alive && setFriends([]));
    eventsService
      .listAttendees(eventId, 200)
      .then((rows) => alive && setJoined(new Set(rows.map((r) => r.id))))
      .catch(() => {});
    invitesService
      .listInvitees(eventId, viewerId, since)
      .then((rows) => alive && setSent(new Set(rows.map((r) => r.id))))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, eventId, since, viewerId]);

  if (!event) return null;

  const stateOf = (f: ProfileRef): FriendRowState =>
    joined.has(f.id)
      ? 'joined'
      : sent.has(f.id)
        ? 'sent'
        : sending === f.id
          ? 'sending'
          : 'idle';

  const invite = async (friend: ProfileRef) => {
    if (sending) return;
    setSending(friend.id);
    const res = await invitesService.sendToFriends(event.id, [friend.id]);
    setSending(null);
    if (res.sent.length === 0) {
      toast.show(t('invite.failedNamed', { name: friend.display_name }), 'error');
      return;
    }
    setSent((prev) => new Set(prev).add(friend.id));
    onInvited?.(friend);
  };

  const openLink = async () => {
    setLinkOpen(true);
    if (url) return;
    try {
      setUrl(invitesService.shareUrl(await invitesService.create(event.id)));
    } catch (e) {
      setLinkOpen(false);
      toast.show(e instanceof Error ? e.message : t('preview.inviteFailed'), 'error');
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} heightPct={0.9} autoHeight>
      <View className="gap-4 pb-1">
        <View className="flex-row items-start gap-3">
          <View className="flex-1 gap-0.5 pt-1.5">
            <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
              {t('invite.title')}
            </Text>
            <Text
              className="text-[15px] leading-5 text-ink2-light dark:text-ink2-dark"
              numberOfLines={1}
            >
              {event.emoji} {event.title}
            </Text>
          </View>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel={t('common.close')}
          />
        </View>

        {linkOpen ? (
          <View className="gap-4">
            <Text className="text-[15px] leading-5 text-ink2-light dark:text-ink2-dark">
              {t('share.hint')}
            </Text>
            <ShareLinkOptions
              url={url}
              text={t('preview.inviteText', { emoji: event.emoji, title: event.title })}
              title={event.title}
              onDone={onClose}
            />
          </View>
        ) : (
          <>
            <ScrollView
              style={{ maxHeight: Math.round(height * 0.5), minHeight: listHeight }}
              onLayout={(e) => {
                const h = Math.floor(e.nativeEvent.layout.height);
                if (friends) setListHeight((prev) => Math.max(prev, h));
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <FriendPicker
                mode="send"
                friends={friends}
                stateOf={stateOf}
                onPress={(f) => void invite(f)}
              />
            </ScrollView>
            {friends && friends.length > 0 ? (
              <Text
                accessibilityLiveRegion="polite"
                className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark"
              >
                {t(sent.size > 0 ? 'createEvent.inviteNext' : 'invite.sendsNow')}
              </Text>
            ) : null}
            <PrimaryButton
              label={t('invite.byLink')}
              variant="secondary"
              leftIcon={<Icon name="link-outline" size={18} tone="brand" />}
              onPress={() => void openLink()}
              fullWidth
            />
          </>
        )}
      </View>
    </BottomSheet>
  );
}
