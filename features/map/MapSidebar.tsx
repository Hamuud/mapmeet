import { Pressable, ScrollView, Text, View } from 'react-native';

import { useT, type TranslationKey } from '@/i18n';
import { Chip } from '@/components/ui/Chip';
import { useTabBarInset } from '@/components/ui/FloatingTabBar';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/hooks/useAuth';
import { formatEventDate, formatEventTime } from '@/utils/format';
import type { EventFilter, EventWithCreator } from '@/types';

type Props = {
  query: string;
  onQuery: (q: string) => void;
  filter: EventFilter;
  onFilter: (f: EventFilter) => void;
  /** Label for the Dates chip once a range is set, and the opener. */
  dateLabel?: string | null;
  onPickDates?: () => void;
  events: EventWithCreator[];
  selectedEventId: string | null;
  onEventPress: (id: string) => void;
};

const FILTERS: { key: EventFilter; labelKey: TranslationKey }[] = [
  { key: 'all',      labelKey: 'filter.all' },
  { key: 'today',    labelKey: 'filter.today' },
  { key: 'tomorrow', labelKey: 'filter.tomorrow' },
  { key: 'week',     labelKey: 'filter.week' },
  { key: 'nearby',   labelKey: 'filter.nearby' },
  { key: 'joined',   labelKey: 'filter.joined' },
  { key: 'created',  labelKey: 'filter.created' },
];

/** Floating left-rail card for the desktop map. Contains the app
 *  identity, search, filter chips, and a scrollable event list.
 *  Rendered only when the viewport is wide enough (see useIsDesktop). */
export function MapSidebar({
  query,
  onQuery,
  filter,
  onFilter,
  dateLabel,
  onPickDates,
  events,
  selectedEventId,
  onEventPress,
}: Props) {
  const t = useT();
  const tabBarInset = useTabBarInset();
  const { profile } = useAuth();
  const initials = (profile?.display_name ?? 'AK')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View
      className="absolute left-5 top-5 w-[330px] flex-col overflow-hidden rounded-3xl bg-panel-light shadow-lg shadow-black/25 dark:bg-panel-dark"
      pointerEvents="box-none"
      style={{ bottom: tabBarInset }}
    >
      {/* Header ---------------------------------------------------- */}
      <View className="flex-row items-center justify-between px-5 pt-5">
        <View className="flex-row items-center gap-2">
          <View className="h-8 w-8 items-center justify-center rounded-lg bg-text-light dark:bg-text-dark">
            <Text className="text-[17px] font-semibold text-surface-light dark:text-surface-dark">
              M
            </Text>
          </View>
          <Text className="text-[22px] font-bold leading-7 text-text-light dark:text-text-dark">
            MapMeet
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <Pressable
            className="h-9 w-9 items-center justify-center rounded-xl bg-panel-light dark:bg-panel-dark"
            accessibilityLabel={t('sidebar.notifications')}
          >
            <Icon name="notifications-outline" size={16} />
          </Pressable>
          <Avatar name={profile?.display_name ?? initials} uri={profile?.avatar_url} size="sm" />
        </View>
      </View>

      {/* Search ---------------------------------------------------- */}
      <View className="px-5 pt-4">
        <View className="relative h-11 flex-row items-center rounded-full bg-elevated-light px-4 dark:bg-elevated-dark">
          <Icon name="search" size={15} tone="muted" />
          <TextField
            value={query}
            onChangeText={onQuery}
            placeholder={t('sidebar.searchPlaceholder')}
            className="ml-2 flex-1 text-sm text-text-light outline-none dark:text-text-dark"
          />
          <View className="rounded-lg bg-panel-light px-1.5 py-0.5 dark:bg-panel-dark">
            <Text className="text-[11px] font-semibold text-muted-light dark:text-muted-dark">⌘K</Text>
          </View>
        </View>
      </View>

      {/* Filter chips (wrapping, matches the design's two-row look) */}
      <View className="px-5 pt-3">
        <View className="flex-row flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              selected={filter === f.key}
              label={f.key === 'dates' && dateLabel ? dateLabel : t(f.labelKey)}
              onPress={() =>
                f.key === 'dates' && onPickDates ? onPickDates() : onFilter(f.key)
              }
            />
          ))}
        </View>
      </View>

      {/* Section header ------------------------------------------- */}
      <View className="mt-4 border-t border-border-light px-5 pt-4 dark:border-border-dark">
        <View className="flex-row items-center justify-between">
          <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
            {t('sidebar.inArea', { count: events.length })}
          </Text>
          <Text className="text-[13px] font-semibold text-muted-light dark:text-muted-dark">
            {t('sidebar.soonest')}
          </Text>
        </View>
      </View>

      {/* Event list ----------------------------------------------- */}
      <ScrollView
        className="mt-3"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12, gap: 4 }}
      >
        {events.map((event) => (
          <SidebarEventRow
            key={event.id}
            event={event}
            selected={event.id === selectedEventId}
            onPress={() => onEventPress(event.id)}
          />
        ))}
        {events.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-center text-sm text-muted-light dark:text-muted-dark">
              {t('sidebar.noneInArea')}
            </Text>
            <Text className="mt-1 text-center text-xs text-muted-light dark:text-muted-dark">
              {t('sidebar.noneInAreaHint')}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

// ── Row -------------------------------------------------------------
function SidebarEventRow({
  event,
  selected,
  onPress,
}: {
  event: EventWithCreator;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      className={[
        'flex-row items-center gap-3 rounded-2xl p-2 active:opacity-70',
        selected
          ? 'bg-brand-500/10 dark:bg-brand-300/20'
          : '',
      ].join(' ')}
    >
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-elevated-light dark:bg-elevated-dark">
        <Text style={{ fontSize: 22 }}>{event.emoji}</Text>
      </View>
      <View className="flex-1 gap-1">
        {selected ? (
          <View className="flex-row flex-wrap items-center gap-1">
            <Badge
              tone="primary"
              label={`${formatEventDate(event.event_date)} · ${formatEventTime(event.event_time)}`}
            />
          </View>
        ) : null}
        <Text
          className="text-sm font-semibold text-text-light dark:text-text-dark"
          numberOfLines={selected ? 2 : 1}
        >
          {event.title}
        </Text>
        <Text
          className="text-[11px] font-semibold text-muted-light dark:text-muted-dark"
          numberOfLines={1}
        >
          {event.creator.display_name} · {t('preview.going', { count: event.participant_count })}
        </Text>
      </View>
      {event.is_joined && !selected ? (
        <Badge tone="primary" label={t('filter.joined')} />
      ) : null}
      {event.visibility === 'private' ? (
        <Icon name="lock-closed" size={12} tone="muted" />
      ) : null}
    </Pressable>
  );
}
