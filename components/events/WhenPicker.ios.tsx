import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { WHEEL_ROW, WHEEL_ROWS, WheelColumn } from '@/components/ui/WheelColumn';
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
  suggestedTime,
  askTime,
  dateError,
  timeError,
}: WhenPickerProps) {
  const t = useT();
  const { isDark, brandText } = useThemeColors();
  const [open, setOpen] = useState<DatePart | null>(null);
  const toggle = (part: DatePart) => {
    // The wheel has to stand somewhere, so what it shows is the answer.
    if (part === 'time' && !time) onTime(suggestedTime);
    setOpen((cur) => (cur === part ? null : part));
  };

  // Next was pressed without a time: open the wheel instead of only
  // saying that something is missing.
  useEffect(() => {
    if (askTime && !time) toggle('time');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askTime]);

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
          {open === 'date' ? (
            <DateTimePicker
              value={toDate('date', date)}
              mode="date"
              display="inline"
              minimumDate={min ? toDate('date', min) : undefined}
              themeVariant={isDark ? 'dark' : 'light'}
              accentColor={brandText}
              locale={currentBcp47()}
              onChange={(_, d) => {
                if (d) onDate(fromDate('date', d));
              }}
            />
          ) : (
            <>
              <Text className="pt-1 text-center text-[13px] font-semibold text-ink2-light dark:text-ink2-dark">
                {t('createEvent.whatTime')}
              </Text>
              <TimeWheel value={time || suggestedTime} onChange={onTime} />
            </>
          )}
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

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, m) => String(m * 5).padStart(2, '0'));

/** Hours and minutes, side by side, each keeping what the other chose. */
function TimeWheel({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const [hour = '00', minute = '00'] = value.split(':');
  // Nobody meets at 18:07, but an event already set to it keeps it.
  const [minutes] = useState(() =>
    MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort(),
  );
  // Both wheels can be turning at once, so each reads the latest pair.
  const latest = useRef({ hour, minute });
  latest.current = { hour, minute };
  const set = (part: 'hour' | 'minute', next: string) => {
    latest.current = { ...latest.current, [part]: next };
    onChange(`${latest.current.hour}:${latest.current.minute}`);
  };

  return (
    <View className="flex-row justify-center px-10">
      <View
        pointerEvents="none"
        style={{ top: (WHEEL_ROW * (WHEEL_ROWS - 1)) / 2, height: WHEEL_ROW }}
        className="absolute left-0 right-0 rounded-xl bg-text-light/10 dark:bg-text-dark/10"
      />
      <WheelColumn
        label={t('createEvent.hour')}
        options={HOURS}
        value={hour}
        onChange={(v) => set('hour', v)}
      />
      <View
        style={{ height: WHEEL_ROW * WHEEL_ROWS }}
        className="w-4 items-center justify-center"
      >
        <Text className="text-[24px] font-semibold text-text-light dark:text-text-dark">
          :
        </Text>
      </View>
      <WheelColumn
        label={t('createEvent.minutes')}
        options={minutes}
        value={minute}
        onChange={(v) => set('minute', v)}
      />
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
  const t = useT();
  const shown = value ? displayPart(part, value) : t('createEvent.pickTime');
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
          className={[
            'flex-1 text-[16px] font-semibold',
            value
              ? 'text-text-light dark:text-text-dark'
              : 'text-brand-500 dark:text-brand-300',
          ].join(' ')}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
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
