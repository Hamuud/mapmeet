import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CountBadge } from '@/components/ui/CountBadge';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useSystemText } from '@/hooks/useSystemText';
import { useT, type TFunction } from '@/i18n';
import { formatRelativeTime } from '@/utils/format';

type LastMessage = {
  type: string;
  text: string | null;
  sender_id: string | null;
  created_at: string;
};

type Props = {
  avatar: ReactNode;
  /** Small mark on the picture. Groups and events are both an emoji on a
   *  square, and skimming the list you don't read the line that says
   *  which is which. */
  mark?: IconName;
  title: string;
  /** After the name: the verified tick. */
  badge?: ReactNode;
  /** What kind of conversation it is, where the picture doesn't say. */
  kind?: string;
  last: LastMessage | null;
  /** Who wrote it, for conversations with more than two people in them. */
  lastSender?: string | null;
  /** In place of a message while there is none. */
  empty: string;
  viewerId: string | null;
  unread: number;
  /** Silenced. The row says so, since the unread badge alone would
   *  otherwise look like a notification that never arrived. */
  muted?: boolean;
  onPress: () => void;
};

/** What a message comes to in one line. */
function snippet(m: LastMessage, t: TFunction): string {
  switch (m.type) {
    case 'image':
      return t('chat.photo');
    case 'video':
      return t('chat.video');
    case 'location':
      return t('chat.locationMsg');
    case 'audio':
      return t('chat.voiceMessage');
    case 'invite':
      return t('chat.eventInvite');
    case 'poll':
      return `📊 ${m.text ?? t('chat.poll')}`;
    default:
      return m.text ?? '';
  }
}

/** One line in the list of conversations, the same for a person, a group
 *  and an event's chat. */
export function ConversationRow({
  avatar,
  mark,
  title,
  badge,
  kind,
  last,
  lastSender,
  empty,
  viewerId,
  unread,
  muted,
  onPress,
}: Props) {
  const t = useT();
  const systemText = useSystemText();
  const own = !!last && !!viewerId && last.sender_id === viewerId;
  const who =
    !last || last.type === 'system'
      ? ''
      : own
        ? t('chat.youPrefix')
        : lastSender
          ? `${lastSender.split(' ')[0]}: `
          : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl bg-panel-light p-3 active:opacity-80 dark:bg-panel-dark"
    >
      <View>
        {avatar}
        {mark ? (
          <View className="absolute -bottom-1 -right-1 h-[22px] w-[22px] items-center justify-center rounded-full bg-panel-light dark:bg-panel-dark">
            <Icon name={mark} size={14} tone="brand" />
          </View>
        ) : null}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <View className="flex-1 flex-row items-center gap-1.5">
            <Text
              className="shrink text-[17px] font-semibold text-text-light dark:text-text-dark"
              numberOfLines={1}
            >
              {title}
            </Text>
            {badge}
          </View>
          {muted ? <Icon name="notifications-off" size={14} tone="muted" /> : null}
          {last ? (
            <Text className="text-[12px] text-muted-light dark:text-muted-dark">
              {formatRelativeTime(last.created_at)}
            </Text>
          ) : null}
        </View>
        {kind ? (
          <Text
            className="text-[13px] leading-[18px] text-ink2-light dark:text-ink2-dark"
            numberOfLines={1}
          >
            {kind}
          </Text>
        ) : null}
        <Text
          className={[
            'mt-0.5 text-[15px]',
            unread > 0
              ? 'font-semibold text-text-light dark:text-text-dark'
              : 'text-muted-light dark:text-muted-dark',
          ].join(' ')}
          numberOfLines={1}
        >
          {!last
            ? empty
            : last.type === 'system'
              ? systemText(last.text ?? '', last.sender_id)
              : `${who}${snippet(last, t)}`}
        </Text>
      </View>
      {unread > 0 ? <CountBadge count={unread} /> : null}
    </Pressable>
  );
}
