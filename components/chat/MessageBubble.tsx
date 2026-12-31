import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';

import { useSystemText } from '@/hooks/useSystemText';
import { currentBcp47, useT, type TFunction } from '@/i18n';
import { AudioBubble } from '@/components/chat/AudioBubble';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { useEventsStore } from '@/store/events.store';
import { invitesService, type InvitePreview } from '@/services/invites.service';
import { formatEventDate, formatEventTime } from '@/utils/format';
import { isPending } from '@/utils/pendingMessage';
import type { MessageWithSender, PollDetails } from '@/types';

type Props = {
  message: MessageWithSender;
  isOwn: boolean;
  /** The last thing the viewer sent here. */
  isLatestOwn?: boolean;
  /** Nobody else is in this chat yet: "not read yet" would sound as if
   *  somebody had received it. */
  alone?: boolean;
  /** The message this one replies to, resolved by the parent from the
   *  loaded window (null = quoted message not in the last 100). */
  repliedTo?: MessageWithSender | null;
  viewerId: string | null;
  /** The viewer's favourite emoji — powers the desktop hover chip. */
  favoriteReaction?: string;
  /** Poll view state (my choice + voter avatars), for poll messages. */
  pollDetails?: PollDetails | null;
  onLongPress?: (message: MessageWithSender) => void;
  /** Full sender profile (not just the id) so the caller can route by
   *  username — /user/<username>, not /user/<uuid>. */
  onPressAvatar?: (sender: { id: string; username: string }) => void;
  onToggleReaction?: (message: MessageWithSender, emoji: string) => void;
  /** Cast/change/retract a vote on a poll option. */
  onVotePoll?: (message: MessageWithSender, optionId: string) => void;
  /** Open the who-voted-for-what results modal (poll messages). */
  onViewResults?: (message: MessageWithSender) => void;
  /** Swipe (native) → reply, same as Telegram. */
  onReply?: (message: MessageWithSender) => void;
  /** Web right-click → same action menu as long-press. */
  onContextMenu?: (message: MessageWithSender) => void;
};

const isWeb = Platform.OS === 'web';

function timeLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(currentBcp47(), { hour: 'numeric', minute: '2-digit' });
}

/** When it was read. The time alone, unless that was another day: "sent
 *  15:52, read 11:46" looks like it was read before it was sent. */
function readLabel(readAt: string, sentAt: string, t: TFunction): string {
  const read = new Date(readAt);
  if (read.toDateString() === new Date(sentAt).toDateString()) {
    return t('bubble.readAt', { time: timeLabel(readAt) });
  }
  const day = read.toLocaleDateString(currentBcp47(), {
    day: 'numeric',
    month: 'short',
  });
  return t('bubble.readOn', { when: `${day}, ${timeLabel(readAt)}` });
}

const URL_RE = /(https?:\/\/[^\s]+)/g;

/** Body of a long system announcement (the ingest's event-info card).
 *  Normal-case readable text — no uppercase/mono like the status pill —
 *  with URLs rendered as tappable links that open the ticket page.
 *  `wordBreak` is web-only: without it an unbroken URL refuses to wrap
 *  and stretches the bubble past the screen edge; native Text already
 *  breaks anywhere. */
function AnnouncementText({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <Text
      className="text-[15px] leading-5 text-text-light dark:text-text-dark"
      style={isWeb ? ({ wordBreak: 'break-word' } as object) : undefined}
    >
      {/* Not URL_RE.test(): /g regexes are stateful (lastIndex) and
          alternate results across calls. */}
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <Text
            key={i}
            className="font-semibold text-brand-500 dark:text-brand-300 underline"
            style={isWeb ? ({ wordBreak: 'break-all' } as object) : undefined}
            onPress={() => void Linking.openURL(part).catch(() => {})}
            accessibilityRole="link"
          >
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

/** Delivery ticks on own messages: one ✓ = sent, two = read. The read
 *  pair overlaps (second check pulled left) like Telegram/WhatsApp
 *  instead of sitting side by side as two separate characters. */
function Ticks({ read, onBrand }: { read: boolean; onBrand: boolean }) {
  const cls = [
    'text-[11px]',
    read ? 'font-semibold' : '',
    onBrand ? 'text-white/90' : 'text-muted-light dark:text-muted-dark',
  ].join(' ');
  if (!read) return <Text className={cls}>✓</Text>;
  return (
    <View className="flex-row">
      <Text className={cls}>✓</Text>
      <Text className={cls} style={{ marginLeft: -5.5 }}>
        ✓
      </Text>
    </View>
  );
}

/** One-line summary of a message for the reply quote. */
function snippet(m: MessageWithSender, t: TFunction): string {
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
      return `📊 ${m.poll?.question ?? t('chat.poll')}`;
    case 'invite':
      return t('chat.eventInvite');
    case 'system':
      return m.text ?? '';
  }
}

/** Renders one chat message: optional reply quote, body, meta row with
 *  time + ✓/✓✓ ticks on own messages, and tappable reaction chips.
 *
 *  Interactions:
 *   - long-press (all platforms) → action menu
 *   - swipe right-to-left (native) → reply, Telegram-style
 *   - right-click (web) → same action menu
 *   - hover (web) → quick-react chip with the viewer's favourite emoji
 */
export function MessageBubble({
  message,
  isOwn,
  isLatestOwn = false,
  alone = false,
  repliedTo,
  viewerId,
  favoriteReaction,
  pollDetails,
  onLongPress,
  onPressAvatar,
  onToggleReaction,
  onVotePoll,
  onViewResults,
  onReply,
  onContextMenu,
}: Props) {
  const t = useT();
  const systemText = useSystemText();
  const [hovered, setHovered] = useState(false);
  const rowRef = useRef<View | null>(null);

  // Web right-click: RN-web forwards the View ref to the DOM node, so
  // we can hang a real contextmenu listener off it.
  useEffect(() => {
    if (!isWeb || !onContextMenu) return;
    const node = rowRef.current as unknown as HTMLElement | null;
    if (!node || typeof node.addEventListener !== 'function') return;
    const handler = (e: Event) => {
      e.preventDefault();
      onContextMenu(message);
    };
    node.addEventListener('contextmenu', handler);
    return () => node.removeEventListener('contextmenu', handler);
  }, [onContextMenu, message]);

  // Native swipe-to-reply: horizontal drag, translate the bubble as it
  // moves (capped), fire onReply past the threshold.
  const dragX = useRef(new Animated.Value(0)).current;
  const panResponder = useMemo(() => {
    if (isWeb || !onReply || message.type === 'system') return null;
    return PanResponder.create({
      // Claim the gesture only for clearly-horizontal right-to-left
      // drags so the FlatList keeps vertical scrolling.
      onMoveShouldSetPanResponder: (_, g) =>
        g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderMove: (_, g) => {
        dragX.setValue(Math.max(-88, Math.min(0, g.dx)));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx < -56) onReply(message);
        Animated.spring(dragX, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, { toValue: 0, useNativeDriver: true }).start();
      },
    });
  }, [onReply, message, dragX]);

  if (message.type === 'system') {
    const text = message.text ?? '';
    // Two very different kinds of system message share one type: terse
    // status lines ("X joined the event") and the multi-line event-info
    // card the ingest posts (title, venue, description, ticket link).
    // The uppercase mono pill is right for the first and unreadable for
    // the second — long text spilled past the rounded edges and the
    // unbreakable ticket URL blew out the bubble width entirely.
    const isAnnouncement = text.includes('\n') || text.length > 90;
    if (!isAnnouncement) {
      return (
        <View className="my-1.5 items-center px-6">
          <View className="rounded-full bg-elevated-light px-3 py-1 dark:bg-elevated-dark">
            <Text className="text-center text-[12px] font-medium text-ink2-light dark:text-ink2-dark">
              {systemText(text, message.sender_id)}
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View className="my-1.5 items-center px-4">
        <View
          className="w-full rounded-2xl bg-panel-light px-4 py-3 dark:bg-panel-dark"
          style={{ maxWidth: 520 }}
        >
          <AnnouncementText text={text} />
        </View>
      </View>
    );
  }

  if (message.hidden) {
    return (
      <View className={`my-0.5 px-4 ${isOwn ? 'items-end' : 'items-start'}`}>
        <Text className="text-xs italic text-muted-light dark:text-muted-dark">
          {t('bubble.removedByHost')}
        </Text>
      </View>
    );
  }

  // System-authored polls (the automatic "Who's coming?") have no sender.
  const senderName =
    message.sender?.display_name ?? (message.type === 'poll' ? 'MapMeet' : t('bubble.unknownSender'));
  const read = message.read_by.length > 0;
  const reactionEntries = Object.entries(message.reactions ?? {}).filter(
    ([, users]) => users.length > 0,
  );

  // Hover quick-react chip (web/desktop). Sits on the outer side of the
  // bubble; clicking toggles the favourite emoji.
  const quickReact =
    isWeb && hovered && favoriteReaction && onToggleReaction ? (
      <Pressable
        onPress={() => onToggleReaction(message, favoriteReaction)}
        accessibilityLabel={t('room.react', { emoji: favoriteReaction })}
        className="mx-1.5 h-8 w-8 items-center justify-center self-center rounded-full bg-elevated-light shadow-sm shadow-black/20 dark:bg-elevated-dark"
      >
        <Text style={{ fontSize: 15 }}>{favoriteReaction}</Text>
      </Pressable>
    ) : null;

  const isPoll = message.type === 'poll';
  // Polls and invites carry their own controls, so they stay on a card
  // even when they are yours; everything else you send is brand-filled.
  const onBrand = isOwn && !isPoll && message.type !== 'invite';
  const bubble = (
    <View
      className={`${isPoll ? 'w-[380px] max-w-[94%]' : 'max-w-[78%]'} ${
        isOwn ? 'items-end' : 'items-start'
      }`}
    >
      <Pressable
        onLongPress={() => onLongPress?.(message)}
        delayLongPress={350}
        className={[
          'rounded-2xl px-3.5 py-2',
          isOwn ? 'rounded-br-lg' : 'rounded-bl-lg',
          onBrand
            ? 'bg-brand-500 dark:bg-brand-450'
            : 'bg-panel-light dark:bg-panel-dark',
        ].join(' ')}
      >
        {!isOwn ? (
          <View className="mb-0.5 flex-row items-center gap-1">
            <Text className="shrink text-[13px] font-semibold text-brand-500 dark:text-brand-300">
              {senderName}
            </Text>
            <VerifiedBadge role={message.sender?.role} size={11} />
          </View>
        ) : null}

        {message.reply_to ? (
          <View
            className={[
              'mb-1.5 rounded-lg border-l-2 px-2 py-1',
              onBrand
                ? 'border-white/70 bg-white/15'
                : 'border-brand-500 bg-brand-500/10 dark:border-brand-300 dark:bg-brand-300/20',
            ].join(' ')}
          >
            <Text
              className={
                onBrand
                  ? 'text-[13px] font-semibold text-white'
                  : 'text-[13px] font-semibold text-brand-500 dark:text-brand-300'
              }
              numberOfLines={1}
            >
              {repliedTo?.sender?.display_name ?? t('bubble.originalMessage')}
            </Text>
            <Text
              className={
                onBrand
                  ? 'text-[13px] text-white/90'
                  : 'text-[13px] text-muted-light dark:text-muted-dark'
              }
              numberOfLines={1}
            >
              {repliedTo ? snippet(repliedTo, t) : t('bubble.messageUnavailable')}
            </Text>
          </View>
        ) : null}

        {message.type === 'text' ? (
          <Text
            className={
              onBrand
                ? 'text-[16px] leading-[21px] text-white'
                : 'text-[16px] leading-[21px] text-text-light dark:text-text-dark'
            }
          >
            {message.text}
          </Text>
        ) : message.type === 'image' && message.media_url ? (
          <Image
            source={{ uri: message.media_url }}
            style={{ width: 200, height: 200, borderRadius: 12 }}
            resizeMode="cover"
          />
        ) : message.type === 'audio' && message.media_url ? (
          <AudioBubble
            uri={message.media_url}
            durationMs={message.duration_ms}
            waveform={message.waveform}
            isOwn={onBrand}
          />
        ) : message.type === 'location' ? (
          <Text
            className={
              onBrand
                ? 'text-[15px] text-white'
                : 'text-[15px] text-text-light dark:text-text-dark'
            }
          >
            📍 {message.latitude?.toFixed(5)}, {message.longitude?.toFixed(5)}
          </Text>
        ) : message.type === 'invite' && message.event_invite_token ? (
          <InviteCard token={message.event_invite_token} mine={isOwn} />
        ) : message.type === 'poll' && message.poll ? (
          <PollCard
            poll={message.poll}
            details={pollDetails ?? null}
            isOwn={false}
            onVote={(optionId) => onVotePoll?.(message, optionId)}
            onViewResults={onViewResults ? () => onViewResults(message) : undefined}
          />
        ) : (
          <Text className="text-[15px] italic text-muted-light dark:text-muted-dark">
            {t('bubble.unsupported')}
          </Text>
        )}

        <View className="mt-1 flex-row items-center gap-1 self-end">
          <Text
            className={[
              'text-[11px] font-medium',
              onBrand
                ? 'text-white/90'
                : 'text-muted-light dark:text-muted-dark',
            ].join(' ')}
          >
            {timeLabel(message.created_at)}
          </Text>
          {/* Own messages: show the exact READ time when we have it (DMs);
              otherwise fall back to ✓ (sent) / ✓✓ (read) ticks. */}
          {isPending(message) ? (
            // Not a tick yet: a tick says it has gone.
            <>
              <Text
                className={[
                  'text-[11px] font-medium',
                  onBrand ? 'text-white/90' : 'text-muted-light dark:text-muted-dark',
                ].join(' ')}
              >
                · {t('bubble.sending')}
              </Text>
              <Icon name="time-outline" size={12} tone={onBrand ? 'white' : 'muted'} />
            </>
          ) : isOwn ? (
            read && message.read_at ? (
              <Text className="text-[11px] font-medium text-white/90">
                · {readLabel(message.read_at, message.created_at, t)}
              </Text>
            ) : (
              <>
                {/* In words on the newest one, which is the one people
                    wonder about; that also teaches what the ticks mean. */}
                {isLatestOwn ? (
                  <Text
                    className={[
                      'text-[11px] font-medium',
                      onBrand
                        ? 'text-white/90'
                        : 'text-muted-light dark:text-muted-dark',
                    ].join(' ')}
                  >
                    · {t(read ? 'bubble.read' : alone ? 'bubble.sentAlone' : 'bubble.sent')}
                  </Text>
                ) : null}
                <Ticks read={read} onBrand={onBrand} />
              </>
            )
          ) : null}
        </View>
      </Pressable>

      {reactionEntries.length > 0 ? (
        <View
          className={`mt-1 flex-row flex-wrap gap-1 ${isOwn ? 'justify-end' : ''}`}
        >
          {reactionEntries.map(([emoji, users]) => {
            const mine = !!viewerId && users.includes(viewerId);
            return (
              <Pressable
                key={emoji}
                onPress={() => onToggleReaction?.(message, emoji)}
                className={[
                  'min-h-[28px] flex-row items-center gap-1 rounded-full px-2.5',
                  mine
                    ? 'bg-brand-500/10 dark:bg-brand-300/20'
                    : 'bg-panel-light dark:bg-panel-dark',
                ].join(' ')}
              >
                <Text style={{ fontSize: 14 }}>{emoji}</Text>
                <Text
                  className={
                    mine
                      ? 'text-[13px] font-semibold text-brand-500 dark:text-brand-300'
                      : 'text-[13px] font-medium text-ink2-light dark:text-ink2-dark'
                  }
                >
                  {users.length}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  const row = (
    <View
      ref={rowRef}
      className={`my-0.5 flex-row px-4 ${isOwn ? 'justify-end' : 'justify-start'}`}
      {...(isWeb
        ? {
            onMouseEnter: () => setHovered(true),
            onMouseLeave: () => setHovered(false),
          }
        : null)}
    >
      {!isOwn ? (
        <Pressable
          onPress={() => message.sender && onPressAvatar?.(message.sender)}
          className="mr-2 self-end"
          hitSlop={6}
        >
          <Avatar
            name={senderName}
            uri={message.sender?.avatar_url ?? null}
            size="xs"
          />
        </Pressable>
      ) : null}
      {/* Own bubbles: chip appears on the LEFT (outer) side. */}
      {isOwn ? quickReact : null}
      {bubble}
      {/* Incoming bubbles: chip on the RIGHT (outer) side. */}
      {!isOwn ? quickReact : null}
    </View>
  );

  // Native: wrap in the swipe-to-reply pan handler; a reply arrow hint
  // fades in behind the bubble as it slides.
  if (panResponder) {
    const hintOpacity = dragX.interpolate({
      inputRange: [-88, -40, 0],
      outputRange: [1, 0.5, 0],
    });
    return (
      <View>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 16,
            top: 0,
            bottom: 0,
            justifyContent: 'center',
            opacity: hintOpacity,
          }}
        >
          <View className="h-8 w-8 items-center justify-center rounded-full bg-elevated-light dark:bg-elevated-dark">
            <Icon name="arrow-undo" size={15} tone="brand" />
          </View>
        </Animated.View>
        <Animated.View
          style={{ transform: [{ translateX: dragX }] }}
          {...panResponder.panHandlers}
        >
          {row}
        </Animated.View>
      </View>
    );
  }

  return row;
}

/** Invitations already looked up, so scrolling back to one or reopening the
 *  chat doesn't load it, and move everything, again. */
const invitePreviews = new Map<string, InvitePreview | null>();

/** An event invite handed over in a DM. Loads the event preview from the
 *  token, then lets the recipient accept in place — accepting joins the
 *  event and drops them into its chat. Expired or revoked tokens degrade
 *  to a plain "invite unavailable" line rather than a broken card. */
function InviteCard({ token, mine }: { token: string; mine: boolean }) {
  const t = useT();
  const focusEvent = useEventsStore((s) => s.focusEvent);
  const selectEvent = useEventsStore((s) => s.selectEvent);
  const known = invitePreviews.get(token);
  const [preview, setPreview] = useState<InvitePreview | null>(known ?? null);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'failed'>(
    known === undefined ? 'loading' : known ? 'ready' : 'gone',
  );
  const [attempt, setAttempt] = useState(0);
  const [joining, setJoining] = useState(false);
  const joined = useEventsStore((s) =>
    s.events.some((e) => e.id === preview?.event_id && e.is_joined),
  );

  useEffect(() => {
    let cancelled = false;
    invitesService
      .preview(token)
      .then((p) => {
        invitePreviews.set(token, p);
        if (cancelled) return;
        setPreview(p);
        setState(p ? 'ready' : 'gone');
      })
      .catch(() => {
        // Not reached is not the same as gone.
        if (!cancelled) setState((s) => (s === 'loading' ? 'failed' : s));
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  if (state === 'loading') {
    return (
      // As big as the card that replaces it, so the messages around it stay
      // where they are.
      <View className="h-[136px] w-[240px] items-center justify-center">
        <Text className="text-[13px] text-muted-light dark:text-muted-dark">
          {t('bubble.loadingInvite')}
        </Text>
      </View>
    );
  }
  if (state === 'failed') {
    return (
      <Pressable
        onPress={() => {
          setState('loading');
          setAttempt((n) => n + 1);
        }}
        accessibilityRole="button"
        className="h-[136px] w-[240px] items-center justify-center active:opacity-70"
      >
        <Text className="text-center text-[13px] leading-[18px] text-brand-500 dark:text-brand-300">
          {t('bubble.inviteFailed')}
        </Text>
      </Pressable>
    );
  }
  if (state === 'gone' || !preview) {
    return (
      <Text className="text-[13px] italic text-muted-light dark:text-muted-dark">
        {t('bubble.inviteGone')}
      </Text>
    );
  }

  const expired = preview.expired;

  const openEvent = () => {
    focusEvent(preview.event_id);
    selectEvent(preview.event_id);
    router.navigate('/(tabs)/map');
  };

  const handleAccept = async () => {
    if (joining || expired) return;
    setJoining(true);
    try {
      const eventId = await invitesService.accept(token);
      router.navigate({ pathname: '/chat/[id]', params: { id: eventId } });
    } catch {
      // Full-screen invite page explains why (full, expired, removed).
      router.navigate({ pathname: '/invite/[token]', params: { token } });
    } finally {
      setJoining(false);
    }
  };

  return (
    <View className="w-[240px] gap-2">
      <View className="flex-row items-center gap-2.5">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
          <Text style={{ fontSize: 22 }}>{preview.event_emoji}</Text>
        </View>
        <View className="flex-1">
          <Text
            className="text-[14px] font-bold text-text-light dark:text-text-dark"
            numberOfLines={2}
          >
            {preview.event_title}
          </Text>
          <Text
            className="text-[12px] text-muted-light dark:text-muted-dark"
            numberOfLines={1}
          >
            {formatEventDate(preview.event_date)} ·{' '}
            {formatEventTime(preview.event_time)}
          </Text>
        </View>
      </View>

      {preview.event_address ? (
        <Text
          className="text-[12px] text-muted-light dark:text-muted-dark"
          numberOfLines={1}
        >
          📍 {preview.event_address}
        </Text>
      ) : null}

      {/* Your own invitation has nothing to accept: it says what it is and
          leads back to the event. */}
      {mine ? (
        <>
          <Text className="text-[12px] text-ink2-light dark:text-ink2-dark">
            {t('bubble.inviteSent')}
          </Text>
          <PrimaryButton
            label={t('bubble.openEvent')}
            size="sm"
            variant="secondary"
            onPress={openEvent}
            fullWidth
          />
        </>
      ) : joined ? (
        <PrimaryButton
          label={t('bubble.openChat')}
          size="sm"
          variant="secondary"
          onPress={() =>
            router.navigate({ pathname: '/chat/[id]', params: { id: preview.event_id } })
          }
          fullWidth
        />
      ) : (
        <PrimaryButton
          label={
            expired
              ? t('bubble.inviteExpired')
              : joining
                ? t('bubble.joining')
                : t('bubble.acceptInvite')
          }
          size="sm"
          disabled={expired || joining}
          onPress={handleAccept}
          fullWidth
        />
      )}
    </View>
  );
}

/** In-bubble poll: question, tappable options with a fill bar + tally,
 *  the viewer's choice highlighted, and — for non-anonymous polls — a
 *  little stack of voter avatars per option. Tapping your current choice
 *  retracts it. */
function PollCard({
  poll,
  details,
  isOwn,
  onVote,
  onViewResults,
}: {
  poll: NonNullable<MessageWithSender['poll']>;
  details: PollDetails | null;
  isOwn: boolean;
  onVote: (optionId: string) => void;
  onViewResults?: () => void;
}) {
  const t = useT();
  const total = poll.options.reduce((sum, o) => sum + (o.votes ?? 0), 0);
  const myOption = details?.myOption ?? null;
  const hasVoted = myOption !== null;

  return (
    <View className="w-full gap-2">
      <Text
        className={
          isOwn
            ? 'text-[15px] font-semibold leading-snug text-surface-light dark:text-surface-dark'
            : 'text-[15px] font-semibold leading-snug text-text-light dark:text-text-dark'
        }
      >
        {poll.question}
      </Text>

      <View className="gap-1.5">
        {poll.options.map((opt) => {
          const votes = opt.votes ?? 0;
          const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
          const mine = myOption === opt.id;
          const voters = details?.voters?.[opt.id] ?? [];
          return (
            <Pressable
              key={opt.id}
              onPress={() => onVote(opt.id)}
              accessibilityLabel={t('poll.vote', { option: opt.text })}
              className={[
                'overflow-hidden rounded-xl border bg-elevated-light px-3 py-2.5 dark:bg-elevated-dark',
                mine ? 'border-brand-500 dark:border-brand-300' : 'border-transparent',
              ].join(' ')}
            >
              {/* Fill bar */}
              <View
                pointerEvents="none"
                className={mine ? 'absolute inset-y-0 left-0 bg-brand-500/10 dark:bg-brand-300/20' : 'absolute inset-y-0 left-0 bg-brand-500/10 dark:bg-brand-300/20'}
                style={{ width: `${pct}%` }}
              />
              <View className="flex-row items-center gap-2">
                <View
                  className={[
                    'h-5 w-5 items-center justify-center rounded-full border',
                    mine ? 'border-brand-500 bg-brand-500' : 'border-muted-light dark:border-muted-dark',
                  ].join(' ')}
                >
                  {mine ? <Icon name="checkmark" size={13} tone="white" /> : null}
                </View>
                <Text
                  className="flex-1 text-[15px] text-text-light dark:text-text-dark"
                  numberOfLines={2}
                >
                  {opt.text}
                </Text>
                <Text className="text-[12px] font-semibold text-muted-light dark:text-muted-dark">{pct}%</Text>
              </View>
              <View className="mt-0.5 flex-row items-center justify-between pl-7">
                {voters.length > 0 ? (
                  <View className="flex-row">
                    {voters.slice(0, 3).map((v, idx) => (
                      <View key={v.id} style={{ marginLeft: idx === 0 ? 0 : -6 }}>
                        <Avatar name={v.display_name} uri={v.avatar_url} size="xs" />
                      </View>
                    ))}
                    {voters.length > 3 ? (
                      <Text className="ml-1 self-center text-[12px] text-muted-light dark:text-muted-dark">
                        +{voters.length - 3}
                      </Text>
                    ) : null}
                  </View>
                ) : (
                  <View />
                )}
                <Text className="text-[12px] text-muted-light dark:text-muted-dark">
                  {t('poll.votes', { count: votes })}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View className="flex-row items-center gap-1.5">
        {poll.anonymous ? (
          <>
            <Icon name="eye-off-outline" size={12} tone="muted" />
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {t('poll.anonymousTally', { tally: t('poll.votes', { count: total }) })}
            </Text>
          </>
        ) : (
          <Text className="text-[12px] text-muted-light dark:text-muted-dark">
            {t('poll.tapToVote', { tally: t('poll.votes', { count: total }) })}
          </Text>
        )}
      </View>

      {/* Non-anonymous polls: once you've voted, see who picked what. */}
      {!poll.anonymous && hasVoted && onViewResults ? (
        <Pressable
          onPress={onViewResults}
          className="mt-0.5 h-9 flex-row items-center justify-center gap-1.5 rounded-full bg-brand-500/10 active:opacity-70 dark:bg-brand-300/20"
        >
          <Icon name="bar-chart-outline" size={14} tone="brand" />
          <Text className="text-[13px] font-semibold text-brand-500 dark:text-brand-300">{t('poll.viewResults')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
