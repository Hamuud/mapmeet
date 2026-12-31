import { Pressable, Text, View } from 'react-native';

import { useT } from '@/i18n';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { formatEventDate, formatEventTime } from '@/utils/format';
import { isJustMe } from '@/utils/going';
import { shownTags } from '@/utils/tags';
import type { EventWithCreator } from '@/types';

type Props = {
  event: EventWithCreator;
  distanceLabel?: string;
  /** A fact about the event, shown beside its date: "Ended". */
  status?: string;
  /** In a list of your own events, your name on every one says nothing. */
  hideHost?: boolean;
  /** One line of news about it: who hasn't answered yet. */
  note?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
  /** Buttons for this event, inside its card so it is plain which event
   *  they act on. */
  footer?: React.ReactNode;
};

export function EventCard({
  event,
  distanceLabel,
  status,
  hideHost,
  note,
  onPress,
  trailing,
  footer,
}: Props) {
  const t = useT();
  const creator = event.creator ?? {
    id: event.creator_id,
    username: 'unknown',
    display_name: t('card.unknownHost'),
    avatar_url: null,
  };
  const tags = shownTags(event.tags);

  return (
    <View className="rounded-2xl bg-panel-light dark:bg-panel-dark">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        className="flex-row items-center gap-3 p-4 active:opacity-80"
      >
        <View className="h-14 w-14 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
          <Text style={{ fontSize: 28 }}>{event.emoji}</Text>
        </View>

        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Text
              className="shrink text-[13px] font-semibold text-brand-500 dark:text-brand-300"
              numberOfLines={1}
            >
              {formatEventDate(event.event_date)} · {formatEventTime(event.event_time)}
            </Text>
            {event.visibility === 'private' ? (
              <Badge label={t('preview.private')} tone="private" />
            ) : null}
            {status ? <Badge label={status} /> : null}
          </View>

          <Text
            className="mt-0.5 text-[17px] font-semibold leading-[22px] text-text-light dark:text-text-dark"
            numberOfLines={1}
          >
            {event.title}
          </Text>

          {event.address ? (
            <Text
              className="text-[13px] text-ink2-light dark:text-ink2-dark"
              numberOfLines={1}
            >
              {event.address}
            </Text>
          ) : null}

          {/* Host · headcount · distance. Two Texts, not one: the name is
            the only part that may be arbitrarily long, so it gets the
            shrink and the numbers keep their space. As one string the
            ellipsis ate the count first — worst on a Ukrainian device,
            where "25 учасників" is half again the width of "25 going". */}
          <View className="mt-1 flex-row items-center gap-2">
            {hideHost ? (
              <Icon name="people-outline" size={15} tone="muted" />
            ) : (
              <Avatar name={creator.display_name} uri={creator.avatar_url} size="xs" />
            )}
            <View className="flex-1 flex-row items-center">
              {hideHost ? null : (
                <Text
                  className="shrink text-[13px] text-muted-light dark:text-muted-dark"
                  numberOfLines={1}
                >
                  {creator.display_name}
                </Text>
              )}
              <Text
                className="text-[13px] text-muted-light dark:text-muted-dark"
                // flexShrink 0 so all the shrink lands on the name. Without
                // it the two Texts shrink in proportion and the count still
                // ends in an ellipsis. The separator leads with a
                // non-breaking space — a plain one gets collapsed at the
                // start of a Text node and the dot ends up glued to the name.
                style={{ flexShrink: 0 }}
                numberOfLines={1}
              >
                {hideHost ? '' : ' · '}
                {isJustMe(event)
                  ? t('preview.onlyYou')
                  : t('preview.going', { count: event.participant_count })}
                {distanceLabel ? ` · ${distanceLabel}` : ''}
              </Text>
            </View>
          </View>

          {note ? (
            <View className="mt-1 flex-row items-center gap-1.5">
              <Icon name="mail-outline" size={15} tone="muted" />
              <Text
                className="flex-1 text-[13px] text-ink2-light dark:text-ink2-dark"
                numberOfLines={1}
              >
                {note}
              </Text>
            </View>
          ) : null}

          {tags.length > 0 ? (
            <View className="mt-2 flex-row flex-wrap gap-1">
              {tags.slice(0, 4).map((tag) => (
                <View
                  key={tag}
                  className="rounded-full bg-brand-500/10 dark:bg-brand-300/20 px-2 py-0.5"
                >
                  <Text className="text-[12px] font-medium text-brand-500 dark:text-brand-300">
                    #{tag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {trailing ?? <Icon name="chevron-forward" size={18} tone="muted" />}
      </Pressable>
      {footer ? (
        <View className="flex-row flex-wrap items-center gap-2 px-4 pb-4">{footer}</View>
      ) : null}
    </View>
  );
}
