import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useThemeColors } from '@/hooks/useThemeColors';
import { currentBcp47, useT } from '@/i18n';
import { displayPart, fromDate, toDate, type DatePart } from '@/utils/dateParts';

import type { WhenPickerProps } from './WhenPicker.types';

/** The day and the start time on iPhone.
 *
 *  The system's compact control floats its calendar and its wheel over
 *  the form with no button to say you are finished. People stopped there
 *  and wondered whether their choice had been kept. Here the picker opens
 *  in the form, pushes the rest down, and has a Done. */
export function WhenPicker({
  date,
  time,
  onDate,
  onTime,
  min,
  dateError,
  timeError,
}: WhenPickerProps) {
  const t = useT();
  const { isDark, brandText } = useThemeColors();
  const [open, setOpen] = useState<DatePart | null>(null);
  const toggle = (part: DatePart) => setOpen((cur) => (cur === part ? null : part));

  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Field
          part="date"
          label={t('createEvent.date')}
          value={date}
          open={open === 'date'}
          error={dateError}
          onPress={() => toggle('date')}
        />
        <Field
          part="time"
          label={t('createEvent.startTime')}
          value={time}
          open={open === 'time'}
          error={timeError}
          onPress={() => toggle('time')}
        />
      </View>

      {open ? (
        <View className="gap-2 rounded-2xl bg-elevated-light p-3 dark:bg-elevated-dark">
          <DateTimePicker
            // The two parts are different native views, not one that can
            // be switched over.
            key={open}
            value={toDate(open, open === 'date' ? date : time)}
            mode={open}
            display={open === 'date' ? 'inline' : 'spinner'}
            minimumDate={open === 'date' && min ? toDate('date', min) : undefined}
            themeVariant={isDark ? 'dark' : 'light'}
            accentColor={brandText}
            // Nobody meets at 18:07, but an event already set to it keeps it.
            minuteInterval={Number(time.slice(3, 5)) % 5 === 0 ? 5 : 1}
            locale={currentBcp47()}
            onChange={(_, d) => {
              if (!d) return;
              if (open === 'date') onDate(fromDate('date', d));
              else onTime(fromDate('time', d));
            }}
          />
          <PrimaryButton
            label={t('common.done')}
            variant="primary"
            onPress={() => setOpen(null)}
            fullWidth
          />
        </View>
      ) : null}
    </View>
  );
}

function Field({
  part,
  label,
  value,
  open,
  error,
  onPress,
}: {
  part: DatePart;
  label: string;
  value: string;
  open: boolean;
  error?: string;
  onPress: () => void;
}) {
  const shown = displayPart(part, value);
  return (
    <View className="flex-1">
      <Text className="mb-1.5 text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
        {label}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityState={{ expanded: open }}
        className={[
          'h-12 flex-row items-center gap-2.5 rounded-xl border bg-panel-light px-3.5 active:opacity-70 dark:bg-panel-dark',
          error
            ? 'border-danger-light dark:border-danger-dark'
            : open
              ? 'border-brand-500 dark:border-brand-300'
              : 'border-border-light dark:border-border-dark',
        ].join(' ')}
      >
        <Icon
          name={part === 'date' ? 'calendar-outline' : 'time-outline'}
          size={18}
          tone={open ? 'brand' : 'muted'}
        />
        <Text
          className="flex-1 text-[16px] font-semibold text-text-light dark:text-text-dark"
          numberOfLines={1}
        >
          {shown}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} tone="muted" />
      </Pressable>
      {error ? (
        <Text className="mt-1.5 text-xs text-danger-light dark:text-danger-dark">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
