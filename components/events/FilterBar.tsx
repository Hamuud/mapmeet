import { ScrollView } from 'react-native';

import { useT, type TranslationKey } from '@/i18n';
import type { EventFilter } from '@/types';
import { Chip } from '@/components/ui/Chip';

const FILTERS: { key: EventFilter; labelKey: TranslationKey }[] = [
  { key: 'all',      labelKey: 'filter.all' },
  { key: 'today',    labelKey: 'filter.today' },
  { key: 'tomorrow', labelKey: 'filter.tomorrow' },
  { key: 'week',     labelKey: 'filter.week' },
  // Today / tomorrow / this week and then nothing: anyone looking at next
  // Saturday, or planning a trip, had no way to ask. This one opens a
  // picker rather than filtering on tap.
  { key: 'dates',    labelKey: 'filter.dates' },
  { key: 'nearby',   labelKey: 'filter.nearby' },
  { key: 'joined',   labelKey: 'filter.joined' },
  { key: 'created',  labelKey: 'filter.created' },
];

type Props = {
  value: EventFilter;
  onChange: (filter: EventFilter) => void;
  /** Label for the Dates chip once a range is chosen — "20–23 Aug"
   *  rather than the generic word, so the bar shows what is being asked
   *  without opening the picker again. */
  dateLabel?: string | null;
  /** Tapping the Dates chip opens the picker instead of just switching
   *  the filter; the map screen owns the sheet. */
  onPickDates?: () => void;
};

export function FilterBar({ value, onChange, dateLabel, onPickDates }: Props) {
  const t = useT();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Vertical padding leaves room for the chips' shadows.
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
    >
      {FILTERS.map((f) => (
        <Chip
          key={f.key}
          glass
          selected={value === f.key}
          label={f.key === 'dates' && dateLabel ? dateLabel : t(f.labelKey)}
          onPress={() =>
            f.key === 'dates' && onPickDates ? onPickDates() : onChange(f.key)
          }
        />
      ))}
    </ScrollView>
  );
}
