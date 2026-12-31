import { View } from 'react-native';

import { DateTimeField } from '@/components/ui/DateTimeField';
import { useT } from '@/i18n';

import type { WhenPickerProps } from './WhenPicker.types';

/** The day and the start time, side by side. The browser and Android
 *  bring their own dialogs, with their own way of confirming; iPhone has
 *  `WhenPicker.ios`. */
export function WhenPicker({
  date,
  time,
  onDate,
  onTime,
  min,
  suggestedTime,
  dateError,
  timeError,
}: WhenPickerProps) {
  const t = useT();
  return (
    <View className="flex-row gap-3">
      <View className="flex-1">
        <DateTimeField
          mode="date"
          label={t('createEvent.date')}
          value={date}
          onChange={onDate}
          min={min}
          error={dateError}
        />
      </View>
      <View className="flex-1">
        <DateTimeField
          mode="time"
          label={t('createEvent.startTime')}
          value={time}
          onChange={onTime}
          suggested={suggestedTime}
          error={timeError}
        />
      </View>
    </View>
  );
}
